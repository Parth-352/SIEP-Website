import {
  deleteDocById,
  formatFirestoreError,
  isFirestoreBackendReady,
  readCollectionDocs,
  readDocById,
  writeDoc,
} from './firestoreBackend';
import { Task, WorkLog, TeamId, TaskStatus, TaskPriority, MemberProfileData, ResearchMaterial, Meeting } from './types';
import type { GoogleIntegrationRecord } from './store';
import { TeamMemberEntry, ROSTER_MEMBERS, getMemberDomains } from './members';

// ======================== TASKS FIRESTORE ========================

export async function getFirestoreTasks(teamId?: TeamId | string): Promise<Task[] | null> {
  if (!isFirestoreBackendReady()) return null;
  try {
    const docs = await readCollectionDocs('tasks');
    if (!docs) return null;
    const tasks: Task[] = docs.map(({ id, data }) => ({
      id,
      title: String(data.title || ''),
      description: String(data.description || ''),
      teamId: ((data.teamId as string) || 'core') as TeamId,
      assignedMembers: Array.isArray(data.assignedMembers) ? (data.assignedMembers as string[]) : [],
      status: ((data.status as string) || 'todo') as TaskStatus,
      priority: ((data.priority as string) || 'medium') as TaskPriority,
      dueDate: (data.dueDate as string) || undefined,
      createdAt: Number(data.createdAt || Date.now()),
      updatedAt: Number(data.updatedAt || Date.now()),
      subtasks: Array.isArray(data.subtasks) ? (data.subtasks as Task['subtasks']) : [],
      comments: Array.isArray(data.comments) ? (data.comments as Task['comments']) : [],
      estimatedHours: Number(data.estimatedHours || 0),
      actualHours: Number(data.actualHours || 0),
      isBlocked: Boolean(data.isBlocked),
      blockerReason: String(data.blockerReason || ''),
      createdBy: (data.createdBy as string) || undefined,
      createdByEmail: (data.createdByEmail as string) || undefined,
      assignedAt: data.assignedAt ? Number(data.assignedAt) : Number(data.createdAt || Date.now()),
      lastReminderAt: data.lastReminderAt ? Number(data.lastReminderAt) : undefined,
      lastNotifiedStatus: ((data.lastNotifiedStatus as string) || undefined) as TaskStatus | undefined,
    }));

    if (!teamId || teamId === 'core' || teamId === 'all') {
      return tasks.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    }
    return tasks
      .filter((t) => t.teamId === teamId)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch (err) {
    console.warn('Firestore getTasks error (falling back to local store):', formatFirestoreError(err));
    return null;
  }
}

export async function saveFirestoreTask(task: Task): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    await writeDoc('tasks', task.id, {
      title: task.title,
      description: task.description || '',
      teamId: task.teamId,
      assignedMembers: task.assignedMembers || [],
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate || null,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      subtasks: task.subtasks || [],
      comments: task.comments || [],
      estimatedHours: Number(task.estimatedHours || 0),
      actualHours: Number(task.actualHours || 0),
      isBlocked: Boolean(task.isBlocked),
      blockerReason: task.blockerReason || '',
      createdBy: task.createdBy || null,
      createdByEmail: task.createdByEmail || null,
      assignedAt: task.assignedAt || task.createdAt || Date.now(),
      lastReminderAt: task.lastReminderAt || null,
      lastNotifiedStatus: task.lastNotifiedStatus || null,
    });
    return true;
  } catch (err) {
    console.warn('Firestore saveTask error:', formatFirestoreError(err));
    return false;
  }
}

export async function deleteFirestoreTask(id: string): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    await deleteDocById('tasks', id);
    return true;
  } catch (err) {
    console.warn('Firestore deleteTask error:', formatFirestoreError(err));
    return false;
  }
}

// ======================== LOGS FIRESTORE ========================

