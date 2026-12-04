"use client";

import React from 'react';
import { Task, TaskStatus, TeamId, UserProfile } from '@/lib/types';
import { isTaskAssignedToUser } from '@/lib/taskMatching';
import OperationsBanner from '../OperationsBanner';
import MobileTasksToolbar from '../shared/MobileTasksToolbar';
import MobileTaskCard from './MobileTaskCard';

interface MobileTeamTasksViewProps {
  isCoreAdmin: boolean;
  domainViewScope: 'assigned' | 'all';
  setDomainViewScope: (scope: 'assigned' | 'all') => void;
  mobileStatusTab: TaskStatus;
  setMobileStatusTab: (status: TaskStatus) => void;
  statusCounts: Record<TaskStatus, number>;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedSubsystemFilter: string;
  setSelectedSubsystemFilter: (subsystem: string) => void;
  selectedPriorityFilter: string;
  setSelectedPriorityFilter: (priority: string) => void;
  setAssignedToMeOnly: (val: boolean) => void;
  availableSquads: { id: string; shortName: string; name: string }[];
  visibleMobileTasks: Task[];
  user?: UserProfile;
  memberDomainIds?: TeamId[];
  canApproveCompletion: boolean;
  handleOpenTaskDetail: (task: Task) => void;
  handleMoveStatus: (e: React.MouseEvent, taskId: string, newStatus: TaskStatus) => void;
}

export default function MobileTeamTasksView({
  isCoreAdmin,
  domainViewScope,
  setDomainViewScope,
  mobileStatusTab,
  setMobileStatusTab,
  statusCounts,
  searchQuery,
  setSearchQuery,
  selectedSubsystemFilter,
  setSelectedSubsystemFilter,
  selectedPriorityFilter,
  setSelectedPriorityFilter,
  setAssignedToMeOnly,
  availableSquads,
  visibleMobileTasks,
  user,
  memberDomainIds = [],
  canApproveCompletion,
  handleOpenTaskDetail,
  handleMoveStatus,
}: MobileTeamTasksViewProps) {
  return (
    <div className="md:hidden space-y-3">
      <OperationsBanner
        compact
        subtitle="PROJECT OPERATIONS"
        title="Tasks"
        description="Create, assign and track work across your squads"
        action={{
          label: '+ New Task',
          onClick: () => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('siep_open_create_modal'));
            }
          },
        }}
      />

      {isCoreAdmin && (
        <div className="flex items-center justify-between bg-white border border-slate-200/80 rounded-2xl px-3.5 py-2 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-600">Squad Scope</span>
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setDomainViewScope('assigned')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                domainViewScope === 'assigned' ? 'bg-[#0e131f] text-white' : 'text-slate-600'
              }`}
            >
              My Squads
            </button>
            <button
              type="button"
              onClick={() => setDomainViewScope('all')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                domainViewScope === 'all' ? 'bg-[#0e131f] text-white' : 'text-slate-600'
              }`}
            >
              All 8 Squads
            </button>
          </div>
        </div>
      )}

      <MobileTasksToolbar
        mobileStatusTab={mobileStatusTab}
        onSelectStatusTab={setMobileStatusTab}
        statusCounts={statusCounts}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search team tasks (title, keyword...)"
        squadFilter={selectedSubsystemFilter}
        onSquadFilterChange={(val) => {
          setSelectedSubsystemFilter(val);
          setAssignedToMeOnly(false);
        }}
        squads={availableSquads}
        priorityFilter={selectedPriorityFilter}
        onPriorityFilterChange={setSelectedPriorityFilter}
      />

      <div className="space-y-2.5">
        {visibleMobileTasks.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-200 rounded-2xl p-8 text-center space-y-1">
            <p className="text-xs font-sans font-semibold text-slate-600">No tasks in this status.</p>
            <p className="text-[11px] font-sans text-slate-400">
              Tasks matching your search or filters will appear here.
            </p>
          </div>
        ) : (
          visibleMobileTasks.map((task) => (
            <MobileTaskCard
              key={task.id}
              task={task}
              isDomainHighlighted={memberDomainIds.includes(task.teamId)}
              isAssignedHighlighted={user ? isTaskAssignedToUser(task, user) : false}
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
