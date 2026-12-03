import React from 'react';
import Link from 'next/link';
import { WorkLog, LogWorkStatus } from '@/lib/types';
import { TeamConfig } from '@/lib/types';
import {
  getDomainBadge,
  formatLogDate,
  WORK_STATUS_CONFIG,
  LOG_STATUS_ORDER,
  getLogWorkStatus,
} from './logConfig';
import OperationsBanner from '@/components/dashboard/OperationsBanner';

interface LogMobileViewProps {
  canCreateBuildLog: boolean;
  onOpenAddLog: () => void;
  availableTeams: TeamConfig[];
  selectedTeamFilter: string;
  setSelectedTeamFilter: (val: string) => void;
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  statusFilter: 'all' | LogWorkStatus;
  setStatusFilter: (val: 'all' | LogWorkStatus) => void;
  timeFilter: 'all' | '24h' | '7d' | '30d';
  setTimeFilter: (val: 'all' | '24h' | '7d' | '30d') => void;
  statusCounts: Record<LogWorkStatus, number>;
  totalPoolCount: number;
  loadingLogs: boolean;
  filteredLogs: WorkLog[];
  onSelectLog: (log: WorkLog) => void;
}

export default function LogMobileView({
  canCreateBuildLog,
  onOpenAddLog,
  availableTeams,
  selectedTeamFilter,
  setSelectedTeamFilter,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  timeFilter,
  setTimeFilter,
  statusCounts,
  totalPoolCount,
  loadingLogs,
  filteredLogs,
  onSelectLog,
}: LogMobileViewProps) {
  return (
    <div className="md:hidden space-y-4 max-w-lg mx-auto">
      {/* 1. Unified Obsidian Operations Banner */}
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

      {!canCreateBuildLog && (
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-1">
          <p className="text-xs font-bold text-slate-700">Official Build Logs Gated</p>
          <p className="text-[11px] text-slate-500">
            Build logs are published by Squad Leads &amp; Core Leadership. To submit technical research and reports, use{' '}
            <Link href="/materials" className="text-orange-600 font-bold hover:underline">
              Materials &rarr;
            </Link>
          </p>
        </div>
      )}

      {/* 2. Five Unified Work Status Tiles */}
      <div className="grid grid-cols-6 gap-2">
        {LOG_STATUS_ORDER.map((st, idx) => {
          const cfg = WORK_STATUS_CONFIG[st];
          const count = statusCounts[st] || 0;
          const isSelected = statusFilter === st;
          const colSpan = idx < 3 ? 'col-span-2' : 'col-span-3';

          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(isSelected ? 'all' : st)}
              className={`${colSpan} bg-white border rounded-2xl p-2.5 shadow-2xs flex flex-col justify-between cursor-pointer transition-all active:scale-95 text-left min-w-0 ${
                isSelected
                  ? 'border-orange-500 ring-2 ring-orange-500/25 bg-orange-50/40'
                  : 'border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${cfg.tileIconBg} ${cfg.tileIconColor}`}>
                  {cfg.icon}
                </div>
                <div className="text-base font-black font-sans text-slate-900 tabular-nums leading-none">
                  {count}
                </div>
              </div>
              <div className={`text-[11px] font-sans font-semibold truncate mt-2 ${isSelected ? 'text-orange-600 font-bold' : 'text-slate-500'}`}>
                {cfg.label}
              </div>
            </button>
          );
        })}
      </div>

      {/* 3. Unified Filter Controls: Search, Team & Time */}
      <div className="space-y-2">
        <div className="relative w-full">
          <input
            type="text"
            placeholder="Search logs (title, description, member)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-sans text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:ring-orange-500 focus:outline-none shadow-2xs"
          />
          <svg className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-800 text-xs font-bold cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={selectedTeamFilter}
            onChange={(e) => setSelectedTeamFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-sans font-semibold focus:ring-2 focus:ring-orange-500 focus:outline-none cursor-pointer shadow-2xs truncate"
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
            onChange={(e) => setTimeFilter(e.target.value as 'all' | '24h' | '7d' | '30d')}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-sans font-semibold focus:ring-2 focus:ring-orange-500 focus:outline-none cursor-pointer shadow-2xs truncate"
          >
            <option value="all">All Time</option>
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
        </div>

        {/* Status Filter Chips Row */}
        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-full text-xs font-sans font-semibold whitespace-nowrap cursor-pointer transition-all flex items-center gap-1.5 ${
              statusFilter === 'all'
                ? 'bg-[#0e131f] text-white shadow-2xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>All</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${statusFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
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
                onClick={() => setStatusFilter(isSelected ? 'all' : st)}
                className={`px-3 py-1.5 rounded-full text-xs font-sans font-semibold whitespace-nowrap cursor-pointer transition-all flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#0e131f] text-white shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{cfg.filterLabel}</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {statusCounts[st] || 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Chronological Activity Feed */}
      <div className="space-y-3 pt-1">
        {loadingLogs ? (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-8 text-center text-xs font-mono text-slate-400">
            Loading chronological activity feed...
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-8 text-center space-y-1.5">
            <p className="text-sm font-sans font-bold text-slate-900">No build logs match</p>
            <p className="text-xs font-sans text-slate-500">Try adjusting your squad, time, or status filters.</p>
          </div>
        ) : (
          <div className="relative pl-4 space-y-3">
            <div className="absolute left-[7px] top-4 bottom-4 w-0.5 bg-gradient-to-b from-orange-500/40 via-slate-200 to-transparent pointer-events-none" />

            {filteredLogs.map((log) => {
              const statusKey = getLogWorkStatus(log);
              const statusCfg = WORK_STATUS_CONFIG[statusKey];
              const domainBadge = getDomainBadge(log.teamId);
              const dateFormatted = formatLogDate(log.date || log.createdAt);

              let thumbUrl: string | null = null;
              if (log.videoUrl) {
                const fileMatch = log.videoUrl.match(/[-\w]{25,}/);
                if (fileMatch) {
                  thumbUrl = `https://lh3.googleusercontent.com/d/${fileMatch[0]}=w320`;
                }
              }

              return (
                <div key={log.id} className="relative flex items-center">
                  <div className="absolute -left-[17px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-orange-500 ring-4 ring-white shadow-2xs z-10" />

                  <div
                    onClick={() => onSelectLog(log)}
                    className="w-full bg-white border border-slate-200/80 hover:border-orange-400 rounded-2xl p-2.5 shadow-2xs hover:shadow-xs transition-all cursor-pointer active:scale-[0.99] flex items-center justify-between gap-3"
                  >
                    <div className="relative w-20 h-14 rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-black/10 flex items-center justify-center">
                      {thumbUrl ? (
                        <img src={thumbUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex items-center justify-center">
                          <svg className="w-6 h-6 text-white/25" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                          </svg>
                        </div>
                      )}
                      {log.videoUrl && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                          <div className="w-6 h-6 rounded-full bg-black/60 flex items-center justify-center text-white">
                            <svg className="w-3 h-3 translate-x-0.5 fill-current" viewBox="0 0 24 24">
                              <path d="M8 5v14l11-7z" />
                            </svg>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-sans font-bold text-slate-900 truncate">
                        {log.stepTitle}
                      </h4>
                      <p className="text-xs text-slate-500 font-sans truncate mt-0.5">
                        {log.description}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                        <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-sans font-bold uppercase tracking-wider border shrink-0 ${domainBadge.bg}`}>
                          {domainBadge.code}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-sans font-semibold flex items-center gap-1 shrink-0 ${statusCfg.badgeBg}`}>
                          {statusCfg.icon}
                          <span>{statusCfg.label}</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] text-slate-400 font-sans font-medium whitespace-nowrap">
                        {dateFormatted}
                      </span>
                      <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
