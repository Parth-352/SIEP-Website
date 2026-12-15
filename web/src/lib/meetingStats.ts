import { Meeting, MeetingAttendee, MeetingStatus, TeamId } from './types';
import { TeamMemberEntry, ROSTER_MEMBERS, getMemberDomains } from './members';
import { TEAMS } from './teams';

export interface MemberAttendanceScore {
  memberId: string;
  name: string;
  email: string;
  role: string;
  teamId: TeamId;
  domains: TeamId[];
  isCore: boolean;
  isLead: boolean;
  attendedCount: number;
  missedCount: number;
  excusedCount: number;
  invitedCount: number;
  countableCount: number;
  attendanceRate: number;
  points: number;
  currentStreak: number;
}

export interface SquadAttendanceSummary {
  teamId: TeamId;
  teamName: string;
  shortName: string;
  color: string;
  memberCount: number;
  totalAttended: number;
  totalCountable: number;
  averageRate: number;
}

/**
 * Returns authoritative host-controlled meeting status.
 * A meeting is only 'live' once started by the host and 'completed' once ended by the host.
 */
export function resolveEffectiveMeetingStatus(meeting: Meeting): MeetingStatus {
  return meeting.status;
}

/**
 * Formats a server-recorded millisecond duration (or minute fallback) cleanly.
 */
export function formatMeetingDuration(durationMs?: number, fallbackMinutes?: number): string {
  const totalSeconds =
    typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs >= 0
      ? Math.floor(durationMs / 1000)
      : typeof fallbackMinutes === 'number' && fallbackMinutes > 0
      ? Math.floor(fallbackMinutes * 60)
      : 0;

  if (totalSeconds <= 0) return '0m 00s';
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

/**
 * Checks whether a meeting counts toward a member's attendance score.
 * Only completed (host-ended) meetings or explicitly marked present/absent entries count.
 */
function shouldCountMeetingForMember(meeting: Meeting, attendee: MeetingAttendee): boolean {
  if (meeting.status === 'cancelled') return false;
  if (meeting.status === 'completed') return attendee.status !== 'excused';
  return attendee.status === 'present' || attendee.status === 'absent';
}

/**
 * Computes per-member attendance scores and leaderboard sorted by points, attendance %, and streak.
 */
export function computeAttendanceLeaderboard(
  meetings: Meeting[],
  roster: TeamMemberEntry[] = ROSTER_MEMBERS
): MemberAttendanceScore[] {
  const chronological = [...meetings]
    .filter((m) => m.status !== 'cancelled')
    .sort((a, b) => a.scheduledStart - b.scheduledStart);

  const scores: MemberAttendanceScore[] = roster
    .filter((m) => m.status !== 'inactive' && m.status !== 'revoked')
    .map((member) => {
      const cleanEmail = member.email.trim().toLowerCase();
      const domains = getMemberDomains(member);

      let attendedCount = 0;
      let missedCount = 0;
      let excusedCount = 0;
      let invitedCount = 0;
      let currentStreak = 0;

      chronological.forEach((meeting) => {
        const match = meeting.attendees.find(
          (a) =>
            a.memberId === member.id ||
            a.email.trim().toLowerCase() === cleanEmail
        );
        if (!match) return;

        invitedCount += 1;

        if (match.status === 'excused') {
          excusedCount += 1;
          return;
        }

        if (match.status === 'present') {
          attendedCount += 1;
          currentStreak += 1;
          return;
        }

        if (shouldCountMeetingForMember(meeting, match)) {
          missedCount += 1;
          currentStreak = 0;
        }
      });

      const countableCount = attendedCount + missedCount;
      const attendanceRate = countableCount > 0 ? Math.round((attendedCount / countableCount) * 100) : 0;
      const points = attendedCount * 10 + (currentStreak >= 3 ? currentStreak * 2 : 0);

      return {
        memberId: member.id,
        name: member.name,
        email: member.email,
        role: member.role,
        teamId: domains[0] || member.teamId || 'software',
        domains,
        isCore: Boolean(member.isCore),
        isLead: Boolean(member.isLead),
        attendedCount,
        missedCount,
        excusedCount,
        invitedCount,
        countableCount,
        attendanceRate,
        points,
        currentStreak,
      };
    });

  return scores.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.attendedCount !== a.attendedCount) return b.attendedCount - a.attendedCount;
    if (b.attendanceRate !== a.attendanceRate) return b.attendanceRate - a.attendanceRate;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Summarizes attendance performance across all engineering squads.
 */
export function computeSquadAttendanceSummaries(
  leaderboard: MemberAttendanceScore[]
): SquadAttendanceSummary[] {
  const squadIds = Object.keys(TEAMS).filter((id) => id !== 'core') as TeamId[];
  return squadIds.map((squadId) => {
    const team = TEAMS[squadId];
    const members = leaderboard.filter((m) => m.domains.includes(squadId));
    const totalAttended = members.reduce((sum, m) => sum + m.attendedCount, 0);
    const totalCountable = members.reduce((sum, m) => sum + m.countableCount, 0);
    const averageRate = totalCountable > 0 ? Math.round((totalAttended / totalCountable) * 100) : 0;

    return {
      teamId: squadId,
      teamName: team.name,
      shortName: team.shortName,
      color: team.color,
      memberCount: members.length,
      totalAttended,
      totalCountable,
      averageRate,
    };
  });
}

/**
 * Strips the secret checkInPin from meetings returned to non-manager viewers.
 */
export function sanitizeMeetingForViewer(meeting: Meeting, canManage: boolean): Meeting {
  if (canManage) return meeting;
  return {
    ...meeting,
    checkInPin: '',
  };
}

/**
 * Validates and normalizes a Google Meet link or room code into `https://meet.google.com/...`.
 * Accepts `https://meet.google.com/xxx-yyyy-zzz`, `meet.google.com/xxx-yyyy-zzz`, or bare `xxx-yyyy-zzz`.
 */
export function normalizeGoogleMeetUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const fullMatch = trimmed.match(/^(https?:\/\/)?(meet\.google\.com\/[a-z0-9-]+(?:\?[^\s]*)?)$/i);
  if (fullMatch) {
    return `https://${fullMatch[2]}`;
  }
  const codeOnly = trimmed.replace(/^\/+/, '');
  if (/^[a-z]{3,5}-[a-z]{3,5}-[a-z]{3,5}$/i.test(codeOnly)) {
    return `https://meet.google.com/${codeOnly.toLowerCase()}`;
  }
  return null;
}
