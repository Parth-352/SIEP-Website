"use client";

import React, { useMemo } from 'react';
import { Task, TeamId, UserProfile } from '@/lib/types';
import { getDomainBadge } from '@/constants/dashboard';
import { TASK_STATUS_META, getPriorityMeta } from '@/components/shared/statusConfig';
import { isTaskAssignedToUser } from '@/lib/taskMatching';
import { formatShortDueDate, getLocalMidnightMs, isTaskOverdue } from '@/utils/dateUtils';
import { formatRelativeActivityTime } from '@/lib/taskStats';
import CollapsibleDashboardCard from './shared/CollapsibleDashboardCard';

interface OverviewFocusQueueCardProps {
  tasks: Task[];
  user: UserProfile | null;
  memberDomainIds: TeamId[];
  onOpenTaskDetail: (task: Task) => void;
  onViewAllTasks: () => void;
}

const MAX_FOCUS_ITEMS = 5;

/**
 * Lean Top-5 priority queue replacing the duplicate full task browser in Overview.
 * Ranks: Overdue -> Assigned to user -> User squad active -> Latest open tasks.
 */
export default function OverviewFocusQueueCard({
  tasks,
  user,
  memberDomainIds,
  onOpenTaskDetail,
  onViewAllTasks,
}: OverviewFocusQueueCardProps) {
  const { focusTasks, activeCount } = useMemo(() => {
    const todayMs = getLocalMidnightMs();
    const open = tasks.filter((t) => t.status !== 'done');

    const score = (task: Task) => {
      let s = 0;
      if (isTaskOverdue(task, todayMs)) s += 40;
      if (user && isTaskAssignedToUser(task, user)) s += 20;
      if (memberDomainIds.includes(task.teamId)) s += 10;
      if (task.priority === 'high') s += 5;
      return s;
    };

    const sorted = [...open].sort((a, b) => {
      const diff = score(b) - score(a);
      if (diff !== 0) return diff;
      return (
        Math.max(b.assignedAt || 0, b.createdAt || 0) -
        Math.max(a.assignedAt || 0, a.createdAt || 0)
      );
    });

    return {
      focusTasks: sorted.slice(0, MAX_FOCUS_ITEMS),
      activeCount: open.length,
    };
  }, [tasks, user, memberDomainIds]);

  return (
    <CollapsibleDashboardCard
      title="Action Focus"
      subtitle={`Top ${focusTasks.length} of ${activeCount} open deliverables`}
      collapsedBadge={focusTasks.length}
      actionLabel="Open Team Tasks"
      onAction={onViewAllTasks}
      iconClassName="bg-amber-50 text-amber-600"
      icon={
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
          />
        </svg>
      }
    >
      {focusTasks.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400 font-sans border border-dashed border-slate-200 rounded-xl">
          All deliverables complete. Open Team Tasks to add new items.
        </div>
      ) : (
        <div className="space-y-2">
          {focusTasks.map((task) => {
            const domainBadge = getDomainBadge(task.teamId);
            const statusMeta = TASK_STATUS_META[task.status] || TASK_STATUS_META.todo;
            const priorityMeta = getPriorityMeta(task.priority);
            const isMine = user ? isTaskAssignedToUser(task, user) : false;
            const overdue = isTaskOverdue(task);
            const assignedTime = Math.max(task.assignedAt || 0, task.createdAt || 0);

            return (
              <div
                key={task.id}
                onClick={() => onOpenTaskDetail(task)}
                className={`p-2.5 sm:p-3 rounded-xl border transition-all active:scale-[0.99] cursor-pointer hover:shadow-xs flex items-center justify-between gap-2.5 sm:gap-3 ${
                  overdue
                    ? 'border-rose-200 bg-rose-50/35 hover:border-rose-400'
                    : isMine
                    ? 'border-orange-200 bg-orange-50/30 hover:border-orange-400'
                    : 'border-slate-200/80 bg-slate-50/40 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`px-1.5 sm:px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border shrink-0 ${domainBadge.bg}`}>
                      {domainBadge.code}
                    </span>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate min-w-0 flex-1">
                      {task.title}
                    </h4>
                    {overdue && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-bold uppercase shrink-0">
                        Overdue
                      </span>
                    )}
                    {!overdue && isMine && (
                      <span className="px-1.5 py-0.5 rounded bg-orange-500 text-white text-[9px] font-bold uppercase shrink-0">
                        Assigned
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusMeta.badgeClass}`}>
                      {statusMeta.icon}
                      <span>{statusMeta.label}</span>
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${priorityMeta.pillClass}`}>
                      {priorityMeta.label}
                    </span>
                    <span>{formatRelativeActivityTime(assignedTime, 'Just now')}</span>
                    {task.dueDate && <span>&bull; {formatShortDueDate(task.dueDate)}</span>}
                  </div>
                </div>

                <span className="text-slate-400 text-xs shrink-0">&rarr;</span>
              </div>
            );
          })}
        </div>
      )}
    </CollapsibleDashboardCard>
  );
}
