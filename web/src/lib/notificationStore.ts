import { InAppNotification } from './types';
import { addNotification, getNotifications, markNotificationRead } from './store';
import { db, isFirebaseConfigured } from './firebase';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';

export async function clearTaskNotifications(taskId: string): Promise<void> {
  if (!taskId || !isFirebaseConfigured() || !db) return;
  try {
    const q = query(collection(db, 'task_notifications'), where('taskId', '==', taskId));
    const snap = await getDocs(q);
    await Promise.allSettled(snap.docs.map((d) => deleteDoc(doc(db!, 'task_notifications', d.id))));
  } catch (err) {
    console.warn('Clear task notifications notice:', err);
  }
}

export async function persistNotification(
  notif: Omit<InAppNotification, 'id' | 'createdAt' | 'read'>
): Promise<InAppNotification> {
  const created = addNotification(notif);
  if (isFirebaseConfigured() && db) {
    try {
      await setDoc(doc(db, 'task_notifications', created.id), {
        ...created,
        recipientEmail: created.recipientEmail.toLowerCase().trim(),
      });
    } catch (err) {
      console.warn('Firestore notification save notice:', err);
    }
  }
  return created;
}

export async function getFirestoreUserNotifications(email: string): Promise<InAppNotification[]> {
  const cleanEmail = email.trim().toLowerCase();
  const map = new Map<string, InAppNotification>();

  getNotifications(cleanEmail).forEach((n) => map.set(n.id, n));

  if (isFirebaseConfigured() && db && cleanEmail) {
    try {
      const q = query(
        collection(db, 'task_notifications'),
        where('recipientEmail', '==', cleanEmail)
      );
      const snap = await getDocs(q);
      snap.forEach((d) => {
        const data = d.data() as InAppNotification;
        map.set(d.id, { ...data, id: d.id });
      });
    } catch (err) {
      console.warn('Firestore notification fetch notice:', err);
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
    if (isFirebaseConfigured() && db) {
      await setDoc(doc(db, 'task_notifications', notifId), { read: true }, { merge: true }).catch(() => {});
    }
    return;
  }

  const all = await getFirestoreUserNotifications(email);
  await Promise.allSettled(
    all
      .filter((n) => !n.read)
      .map(async (n) => {
        markNotificationRead(n.id);
        if (isFirebaseConfigured() && db) {
          await setDoc(doc(db, 'task_notifications', n.id), { read: true }, { merge: true });
        }
      })
  );
}
