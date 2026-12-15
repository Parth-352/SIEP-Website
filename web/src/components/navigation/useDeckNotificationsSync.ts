"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  dispatchPendingNativeNotifications,
  generateDeckNotifications,
} from '@/lib/notifications';
import { InAppNotification, ResearchMaterial, Task, UserProfile } from '@/lib/types';

export function useDeckNotificationsSync(user: UserProfile | null) {
  const [deckTasks, setDeckTasks] = useState<Task[]>([]);
  const [deckMaterials, setDeckMaterials] = useState<ResearchMaterial[]>([]);
  const [serverNotifications, setServerNotifications] = useState<InAppNotification[]>([]);
  const [deckNotificationsCount, setDeckNotificationsCount] = useState<number>(0);

  const deckTasksRef = useRef<Task[]>([]);
  const deckMaterialsRef = useRef<ResearchMaterial[]>([]);
  const serverNotifsRef = useRef<InAppNotification[]>([]);

  const recomputeNotifications = useCallback(() => {
    if (!user) return;
    const list = generateDeckNotifications(
      user,
      deckTasksRef.current,
      deckMaterialsRef.current,
      serverNotifsRef.current
    );
    const unread = list.filter((n) => !n.read && n.isPersonalDeck).length;
    setDeckNotificationsCount(unread);
    dispatchPendingNativeNotifications(list);
  }, [user]);

  const fetchDeckData = useCallback(async () => {
    if (!user) return;
    try {
      const [taskRes, matRes, notifRes] = await Promise.all([
        fetch('/api/tasks', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/materials', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/notifications', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);

      if (taskRes && !taskRes.fromOfflineCache && Array.isArray(taskRes.tasks)) {
        deckTasksRef.current = taskRes.tasks;
        setDeckTasks(taskRes.tasks);
      }
      if (matRes && Array.isArray(matRes.materials)) {
        deckMaterialsRef.current = matRes.materials;
        setDeckMaterials(matRes.materials);
      }
      if (notifRes && Array.isArray(notifRes.notifications)) {
        serverNotifsRef.current = notifRes.notifications;
        setServerNotifications(notifRes.notifications);
      }

      recomputeNotifications();
    } catch {
      // ignore network interruptions
    }
  }, [user, recomputeNotifications]);

  useEffect(() => {
    if (!user) return;
    const initTimer = setTimeout(() => {
      void fetchDeckData();
    }, 0);

    let lastBackgroundSyncAt = Date.now();
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastBackgroundSyncAt < 20000) return;
      lastBackgroundSyncAt = now;
      fetchDeckData();
    };
    window.addEventListener('siep_task_synced', fetchDeckData);
    window.addEventListener('siep_notifications_updated', recomputeNotifications);
    window.addEventListener('storage', recomputeNotifications);
    window.addEventListener('focus', handleVisibility);
    document.addEventListener('visibilitychange', handleVisibility);

    // 60s live sync + 5-min background check to trigger 3-hourly reminders even if staying idle
    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        lastBackgroundSyncAt = Date.now();
        fetchDeckData();
      }
    }, 60000);
    const reminderTick = setInterval(recomputeNotifications, 5 * 60 * 1000);

    return () => {
      clearTimeout(initTimer);
      window.removeEventListener('siep_task_synced', fetchDeckData);
      window.removeEventListener('siep_notifications_updated', recomputeNotifications);
      window.removeEventListener('storage', recomputeNotifications);
      window.removeEventListener('focus', fetchDeckData);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(pollInterval);
      clearInterval(reminderTick);
    };
  }, [user, fetchDeckData, recomputeNotifications]);

  return {
    deckTasks,
    deckMaterials,
    serverNotifications,
    deckNotificationsCount,
  };
}
