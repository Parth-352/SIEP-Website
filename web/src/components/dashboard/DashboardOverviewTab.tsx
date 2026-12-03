"use client";

import React, { useMemo } from 'react';
import { TEAMS_LIST } from '@/lib/teams';
import { Task, WorkLog, TeamId, UserProfile } from '@/lib/types';
import { DashboardTab, SpecialDeadlineFilter } from '@/types/dashboard';
import { getDomainBadge } from '@/constants/dashboard';
import { isTaskAssignedToUser } from '@/lib/taskMatching';

import OperationsBanner from './OperationsBanner';
import StatCard from './StatCard';
import OverviewActivityCard from './OverviewActivityCard';
import OverviewRecentTasksCard from './OverviewRecentTasksCard';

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
  const hasLeadAccess = Boolean(
    isCore || isLead || user?.isCore || user?.isLead || (user?.tier && user.tier <= 2)
  );

  // Leads see full global KPIs; regular members see their domains + tasks directly assigned to them
  const scopedDashboardTasks = useMemo(() => {
    if (hasLeadAccess) return tasks;
    return tasks.filter(
      (t) =>
        memberDomainIds.includes(t.teamId) ||
        (user ? isTaskAssignedToUser(t, user) : false)
    );
  }, [tasks, hasLeadAccess, memberDomainIds, user]);
  // Pin member's assigned squads first on BOTH Mobile and Desktop
  const prioritizedTeams = useMemo(() => {
    return [...TEAMS_LIST]
      .filter((t) => t.id !== 'core')
      .sort((a, b) => {
        const aIsMine = memberDomainIds.includes(a.id);
        const bIsMine = memberDomainIds.includes(b.id);
        if (aIsMine && !bIsMine) return -1;
        if (!aIsMine && bIsMine) return 1;
        return 0;
      });
  }, [memberDomainIds]);

  const totalTasksCount = scopedDashboardTasks.length;
  const inProgressTasksCount = useMemo(
    () => scopedDashboardTasks.filter((t) => t.status === 'in_progress').length,
    [scopedDashboardTasks]
  );
  const completedTasksCount = useMemo(
    () => scopedDashboardTasks.filter((t) => t.status === 'done').length,
    [scopedDashboardTasks]
  );

  const overdueCount = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return scopedDashboardTasks.filter((t) => {
      if (t.status === 'done' || !t.dueDate) return false;
      const parts = t.dueDate.split('-');
      if (parts.length !== 3) return false;
      const due = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]), 23, 59, 59);
      return due.getTime() < today.getTime();
    }).length;
  }, [scopedDashboardTasks]);

  const jumpToTasks = (filter: SpecialDeadlineFilter) => {
    setSelectedSubsystemFilter('all');
    setSpecialDeadlineFilter(filter);
    setActiveTab('team_tasks');
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <OperationsBanner
        subtitle="PROJECT OPERATIONS"
        title="Dashboard"
        description="Monitor vehicle engineering progress, subsystem telemetry, and recent activities"
      />

      {/* Unified 4 KPI Cards (2x2 on Mobile, 4-col on Desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label="Total Tasks"
          value={totalTasksCount}
          iconBg="bg-blue-50 text-blue-600 border-blue-100"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
          }
          onClick={() => jumpToTasks('all')}
        />

        <StatCard
          label="In Progress"
          value={inProgressTasksCount}
          iconBg="bg-amber-50 text-amber-600 border-amber-100"
          icon={
            <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          }
          onClick={() => jumpToTasks('in_progress')}
        />

        <StatCard
          label="Completed"
          value={completedTasksCount}
          iconBg="bg-emerald-50 text-emerald-600 border-emerald-100"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          }
          onClick={() => jumpToTasks('done')}
        />

        <StatCard
          label="Overdue"
          value={overdueCount}
          iconBg="bg-rose-50 text-rose-600 border-rose-100"
          valueColor="text-rose-600 font-extrabold"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          }
          onClick={() => jumpToTasks('overdue')}
        />
      </div>

      {/* Recent Assigned Tasks (Newest Assigned First; Leads see all squads) */}
      <OverviewRecentTasksCard
        tasks={tasks}
        user={user}
        hasLeadAccess={hasLeadAccess}
        memberDomainIds={memberDomainIds}
        onOpenTaskDetail={(t) => {
          if (handleOpenTaskDetail) handleOpenTaskDetail(t);
          else jumpToTasks('all');
        }}
        onViewAllTasks={() => jumpToTasks('all')}
      />

      {/* Unified 2-Column Content: Squad Progress & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 font-sans">Team Progress</h3>
                <p className="text-xs text-slate-500 font-sans">
                  Completion across all 8 engineering squads
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('teams')}
              className="text-xs font-semibold text-slate-600 hover:text-orange-600 transition-colors flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span>View Teams</span>
              <span className="text-sm font-normal">&rarr;</span>
            </button>
          </div>

          <div className="space-y-2.5 pt-1">
            {prioritizedTeams.map((squad) => {
              const squadTasks = tasks.filter((t) => t.teamId === squad.id);
              const squadCompleted = squadTasks.filter((t) => t.status === 'done').length;
              const squadTotal = squadTasks.length;
              const pct = squadTotal > 0 ? Math.round((squadCompleted / squadTotal) * 100) : 0;
              const domainBadge = getDomainBadge(squad.id);
              const isMySquad = memberDomainIds.includes(squad.id);

              return (
                <div
                  key={squad.id}
                  onClick={() => {
                    setSpecialDeadlineFilter('all');
                    setSelectedSubsystemFilter(squad.id);
                    setActiveTab('team_tasks');
                  }}
                  className="flex items-center gap-2.5 sm:gap-3.5 hover:bg-slate-50/80 p-2 rounded-xl transition-colors cursor-pointer group"
                >
                  <span className={`w-12 sm:w-14 text-center py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border shrink-0 ${domainBadge.bg}`}>
                    {domainBadge.code}
                  </span>

                  <div className="w-28 sm:w-44 truncate shrink-0 flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-800 font-sans truncate group-hover:text-orange-600 transition-colors">
                      {squad.shortName}
                    </span>
                    {isMySquad && (
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" title="Your Squad" />
                    )}
                  </div>

                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <span className="text-xs font-bold text-slate-900 font-sans w-9 text-right shrink-0 tabular-nums">
                    {pct}%
                  </span>

                  <span className="hidden sm:inline text-xs text-slate-400 font-medium font-sans w-12 text-right shrink-0 tabular-nums">
                    {squadCompleted} / {squadTotal}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <OverviewActivityCard logs={logs} tasks={tasks} />
      </div>
    </div>
  );
}
