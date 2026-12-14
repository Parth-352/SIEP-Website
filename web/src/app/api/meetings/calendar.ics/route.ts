import { NextRequest, NextResponse } from 'next/server';
import { buildCalendarIcsFeed } from '@/lib/calendarUtils';
import { TeamId } from '@/lib/types';
import { NO_STORE_HEADERS, loadSyncedMeetings } from '@/app/api/meetings/meetingRouteHelpers';

export async function GET(request: NextRequest) {
  try {
    const squadFilter = request.nextUrl.searchParams.get('squad')?.trim().toLowerCase() as TeamId | undefined;
    const { meetings } = await loadSyncedMeetings();

    const filtered = squadFilter
      ? meetings.filter((m) => m.isAllTeam || m.squadIds.includes(squadFilter))
      : meetings;

    const forwardedHost = request.headers.get('x-forwarded-host');
    const forwardedProto = request.headers.get('x-forwarded-proto') || 'https';
    const origin = forwardedHost
      ? `${forwardedProto}://${forwardedHost}`
      : request.nextUrl.origin;

    const calendarName = squadFilter
      ? `Riders Bay SIEP (${squadFilter.toUpperCase()})`
      : 'Riders Bay SIEP Meetings';

    const icsBody = buildCalendarIcsFeed(filtered, {
      portalOrigin: origin,
      calendarName,
    });

    return new NextResponse(icsBody, {
      status: 200,
      headers: {
        ...NO_STORE_HEADERS,
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'inline; filename="riders-bay-siep-meetings.ics"',
      },
    });
  } catch (err) {
    console.error('Error generating ICS calendar feed:', err);
    return NextResponse.json(
      { success: false, error: 'Failed to generate calendar feed' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
