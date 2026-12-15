import crypto from 'crypto';
import type { NextRequest } from 'next/server';
import {
  deleteFirestoreGoogleIntegration,
  getFirestoreGoogleIntegration,
  saveFirestoreGoogleIntegration,
} from './firestoreService';
import { isFirestoreBackendReady } from './firestoreBackend';
import {
  GoogleIntegrationRecord,
  deleteGoogleIntegration,
  getGoogleIntegration,
  saveGoogleIntegration,
} from './store';

export const GOOGLE_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/userinfo.email',
];

export function getGoogleOAuthConfig(): {
  configured: boolean;
  clientId: string;
  clientSecret: string;
} {
  const clientId = (
    process.env.GOOGLE_OAUTH_CLIENT_ID ||
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    ''
  ).trim();
  const clientSecret = (process.env.GOOGLE_OAUTH_CLIENT_SECRET || '').trim();
  return {
    configured: Boolean(clientId && clientSecret),
    clientId,
    clientSecret,
  };
}

export function resolveGoogleOAuthRedirectUri(request: NextRequest): string {
  const explicit = process.env.GOOGLE_OAUTH_REDIRECT_URI?.trim();
  if (explicit) return explicit;

  const forwardedHost = request.headers.get('x-forwarded-host');
  const forwardedProto = request.headers.get('x-forwarded-proto') || 'https';
  const origin = forwardedHost
    ? `${forwardedProto}://${forwardedHost}`
    : request.nextUrl.origin;

  return `${origin.replace(/\/$/, '')}/api/google/callback`;
}

function getStateSigningSecret(): string {
  return (
    process.env.GOOGLE_OAUTH_STATE_SECRET ||
    process.env.GOOGLE_OAUTH_CLIENT_SECRET ||
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
    'siep-ridersbay-oauth-state-fallback'
  );
}

interface OAuthStatePayload {
  email: string;
  returnTo: string;
  nonce: string;
  exp: number;
}

export function createSignedOAuthState(siepEmail: string, returnTo = '/dashboard?tab=profile'): string {
  const safeReturnTo = returnTo.startsWith('/') ? returnTo : '/dashboard?tab=profile';
  const payload: OAuthStatePayload = {
    email: siepEmail.trim().toLowerCase(),
    returnTo: safeReturnTo,
    nonce: crypto.randomUUID(),
    exp: Date.now() + 10 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getStateSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySignedOAuthState(
  stateStr: string,
  expectedSiepEmail: string
): OAuthStatePayload | null {
  const parts = stateStr.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getStateSigningSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as OAuthStatePayload;
    if (!parsed.email || !parsed.exp || parsed.exp < Date.now()) return null;
    if (parsed.email !== expectedSiepEmail.trim().toLowerCase()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getUserGoogleIntegration(
  siepEmail: string
): Promise<GoogleIntegrationRecord | null> {
  const cleanEmail = siepEmail.trim().toLowerCase();
  if (!cleanEmail) return null;

  if (isFirestoreBackendReady()) {
    const fsRecord = await getFirestoreGoogleIntegration(cleanEmail);
    if (fsRecord) return fsRecord;
  }
  return getGoogleIntegration(cleanEmail);
}

export async function persistUserGoogleIntegration(
  record: GoogleIntegrationRecord
): Promise<GoogleIntegrationRecord> {
  const savedLocal = saveGoogleIntegration(record);
  if (isFirestoreBackendReady()) {
    await saveFirestoreGoogleIntegration(savedLocal);
  }
  return savedLocal;
}

export async function removeUserGoogleIntegration(siepEmail: string): Promise<void> {
  const existing = await getUserGoogleIntegration(siepEmail);
  if (existing?.refreshToken || existing?.accessToken) {
    const tokenToRevoke = existing.refreshToken || existing.accessToken;
    fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(tokenToRevoke)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    }).catch(() => {});
  }
  deleteGoogleIntegration(siepEmail);
  if (isFirestoreBackendReady()) {
    await deleteFirestoreGoogleIntegration(siepEmail);
  }
}

async function getValidAccessToken(siepEmail: string): Promise<{
  success: boolean;
  accessToken?: string;
  googleEmail?: string;
  needsReconnect?: boolean;
  error?: string;
}> {
  const { configured, clientId, clientSecret } = getGoogleOAuthConfig();
  if (!configured) {
    return {
      success: false,
      error: 'Google OAuth is not configured on the server (GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET).',
    };
  }

  const record = await getUserGoogleIntegration(siepEmail);
  if (!record || !record.refreshToken) {
    return {
      success: false,
      needsReconnect: true,
      error: 'No connected Google account found. Connect your Google account in Profile first.',
    };
  }

  if (record.accessToken && record.expiresAt > Date.now() + 60_000) {
    return {
      success: true,
      accessToken: record.accessToken,
      googleEmail: record.googleEmail,
    };
  }

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: record.refreshToken,
    grant_type: 'refresh_token',
  });

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const tokenData = (await tokenRes.json().catch(() => null)) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  } | null;

  if (!tokenRes.ok || !tokenData?.access_token) {
    const isRevoked = tokenData?.error === 'invalid_grant';
    if (isRevoked) {
      await removeUserGoogleIntegration(siepEmail);
    }
    return {
      success: false,
      needsReconnect: isRevoked,
      error: isRevoked
        ? 'Your Google connection expired or was revoked. Reconnect Google in your Profile.'
        : tokenData?.error_description || tokenData?.error || 'Could not refresh Google access token.',
    };
  }

  const updatedRecord: GoogleIntegrationRecord = {
    ...record,
    accessToken: tokenData.access_token,
    expiresAt: Date.now() + Number(tokenData.expires_in || 3600) * 1000,
    updatedAt: Date.now(),
  };
  await persistUserGoogleIntegration(updatedRecord);

  return {
    success: true,
    accessToken: updatedRecord.accessToken,
    googleEmail: updatedRecord.googleEmail,
  };
}

