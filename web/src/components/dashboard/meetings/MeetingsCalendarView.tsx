"use client";

import React, { useMemo, useState } from 'react';
import { Meeting, TeamId, UserProfile } from '@/lib/types';
import { resolveEffectiveMeetingStatus } from '@/lib/meetingStats';
import {
  buildGoogleCalendarUrl,
  downloadMeetingIcs,
  getMeetingSquadLabel,
} from '@/lib/calendarUtils';
import { TEAMS } from '@/lib/teams';
import MeetingCard from './MeetingCard';

interface MeetingsCalendarViewProps {
  meetings: Meeting[];
  user: UserProfile;
  canManageMeeting: (m: Meeting) => boolean;
  isLead: boolean;
  myLeadDomains: TeamId[];
  onMeetingUpdated: (updated: Meeting) => void;
  onMeetingDeleted: (id: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toIstDateKey(ts: number): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(ts));
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

export default function MeetingsCalendarView({
  meetings,
  user,
  canManageMeeting,
  isLead,
  myLeadDomains,
  onMeetingUpdated,
  onMeetingDeleted,
}: MeetingsCalendarViewProps) {
  const [todayKey] = useState(() => toIstDateKey(Date.now()));
  const [cursor, setCursor] = useState(() => {
    const [y, m] = todayKey.split('-').map(Number);
    return { year: y, monthIndex: m - 1 };
  });
  const [selectedDayKey, setSelectedDayKey] = useState<string>(todayKey);
  const [feedSquad, setFeedSquad] = useState<'all' | TeamId>('all');
  const [copiedFeed, setCopiedFeed] = useState<'https' | 'webcal' | null>(null);
  const [showSyncGuide, setShowSyncGuide] = useState(false);

  const meetingsByDay = useMemo(() => {
    const map = new Map<string, Meeting[]>();
    meetings.forEach((m) => {
      if (resolveEffectiveMeetingStatus(m) === 'cancelled') return;
      const key = toIstDateKey(m.actualStart || m.scheduledStart);
      const existing = map.get(key) || [];
      existing.push(m);
      map.set(key, existing);
    });
    map.forEach((list) => list.sort((a, b) => a.scheduledStart - b.scheduledStart));
    return map;
  }, [meetings]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(Date.UTC(cursor.year, cursor.monthIndex, 1));
    const startWeekday = firstOfMonth.getUTCDay();
    const daysInMonth = new Date(Date.UTC(cursor.year, cursor.monthIndex + 1, 0)).getUTCDate();
    const pad = (n: number) => String(n).padStart(2, '0');

    const cells: Array<{ dayNum: number | null; dateKey: string | null }> = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ dayNum: null, dateKey: null });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${cursor.year}-${pad(cursor.monthIndex + 1)}-${pad(day)}`;
      cells.push({ dayNum: day, dateKey });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dayNum: null, dateKey: null });
    }
    return cells;
  }, [cursor]);

  const monthLabel = useMemo(() => {
    return new Date(Date.UTC(cursor.year, cursor.monthIndex, 1)).toLocaleDateString('en-IN', {
      timeZone: 'UTC',
      month: 'long',
      year: 'numeric',
    });
  }, [cursor]);

  const selectedMeetings = useMemo(
    () => meetingsByDay.get(selectedDayKey) || [],
    [meetingsByDay, selectedDayKey]
  );

  const feedHttpsUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://ridersbay.vercel.app';
    const base = `${origin}/api/meetings/calendar.ics`;
    return feedSquad === 'all' ? base : `${base}?squad=${encodeURIComponent(feedSquad)}`;
  }, [feedSquad]);

  const feedWebcalUrl = useMemo(
    () => feedHttpsUrl.replace(/^https?:\/\//i, 'webcal://'),
    [feedHttpsUrl]
  );

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const next = new Date(Date.UTC(prev.year, prev.monthIndex + delta, 1));
      return { year: next.getUTCFullYear(), monthIndex: next.getUTCMonth() };
    });
  };

  const jumpToToday = () => {
    const [y, m] = todayKey.split('-').map(Number);
    setCursor({ year: y, monthIndex: m - 1 });
    setSelectedDayKey(todayKey);
  };

  const handleCopyFeed = (kind: 'https' | 'webcal') => {
    const val = kind === 'webcal' ? feedWebcalUrl : feedHttpsUrl;
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedFeed(kind);
    setTimeout(() => setCopiedFeed(null), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Universal Notion Calendar / ICS Subscription Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-slate-900">
                Universal Calendar Sync
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Free · Notion / Google / Apple / Outlook
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Subscribe once with the live <code className="font-mono">.ics</code> feed so all SIEP meetings &amp; Meet links sync automatically into Notion Calendar.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSyncGuide((prev) => !prev)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
          >
            {showSyncGuide ? 'Hide Notion Calendar Guide' : 'How to add to Notion Calendar'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={feedSquad}
            onChange={(e) => setFeedSquad(e.target.value as 'all' | TeamId)}
            aria-label="Filter calendar subscription by squad"
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
          >
            <option value="all">All SIEP Meetings</option>
            {Object.values(TEAMS).map((sq) => (
              <option key={sq.id} value={sq.id}>
                {sq.shortName} Squad Only
              </option>
            ))}
          </select>

          <input
            type="text"
            readOnly
            value={feedHttpsUrl}
            aria-label="Universal ICS feed URL"
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-[11px] font-mono text-slate-700"
          />

          <button
            type="button"
            onClick={() => handleCopyFeed('https')}
            className="px-3 py-2 rounded-xl bg-[#0e131f] hover:bg-orange-500 text-white text-xs font-bold cursor-pointer transition-colors"
          >
            {copiedFeed === 'https' ? 'Copied HTTPS' : 'Copy Feed URL'}
          </button>

          <a
            href={feedWebcalUrl}
            className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1"
          >
            <span>Open in Calendar App</span>
          </a>
        </div>

        {showSyncGuide && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <p className="font-extrabold text-slate-900">Notion Calendar (via Google Calendar — Free)</p>
              <ol className="list-decimal list-inside space-y-0.5 text-slate-600 text-[11px]">
                <li>Click <strong>Copy Feed URL</strong> above.</li>
                <li>Open Google Calendar &rarr; left sidebar <strong>Other calendars (+)</strong> &rarr; <strong>From URL</strong> &rarr; paste &amp; add.</li>
                <li>Open <strong>Notion Calendar</strong> — your subscribed calendar &amp; Meet links appear automatically.</li>
              </ol>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <p className="font-extrabold text-slate-900">Apple Calendar / Outlook / Notion iCloud</p>
              <ol className="list-decimal list-inside space-y-0.5 text-slate-600 text-[11px]">
                <li>Click <strong>Open in Calendar App</strong> (or paste the URL into Apple Calendar &rarr; <em>New Calendar Subscription</em>).</li>
                <li>On Outlook Web: <em>Add calendar &rarr; Subscribe from web</em> and paste the Feed URL.</li>
                <li>Or use <strong>Add to Calendar</strong> on any individual meeting card.</li>
              </ol>
            </div>
          </div>
        )}
      </div>

      {/* Month Calendar Grid */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">{monthLabel}</h3>
            <span className="text-[11px] font-semibold text-slate-400">IST</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
            >
              &larr; Prev
            </button>
            <button
              type="button"
              onClick={jumpToToday}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Next &rarr;
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-100 text-center text-[11px] font-bold text-slate-500 uppercase tracking-wider">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="py-2">
              {wd}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
          {calendarCells.map((cell, idx) => {
            if (!cell.dateKey || !cell.dayNum) {
              return <div key={`empty-${idx}`} className="min-h-[76px] sm:min-h-[96px] bg-slate-50/40" />;
            }

            const dayMeetings = meetingsByDay.get(cell.dateKey) || [];
            const isToday = cell.dateKey === todayKey;
            const isSelected = cell.dateKey === selectedDayKey;

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => setSelectedDayKey(cell.dateKey!)}
                className={`min-h-[76px] sm:min-h-[96px] p-1.5 sm:p-2 text-left flex flex-col gap-1 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-orange-50/70 ring-1 ring-inset ring-orange-400'
                    : 'hover:bg-slate-50/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-extrabold inline-flex items-center justify-center ${
                      isToday
                        ? 'bg-[#0e131f] text-white'
                        : isSelected
                        ? 'bg-orange-500 text-white'
                        : 'text-slate-700'
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                  {dayMeetings.length > 0 && (
                    <span className="text-[10px] font-bold text-slate-400">
                      {dayMeetings.length}
                    </span>
                  )}
                </div>

