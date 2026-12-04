"use client";

import React from 'react';
import { DeckNotification } from '@/lib/notifications';

interface NotificationItemCardProps {
  notif: DeckNotification;
  onSelect: (notif: DeckNotification) => void;
  onMarkRead: (id: string, e: React.MouseEvent) => void;
}

export default function NotificationItemCard({
  notif,
  onSelect,
  onMarkRead,
}: NotificationItemCardProps) {
  const priorityClass =
    notif.priority === 'urgent'
      ? 'border-rose-200 bg-rose-50/50'
      : notif.priority === 'high'
      ? 'border-amber-200 bg-amber-50/40'
      : 'border-slate-200/90 bg-white';

  const icon =
    notif.type === 'reminder' ? (
      <svg className="w-4 h-4 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ) : notif.type === 'review_needed' ? (
      <svg className="w-4 h-4 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ) : notif.type === 'meeting' ? (
      <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
      </svg>
    ) : notif.type === 'assignment' || notif.type === 'stage_change' ? (
      <svg className="w-4 h-4 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    ) : (
      <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    );

  return (
    <div
      onClick={() => onSelect(notif)}
      className={`p-3.5 rounded-2xl border transition-all cursor-pointer relative group shadow-2xs hover:shadow-xs ${priorityClass} ${
        notif.read ? 'opacity-70' : ''
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 shadow-2xs">
          {icon}
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {notif.teamName && (
                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-200/70 text-slate-700 uppercase tracking-wider">
                  {notif.teamName}
                </span>
              )}
              {!notif.read && <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />}
            </div>

            <span className="text-[10px] text-slate-400">
              {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>

          <h4 className="text-xs font-bold text-slate-900 truncate">{notif.title}</h4>
          <p className="text-[11px] text-slate-600 leading-snug">{notif.message}</p>

          <div className="pt-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold text-orange-600 group-hover:underline inline-flex items-center gap-0.5">
              <span>Open details</span>
              <span>&rarr;</span>
            </span>

            {!notif.read && (
              <button
                type="button"
                onClick={(e) => onMarkRead(notif.id, e)}
                className="text-[10px] text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                Mark read
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
