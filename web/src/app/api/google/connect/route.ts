import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, decodeSession } from '@/lib/session';
import {
  GOOGLE_OAUTH_SCOPES,
  createSignedOAuthState,
  getGoogleOAuthConfig,
  resolveGoogleOAuthRedirectUri,
} from '@/lib/googleOAuth';
import { resolveMeetingAuthority } from '@/app/api/meetings/meetingRouteHelpers';

export async function GET(request: NextRequest) {
  const returnTo = request.nextUrl.searchParams.get('returnTo') || '/dashboard?tab=profile';
  const safeReturnTo = returnTo.startsWith('/') ? returnTo : '/dashboard?tab=profile';

  const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    const loginUrl = new URL('/login', request.nextUrl.origin);
    return NextResponse.redirect(loginUrl);
  }

  const authority = await resolveMeetingAuthority(session);
  if (!authority.canSchedule) {
    const errUrl = new URL(safeReturnTo, request.nextUrl.origin);
    errUrl.searchParams.set('google_error', 'Only Core Leadership and Domain Leads can connect Google for Meet creation.');
    return NextResponse.redirect(errUrl);
  }

  const { configured, clientId } = getGoogleOAuthConfig();
  if (!configured || !clientId) {
    const errUrl = new URL(safeReturnTo, request.nextUrl.origin);
    errUrl.searchParams.set(
      'google_error',
      'Google OAuth is not configured yet (add GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET).'
    );
    return NextResponse.redirect(errUrl);
  }

  const redirectUri = resolveGoogleOAuthRedirectUri(request);
  const state = createSignedOAuthState(session.email, safeReturnTo);

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', GOOGLE_OAUTH_SCOPES.join(' '));
  authUrl.searchParams.set('access_type', 'offline');
  authUrl.searchParams.set('prompt', 'consent');
  authUrl.searchParams.set('include_granted_scopes', 'true');
  authUrl.searchParams.set('state', state);

  return NextResponse.redirect(authUrl);
}
