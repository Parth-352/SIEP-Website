import { InAppNotification, ResearchMaterial, Task, TaskStatus, TeamId, UserProfile } from './types';
import { TEAMS } from './teams';
import { isTaskAssignedToUser } from './taskMatching';
import {
  dispatchPendingNativeNotifications,
  isNativeNotificationEnabled,
  requestBrowserNotificationPermission,
  sendNativeNotification,
  setNativeNotificationEnabled,
} from './nativeNotifications';

export {
  dispatchPendingNativeNotifications,
  isNativeNotificationEnabled,
  requestBrowserNotificationPermission,
  sendNativeNotification,
  setNativeNotificationEnabled,
};

export const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const STORAGE_KEY_READ = 'siep_read_notifications_v1';

const STAGE_LABEL: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  review: 'Under Review',
  done: 'Completed',
};

export interface DeckNotification {
  id: string;
  type: 'reminder' | 'review_needed' | 'assignment' | 'stage_change' | 'material' | 'milestone' | 'meeting';
  title: string;
  message: string;
  teamId?: TeamId;
  teamName?: string;
  timestamp: number;
  priority: 'urgent' | 'high' | 'normal';
  targetUrl: string;
  read: boolean;
  isPersonalDeck: boolean;
  serverSynced?: boolean;
}

export function getReadNotificationIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(STORAGE_KEY_READ);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

export function markNotificationAsRead(id: string) {
  if (typeof window === 'undefined') return;
  try {
    const set = getReadNotificationIds();
    set.add(id);
    localStorage.setItem(STORAGE_KEY_READ, JSON.stringify(Array.from(set)));
    window.dispatchEvent(new CustomEvent('siep_notifications_updated'));
  } catch (err) {
    console.warn('Error saving read notification:', err);
  }
}

export function markAllNotificationsAsRead(ids: string[]) {
  if (typeof window === 'undefined') return;
  try {
    const set = getReadNotificationIds();
    ids.forEach((id) => set.add(id));
    localStorage.setItem(STORAGE_KEY_READ, JSON.stringify(Array.from(set)));
    window.dispatchEvent(new CustomEvent('siep_notifications_updated'));
  } catch (err) {
    console.warn('Error saving all read notifications:', err);
  }
}