export async function createGoogleMeetWithUserOAuth(
  siepEmail: string,
  params: {
    title: string;
    agenda?: string;
    scheduledStart: number;
    scheduledEnd: number;
    attendeeEmails?: string[];
  }
): Promise<{
  success: boolean;
  meetUrl?: string;
  calendarEventId?: string;
  htmlLink?: string;
  hostGoogleEmail?: string;
  needsReconnect?: boolean;
  error?: string;
}> {
  const tokenResult = await getValidAccessToken(siepEmail);
  if (!tokenResult.success || !tokenResult.accessToken) {
    return {
      success: false,
      needsReconnect: tokenResult.needsReconnect,
      error: tokenResult.error,
    };
  }

  const attendees = (params.attendeeEmails || [])
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.includes('@'))
    .map((email) => ({ email }));

  const eventPayload = {
    summary: `[SIEP] ${params.title || 'Riders Bay Team Sync'}`,
    description: `${params.agenda?.trim() || 'SIEP 7.0 Engineering Team Sync'}\n\nHosted via Riders Bay SIEP Portal: https://ridersbay.vercel.app/dashboard?tab=meetings`,
    start: {
      dateTime: new Date(params.scheduledStart).toISOString(),
      timeZone: 'Asia/Kolkata',
    },
    end: {
      dateTime: new Date(params.scheduledEnd).toISOString(),
      timeZone: 'Asia/Kolkata',
    },
    ...(attendees.length > 0 ? { attendees } : {}),
    guestsCanInviteOthers: true,
    guestsCanSeeOtherGuests: true,
    conferenceData: {
      createRequest: {
        requestId: crypto.randomUUID(),
        conferenceSolutionKey: {
          type: 'hangoutsMeet',
        },
      },
    },
  };

  const insertUrl = new URL('https://www.googleapis.com/calendar/v3/calendars/primary/events');
  insertUrl.searchParams.set('conferenceDataVersion', '1');
  insertUrl.searchParams.set('sendUpdates', attendees.length > 0 ? 'all' : 'none');

  const res = await fetch(insertUrl.toString(), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tokenResult.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(eventPayload),
  });

  const data = (await res.json().catch(() => null)) as {
    id?: string;
    htmlLink?: string;
    hangoutLink?: string;
    conferenceData?: {
      entryPoints?: Array<{ entryPointType?: string; uri?: string }>;
    };
    error?: { message?: string };
  } | null;

  if (!res.ok || !data) {
    return {
      success: false,
      error: data?.error?.message || `Google Calendar API returned HTTP ${res.status}`,
    };
  }

  const meetUrl =
    data.hangoutLink ||
    data.conferenceData?.entryPoints?.find((ep) => ep.entryPointType === 'video')?.uri ||
    '';

  if (!meetUrl) {
    return {
      success: false,
      error: 'Google Calendar event was created, but no Meet link was returned. Ensure Google Meet is enabled for this account.',
    };
  }

  return {
    success: true,
    meetUrl,
    calendarEventId: data.id,
    htmlLink: data.htmlLink,
    hostGoogleEmail: tokenResult.googleEmail,
  };
}

export async function cancelGoogleCalendarEventWithUserOAuth(
  siepEmail: string,
  calendarEventId: string
): Promise<boolean> {
  if (!siepEmail || !calendarEventId) return false;
  try {
    const tokenResult = await getValidAccessToken(siepEmail);
    if (!tokenResult.success || !tokenResult.accessToken) return false;

    const url = new URL(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(calendarEventId)}`
    );
    url.searchParams.set('sendUpdates', 'all');

    const res = await fetch(url.toString(), {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${tokenResult.accessToken}`,
      },
    });
    return res.ok || res.status === 404 || res.status === 410;
  } catch {
    return false;
  }
}
