import { NextRequest, NextResponse } from 'next/server';
import { isFirestoreBackendReady } from '@/lib/firestoreBackend';
import { getLogs, createLog, getLogById, updateLog, deleteLog } from '@/lib/store';
import { getFirestoreLogs, saveFirestoreLog, deleteFirestoreLog, getFirestoreMembers } from '@/lib/firestoreService';
import { TeamId } from '@/lib/types';
import { TEAMS } from '@/lib/teams';
import { SESSION_COOKIE_NAME, decodeSession, SessionData } from '@/lib/session';
import { getMemberByEmail, getMemberDomains } from '@/lib/members';

function isCoreSession(s: SessionData) {
  return Boolean(s.isCore || s.role === 'admin' || s.teamId === 'core');
}

function isLeadOrCoreSession(s: SessionData) {
  return Boolean(s.isCore || s.isLead || s.role === 'admin' || s.teamId === 'core' || (s.tier && s.tier <= 2));
}

async function resolveSessionDomains(session: SessionData): Promise<TeamId[]> {
  const list: TeamId[] = [session.teamId];
  const staticMember = getMemberByEmail(session.email);
  if (staticMember) {
    getMemberDomains(staticMember).forEach((d) => {
      if (!list.includes(d)) list.push(d);
    });
  }
  try {
    const fsMembers = await getFirestoreMembers();
    const match = fsMembers?.find((m) => m.email.toLowerCase() === session.email.toLowerCase());
    if (match) {
      getMemberDomains(match).forEach((d) => {
        if (!list.includes(d)) list.push(d);
      });
    }
  } catch {
    // Fallback to static roster domains
  }
  return list;
}

