import React from 'react';
import { WorkLog, LogWorkStatus, TeamConfig } from '@/lib/types';
import OperationsBanner from '@/components/dashboard/OperationsBanner';
import LogMediaSidebar from './LogMediaSidebar';
import LogDesktopTable from './LogDesktopTable';
import { WORK_STATUS_CONFIG, LOG_STATUS_ORDER } from './logConfig';

interface LogDesktopViewProps {
  logs: WorkLog[];
  filteredLogs: WorkLog[];
  availableTeams: TeamConfig[];
  selectedTeamFilter: string;
  setSelectedTeamFilter: (val: string) => void;
  statusFilter: 'all' | LogWorkStatus;
  setStatusFilter: (val: 'all' | LogWorkStatus) => void;
  statusCounts: Record<LogWorkStatus, number>;
  totalPoolCount: number;
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  timeFilter: 'all' | '24h' | '7d' | '30d';
  setTimeFilter: (val: 'all' | '24h' | '7d' | '30d') => void;
  desktopLogPage: number;
  setDesktopLogPage: React.Dispatch<React.SetStateAction<number>>;
  canCreateBuildLog: boolean;
  onOpenAddLog: () => void;
  onSelectLog: (log: WorkLog) => void;
  onOpenNewBuildLog: () => void;
  onOpenNewTestLog: () => void;
  onOpenUploadMedia: () => void;
}

export default function LogDesktopView({
  logs,
  filteredLogs,
  availableTeams,
  selectedTeamFilter,
  setSelectedTeamFilter,
  statusFilter,
  setStatusFilter,
  statusCounts,
  totalPoolCount,
  searchQuery,
  setSearchQuery,
  timeFilter,
  setTimeFilter,
  desktopLogPage,
  setDesktopLogPage,
  canCreateBuildLog,
  onOpenAddLog,
  onSelectLog,
  onOpenNewBuildLog,
  onOpenNewTestLog,
  onOpenUploadMedia,
}: LogDesktopViewProps) {
  return (
    <div className="hidden md:block space-y-6">
      <OperationsBanner
        subtitle="PROJECT OPERATIONS"
        title="Build Log"
        description="Track builds, tests and subsystem progress across all 5 engineering stages"
        action={
          canCreateBuildLog
            ? {
                label: '+ Add Log',
                onClick: onOpenAddLog,
              }
            : undefined
        }
      />

      {/* 5 Clickable Stage KPI Cards Matching Mobile 1:1 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {LOG_STATUS_ORDER.map((st) => {
          const cfg = WORK_STATUS_CONFIG[st];
          const count = statusCounts[st] || 0;
          const isSelected = statusFilter === st;

          return (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(isSelected ? 'all' : st);
                setDesktopLogPage(1);
              }}
              className={`bg-white rounded-2xl border p-4 shadow-xs flex items-center gap-3.5 text-left transition-all cursor-pointer ${
                isSelected
                  ? 'border-orange-500 ring-2 ring-orange-500/20 bg-orange-50/30'
                  : 'border-slate-200/80 hover:border-slate-300 hover:shadow-sm'
              }`}
            >
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${cfg.tileIconBg} ${cfg.tileIconColor}`}>
                {cfg.icon}
              </div>
              <div className="min-w-0">
                <p className={`text-xs font-semibold truncate ${isSelected ? 'text-orange-600' : 'text-slate-500'}`}>
                  {cfg.label}
                </p>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {count}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-4">
          {/* Unified Filter Bar (5 Status Pills + Team + Time + Search) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 hide-scrollbar">
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setDesktopLogPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shadow-xs ${
                  statusFilter === 'all'
                    ? 'bg-[#0e131f] text-white'
                    : 'bg-white text-slate-700 border border-slate-200/80 hover:bg-slate-50'
                }`}
              >
                <span>All Logs</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${statusFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {totalPoolCount}
                </span>
              </button>

              {LOG_STATUS_ORDER.map((st) => {
                const cfg = WORK_STATUS_CONFIG[st];
                const isSelected = statusFilter === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatusFilter(isSelected ? 'all' : st);
                      setDesktopLogPage(1);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shadow-xs ${
                      isSelected
                        ? 'bg-[#0e131f] text-white'
                        : 'bg-white text-slate-700 border border-slate-200/80 hover:bg-slate-50'
                    }`}
                  >
                    <span>{cfg.filterLabel}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      {statusCounts[st] || 0}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="relative flex-1 min-w-[200px]">
                <input
                  type="text"
                  placeholder="Search build logs (title, description, member)..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setDesktopLogPage(1);
                  }}
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-white border border-slate-200 text-xs font-sans text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-orange-500 focus:outline-none shadow-xs"
                />
                <svg
                  className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label="Clear build log search"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={selectedTeamFilter}
                  onChange={(e) => {
                    setSelectedTeamFilter(e.target.value);
                    setDesktopLogPage(1);
                  }}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-orange-500 focus:outline-none shadow-xs cursor-pointer"
                >
                  <option value="all">
                    {availableTeams.length > 1 ? `All Squads (${availableTeams.length})` : 'All Squads'}
                  </option>
                  {availableTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.shortName}
                    </option>
                  ))}
                </select>

                <select
                  value={timeFilter}
                  onChange={(e) => {
                    setTimeFilter(e.target.value as 'all' | '24h' | '7d' | '30d');
                    setDesktopLogPage(1);
                  }}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-orange-500 focus:outline-none shadow-xs cursor-pointer"
                >
                  <option value="all">All Time</option>
                  <option value="24h">Last 24 Hours</option>
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                </select>
              </div>
            </div>
          </div>

          <LogDesktopTable
            logsCount={logs.length}
            filteredLogs={filteredLogs}
            desktopLogPage={desktopLogPage}
            setDesktopLogPage={setDesktopLogPage}
            onSelectLog={onSelectLog}
          />
        </div>

        <LogMediaSidebar
          logs={logs}
          canCreateBuildLog={canCreateBuildLog}
          onSelectLog={onSelectLog}
          onOpenNewBuildLog={onOpenNewBuildLog}
          onOpenNewTestLog={onOpenNewTestLog}
          onOpenUploadMedia={onOpenUploadMedia}
        />
      </div>
    </div>
  );
}
