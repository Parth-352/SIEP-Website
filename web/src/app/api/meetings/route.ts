import { NextRequest, NextResponse } from 'next/server';
import {
  deleteFirestoreMeeting,
  saveFirestoreMeeting,
} from '@/lib/firestoreService';
import { getPersistenceDiagnosticsHint, isFirestoreBackendReady } from '@/lib/firestoreBackend';
import {
  computeAttendanceLeaderboard,
  computeSquadAttendanceSummaries,
  formatMeetingDuration,
  normalizeGoogleMeetUrl,
  resolveEffectiveMeetingStatus,
  sanitizeMeetingForViewer,
} from '@/lib/meetingStats';
import { SESSION_COOKIE_NAME, decodeSession } from '@/lib/session';
import {
  createMeeting,
  deleteMeeting,
  getMeetingById,
  updateMeeting,
} from '@/lib/store';
import { AttendanceStatus, Meeting, MeetingAttendee, TeamId } from '@/lib/types';
import {
  cancelGoogleCalendarEventWithUserOAuth,
  createGoogleMeetWithUserOAuth,
} from '@/lib/googleOAuth';
import { archiveNotionMeetingPage, syncMeetingToNotion } from '@/lib/notionSync';
import { persistActivityEvent } from '@/app/api/tasks/taskRouteHelpers';
import {
  NO_STORE_HEADERS,
  dispatchMeetingScheduledNotifications,
  getLiveRoster,
  loadSyncedMeetings,
  resolveInvitedAttendees,
  resolveMeetingAuthority,
} from './meetingRouteHelpers';

