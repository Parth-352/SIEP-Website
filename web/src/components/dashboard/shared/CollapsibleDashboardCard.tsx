"use client";

import React, { useState } from 'react';

interface CollapsibleDashboardCardProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  iconClassName?: string;
  collapsedBadge?: string | number;
  actionLabel?: string;
  onAction?: () => void;
  defaultExpanded?: boolean;
  collapsedPreview?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Shared collapsible card frame used across Dashboard Overview and Teams panels.
 */
export default function CollapsibleDashboardCard({
  title,
  subtitle,
  icon,
  iconClassName = 'bg-orange-50 text-orange-600',
  collapsedBadge,
  actionLabel,
  onAction,
  defaultExpanded = true,
  collapsedPreview,
  children,
}: CollapsibleDashboardCardProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-5 shadow-xs">
      <div
        className={`flex items-center justify-between gap-2 ${
          isExpanded ? 'border-b border-slate-100 pb-2.5 sm:pb-3' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group"
        >
          {icon && (
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconClassName}`}>
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 font-sans group-hover:text-orange-600 transition-colors truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-[11px] sm:text-xs text-slate-500 font-sans truncate">{subtitle}</p>
            )}
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="text-xs font-semibold text-slate-600 hover:text-orange-600 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span>{actionLabel}</span>
              <span className="text-sm font-normal">&rarr;</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? `Collapse ${title}` : `Expand ${title}`}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200/80 text-slate-600 text-[11px] font-semibold transition-colors cursor-pointer"
          >
            <span>{isExpanded ? 'Hide' : (collapsedBadge ?? 'Show')}</span>
            <svg
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                isExpanded ? 'rotate-180' : ''
              }`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>
      </div>

      {!isExpanded && collapsedPreview && (
        <div onClick={() => setIsExpanded(true)} className="cursor-pointer">
          {collapsedPreview}
        </div>
      )}

      <div
        className={`grid transition-all duration-200 ease-out ${
          isExpanded ? 'grid-rows-[1fr] opacity-100 mt-3' : 'grid-rows-[0fr] opacity-0 mt-0 pointer-events-none'
        }`}
      >
        <div className="overflow-hidden">{children}</div>
      </div>
    </div>
  );
}
