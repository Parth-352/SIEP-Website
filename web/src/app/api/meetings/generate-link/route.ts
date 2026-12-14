import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, decodeSession } from '@/lib/session';
import { createGoogleMeetWithUserOAuth } from '@/lib/googleOAuth';
import { TeamId } from '@/lib/types';
import {
  NO_STORE_HEADERS,
  resolveInvitedAttendees,
  resolveMeetingAuthority,
} from '@/app/api/meetings/meetingRouteHelpers';

async function provisionViaAppsScript(params: {
  title: string;
  agenda: string;
  scheduledStart: number;
  scheduledEnd: number;
  attendeeEmails: string[];
}) {
  const gasUrl = process.env.NEXT_PUBLIC_GOOGLE_APPS_SCRIPT_URL?.trim();
  if (!gasUrl) {
    return {
      success: false,
      error: 'Google Apps Script URL is not configured.',
    };
  }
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
    meetUrl: String(data.meetUrl),
    calendarEventId: data.calendarEventId ? String(data.calendarEventId) : undefined,
    htmlLink: data.htmlLink ? String(data.htmlLink) : undefined,
  };
}

export async function POST(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Please log in first.' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const authority = await resolveMeetingAuthority(session);
    if (!authority.canSchedule) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Only Core Leadership and Domain Leads can generate Meet links.' },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const body = await request.json().catch(() => ({}));
    const mode = body.mode === 'apps_script' ? 'apps_script' : 'google_oauth';
    const title = String(body.title || 'Riders Bay Team Sync').trim();
    const agenda = String(body.agenda || '').trim();
    const scheduledStart = Number.isFinite(Number(body.scheduledStart))
      ? Number(body.scheduledStart)
      : Date.now();
    const scheduledEnd = scheduledStart + 60 * 60 * 1000;
    const isAllTeam = Boolean(body.isAllTeam);
    const squadIds: TeamId[] =
      Array.isArray(body.squadIds) && body.squadIds.length > 0 ? body.squadIds : ['core'];
    const memberIds: string[] | undefined = Array.isArray(body.memberIds) ? body.memberIds : undefined;

    const attendees = await resolveInvitedAttendees({ isAllTeam, squadIds, memberIds });
    const attendeeEmails = attendees.map((a) => a.email);

    if (mode === 'apps_script') {
      const result = await provisionViaAppsScript({
        title,
        agenda,
        scheduledStart,
        scheduledEnd,
        attendeeEmails,
      });
      if (!result.success || !result.meetUrl) {
        return NextResponse.json(
          {
            success: false,
            needsCalendarService: Boolean(result.needsCalendarService),
            error: result.error || 'Could not generate Meet link via Apps Script.',
          },
          { status: 502, headers: NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        {
          success: true,
          meetUrl: result.meetUrl,
          calendarEventId: result.calendarEventId,
          calendarHtmlLink: result.htmlLink,
          meetSource: 'apps_script_calendar',
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const oauthResult = await createGoogleMeetWithUserOAuth(session.email, {
      title,
      agenda,
      scheduledStart,
      scheduledEnd,
      attendeeEmails,
    });

    if (!oauthResult.success || !oauthResult.meetUrl) {
      return NextResponse.json(
        {
          success: false,
          needsReconnect: Boolean(oauthResult.needsReconnect),
          error: oauthResult.error || 'Could not generate Meet link using your Google account.',
        },
        { status: oauthResult.needsReconnect ? 400 : 502, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        meetUrl: oauthResult.meetUrl,
        calendarEventId: oauthResult.calendarEventId,
        calendarHtmlLink: oauthResult.htmlLink,
        hostGoogleEmail: oauthResult.hostGoogleEmail,
        meetSource: 'google_oauth',
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('Error generating Meet link:', err);
    return NextResponse.json(
      { success: false, error: 'Failed to generate Google Meet link.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
