"use client";

import React from 'react';
import { TeamId } from '@/lib/types';
import { SquadProgressItem } from '@/lib/taskStats';
import CollapsibleDashboardCard from './CollapsibleDashboardCard';
import SquadProgressList from './SquadProgressList';

interface SquadProgressCardProps {
  title: string;
  subtitle?: string;
  items: SquadProgressItem[];
  variant?: 'overview' | 'detailed' | 'metrics';
  completionPct?: number;
  defaultExpanded?: boolean;
  onSelectSquad?: (teamId: TeamId) => void;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * Collapsible card wrapper around SquadProgressList used in Overview and Teams tabs.
 */
export default function SquadProgressCard({
  title,
  subtitle,
  items,
  variant = 'overview',
  completionPct,
  defaultExpanded = true,
  onSelectSquad,
  actionLabel,
  onAction,
}: SquadProgressCardProps) {
  return (
    <CollapsibleDashboardCard
      title={title}
      subtitle={subtitle}
      collapsedBadge={items.length}
      actionLabel={actionLabel}
      onAction={onAction}
      defaultExpanded={defaultExpanded}
      icon={
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
          />
        </svg>
      }
      collapsedPreview={
        typeof completionPct === 'number' ? (
          <div className="w-full mt-2.5 flex items-center gap-2.5 group">
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
                style={{ width: `${completionPct}%` }}
              />
            </div>
            <span className="text-xs font-bold text-slate-800 tabular-nums shrink-0 group-hover:text-orange-600">
              {completionPct}%
            </span>
          </div>
        ) : undefined
      }
    >
      <SquadProgressList items={items} variant={variant} onSelectSquad={onSelectSquad} />
    </CollapsibleDashboardCard>
  );
}
