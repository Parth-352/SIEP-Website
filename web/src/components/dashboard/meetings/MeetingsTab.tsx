"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '@/lib/firebase';
import { Meeting, TeamId, UserProfile } from '@/lib/types';
import { TeamMemberEntry, ROSTER_MEMBERS, getMemberLeadDomains } from '@/lib/members';
import {
  computeAttendanceLeaderboard,
  computeSquadAttendanceSummaries,
  resolveEffectiveMeetingStatus,
} from '@/lib/meetingStats';
import OperationsBanner from '../OperationsBanner';
import StatCard from '../StatCard';
import MeetingCard from './MeetingCard';
import ScheduleMeetingModal from './ScheduleMeetingModal';
import AttendanceLeaderboard from './AttendanceLeaderboard';

interface MeetingsTabProps {
  user: UserProfile;
  isCore: boolean;
  isLead: boolean;
}

export default function MeetingsTab({ user, isCore, isLead }: MeetingsTabProps) {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [roster, setRoster] = useState<TeamMemberEntry[]>(ROSTER_MEMBERS);
  const [loading, setLoading] = useState(true);
  const [subView, setSubView] = useState<'meetings' | 'leaderboard'>('meetings');
  const [filterScope, setFilterScope] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);

  const [serverAuthority, setServerAuthority] = useState<{
    canSchedule: boolean;
    isCoreOrCommand: boolean;
    isLead: boolean;
    leadDomains: TeamId[];
  } | null>(null);

  const fetchMeetings = useCallback(async () => {
    try {
      const [meetRes, memRes] = await Promise.all([
        fetch('/api/meetings', { cache: 'no-store' }),
        fetch('/api/members', { cache: 'no-store' }),
      ]);
      const meetData = await meetRes.json().catch(() => null);
      const memData = await memRes.json().catch(() => null);

      if (meetRes.ok && meetData?.success && Array.isArray(meetData.meetings)) {
        setMeetings(meetData.meetings);
        if (meetData.authority) setServerAuthority(meetData.authority);
      }
      if (memRes.ok && memData?.success && Array.isArray(memData.members)) {
        setRoster(memData.members);
      }
    } catch (err) {
      console.warn('Failed loading meetings:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchMeetings();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchMeetings]);

  useEffect(() => {
    if (!isFirebaseConfigured() || !db) return;
    const unsubscribe = onSnapshot(
      collection(db, 'meetings'),
      () => {
        void fetchMeetings();
      },
      () => {}
    );
    return () => unsubscribe();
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

  const activeCount = useMemo(
    () =>
      meetings.filter((m) => {
        const st = resolveEffectiveMeetingStatus(m);
        return st === 'live' || st === 'scheduled';
      }).length,
    [meetings]
  );

  const teamAvgRate = useMemo(() => {
    const countable = leaderboard.filter((r) => r.countableCount > 0);
    if (countable.length === 0) return 100;
    return Math.round(countable.reduce((sum, r) => sum + r.attendanceRate, 0) / countable.length);
  }, [leaderboard]);

  const visibleMeetings = useMemo(() => {
    return meetings.filter((m) => {
      const st = resolveEffectiveMeetingStatus(m);
      if (filterScope === 'upcoming') return st === 'live' || st === 'scheduled';
      if (filterScope === 'past') return st === 'completed' || st === 'cancelled';
      return true;
    });
  }, [meetings, filterScope]);

  const handleMeetingUpdated = (updated: Meeting) => {
    setMeetings((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
  };

  const handleMeetingDeleted = (id: string) => {
    setMeetings((prev) => prev.filter((m) => m.id !== id));
  };

  return (
    <div className="space-y-5">
      <OperationsBanner
        compact
        subtitle="TEAM SYNC & PARTICIPATION"
        title="Google Meet & Attendance"
        description="Schedule Google Meet calls, join directly on Meet, and track verified attendance scores."
        action={
          canSchedule
            ? {
                label: 'Schedule Meet',
                onClick: () => setIsScheduleOpen(true),
                icon: (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 4v16m8-8H4" />
                  </svg>
                ),
              }
            : undefined
        }
      />

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          density="compact"
          label="Live & Upcoming"
          value={activeCount}
          iconBg="bg-emerald-50 text-emerald-600 border-emerald-100"
          valueColor="text-emerald-700"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          }
        />
        <StatCard
          density="compact"
          label="My Attendance"
          value={`${myScore?.attendanceRate ?? 100}%`}
          iconBg="bg-orange-50 text-orange-600 border-orange-100"
          subProgress={myScore?.attendanceRate ?? 100}
          subProgressColor="bg-orange-500"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        />
        <StatCard
          density="compact"
          label="My Score (Pts)"
          value={myScore?.points ?? 0}
          iconBg="bg-indigo-50 text-indigo-600 border-indigo-100"
          valueColor="text-indigo-700"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
            </svg>
          }
        />
        <StatCard
          density="compact"
          label="Team Avg Rate"
          value={`${teamAvgRate}%`}
          iconBg="bg-blue-50 text-blue-600 border-blue-100"
          subProgress={teamAvgRate}
          subProgressColor="bg-blue-500"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          }
        />
      </div>

      {/* Sub-view Segment Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
          <button
            type="button"
            onClick={() => setSubView('meetings')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
              subView === 'meetings' ? 'bg-[#0e131f] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Meetings ({meetings.length})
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
            {(['upcoming', 'past', 'all'] as const).map((scope) => (
              <button
                key={scope}
                type="button"
                onClick={() => setFilterScope(scope)}
                className={`px-3 py-1 rounded-lg font-bold capitalize cursor-pointer ${
                  filterScope === scope ? 'bg-orange-500 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {scope}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs font-semibold text-slate-500">
          Loading Google Meet schedule and attendance scores...
        </div>
      ) : subView === 'leaderboard' ? (
        <AttendanceLeaderboard
          leaderboard={leaderboard}
          squadSummaries={squadSummaries}
          currentUserEmail={user.email}
        />
      ) : visibleMeetings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-slate-800">
            No {filterScope === 'all' ? '' : filterScope} Google Meets yet
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {canSchedule
              ? 'Click "Schedule Meet" above to create a Google Meet room and notify your squad.'
              : 'Meetings scheduled by Core Leadership or your Domain Leads will appear here.'}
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
              onMeetingUpdated={handleMeetingUpdated}
              onMeetingDeleted={handleMeetingDeleted}
            />
          ))}
        </div>
      )}

      <ScheduleMeetingModal
        isOpen={isScheduleOpen}
        onClose={() => setIsScheduleOpen(false)}
        roster={roster}
        defaultSquadIds={myLeadDomains}
        onCreated={(created) => {
          setMeetings((prev) => [created, ...prev]);
          setFilterScope('upcoming');
          setSubView('meetings');
        }}
      />
    </div>
  );
}