function generateCheckInPin(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

async function provisionMeetViaAppsScript(params: {
  title: string;
  agenda: string;
  scheduledStart: number;
  scheduledEnd: number;
  attendeeEmails: string[];
}): Promise<{
  success: boolean;
  meetUrl?: string;
  calendarEventId?: string;
  htmlLink?: string;
  needsCalendarService?: boolean;
  error?: string;
}> {
  const gasUrl = process.env.NEXT_PUBLIC_GOOGLE_APPS_SCRIPT_URL?.trim();
  if (!gasUrl) {
    return {
      success: false,
      error: 'Google Apps Script URL is not configured. Paste a Google Meet link manually below or configure NEXT_PUBLIC_GOOGLE_APPS_SCRIPT_URL.',
    };
  }

  try {
    const res = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'createGoogleMeetEvent',
        title: params.title,
        agenda: params.agenda,
        startIso: new Date(params.scheduledStart).toISOString(),
        endIso: new Date(params.scheduledEnd).toISOString(),
        attendees: params.attendeeEmails,
      }),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || !data || !data.success || !data.meetUrl) {
      return {
        success: false,
        needsCalendarService: Boolean(data?.needsCalendarService),
        error: data?.error || `Apps Script returned HTTP ${res.status}`,
      };
    }

    return {
      success: true,
      meetUrl: data.meetUrl,
      calendarEventId: data.calendarEventId,
      htmlLink: data.htmlLink,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to reach Google Apps Script',
    };
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Please log in to view meetings.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const [authority, { meetings, source }, roster] = await Promise.all([
      resolveMeetingAuthority(session),
      loadSyncedMeetings(),
      getLiveRoster(),
    ]);

    const projectedMeetings = meetings.map((m) => {
      const effectiveStatus = resolveEffectiveMeetingStatus(m);
      const projected = effectiveStatus !== m.status ? { ...m, status: effectiveStatus } : m;
      return sanitizeMeetingForViewer(projected, authority.canManageMeeting(m));
    });

    const leaderboard = computeAttendanceLeaderboard(meetings, roster);
    const squadSummaries = computeSquadAttendanceSummaries(leaderboard);

    return NextResponse.json(
      {
        success: true,
        meetings: projectedMeetings,
        leaderboard,
        squadSummaries,
        authority: {
          canSchedule: authority.canSchedule,
          isCoreOrCommand: authority.isCoreOrCommand,
          isLead: authority.isLead,
          leadDomains: authority.leadDomains,
        },
        source,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Error fetching meetings:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch meetings' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Please log in to schedule meetings.' },
        { status: 401 }
      );
    }

    const authority = await resolveMeetingAuthority(session);
    if (!authority.canSchedule) {
      return NextResponse.json(
        {
          success: false,
          error: 'Forbidden: Only Core Leadership (including Captain & Vice Captain) and Domain Leads can schedule meetings.',
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const title = String(body.title || '').trim();
    const agenda = String(body.agenda || '').trim();
    const startNow = Boolean(body.startNow);
    const now = Date.now();
    const scheduledStart = startNow ? now : Number(body.scheduledStart);
    const isAllTeam = Boolean(body.isAllTeam);
    const squadIds: TeamId[] = Array.isArray(body.squadIds) && body.squadIds.length > 0
      ? body.squadIds
      : [authority.leadDomains[0] || session.teamId || 'core'];
    const memberIds: string[] | undefined = Array.isArray(body.memberIds) ? body.memberIds : undefined;
    const manualMeetUrl = body.manualMeetUrl ? normalizeGoogleMeetUrl(String(body.manualMeetUrl)) : null;
    const requestedMeetMode = String(body.meetMode || '').trim();
    const customPinRaw = String(body.customCheckInPin || '').trim();
    const checkInPin = /^\d{4}$/.test(customPinRaw) ? customPinRaw : generateCheckInPin();

    if (customPinRaw && !/^\d{4}$/.test(customPinRaw)) {
      return NextResponse.json(
        { success: false, error: 'Custom Attendance Code must be exactly 4 digits.' },
        { status: 400 }
      );
    }

    if (!title || !Number.isFinite(scheduledStart)) {
      return NextResponse.json(
        { success: false, error: 'Meeting title and valid start time are required.' },
        { status: 400 }
      );
    }

    if (body.manualMeetUrl && !manualMeetUrl) {
      return NextResponse.json(
        { success: false, error: 'Manual Meet URL must be a valid https://meet.google.com/... link.' },
        { status: 400 }
      );
    }

    // Calendar API requires an end field; actual meeting duration is server-computed only when host ends it.
    const calendarPlaceholderEnd = scheduledStart + 60 * 60 * 1000;
    const attendees = await resolveInvitedAttendees({ isAllTeam, squadIds, memberIds });

    if (attendees.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Select at least one squad or member to invite.' },
        { status: 400 }
      );
    }

    let meetUrl = manualMeetUrl || '';
    let calendarEventId: string | undefined = body.calendarEventId ? String(body.calendarEventId) : undefined;
    let calendarHtmlLink: string | undefined = body.calendarHtmlLink ? String(body.calendarHtmlLink) : undefined;
    let hostGoogleEmail: string | undefined = body.hostGoogleEmail ? String(body.hostGoogleEmail) : undefined;
    let meetSource: Meeting['meetSource'] =
      body.meetSource === 'google_oauth' || body.meetSource === 'apps_script_calendar'
        ? body.meetSource
        : 'manual_link';

    if (!meetUrl) {
      if (requestedMeetMode === 'google_oauth') {
        const oauthProvisioned = await createGoogleMeetWithUserOAuth(session.email, {
          title,
          agenda,
          scheduledStart,
          scheduledEnd: calendarPlaceholderEnd,
          attendeeEmails: attendees.map((a) => a.email),
        });

        if (!oauthProvisioned.success || !oauthProvisioned.meetUrl) {
          return NextResponse.json(
            {
              success: false,
              needsReconnect: Boolean(oauthProvisioned.needsReconnect),
              needsManualFallback: true,
              error: oauthProvisioned.error || 'Could not create Google Meet with your connected Google account.',
            },
            { status: oauthProvisioned.needsReconnect ? 400 : 502 }
          );
        }

        meetUrl = oauthProvisioned.meetUrl;
        calendarEventId = oauthProvisioned.calendarEventId;
        calendarHtmlLink = oauthProvisioned.htmlLink;
        hostGoogleEmail = oauthProvisioned.hostGoogleEmail;
        meetSource = 'google_oauth';
      } else {
        const provisioned = await provisionMeetViaAppsScript({
          title,
          agenda,
          scheduledStart,
          scheduledEnd: calendarPlaceholderEnd,
          attendeeEmails: attendees.map((a) => a.email),
        });

        if (!provisioned.success || !provisioned.meetUrl) {
          return NextResponse.json(
            {
              success: false,
              needsManualFallback: true,
              needsCalendarService: Boolean(provisioned.needsCalendarService),
              error: provisioned.error || 'Could not auto-generate a Google Meet link.',
            },
            { status: 502 }
          );
        }

        meetUrl = provisioned.meetUrl;
        calendarEventId = provisioned.calendarEventId;
        calendarHtmlLink = provisioned.htmlLink;
        meetSource = 'apps_script_calendar';
      }
    }

    const hostName = session.name || session.email || 'Leadership';
    const newMeeting: Meeting = {
      id: `meet-${now}-${Math.random().toString(36).substring(2, 6)}`,
      title,
      agenda,
      squadIds,
      isAllTeam,
      scheduledStart,
      durationMinutes: 0,
      ...(startNow ? { actualStart: now, startedBy: hostName } : {}),
      meetUrl,
      calendarEventId,
      calendarHtmlLink,
      meetSource,
      hostGoogleEmail,
      checkInPin,
      pinActive: true,
      status: startNow ? 'live' : 'scheduled',
      attendees,
      createdBy: hostName,
      createdByEmail: (session.email || '').trim().toLowerCase(),
      createdAt: now,
      updatedAt: now,
    };

    const notionPageId = await syncMeetingToNotion(newMeeting);
    if (notionPageId) {
      newMeeting.notionPageId = notionPageId;
    }

    createMeeting(newMeeting);

    if (isFirestoreBackendReady()) {
      const saved = await saveFirestoreMeeting(newMeeting);
      if (!saved) {
        deleteMeeting(newMeeting.id);
        return NextResponse.json(
          {
            success: false,
            error: `Failed to persist meeting to Firestore. ${getPersistenceDiagnosticsHint()}`,
          },
          { status: 500 }
        );
      }
    }

    await Promise.allSettled([
      dispatchMeetingScheduledNotifications(newMeeting, newMeeting.createdByEmail),
      persistActivityEvent({
        type: startNow ? 'meeting_started' : 'meeting_scheduled',
        memberName: newMeeting.createdBy,
        teamId: squadIds[0] || 'core',
        title: newMeeting.title,
        detail: startNow
          ? `Host went live immediately (${attendees.length} invited)`
          : `Scheduled for ${attendees.length} member(s)`,
      }),
    ]);

    return NextResponse.json(
      { success: true, meeting: newMeeting },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Error creating meeting:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to schedule meeting' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Please log in.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const meetingId = String(body.id || '').trim();
    const action = String(body.action || '').trim();

    if (!meetingId || !action) {
      return NextResponse.json(
        { success: false, error: 'Meeting id and action are required.' },
        { status: 400 }
      );
    }

    const [{ meetings }, authority] = await Promise.all([
      loadSyncedMeetings(),
      resolveMeetingAuthority(session),
    ]);

    const existing = meetings.find((m) => m.id === meetingId) || getMeetingById(meetingId);
    if (!existing) {
      return NextResponse.json(
        { success: false, error: 'Meeting not found.' },
        { status: 404 }
      );
    }

    const cleanEmail = (session.email || '').trim().toLowerCase();
    const now = Date.now();
    let updatedAttendees: MeetingAttendee[] = [...existing.attendees];
    let updatedFields: Partial<Meeting> = {};

    if (action === 'JOIN_MEETING') {
      if (existing.status === 'cancelled') {
        return NextResponse.json({ success: false, error: 'This meeting was cancelled.' }, { status: 400 });
      }
      if (existing.status === 'scheduled') {
        return NextResponse.json(
          { success: false, error: 'Meeting has not been started by the host yet.' },
          { status: 400 }
        );
      }
      if (existing.status === 'completed') {
        return NextResponse.json(
          { success: false, error: 'This meeting has already ended.' },
          { status: 400 }
        );
      }
      const idx = updatedAttendees.findIndex((a) => a.email.trim().toLowerCase() === cleanEmail);
      if (idx >= 0) {
        const current = updatedAttendees[idx];
        updatedAttendees[idx] = {
          ...current,
          joinedViaPortalAt: current.joinedViaPortalAt || now,
          status: current.status === 'invited' ? 'joined' : current.status,
        };
      } else if (authority.canSchedule) {
        updatedAttendees.push({
          memberId: session.memberId || cleanEmail,
          name: session.name || cleanEmail,
          email: cleanEmail,
          teamId: session.teamId || 'core',
          status: 'joined',
          joinedViaPortalAt: now,
        });
      }
      updatedFields = { attendees: updatedAttendees };
    } else if (action === 'CHECK_IN_PIN') {
      if (existing.status === 'cancelled') {
        return NextResponse.json({ success: false, error: 'Cannot check in to a cancelled meeting.' }, { status: 400 });
      }
      if (existing.status !== 'live') {
        return NextResponse.json(
          { success: false, error: 'Check-in PIN is only accepted while the meeting is live.' },
          { status: 400 }
        );
      }
      if (!existing.pinActive) {
        return NextResponse.json({ success: false, error: 'Check-in PIN has been paused by the host.' }, { status: 400 });
      }
      const submittedPin = String(body.pin || '').trim();
      if (!submittedPin || submittedPin !== existing.checkInPin) {
        return NextResponse.json(
          { success: false, error: 'Incorrect Check-In PIN. Confirm the 4-digit PIN with the meeting host.' },
          { status: 400 }
        );
      }

      const idx = updatedAttendees.findIndex((a) => a.email.trim().toLowerCase() === cleanEmail);
      if (idx >= 0) {
        updatedAttendees[idx] = {
          ...updatedAttendees[idx],
          joinedViaPortalAt: updatedAttendees[idx].joinedViaPortalAt || now,
          checkedInAt: now,
          status: 'present',
          verifiedBy: 'Live Attendance Code',
        };
      } else {
        updatedAttendees.push({
          memberId: session.memberId || cleanEmail,
          name: session.name || cleanEmail,
          email: cleanEmail,
          teamId: session.teamId || 'core',
          status: 'present',
          joinedViaPortalAt: now,
          checkedInAt: now,
          verifiedBy: 'Live Attendance Code',
        });
      }
      updatedFields = { attendees: updatedAttendees };
    } else if (action === 'SET_ATTENDANCE') {
      const targetEmail = String(body.memberEmail || '').trim().toLowerCase();
      const targetId = String(body.memberId || '').trim();
      const nextStatus = body.status as AttendanceStatus;
      if (!['invited', 'joined', 'present', 'absent', 'excused'].includes(nextStatus)) {
        return NextResponse.json({ success: false, error: 'Invalid attendance status.' }, { status: 400 });
      }
      const targetAttendee = updatedAttendees.find(
        (a) => (targetId && a.memberId === targetId) || (targetEmail && a.email.toLowerCase() === targetEmail)
      );
      if (!targetAttendee) {
        return NextResponse.json({ success: false, error: 'Attendee not found in this meeting.' }, { status: 404 });
      }
      if (!authority.canEditAttendee(existing, targetAttendee.teamId)) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: Only Core Leadership or this member’s Domain Lead can update their attendance.' },
          { status: 403 }
        );
      }
      const actorName = session.name || session.email || 'Host';
      updatedAttendees = updatedAttendees.map((a) => {
        const match = (targetId && a.memberId === targetId) || (targetEmail && a.email.toLowerCase() === targetEmail);
        if (!match) return a;
        return {
          ...a,
          status: nextStatus,
          checkedInAt: nextStatus === 'present' ? (a.checkedInAt || now) : undefined,
          verifiedBy: `Updated by ${actorName}`,
        };
      });
      updatedFields = { attendees: updatedAttendees };
    } else {
      // Host / Leadership only actions
      if (!authority.canManageMeeting(existing)) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: Only Core Leadership or Domain Leads managing this meeting can perform this action.' },
          { status: 403 }
        );
      }

      const actorName = session.name || session.email || 'Host';

      if (action === 'START_MEETING') {
        if (existing.status !== 'scheduled') {
          return NextResponse.json(
            { success: false, error: `Cannot start a meeting that is already ${existing.status}.` },
            { status: 400 }
          );
        }
        updatedFields = {
          status: 'live',
          actualStart: now,
          startedBy: actorName,
          pinActive: true,
        };
      } else if (action === 'BULK_MARK_JOINED_PRESENT') {
        updatedAttendees = updatedAttendees.map((a) =>
          a.status === 'joined'
            ? { ...a, status: 'present', checkedInAt: a.checkedInAt || now, verifiedBy: actorName }
            : a
        );
        updatedFields = { attendees: updatedAttendees };
      } else if (action === 'TOGGLE_PIN') {
        updatedFields = {
          pinActive: body.pinActive !== undefined ? Boolean(body.pinActive) : !existing.pinActive,
          checkInPin: body.regenerate ? generateCheckInPin() : existing.checkInPin,
        };
      } else if (action === 'END_MEETING' || action === 'FINALIZE_MEETING') {
        if (existing.status !== 'live') {
          return NextResponse.json(
            {
              success: false,
              error:
                existing.status === 'scheduled'
                  ? 'Start the meeting before ending it, or Cancel it instead.'
                  : `Meeting is already ${existing.status}.`,
            },
            { status: 400 }
          );
        }
        const realStart = existing.actualStart || existing.scheduledStart || existing.createdAt;
        const realDurationMs = Math.max(0, now - realStart);
        const computedMinutes = Math.round(realDurationMs / 60000);
        updatedAttendees = updatedAttendees.map((a) =>
          a.status === 'invited' || a.status === 'joined'
            ? { ...a, status: 'absent', verifiedBy: `Ended by ${actorName}` }
            : a
        );
        updatedFields = {
          status: 'completed',
          pinActive: false,
          actualStart: realStart,
          actualEnd: now,
          actualDurationMs: realDurationMs,
          durationMinutes: computedMinutes,
          endedBy: actorName,
          attendees: updatedAttendees,
        };
        void persistActivityEvent({
          type: 'meeting_completed',
          memberName: actorName,
          teamId: existing.squadIds[0] || 'core',
          title: existing.title,
          detail: `${formatMeetingDuration(realDurationMs)} · ${updatedAttendees.filter((a) => a.status === 'present').length}/${updatedAttendees.length} present`,
        });
      } else if (action === 'CANCEL_MEETING') {
        if (existing.status !== 'scheduled') {
          return NextResponse.json(
            { success: false, error: 'Only upcoming (unstarted) meetings can be cancelled. Use End Meeting for live calls.' },
            { status: 400 }
          );
        }
        updatedFields = { status: 'cancelled', pinActive: false, endedBy: actorName };
        if (existing.meetSource === 'google_oauth' && existing.calendarEventId && existing.createdByEmail) {
          void cancelGoogleCalendarEventWithUserOAuth(existing.createdByEmail, existing.calendarEventId);
        } else {
          const gasUrl = process.env.NEXT_PUBLIC_GOOGLE_APPS_SCRIPT_URL?.trim();
          if (gasUrl && existing.calendarEventId) {
            void fetch(gasUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify({
                action: 'cancelGoogleMeetEvent',
                calendarEventId: existing.calendarEventId,
              }),
            }).catch(() => {});
          }
        }
      } else {
        return NextResponse.json({ success: false, error: `Unsupported action: ${action}` }, { status: 400 });
      }
    }

    const updatedMeeting: Meeting = {
      ...existing,
      ...updatedFields,
      updatedAt: now,
    };

    if (!updateMeeting(existing.id, updatedMeeting)) {
      createMeeting(updatedMeeting);
    }

    if (isFirestoreBackendReady()) {
      const saved = await saveFirestoreMeeting(updatedMeeting);
      if (!saved) {
        return NextResponse.json(
          {
            success: false,
            error: `Failed to update meeting in Firestore. ${getPersistenceDiagnosticsHint()}`,
          },
          { status: 500 }
        );
      }
    }

    if (action === 'START_MEETING' || action === 'END_MEETING' || action === 'FINALIZE_MEETING' || action === 'CANCEL_MEETING') {
      void syncMeetingToNotion(updatedMeeting);
    }

    if (action === 'START_MEETING') {
      await Promise.allSettled([
        dispatchMeetingScheduledNotifications(updatedMeeting, cleanEmail),
        persistActivityEvent({
          type: 'meeting_started',
          memberName: updatedMeeting.startedBy || session.name || 'Host',
          teamId: updatedMeeting.squadIds[0] || 'core',
          title: updatedMeeting.title,
          detail: `Live session started by ${updatedMeeting.startedBy || session.name || 'Host'}`,
        }),
      ]);
    }

    const effective = resolveEffectiveMeetingStatus(updatedMeeting);
    const sanitized = sanitizeMeetingForViewer(
      effective !== updatedMeeting.status ? { ...updatedMeeting, status: effective } : updatedMeeting,
      authority.canManageMeeting(updatedMeeting)
    );

    return NextResponse.json(
      { success: true, meeting: sanitized },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    console.error('Error updating meeting:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update meeting' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const id = request.nextUrl.searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Meeting ID is required.' }, { status: 400 });
    }

    const [{ meetings }, authority] = await Promise.all([
      loadSyncedMeetings(),
      resolveMeetingAuthority(session),
    ]);
    const existing = meetings.find((m) => m.id === id) || getMeetingById(id);
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Meeting not found.' }, { status: 404 });
    }

    if (!authority.canManageMeeting(existing)) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: You do not have permission to delete this meeting.' },
        { status: 403 }
      );
    }

    deleteMeeting(id);
    if (isFirestoreBackendReady()) {
      await deleteFirestoreMeeting(id);
    }
    if (existing.notionPageId) {
      void archiveNotionMeetingPage(existing.notionPageId);
    }
    if (existing.meetSource === 'google_oauth' && existing.calendarEventId && existing.createdByEmail) {
      void cancelGoogleCalendarEventWithUserOAuth(existing.createdByEmail, existing.calendarEventId);
    }

    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    console.error('Error deleting meeting:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete meeting' }, { status: 500 });
  }
}
