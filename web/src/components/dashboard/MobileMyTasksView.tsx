"use client";

import React from 'react';
import { Task, TaskStatus } from '@/lib/types';
import OperationsBanner from './OperationsBanner';
import MobileTasksToolbar from './shared/MobileTasksToolbar';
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
    <div className="md:hidden space-y-3">
      <OperationsBanner
        compact
        subtitle="PERSONAL WORKBENCH"
        title="My Tasks"
        description={`${myTasksBreakdown.done} of ${myTasksBreakdown.total} assigned deliverables completed (${myTasksBreakdown.completionPct}%)`}
      />

      <MobileTasksToolbar
        mobileStatusTab={mobileStatusTab}
        onSelectStatusTab={setMobileStatusTab}
        statusCounts={statusCounts}
        searchQuery={mobileSearchQuery}
        onSearchChange={setMobileSearchQuery}
        searchPlaceholder="Search my tasks (title, keyword...)"
        squadFilter={mobileDomainFilter}
        onSquadFilterChange={setMobileDomainFilter}
        squads={userTaskDomains}
        priorityFilter={mobilePriorityFilter}
        onPriorityFilterChange={setMobilePriorityFilter}
      />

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
