"use client";

import React, { useState, useMemo } from 'react';
import { Meeting, TeamId } from '@/lib/types';
import { TEAMS } from '@/lib/teams';
import { TeamMemberEntry, getMemberDomains } from '@/lib/members';

interface ScheduleMeetingModalProps {
  isOpen: boolean;
  onClose: () => void;
  roster: TeamMemberEntry[];
  defaultSquadIds: TeamId[];
  onCreated: (meeting: Meeting) => void;
}

const ALL_SQUADS = Object.values(TEAMS);

function getDefaultDateTime(): { date: string; time: string } {
  const d = new Date(Date.now() + 30 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

export default function ScheduleMeetingModal({
  isOpen,
  onClose,
  roster,
  defaultSquadIds,
  onCreated,
}: ScheduleMeetingModalProps) {
  const defaults = useMemo(() => getDefaultDateTime(), []);
  const [title, setTitle] = useState('');
  const [agenda, setAgenda] = useState('');
  const [startMode, setStartMode] = useState<'now' | 'later'>('now');
  const [date, setDate] = useState(defaults.date);
  const [time, setTime] = useState(defaults.time);
  const [meetMode, setMeetMode] = useState<'own' | 'auto'>('own');
  const [isAllTeam, setIsAllTeam] = useState(true);
  const [selectedSquads, setSelectedSquads] = useState<TeamId[]>(
    defaultSquadIds.length > 0 ? defaultSquadIds : ['core']
  );
  const [customMemberMode, setCustomMemberMode] = useState(false);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [manualMeetUrl, setManualMeetUrl] = useState('');
  const [customCheckInPin, setCustomCheckInPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeRoster = useMemo(
    () => roster.filter((m) => m.status !== 'inactive' && m.status !== 'revoked'),
    [roster]
  );

  const invitedPreviewCount = useMemo(() => {
    if (customMemberMode) return selectedMemberIds.length;
    if (isAllTeam) return activeRoster.length;
    const set = new Set(selectedSquads);
    return activeRoster.filter(
      (m) =>
        (set.has('core') && (m.isCore || m.tier === 1)) ||
        getMemberDomains(m).some((d) => set.has(d))
    ).length;
  }, [customMemberMode, selectedMemberIds, isAllTeam, selectedSquads, activeRoster]);

  if (!isOpen) return null;

  const toggleSquad = (id: TeamId) => {
    setIsAllTeam(false);
    setSelectedSquads((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleMember = (id: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!title.trim()) {
      setErrorMsg('Please enter a meeting title.');
      return;
    }

    let startMs = Date.now();
    if (startMode === 'later') {
      startMs = new Date(`${date}T${time}:00`).getTime();
      if (!Number.isFinite(startMs)) {
        setErrorMsg('Please select a valid date and time.');
        return;
      }
    }

    if (meetMode === 'own' && !manualMeetUrl.trim()) {
      setErrorMsg('Open meet.google.com/new to start your room as Host, then paste the Meet link below.');
      return;
    }

    if (customCheckInPin.trim() && !/^\d{4}$/.test(customCheckInPin.trim())) {
      setErrorMsg('Custom Attendance Code must be exactly 4 digits (or leave blank to auto-generate).');
      return;
    }

    if (invitedPreviewCount === 0) {
      setErrorMsg('Select at least one squad or member to invite.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/meetings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          agenda: agenda.trim(),
          startNow: startMode === 'now',
          scheduledStart: startMs,
          isAllTeam: customMemberMode ? false : isAllTeam,
          squadIds: isAllTeam ? ['core'] : selectedSquads.length ? selectedSquads : ['core'],
          memberIds: customMemberMode ? selectedMemberIds : undefined,
          manualMeetUrl: meetMode === 'own' ? manualMeetUrl.trim() : undefined,
          customCheckInPin: customCheckInPin.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        if (data?.needsManualFallback) {
          setMeetMode('own');
        }
        setErrorMsg(data?.error || 'Could not schedule Google Meet.');
        return;
      }

      onCreated(data.meeting);
      setTitle('');
      setAgenda('');
      setManualMeetUrl('');
      setCustomCheckInPin('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error scheduling meeting.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
      <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 bg-[#111622] text-white flex items-center justify-between shrink-0">
          <div>
            <p className="text-[10px] font-bold tracking-[0.2em] text-orange-400 uppercase">Google Meet Scheduler</p>
            <h3 className="text-lg font-extrabold tracking-tight">Schedule Team Meeting</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium space-y-1.5">
              <p>{errorMsg}</p>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Meeting Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Chassis & Powertrain Weekly Sync"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Agenda / Notes</label>
            <textarea
              rows={2}
              value={agenda}
              onChange={(e) => setAgenda(e.target.value)}
              placeholder="Key deliverables, blockers, or rulebook checks to cover..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
            />
          </div>

          {/* Start Mode (Server-Tracked Start & End — no manual duration input) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">When does it start?</label>
              <span className="text-[10px] font-semibold text-slate-500">
                Duration is auto-logged when Host clicks End Meeting
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStartMode('now')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  startMode === 'now'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <p className="text-xs font-extrabold">Start Now (Go Live)</p>
                <p className="text-[10px] opacity-80">Starts server timer immediately</p>
              </button>
              <button
                type="button"
                onClick={() => setStartMode('later')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  startMode === 'later'
                    ? 'bg-[#0e131f] border-[#0e131f] text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <p className="text-xs font-extrabold">Schedule for Later</p>
                <p className="text-[10px] opacity-80">Stays Upcoming until Host starts</p>
              </button>
            </div>

            {startMode === 'later' && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Start Time (IST)</label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                    required
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">
                Invite Audience <span className="text-orange-600">({invitedPreviewCount} members)</span>
              </label>
              <button
                type="button"
                onClick={() => setCustomMemberMode((prev) => !prev)}
                className="text-[11px] font-bold text-orange-600 hover:underline cursor-pointer"
              >
                {customMemberMode ? 'Select by Squad' : 'Pick Individual Members'}
              </button>
            </div>

            {!customMemberMode ? (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsAllTeam(true)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    isAllTeam
                      ? 'bg-[#0e131f] text-white border-[#0e131f]'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  All Team ({activeRoster.length})
                </button>
                {ALL_SQUADS.map((sq) => {
                  const active = !isAllTeam && selectedSquads.includes(sq.id);
                  return (
                    <button
                      key={sq.id}
                      type="button"
                      onClick={() => toggleSquad(sq.id)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        active
                          ? 'bg-orange-500 text-white border-orange-500'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {sq.shortName}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-xl p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-slate-50/60">
                {activeRoster.map((m) => (
                  <label key={m.id} className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-white cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={selectedMemberIds.includes(m.id)}
                      onChange={() => toggleMember(m.id)}
                      className="accent-orange-500"
                    />
                    <span className="font-semibold text-slate-800 truncate">{m.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Google Meet Room Option (Both Modes Kept) */}
          <div className="space-y-2.5 pt-1">
            <label className="block text-xs font-bold text-slate-700">Google Meet Link Mode</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMeetMode('own')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  meetMode === 'own'
                    ? 'bg-orange-50 border-orange-400 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <p className="text-xs font-extrabold">Host with My Own Meet</p>
                <p className="text-[10px] text-slate-500">Your Gmail is Host · Set Open access</p>
              </button>
              <button
                type="button"
                onClick={() => setMeetMode('auto')}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  meetMode === 'auto'
                    ? 'bg-[#0e131f] border-[#0e131f] text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <p className="text-xs font-extrabold">Auto-generate via Calendar API</p>
                <p className="text-[10px] opacity-80">Club Apps Script account is organizer</p>
              </button>
            </div>

            {meetMode === 'own' ? (
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-600">
                    1. Create room in your Gmail &rarr; Host Controls &rarr; Open
                  </span>
                  <a
                    href="https://meet.google.com/new"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-2xs"
                  >
                    <span>Open meet.google.com/new</span>
                    <span>&nearr;</span>
                  </a>
                </div>
                <input
                  type="url"
                  value={manualMeetUrl}
                  onChange={(e) => setManualMeetUrl(e.target.value)}
                  placeholder="2. Paste your https://meet.google.com/xxx-yyyy-zzz link"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  required
                />
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                Auto-creates a Calendar invite + Meet link via Apps Script. Note: the Apps Script owner Gmail is the Meet Host.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div>
                <label className="block text-xs font-bold text-slate-700">4-Digit Attendance Code (Optional)</label>
                <p className="text-[10px] text-slate-500">Leave blank to auto-generate a live verification PIN</p>
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={customCheckInPin}
                onChange={(e) => setCustomCheckInPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Auto"
                className="w-24 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-mono font-bold tracking-widest text-center focus:outline-none focus:ring-2 focus:ring-orange-500/30"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
            >
              {submitting
                ? 'Saving...'
                : startMode === 'now'
                ? 'Go Live & Start Meeting'
                : 'Schedule Meeting'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
