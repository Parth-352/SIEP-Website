"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Meeting, TeamId, UserProfile } from '@/lib/types';
import { TeamMemberEntry, ROSTER_MEMBERS, getMemberLeadDomains } from '@/lib/members';
import {
  computeAttendanceLeaderboard,
  computeSquadAttendanceSummaries,
  formatMeetingDuration,
  resolveEffectiveMeetingStatus,
} from '@/lib/meetingStats';
import { TEAMS } from '@/lib/teams';
import OperationsBanner from '../OperationsBanner';
import StatCard from '../StatCard';
import MeetingCard from './MeetingCard';
import ScheduleMeetingModal from './ScheduleMeetingModal';
import AttendanceLeaderboard from './AttendanceLeaderboard';
import MeetingsCalendarView from './MeetingsCalendarView';

interface MeetingsTabProps {
  user: UserProfile;
  isCore: boolean;
  isLead: boolean;
}

export default function MeetingsTab({ user, isCore, isLead }: MeetingsTabProps) {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [roster, setRoster] = useState<TeamMemberEntry[]>(ROSTER_MEMBERS);
  const [loading, setLoading] = useState(true);
  const canPersistMeetingsCacheRef = useRef(false);
  const [subView, setSubView] = useState<'meetings' | 'calendar' | 'log' | 'leaderboard'>('meetings');
  const [filterScope, setFilterScope] = useState<'all' | 'live' | 'upcoming'>('all');
  const [isScheduleOpen, setIsScheduleOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('google') === 'connected';
  });
  const [schedulePrefill, setSchedulePrefill] = useState<{
    key: number;
    startMode: 'now' | 'later';
    date?: string;
    time?: string;
  }>({ key: 0, startMode: 'now' });
  const [oauthNotice, setOauthNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    if (params.get('google') === 'connected') {
      return {
        type: 'ok',
        text: 'Google account connected! Click "Host / Schedule Meet" to create Google Meet links in 1 click.',
      };
    }
    const err = params.get('google_error');
    return err ? { type: 'err', text: err } : null;
  });

  const [serverAuthority, setServerAuthority] = useState<{
    canSchedule: boolean;
    isCoreOrCommand: boolean;
    isLead: boolean;
    leadDomains: TeamId[];
  } | null>(null);
  const [quotaNotice, setQuotaNotice] = useState(false);

  const fetchMeetings = useCallback(async () => {
    try {
      const meetRes = await fetch('/api/meetings', { cache: 'no-store' });
      const meetData = await meetRes.json().catch(() => null);

      if (
        meetRes.ok &&
        meetData?.success &&
        Array.isArray(meetData.meetings) &&
        (meetData.source !== 'local' || meetData.meetings.length > 0)
      ) {
        setQuotaNotice(false);
        canPersistMeetingsCacheRef.current = true;
        setMeetings(meetData.meetings);
        try {
          localStorage.setItem('siep_meetings_cache_v1', JSON.stringify(meetData.meetings));
        } catch {
          // Ignore storage quota errors
        }
        if (meetData.authority) setServerAuthority(meetData.authority);
      } else if (meetRes.status === 503 || meetData?.quotaExceeded) {
        setQuotaNotice(true);
      }
    } catch (err) {
      console.warn('Failed loading meetings:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('google') || url.searchParams.has('google_error')) {
        url.searchParams.delete('google');
        url.searchParams.delete('google_error');
        window.history.replaceState({}, '', url.toString());
      }
    }
    const timer = setTimeout(() => {
      void fetchMeetings();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchMeetings]);

  // Hydrate cached meetings immediately on mount & load roster once
  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled || canPersistMeetingsCacheRef.current) return;
      try {
        const raw = localStorage.getItem('siep_meetings_cache_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            canPersistMeetingsCacheRef.current = true;
            setMeetings(parsed);
            setLoading(false);
          }
        }
      } catch {
        // Ignore invalid cache
      }
    });

    fetch('/api/members', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((memData) => {
        if (!cancelled && memData?.success && Array.isArray(memData.members)) {
          setRoster(memData.members);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!canPersistMeetingsCacheRef.current) return;
    try {
      localStorage.setItem('siep_meetings_cache_v1', JSON.stringify(meetings));
    } catch {
      // Ignore storage quota errors
    }
  }, [meetings]);

  useEffect(() => {
    let lastRefreshAt = Date.now();
    const handleRefresh = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastRefreshAt < 12000) return;
      lastRefreshAt = now;
      void fetchMeetings();
    };
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        lastRefreshAt = Date.now();
        void fetchMeetings();
      }
    }, 30000);

    window.addEventListener('focus', handleRefresh);
    document.addEventListener('visibilitychange', handleRefresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', handleRefresh);
      document.removeEventListener('visibilitychange', handleRefresh);
    };
  }, [fetchMeetings]);

  const cleanEmail = (user.email || '').trim().toLowerCase();
  const matchedMember = useMemo(
    () => roster.find((m) => m.email.trim().toLowerCase() === cleanEmail),
    [roster, cleanEmail]
  );

  const isCoreCommand = Boolean(
    serverAuthority?.isCoreOrCommand ||
    isCore ||
    user.isCore ||
    user.teamId === 'core' ||
    user.tier === 1 ||
    matchedMember?.isCore ||
    matchedMember?.role?.toLowerCase().includes('captain') ||
    matchedMember?.role?.toLowerCase().includes('vice')
  );

  const canSchedule = Boolean(
    serverAuthority?.canSchedule ||
    isCoreCommand ||
    isLead ||
    user.isLead ||
    (user.tier && user.tier <= 2) ||
    matchedMember?.isLead
  );

  const myLeadDomains = useMemo(() => {
    if (serverAuthority?.leadDomains?.length) return serverAuthority.leadDomains;
    if (matchedMember) return getMemberLeadDomains(matchedMember);
    return [user.teamId];
  }, [serverAuthority, matchedMember, user.teamId]);

  const canManageMeeting = useCallback(
    (m: Meeting) => {
      if (isCoreCommand) return true;
      if (!canSchedule) return false;
      if (m.createdByEmail?.trim().toLowerCase() === cleanEmail) return true;
      return m.squadIds.some((sq) => myLeadDomains.includes(sq) || sq === user.teamId);
    },
    [isCoreCommand, canSchedule, cleanEmail, myLeadDomains, user.teamId]
  );

  const leaderboard = useMemo(
    () => computeAttendanceLeaderboard(meetings, roster),
    [meetings, roster]
  );

  const squadSummaries = useMemo(
    () => computeSquadAttendanceSummaries(leaderboard),
    [leaderboard]
  );

  const myScore = useMemo(
    () => leaderboard.find((m) => m.email.trim().toLowerCase() === cleanEmail),
    [leaderboard, cleanEmail]
  );

  const liveMeetings = useMemo(
    () => meetings.filter((m) => resolveEffectiveMeetingStatus(m) === 'live'),
    [meetings]
  );

  const upcomingMeetings = useMemo(
    () =>
      meetings
        .filter((m) => resolveEffectiveMeetingStatus(m) === 'scheduled')
        .sort((a, b) => a.scheduledStart - b.scheduledStart),
    [meetings]
  );

  const loggedMeetings = useMemo(
    () =>
      meetings
        .filter((m) => {
          const st = resolveEffectiveMeetingStatus(m);
          return st === 'completed' || st === 'cancelled';
        })
        .sort((a, b) => (b.actualEnd || b.updatedAt) - (a.actualEnd || a.updatedAt)),
    [meetings]
  );

  const completedHostedCount = useMemo(
    () => loggedMeetings.filter((m) => resolveEffectiveMeetingStatus(m) === 'completed').length,
    [loggedMeetings]
  );

  const totalHostedMs = useMemo(
    () =>
      loggedMeetings
        .filter((m) => resolveEffectiveMeetingStatus(m) === 'completed')
        .reduce((sum, m) => sum + (m.actualDurationMs || (m.durationMinutes ? m.durationMinutes * 60000 : 0)), 0),
    [loggedMeetings]
  );

  const visibleMeetings = useMemo(() => {
    if (filterScope === 'live') return liveMeetings;
    if (filterScope === 'upcoming') return upcomingMeetings;
    return [...liveMeetings, ...upcomingMeetings];
  }, [filterScope, liveMeetings, upcomingMeetings]);

  const handleMeetingUpdated = (updated: Meeting) => {
    setMeetings((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
  };

  const handleMeetingDeleted = (id: string) => {
    setMeetings((prev) => prev.filter((m) => m.id !== id));
  };

  const formatLogRange = (m: Meeting) => {
    const startTs = m.actualStart || m.scheduledStart;
    const startStr = new Date(startTs).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    if (!m.actualEnd) return `${startStr} IST`;
    const endStr = new Date(m.actualEnd).toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
    });
    return `${startStr} – ${endStr} IST`;
  };

  const handleScheduleFromCalendar = useCallback((dateStr: string, timeStr?: string) => {
    setSchedulePrefill({
      key: Date.now(),
      startMode: 'later',
      date: dateStr,
      time: timeStr || '10:00',
    });
    setIsScheduleOpen(true);
  }, []);

  return (
    <div className="space-y-5">
      <OperationsBanner
        compact
        subtitle="TEAM SYNC & PARTICIPATION"
        title="Google Meet & Attendance"
        description="Connect Google in Profile for 1-click Meet creation, schedule directly on the Calendar, and verify attendance with live PINs."
        action={
          canSchedule
            ? {
                label: 'Host / Schedule Meet',
                onClick: () => {
                  setSchedulePrefill({ key: Date.now(), startMode: 'now' });
                  setIsScheduleOpen(true);
                },
                icon: (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 4v16m8-8H4" />
                  </svg>
                ),
              }
            : undefined
        }
      />

      {quotaNotice && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex items-start gap-3">
          <svg className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86l-7.5 13A1 1 0 003.65 18h16.7a1 1 0 00.86-1.5l-7.5-13a1 1 0 00-1.72 0z" />
          </svg>
          <div>
            <p className="font-semibold">Database daily read quota reached (no data was deleted)</p>
            <p className="text-xs text-amber-800 mt-0.5">
              All meetings are safely stored in Firestore. Fresh reads are paused on the Spark free tier until daily quota resets (1:30 PM IST) or the Firebase project upgrades to Blaze.
            </p>
          </div>
        </div>
      )}

      {/* 4 Real KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          density="compact"
          label="Live Now"
          value={liveMeetings.length}
          iconBg="bg-emerald-50 text-emerald-600 border-emerald-100"
          valueColor="text-emerald-700"
          onClick={() => {
            setSubView('meetings');
            setFilterScope('live');
          }}
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          }
        />
        <StatCard
          density="compact"
          label="Upcoming"
          value={upcomingMeetings.length}
          iconBg="bg-amber-50 text-amber-600 border-amber-100"
          valueColor="text-amber-700"
          onClick={() => {
            setSubView('meetings');
            setFilterScope('upcoming');
          }}
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          }
        />
        <StatCard
          density="compact"
          label={totalHostedMs > 0 ? `Hosted (${formatMeetingDuration(totalHostedMs)})` : 'Meetings Hosted'}
          value={completedHostedCount}
          iconBg="bg-indigo-50 text-indigo-600 border-indigo-100"
          valueColor="text-indigo-700"
          onClick={() => setSubView('log')}
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        />
        <StatCard
          density="compact"
          label={myScore ? `My Attendance (${myScore.points} pts)` : 'My Attendance'}
          value={myScore && myScore.countableCount > 0 ? `${myScore.attendanceRate}%` : '—'}
          iconBg="bg-orange-50 text-orange-600 border-orange-100"
          subProgress={myScore && myScore.countableCount > 0 ? myScore.attendanceRate : undefined}
          subProgressColor="bg-orange-500"
          onClick={() => setSubView('leaderboard')}
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        />
      </div>

      {/* Sub-view Segment Switcher */}
      {oauthNotice && (
        <div
          className={`px-4 py-2.5 rounded-2xl text-xs font-semibold border flex items-center justify-between gap-2 ${
            oauthNotice.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <span>{oauthNotice.text}</span>
          <button
            type="button"
            onClick={() => setOauthNotice(null)}
            className="text-[11px] font-bold underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
          <button
            type="button"
            onClick={() => setSubView('meetings')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
              subView === 'meetings' ? 'bg-[#0e131f] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Live &amp; Upcoming ({liveMeetings.length + upcomingMeetings.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('calendar')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
              subView === 'calendar' ? 'bg-[#0e131f] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Calendar
          </button>
          <button
            type="button"
            onClick={() => setSubView('log')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
              subView === 'log' ? 'bg-[#0e131f] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Meeting Log ({loggedMeetings.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('leaderboard')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
              subView === 'leaderboard' ? 'bg-[#0e131f] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Attendance Scoreboard
          </button>
        </div>

        {subView === 'meetings' && (
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-slate-200/80 text-xs">
            {([
              { id: 'all', label: `All (${liveMeetings.length + upcomingMeetings.length})` },
              { id: 'live', label: `Live (${liveMeetings.length})` },
              { id: 'upcoming', label: `Upcoming (${upcomingMeetings.length})` },
            ] as const).map((scope) => (
              <button
                key={scope.id}
                type="button"
                onClick={() => setFilterScope(scope.id)}
                className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                  filterScope === scope.id ? 'bg-orange-500 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {scope.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs font-semibold text-slate-500">
          Loading Google Meet schedule and attendance scores...
        </div>
      ) : subView === 'calendar' ? (
        <MeetingsCalendarView
          meetings={meetings}
          user={user}
          canSchedule={canSchedule}
          canManageMeeting={canManageMeeting}
          isLead={canSchedule && !isCoreCommand}
          myLeadDomains={myLeadDomains}
          onMeetingUpdated={handleMeetingUpdated}
          onMeetingDeleted={handleMeetingDeleted}
          onScheduleAt={handleScheduleFromCalendar}
        />
      ) : subView === 'leaderboard' ? (
        <AttendanceLeaderboard
          leaderboard={leaderboard}
          squadSummaries={squadSummaries}
          currentUserEmail={user.email}
        />
      ) : subView === 'log' ? (
        loggedMeetings.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center space-y-2">
            <p className="text-sm font-bold text-slate-800">No completed meetings logged yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Once a host starts a meeting and clicks &ldquo;End Meeting&rdquo;, its exact start time, end time, calculated duration, agenda, and attendance record appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Permanent Audit Log Summary Table */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-x-auto">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Verified Meeting Audit Log</h3>
                  <p className="text-[11px] text-slate-500">
                    Server-recorded start/end timestamps &amp; calculated duration (no manual duration input)
                  </p>
                </div>
              </div>
              <table className="w-full text-left text-xs min-w-[680px]">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-bold">Meeting &amp; Purpose</th>
                    <th className="px-4 py-2.5 font-bold">Squads</th>
                    <th className="px-4 py-2.5 font-bold">Hosted By</th>
                    <th className="px-4 py-2.5 font-bold">When (Start &rarr; End)</th>
                    <th className="px-4 py-2.5 font-bold">Duration</th>
                    <th className="px-4 py-2.5 font-bold">Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loggedMeetings.map((m) => {
                    const presentCount = m.attendees.filter((a) => a.status === 'present').length;
                    const isCancelled = m.status === 'cancelled';
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 max-w-[240px]">
                          <p className="font-bold text-slate-900 truncate">{m.title}</p>
                          <p className="text-[11px] text-slate-500 truncate">{m.agenda || '—'}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-700 font-semibold">
                          {m.isAllTeam
                            ? 'All Squads'
                            : m.squadIds.map((id) => TEAMS[id]?.shortName || id.toUpperCase()).join(', ')}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          <p className="font-semibold">{m.startedBy || m.createdBy}</p>
                          {m.endedBy && <p className="text-[10px] text-slate-400">Ended: {m.endedBy}</p>}
                        </td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{formatLogRange(m)}</td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                          {isCancelled ? (
                            <span className="text-rose-600 font-sans text-[11px]">Cancelled</span>
                          ) : (
                            formatMeetingDuration(m.actualDurationMs, m.durationMinutes)
                          )}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-800 whitespace-nowrap">
                          {isCancelled ? '—' : `${presentCount}/${m.attendees.length}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Detailed Expandable Log Cards */}
            <div className="space-y-3">
              {loggedMeetings.map((meeting) => (
                <MeetingCard
                  key={meeting.id}
                  meeting={meeting}
                  user={user}
                  canManage={canManageMeeting(meeting)}
                  isLead={canSchedule && !isCoreCommand}
                  myLeadDomains={myLeadDomains}
                  onMeetingUpdated={handleMeetingUpdated}
                  onMeetingDeleted={handleMeetingDeleted}
                />
              ))}
            </div>
          </div>
        )
      ) : visibleMeetings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-800">
            No {filterScope === 'all' ? 'live or upcoming' : filterScope} Google Meets right now
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {canSchedule
              ? 'Click "Host / Schedule Meet" above to start a live call or schedule one for later.'
              : 'Meetings started or scheduled by Core Leadership or your Domain Leads will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleMeetings.map((meeting) => (
            <MeetingCard
              key={meeting.id}
              meeting={meeting}
              user={user}
              canManage={canManageMeeting(meeting)}
              isLead={canSchedule && !isCoreCommand}
              myLeadDomains={myLeadDomains}
              onMeetingUpdated={handleMeetingUpdated}
              onMeetingDeleted={handleMeetingDeleted}
            />
          ))}
        </div>
      )}

      <ScheduleMeetingModal
        key={schedulePrefill.key}
        isOpen={isScheduleOpen}
        onClose={() => setIsScheduleOpen(false)}
        roster={roster}
        defaultSquadIds={myLeadDomains}
        initialStartMode={schedulePrefill.startMode}
        initialDate={schedulePrefill.date}
        initialTime={schedulePrefill.time}
        onCreated={(created) => {
          setMeetings((prev) => [created, ...prev]);
          setFilterScope('all');
          setSubView('meetings');
        }}
      />
    </div>
  );
}
