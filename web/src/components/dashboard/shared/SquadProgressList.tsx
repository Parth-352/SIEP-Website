"use client";

import React from 'react';
import { TeamId } from '@/lib/types';
import { getDomainBadge } from '@/constants/dashboard';
import { SquadProgressItem } from '@/lib/taskStats';

interface SquadProgressListProps {
  items: SquadProgressItem[];
  variant?: 'overview' | 'detailed' | 'metrics';
  onSelectSquad?: (teamId: TeamId) => void;
}

/**
 * Shared engineering squad completion bars reused across Overview, Teams, and Reports.
 */
export default function SquadProgressList({
  items,
  variant = 'overview',
  onSelectSquad,
}: SquadProgressListProps) {
  if (variant === 'detailed') {
    return (
      <div className="space-y-3 pt-1">
        {items.map((squad) => (
          <div
            key={squad.team.id}
            onClick={() => onSelectSquad?.(squad.team.id)}
            className={`space-y-1.5 p-2 rounded-xl transition-colors group ${
              onSelectSquad ? 'hover:bg-slate-50 cursor-pointer' : ''
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800 group-hover:text-orange-600 transition-colors">
                {squad.team.shortName}
              </span>
              <span className="font-bold text-slate-900 tabular-nums">{squad.pct}%</span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>{squad.memberCount} members</span>
              <span>{squad.completed}/{squad.total} tasks</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
                style={{ width: `${squad.pct}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'metrics') {
    return (
      <div className="space-y-3 pt-1">
        {items.map((squad) => (
          <div key={squad.team.id} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: squad.team.color }} />
                <span>{squad.team.shortName}</span>
              </span>
              <span className="font-bold text-slate-900 tabular-nums">{squad.pct}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
                style={{ width: `${squad.pct}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-1.5 pt-1">
      {items.map((squad) => {
        const domainBadge = getDomainBadge(squad.team.id);
        return (
          <div
            key={squad.team.id}
            onClick={() => onSelectSquad?.(squad.team.id)}
            className="flex items-center gap-2.5 sm:gap-3 hover:bg-slate-50/80 px-2 py-1.5 rounded-xl transition-colors cursor-pointer group"
          >
            <span
              className={`w-12 sm:w-14 text-center py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border shrink-0 ${domainBadge.bg}`}
            >
              {domainBadge.code}
            </span>

            <div className="w-28 sm:w-40 truncate shrink-0 flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-800 font-sans truncate group-hover:text-orange-600 transition-colors">
                {squad.team.shortName}
              </span>
              {squad.isMySquad && (
                <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" title="Your Squad" />
              )}
            </div>

            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
                style={{ width: `${squad.pct}%` }}
              />
            </div>

            <span className="text-xs font-bold text-slate-900 font-sans w-9 text-right shrink-0 tabular-nums">
              {squad.pct}%
            </span>

            <span className="hidden sm:inline text-xs text-slate-400 font-medium font-sans w-12 text-right shrink-0 tabular-nums">
              {squad.completed} / {squad.total}
            </span>
          </div>
        );
      })}
    </div>
  );
}
