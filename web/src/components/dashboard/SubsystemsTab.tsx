"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { TEAMS_LIST, TEAMS } from '@/lib/teams';
import { Task, WorkLog, TeamId } from '@/lib/types';
import { ROSTER_MEMBERS, TeamMemberEntry, getMemberDomains } from '@/lib/members';
import OperationsBanner from './OperationsBanner';
import StatCard from './StatCard';
import SubsystemsMembersCard from './SubsystemsMembersCard';

interface SubsystemsTabProps {
  tasks: Task[];
  logs: WorkLog[];
  isCore: boolean;
  isLead: boolean;
  memberDomainIds?: TeamId[];
  handleOpenTaskDetail: (task: Task) => void;
  handleViewTeamTasksInKanban: (teamId: TeamId) => void;
}

export default function SubsystemsTab({
  tasks,
  isCore,
  isLead,
  handleViewTeamTasksInKanban,
}: SubsystemsTabProps) {
  const [activeTabFilter, setActiveTabFilter] = useState<'all' | 'squads' | 'core' | 'roles'>('all');
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState<Set<string>>(new Set());
  const [memberPage, setMemberPage] = useState(1);

  const [teamMembers, setTeamMembers] = useState<TeamMemberEntry[]>(() =>
    ROSTER_MEMBERS.map((m) => ({ ...m, domains: getMemberDomains(m) }))
  );

  useEffect(() => {
    let isMounted = true;
    fetch('/api/members')
      .then((res) => res.json())
      .then((data) => {
        if (isMounted && data.success && Array.isArray(data.members) && data.members.length > 0) {
          setTeamMembers(data.members);
        }
      })
      .catch((err) => console.warn('SubsystemsTab: Failed to fetch dynamic members:', err));
    return () => {
      isMounted = false;
    };
  }, []);

  const filteredMembers = useMemo(() => {
    return teamMembers.filter((m) => {
      if (activeTabFilter === 'core' && !m.isCore) return false;
      if (activeTabFilter === 'roles' && !m.isLead && !m.isCore) return false;
      if (memberSearch.trim()) {
        const query = memberSearch.toLowerCase();
        const matchesName = m.name.toLowerCase().includes(query);
        const matchesEmail = m.email.toLowerCase().includes(query);
        const matchesRole = (m.role || '').toLowerCase().includes(query);
        const matchesSquad = getMemberDomains(m).some(
          (d) => d.toLowerCase().includes(query) || (TEAMS[d]?.name || '').toLowerCase().includes(query)
        );
        return matchesName || matchesEmail || matchesRole || matchesSquad;
      }
      return true;
    });
  }, [teamMembers, activeTabFilter, memberSearch]);

  const MEMBERS_PER_PAGE = 7;
  const totalMemberPages = Math.max(1, Math.ceil(filteredMembers.length / MEMBERS_PER_PAGE));
  const paginatedMembers = useMemo(() => {
    const start = (memberPage - 1) * MEMBERS_PER_PAGE;
    return filteredMembers.slice(start, start + MEMBERS_PER_PAGE);
  }, [filteredMembers, memberPage]);

  const squadProgressList = useMemo(() => {
    return TEAMS_LIST.filter((t) => t.id !== 'core').map((team) => {
      const teamTasks = tasks.filter((t) => t.teamId === team.id);
      const completed = teamTasks.filter((t) => t.status === 'done').length;
      const total = teamTasks.length;
      const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
      const memberCount = teamMembers.filter((m) => getMemberDomains(m).includes(team.id)).length;
      return { ...team, memberCount, pct, completed, total };
    });
  }, [tasks, teamMembers]);

  return (
    <div className="space-y-5 sm:space-y-6">
      <OperationsBanner
        subtitle="PROJECT OPERATIONS"
        title="Teams"
        description="Manage team members, roles and squad progress"
        action={
          isCore || isLead
            ? {
                label: '+ Add Member',
                onClick: () => {
                  alert('To register a new squad member, add them via Role & Team Authority.');
                },
              }
            : undefined
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label="Total Members"
          value={teamMembers.length}
          iconBg="bg-blue-50 text-blue-600 border-blue-100"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
          }
          onClick={() => setActiveTabFilter('all')}
        />
        <StatCard
          label="Squads"
          value={TEAMS_LIST.filter((t) => t.id !== 'core').length}
          iconBg="bg-amber-50 text-amber-600 border-amber-100"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          }
          onClick={() => setActiveTabFilter('squads')}
        />
        <StatCard
          label="Core Committee"
          value={teamMembers.filter((m) => m.isCore).length}
          iconBg="bg-purple-50 text-purple-600 border-purple-100"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          }
          onClick={() => setActiveTabFilter('core')}
        />
        <StatCard
          label="Active Members"
          value={teamMembers.length}
          iconBg="bg-emerald-50 text-emerald-600 border-emerald-100"
          icon={
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <SubsystemsMembersCard
          activeTabFilter={activeTabFilter}
          setActiveTabFilter={setActiveTabFilter}
          memberSearch={memberSearch}
          setMemberSearch={setMemberSearch}
          teamMembers={teamMembers}
          filteredMembers={filteredMembers}
          paginatedMembers={paginatedMembers}
          selectedMemberIds={selectedMemberIds}
          setSelectedMemberIds={setSelectedMemberIds}
          memberPage={memberPage}
          setMemberPage={setMemberPage}
          totalMemberPages={totalMemberPages}
          tasks={tasks}
          handleViewTeamTasksInKanban={handleViewTeamTasksInKanban}
        />

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <svg className="w-4 h-4 text-slate-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <h3 className="text-sm font-bold text-slate-900 font-sans">Squad Overview</h3>
          </div>

          <div className="space-y-3 pt-1">
            {squadProgressList.map((squad) => (
              <div
                key={squad.id}
                onClick={() => handleViewTeamTasksInKanban(squad.id)}
                className="space-y-1.5 hover:bg-slate-50 p-2 rounded-xl transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 group-hover:text-orange-600 transition-colors">
                    {squad.shortName}
                  </span>
                  <span className="font-bold text-slate-900">{squad.pct}%</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{squad.memberCount} members</span>
                  <span>{squad.completed}/{squad.total} tasks</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
                    style={{ width: `${squad.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
