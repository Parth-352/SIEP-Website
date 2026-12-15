"use client";

import React, { useState, useEffect } from 'react';
import { AttendanceStatus, Meeting, TeamId, UserProfile } from '@/lib/types';
import { formatMeetingDuration, resolveEffectiveMeetingStatus } from '@/lib/meetingStats';
import {
  buildGoogleCalendarUrl,
  buildOutlookCalendarUrl,
  downloadMeetingIcs,
} from '@/lib/calendarUtils';
import { TEAMS } from '@/lib/teams';

interface MeetingCardProps {
  meeting: Meeting;
  user: UserProfile;
  canManage: boolean;
  isLead?: boolean;
  myLeadDomains?: TeamId[];
  onMeetingUpdated: (updated: Meeting) => void;
  onMeetingDeleted: (id: string) => void;
}

const STATUS_BADGE: Record<AttendanceStatus, { label: string; className: string }> = {
  present: { label: 'Attended', className: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  joined: { label: 'Joined Link', className: 'bg-sky-100 text-sky-700 border-sky-200' },
  invited: { label: 'Invited', className: 'bg-slate-100 text-slate-600 border-slate-200' },
  absent: { label: 'Absent', className: 'bg-rose-100 text-rose-700 border-rose-200' },
  excused: { label: 'Excused', className: 'bg-amber-100 text-amber-700 border-amber-200' },
};

export default function MeetingCard({
  meeting,
  user,
  canManage,
  isLead = false,
  myLeadDomains = [],
  onMeetingUpdated,
  onMeetingDeleted,
}: MeetingCardProps) {
  const [pinInput, setPinInput] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showChecklist, setShowChecklist] = useState(false);
  const [showCalendarMenu, setShowCalendarMenu] = useState(false);
  const [copiedPin, setCopiedPin] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const effectiveStatus = resolveEffectiveMeetingStatus(meeting);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (effectiveStatus !== 'live' || !meeting.actualStart) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [effectiveStatus, meeting.actualStart]);

  const cleanEmail = (user.email || '').trim().toLowerCase();
  const myAttendee = meeting.attendees.find((a) => a.email.trim().toLowerCase() === cleanEmail);
  const presentCount = meeting.attendees.filter((a) => a.status === 'present').length;
  const joinedCount = meeting.attendees.filter((a) => a.status === 'joined').length;

  const formatIst = (ts?: number) =>
    ts
      ? new Date(ts).toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

  const formatClockIst = (ts?: number) =>
    ts
      ? new Date(ts).toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : '';

  const liveElapsedMs =
    effectiveStatus === 'live' && meeting.actualStart ? Math.max(0, nowMs - meeting.actualStart) : 0;
  const recordedDurationLabel =
    effectiveStatus === 'completed'
      ? formatMeetingDuration(meeting.actualDurationMs, meeting.durationMinutes)
      : effectiveStatus === 'live' && meeting.actualStart
      ? formatMeetingDuration(liveElapsedMs)
      : null;

  const callMeetingPatch = async (payload: Record<string, unknown>, label: string) => {
    setBusyAction(label);
    setFeedback(null);
    try {
      const res = await fetch('/api/meetings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: meeting.id, ...payload }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setFeedback({ type: 'err', text: data?.error || 'Action failed.' });
        return null;
      }
      onMeetingUpdated(data.meeting);
      return data.meeting as Meeting;
    } catch {
      setFeedback({ type: 'err', text: 'Network error communicating with server.' });
      return null;
    } finally {
      setBusyAction(null);
    }
  };

  const handleRecordPortalJoin = () => {
    void fetch('/api/meetings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({ id: meeting.id, action: 'JOIN_MEETING' }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && data.meeting) {
          onMeetingUpdated(data.meeting as Meeting);
          setFeedback({ type: 'ok', text: 'Portal join recorded. Enter the host PIN below during the call.' });
        }
      })
      .catch(() => {});
  };

  const handleCopyMeetLink = () => {
    if (!meeting.meetUrl) return;
    navigator.clipboard?.writeText(meeting.meetUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handlePinCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) return;
    const updated = await callMeetingPatch({ action: 'CHECK_IN_PIN', pin: pinInput.trim() }, 'pin');
    if (updated) {
      setPinInput('');
      setFeedback({ type: 'ok', text: 'Attendance verified! +10 pts added to your scoreboard.' });
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Delete meeting "${meeting.title}"?`)) return;
    setBusyAction('delete');
    try {
      const res = await fetch(`/api/meetings?id=${encodeURIComponent(meeting.id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data.success) {
        onMeetingDeleted(meeting.id);
      } else {
        setFeedback({ type: 'err', text: data?.error || 'Could not delete meeting.' });
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyPin = () => {
    if (!meeting.checkInPin) return;
    navigator.clipboard?.writeText(meeting.checkInPin).catch(() => {});
    setCopiedPin(true);
    setTimeout(() => setCopiedPin(false), 1800);
  };

  const canEnterPin =
    effectiveStatus === 'live' &&
    meeting.pinActive &&
    myAttendee?.status !== 'present' &&
    myAttendee?.status !== 'excused';

  const canViewChecklist = canManage || Boolean(isLead && meeting.isAllTeam);
  const canEditAttendeeRow = (attTeamId: TeamId) =>
    canManage || Boolean(isLead && meeting.isAllTeam && myLeadDomains.includes(attTeamId));

  const handleEndMeeting = async () => {
    if (!confirm(`End "${meeting.title}" now? The server will lock the exact end time, duration, and attendance.`)) {
      return;
    }
    await callMeetingPatch({ action: 'END_MEETING' }, 'end');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 sm:p-5 space-y-3.5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {effectiveStatus === 'live' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                LIVE NOW
              </span>
            )}
            {effectiveStatus === 'scheduled' && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-orange-50 text-orange-700 border border-orange-200">
                UPCOMING
              </span>
            )}
            {effectiveStatus === 'completed' && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                COMPLETED
              </span>
            )}
            {effectiveStatus === 'cancelled' && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                CANCELLED
              </span>
            )}
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
              {meeting.isAllTeam
                ? 'All Squads'
                : meeting.squadIds.map((id) => TEAMS[id]?.shortName || id.toUpperCase()).join(', ')}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-50 text-slate-500 border border-slate-200">
              {meeting.meetSource === 'google_oauth'
                ? `Google (${meeting.hostGoogleEmail || 'Connected Host'})`
                : meeting.meetSource === 'apps_script_calendar'
                ? 'Calendar API'
                : 'Host Own Meet'}
            </span>
            {recordedDurationLabel && (
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                  effectiveStatus === 'live'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {effectiveStatus === 'live' ? `Elapsed: ${recordedDurationLabel}` : `Duration: ${recordedDurationLabel}`}
              </span>
            )}
          </div>

          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">{meeting.title}</h3>
          {meeting.agenda && <p className="text-xs text-slate-600 leading-relaxed">{meeting.agenda}</p>}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 pt-0.5">
            {effectiveStatus === 'completed' && meeting.actualStart ? (
              <span className="font-semibold text-slate-700">
                Hosted: {formatIst(meeting.actualStart)} &rarr; {formatClockIst(meeting.actualEnd)} IST
              </span>
            ) : effectiveStatus === 'live' && meeting.actualStart ? (
              <span className="font-semibold text-emerald-700">
                Started: {formatIst(meeting.actualStart)} IST
              </span>
            ) : (
              <span className="font-semibold text-slate-700">
                Scheduled: {formatIst(meeting.scheduledStart)} IST
              </span>
            )}
            <span>Host: {meeting.startedBy || meeting.createdBy}</span>
            {effectiveStatus === 'completed' && meeting.endedBy && (
              <span>Ended by: {meeting.endedBy}</span>
            )}
            <span>
              Attendance: <strong className="text-slate-800">{presentCount}/{meeting.attendees.length}</strong> present
            </span>
          </div>
        </div>

        {/* Join CTA + Universal Add to Calendar */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {effectiveStatus !== 'cancelled' && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowCalendarMenu((prev) => !prev)}
                className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span>Add to Calendar</span>
              </button>
              {showCalendarMenu && (
                <div className="absolute right-0 mt-1.5 w-52 bg-white rounded-xl border border-slate-200 shadow-lg py-1.5 z-30 text-xs">
                  <a
                    href={buildGoogleCalendarUrl(meeting)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setShowCalendarMenu(false)}
                    className="block px-3.5 py-2 hover:bg-slate-50 font-semibold text-slate-700"
                  >
                    Google Calendar ↗
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      downloadMeetingIcs(meeting);
                      setShowCalendarMenu(false);
                    }}
                    className="w-full text-left px-3.5 py-2 hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
                  >
                    Download .ics (Apple / Outlook)
                  </button>
                  <a
                    href={buildOutlookCalendarUrl(meeting)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setShowCalendarMenu(false)}
                    className="block px-3.5 py-2 hover:bg-slate-50 font-semibold text-slate-700"
                  >
                    Outlook Web ↗
                  </a>
                </div>
              )}
            </div>
          )}
          {effectiveStatus === 'live' && (
            <>
              <button
                type="button"
                onClick={handleCopyMeetLink}
                className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                title={meeting.meetUrl}
              >
                {copiedLink ? 'Link Copied' : 'Copy Link'}
              </button>
              <a
                href={meeting.meetUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleRecordPortalJoin}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs flex items-center gap-2 cursor-pointer transition-colors"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                <span>Join Google Meet</span>
              </a>
            </>
          )}
          {effectiveStatus === 'scheduled' && (
            <span className="px-3 py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold border border-slate-200">
              Waiting for Host to Start
            </span>
          )}
        </div>
      </div>

      {/* Member Status & Attendance Code Input Bar */}
      {(myAttendee || canEnterPin || effectiveStatus === 'live' || effectiveStatus === 'scheduled') &&
        effectiveStatus !== 'cancelled' && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 font-medium">Your status:</span>
              {myAttendee ? (
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${STATUS_BADGE[myAttendee.status].className}`}>
                  {STATUS_BADGE[myAttendee.status].label}
                </span>
              ) : (
                <span className="text-slate-600 font-semibold">Participant</span>
              )}
              {myAttendee?.status === 'present' && myAttendee.verifiedBy && (
                <span className="text-[11px] text-emerald-700 font-semibold">
                  ({myAttendee.verifiedBy}
                  {myAttendee.checkedInAt ? ` · ${formatClockIst(myAttendee.checkedInAt)} IST` : ''})
                </span>
              )}
            </div>

            {canEnterPin ? (
              <form onSubmit={handlePinCheckIn} className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-slate-600">Attendance Code:</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="4-digit code"
                  aria-label="4-digit attendance verification code"
                  className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold tracking-widest text-center focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                />
                <button
                  type="submit"
                  disabled={busyAction === 'pin' || pinInput.length < 4}
                  className="px-3 py-1.5 rounded-lg bg-[#0e131f] hover:bg-orange-500 disabled:opacity-40 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  {busyAction === 'pin' ? 'Verifying...' : 'Mark Attended'}
                </button>
              </form>
            ) : effectiveStatus === 'scheduled' ? (
              <span className="text-[11px] font-medium text-slate-500">
                Attendance Code input unlocks once Host starts the call
              </span>
            ) : effectiveStatus === 'live' && !meeting.pinActive && myAttendee?.status !== 'present' ? (
              <span className="text-[11px] font-semibold text-amber-700">
                Attendance Code paused by Host
              </span>
            ) : null}
          </div>
        )}

      {feedback && (
        <div
          className={`px-3 py-2 rounded-xl text-xs font-semibold ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Host & Lead Controls (Core, Captain, Vice Captain, Domain Leads) */}
      {canViewChecklist && (
        <div className="pt-3 border-t border-slate-100 space-y-3">
          {canManage && effectiveStatus === 'live' && (
            <p className="text-[11px] text-amber-800 bg-amber-50/70 border border-amber-200/70 rounded-xl px-3 py-1.5 font-medium">
              <strong>Host Tip:</strong> Open <strong>Join Google Meet</strong> first so members aren&apos;t blocked, and set Meet <strong>Host Controls &rarr; Meeting access &rarr; Open</strong> if anyone on an alternate Gmail gets stuck knocking.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {canManage && effectiveStatus === 'live' && (
                <>
                  <div
                    title="Share this 4-digit code live during the call so members can verify their attendance"
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200/80 text-xs"
                  >
                    <span className="text-amber-800 font-semibold">Attendance Code:</span>
                    <span className="font-mono font-black tracking-widest text-amber-950 text-sm">
                      {meeting.checkInPin || '----'}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyPin}
                      className="px-1.5 py-0.5 rounded bg-amber-200/70 hover:bg-amber-200 text-amber-950 text-[10px] font-bold cursor-pointer"
                    >
                      {copiedPin ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => callMeetingPatch({ action: 'TOGGLE_PIN', pinActive: true, regenerate: true }, 'regen_pin')}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    New Code
                  </button>

                  <button
                    type="button"
                    onClick={() => callMeetingPatch({ action: 'TOGGLE_PIN', pinActive: !meeting.pinActive }, 'toggle_pin')}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {meeting.pinActive ? 'Pause Code' : 'Enable Code'}
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {canManage && effectiveStatus === 'scheduled' && (
                <button
                  type="button"
                  onClick={() => callMeetingPatch({ action: 'START_MEETING' }, 'start')}
                  disabled={busyAction === 'start'}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer transition-colors shadow-2xs"
                >
                  {busyAction === 'start' ? 'Starting...' : 'Start Meeting (Go Live)'}
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowChecklist((prev) => !prev)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
              >
                {showChecklist ? 'Hide Roster' : `Attendance (${meeting.attendees.length})`}
              </button>

              {canManage && joinedCount > 0 && effectiveStatus === 'live' && (
                <button
                  type="button"
                  onClick={() => callMeetingPatch({ action: 'BULK_MARK_JOINED_PRESENT' }, 'bulk')}
                  className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold cursor-pointer"
                >
                  Mark {joinedCount} Joined Attended
                </button>
              )}

              {canManage && effectiveStatus === 'live' && (
                <button
                  type="button"
                  onClick={handleEndMeeting}
                  disabled={busyAction === 'end'}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer transition-colors"
                >
                  {busyAction === 'end' ? 'Ending...' : 'End Meeting'}
                </button>
              )}

              {canManage && effectiveStatus === 'scheduled' && (
                <button
                  type="button"
                  onClick={() => callMeetingPatch({ action: 'CANCEL_MEETING' }, 'cancel')}
                  className="px-2.5 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              )}

              {canManage && (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={busyAction === 'delete'}
                  className="px-2.5 py-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                  title="Delete meeting"
                >
                  Delete
                </button>
              )}
            </div>
          </div>

          {showChecklist && (
            <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {meeting.attendees.map((att) => {
                const editable = canEditAttendeeRow(att.teamId);
                return (
                  <div key={att.email} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 truncate">{att.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {TEAMS[att.teamId]?.shortName || att.teamId}
                        {att.verifiedBy ? ` · ${att.verifiedBy}` : ''}
                        {att.checkedInAt ? ` · ${formatClockIst(att.checkedInAt)} IST` : ''}
                      </p>
                    </div>
                    {editable ? (
                      <div className="flex items-center gap-1 shrink-0">
                        {(['present', 'absent', 'excused'] as AttendanceStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              callMeetingPatch(
                                { action: 'SET_ATTENDANCE', memberEmail: att.email, memberId: att.memberId, status: st },
                                `att_${att.email}`
                              )
                            }
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                              att.status === st
                                ? STATUS_BADGE[st].className
                                : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {STATUS_BADGE[st].label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${STATUS_BADGE[att.status].className}`}>
                        {STATUS_BADGE[att.status].label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
