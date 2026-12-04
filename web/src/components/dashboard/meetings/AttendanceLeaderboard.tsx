"use client";

import React, { useState, useMemo } from 'react';
import { TeamId } from '@/lib/types';
import { TEAMS } from '@/lib/teams';
import { MemberAttendanceScore, SquadAttendanceSummary } from '@/lib/meetingStats';

interface AttendanceLeaderboardProps {
  leaderboard: MemberAttendanceScore[];
  squadSummaries: SquadAttendanceSummary[];
  currentUserEmail: string;
}

export default function AttendanceLeaderboard({
  leaderboard,
  squadSummaries,
  currentUserEmail,
}: AttendanceLeaderboardProps) {
  const [squadFilter, setSquadFilter] = useState<TeamId | 'all'>('all');
  const cleanEmail = currentUserEmail.trim().toLowerCase();

  const filteredRows = useMemo(() => {
    if (squadFilter === 'all') return leaderboard;
    return leaderboard.filter((m) => m.domains.includes(squadFilter));
  }, [leaderboard, squadFilter]);

  return (
    <div className="space-y-4">
      {/* Squad Attendance Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {squadSummaries.slice(0, 8).map((sq) => (
          <button
            key={sq.teamId}
            type="button"
            onClick={() => setSquadFilter((prev) => (prev === sq.teamId ? 'all' : sq.teamId))}
            className={`text-left p-3 rounded-2xl border transition-all cursor-pointer ${
              squadFilter === sq.teamId
                ? 'bg-[#111622] text-white border-[#111622] shadow-sm'
                : 'bg-white text-slate-900 border-slate-200/90 hover:border-orange-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider">{sq.shortName}</span>
              <span
                className={`text-xs font-black tabular-nums ${
                  squadFilter === sq.teamId ? 'text-orange-400' : 'text-emerald-600'
                }`}
              >
                {sq.totalCountable > 0 ? `${sq.averageRate}%` : '—'}
              </span>
            </div>
            <p className={`text-[11px] mt-1 ${squadFilter === sq.teamId ? 'text-slate-300' : 'text-slate-500'}`}>
              {sq.totalAttended} attended · {sq.memberCount} members
            </p>
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Member Attendance Scoreboard</h3>
            <p className="text-[11px] text-slate-500">+10 pts per verified meeting · +2 bonus per meeting when streak &ge; 3</p>
          </div>
          <select
            value={squadFilter}
            onChange={(e) => setSquadFilter(e.target.value as TeamId | 'all')}
            className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50"
          >
            <option value="all">All Squads ({leaderboard.length})</option>
            {Object.values(TEAMS).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="divide-y divide-slate-100">
          {filteredRows.map((row, idx) => {
            const isMe = row.email.trim().toLowerCase() === cleanEmail;
            return (
              <div
                key={row.memberId}
                className={`px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 ${
                  isMe ? 'bg-orange-50/60' : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className={`w-7 h-7 rounded-xl text-xs font-black flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? 'bg-amber-400 text-amber-950'
                        : idx === 1
                        ? 'bg-slate-200 text-slate-800'
                        : idx === 2
                        ? 'bg-orange-200 text-orange-900'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">{row.name}</span>
                      {isMe && (
                        <span className="px-1.5 py-0.2 rounded bg-orange-500 text-white text-[9px] font-bold uppercase">
                          You
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {row.role} · {TEAMS[row.teamId]?.shortName || row.teamId}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 sm:gap-4 shrink-0 tabular-nums text-xs">
                  <div className="text-right">
                    <p className="font-bold text-slate-800">
                      {row.attendedCount}/{row.countableCount || row.invitedCount}
                    </p>
                    <p className="text-[10px] text-slate-400">Attended</p>
                  </div>

                  {row.currentStreak >= 2 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
                      {row.currentStreak}x streak
                    </span>
                  )}

                  <div className="w-20 hidden md:block">
                    <div className="flex justify-between text-[10px] font-bold text-slate-600 mb-0.5">
                      <span>Rate</span>
                      <span>{row.countableCount > 0 ? `${row.attendanceRate}%` : '—'}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${row.attendanceRate}%` }}
                      />
                    </div>
                  </div>

                  <div className="px-2.5 py-1 rounded-xl bg-[#0e131f] text-white font-black text-xs min-w-[64px] text-center">
                    {row.points} pts
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
