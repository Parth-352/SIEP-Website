import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, decodeSession } from '@/lib/session';
import { processThreeHourReminders } from '@/lib/notificationService';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

function isAuthorizedCronOrSession(request: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization');
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }
  const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  return Boolean(session?.email);
}

export async function GET(request: NextRequest) {
  if (!isAuthorizedCronOrSession(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS });
  }
  const result = await processThreeHourReminders(true);
  return NextResponse.json(
    { success: true, ...result, timestamp: new Date().toISOString() },
    { headers: NO_STORE_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  if (!isAuthorizedCronOrSession(request)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401, headers: NO_STORE_HEADERS });
  }
  const result = await processThreeHourReminders(true);
  return NextResponse.json(
    { success: true, ...result, timestamp: new Date().toISOString() },
    { headers: NO_STORE_HEADERS }
  );
}