export async function getFirestoreLogs(teamId?: TeamId | string): Promise<WorkLog[] | null> {
  if (!isFirestoreBackendReady()) return null;
  try {
    const docs = await readCollectionDocs('logs');
    if (!docs) return null;
    const logs: WorkLog[] = docs.map(({ id, data }) => ({
      id,
      stepNumber: Number(data.stepNumber || 1),
      stepTitle: String(data.stepTitle || ''),
      phase: String(data.phase || 'Engineering Move'),
      teamId: ((data.teamId as string) || 'core') as TeamId,
      teamName: String(data.teamName || ''),
      authorName: String(data.authorName || 'Team Member'),
      date: String(data.date || new Date().toISOString().split('T')[0]),
      workTime: String(data.workTime || '12:00 PM'),
      membersPresent: Array.isArray(data.membersPresent) ? (data.membersPresent as string[]) : [],
      hoursSpent: Number(data.hoursSpent) || 0,
      description: String(data.description || ''),
      achievements: String(data.achievements || ''),
      blockers: (data.blockers as string) || undefined,
      videoUrl: (data.videoUrl as string) || undefined,
      driveFileId: (data.driveFileId as string) || undefined,
      videoSource: (data.videoSource as WorkLog['videoSource']) || undefined,
      createdAt: Number(data.createdAt || Date.now()),
      updatedAt: data.updatedAt ? Number(data.updatedAt) : undefined,
    }));

    if (!teamId || teamId === 'core' || teamId === 'all') {
      return logs.sort((a, b) => b.createdAt - a.createdAt);
    }
    return logs
      .filter((l) => l.teamId === teamId)
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    console.warn('Firestore getLogs error (falling back to local store):', formatFirestoreError(err));
    return null;
  }
}

export async function saveFirestoreLog(log: WorkLog): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    await writeDoc(
      'logs',
      log.id,
      {
        stepNumber: log.stepNumber,
        stepTitle: log.stepTitle,
        phase: log.phase || 'Engineering Move',
        teamId: log.teamId,
        teamName: log.teamName,
        authorName: log.authorName || 'Team Member',
        date: log.date,
        workTime: log.workTime,
        membersPresent: log.membersPresent || [],
        hoursSpent: log.hoursSpent || 0,
        description: log.description,
        achievements: log.achievements || '',
        blockers: log.blockers || null,
        videoUrl: log.videoUrl || null,
        driveFileId: log.driveFileId || null,
        videoSource: log.videoSource || null,
        createdAt: log.createdAt,
        updatedAt: log.updatedAt || null,
      },
      false
    );
    return true;
  } catch (err) {
    console.warn('Firestore saveLog error:', formatFirestoreError(err));
    return false;
  }
}

export async function deleteFirestoreLog(id: string): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    await deleteDocById('logs', id);
    return true;
  } catch (err) {
    console.warn('Firestore deleteLog error:', formatFirestoreError(err));
    return false;
  }
}

// ======================== PASSWORDS FIRESTORE ========================

export async function getFirestorePasswords(): Promise<Record<string, string>> {
  if (!isFirestoreBackendReady()) return {};
  try {
    const docs = await readCollectionDocs('team_passwords');
    if (!docs) return {};
    const passwords: Record<string, string> = {};
    docs.forEach(({ id, data }) => {
      if (typeof data.password === 'string' && data.password) {
        passwords[id] = data.password;
      }
    });
    return passwords;
  } catch (err) {
    console.warn('Firestore getPasswords error:', formatFirestoreError(err));
    return {};
  }
}

export async function saveFirestorePassword(teamId: string, password: string): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    await writeDoc(
      'team_passwords',
      teamId,
      {
        teamId,
        password,
        updatedAt: Date.now(),
      },
      false
    );
    return true;
  } catch (err) {
    console.warn('Firestore savePassword error:', formatFirestoreError(err));
    return false;
  }
}

// ======================== MEMBER PASSWORDS FIRESTORE ========================

