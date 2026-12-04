"use client";

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { DashboardTab } from '@/types/dashboard';

const VALID_DASHBOARD_TABS: readonly DashboardTab[] = [
  'dashboard',
  'team_tasks',
  'my_tasks',
  'profile',
  'teams',
  'videos',
  'metrics',
  'materials',
  'meetings',
  'roles',
  'accounts',
];

function isValidDashboardTab(tab: string | null | undefined): tab is DashboardTab {
  return Boolean(tab && VALID_DASHBOARD_TABS.includes(tab as DashboardTab));
}

function normalizeDashboardTab(raw: unknown): DashboardTab | null {
  if (typeof raw !== 'string') return null;
  if (raw === 'kanban' || raw === 'tasks') return 'team_tasks';
  if (raw === 'reports') return 'metrics';
  return isValidDashboardTab(raw) ? raw : null;
}

interface UseDashboardNavigationOptions {
  user: { teamId?: string } | null;
  onOpenActivityDrawer: () => void;
  onOpenBackupModal: () => void;
  onOpenCreateModal: () => void;
  onSelectTaskById: (taskId: string) => void;
}

export function useDashboardNavigation({
  user,
  onOpenActivityDrawer,
  onOpenBackupModal,
  onOpenCreateModal,
  onSelectTaskById,
}: UseDashboardNavigationOptions) {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [prevTabParam, setPrevTabParam] = useState(tabParam);
  const [activeTab, setActiveTab] = useState<DashboardTab>(
    () => normalizeDashboardTab(tabParam) ?? 'dashboard'
  );

  // Sync URL query tab parameter changes during render
  if (tabParam !== prevTabParam) {
    setPrevTabParam(tabParam);
    const nextTab = normalizeDashboardTab(tabParam);
    if (nextTab) {
      setActiveTab(nextTab);
    }
  }

  // Handle immediate tab change dispatched from Burger Menu or Global Nav
  useEffect(() => {
    const handleCustomTab = (e: Event) => {
      const nextTab = normalizeDashboardTab((e as CustomEvent).detail);
      if (nextTab) {
        setActiveTab(nextTab);
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          url.searchParams.set('tab', nextTab);
          window.history.pushState(null, '', url.toString());
        }
      }
    };
    window.addEventListener('siep_tab_change', handleCustomTab);
    return () => window.removeEventListener('siep_tab_change', handleCustomTab);
  }, []);

  // Browser back and forward button navigation support
  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const nextTab = normalizeDashboardTab(params.get('tab'));
      if (nextTab) {
        setActiveTab(nextTab);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Global event listeners for desktop navigation and action shortcuts
  useEffect(() => {
    window.addEventListener('siep_open_activity_drawer', onOpenActivityDrawer);
    window.addEventListener('siep_open_backup_modal', onOpenBackupModal);
    window.addEventListener('siep_open_create_modal', onOpenCreateModal);

    return () => {
      window.removeEventListener('siep_open_activity_drawer', onOpenActivityDrawer);
      window.removeEventListener('siep_open_backup_modal', onOpenBackupModal);
      window.removeEventListener('siep_open_create_modal', onOpenCreateModal);
    };
  }, [onOpenActivityDrawer, onOpenBackupModal, onOpenCreateModal]);

  // Handle open task events
  useEffect(() => {
    const handleOpenTask = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.taskId) {
        onSelectTaskById(detail.taskId);
      }
    };
    window.addEventListener('siep_open_task', handleOpenTask);
    return () => window.removeEventListener('siep_open_task', handleOpenTask);
  }, [onSelectTaskById]);

  // Security guard: If non-core squad selects accounts tab, project to team_tasks
  const effectiveActiveTab: DashboardTab =
    activeTab === 'accounts' && user && user.teamId !== 'core'
      ? 'team_tasks'
      : activeTab;

  return {
    activeTab: effectiveActiveTab,
    setActiveTab,
  };
}
