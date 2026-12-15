import { getFirestoreMembers, getFirestoreMeetings } from '@/lib/firestoreService';
import {
  ROSTER_MEMBERS,
  TeamMemberEntry,
  getMemberByEmail,
  getMemberDomains,
  getMemberLeadDomains,
  isMemberCore,
  isMemberLead,
} from '@/lib/members';
import { persistNotification } from '@/lib/notificationStore';
import { SessionData } from '@/lib/session';
import { getMeetings } from '@/lib/store';
import { Meeting, MeetingAttendee, TeamId } from '@/lib/types';

export const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export interface MeetingAuthority {
  isCoreOrCommand: boolean;
  isLead: boolean;
  canSchedule: boolean;
  leadDomains: TeamId[];
  memberDomains: TeamId[];
  canManageMeeting: (meeting: Meeting) => boolean;
  canEditAttendee: (meeting: Meeting, attendeeTeamId: TeamId) => boolean;
}

export async function getLiveRoster(): Promise<TeamMemberEntry[]> {
  try {
    const fsMembers = await getFirestoreMembers();
    if (fsMembers.length > 0) return fsMembers;
  } catch {
    // Fallback to static roster
  }
  return ROSTER_MEMBERS;
}

/**
 * Resolves full meeting authority for Core (including Captain & Vice Captain) and Domain Leads.
 */
export async function resolveMeetingAuthority(
  session: SessionData,
  preloadedRoster?: Awaited<ReturnType<typeof getLiveRoster>>
): Promise<MeetingAuthority> {
  const email = (session.email || '').trim().toLowerCase();
  const roster = preloadedRoster ?? (await getLiveRoster());
  const matched = roster.find((m) => m.email.trim().toLowerCase() === email) || getMemberByEmail(email);

  const roleLower = (matched?.role || '').toLowerCase();
  const isCaptainOrVice = roleLower.includes('captain') || roleLower.includes('vice');

  const isCoreOrCommand = Boolean(
    session.isCore ||
    session.role === 'admin' ||
    session.teamId === 'core' ||
    (session.tier && session.tier === 1) ||
    isCaptainOrVice ||
    matched?.isCore ||
    matched?.teamId === 'core' ||
    matched?.tier === 1 ||
    (email && isMemberCore(email))
  );

  const leadDomains: TeamId[] = matched ? getMemberLeadDomains(matched) : [];
  const memberDomains: TeamId[] = matched
    ? getMemberDomains(matched)
    : ([session.teamId].filter(Boolean) as TeamId[]);

  const isLead = Boolean(
    isCoreOrCommand ||
    session.isLead ||
    (session.tier && session.tier <= 2) ||
    matched?.isLead ||
    leadDomains.length > 0 ||
    roleLower.includes('lead') ||
    (email && isMemberLead(email))
  );

  const canManageMeeting = (meeting: Meeting): boolean => {
    if (isCoreOrCommand) return true;
    if (!isLead) return false;
    if (meeting.createdByEmail && meeting.createdByEmail.trim().toLowerCase() === email) {
      return true;
    }
    return meeting.squadIds.some((sq) => leadDomains.includes(sq) || memberDomains.includes(sq));
  };

  const canEditAttendee = (meeting: Meeting, attendeeTeamId: TeamId): boolean => {
    if (canManageMeeting(meeting)) return true;
    if (!isLead) return false;
    return Boolean(meeting.isAllTeam && (leadDomains.includes(attendeeTeamId) || memberDomains.includes(attendeeTeamId)));
  };

  return {
    isCoreOrCommand,
    isLead,
    canSchedule: isCoreOrCommand || isLead,
    leadDomains,
    memberDomains,
    canManageMeeting,
    canEditAttendee,
  };
}

/**
 * Builds deduplicated invited attendee rows from squad selections and/or explicit member IDs.
 */
export async function resolveInvitedAttendees(params: {
  isAllTeam: boolean;
  squadIds: TeamId[];
  memberIds?: string[];
}): Promise<MeetingAttendee[]> {
  const { isAllTeam, squadIds, memberIds } = params;
  const roster = (await getLiveRoster()).filter(
    (m) => m.status !== 'inactive' && m.status !== 'revoked' && Boolean(m.email)
  );

  const explicitSet = new Set((memberIds || []).map((id) => id.trim()));
  const squadSet = new Set(squadIds);

  const selected = roster.filter((member) => {
    if (explicitSet.size > 0) {
      return explicitSet.has(member.id);
    }
    if (isAllTeam) return true;
    const domains = getMemberDomains(member);
    if (squadSet.has('core') && (member.isCore || member.tier === 1)) return true;
    return domains.some((d) => squadSet.has(d));
  });

  const seenEmails = new Set<string>();
  const attendees: MeetingAttendee[] = [];

  selected.forEach((member) => {
    const cleanEmail = member.email.trim().toLowerCase();
    if (!cleanEmail || seenEmails.has(cleanEmail)) return;
    seenEmails.add(cleanEmail);
    const domains = getMemberDomains(member);
    attendees.push({
      memberId: member.id,
      name: member.name,
      email: cleanEmail,
      teamId: domains[0] || member.teamId || 'software',
      status: 'invited',
    });
  });

  return attendees;
}

/**
 * Fetches all meetings from Firestore (when configured) with local store fallback.
 */
export async function loadSyncedMeetings(): Promise<{ meetings: Meeting[]; source: 'firestore' | 'local' }> {
  const fsMeetings = await getFirestoreMeetings();
  if (fsMeetings !== null) {
    return { meetings: fsMeetings, source: 'firestore' };
  }
  return { meetings: getMeetings(), source: 'local' };
}

/**
 * Sends in-app / PWA notifications when a meeting is scheduled or goes live.
 */
export async function dispatchMeetingScheduledNotifications(
  meeting: Meeting,
  hostEmail: string
): Promise<void> {
  const cleanHost = hostEmail.trim().toLowerCase();
  const isLive = meeting.status === 'live';
  const formattedStart = new Date(meeting.scheduledStart).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const actorName = isLive ? (meeting.startedBy || meeting.createdBy) : meeting.createdBy;
  const title = isLive ? `Meeting Live Now: ${meeting.title}` : `Meet Scheduled: ${meeting.title}`;
  const message = isLive
    ? `${actorName} started the Google Meet. Open Meetings tab to join & verify attendance.`
    : `${actorName} scheduled a Google Meet for ${formattedStart} IST. Open Meetings tab to join.`;

  const recipients = meeting.attendees.filter(
    (a) => a.email && a.email.trim().toLowerCase() !== cleanHost
  );

  await Promise.allSettled(
    recipients.map((attendee) =>
      persistNotification({
        recipientEmail: attendee.email,
        recipientName: attendee.name,
        title,
        message,
        kind: 'meeting',
        teamId: meeting.squadIds[0] || 'core',
        targetUrl: `/dashboard?tab=meetings&meetingId=${encodeURIComponent(meeting.id)}`,
      })
    )
  );
}
