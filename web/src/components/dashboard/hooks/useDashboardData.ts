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

  const userEmail = user?.email || '';

  const loadCredentials = useCallback(() => {
    if (userEmail && isCoreAdmin) {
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
  }, [userEmail, isCoreAdmin]);

  useEffect(() => {
    if (activeTab === 'accounts') {
      loadCredentials();
    }
  }, [loadCredentials, activeTab]);

  const loadDashboardData = useCallback(async () => {
    if (!userEmail) return;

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
      const tasksData = await tasksRes.json().catch(() => null);
      const logsData = await logsRes.json().catch(() => null);

      if (
        tasksRes.ok &&
        tasksData?.success &&
        !tasksData.fromOfflineCache &&
        Array.isArray(tasksData.tasks) &&
        (tasksData.source !== 'local' || tasksData.tasks.length > 0 || !hasFreshTasksRef.current)
      ) {
        if (tasksData.source !== 'local' || tasksData.tasks.length > 0) {
          hasFreshTasksRef.current = true;
        }
        persistTasksLocal(tasksData.tasks);
        cacheOfflineTasks(tasksData.tasks);
      }
      if (tasksRes.ok && Array.isArray(tasksData?.activities)) {
        setActivities(tasksData.activities);
      }
      if (
        logsRes.ok &&
        logsData?.success &&
        !logsData.fromOfflineCache &&
        Array.isArray(logsData.logs) &&
        (logsData.source !== 'local' || logsData.logs.length > 0 || !hasFreshLogsRef.current)
      ) {
        if (logsData.source !== 'local' || logsData.logs.length > 0) {
          hasFreshLogsRef.current = true;
        }
        setLogs(logsData.logs);
        cacheOfflineLogs(logsData.logs);
      }
    } catch (err) {
      console.warn('Network offline or failed, using cached dashboard data:', err);
    } finally {
      setLoadingData(false);
    }
  }, [userEmail, persistTasksLocal]);

  // Listen to background sync updates, window focus, and tab visibility
  useEffect(() => {
    let lastFocusRefreshAt = Date.now();
    const handleSync = () => loadDashboardData();
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastFocusRefreshAt < 15000) return;
      lastFocusRefreshAt = now;
      loadDashboardData();
    };
    window.addEventListener('siep_task_synced', handleSync);
    window.addEventListener('siep_log_synced', handleSync);
    window.addEventListener('focus', handleVisibility);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('siep_task_synced', handleSync);
      window.removeEventListener('siep_log_synced', handleSync);
      window.removeEventListener('focus', handleVisibility);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadDashboardData]);

  useEffect(() => {
    if (!userEmail) return;
    const initTimer = setTimeout(() => {
      void loadDashboardData();
    }, 0);
    return () => clearTimeout(initTimer);
  }, [userEmail, loadDashboardData]);

  // 45s Live Sync + Outbox Queue Monitoring (preserves cached state on 503/quota spikes)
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
          .then((res) => (res.ok ? res.json().catch(() => null) : null))
          .then((data) => {
            if (
              data?.success &&
              !data.fromOfflineCache &&
              Array.isArray(data.tasks) &&
              (data.source !== 'local' || data.tasks.length > 0 || !hasFreshTasksRef.current)
            ) {
              if (data.source !== 'local' || data.tasks.length > 0) {
                hasFreshTasksRef.current = true;
              }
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
    }, 45000);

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
