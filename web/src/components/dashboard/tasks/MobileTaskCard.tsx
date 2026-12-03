"use client";

import React from 'react';
import { TEAMS } from '@/lib/teams';
import { Task, TaskStatus } from '@/lib/types';
import { getDomainBadge } from '@/constants/dashboard';
import { getPriorityMeta } from '@/components/shared/statusConfig';
import { formatShortDueDate } from '@/utils/dateUtils';

interface MobileTaskCardProps {
  task: Task;
  isDomainHighlighted?: boolean;
  isAssignedHighlighted?: boolean;
  canApproveCompletion: boolean;
  onOpenDetail: (task: Task) => void;
  onMoveStatus: (e: React.MouseEvent, taskId: string, newStatus: TaskStatus) => void;
}

export default function MobileTaskCard({
  task,
  isDomainHighlighted = false,
  isAssignedHighlighted = false,
  canApproveCompletion,
  onOpenDetail,
  onMoveStatus,
}: MobileTaskCardProps) {
  const taskTeam = TEAMS[task.teamId];
  const domainBadge = getDomainBadge(task.teamId);
  const priorityMeta = getPriorityMeta(task.priority);
  const dueDateText = formatShortDueDate(task.dueDate);
  const highlighted = isDomainHighlighted || isAssignedHighlighted;

  return (
    <div
      onClick={() => onOpenDetail(task)}
      className={`rounded-2xl p-3.5 shadow-2xs hover:border-orange-400 hover:shadow-xs transition-all cursor-pointer active:scale-[0.99] space-y-2.5 border ${
        highlighted
          ? 'bg-orange-50/35 border-orange-300 border-l-4 border-l-orange-500'
          : 'bg-white border-slate-200/80'
      }`}
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`px-2 py-0.5 rounded-lg text-[10px] font-sans font-bold uppercase tracking-wider border shrink-0 ${domainBadge.bg}`}>
            {domainBadge.code}
          </span>
          {isAssignedHighlighted && (
            <span className="px-1.5 py-0.5 rounded bg-orange-500 text-white text-[9px] font-bold uppercase shrink-0">
              Assigned
            </span>
          )}
          {!isAssignedHighlighted && isDomainHighlighted && (
            <span className="px-1.5 py-0.5 rounded bg-orange-100 text-orange-700 border border-orange-200 text-[9px] font-bold uppercase shrink-0">
              Your Domain
            </span>
          )}
          <h4 className="text-sm font-sans font-bold text-slate-900 truncate">
            {task.title}
          </h4>
        </div>

        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-sans font-semibold border shrink-0 ${priorityMeta.pillClass}`}>
          {priorityMeta.icon}
          <span>{priorityMeta.label}</span>
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
        <p className="text-[11px] text-slate-500 font-sans flex items-center gap-1.5 truncate">
          <span>{taskTeam?.shortName || task.teamId}</span>
          <span>&bull;</span>
          <span className="truncate">{dueDateText}</span>
        </p>

        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          {task.status === 'todo' && (
            <button
              type="button"
              onClick={(e) => onMoveStatus(e, task.id, 'in_progress')}
              className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-[10px] font-bold border border-amber-200 transition-colors cursor-pointer"
            >
              Start &rarr;
            </button>
          )}
          {task.status === 'in_progress' && (
            <button
              type="button"
              onClick={(e) => onMoveStatus(e, task.id, 'review')}
              className="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-[10px] font-bold border border-purple-200 transition-colors cursor-pointer"
            >
              Submit Review &rarr;
            </button>
          )}
          {task.status === 'review' && (
            canApproveCompletion ? (
              <button
                type="button"
                onClick={(e) => onMoveStatus(e, task.id, 'done')}
                className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-bold transition-colors cursor-pointer shadow-2xs"
              >
                Approve &amp; Complete
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                <svg className="w-2.5 h-2.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <span>Awaiting Lead</span>
              </span>
            )
          )}
          <button
            type="button"
            onClick={() => onOpenDetail(task)}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label="Open task details"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
