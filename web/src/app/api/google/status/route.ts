import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, decodeSession } from '@/lib/session';
import {
  getGoogleOAuthConfig,
  getUserGoogleIntegration,
  removeUserGoogleIntegration,
} from '@/lib/googleOAuth';
import { NO_STORE_HEADERS, resolveMeetingAuthority } from '@/app/api/meetings/meetingRouteHelpers';

export async function GET(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const [{ configured }, authority, integration] = await Promise.all([
      Promise.resolve(getGoogleOAuthConfig()),
      resolveMeetingAuthority(session),
      getUserGoogleIntegration(session.email),
    ]);

    return NextResponse.json(
      {
        success: true,
        configured,
        canConnect: authority.canSchedule,
        connected: Boolean(integration?.refreshToken),
        googleEmail: integration?.googleEmail || null,
        connectedAt: integration?.connectedAt || null,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('Error checking Google status:', err);
    return NextResponse.json(
      { success: false, error: 'Failed to check Google connection status' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    await removeUserGoogleIntegration(session.email);
    return NextResponse.json(
      { success: true, connected: false },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    console.error('Error disconnecting Google:', err);
    return NextResponse.json(
      { success: false, error: 'Failed to disconnect Google account' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
