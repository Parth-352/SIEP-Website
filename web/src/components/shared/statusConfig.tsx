import React from 'react';
import { LogWorkStatus, TaskPriority, TaskStatus } from '@/lib/types';

/**
 * Single source of truth for the 4 canonical Task Stages across Mobile and Desktop.
 */
export const TASK_STATUS_META: Record<
  TaskStatus,
  {
    label: string;
    badgeClass: string;
    dotColor: string;
    icon: React.ReactNode;
  }
> = {
  todo: {
    label: 'To Do',
    badgeClass: 'bg-slate-50 text-slate-700 border-slate-200',
    dotColor: 'bg-slate-400',
    icon: <span className="w-1.5 h-1.5 rounded-full border border-slate-400 shrink-0" />,
  },
  in_progress: {
    label: 'In Progress',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotColor: 'bg-orange-500',
    icon: (
      <svg className="w-2.5 h-2.5 text-orange-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  review: {
    label: 'Under Review',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    dotColor: 'bg-purple-500',
    icon: (
      <svg className="w-2.5 h-2.5 text-purple-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
      </svg>
    ),
  },
  done: {
    label: 'Completed',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotColor: 'bg-emerald-500',
    icon: (
      <svg className="w-2.5 h-2.5 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
      </svg>
    ),
  },
};

/**
 * Single source of truth for the 4 Task Priority visuals across Mobile and Desktop.
 */
export function getPriorityMeta(priority: string): {
  label: string;
  pillClass: string;
  icon: React.ReactNode;
} {
  switch (priority as TaskPriority) {
    case 'urgent':
      return {
        label: 'Urgent',
        pillClass: 'bg-red-50 text-red-700 border-red-200',
        icon: (
          <svg className="w-2.5 h-2.5 text-red-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
        ),
      };
    case 'high':
      return {
        label: 'High',
        pillClass: 'bg-orange-50 text-orange-700 border-orange-200',
        icon: (
          <svg className="w-2.5 h-2.5 text-orange-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 15l7-7 7 7" />
          </svg>
        ),
      };
    case 'medium':
      return {
        label: 'Medium',
        pillClass: 'bg-amber-50 text-amber-700 border-amber-200',
        icon: (
          <svg className="w-2.5 h-2.5 text-amber-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 12h14" />
          </svg>
        ),
      };
    case 'low':
    default:
      return {
        label: 'Low',
        pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        icon: (
          <svg className="w-2.5 h-2.5 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M19 9l-7 7-7-7" />
          </svg>
        ),
      };
  }
}

/**
 * Single source of truth for the 5 Build Log Stages across Mobile and Desktop.
 */
export const LOG_STATUS_ORDER: LogWorkStatus[] = [
  'in_progress',
  'testing',
  'completed',
  'on_hold',
  'review',
];

export const WORK_STATUS_CONFIG: Record<
  LogWorkStatus,
  {
    label: string;
    filterLabel: string;
    icon: React.ReactNode;
    badgeBg: string;
    tileIconBg: string;
    tileIconColor: string;
  }
> = {
  in_progress: {
    label: 'In Progress',
    filterLabel: 'In Progress',
    icon: (
      <svg className="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 24 24">
        <path d="M8 5v14l11-7z" />
      </svg>
    ),
    badgeBg: 'bg-amber-500/10 text-amber-700 border border-amber-500/25',
    tileIconBg: 'bg-amber-500/10 border border-amber-500/20',
    tileIconColor: 'text-amber-600',
  },
  testing: {
    label: 'Testing',
    filterLabel: 'Testing',
    icon: (
      <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
      </svg>
    ),
    badgeBg: 'bg-purple-500/10 text-purple-700 border border-purple-500/25',
    tileIconBg: 'bg-purple-500/10 border border-purple-500/20',
    tileIconColor: 'text-purple-600',
  },
  completed: {
    label: 'Completed',
    filterLabel: 'Completed',
    icon: (
      <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
      </svg>
    ),
    badgeBg: 'bg-emerald-500/10 text-emerald-700 border border-emerald-500/25',
    tileIconBg: 'bg-emerald-500/10 border border-emerald-500/20',
    tileIconColor: 'text-emerald-600',
  },
  on_hold: {
    label: 'On Hold',
    filterLabel: 'On Hold',
    icon: (
      <svg className="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 24 24">
        <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
      </svg>
    ),
    badgeBg: 'bg-rose-500/10 text-rose-700 border border-rose-500/25',
    tileIconBg: 'bg-rose-500/10 border border-rose-500/20',
    tileIconColor: 'text-rose-600',
  },
  review: {
    label: 'Needs Review',
    filterLabel: 'Needs Review',
    icon: (
      <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
      </svg>
    ),
    badgeBg: 'bg-sky-500/10 text-sky-700 border border-sky-500/25',
    tileIconBg: 'bg-sky-500/10 border border-sky-500/20',
    tileIconColor: 'text-sky-600',
  },
};
