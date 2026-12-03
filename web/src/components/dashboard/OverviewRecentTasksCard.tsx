"use client";

import React, { useMemo, useState } from 'react';
import { Task, TaskStatus, TeamId, UserProfile } from '@/lib/types';
import { getDomainBadge, STATUS_COLUMNS } from '@/constants/dashboard';
import { TASK_STATUS_META, getPriorityMeta } from '@/components/shared/statusConfig';
import { isTaskAssignedToUser } from '@/lib/taskMatching';
import { formatShortDueDate } from '@/utils/dateUtils';
import { getAvatarColorClass, getMemberInitials } from '@/utils/avatarUtils';

interface OverviewRecentTasksCardProps {
  tasks: Task[];
  user: UserProfile | null;
  hasLeadAccess: boolean;
  memberDomainIds: TeamId[];
  onOpenTaskDetail: (task: Task) => void;
  onViewAllTasks: () => void;
}

function formatAssignedAgo(ts?: number): string {
  if (!ts) return 'Just now';
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function OverviewRecentTasksCard({
  tasks,
  user,
  hasLeadAccess,
  memberDomainIds,
  onOpenTaskDetail,
  onViewAllTasks,
}: OverviewRecentTasksCardProps) {
  const [stageFilter, setStageFilter] = useState<'all' | TaskStatus>('all');

  // Leads (Captain, Vice Captain, Core, Domain Leads) see ALL works;
  // Members see tasks assigned to them (regardless of domain) + tasks in their domains.
  const recentTasks = useMemo(() => {
    const visible = tasks.filter((task) => {
      if (stageFilter !== 'all' && task.status !== stageFilter) return false;
      if (hasLeadAccess) return true;
      const isMyDomain = memberDomainIds.includes(task.teamId);
      const isAssigned = user ? isTaskAssignedToUser(task, user) : false;
      const isCreator = Boolean(
        user?.email &&
        task.createdByEmail &&
        task.createdByEmail.toLowerCase() === user.email.toLowerCase().trim()
      );
      return isMyDomain || isAssigned || isCreator;
    });

    // Strict order: Last assigned / created task strictly on top
    return visible.sort(
      (a, b) => Math.max(b.assignedAt || 0, b.createdAt || 0) - Math.max(a.assignedAt || 0, a.createdAt || 0)
    );
  }, [tasks, stageFilter, hasLeadAccess, memberDomainIds, user]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 font-sans">Recent Assigned Tasks</h3>
          <p className="text-xs text-slate-500 font-sans">
            {hasLeadAccess
              ? 'All 8 squads visible to Leads — latest assigned on top'
              : 'Your squads & tasks assigned to you — latest assigned on top'}
          </p>
        </div>

        <button
          type="button"
          onClick={onViewAllTasks}
          className="text-xs font-semibold text-slate-600 hover:text-orange-600 transition-colors inline-flex items-center gap-1 cursor-pointer shrink-0 self-start sm:self-auto"
        >
          <span>Open Task Board</span>
          <span>&rarr;</span>
        </button>
      </div>

      {/* Stage Filter Strip (last assigned on top within selected stage) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
        <button
          type="button"
          onClick={() => setStageFilter('all')}
          className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all ${
            stageFilter === 'all'
              ? 'bg-[#0e131f] text-white shadow-xs'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
          }`}
        >
          All ({tasks.filter((t) => hasLeadAccess || memberDomainIds.includes(t.teamId) || (user && isTaskAssignedToUser(t, user))).length})
        </button>
        {STATUS_COLUMNS.map((col) => (
          <button
            key={col.id}
            type="button"
            onClick={() => setStageFilter(col.id)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all ${
              stageFilter === col.id
                ? 'bg-[#0e131f] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            {col.label}
          </button>
        ))}
      </div>

      {recentTasks.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400 font-sans border border-dashed border-slate-200 rounded-xl">
          No assigned tasks found for this filter.
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
          {recentTasks.slice(0, 12).map((task) => {
            const domainBadge = getDomainBadge(task.teamId);
            const statusMeta = TASK_STATUS_META[task.status] || TASK_STATUS_META.todo;
            const priorityMeta = getPriorityMeta(task.priority);
            const isAssignedToMe = user ? isTaskAssignedToUser(task, user) : false;
            const isMyDomain = memberDomainIds.includes(task.teamId);
            const assignedTime = Math.max(task.assignedAt || 0, task.createdAt || 0);

            return (
              <div
                key={task.id}
                onClick={() => onOpenTaskDetail(task)}
                className={`p-3 rounded-xl border transition-all cursor-pointer hover:shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                  isAssignedToMe || isMyDomain
                    ? 'border-orange-300 bg-orange-50/35 hover:border-orange-500'
                    : 'border-slate-200/80 bg-slate-50/40 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border shrink-0 ${domainBadge.bg}`}>
                      {domainBadge.code}
                    </span>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      {task.title}
                    </h4>
                    {isAssignedToMe && (
                      <span className="px-1.5 py-0.5 rounded bg-orange-500 text-white text-[9px] font-bold uppercase tracking-wider shrink-0">
                        Assigned to You
                      </span>
                    )}
                    {!isAssignedToMe && isMyDomain && (
                      <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-700 border border-orange-200 text-[9px] font-bold uppercase tracking-wider shrink-0">
                        Your Domain
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 flex-wrap text-[11px] text-slate-500">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusMeta.badgeClass}`}>
                      {statusMeta.icon}
                      <span>{statusMeta.label}</span>
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${priorityMeta.pillClass}`}>
                      {priorityMeta.label}
                    </span>
                    <span>Assigned {formatAssignedAgo(assignedTime)}</span>
                    {task.dueDate && <span>&bull; {formatShortDueDate(task.dueDate)}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {task.assignedMembers && task.assignedMembers.length > 0 ? (
                    <div className="flex items-center -space-x-1.5">
                      {task.assignedMembers.slice(0, 3).map((name) => (
                        <span
                          key={name}
                          title={name}
                          className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[9px] font-bold border-2 border-white uppercase shadow-2xs ${getAvatarColorClass(name)}`}
                        >
                          {getMemberInitials(name)}
                        </span>
                      ))}
                      {task.assignedMembers.length > 3 && (
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full text-[9px] font-bold bg-slate-200 text-slate-700 border-2 border-white">
                          +{task.assignedMembers.length - 3}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-400 italic">Unassigned</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
