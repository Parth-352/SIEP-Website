"use client";

import React from 'react';
import { TEAMS } from '@/lib/teams';
import { TeamId } from '@/lib/types';
import { TeamMemberEntry, getMemberDomains } from '@/lib/members';
import { getMemberInitials, getAvatarColorClass } from '@/utils/avatarUtils';

interface MobileSubsystemsMemberListProps {
  paginatedMembers: TeamMemberEntry[];
  getRoleBadgeMeta: (m: TeamMemberEntry) => { label: string; cls: string };
  handleViewTeamTasksInKanban: (teamId: TeamId) => void;
}

export default function MobileSubsystemsMemberList({
  paginatedMembers,
  getRoleBadgeMeta,
  handleViewTeamTasksInKanban,
}: MobileSubsystemsMemberListProps) {
  return (
    <div className="md:hidden divide-y divide-slate-100">
      {paginatedMembers.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400">
          No team members found matching this filter.
        </div>
      ) : (
        paginatedMembers.map((member) => {
          const memberDomains = getMemberDomains(member);
          const badge = getRoleBadgeMeta(member);
          return (
            <div key={member.id} className="p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {member.photoUrl ? (
                    <img src={member.photoUrl} alt={member.name} className="w-9 h-9 rounded-full object-cover shrink-0" />
                  ) : (
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white uppercase shrink-0 ${getAvatarColorClass(member.name)}`}>
                      {getMemberInitials(member.name)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{member.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">{member.email}</p>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] border shrink-0 ${badge.cls}`}>
                  {badge.label}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap gap-1">
                  {memberDomains.map((dom) => (
                    <span key={dom} className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80">
                      {TEAMS[dom]?.shortName || dom}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => handleViewTeamTasksInKanban(memberDomains[0] || 'core')}
                  className="text-[11px] font-bold text-orange-600 shrink-0 cursor-pointer"
                >
                  Tasks &rarr;
                </button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