export async function getFirestoreMemberPasswords(): Promise<Record<string, string>> {
  if (!isFirestoreBackendReady()) return {};
  try {
    const docs = await readCollectionDocs('member_passwords');
    if (!docs) return {};
    const passwords: Record<string, string> = {};
    docs.forEach(({ data }) => {
      if (typeof data.email === 'string' && typeof data.password === 'string' && data.email && data.password) {
        const clean = data.email.toLowerCase().trim();
        passwords[clean] = data.password;
        if (clean === 'parthkshirsagrr@gmail.com') {
          passwords['parthkshirsagr@gmail.com'] = data.password;
        } else if (clean === 'parthkshirsagr@gmail.com') {
          passwords['parthkshirsagrr@gmail.com'] = data.password;
        }
      }
    });
    return passwords;
  } catch (err) {
    console.warn('Firestore getMemberPasswords error:', formatFirestoreError(err));
    return {};
  }
}

export async function saveFirestoreMemberPassword(email: string, password: string): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();
    const docId = cleanEmail.replace(/[^a-zA-Z0-9]/g, '_');
    await writeDoc(
      'member_passwords',
      docId,
      {
        email: cleanEmail,
        password: cleanPass,
        updatedAt: Date.now(),
      },
      false
    );

    // Ensure alias emails are strictly kept in sync with the single password
    if (cleanEmail === 'parthkshirsagrr@gmail.com' || cleanEmail === 'parthkshirsagr@gmail.com') {
      const aliasEmail = cleanEmail === 'parthkshirsagrr@gmail.com' ? 'parthkshirsagr@gmail.com' : 'parthkshirsagrr@gmail.com';
      const aliasDocId = aliasEmail.replace(/[^a-zA-Z0-9]/g, '_');
      await writeDoc(
        'member_passwords',
        aliasDocId,
        {
          email: aliasEmail,
          password: cleanPass,
          updatedAt: Date.now(),
        },
        false
      ).catch(() => {});
    }

    return true;
  } catch (err) {
    console.warn('Firestore saveMemberPassword error:', formatFirestoreError(err));
    return false;
  }
}

// ======================== MEMBER PROFILES FIRESTORE ========================

export async function getFirestoreMemberProfiles(): Promise<Record<string, MemberProfileData>> {
  if (!isFirestoreBackendReady()) return {};
  try {
    const docs = await readCollectionDocs('member_profiles');
    if (!docs) return {};
    const profiles: Record<string, MemberProfileData> = {};
    docs.forEach(({ data }) => {
      if (typeof data.email === 'string' && data.email) {
        const cleanEmail = data.email.toLowerCase();
        profiles[cleanEmail] = {
          email: cleanEmail,
          displayName: String(data.displayName || ''),
          photoUrl: (data.photoUrl as string) || undefined,
          bio: (data.bio as string) || undefined,
          updatedAt: Number(data.updatedAt || Date.now()),
        };
      }
    });
    return profiles;
  } catch (err) {
    console.warn('Firestore getMemberProfiles error:', formatFirestoreError(err));
    return {};
  }
}

export async function saveFirestoreMemberProfile(
  email: string,
  profile: Partial<MemberProfileData>
): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    const cleanEmail = email.trim().toLowerCase();
    const docId = cleanEmail.replace(/[^a-zA-Z0-9]/g, '_');
    await writeDoc('member_profiles', docId, {
      ...profile,
      email: cleanEmail,
      updatedAt: Date.now(),
    });
    return true;
  } catch (err) {
    console.warn('Firestore saveMemberProfile error:', formatFirestoreError(err));
    return false;
  }
}

// ======================== MATERIALS FIRESTORE ========================