                <div className="space-y-1 w-full overflow-hidden">
                  {dayMeetings.slice(0, 2).map((m) => {
                    const st = resolveEffectiveMeetingStatus(m);
                    const pillClass =
                      st === 'live'
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                        : st === 'scheduled'
                        ? 'bg-orange-100 text-orange-800 border-orange-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200';
                    return (
                      <div
                        key={m.id}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold truncate border ${pillClass}`}
                        title={`${m.title} (${getMeetingSquadLabel(m)})`}
                      >
                        {m.title}
                      </div>
                    );
                  })}
                  {dayMeetings.length > 2 && (
                    <div className="text-[10px] font-bold text-slate-500 pl-1">
                      +{dayMeetings.length - 2} more
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Agenda */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h4 className="text-sm font-extrabold text-slate-900">
            Schedule for{' '}
            {new Date(`${selectedDayKey}T12:00:00+05:30`).toLocaleDateString('en-IN', {
              timeZone: 'Asia/Kolkata',
              weekday: 'long',
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}
          </h4>
          {selectedMeetings.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadMeetingIcs(selectedMeetings[0])}
                className="text-[11px] font-bold text-orange-600 hover:underline cursor-pointer"
              >
                Download .ics
              </button>
              <a
                href={buildGoogleCalendarUrl(selectedMeetings[0])}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-bold text-slate-600 hover:underline"
              >
                Add to Google Calendar &nearr;
              </a>
            </div>
          )}
        </div>

        {selectedMeetings.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-8 text-center text-xs text-slate-500">
            No meetings scheduled on this date. Select another highlighted date or schedule a new Google Meet.
          </div>
        ) : (
          <div className="space-y-3">
            {selectedMeetings.map((meeting) => (
              <MeetingCard
                key={meeting.id}
                meeting={meeting}
                user={user}
                canManage={canManageMeeting(meeting)}
                isLead={isLead}
                myLeadDomains={myLeadDomains}
                onMeetingUpdated={onMeetingUpdated}
                onMeetingDeleted={onMeetingDeleted}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
