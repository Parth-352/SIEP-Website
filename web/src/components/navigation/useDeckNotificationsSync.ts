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

  const userRef = useRef<UserProfile | null>(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);
  const deckTasksRef = useRef<Task[]>([]);
  const deckMaterialsRef = useRef<ResearchMaterial[]>([]);
  const serverNotifsRef = useRef<InAppNotification[]>([]);

  const recomputeNotifications = useCallback(() => {
    const activeUser = userRef.current;
    if (!activeUser) return;
    const list = generateDeckNotifications(
      activeUser,
      deckTasksRef.current,
      deckMaterialsRef.current,
      serverNotifsRef.current
    );
    const unread = list.filter((n) => !n.read && n.isPersonalDeck).length;
    setDeckNotificationsCount(unread);
    dispatchPendingNativeNotifications(list);
  }, []);

  const fetchDeckData = useCallback(async () => {
    if (!userRef.current) return;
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
  }, [recomputeNotifications]);

  const userEmail = user?.email || '';
  useEffect(() => {
    if (!userEmail) return;
    const initTimer = setTimeout(() => {
      void fetchDeckData();
    }, 0);

    let lastBackgroundSyncAt = Date.now();
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastBackgroundSyncAt < 45000) return;
      lastBackgroundSyncAt = now;
      fetchDeckData();
    };
    window.addEventListener('siep_task_synced', fetchDeckData);
    window.addEventListener('siep_notifications_updated', recomputeNotifications);
    window.addEventListener('storage', recomputeNotifications);
    window.addEventListener('focus', handleVisibility);
    document.addEventListener('visibilitychange', handleVisibility);

    // 120s live sync + 5-min background check to trigger 3-hourly reminders even if staying idle
    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        lastBackgroundSyncAt = Date.now();
        fetchDeckData();
      }
    }, 120000);
    const reminderTick = setInterval(recomputeNotifications, 5 * 60 * 1000);

    return () => {
      clearTimeout(initTimer);
      window.removeEventListener('siep_task_synced', fetchDeckData);
      window.removeEventListener('siep_notifications_updated', recomputeNotifications);
      window.removeEventListener('storage', recomputeNotifications);
      window.removeEventListener('focus', handleVisibility);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(pollInterval);
      clearInterval(reminderTick);
    };
  }, [userEmail, fetchDeckData, recomputeNotifications]);

  return {
    deckTasks,
    deckMaterials,
    serverNotifications,
    deckNotificationsCount,
  };
}
