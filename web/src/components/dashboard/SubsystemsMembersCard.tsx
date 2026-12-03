"use client";

import React from 'react';
import { TEAMS_LIST, TEAMS } from '@/lib/teams';
import { Task, TeamId } from '@/lib/types';
import { TeamMemberEntry, getMemberDomains } from '@/lib/members';
import { getMemberInitials, getAvatarColorClass } from '@/utils/avatarUtils';
import MobileSubsystemsMemberList from './MobileSubsystemsMemberList';

interface SubsystemsMembersCardProps {
  activeTabFilter: 'all' | 'squads' | 'core' | 'roles';
  setActiveTabFilter: (tab: 'all' | 'squads' | 'core' | 'roles') => void;
  memberSearch: string;
  setMemberSearch: (q: string) => void;
  teamMembers: TeamMemberEntry[];
  filteredMembers: TeamMemberEntry[];
  paginatedMembers: TeamMemberEntry[];
  selectedMemberIds: Set<string>;
  setSelectedMemberIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  memberPage: number;
  setMemberPage: React.Dispatch<React.SetStateAction<number>>;
  totalMemberPages: number;
  tasks: Task[];
  handleViewTeamTasksInKanban: (teamId: TeamId) => void;
}

function getRoleBadgeMeta(member: TeamMemberEntry) {
  const roleLower = (member.role || '').toLowerCase();
  if (roleLower.includes('captain') && !roleLower.includes('vice')) return { label: member.role || 'Captain', cls: 'bg-amber-50 text-amber-800 border-amber-300 font-bold' };
  if (roleLower.includes('vice captain')) return { label: member.role || 'Vice Captain', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200 font-bold' };
  if (roleLower.includes('manager')) return { label: member.role || 'Manager', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 font-bold' };
  if (member.isLead || roleLower.includes('lead')) return { label: member.role || 'Squad Lead', cls: 'bg-sky-50 text-sky-700 border-sky-200 font-semibold' };
  return { label: member.role || 'Team Member', cls: 'bg-slate-50 text-slate-700 border-slate-200' };
}

export default function SubsystemsMembersCard({
  activeTabFilter,
  setActiveTabFilter,
  memberSearch,
  setMemberSearch,
  teamMembers,
  filteredMembers,
  paginatedMembers,
  selectedMemberIds,
  setSelectedMemberIds,
  memberPage,
  setMemberPage,
  totalMemberPages,
  tasks,
  handleViewTeamTasksInKanban,
}: SubsystemsMembersCardProps) {
  const filterTabs = [
    { id: 'all', label: 'All Members', count: teamMembers.length },
    { id: 'squads', label: 'Squads', count: TEAMS_LIST.filter((t) => t.id !== 'core').length },
    { id: 'core', label: 'Core', count: teamMembers.filter((m) => m.isCore).length },
    { id: 'roles', label: 'Leads & Core', count: teamMembers.filter((m) => m.isLead || m.isCore).length },
  ] as const;

  return (
    <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-white">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 hide-scrollbar">
          {filterTabs.map((tab) => {
            const isActive = activeTabFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTabFilter(tab.id);
                  setMemberPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shadow-xs ${
                  isActive
                    ? 'bg-[#0e131f] text-white shadow-sm'
                    : 'bg-white text-slate-700 border border-slate-200/80 hover:bg-slate-50'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <input
            type="text"
            value={memberSearch}
            onChange={(e) => {
              setMemberSearch(e.target.value);
              setMemberPage(1);
            }}
            placeholder="Search members..."
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-white border border-slate-200 text-xs font-sans text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-orange-500 focus:outline-none shadow-xs"
          />
          <svg className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          {memberSearch && (
            <button
              type="button"
              onClick={() => setMemberSearch('')}
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              aria-label="Clear member search"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {activeTabFilter === 'squads' ? (
        <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {TEAMS_LIST.map((team) => {
            const teamTasks = tasks.filter((t) => t.teamId === team.id);
            const completedCount = teamTasks.filter((t) => t.status === 'done').length;
            const members = teamMembers.filter((m) => getMemberDomains(m).includes(team.id));
            const pct = teamTasks.length > 0 ? Math.round((completedCount / teamTasks.length) * 100) : 0;

            return (
              <div
                key={team.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-orange-400 transition-all space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${team.badgeBg}`}>{team.code}</span>
                    <h4 className="text-xs font-bold text-slate-900">{team.name}</h4>
                  </div>
                  <span className="text-xs font-bold text-slate-900">{pct}%</span>
                </div>
                <p className="text-[11px] text-slate-500 line-clamp-2">{team.description}</p>
                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-orange-500 rounded-full" style={{ width: `${pct}%` }} />
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-[11px] text-slate-600">
                  <span>{members.length} members</span>
                  <button
                    type="button"
                    onClick={() => handleViewTeamTasksInKanban(team.id)}
                    className="text-orange-600 font-semibold hover:underline cursor-pointer"
                  >
                    Tasks ({teamTasks.length}) &rarr;
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <MobileSubsystemsMemberList
            paginatedMembers={paginatedMembers}
            getRoleBadgeMeta={getRoleBadgeMeta}
            handleViewTeamTasksInKanban={handleViewTeamTasksInKanban}
          />

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider font-sans">
                  <th className="py-3.5 pl-6 pr-3 w-10">
                    <input
                      type="checkbox"
                      checked={paginatedMembers.length > 0 && paginatedMembers.every((m) => selectedMemberIds.has(m.id))}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedMemberIds(new Set([...Array.from(selectedMemberIds), ...paginatedMembers.map((m) => m.id)]));
                        } else {
                          const next = new Set(selectedMemberIds);
                          paginatedMembers.forEach((m) => next.delete(m.id));
                          setSelectedMemberIds(next);
                        }
                      }}
                      className="rounded text-orange-500 focus:ring-orange-500"
                    />
                  </th>
                  <th className="py-3.5 px-3">Member</th>
                  <th className="py-3.5 px-3">Role</th>
                  <th className="py-3.5 px-3">Assigned Squads</th>
                  <th className="py-3.5 px-3">Status</th>
                  <th className="py-3.5 pr-6 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans text-xs">
                {paginatedMembers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      No team members found matching this filter.
                    </td>
                  </tr>
                ) : (
                  paginatedMembers.map((member) => {
                    const isChecked = selectedMemberIds.has(member.id);
                    const memberDomains = getMemberDomains(member);
                    const badge = getRoleBadgeMeta(member);
                    return (
                      <tr key={member.id} className="hover:bg-slate-50/80 transition-colors group">
                        <td className="py-3.5 pl-6 pr-3" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const next = new Set(selectedMemberIds);
                              if (e.target.checked) next.add(member.id);
                              else next.delete(member.id);
                              setSelectedMemberIds(next);
                            }}
                            className="rounded text-orange-500 focus:ring-orange-500"
                          />
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-3">
                            {member.photoUrl ? (
                              <img src={member.photoUrl} alt={member.name} className="w-8 h-8 rounded-full object-cover shadow-xs shrink-0" />
                            ) : (
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white uppercase shadow-xs shrink-0 ${getAvatarColorClass(member.name)}`}>
                                {getMemberInitials(member.name)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate">{member.name}</p>
                              <p className="text-[11px] text-slate-400 truncate">{member.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] border ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {memberDomains.map((dom) => (
                              <span key={dom} className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80">
                                {TEAMS[dom]?.name || dom}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>Active</span>
                          </span>
                        </td>
                        <td className="py-3.5 pr-6 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleViewTeamTasksInKanban(memberDomains[0] || 'core')}
                            className="text-xs font-semibold text-orange-600 hover:underline cursor-pointer"
                          >
                            Tasks &rarr;
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {activeTabFilter !== 'squads' && (
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 font-sans">
          <span>Showing {filteredMembers.length > 0 ? (memberPage - 1) * 7 + 1 : 0}–{Math.min(memberPage * 7, filteredMembers.length)} of {filteredMembers.length} members</span>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setMemberPage((p) => Math.max(1, p - 1))} className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer">&lt;</button>
            {Array.from({ length: totalMemberPages }, (_, i) => i + 1).slice(0, 7).map((pg) => (
              <button key={pg} type="button" onClick={() => setMemberPage(pg)} className={`w-8 h-8 rounded-lg text-xs font-semibold flex items-center justify-center transition-all cursor-pointer ${memberPage === pg ? 'bg-[#0e131f] text-white shadow-xs' : 'border border-slate-200 text-slate-700 hover:bg-slate-50'}`}>{pg}</button>
            ))}
            <button type="button" onClick={() => setMemberPage((p) => Math.min(totalMemberPages, p + 1))} className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer">&gt;</button>
          </div>
        </div>
      )}
    </div>
  );
}