export function generateDeckNotifications(
  user: UserProfile | null,
  tasks: Task[] = [],
  materials: ResearchMaterial[] = [],
  serverNotifications: InAppNotification[] = []
): DeckNotification[] {
  if (!user) return [];

  const readIds = getReadNotificationIds();
  const notifications: DeckNotification[] = [];
  const seenIds = new Set<string>();
  const seenContentKeys = new Set<string>();
  const now = Date.now();
  const taskStatusMap = new Map(tasks.map((t) => [t.id, t.status]));

  function addNotif(notif: DeckNotification) {
    const cleanTitle = notif.title.replace(/["']/g, '').toLowerCase().trim();
    const contentKey = `${notif.type}_${notif.teamId || ''}_${cleanTitle}`;
    if (seenIds.has(notif.id) || seenContentKeys.has(contentKey)) return;
    seenIds.add(notif.id);
    seenContentKeys.add(contentKey);
    notifications.push(notif);
  }

  // 0. Server-synced notifications from Firestore (Assignment, Stage Change, 3-Hour Reminder)
  // Always suppress notifications tied to Completed ('done') tasks.
  serverNotifications.forEach((sn) => {
    if (sn.taskId && taskStatusMap.get(sn.taskId) === 'done') return;
    if (sn.taskStatus === 'done') return;
    const mappedType: DeckNotification['type'] =
      sn.kind === 'meeting'
        ? 'meeting'
        : sn.kind === 'review_needed'
        ? 'review_needed'
        : sn.kind === 'stage_change'
        ? 'stage_change'
        : sn.kind === 'reminder'
        ? 'reminder'
        : 'assignment';

    addNotif({
      id: sn.id,
      type: mappedType,
      title: sn.title,
      message: sn.message,
      teamId: sn.teamId,
      teamName: sn.teamId ? TEAMS[sn.teamId]?.name || sn.teamId : undefined,
      timestamp: sn.createdAt || now,
      priority: sn.kind === 'review_needed' || sn.kind === 'reminder' || sn.kind === 'meeting' ? 'high' : 'normal',
      targetUrl: sn.targetUrl || `/dashboard?tab=team_tasks${sn.taskId ? `&taskId=${sn.taskId}` : ''}`,
      read: Boolean(sn.read || readIds.has(sn.id)),
      isPersonalDeck: true,
      serverSynced: true,
    });
  });

  const profileWithDomains = user as UserProfile & { domains?: TeamId[] };
  const userDomains: TeamId[] = [
    user.teamId,
    ...(user.secondaryTeams || []),
    ...(profileWithDomains.domains || []),
  ].filter(Boolean) as TeamId[];
  const userDomainSet = new Set(userDomains);
  const isCoreOrLead = Boolean(
    user.isCore || user.isLead || user.role === 'admin' || user.teamId === 'core' || (user.tier && user.tier <= 2)
  );

  // 1. Active Task Reminders (Due alerts + 3-hourly recurring check-ins; strictly skipped if 'done')
  tasks.forEach((task) => {
    if (task.status === 'done') return;
    if (!isTaskAssignedToUser(task, user)) return;

    const teamName = TEAMS[task.teamId]?.name || task.teamId;
    const stageLabel = STAGE_LABEL[task.status] || 'Assigned';
    const anchor = Number(task.lastReminderAt || task.updatedAt || task.createdAt || now);
    const threeHourSlot = Math.floor((now - anchor) / THREE_HOURS_MS);

    // 1A. Immediate Assignment fallback if created within last 24h & not already in server list
    if (now - (task.createdAt || now) < ONE_DAY_MS && task.status === 'todo') {
      const assignId = `assign_${task.id}`;
      addNotif({
        id: assignId,
        type: 'assignment',
        title: `Task Assigned (${stageLabel}): ${task.title}`,
        message: `Assigned in ${teamName}. Priority: ${task.priority.toUpperCase()}. 3-hourly reminders active until Completed.`,
        teamId: task.teamId,
        teamName,
        timestamp: task.createdAt || now,
        priority: task.priority === 'urgent' ? 'urgent' : 'high',
        targetUrl: `/dashboard?tab=team_tasks&taskId=${task.id}`,
        read: readIds.has(assignId),
        isPersonalDeck: true,
      });
    }

    // 1B. 3-Hourly Work Reminder while stage is Assigned / In Progress / Under Review
    if (threeHourSlot >= 1) {
      const remindId = `remind3h_${task.id}_${anchor}_${threeHourSlot}`;
      addNotif({
        id: remindId,
        type: 'reminder',
        title: `3-Hour Reminder (${stageLabel}): ${task.title}`,
        message: `Active work in ${teamName}. Current stage: ${stageLabel}. Move progress or request review once ready.`,
        teamId: task.teamId,
        teamName,
        timestamp: anchor + threeHourSlot * THREE_HOURS_MS,
        priority: 'high',
        targetUrl: `/dashboard?tab=team_tasks&taskId=${task.id}`,
        read: readIds.has(remindId),
        isPersonalDeck: true,
      });
    }

    if (task.dueDate) {
      const dueTime = new Date(task.dueDate).getTime();
      const diff = dueTime - now;
      if (diff < 0) {
        const id = `overdue_${task.id}_${task.dueDate}`;
        addNotif({
          id,
          type: 'reminder',
          title: `Overdue Task: "${task.title}"`,
          message: `This deliverable for ${teamName} was due on ${task.dueDate}. Please update status.`,
          teamId: task.teamId,
          teamName,
          timestamp: dueTime,
          priority: 'urgent',
          targetUrl: `/dashboard?tab=team_tasks&taskId=${task.id}`,
          read: readIds.has(id),
          isPersonalDeck: true,
        });
      } else if (diff <= ONE_DAY_MS) {
        const id = `due_soon_${task.id}_${task.dueDate}`;
        addNotif({
          id,
          type: 'reminder',
          title: `Task Due Today: "${task.title}"`,
          message: `Due within 24 hours for ${teamName}. Finish work and submit for review.`,
          teamId: task.teamId,
          teamName,
          timestamp: now,
          priority: 'high',
          targetUrl: `/dashboard?tab=team_tasks&taskId=${task.id}`,
          read: readIds.has(id),
          isPersonalDeck: true,
        });
      }
    }
  });

  // 2. Squad Lead & Core Alerts: Tasks awaiting approval ("Under Review")
  if (isCoreOrLead) {
    tasks.forEach((task) => {
      if (task.status !== 'review') return;
      const inMySquad = user.isCore || user.teamId === 'core' || userDomainSet.has(task.teamId);
      if (!inMySquad) return;

      const id = `review_req_${task.id}_${task.updatedAt || now}`;
      addNotif({
        id,
        type: 'review_needed',
        title: `Sign-off Required: "${task.title}"`,
        message: `Deliverable submitted for review under ${TEAMS[task.teamId]?.name || task.teamId}. Squad Lead sign-off needed.`,
        teamId: task.teamId,
        teamName: TEAMS[task.teamId]?.name || task.teamId,
        timestamp: task.updatedAt || now,
        priority: 'high',
        targetUrl: `/dashboard?tab=team_tasks&taskId=${task.id}`,
        read: readIds.has(id),
        isPersonalDeck: true,
      });
    });
  }

  // 3. New Research Materials in User's Squads
  materials.slice(0, 10).forEach((mat) => {
    const inMySquad = user.isCore || user.teamId === 'core' || userDomainSet.has(mat.teamId);
    const isOwnUpload = mat.authorEmail?.toLowerCase() === user.email?.toLowerCase();
    if (!inMySquad || isOwnUpload) return;

    const id = `mat_notif_${mat.id}`;
    addNotif({
      id,
      type: 'material',
      title: `New Document: "${mat.title}"`,
      message: `${mat.authorName} uploaded a new ${mat.category} document for ${mat.teamName}.`,
      teamId: mat.teamId,
      teamName: mat.teamName,
      timestamp: mat.createdAt || now,
      priority: 'normal',
      targetUrl: `/dashboard?tab=materials&materialId=${mat.id}`,
      read: readIds.has(id),
      isPersonalDeck: true,
    });
  });

  return notifications.sort((a, b) => b.timestamp - a.timestamp);
}
