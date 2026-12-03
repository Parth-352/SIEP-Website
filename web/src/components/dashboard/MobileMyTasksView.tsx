"use client";

import React from 'react';
import { Task, TaskStatus } from '@/lib/types';
import { STATUS_COLUMNS } from '@/constants/dashboard';
import { TASK_STATUS_META } from '@/components/shared/statusConfig';
import OperationsBanner from './OperationsBanner';
import MobileTaskCard from './tasks/MobileTaskCard';

interface MobileMyTasksViewProps {
  myTasksBreakdown: { done: number; total: number; completionPct: number };
  mobileStatusTab: TaskStatus;
  setMobileStatusTab: (status: TaskStatus) => void;
  statusCounts: Record<TaskStatus, number>;
  mobileSearchQuery: string;
  setMobileSearchQuery: (q: string) => void;
  mobileDomainFilter: string;
  setMobileDomainFilter: (d: string) => void;
  mobilePriorityFilter: string;
  setMobilePriorityFilter: (p: string) => void;
  userTaskDomains: { id: string; shortName: string }[];
  visibleMobileTasks: Task[];
  canApproveCompletion: boolean;
  handleOpenTaskDetail: (task: Task) => void;
  handleMoveStatus: (e: React.MouseEvent, taskId: string, newStatus: TaskStatus) => void;
}

export default function MobileMyTasksView({
  myTasksBreakdown,
  mobileStatusTab,
  setMobileStatusTab,
  statusCounts,
  mobileSearchQuery,
  setMobileSearchQuery,
  mobileDomainFilter,
  setMobileDomainFilter,
  mobilePriorityFilter,
  setMobilePriorityFilter,
  userTaskDomains,
  visibleMobileTasks,
  canApproveCompletion,
  handleOpenTaskDetail,
  handleMoveStatus,
}: MobileMyTasksViewProps) {
  return (
    <div className="md:hidden space-y-4">
      <OperationsBanner
        subtitle="PERSONAL WORKBENCH"
        title="My Tasks"
        description={`${myTasksBreakdown.done} of ${myTasksBreakdown.total} assigned deliverables completed (${myTasksBreakdown.completionPct}%)`}
      />

      <div className="grid grid-cols-4 gap-2">
        {STATUS_COLUMNS.map((col) => {
          const meta = TASK_STATUS_META[col.id];
          const isSelected = mobileStatusTab === col.id;
          return (
            <button
              key={col.id}
              type="button"
              onClick={() => setMobileStatusTab(col.id)}
              className={`bg-white border rounded-2xl p-2.5 shadow-2xs flex flex-col items-center text-center cursor-pointer transition-all active:scale-95 ${
                isSelected
                  ? 'border-orange-500 ring-2 ring-orange-500/20 bg-orange-50/30'
                  : 'border-slate-200/80'
              }`}
            >
              <div className={`w-7 h-7 rounded-lg border flex items-center justify-center mb-1 ${meta.badgeClass}`}>
                {meta.icon}
              </div>
              <span className="text-base font-black font-sans text-slate-900 tabular-nums leading-none">
                {statusCounts[col.id]}
              </span>
              <span className={`text-[10px] font-sans font-semibold mt-1 truncate max-w-full ${isSelected ? 'text-orange-600 font-bold' : 'text-slate-500'}`}>
                {col.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="relative">
        <input
          type="text"
          value={mobileSearchQuery}
          onChange={(e) => setMobileSearchQuery(e.target.value)}
          placeholder="Search my tasks (title, keyword...)"
          className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-sans text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-orange-500 focus:outline-none shadow-2xs"
        />
        <svg className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        {mobileSearchQuery && (
          <button
            type="button"
            onClick={() => setMobileSearchQuery('')}
            className="absolute right-3.5 top-2.5 text-slate-400 hover:text-slate-700 text-xs cursor-pointer"
          >
            ✕
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <select
          value={mobileDomainFilter}
          onChange={(e) => setMobileDomainFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-sans text-slate-700 font-semibold focus:ring-2 focus:ring-orange-500 focus:outline-none cursor-pointer truncate shadow-2xs"
        >
          <option value="all">{userTaskDomains.length > 1 ? `All Squads (${userTaskDomains.length})` : 'All Squads'}</option>
          {userTaskDomains.map((team) => (
            <option key={team.id} value={team.id}>
              {team.shortName}
            </option>
          ))}
        </select>

        <select
          value={mobilePriorityFilter}
          onChange={(e) => setMobilePriorityFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-sans text-slate-700 font-semibold focus:ring-2 focus:ring-orange-500 focus:outline-none cursor-pointer truncate shadow-2xs"
        >
          <option value="all">All Priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar touch-pan-x py-1">
        {STATUS_COLUMNS.map((col) => {
          const isSelected = mobileStatusTab === col.id;
          return (
            <button
              key={col.id}
              type="button"
              onClick={() => setMobileStatusTab(col.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-sans font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 shrink-0 ${
                isSelected
                  ? 'bg-[#0e131f] text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span>{col.label}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {statusCounts[col.id]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="space-y-2.5">
        {visibleMobileTasks.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-200 rounded-2xl p-8 text-center space-y-1">
            <p className="text-xs font-sans font-semibold text-slate-600">You&apos;re all caught up!</p>
            <p className="text-[11px] font-sans text-slate-400">
              No active tasks assigned to you in this status.
            </p>
          </div>
        ) : (
          visibleMobileTasks.map((task) => (
            <MobileTaskCard
              key={task.id}
              task={task}
              canApproveCompletion={canApproveCompletion}
              onOpenDetail={handleOpenTaskDetail}
              onMoveStatus={handleMoveStatus}
            />
          ))
        )}
      </div>
    </div>
  );
}