export async function GET(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Please log in to view engineering build logs.' }, { status: 401 });
    }

    const requestedTeamId = request.nextUrl.searchParams.get('teamId') || undefined;
    const allowedDomains = isCoreSession(session) ? null : await resolveSessionDomains(session);
    const queryTeamId = requestedTeamId && (!allowedDomains || allowedDomains.includes(requestedTeamId as TeamId)) ? requestedTeamId : undefined;

    const firestoreLogs = await getFirestoreLogs(queryTeamId);
    if (firestoreLogs !== null) {
      return NextResponse.json(
        {
          success: true,
          logs: queryTeamId || !allowedDomains ? firestoreLogs : firestoreLogs.filter((l) => allowedDomains.includes(l.teamId)),
          source: 'firestore',
        },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (isFirestoreBackendReady()) {
      return NextResponse.json(
        {
          success: false,
          quotaExceeded: true,
          error: 'Database temporarily busy. Preserving cached logs.',
        },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const logs = getLogs(queryTeamId);
    return NextResponse.json({
      success: true,
      logs: queryTeamId || !allowedDomains ? logs : logs.filter((l) => allowedDomains.includes(l.teamId)),
      source: 'local',
    });
  } catch (error) {
    console.error('Error fetching logs:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch logs' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Please log in before publishing step logs.' }, { status: 401 });
    }
    if (!isLeadOrCoreSession(session)) {
      return NextResponse.json(
        { success: false, error: 'Hierarchy Rule: Build logs can only be created by Squad Leads and Core Leadership. Non-leads should upload technical research via Materials.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    let { teamId } = body;
    const { stepTitle, phase, status, authorName, date, workTime, membersPresent, hoursSpent, description, achievements, blockers, videoUrl, driveFileId, videoSource } = body;

    if (!isCoreSession(session)) {
      const allowed = await resolveSessionDomains(session);
      if (!teamId || !allowed.includes(teamId as TeamId)) teamId = session.teamId;
    }

    if (!stepTitle || !teamId || !description) {
      return NextResponse.json({ success: false, error: 'Step Title, Team, and Description are required' }, { status: 400 });
    }

    const team = TEAMS[teamId as TeamId];
    const newLog = createLog({
      stepTitle,
      phase: phase || 'Engineering Move',
      status: status || undefined,
      teamId: teamId as TeamId,
      teamName: team ? team.name : teamId,
      authorName: authorName || 'Team Member',
      date: date || new Date().toISOString().split('T')[0],
      workTime: workTime || '12:00 PM',
      membersPresent: Array.isArray(membersPresent) ? membersPresent : [],
      hoursSpent: Number(hoursSpent) || 0,
      description,
      achievements: achievements || '',
      blockers: blockers || '',
      videoUrl: videoUrl || undefined,
      driveFileId: driveFileId || undefined,
      videoSource: videoSource || (videoUrl ? 'drive' : undefined),
    });

    await saveFirestoreLog(newLog).catch((err) => console.warn('Firestore log sync notice:', err));
    return NextResponse.json({ success: true, log: newLog }, { status: 201 });
  } catch (error) {
    console.error('Error creating log:', error);
    return NextResponse.json({ success: false, error: 'Failed to create log' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Please log in to edit engineering build logs.' }, { status: 401 });
    }
    if (!isLeadOrCoreSession(session)) {
      return NextResponse.json({ success: false, error: 'Hierarchy Rule: Only Squad Leads and Core Leadership can modify build logs.' }, { status: 403 });
    }

    const { id, ...updates } = await request.json();
    if (!id) {
      return NextResponse.json({ success: false, error: 'Log ID is required for updates.' }, { status: 400 });
    }

    const allowedDomains = isCoreSession(session) ? null : await resolveSessionDomains(session);
    const existingLog = getLogById(id);

    if (!existingLog) {
      const fsLogs = await getFirestoreLogs();
      const fsExisting = fsLogs?.find((l) => l.id === id);
      if (!fsExisting) return NextResponse.json({ success: false, error: 'Log record not found.' }, { status: 404 });
      if (allowedDomains && !allowedDomains.includes(fsExisting.teamId)) {
        return NextResponse.json({ success: false, error: 'Forbidden: You can only edit step logs created by your subsystem team.' }, { status: 403 });
      }
      const updatedFs = { ...fsExisting, ...updates, updatedAt: Date.now() };
      saveFirestoreLog(updatedFs).catch(() => {});
      return NextResponse.json({ success: true, log: updatedFs });
    }

    if (allowedDomains) {
      if (!allowedDomains.includes(existingLog.teamId)) {
        return NextResponse.json({ success: false, error: 'Forbidden: You can only edit step logs created by your subsystem team.' }, { status: 403 });
      }
      if (updates.teamId && !allowedDomains.includes(updates.teamId)) {
        delete updates.teamId;
        delete updates.teamName;
      }
    } else if (updates.teamId) {
      const team = TEAMS[updates.teamId as TeamId];
      updates.teamName = team ? team.name : updates.teamId;
    }

    if (updates.hoursSpent !== undefined) updates.hoursSpent = Number(updates.hoursSpent) || 0;
    const updated = updateLog(id, updates);
    if (!updated) return NextResponse.json({ success: false, error: 'Failed to apply log update.' }, { status: 500 });

    await saveFirestoreLog(updated).catch((err) => console.warn('Firestore log update sync notice:', err));
    return NextResponse.json({ success: true, log: updated });
  } catch (error) {
    console.error('Error updating log:', error);
    return NextResponse.json({ success: false, error: 'Failed to update log.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = decodeSession(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Please log in to delete engineering step logs.' }, { status: 401 });
    }
    if (!isLeadOrCoreSession(session)) {
      return NextResponse.json({ success: false, error: 'Hierarchy Rule: Only Squad Leads and Core Leadership can delete build logs.' }, { status: 403 });
    }

    let id = request.nextUrl.searchParams.get('id');
    if (!id) {
      const body = await request.json().catch(() => null);
      if (body?.id) id = body.id;
    }
    if (!id) return NextResponse.json({ success: false, error: 'Log ID parameter is required.' }, { status: 400 });

    const allowedDomains = isCoreSession(session) ? null : await resolveSessionDomains(session);
    const existingLog = getLogById(id);

    if (!existingLog) {
      const fsLogs = await getFirestoreLogs();
      const fsExisting = fsLogs?.find((l) => l.id === id);
      if (!fsExisting) return NextResponse.json({ success: false, error: 'Log record not found.' }, { status: 404 });
      if (allowedDomains && !allowedDomains.includes(fsExisting.teamId)) {
        return NextResponse.json({ success: false, error: 'Forbidden: You can only delete step logs created by your subsystem team.' }, { status: 403 });
      }
      await deleteFirestoreLog(id);
      return NextResponse.json({ success: true });
    }

    if (allowedDomains && !allowedDomains.includes(existingLog.teamId)) {
      return NextResponse.json({ success: false, error: 'Forbidden: You can only delete step logs created by your subsystem team.' }, { status: 403 });
    }

    const deleted = deleteLog(id);
    await deleteFirestoreLog(id).catch((err) => console.warn('Firestore log delete sync notice:', err));
    return NextResponse.json({ success: deleted });
  } catch (error) {
    console.error('Error deleting log:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete log.' }, { status: 500 });
  }
}
