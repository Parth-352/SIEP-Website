"use client";

import React, { useMemo, useState } from 'react';
import { Task, WorkLog, TeamId, UserProfile } from '@/lib/types';
import { DashboardTab, SpecialDeadlineFilter } from '@/types/dashboard';
import { computeSquadProgress, summarizeTasks } from '@/lib/taskStats';

import OperationsBanner from './OperationsBanner';
import StatCard from './StatCard';
import OverviewActivityCard from './OverviewActivityCard';
import OverviewFocusQueueCard from './OverviewFocusQueueCard';
import SquadProgressCard from './shared/SquadProgressCard';

interface DashboardOverviewTabProps {
  user?: UserProfile | null;
  tasks: Task[];
  logs: WorkLog[];
  memberDomainIds: TeamId[];
  isCore: boolean;
  isLead: boolean;
  setActiveTab: (tab: DashboardTab) => void;
  setSelectedSubsystemFilter: (filter: string) => void;
  setSpecialDeadlineFilter: (filter: SpecialDeadlineFilter) => void;
  handleOpenTaskDetail?: (task: Task) => void;
}

export default function DashboardOverviewTab({
  user = null,
  tasks,
  logs,
  memberDomainIds,
  isCore,
  isLead,
  setActiveTab,
  setSelectedSubsystemFilter,
  setSpecialDeadlineFilter,
  handleOpenTaskDetail,
}: DashboardOverviewTabProps) {
  const [mobileSecondaryView, setMobileSecondaryView] = useState<'pulse' | 'activity'>('pulse');
  const stats = useMemo(() => summarizeTasks(tasks), [tasks]);
  const squadProgress = useMemo(
    () => computeSquadProgress(tasks, memberDomainIds),
    [tasks, memberDomainIds]
  );

  const navigateToTasks = (
    deadlineFilter: SpecialDeadlineFilter = 'all',
    subsystemFilter = 'all'
  ) => {
    setSpecialDeadlineFilter(deadlineFilter);
    setSelectedSubsystemFilter(subsystemFilter);
    setActiveTab('team_tasks');
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <OperationsBanner
        compact
        subtitle="PROJECT OPERATIONS"
        title="Dashboard"
        description="Squad health, priority focus, and recent activity across all engineering subsystems"
        action={
          isCore || isLead
            ? {
                label: '+ New Task',
                onClick: () => {
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('siep_open_create_modal'));
                  }
                },
              }
            : undefined
        }
      >
        <button
          type="button"
          onClick={() => {
            setActiveTab('meetings');
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('siep_tab_change', { detail: 'meetings' }));
            }
          }}
          className="px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-semibold text-xs sm:text-sm shadow-sm transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <svg className="w-4 h-4 text-emerald-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          <span>Meeting</span>
        </button>
      </OperationsBanner>

      {/* Global KPI Strip — routes directly into filtered Team Tasks */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
        <StatCard
          density="compact"
          label="Total Tasks"
          value={stats.total}
          iconBg="bg-blue-50 text-blue-600 border-blue-100"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
          }
          onClick={() => navigateToTasks('all')}
        />

        <StatCard
          density="compact"
          label="In Progress"
          value={stats.in_progress}
          iconBg="bg-amber-50 text-amber-600 border-amber-100"
          icon={
            <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          }
          onClick={() => navigateToTasks('in_progress')}
        />

        <StatCard
          density="compact"
          label="Completed"
          value={stats.done}
          iconBg="bg-emerald-50 text-emerald-600 border-emerald-100"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          }
          onClick={() => navigateToTasks('done')}
        />

        <StatCard
          density="compact"
          label="Overdue"
          value={stats.overdue}
          iconBg="bg-rose-50 text-rose-600 border-rose-100"
          valueColor="text-rose-600 font-extrabold"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          }
          onClick={() => navigateToTasks('overdue')}
        />
      </div>

      {/* Action Focus Queue + Mobile Switcher + Squad Pulse & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        <div className="lg:col-span-7 space-y-4 sm:space-y-5">
          <OverviewFocusQueueCard
            tasks={tasks}
            user={user}
            memberDomainIds={memberDomainIds}
            onOpenTaskDetail={(t) => handleOpenTaskDetail?.(t)}
            onViewAllTasks={() => navigateToTasks('all')}
          />

          {/* Mobile-only segment switch to keep phone Overview compact */}
          <div className="lg:hidden grid grid-cols-2 gap-1.5 bg-slate-200/70 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setMobileSecondaryView('pulse')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mobileSecondaryView === 'pulse'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              Squad Pulse ({stats.completionPct}%)
            </button>
            <button
              type="button"
              onClick={() => setMobileSecondaryView('activity')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mobileSecondaryView === 'activity'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              Recent Activity
            </button>
          </div>

          <div className={mobileSecondaryView === 'activity' ? 'block' : 'hidden lg:block'}>
            <OverviewActivityCard logs={logs} tasks={tasks} />
          </div>
        </div>

        <div
          className={`${
            mobileSecondaryView === 'pulse' ? 'block' : 'hidden lg:block'
          } lg:col-span-5`}
        >
          <SquadProgressCard
            title="Squad Pulse"
            subtitle={`Overall completion: ${stats.completionPct}%`}
            completionPct={stats.completionPct}
            items={squadProgress}
            variant="overview"
            actionLabel="Teams"
            onAction={() => setActiveTab('teams')}
            onSelectSquad={(squadId) => navigateToTasks('all', squadId)}
          />
        </div>
      </div>
    </div>
  );
}
