"use client";

import React from 'react';
import { TEAMS } from '@/lib/teams';
import { Task, WorkLog } from '@/lib/types';
import { getDomainBadge } from '@/constants/dashboard';
import { TASK_STATUS_META, WORK_STATUS_CONFIG } from '@/components/shared/statusConfig';
import { getLogWorkStatus } from '@/components/log/logConfig';

interface OverviewActivityCardProps {
  logs: WorkLog[];
  tasks: Task[];
}

function getRelativeTime(timestamp?: string | number): string {
  if (!timestamp) return 'recently';
  const diff = Date.now() - new Date(timestamp).getTime();
  const mins = Math.floor(diff / (1000 * 60));
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' });
}

export default function OverviewActivityCard({ logs, tasks }: OverviewActivityCardProps) {
  const realActivities = [
    ...logs.map((log) => {
      const workStatus = getLogWorkStatus(log);
      const statusCfg = WORK_STATUS_CONFIG[workStatus];
      const domainBadge = getDomainBadge(log.teamId);
      return {
        id: `log-${log.id}`,
        title: log.stepTitle,
        desc: log.description || `Build step logged for ${TEAMS[log.teamId]?.shortName || log.teamName}.`,
        teamCode: domainBadge.code,
        teamBadge: domainBadge.bg,
        statusLabel: statusCfg.label,
        statusClass: statusCfg.badgeBg,
        statusIcon: statusCfg.icon,
        time: getRelativeTime(log.createdAt),
        rawTime: log.createdAt ? new Date(log.createdAt).getTime() : 0,
        iconBg: 'bg-amber-50 border-amber-200 text-amber-600',
        icon: (
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        ),
      };
    }),
    ...tasks.map((task) => {
      const statusMeta = TASK_STATUS_META[task.status] || TASK_STATUS_META.todo;
      const domainBadge = getDomainBadge(task.teamId);
      return {
        id: `task-${task.id}`,
        title: task.title,
        desc: task.description || `Deliverable managed in ${TEAMS[task.teamId]?.shortName || task.teamId}.`,
        teamCode: domainBadge.code,
        teamBadge: domainBadge.bg,
        statusLabel: statusMeta.label,
        statusClass: `${statusMeta.badgeClass} border`,
        statusIcon: statusMeta.icon,
        time: getRelativeTime(task.updatedAt || task.createdAt || task.dueDate),
        rawTime: task.updatedAt || (task.createdAt ? new Date(task.createdAt).getTime() : 0),
        iconBg: 'bg-sky-50 border-sky-200 text-sky-600',
        icon: (
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
          </svg>
        ),
      };
    }),
  ]
    .sort((a, b) => b.rawTime - a.rawTime)
    .slice(0, 5);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 font-sans">Recent Activity</h3>
            <p className="text-xs text-slate-500 font-sans">Latest tasks, build logs and updates</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('siep_open_activity_drawer'));
            }
          }}
          className="text-xs font-semibold text-slate-600 hover:text-orange-600 transition-colors flex items-center gap-1 cursor-pointer shrink-0"
        >
          <span>View All</span>
          <span className="text-sm font-normal">&rarr;</span>
        </button>
      </div>

      {realActivities.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400 font-sans">
          No recent activity recorded yet.
        </div>
      ) : (
        <div className="relative pl-6 space-y-5 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[1.5px] before:bg-slate-200">
          {realActivities.map((item) => (
            <div key={item.id} className="relative flex items-start gap-3 group">
              <span className="absolute -left-[19px] top-3.5 w-3.5 h-3.5 rounded-full bg-[#0e131f] ring-4 ring-white" />

              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${item.iconBg}`}>
                {item.icon}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-900 font-sans truncate group-hover:text-orange-600 transition-colors">
                    {item.title}
                  </h4>
                  <span className="text-[11px] text-slate-400 font-sans shrink-0">{item.time}</span>
                </div>

                <p className="text-xs text-slate-500 font-sans mt-0.5 line-clamp-1">{item.desc}</p>

                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${item.teamBadge}`}>
                    {item.teamCode}
                  </span>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${item.statusClass}`}>
                    {item.statusIcon}
                    <span>{item.statusLabel}</span>
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
