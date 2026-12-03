"use client";

import React, { useState, useRef, useEffect } from 'react';
import { TeamId } from '@/lib/types';
import { ROSTER_MEMBERS, TeamMemberEntry, getMemberDomains } from '@/lib/members';

interface MemberSelectProps {
  teamId?: TeamId;
  selectedMembers: string[];
  onChange: (members: string[]) => void;
}

export default function MemberSelect({
  teamId,
  selectedMembers,
  onChange,
}: MemberSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [showAllTeams, setShowAllTeams] = useState(false);
  const [customName, setCustomName] = useState('');
  const [rosterMembers, setRosterMembers] = useState<TeamMemberEntry[]>(ROSTER_MEMBERS);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Load latest roster (static + dynamically added members from Firestore)
  useEffect(() => {
    let active = true;
    fetch('/api/members', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.success && Array.isArray(data.members) && data.members.length > 0) {
          setRosterMembers(data.members);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const searchQuery = search.trim().toLowerCase();
  const isSearchingWholeTeam = searchQuery.length > 0;

  // When typing a search query, search across the ENTIRE team regardless of teamId
  const availableMembers = rosterMembers.filter((m) => {
    const domains = getMemberDomains(m);
    const matchesTeam =
      isSearchingWholeTeam ||
      showAllTeams ||
      !teamId ||
      teamId === 'core' ||
      domains.includes(teamId);

    const matchesSearch =
      !isSearchingWholeTeam ||
      m.name.toLowerCase().includes(searchQuery) ||
      m.role.toLowerCase().includes(searchQuery) ||
      m.email.toLowerCase().includes(searchQuery) ||
      domains.some((d) => d.toLowerCase().includes(searchQuery));

    return matchesTeam && matchesSearch;
  });

  const toggleMember = (name: string) => {
    if (selectedMembers.includes(name)) {
      onChange(selectedMembers.filter((n) => n !== name));
    } else {
      onChange([...selectedMembers, name]);
    }
  };

  const removeMember = (name: string) => {
    onChange(selectedMembers.filter((n) => n !== name));
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = customName.trim();
    if (clean && !selectedMembers.includes(clean)) {
      onChange([...selectedMembers, clean]);
      setCustomName('');
    }
  };

  return (
    <div className="relative font-sans" ref={dropdownRef}>
      {selectedMembers.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          {selectedMembers.map((name) => (
            <span
              key={name}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-jet-black text-alice-blue text-xs font-mono font-medium shadow-sm"
            >
              <span>{name}</span>
              <button
                type="button"
                onClick={() => removeMember(name)}
                className="text-grey hover:text-white transition-colors focus:outline-none p-1.5 sm:p-0.5 -mr-1 sm:mr-0 cursor-pointer"
                title={`Remove ${name}`}
              >
                &times;
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-[10px] font-mono text-grey hover:text-red-500 underline ml-1 cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-jet-black/15 bg-alice-blue/40 hover:bg-white text-jet-black text-sm font-mono flex items-center justify-between focus:ring-2 focus:ring-orange focus:outline-none transition-all cursor-pointer"
      >
        <span className={selectedMembers.length === 0 ? 'text-grey' : 'font-semibold'}>
          {selectedMembers.length === 0
            ? 'Search or select members from any team...'
            : `${selectedMembers.length} member${selectedMembers.length > 1 ? 's' : ''} selected`}
        </span>
        <svg
          className={`w-4 h-4 text-grey transition-transform duration-200 ${isOpen ? 'rotate-180 text-orange' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 z-50 bg-white border border-jet-black/15 rounded-2xl shadow-2xl p-3 animate-in fade-in zoom-in-95 duration-150 max-h-60 sm:max-h-80 flex flex-col">
          <div className="pb-2 mb-2 border-b border-jet-black/10 space-y-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Type name to search whole team..."
              className="w-full px-3 py-1.5 rounded-lg border border-jet-black/15 text-base sm:text-xs font-mono bg-alice-blue/30 focus:outline-none focus:ring-1 focus:ring-orange"
              autoFocus
            />

            {teamId && teamId !== 'core' && (
              <div className="flex items-center justify-between text-[11px] font-mono text-grey px-1">
                <span>
                  {isSearchingWholeTeam
                    ? 'Searching Entire Team'
                    : showAllTeams
                    ? 'Showing All Team Members'
                    : 'Showing Subsystem Roster'}
                </span>
                {!isSearchingWholeTeam && (
                  <button
                    type="button"
                    onClick={() => setShowAllTeams(!showAllTeams)}
                    className="text-orange hover:underline font-bold cursor-pointer"
                  >
                    {showAllTeams ? 'Filter to subsystem' : 'Show all teams'}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="overflow-y-auto flex-1 space-y-1 pr-1">
            {availableMembers.length === 0 ? (
              <div className="text-center py-4 text-xs font-mono text-grey">
                No matching members found
              </div>
            ) : (
              availableMembers.map((member) => {
                const isSelected = selectedMembers.includes(member.name);
                return (
                  <label
                    key={member.id}
                    className={`flex items-center justify-between p-2.5 sm:p-2 min-h-[44px] sm:min-h-0 rounded-lg cursor-pointer text-xs font-mono transition-colors ${
                      isSelected
                        ? 'bg-orange/10 text-jet-black font-semibold'
                        : 'hover:bg-alice-blue text-jet-black/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleMember(member.name)}
                        className="w-4 h-4 accent-orange rounded cursor-pointer shrink-0"
                      />
                      <div className="truncate">
                        <span className="block truncate text-xs text-jet-black font-bold">
                          {member.name}
                        </span>
                        <span className="block text-[10px] text-grey font-light truncate">
                          {member.role}
                        </span>
                      </div>
                    </div>

                    <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-jet-black/5 text-grey shrink-0 ml-2">
                      {member.teamId}
                    </span>
                  </label>
                );
              })
            )}
          </div>

          <div className="pt-2 mt-2 border-t border-jet-black/10">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Or enter custom name..."
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-jet-black/15 text-base sm:text-xs font-mono bg-alice-blue/30 focus:outline-none focus:ring-1 focus:ring-orange"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustom(e);
                  }
                }}
              />
              <button
                type="button"
                onClick={handleAddCustom}
                className="px-3 py-1.5 rounded-lg bg-jet-black text-alice-blue hover:bg-orange text-xs font-mono font-bold transition-colors cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
