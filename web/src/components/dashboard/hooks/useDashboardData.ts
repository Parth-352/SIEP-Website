"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import { Task, WorkLog, ActivityEvent, UserProfile } from '@/lib/types';
import { TASKS_STORAGE_KEY } from '@/constants/dashboard';
import { MemberCredential } from '@/types/dashboard';
import {
  getOfflineCachedTasks,
  cacheOfflineTasks,
  getOfflineCachedLogs,
  cacheOfflineLogs,
  getOutboxItems,
} from '@/lib/offlineDb';

interface UseDashboardDataOptions {
  user: UserProfile | null;
  isCoreAdmin: boolean;
  activeTab: string;
}

export function useDashboardData({ user, isCoreAdmin, activeTab }: UseDashboardDataOptions) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [logs, setLogs] = useState<WorkLog[]>([]);
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [, setLoadingData] = useState(true);
  const [pendingQueueCount, setPendingQueueCount] = useState<number>(0);
  const [lastReadActivityTimestamp, setLastReadActivityTimestamp] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    try {
      const stored = localStorage.getItem('siep_last_read_activity');
      return stored ? Number(stored) : 0;
    } catch {
      return 0;
    }
  });
  const [isManualSyncing, setIsManualSyncing] = useState(false);

  const hasFreshTasksRef = useRef(false);
  const hasFreshLogsRef = useRef(false);

  const [teamCredentials, setTeamCredentials] = useState<Record<string, { password: string; isCustom: boolean }>>({});
  const [memberCredentials, setMemberCredentials] = useState<MemberCredential[]>([]);

  const persistTasksLocal = useCallback((updatedTasks: Task[]) => {
    setTasks(updatedTasks);
    try {
      localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updatedTasks));
    } catch (e) {
      console.warn('Error saving local tasks cache:', e);
    }
  }, []);

  const loadCredentials = useCallback(() => {
    if (user && isCoreAdmin) {
      fetch('/api/passwords', { cache: 'no-store' })
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            if (data.passwords) setTeamCredentials(data.passwords);
            if (data.memberCredentials) setMemberCredentials(data.memberCredentials);
          }
        })
        .catch(() => {});
    }
  }, [user, isCoreAdmin]);

  useEffect(() => {
    loadCredentials();
  }, [loadCredentials, activeTab]);

  const loadDashboardData = useCallback(async () => {
    if (!user) return;

    // Hydrate from offline IndexedDB ONLY if network data has not already arrived
    getOfflineCachedTasks().then((cached) => {
      if (!hasFreshTasksRef.current && cached && cached.length > 0) setTasks(cached);
    });
    getOfflineCachedLogs().then((cached) => {
      if (!hasFreshLogsRef.current && cached && cached.length > 0) setLogs(cached);
    });

    try {
      const [tasksRes, logsRes] = await Promise.all([
        fetch('/api/tasks', { cache: 'no-store' }),
        fetch('/api/logs', { cache: 'no-store' }),
      ]);
      const tasksData = await tasksRes.json();
      const logsData = await logsRes.json();

      if (tasksRes.ok && tasksData.success && !tasksData.fromOfflineCache && Array.isArray(tasksData.tasks)) {
        hasFreshTasksRef.current = true;
        persistTasksLocal(tasksData.tasks);
        cacheOfflineTasks(tasksData.tasks);
      }
      if (Array.isArray(tasksData.activities)) {
        setActivities(tasksData.activities);
      }
      if (logsRes.ok && logsData.success && !logsData.fromOfflineCache && Array.isArray(logsData.logs)) {
        hasFreshLogsRef.current = true;
        setLogs(logsData.logs);
        cacheOfflineLogs(logsData.logs);
      }
    } catch (err) {
      console.warn('Network offline or failed, using cached dashboard data:', err);
    } finally {
      setLoadingData(false);
    }
  }, [user, persistTasksLocal]);

  // Listen to background sync updates, window focus, and tab visibility
  useEffect(() => {
    const handleSync = () => loadDashboardData();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') loadDashboardData();
    };
    window.addEventListener('siep_task_synced', handleSync);
    window.addEventListener('siep_log_synced', handleSync);
    window.addEventListener('focus', handleSync);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('siep_task_synced', handleSync);
      window.removeEventListener('siep_log_synced', handleSync);
      window.removeEventListener('focus', handleSync);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadDashboardData]);

  useEffect(() => {
    if (!user) return;
    const initTimer = setTimeout(() => {
      void loadDashboardData();
    }, 0);
    return () => clearTimeout(initTimer);
  }, [user, loadDashboardData]);

  // 10s Live Sync + Outbox Queue Monitoring (replaces direct client Firestore listener)
  useEffect(() => {
    const checkQueue = async () => {
      try {
        const items = await getOutboxItems();
        setPendingQueueCount(items.filter((it) => it.status === 'queued').length);
      } catch {}
    };
    checkQueue();

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        fetch('/api/tasks', { cache: 'no-store' })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.success && !data.fromOfflineCache && Array.isArray(data.tasks)) {
              hasFreshTasksRef.current = true;
              persistTasksLocal(data.tasks);
              cacheOfflineTasks(data.tasks);
            }
            if (Array.isArray(data?.activities)) {
              setActivities(data.activities);
            }
          })
          .catch(() => {});
        checkQueue();
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [persistTasksLocal]);

  const handleManualSync = async () => {
    setIsManualSyncing(true);
    try {
      await loadDashboardData();
    } finally {
      setTimeout(() => setIsManualSyncing(false), 600);
    }
  };

  return {
    tasks,
    setTasks,
    logs,
    setLogs,
    activities,
    pendingQueueCount,
    lastReadActivityTimestamp,
    setLastReadActivityTimestamp,
    isManualSyncing,
    teamCredentials,
    memberCredentials,
    loadCredentials,
    loadDashboardData,
    persistTasksLocal,
    handleManualSync,
  };
}