export async function getFirestoreMaterials(teamId?: TeamId | string): Promise<ResearchMaterial[] | null> {
  if (!isFirestoreBackendReady()) return null;
  try {
    const docs = await readCollectionDocs('materials');
    if (!docs) return null;
    const materials: ResearchMaterial[] = docs.map(({ id, data }) => ({
      id,
      title: String(data.title || ''),
      description: String(data.description || ''),
      category: ((data.category as string) || 'other') as ResearchMaterial['category'],
      teamId: ((data.teamId as string) || 'core') as TeamId,
      teamName: String(data.teamName || ''),
      authorEmail: String(data.authorEmail || ''),
      authorName: String(data.authorName || ''),
      fileName: String(data.fileName || ''),
      fileSize: Number(data.fileSize || 0),
      mimeType: String(data.mimeType || ''),
      fileUrl: String(data.fileUrl || ''),
      driveFileId: String(data.driveFileId || ''),
      tags: Array.isArray(data.tags) ? (data.tags as string[]) : [],
      createdAt: Number(data.createdAt || Date.now()),
      updatedAt: Number(data.updatedAt || Date.now()),
    }));

    if (!teamId || teamId === 'core' || teamId === 'all') {
      return materials.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
    return materials
      .filter((m) => m.teamId === teamId)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch (err) {
    console.warn('Firestore getMaterials error (falling back to local store):', formatFirestoreError(err));
    return null;
  }
}

export async function saveFirestoreMaterial(material: ResearchMaterial): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    await writeDoc('materials', material.id, {
      title: material.title,
      description: material.description || '',
      category: material.category,
      teamId: material.teamId,
      teamName: material.teamName,
      authorEmail: material.authorEmail,
      authorName: material.authorName,
      fileName: material.fileName,
      fileSize: material.fileSize || 0,
      mimeType: material.mimeType || '',
      fileUrl: material.fileUrl,
      driveFileId: material.driveFileId || '',
      tags: material.tags || [],
      createdAt: material.createdAt,
      updatedAt: material.updatedAt || Date.now(),
    });
    return true;
  } catch (err) {
    console.warn('Firestore saveMaterial error:', formatFirestoreError(err));
    return false;
  }
}

export async function deleteFirestoreMaterial(id: string): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    await deleteDocById('materials', id);
    return true;
  } catch (err) {
    console.warn('Firestore deleteMaterial error:', formatFirestoreError(err));
    return false;
  }
}

// ======================== ROSTER & ROLES FIRESTORE ========================

export async function getFirestoreMembers(): Promise<TeamMemberEntry[]> {
  const memberMap = new Map<string, TeamMemberEntry>();
  ROSTER_MEMBERS.forEach((m) => {
    const domains = getMemberDomains(m);
    memberMap.set(m.id, {
      ...m,
      domains,
      teamId: domains[0] || m.teamId || 'software',
      secondaryTeams: domains.slice(1),
    });
  });

  if (isFirestoreBackendReady()) {
    try {
      const docs = await readCollectionDocs('roster_members');
      docs?.forEach(({ id, data }) => {
        const existing = memberMap.get(id);
        const domains: TeamId[] = Array.isArray(data.domains) && data.domains.length > 0
          ? (data.domains as TeamId[])
          : Array.isArray(data.secondaryTeams) && data.teamId
          ? Array.from(new Set([data.teamId as TeamId, ...(data.secondaryTeams as TeamId[])]))
          : existing?.domains || ['software'];

        const leadDomains: TeamId[] = Array.isArray(data.leadDomains)
          ? (data.leadDomains as TeamId[])
          : existing?.leadDomains || (data.isLead && domains.length > 0 ? [domains.filter((d: TeamId) => d !== 'core')[0] || domains[0]] : []);

        const merged: TeamMemberEntry = {
          id,
          name: String(data.name || existing?.name || ''),
          role: String(data.role || existing?.role || 'Team Member'),
          domains,
          leadDomains,
          teamId: domains[0] || (data.teamId as TeamId) || 'software',
          secondaryTeams: domains.slice(1),
          isLead: data.isLead !== undefined ? Boolean(data.isLead) : (leadDomains.length > 0 || Boolean(existing?.isLead)),
          isCore: data.isCore !== undefined ? Boolean(data.isCore) : Boolean(existing?.isCore),
          isMentor: data.isMentor !== undefined ? Boolean(data.isMentor) : Boolean(existing?.isMentor),
          tier: (data.tier as TeamMemberEntry['tier']) || existing?.tier || (data.isCore ? 1 : data.isLead ? 2 : 3),
          email: String(data.email || existing?.email || ''),
          photoUrl: (data.photoUrl as string) || existing?.photoUrl,
          password: (data.password as string) || existing?.password,
          joinedDate: String(data.joinedDate || existing?.joinedDate || 'Sep 15, 2026'),
          status: ((data.status as string) || existing?.status || 'active') as TeamMemberEntry['status'],
          updatedAt: Number(data.updatedAt || existing?.updatedAt || Date.now()),
        };
        memberMap.set(id, merged);
      });
    } catch (err) {
      console.warn('Firestore getFirestoreMembers warning:', formatFirestoreError(err));
    }
  }

  return Array.from(memberMap.values());
}

