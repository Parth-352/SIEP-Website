import React from 'react';
import { TeamMemberEntry, getMemberDomains, getMemberLeadDomains } from '@/lib/members';
import { TEAMS } from '@/lib/teams';

interface MobileRolesListProps {
  pageMembers: TeamMemberEntry[];
  visiblePasswords: Record<string, boolean>;
  togglePasswordVisibility: (id: string) => void;
  onEditMember: (member: TeamMemberEntry) => void;
  onRevokeMember: (member: TeamMemberEntry) => void;
  onDeleteMember: (member: TeamMemberEntry) => void;
}

export default function MobileRolesList({
  pageMembers,
  visiblePasswords,
  togglePasswordVisibility,
  onEditMember,
  onRevokeMember,
  onDeleteMember,
}: MobileRolesListProps) {
  if (pageMembers.length === 0) {
    return (
      <div className="md:hidden py-10 px-4 text-center text-slate-500">
        <p className="text-sm font-bold text-slate-800">No members match your criteria</p>
        <p className="text-xs text-slate-500 mt-1">Try resetting your filters or search keywords.</p>
      </div>
    );
  }

  return (
    <div className="md:hidden divide-y divide-slate-100">
      {pageMembers.map((member) => {
        const memberDomains = getMemberDomains(member);
        const memberLeadDomains = getMemberLeadDomains(member);
        const isPassVisible = Boolean(visiblePasswords[member.id]);

        return (
          <div key={member.id} className="p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-sm text-slate-900 truncate">{member.name}</p>
                <p className="text-[11px] text-slate-500 truncate">{member.email}</p>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                {member.role || 'Team Member'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {memberDomains.map((dom) => {
                const tInfo = TEAMS[dom];
                const isLeadDom = memberLeadDomains.includes(dom);
                return (
                  <span
                    key={dom}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      isLeadDom ? 'bg-amber-300 text-amber-950 ring-1 ring-amber-500' : 'text-white'
                    }`}
                    style={!isLeadDom ? { backgroundColor: tInfo?.color || '#2B303A' } : undefined}
                  >
                    {tInfo?.code || dom.toUpperCase()}
                  </span>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => togglePasswordVisibility(member.id)}
                className="font-mono text-xs text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg cursor-pointer"
              >
                PIN: {isPassVisible ? member.password || '935200' : '••••••'}
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onEditMember(member)}
                  className="px-2.5 py-1 rounded-lg bg-[#0e131f] text-white text-[11px] font-semibold cursor-pointer"
                >
                  Edit
                </button>
                {(member.isLead || member.isCore) && (
                  <button
                    type="button"
                    onClick={() => onRevokeMember(member)}
                    className="px-2 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-semibold cursor-pointer"
                  >
                    Revoke
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDeleteMember(member)}
                  className="px-2 py-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-[11px] font-semibold cursor-pointer"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
