import { db, isFirebaseConfigured } from '@/lib/firebase';
import { collection, doc, getDocs, limit, orderBy, query, setDoc } from 'firebase/firestore';
import { getFirestoreMembers } from '@/lib/firestoreService';
import { getMemberByEmail, getMemberDomains, isMemberCore, isMemberLead } from '@/lib/members';
import { SessionData } from '@/lib/session';
import { getActivities, recordActivity } from '@/lib/store';
import { ActivityEvent, Task, TeamId } from '@/lib/types';

export const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export function isCoreSession(session: SessionData): boolean {
  return Boolean(
    session.isCore ||
    session.role === 'admin' ||
    session.teamId === 'core' ||
    (session.email && isMemberCore(session.email))
  );
}

export function isLeadOrCoreSession(session: SessionData): boolean {
  return Boolean(
    isCoreSession(session) ||
    session.isLead ||
    (session.tier && session.tier <= 2) ||
    (session.email && isMemberLead(session.email)) ||
    (session.name && isMemberLead(session.name))
  );
}

export async function resolveSessionMemberDomains(session: SessionData): Promise<TeamId[]> {
  const list: TeamId[] = [session.teamId];
  const staticMember = getMemberByEmail(session.email);
  if (staticMember) {
    getMemberDomains(staticMember).forEach((d) => {
      if (!list.includes(d)) list.push(d);
    });
  }
  try {
    const fsMembers = await getFirestoreMembers();
    const match = fsMembers.find(
      (m) => m.email.toLowerCase().trim() === session.email.toLowerCase().trim()
    );
    if (match) {
      getMemberDomains(match).forEach((d) => {
        if (!list.includes(d)) list.push(d);
      });
    }
  } catch {
    // Static fallback already applied
  }
  return list;
}

export async function persistActivityEvent(
  event: Omit<ActivityEvent, 'id' | 'timestamp'>
): Promise<ActivityEvent[]> {
  const created = recordActivity(event);
  if (isFirebaseConfigured() && db) {
    try {
      await setDoc(doc(db, 'task_activities', created.id), created);
    } catch (err) {
      console.warn('Firestore activity sync notice:', err);
    }
  }
  return getSyncedActivities(40);
}

export async function getSyncedActivities(maxCount = 40): Promise<ActivityEvent[]> {
  const map = new Map<string, ActivityEvent>();
  getActivities(maxCount).forEach((a) => map.set(a.id, a));

  if (isFirebaseConfigured() && db) {
    try {
      const q = query(
        collection(db, 'task_activities'),
        orderBy('timestamp', 'desc'),
        limit(maxCount)
      );
      const snap = await getDocs(q);
      snap.forEach((d) => {
        const data = d.data() as ActivityEvent;
        map.set(d.id, { ...data, id: d.id });
      });
    } catch (err) {
      console.warn('Firestore getSyncedActivities notice:', err);
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, maxCount);
}

interface TaskPatchBody {
  action?: string;
  id?: string;
  status?: Task['status'];
  priority?: Task['priority'];
  title?: string;
  description?: string;
  assignedMembers?: string[];
  dueDate?: string;
  subtaskId?: string;
  completed?: boolean;
  text?: string;
  isBlocked?: boolean;
  blockerReason?: string;
  hours?: number;
}

export function buildTaskPatchPayload(
  body: TaskPatchBody,
  normalized: Task,
  session: SessionData
): {
  patchUpdates: Partial<Task>;
  activityToRecord: Omit<ActivityEvent, 'id' | 'timestamp'> | null;
} {
  const { action, id: _ignoredId, ...updates } = body;
  void _ignoredId;

  const patchUpdates: Partial<Task> = { ...updates };
  let activityToRecord: Omit<ActivityEvent, 'id' | 'timestamp'> | null = null;
  const actor = session?.name || 'Team Member';

  if (action === 'TOGGLE_SUBTASK') {
    const subtasks = [...(normalized.subtasks || [])];
    const idx = subtasks.findIndex((st) => st.id === body.subtaskId);
    if (idx !== -1) {
      subtasks[idx] = {
        ...subtasks[idx],
        completed: Boolean(body.completed),
        completedBy: actor,
        completedAt: Date.now(),
      };
      patchUpdates.subtasks = subtasks;
      activityToRecord = {
        type: 'subtask_toggled',
        memberName: actor,
        teamId: normalized.teamId,
        title: normalized.title,
        taskId: normalized.id,
        detail: `${body.completed ? 'Completed' : 'Reopened'} "${subtasks[idx].text}"`,
      };
    }
  } else if (action === 'ADD_SUBTASK' && body.text?.trim()) {
    patchUpdates.subtasks = [
      ...(normalized.subtasks || []),
      {
        id: `st-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        text: String(body.text).trim(),
        completed: false,
      },
    ];
  } else if (action === 'DELETE_SUBTASK') {
    patchUpdates.subtasks = (normalized.subtasks || []).filter((st) => st.id !== body.subtaskId);
  } else if (action === 'ADD_COMMENT' && body.text?.trim()) {
    const commentText = String(body.text).trim();
    patchUpdates.comments = [
      ...(normalized.comments || []),
      {
        id: `c-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        authorId: session?.memberId || session?.email || 'member',
        authorName: actor,
        authorTeam: session?.teamId || normalized.teamId,
        text: commentText,
        createdAt: Date.now(),
      },
    ];
    activityToRecord = {
      type: 'comment_added',
      memberName: actor,
      teamId: normalized.teamId,
      title: normalized.title,
      taskId: normalized.id,
      detail: commentText.slice(0, 80),
    };
  } else if (action === 'SET_BLOCKER') {
    patchUpdates.isBlocked = Boolean(body.isBlocked);
    patchUpdates.blockerReason = String(body.blockerReason || '').trim();
    activityToRecord = {
      type: 'task_blocked',
      memberName: actor,
      teamId: normalized.teamId,
      title: normalized.title,
      taskId: normalized.id,
      detail: body.isBlocked ? (patchUpdates.blockerReason || 'Blocker flagged') : 'Blocker cleared',
    };
  } else if (action === 'LOG_HOURS') {
    const addHours = Number(body.hours) || 0;
    if (addHours > 0) {
      patchUpdates.actualHours = (normalized.actualHours || 0) + addHours;
      activityToRecord = {
        type: 'hours_logged',
        memberName: actor,
        teamId: normalized.teamId,
        title: normalized.title,
        taskId: normalized.id,
        detail: `Logged +${addHours}h deliverable time`,
      };
    }
  } else if (updates.status && updates.status !== normalized.status) {
    activityToRecord = {
      type: 'task_status',
      memberName: actor,
      teamId: normalized.teamId,
      title: normalized.title,
      taskId: normalized.id,
      detail: `Moved to ${String(updates.status).toUpperCase()}`,
    };
  }

  return { patchUpdates, activityToRecord };
}

export function isSessionAssignedToTask(task: Task, session: SessionData): boolean {
  const sessionName = (session.name || '').toLowerCase().trim();
  const sessionEmail = (session.email || '').toLowerCase().trim();
  return Boolean(
    task.assignedMembers?.some((m) => {
      const norm = m.toLowerCase().trim();
      return (
        norm === sessionName ||
        (sessionName && (norm.includes(sessionName) || sessionName.includes(norm))) ||
        (sessionEmail && norm === sessionEmail)
      );
    })
  );
}