export async function saveFirestoreMember(member: TeamMemberEntry): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    const domains = getMemberDomains(member);
    await writeDoc('roster_members', member.id, {
      name: member.name,
      role: member.role,
      domains,
      leadDomains: Array.isArray(member.leadDomains) ? member.leadDomains : [],
      teamId: domains[0] || member.teamId || 'software',
      secondaryTeams: domains.slice(1),
      isLead: Boolean(member.isLead),
      isCore: Boolean(member.isCore),
      isMentor: Boolean(member.isMentor),
      tier: member.tier || (member.isCore ? 1 : member.isLead ? 2 : 3),
      email: member.email.toLowerCase().trim(),
      photoUrl: member.photoUrl || '',
      password: member.password || '',
      joinedDate: member.joinedDate || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      status: member.status || 'active',
      updatedAt: Date.now(),
    });
    return true;
  } catch (err) {
    console.warn('Firestore saveFirestoreMember error:', formatFirestoreError(err));
    return false;
  }
}

export async function deleteFirestoreMember(id: string): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    await deleteDocById('roster_members', id);
    return true;
  } catch (err) {
    console.warn('Firestore deleteFirestoreMember error:', formatFirestoreError(err));
    return false;
  }
}

// ======================== MEETINGS FIRESTORE ========================

export async function getFirestoreMeetings(): Promise<Meeting[] | null> {
  if (!isFirestoreBackendReady()) return null;
  try {
    const docs = await readCollectionDocs('meetings');
    if (!docs) return null;
    const list: Meeting[] = docs.map(({ id, data }) => ({
      id,
      title: String(data.title || ''),
      agenda: String(data.agenda || ''),
      squadIds: Array.isArray(data.squadIds) ? (data.squadIds as TeamId[]) : ['core'],
      isAllTeam: Boolean(data.isAllTeam),
      scheduledStart: Number(data.scheduledStart || Date.now()),
      scheduledEnd: data.scheduledEnd ? Number(data.scheduledEnd) : undefined,
      durationMinutes: data.durationMinutes !== undefined && data.durationMinutes !== null ? Number(data.durationMinutes) : 0,
      actualStart: data.actualStart ? Number(data.actualStart) : undefined,
      actualEnd: data.actualEnd ? Number(data.actualEnd) : undefined,
      actualDurationMs:
        data.actualDurationMs !== undefined && data.actualDurationMs !== null
          ? Number(data.actualDurationMs)
          : undefined,
      startedBy: (data.startedBy as string) || undefined,
      endedBy: (data.endedBy as string) || undefined,
      meetUrl: String(data.meetUrl || ''),
      calendarEventId: (data.calendarEventId as string) || undefined,
      calendarHtmlLink: (data.calendarHtmlLink as string) || undefined,
      meetSource: ((data.meetSource as string) || 'manual_link') as Meeting['meetSource'],
      hostGoogleEmail: (data.hostGoogleEmail as string) || undefined,
      checkInPin: String(data.checkInPin || '0000'),
      pinActive: data.pinActive !== undefined ? Boolean(data.pinActive) : true,
      status: ((data.status as string) || 'scheduled') as Meeting['status'],
      attendees: Array.isArray(data.attendees) ? (data.attendees as Meeting['attendees']) : [],
      createdBy: String(data.createdBy || 'Leadership'),
      createdByEmail: String(data.createdByEmail || ''),
      createdAt: Number(data.createdAt || Date.now()),
      updatedAt: Number(data.updatedAt || Date.now()),
    }));
    return list.sort((a, b) => b.scheduledStart - a.scheduledStart);
  } catch (err) {
    console.warn('Firestore getFirestoreMeetings error (falling back to local store):', formatFirestoreError(err));
    return null;
  }
}

