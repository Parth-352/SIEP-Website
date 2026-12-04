"use client";

import React from 'react';
import { TaskStatus } from '@/lib/types';
import { STATUS_COLUMNS } from '@/constants/dashboard';
import { TASK_STATUS_META } from '@/components/shared/statusConfig';

interface MobileTasksToolbarProps {
  mobileStatusTab: TaskStatus;
  onSelectStatusTab: (status: TaskStatus) => void;
  statusCounts: Record<TaskStatus, number>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchPlaceholder: string;
  squadFilter: string;
  onSquadFilterChange: (squadId: string) => void;
  squads: { id: string; shortName: string }[];
  priorityFilter: string;
  onPriorityFilterChange: (priority: string) => void;
}

/**
 * Shared mobile stage switcher, search bar, and squad/priority filters
 * used across MobileTeamTasksView and MobileMyTasksView.
 */
export default function MobileTasksToolbar({
  mobileStatusTab,
  onSelectStatusTab,
  statusCounts,
  searchQuery,
  onSearchChange,
  searchPlaceholder,
  squadFilter,
  onSquadFilterChange,
  squads,
  priorityFilter,
  onPriorityFilterChange,
}: MobileTasksToolbarProps) {
  return (
    <div className="space-y-3">
      {/* 4 Canonical Stage Selector Tiles (single stage control, zero duplication) */}
      <div className="grid grid-cols-4 gap-2">
        {STATUS_COLUMNS.map((col) => {
          const meta = TASK_STATUS_META[col.id];
          const isSelected = mobileStatusTab === col.id;
          const count = statusCounts[col.id] || 0;

          return (
            <button
              key={col.id}
              type="button"
              onClick={() => onSelectStatusTab(col.id)}
              className={`bg-white border rounded-2xl p-2 shadow-2xs flex flex-col items-center text-center cursor-pointer transition-all active:scale-95 ${
                isSelected
                  ? 'border-orange-500 ring-2 ring-orange-500/20 bg-orange-50/40'
                  : 'border-slate-200/80'
              }`}
            >
              <div className={`w-6 h-6 rounded-lg border flex items-center justify-center mb-1 ${meta.badgeClass}`}>
                {meta.icon}
              </div>
              <span className="text-base font-black font-sans text-slate-900 tabular-nums leading-none">
                {count}
              </span>
              <span
                className={`text-[10px] font-sans font-semibold mt-1 truncate max-w-full ${
                  isSelected ? 'text-orange-600 font-bold' : 'text-slate-500'
                }`}
              >
                {col.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Compact Search + Inline Squad & Priority Filters */}
      <div className="space-y-2">
        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-white border border-slate-200 text-xs font-sans text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-orange-500 focus:outline-none shadow-2xs"
          />
          <svg
            className="w-4 h-4 text-slate-400 absolute left-3 top-2.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 text-xs px-1 cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={squadFilter}
            onChange={(e) => onSquadFilterChange(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-sans text-slate-700 font-semibold focus:ring-2 focus:ring-orange-500 focus:outline-none cursor-pointer truncate shadow-2xs"
          >
            <option value="all">
              {squads.length > 1 ? `All Squads (${squads.length})` : 'All Squads'}
            </option>
            {squads.map((team) => (
              <option key={team.id} value={team.id}>
                {team.shortName}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => onPriorityFilterChange(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-sans text-slate-700 font-semibold focus:ring-2 focus:ring-orange-500 focus:outline-none cursor-pointer truncate shadow-2xs"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>
    </div>
  );
}
