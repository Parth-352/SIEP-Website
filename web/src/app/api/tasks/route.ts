import { NextRequest, NextResponse } from 'next/server';
import { getTasks, createTask, updateTask, deleteTask } from '@/lib/store';
import { getFirestoreTasks, saveFirestoreTask, deleteFirestoreTask } from '@/lib/firestoreService';
import { getPersistenceDiagnosticsHint, isFirestoreBackendReady } from '@/lib/firestoreBackend';
import { TeamId, TaskStatus, TaskPriority, Task } from '@/lib/types';
import { SESSION_COOKIE_NAME, decodeSession } from '@/lib/session';
import { normalizeTask } from '@/lib/taskMatching';
import {
  clearTaskNotifications,
  dispatchTaskLifecycleNotifications,
} from '@/lib/notificationService';
import {
  NO_STORE_HEADERS,
  buildTaskPatchPayload,
  getSyncedActivities,
  isCoreSession,
  isLeadOrCoreSession,
  isSessionAssignedToTask,
  persistActivityEvent,
  resolveSessionMemberDomains,
} from './taskRouteHelpers';

export async function GET(request: NextRequest) {
  try {
    const teamId = request.nextUrl.searchParams.get('teamId') || undefined;
    const [firestoreTasks, activities] = await Promise.all([
      getFirestoreTasks(teamId),
      getSyncedActivities(40),
    ]);

    if (firestoreTasks !== null) {
      return NextResponse.json(
        { success: true, tasks: firestoreTasks.map(normalizeTask), activities, source: 'firestore' },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (isFirestoreBackendReady()) {
      return NextResponse.json(
        {
          success: false,
          quotaExceeded: true,
          error: 'Database temporarily busy. Preserving cached tasks.',
        },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    const tasks = getTasks(teamId);
    return NextResponse.json(
      { success: true, tasks: tasks.map(normalizeTask), activities, source: 'local' },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Error fetching tasks:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch tasks' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Please log in to create tasks.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { title, description, teamId, assignedMembers, status, priority, dueDate } = body;

    if (!title || !teamId) {
      return NextResponse.json(
        { success: false, error: 'Task title and teamId are required' },
        { status: 400 }
      );
    }

    const isCoreAdmin = isCoreSession(session);
    const isCoreOrLead = isLeadOrCoreSession(session);
    const memberDomains = await resolveSessionMemberDomains(session);

    if (status === 'done' && !isCoreOrLead) {
      return NextResponse.json(
        {
          success: false,
          error: 'Hierarchy Rule: Only Squad Leads and Core Leadership can approve and mark tasks as Completed.',
        },
        { status: 403 }
      );
    }

    if (!isCoreAdmin && !isCoreOrLead && !memberDomains.includes(teamId as TeamId)) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: You can only assign tasks for your own subsystem team.' },
        { status: 403 }
      );
    }

    const initialStatus = ((status as TaskStatus) || 'todo');
    const now = Date.now();
    const task = createTask({
      title: title.trim(),
      description: description?.trim() || '',
      teamId: teamId as TeamId,
      assignedMembers: Array.isArray(assignedMembers) ? assignedMembers : [],
      status: initialStatus,
      priority: (priority as TaskPriority) || 'medium',
      dueDate: dueDate || undefined,
      subtasks: [],
      comments: [],
      estimatedHours: Number(body.estimatedHours || 0),
      actualHours: 0,
      isBlocked: false,
      blockerReason: '',
      createdBy: session.name || session.email || 'Team Member',
      createdByEmail: (session.email || '').toLowerCase().trim(),
      assignedAt: now,
      lastReminderAt: initialStatus === 'done' ? undefined : now,
      lastNotifiedStatus: initialStatus,
    });

    if (isFirestoreBackendReady()) {
      const saved = await saveFirestoreTask(task);
      if (!saved) {
        deleteTask(task.id);
        return NextResponse.json(
          {
            success: false,
            error: `Failed to sync new task to cloud database. ${getPersistenceDiagnosticsHint()}`,
          },
          { status: 500 }
        );
      }
    }

    const activities = await persistActivityEvent({
      type: 'task_created',
      memberName: session.name || 'Leadership',
      teamId: task.teamId,
      title: task.title,
      taskId: task.id,
      detail: `New deliverable created [${task.priority.toUpperCase()}]`,
    }).catch(() => []);

    // Immediate assignment alerts + emails (suppressed automatically if created directly as 'done')
    await dispatchTaskLifecycleNotifications({
      task,
      eventType: 'assigned',
      actorName: session.name || 'Leadership',
    });

    return NextResponse.json({ success: true, task: normalizeTask(task), activities }, { status: 201 });
  } catch (error) {
    console.error('Error creating task:', error);
    return NextResponse.json({ success: false, error: 'Failed to create task' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Please log in to update tasks.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { id } = body;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Task id is required' }, { status: 400 });
    }

    let existing = getTasks().find((t) => t.id === id);
    if (!existing) {
      const firestoreTasks = await getFirestoreTasks();
      existing = firestoreTasks?.find((t) => t.id === id);
    }
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Task not found' }, { status: 404 });
    }

    const isCoreAdmin = isCoreSession(session);
    const isLeadUser = isLeadOrCoreSession(session);
    const memberDomains = await resolveSessionMemberDomains(session);
    const isAssigned = isSessionAssignedToTask(existing, session);
    const isCreator = Boolean(
      session.email && existing.createdByEmail && existing.createdByEmail.toLowerCase() === session.email.toLowerCase().trim()
    );

    if (!isCoreAdmin && !isLeadUser && !memberDomains.includes(existing.teamId) && !isAssigned && !isCreator) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: You cannot modify tasks outside your subsystem.' },
        { status: 403 }
      );
    }

    if (body.status === 'done' && !isLeadOrCoreSession(session)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Hierarchy Rule: Only Squad Leads and Core Leadership can approve and mark tasks as Completed.',
        },
        { status: 403 }
      );
    }

    const normalized = normalizeTask(existing);
    const { patchUpdates, activityToRecord } = buildTaskPatchPayload(body, normalized, session);
    const now = Date.now();
    const nextStatus = (patchUpdates.status || normalized.status) as TaskStatus;
    const statusChanged = Boolean(patchUpdates.status && patchUpdates.status !== normalized.status);

    const prevAssignees = new Set(normalized.assignedMembers.map((m) => m.toLowerCase().trim()));
    const nextAssignees = Array.isArray(patchUpdates.assignedMembers)
      ? patchUpdates.assignedMembers
      : normalized.assignedMembers;
    const newlyAddedAssignees = nextAssignees.filter(
      (m) => !prevAssignees.has(String(m).toLowerCase().trim())
    );

    if (statusChanged && nextStatus !== 'done') {
      patchUpdates.lastReminderAt = now;
      patchUpdates.lastNotifiedStatus = nextStatus;
    } else if (newlyAddedAssignees.length > 0 && nextStatus !== 'done') {
      patchUpdates.assignedAt = now;
      patchUpdates.lastReminderAt = now;
    }

    let updated: Task | null = updateTask(id, patchUpdates);
    if (!updated) {
      updated = { ...normalized, ...patchUpdates, updatedAt: now };
    }

    if (isFirestoreBackendReady()) {
      const saved = await saveFirestoreTask(updated);
      if (!saved) {
        return NextResponse.json(
          {
            success: false,
            error: `Failed to sync task update to cloud database. ${getPersistenceDiagnosticsHint()}`,
          },
          { status: 500 }
        );
      }
    }

    const activities = activityToRecord
      ? await persistActivityEvent(activityToRecord).catch(() => [])
      : await getSyncedActivities(40);

    if (updated.status === 'done') {
      await clearTaskNotifications(updated.id);
    } else if (statusChanged) {
      await dispatchTaskLifecycleNotifications({ task: updated, eventType: 'stage_change', previousStatus: normalized.status, actorName: session.name || 'Team Member' });
    } else if (newlyAddedAssignees.length > 0) {
      await dispatchTaskLifecycleNotifications({ task: updated, eventType: 'assigned', actorName: session.name || 'Team Member', targetMemberNames: newlyAddedAssignees });
    }

    return NextResponse.json({ success: true, task: normalizeTask(updated), activities });
  } catch (error) {
    console.error('Error updating task:', error);
    return NextResponse.json({ success: false, error: 'Failed to update task' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Please log in to delete tasks.' },
        { status: 401 }
      );
    }

    let id = request.nextUrl.searchParams.get('id');
    if (!id) {
      const body = await request.json().catch(() => null);
      if (body?.id) id = body.id;
    }
    if (!id) {
      return NextResponse.json({ success: false, error: 'Task id is required' }, { status: 400 });
    }

    const isCoreAdmin = isCoreSession(session);
    const memberDomains = await resolveSessionMemberDomains(session);
    let existing = getTasks().find((t) => t.id === id);
    if (!existing) {
      const firestoreTasks = await getFirestoreTasks();
      existing = firestoreTasks?.find((t) => t.id === id);
    }
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Task not found' }, { status: 404 });
    }
    if (!isCoreAdmin && !memberDomains.includes(existing.teamId)) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: You can only delete tasks belonging to your subsystem team.' },
        { status: 403 }
      );
    }

    deleteTask(id);
    if (isFirestoreBackendReady()) {
      await deleteFirestoreTask(id);
    }
    await clearTaskNotifications(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting task:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete task' }, { status: 500 });
  }
}
