"use client";

import React, { useMemo, useState } from 'react';
import { Task, TaskStatus, TeamId, UserProfile } from '@/lib/types';
import { TEAMS } from '@/lib/teams';
import { getDomainBadge, STATUS_COLUMNS } from '@/constants/dashboard';
import { TASK_STATUS_META, getPriorityMeta } from '@/components/shared/statusConfig';
import { isTaskAssignedToUser } from '@/lib/taskMatching';
import { formatShortDueDate } from '@/utils/dateUtils';
import { getAvatarColorClass, getMemberInitials } from '@/utils/avatarUtils';

export type DashboardOverviewTaskFilter = 'all' | TaskStatus | 'overdue';

interface OverviewRecentTasksCardProps {
  tasks: Task[];
  user: UserProfile | null;
  memberDomainIds: TeamId[];
  activeFilter: DashboardOverviewTaskFilter;
  onFilterChange: (filter: DashboardOverviewTaskFilter) => void;
  selectedSquadFilter: string;
  onClearSquadFilter: () => void;
  onOpenTaskDetail: (task: Task) => void;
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
  memberDomainIds,
  activeFilter,
  onFilterChange,
  selectedSquadFilter,
  onClearSquadFilter,
  onOpenTaskDetail,
}: OverviewRecentTasksCardProps) {
  const [search, setSearch] = useState('');

  // Everyone sees ALL project tasks in Dashboard, sorted strictly last-assigned on top
  const recentTasks = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const q = search.trim().toLowerCase();

    return tasks
      .filter((task) => {
        if (selectedSquadFilter !== 'all' && task.teamId !== selectedSquadFilter) return false;
        if (activeFilter === 'overdue') {
          if (task.status === 'done' || !task.dueDate) return false;
          const parts = task.dueDate.split('-');
          if (parts.length !== 3) return false;
          const due = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]), 23, 59, 59);
          if (due.getTime() >= today.getTime()) return false;
        } else if (activeFilter !== 'all' && task.status !== activeFilter) {
          return false;
        }
        if (q) {
          const hit =
            task.title.toLowerCase().includes(q) ||
            task.teamId.toLowerCase().includes(q) ||
            (task.assignedMembers || []).some((m) => m.toLowerCase().includes(q));
          if (!hit) return false;
        }
        return true;
      })
      .sort(
        (a, b) => Math.max(b.assignedAt || 0, b.createdAt || 0) - Math.max(a.assignedAt || 0, a.createdAt || 0)
      );
  }, [tasks, activeFilter, selectedSquadFilter, search]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 font-sans">All Team Tasks</h3>
          <p className="text-xs text-slate-500 font-sans">
            All project tasks across every squad — latest assigned on top ({recentTasks.length})
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedSquadFilter !== 'all' && (
            <button
              type="button"
              onClick={onClearSquadFilter}
              className="px-2.5 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200 text-[11px] font-bold cursor-pointer hover:bg-orange-100"
            >
              {TEAMS[selectedSquadFilter as TeamId]?.shortName || selectedSquadFilter} &times;
            </button>
          )}
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tasks or assignees..."
            className="w-44 sm:w-56 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-sans text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-orange-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Uniform 4 Stages + All + Overdue Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
        <button
          type="button"
          onClick={() => onFilterChange('all')}
          className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all ${
            activeFilter === 'all' ? 'bg-[#0e131f] text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
          }`}
        >
          All ({tasks.length})
        </button>
        {STATUS_COLUMNS.map((col) => {
          const count = tasks.filter((t) => t.status === col.id).length;
          return (
            <button
              key={col.id}
              type="button"
              onClick={() => onFilterChange(col.id)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all ${
                activeFilter === col.id ? 'bg-[#0e131f] text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
              }`}
            >
              {col.label} ({count})
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onFilterChange('overdue')}
          className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all ${
            activeFilter === 'overdue' ? 'bg-rose-600 text-white shadow-xs' : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
          }`}
        >
          Overdue
        </button>
      </div>

      {recentTasks.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400 font-sans border border-dashed border-slate-200 rounded-xl">
          No tasks match the selected stage or filter.
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
          {recentTasks.map((task) => {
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
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">{task.title}</h4>
                    {isAssignedToMe && (
                      <span className="px-1.5 py-0.5 rounded bg-orange-500 text-white text-[9px] font-bold uppercase shrink-0">
                        Assigned
                      </span>
                    )}
                    {!isAssignedToMe && isMyDomain && (
                      <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-700 border border-orange-200 text-[9px] font-bold uppercase shrink-0">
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
