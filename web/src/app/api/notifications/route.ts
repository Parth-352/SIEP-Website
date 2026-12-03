import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, decodeSession } from '@/lib/session';
import {
  getFirestoreUserNotifications,
  markUserNotificationRead,
  processThreeHourReminders,
} from '@/lib/notificationService';
import { getFirestoreTasks } from '@/lib/firestoreService';
import { getTasks } from '@/lib/store';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function GET(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session?.email) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    // Trigger throttled 3-hourly reminder check asynchronously before fetching user deck
    await processThreeHourReminders(false).catch(() => {});

    const [rawNotifs, tasksList] = await Promise.all([
      getFirestoreUserNotifications(session.email),
      getFirestoreTasks(),
    ]);

    const allTasks = tasksList || getTasks();
    const taskStatusMap = new Map(allTasks.map((t) => [t.id, t.status]));

    // Suppress any notification associated with a finalized/completed task
    const notifications = rawNotifs.filter((n) => {
      if (!n.taskId) return true;
      const status = taskStatusMap.get(n.taskId);
      return status !== 'done';
    });

    return NextResponse.json(
      { success: true, notifications },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Error fetching notifications:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch notifications' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session?.email) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    await markUserNotificationRead(session.email, body?.id);

    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Error updating notification status:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update notification' },
      { status: 500 }
    );
  }
}
