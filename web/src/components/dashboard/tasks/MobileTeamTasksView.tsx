"use client";

import React from 'react';
import { Task, TaskStatus, TeamId, UserProfile } from '@/lib/types';
import { STATUS_COLUMNS } from '@/constants/dashboard';
import { TASK_STATUS_META } from '@/components/shared/statusConfig';
import { isTaskAssignedToUser } from '@/lib/taskMatching';
import OperationsBanner from '../OperationsBanner';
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
    <div className="md:hidden space-y-4">
      <OperationsBanner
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

      {/* Core Admin Scope Toggle */}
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

      {/* 4 Canonical Stage KPI Tiles (matches STATUS_COLUMNS 1:1) */}
      <div className="grid grid-cols-4 gap-2">
        {STATUS_COLUMNS.map((col) => {
          const meta = TASK_STATUS_META[col.id];
          const isSelected = mobileStatusTab === col.id;
          const count = statusCounts[col.id] || 0;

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
                {count}
              </span>
              <span className={`text-[10px] font-sans font-semibold mt-1 truncate max-w-full ${isSelected ? 'text-orange-600 font-bold' : 'text-slate-500'}`}>
                {col.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search Bar */}
      <div className="relative">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search team tasks (title, keyword...)"
          className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-sans text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-orange-500 focus:outline-none shadow-2xs"
        />
        <svg className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="absolute right-3.5 top-2.5 text-slate-400 hover:text-slate-700 text-xs font-sans cursor-pointer"
          >
            ✕
          </button>
        )}
      </div>

      {/* Filters Row */}
      <div className="grid grid-cols-2 gap-2">
        <select
          value={selectedSubsystemFilter}
          onChange={(e) => {
            setSelectedSubsystemFilter(e.target.value);
            setAssignedToMeOnly(false);
          }}
          className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-sans text-slate-700 font-semibold focus:ring-2 focus:ring-orange-500 focus:outline-none cursor-pointer truncate shadow-2xs"
        >
          <option value="all">
            {availableSquads.length > 1 ? `All Squads (${availableSquads.length})` : 'All Squads'}
          </option>
          {availableSquads.map((team) => (
            <option key={team.id} value={team.id}>
              {team.shortName}
            </option>
          ))}
        </select>

        <select
          value={selectedPriorityFilter}
          onChange={(e) => setSelectedPriorityFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-sans text-slate-700 font-semibold focus:ring-2 focus:ring-orange-500 focus:outline-none cursor-pointer truncate shadow-2xs"
        >
          <option value="all">All Priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {/* 4 Stage Chips */}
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
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {statusCounts[col.id] || 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Task Cards */}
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
