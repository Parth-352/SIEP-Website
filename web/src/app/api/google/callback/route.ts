import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, decodeSession } from '@/lib/session';
import {
  getGoogleOAuthConfig,
  getUserGoogleIntegration,
  persistUserGoogleIntegration,
  resolveGoogleOAuthRedirectUri,
  verifySignedOAuthState,
} from '@/lib/googleOAuth';

function redirectWithStatus(
  request: NextRequest,
  returnTo: string,
  params: Record<string, string>
): NextResponse {
  const target = new URL(returnTo.startsWith('/') ? returnTo : '/dashboard?tab=profile', request.nextUrl.origin);
  Object.entries(params).forEach(([k, v]) => target.searchParams.set(k, v));
  return NextResponse.redirect(target);
}

export async function GET(request: NextRequest) {
  const fallbackReturn = '/dashboard?tab=profile';

  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.redirect(new URL('/login', request.nextUrl.origin));
    }

    const oauthError = request.nextUrl.searchParams.get('error');
    const code = request.nextUrl.searchParams.get('code');
    const stateStr = request.nextUrl.searchParams.get('state') || '';

    const verifiedState = verifySignedOAuthState(stateStr, session.email);
    const returnTo = verifiedState?.returnTo || fallbackReturn;

    if (oauthError) {
      return redirectWithStatus(request, returnTo, {
        google_error: `Google authorization cancelled or denied (${oauthError}).`,
      });
    }

    if (!verifiedState) {
      return redirectWithStatus(request, fallbackReturn, {
        google_error: 'Invalid or expired Google connection state. Please try again.',
      });
    }

    if (!code) {
      return redirectWithStatus(request, returnTo, {
        google_error: 'Missing Google authorization code.',
      });
    }

    const { configured, clientId, clientSecret } = getGoogleOAuthConfig();
    if (!configured) {
      return redirectWithStatus(request, returnTo, {
        google_error: 'Google OAuth server environment variables are missing.',
      });
    }

    const redirectUri = resolveGoogleOAuthRedirectUri(request);
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }).toString(),
    });

    const tokenData = (await tokenRes.json().catch(() => null)) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    } | null;

    if (!tokenRes.ok || !tokenData?.access_token) {
      return redirectWithStatus(request, returnTo, {
        google_error: tokenData?.error_description || tokenData?.error || 'Could not exchange Google authorization code.',
      });
    }

    const existing = await getUserGoogleIntegration(session.email);
    const refreshToken = tokenData.refresh_token || existing?.refreshToken || '';
    if (!refreshToken) {
      return redirectWithStatus(request, returnTo, {
        google_error: 'Google did not issue a refresh token. Please disconnect & try connecting again.',
      });
    }

    let googleEmail = existing?.googleEmail || '';
    try {
      const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const userInfo = (await userInfoRes.json().catch(() => null)) as { email?: string } | null;
      if (userInfo?.email) {
        googleEmail = userInfo.email.trim().toLowerCase();
      }
    } catch {
      // Non-fatal; email display falls back to existing or blank
    }

    const now = Date.now();
    await persistUserGoogleIntegration({
      siepEmail: session.email,
      googleEmail,
      accessToken: tokenData.access_token,
      refreshToken,
      expiresAt: now + Number(tokenData.expires_in || 3600) * 1000,
      connectedAt: existing?.connectedAt || now,
      updatedAt: now,
    });

    return redirectWithStatus(request, returnTo, {
      google: 'connected',
    });
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    return redirectWithStatus(request, fallbackReturn, {
      google_error: 'Unexpected error completing Google connection.',
    });
  }
}
