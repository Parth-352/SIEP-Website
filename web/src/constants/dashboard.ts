import { TaskStatus, TaskPriority, TeamId } from '@/lib/types';
import { TEAMS } from '@/lib/teams';

export const STATUS_COLUMNS: {
  id: TaskStatus;
  label: string;
  color: string;
  dotColor: string;
  badgeClass: string;
  activeChipClass: string;
}[] = [
  {
    id: 'todo',
    label: 'To Do',
    color: 'bg-slate-100 text-slate-700',
    dotColor: 'bg-slate-400',
    badgeClass: 'bg-slate-50 text-slate-700 border-slate-200',
    activeChipClass: 'bg-[#0e131f] text-white',
  },
  {
    id: 'in_progress',
    label: 'In Progress',
    color: 'bg-amber-50 text-amber-700 font-bold',
    dotColor: 'bg-orange-500',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    activeChipClass: 'bg-orange-500 text-white',
  },
  {
    id: 'review',
    label: 'Under Review',
    color: 'bg-purple-100 text-purple-700 font-bold',
    dotColor: 'bg-purple-500',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    activeChipClass: 'bg-purple-600 text-white',
  },
  {
    id: 'done',
    label: 'Completed',
    color: 'bg-emerald-100 text-emerald-800 font-bold',
    dotColor: 'bg-emerald-500',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    activeChipClass: 'bg-emerald-600 text-white',
  },
];

export const PRIORITY_BADGES: Record<
  TaskPriority,
  { label: string; bg: string; pillClass: string; level: TaskPriority }
> = {
  urgent: {
    label: 'Urgent',
    bg: 'bg-red-600 text-white font-bold',
    pillClass: 'bg-red-50 text-red-700 border border-red-200',
    level: 'urgent',
  },
  high: {
    label: 'High',
    bg: 'bg-orange-500 text-white font-bold',
    pillClass: 'bg-orange-50 text-orange-700 border border-orange-200',
    level: 'high',
  },
  medium: {
    label: 'Medium',
    bg: 'bg-amber-100 text-amber-800',
    pillClass: 'bg-amber-50 text-amber-700 border border-amber-200',
    level: 'medium',
  },
  low: {
    label: 'Low',
    bg: 'bg-emerald-50 text-emerald-700',
    pillClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    level: 'low',
  },
};

export function getPriorityIndicator(priority: string) {
  const cfg = PRIORITY_BADGES[priority as TaskPriority] || PRIORITY_BADGES.medium;
  return {
    label: cfg.label,
    color: cfg.pillClass,
    bg: cfg.bg,
    level: cfg.level,
  };
}

const DOMAIN_BADGE_MAP: Record<TeamId, { code: string; bg: string }> = {
  software: { code: TEAMS.software.code, bg: 'bg-purple-500/10 text-purple-700 border-purple-500/20' },
  entc: { code: TEAMS.entc.code, bg: 'bg-sky-500/10 text-sky-700 border-sky-500/20' },
  mechanical: { code: TEAMS.mechanical.code, bg: 'bg-orange-500/10 text-orange-700 border-orange-500/20' },
  design: { code: TEAMS.design.code, bg: 'bg-pink-500/10 text-pink-700 border-pink-500/20' },
  research: { code: TEAMS.research.code, bg: 'bg-cyan-500/10 text-cyan-700 border-cyan-500/20' },
  sponsorship: { code: TEAMS.sponsorship.code, bg: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20' },
  socialmedia: { code: TEAMS.socialmedia.code, bg: 'bg-rose-500/10 text-rose-700 border-rose-500/20' },
  documentation: { code: TEAMS.documentation.code, bg: 'bg-amber-500/10 text-amber-700 border-amber-500/20' },
  core: { code: TEAMS.core.code, bg: 'bg-amber-500/15 text-amber-800 border-amber-500/30' },
};

const LEGACY_TEAM_ALIAS: Record<string, TeamId> = {
  chassis: 'mechanical',
  brakes: 'mechanical',
  suspension: 'mechanical',
  powertrain: 'entc',
  battery: 'entc',
  electronics: 'entc',
  telemetry: 'software',
  safety: 'core',
  marketing: 'socialmedia',
};

export function getDomainBadge(teamId: string): { code: string; bg: string } {
  const canonical = (LEGACY_TEAM_ALIAS[teamId] || teamId) as TeamId;
  return DOMAIN_BADGE_MAP[canonical] || DOMAIN_BADGE_MAP.documentation;
}

export const TASKS_STORAGE_KEY = 'siep_tasks_cache_v3';

export const AVATAR_COLORS = [
  'bg-amber-100 text-amber-900 border-amber-300',
  'bg-sky-100 text-sky-900 border-sky-300',
  'bg-emerald-100 text-emerald-900 border-emerald-300',
  'bg-purple-100 text-purple-900 border-purple-300',
  'bg-rose-100 text-rose-900 border-rose-300',
  'bg-indigo-100 text-indigo-900 border-indigo-300',
  'bg-teal-100 text-teal-900 border-teal-300',
];
