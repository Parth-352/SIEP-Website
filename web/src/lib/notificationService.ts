import {
  formatFirestoreError,
  isFirestoreBackendReady,
  readDocById,
  writeDoc,
} from './firestoreBackend';
import { getTasks, updateTask } from './store';
import { getFirestoreMembers, getFirestoreTasks, saveFirestoreTask } from './firestoreService';
import { ROSTER_MEMBERS, TeamMemberEntry, getMemberDomains } from './members';
import { TEAMS } from './teams';
import { InAppNotification, Task, TaskStatus } from './types';
import {
  clearTaskNotifications,
  getFirestoreUserNotifications,
  markUserNotificationRead,
  persistNotification,
} from './notificationStore';

export {
  clearTaskNotifications,
  getFirestoreUserNotifications,
  markUserNotificationRead,
};

export const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
const SWEEP_THROTTLE_MS = 5 * 60 * 1000;
let lastLocalSweepAt = 0;

export const TASK_STAGE_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  review: 'Under Review',
  done: 'Completed',
};

export type NotificationEventType = 'assigned' | 'stage_change' | 'reminder';

function matchMemberByToken(token: string, roster: TeamMemberEntry[]): TeamMemberEntry | undefined {
  const clean = token.trim().toLowerCase();
  if (!clean) return undefined;
  return roster.find((m) => {
    const name = m.name.toLowerCase();
    const email = m.email.toLowerCase();
    const id = m.id.toLowerCase();
    return email === clean || id === clean || name === clean || name.includes(clean) || clean.includes(name);
  });
}

async function resolveRecipients(
  task: Task,
  eventType: NotificationEventType,
  targetMemberNames?: string[]
): Promise<TeamMemberEntry[]> {
  let roster: TeamMemberEntry[] = ROSTER_MEMBERS;
  try {
    const fsMembers = await getFirestoreMembers();
    if (fsMembers.length > 0) roster = fsMembers;
  } catch {
    // Fallback to static roster
  }

  const names = Array.isArray(targetMemberNames) ? targetMemberNames : task.assignedMembers || [];
  const recipientMap = new Map<string, TeamMemberEntry>();

  names.forEach((raw) => {
    const member = matchMemberByToken(String(raw), roster);
    if (member?.email) {
      recipientMap.set(member.email.toLowerCase().trim(), member);
    }
  });

  if (eventType === 'stage_change' && task.status === 'review') {
    roster.forEach((m) => {
      const domains = getMemberDomains(m);
      if (m.isLead && domains.includes(task.teamId) && m.email) {
        recipientMap.set(m.email.toLowerCase().trim(), m);
      }
    });
  }

  return Array.from(recipientMap.values());
}

export async function dispatchTaskLifecycleNotifications(params: {
  task: Task;
  eventType: NotificationEventType;
  previousStatus?: TaskStatus;
  actorName: string;
  targetMemberNames?: string[];
}): Promise<{ sent: number; suppressedDone: boolean }> {
  const { task, eventType, previousStatus, actorName, targetMemberNames } = params;

  // Hard invariant: once finalized/completed, NEVER send notifications and purge active alerts
  if (task.status === 'done') {
    await clearTaskNotifications(task.id);
    return { sent: 0, suppressedDone: true };
  }

  const recipients = await resolveRecipients(task, eventType, targetMemberNames);
  if (recipients.length === 0) return { sent: 0, suppressedDone: false };

  const stageLabel = TASK_STAGE_LABELS[task.status] || 'Assigned';
  const prevLabel = previousStatus ? TASK_STAGE_LABELS[previousStatus] || previousStatus : undefined;
  const teamName = TEAMS[task.teamId]?.name || task.teamId.toUpperCase();

  const title =
    eventType === 'assigned'
      ? `Task Assigned (${stageLabel}): ${task.title}`
      : eventType === 'stage_change'
      ? `Stage Update (${stageLabel}): ${task.title}`
      : `3-Hour Reminder (${stageLabel}): ${task.title}`;

  const message =
    eventType === 'assigned'
      ? `Assigned by ${actorName} in ${teamName}. Priority: ${task.priority.toUpperCase()}. Due: ${task.dueDate || 'Unscheduled'}. 3-hourly reminders active until Completed.`
      : eventType === 'stage_change'
      ? `${actorName} moved deliverable from ${prevLabel || 'Previous'} to ${stageLabel} (${teamName}).`
      : `Active ${stageLabel} deliverable in ${teamName}. Priority: ${task.priority.toUpperCase()}. Due: ${task.dueDate || 'Unscheduled'}.`;

  const kind: InAppNotification['kind'] =
    eventType === 'assigned'
      ? 'assignment'
      : eventType === 'stage_change'
      ? (task.status === 'review' ? 'review_needed' : 'stage_change')
      : 'reminder';

  // Persist in-app + Firestore notifications (triggers native phone/PWA alerts; no emails sent)
  await Promise.allSettled(
    recipients.map((member) =>
      persistNotification({
        recipientEmail: member.email.toLowerCase().trim(),
        recipientName: member.name,
        title,
        message,
        taskId: task.id,
        kind,
        taskStatus: task.status,
        teamId: task.teamId,
        targetUrl: `/dashboard?tab=team_tasks&taskId=${task.id}`,
      })
    )
  );

  return { sent: recipients.length, suppressedDone: false };
}

export async function processThreeHourReminders(force = false): Promise<{
  checked: number;
  reminded: number;
  skippedDone: number;
}> {
  const now = Date.now();
  if (!force && now - lastLocalSweepAt < SWEEP_THROTTLE_MS) {
    return { checked: 0, reminded: 0, skippedDone: 0 };
  }
  lastLocalSweepAt = now;

  if (!force && isFirestoreBackendReady()) {
    try {
      const meta = await readDocById('system_meta', 'reminder_sweep');
      const lastSweep = Number(meta?.lastSweepAt || 0);
      if (now - lastSweep < SWEEP_THROTTLE_MS) {
        return { checked: 0, reminded: 0, skippedDone: 0 };
      }
      await writeDoc('system_meta', 'reminder_sweep', { lastSweepAt: now }, true);
    } catch (err) {
      console.warn('Reminder sweep metadata notice:', formatFirestoreError(err));
    }
  }

  const tasks = (await getFirestoreTasks()) || getTasks();
  let reminded = 0;
  let skippedDone = 0;

  for (const task of tasks) {
    if (task.status === 'done') {
      skippedDone++;
      continue;
    }
    if (!Array.isArray(task.assignedMembers) || task.assignedMembers.length === 0) continue;

    const anchor = Number(task.lastReminderAt || task.updatedAt || task.createdAt || now);
    if (now - anchor < THREE_HOURS_MS) continue;

    const updatedTask: Task = { ...task, lastReminderAt: now };
    updateTask(task.id, { lastReminderAt: now });
    if (isFirestoreBackendReady()) await saveFirestoreTask(updatedTask);

    const res = await dispatchTaskLifecycleNotifications({
      task: updatedTask,
      eventType: 'reminder',
      actorName: 'SIEP 3-Hour Reminder',
    });
    if (res.sent > 0) reminded++;
  }

  return { checked: tasks.length, reminded, skippedDone };
}
