"use client";

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { WorkLog, TeamId, LogWorkStatus, UserProfile } from '@/lib/types';
import { TEAMS, TEAMS_LIST } from '@/lib/teams';
import { getMemberByEmail } from '@/lib/members';
import { getOfflineCachedLogs, cacheOfflineLogs } from '@/lib/offlineDb';
import { getLogWorkStatus } from '@/components/log/logConfig';

interface UseLogDataOptions {
  user: UserProfile | null;
  isCoreAdmin: boolean;
  onOpenForm: () => void;
  setFormInitialTitle: (title: string) => void;
  setFormInitialTeamId: (teamId: TeamId | undefined) => void;
}

export function useLogData({
  user,
  isCoreAdmin,
  onOpenForm,
  setFormInitialTitle,
  setFormInitialTeamId,
}: UseLogDataOptions) {
  const searchParams = useSearchParams();
  const [logs, setLogs] = useState<WorkLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);

  // Unified filters shared identically by both Mobile App and Desktop Website Portal
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | LogWorkStatus>('all');
  const [timeFilter, setTimeFilter] = useState<'all' | '24h' | '7d' | '30d'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [desktopLogPage, setDesktopLogPage] = useState<number>(1);
  const [filterNowMs] = useState<number>(() => Date.now());

  // Resolve member's accessible squads (primary + secondary, or all 8 for Core Admin)
  const memberDomainIds: TeamId[] = useMemo(() => {
    if (!user) return [];
    const list: TeamId[] = [user.teamId];
    if (Array.isArray(user.secondaryTeams)) {
      user.secondaryTeams.forEach((t: TeamId) => {
        if (!list.includes(t)) list.push(t);
      });
    }
    const member = getMemberByEmail(user.email);
    if (member) {
      if (!list.includes(member.teamId)) list.push(member.teamId);
      if (Array.isArray(member.secondaryTeams)) {
        member.secondaryTeams.forEach((t: TeamId) => {
          if (!list.includes(t)) list.push(t);
        });
      }
    }
    return list;
  }, [user]);

  const availableTeams = useMemo(() => {
    if (isCoreAdmin) return TEAMS_LIST;
    return TEAMS_LIST.filter((t) => memberDomainIds.includes(t.id));
  }, [isCoreAdmin, memberDomainIds]);

  // Fetch logs with clean async pattern + offline fallback
  const loadLogs = useCallback(async () => {
    if (!user) return;
    setLoadingLogs(true);

    getOfflineCachedLogs().then((cached) => {
      if (cached && cached.length > 0) {
        setLogs(cached);
      }
    });

    const url =
      selectedTeamFilter !== 'all' ? `/api/logs?teamId=${selectedTeamFilter}` : '/api/logs';

    try {
      const res = await fetch(url);
      const data = await res.json();
      if (data.success && Array.isArray(data.logs)) {
        setLogs(data.logs);
        cacheOfflineLogs(data.logs);
      }
    } catch (err) {
      console.warn('Network offline or failed, using cached logs:', err);
    } finally {
      setLoadingLogs(false);
    }
  }, [user, selectedTeamFilter]);

  useEffect(() => {
    const handleLogSynced = (e: Event) => {
      const newLog = (e as CustomEvent<WorkLog>).detail;
      if (newLog) {
        setLogs((prev) => [
          newLog,
          ...prev.filter((l) => l.id !== newLog.id && !l.id.startsWith('temp-log-')),
        ]);
      }
    };
    window.addEventListener('siep_log_synced', handleLogSynced);
    return () => window.removeEventListener('siep_log_synced', handleLogSynced);
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  // Handle URL query parameter for team filter and task pre-filling
  useEffect(() => {
    const urlTeam = searchParams.get('team') || searchParams.get('teamId');
    if (urlTeam && (urlTeam === 'all' || TEAMS[urlTeam as TeamId])) {
      setSelectedTeamFilter(urlTeam);
      if (urlTeam !== 'all') {
        setFormInitialTeamId(urlTeam as TeamId);
      }
    }
    const taskParam = searchParams.get('task') || searchParams.get('taskTitle');
    if (taskParam) {
      setFormInitialTitle(decodeURIComponent(taskParam));
      onOpenForm();
    }
    const newParam = searchParams.get('new') === 'true' || searchParams.get('action') === 'new';
    if (newParam) {
      onOpenForm();
    }
  }, [searchParams, onOpenForm, setFormInitialTeamId, setFormInitialTitle]);

  // Pool filtered by team + time (used for live 5-stage KPI counts on both Mobile & Desktop)
  const teamAndTimePool = useMemo(() => {
    return logs.filter((log) => {
      if (selectedTeamFilter !== 'all' && log.teamId !== selectedTeamFilter) {
        return false;
      }
      if (timeFilter !== 'all') {
        const logTime = log.createdAt ? new Date(log.createdAt).getTime() : 0;
        const maxAge =
          timeFilter === '24h'
            ? 24 * 60 * 60 * 1000
            : timeFilter === '7d'
            ? 7 * 24 * 60 * 60 * 1000
            : 30 * 24 * 60 * 60 * 1000;
        if (filterNowMs - logTime > maxAge) return false;
      }
      return true;
    });
  }, [logs, selectedTeamFilter, timeFilter, filterNowMs]);

  // Dynamic 5-stage counts calculated identically for Mobile & Desktop
  const statusCounts = useMemo(() => {
    const counts: Record<LogWorkStatus, number> = {
      in_progress: 0,
      testing: 0,
      completed: 0,
      on_hold: 0,
      review: 0,
    };
    teamAndTimePool.forEach((l) => {
      const st = getLogWorkStatus(l);
      counts[st] = (counts[st] || 0) + 1;
    });
    return counts;
  }, [teamAndTimePool]);

  // Unified filtered logs feed used identically by both Mobile & Desktop
  const filteredLogs = useMemo(() => {
    return teamAndTimePool.filter((log) => {
      if (statusFilter !== 'all') {
        const st = getLogWorkStatus(log);
        if (st !== statusFilter) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const match =
          (log.stepTitle || '').toLowerCase().includes(q) ||
          (log.description || '').toLowerCase().includes(q) ||
          (log.teamName || log.teamId || '').toLowerCase().includes(q) ||
          (log.authorName || '').toLowerCase().includes(q) ||
          (log.membersPresent || []).some((m) => m.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [teamAndTimePool, statusFilter, searchQuery]);

  return {
    logs,
    setLogs,
    loadingLogs,
    availableTeams,
    selectedTeamFilter,
    setSelectedTeamFilter,
    statusFilter,
    setStatusFilter,
    timeFilter,
    setTimeFilter,
    searchQuery,
    setSearchQuery,
    desktopLogPage,
    setDesktopLogPage,
    statusCounts,
    totalPoolCount: teamAndTimePool.length,
    filteredLogs,
  };
}
