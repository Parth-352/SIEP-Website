import { InAppNotification } from './types';
import { addNotification, getNotifications, markNotificationRead } from './store';
import {
  deleteDocById,
  formatFirestoreError,
  isFirestoreBackendReady,
  queryCollectionByField,
  writeDoc,
} from './firestoreBackend';

export async function clearTaskNotifications(taskId: string): Promise<void> {
  if (!taskId || !isFirestoreBackendReady()) return;
  try {
    const docs = await queryCollectionByField('task_notifications', 'taskId', taskId);
    if (!docs) return;
    await Promise.allSettled(docs.map((d) => deleteDocById('task_notifications', d.id)));
  } catch (err) {
    console.warn('Clear task notifications notice:', formatFirestoreError(err));
  }
}

export async function persistNotification(
  notif: Omit<InAppNotification, 'id' | 'createdAt' | 'read'>
): Promise<InAppNotification> {
  const created = addNotification(notif);
  if (isFirestoreBackendReady()) {
    try {
      await writeDoc(
        'task_notifications',
        created.id,
        {
          ...created,
          recipientEmail: created.recipientEmail.toLowerCase().trim(),
        },
        false
      );
    } catch (err) {
      console.warn('Firestore notification save notice:', formatFirestoreError(err));
    }
  }
  return created;
}

export async function getFirestoreUserNotifications(email: string): Promise<InAppNotification[]> {
  const cleanEmail = email.trim().toLowerCase();
  const map = new Map<string, InAppNotification>();

  getNotifications(cleanEmail).forEach((n) => map.set(n.id, n));

  if (isFirestoreBackendReady() && cleanEmail) {
    try {
      const docs = await queryCollectionByField('task_notifications', 'recipientEmail', cleanEmail);
      docs?.forEach((d) => {
        const data = d.data as unknown as InAppNotification;
        map.set(d.id, { ...data, id: d.id });
      });
    } catch (err) {
      console.warn('Firestore notification fetch notice:', formatFirestoreError(err));
    }
  }

  return Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt).slice(0, 60);
}

export async function markUserNotificationRead(
  email: string,
  notifId?: string
): Promise<void> {
  if (notifId) {
    markNotificationRead(notifId);
    if (isFirestoreBackendReady()) {
      await writeDoc('task_notifications', notifId, { read: true }, true).catch(() => {});
    }
    return;
  }

  const all = await getFirestoreUserNotifications(email);
  await Promise.allSettled(
    all
      .filter((n) => !n.read)
      .map(async (n) => {
        markNotificationRead(n.id);
        if (isFirestoreBackendReady()) {
          await writeDoc('task_notifications', n.id, { read: true }, true);
        }
      })
  );
}
