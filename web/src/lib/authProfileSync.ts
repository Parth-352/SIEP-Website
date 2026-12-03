import { TeamId, UserProfile } from './types';
import { TEAMS, getTeamById } from './teams';
import { TeamMemberEntry, getMemberByEmail, getMemberDomains, getMemberTier } from './members';
import { encodeSession, SESSION_COOKIE_NAME } from './session';

export const AUTH_STORAGE_KEY = 'siep_auth_user_v2';

export function syncSessionCookie(profile: UserProfile | null) {
  if (typeof document === 'undefined') return;
  if (profile) {
    document.cookie = `${SESSION_COOKIE_NAME}=${encodeSession(profile)}; path=/; max-age=2592000; SameSite=Lax;`;
  } else {
    document.cookie = `${SESSION_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax;`;
  }
}

export function getSavedUser(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = localStorage.getItem(AUTH_STORAGE_KEY) || localStorage.getItem('siep_auth_user_v1');
    if (!saved) return null;
    const profile = JSON.parse(saved) as UserProfile;

    const member = getMemberByEmail(profile.email);
    if (member) {
      const roleLower = (member.role || '').toLowerCase();
      profile.displayName = profile.displayName || member.name;
      profile.photoUrl = profile.photoUrl || member.photoUrl || undefined;
      profile.isCore = Boolean(profile.isCore !== undefined ? profile.isCore : member.isCore);
      profile.isLead = Boolean(
        profile.isLead !== undefined
          ? profile.isLead
          : member.isLead || profile.isCore || roleLower.includes('captain') || roleLower.includes('lead') || roleLower.includes('core')
      );
      profile.tier = (profile.isCore ? 1 : profile.isLead ? 2 : profile.tier || getMemberTier(member.email)) as 1 | 2 | 3;
      profile.role = profile.isCore ? 'admin' : 'team';
      profile.teamId = profile.teamId || member.teamId;
      profile.secondaryTeams = profile.secondaryTeams?.length ? profile.secondaryTeams : (member.secondaryTeams || []);
      profile.teamName = TEAMS[profile.teamId]?.name || TEAMS[member.teamId]?.name || 'SIEP Squad';
      profile.memberId = profile.memberId || member.id;
    } else if (profile.teamId) {
      const canonicalTeam = getTeamById(profile.teamId);
      if (canonicalTeam) {
        profile.role = canonicalTeam.role;
        profile.teamName = canonicalTeam.name;
      }
    }

    syncSessionCookie(profile);
    return profile;
  } catch (e) {
    console.error('Error reading auth from storage', e);
    return null;
  }
}

export async function fetchSyncedMemberUpdates(prev: UserProfile): Promise<UserProfile | null> {
  const email = prev.email?.trim().toLowerCase();
  if (!email) return null;

  const [profileRes, membersRes] = await Promise.all([
    fetch('/api/profile', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch('/api/members', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]);

  let next = { ...prev };
  let changed = false;

  const customProfile = profileRes?.success && profileRes.profiles ? profileRes.profiles[email] : null;
  if (customProfile) {
    if (customProfile.displayName && customProfile.displayName !== next.displayName) {
      next.displayName = customProfile.displayName;
      changed = true;
    }
    if (customProfile.photoUrl !== undefined && customProfile.photoUrl !== next.photoUrl) {
      next.photoUrl = customProfile.photoUrl;
      changed = true;
    }
  }

  const membersList: TeamMemberEntry[] =
    membersRes?.success && Array.isArray(membersRes.members) ? membersRes.members : [];
  const matched = membersList.find((m) => m.email?.trim().toLowerCase() === email);
  if (matched) {
    const roleLower = (matched.role || '').toLowerCase();
    const isCore = Boolean(matched.isCore || matched.teamId === 'core' || matched.tier === 1);
    const isLead = Boolean(
      matched.isLead ||
      isCore ||
      (matched.tier && matched.tier <= 2) ||
      roleLower.includes('captain') ||
      roleLower.includes('lead') ||
      roleLower.includes('core')
    );
    const tier = (isCore ? 1 : isLead ? 2 : 3) as 1 | 2 | 3;
    const domains = getMemberDomains(matched);
    const primaryTeam = (domains[0] || matched.teamId || next.teamId) as TeamId;
    const secondary = domains.slice(1);

    if (
      next.isCore !== isCore ||
      next.isLead !== isLead ||
      next.tier !== tier ||
      next.teamId !== primaryTeam ||
      JSON.stringify(next.secondaryTeams || []) !== JSON.stringify(secondary)
    ) {
      next = {
        ...next,
        isCore,
        isLead,
        tier,
        role: isCore ? 'admin' : 'team',
        teamId: primaryTeam,
        secondaryTeams: secondary,
        teamName: TEAMS[primaryTeam]?.name || next.teamName,
        memberId: matched.id || next.memberId,
      };
      changed = true;
    }
  }

  return changed ? next : null;
}