export async function saveFirestoreMeeting(meeting: Meeting): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    await writeDoc('meetings', meeting.id, {
      title: meeting.title,
      agenda: meeting.agenda || '',
      squadIds: meeting.squadIds || ['core'],
      isAllTeam: Boolean(meeting.isAllTeam),
      scheduledStart: meeting.scheduledStart,
      scheduledEnd: meeting.scheduledEnd ?? null,
      durationMinutes: meeting.durationMinutes ?? 0,
      actualStart: meeting.actualStart ?? null,
      actualEnd: meeting.actualEnd ?? null,
      actualDurationMs: meeting.actualDurationMs ?? null,
      startedBy: meeting.startedBy || null,
      endedBy: meeting.endedBy || null,
      meetUrl: meeting.meetUrl,
      calendarEventId: meeting.calendarEventId || null,
      calendarHtmlLink: meeting.calendarHtmlLink || null,
      meetSource: meeting.meetSource || 'manual_link',
      hostGoogleEmail: meeting.hostGoogleEmail || null,
      checkInPin: meeting.checkInPin,
      pinActive: Boolean(meeting.pinActive),
      status: meeting.status,
      attendees: meeting.attendees || [],
      createdBy: meeting.createdBy,
      createdByEmail: meeting.createdByEmail,
      createdAt: meeting.createdAt,
      updatedAt: meeting.updatedAt || Date.now(),
    });
    return true;
  } catch (err) {
    console.warn('Firestore saveFirestoreMeeting error:', formatFirestoreError(err));
    return false;
  }
}

export async function deleteFirestoreMeeting(id: string): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    await deleteDocById('meetings', id);
    return true;
  } catch (err) {
    console.warn('Firestore deleteFirestoreMeeting error:', formatFirestoreError(err));
    return false;
  }
}

// ======================== GOOGLE INTEGRATIONS FIRESTORE ========================

function googleIntegrationDocId(siepEmail: string): string {
  return siepEmail.trim().toLowerCase().replace(/[^a-zA-Z0-9]/g, '_');
}

export async function getFirestoreGoogleIntegration(
  siepEmail: string
): Promise<GoogleIntegrationRecord | null> {
  if (!isFirestoreBackendReady()) return null;
  const cleanEmail = siepEmail.trim().toLowerCase();
  if (!cleanEmail) return null;
  try {
    const data = await readDocById('google_integrations', googleIntegrationDocId(cleanEmail));
    if (!data || typeof data.refreshToken !== 'string' || !data.refreshToken) return null;
    return {
      siepEmail: String(data.siepEmail || cleanEmail).toLowerCase(),
      googleEmail: String(data.googleEmail || ''),
      accessToken: String(data.accessToken || ''),
      refreshToken: String(data.refreshToken || ''),
      expiresAt: Number(data.expiresAt || 0),
      connectedAt: Number(data.connectedAt || Date.now()),
      updatedAt: Number(data.updatedAt || Date.now()),
    };
  } catch (err) {
    console.warn('Firestore getFirestoreGoogleIntegration error:', formatFirestoreError(err));
    return null;
  }
}

export async function saveFirestoreGoogleIntegration(
  record: GoogleIntegrationRecord
): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    const cleanEmail = record.siepEmail.trim().toLowerCase();
    await writeDoc('google_integrations', googleIntegrationDocId(cleanEmail), {
      siepEmail: cleanEmail,
      googleEmail: record.googleEmail,
      accessToken: record.accessToken,
      refreshToken: record.refreshToken,
      expiresAt: record.expiresAt,
      connectedAt: record.connectedAt,
      updatedAt: Date.now(),
    });
    return true;
  } catch (err) {
    console.warn('Firestore saveFirestoreGoogleIntegration error:', formatFirestoreError(err));
    return false;
  }
}

export async function deleteFirestoreGoogleIntegration(siepEmail: string): Promise<boolean> {
  if (!isFirestoreBackendReady()) return false;
  try {
    await deleteDocById('google_integrations', googleIntegrationDocId(siepEmail));
    return true;
  } catch (err) {
    console.warn('Firestore deleteFirestoreGoogleIntegration error:', formatFirestoreError(err));
    return false;
  }
}
