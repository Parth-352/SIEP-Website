import { Task, TeamConfig, TeamId } from '@/lib/types';
import { TEAMS_LIST } from '@/lib/teams';
import { TeamMemberEntry, getMemberDomains } from '@/lib/members';
import { getLocalMidnightMs, isTaskOverdue } from '@/utils/dateUtils';

export interface TaskStatusSummary {
  total: number;
  todo: number;
  in_progress: number;
  review: number;
  done: number;
  overdue: number;
  completionPct: number;
}

export interface SquadProgressItem {
  team: TeamConfig;
  memberCount: number;
  completed: number;
  total: number;
  pct: number;
  isMySquad: boolean;
}

/** Single-pass status, completion, and overdue reducer across any task list. */
export function summarizeTasks(tasks: Task[]): TaskStatusSummary {
  const todayMs = getLocalMidnightMs();
  let todo = 0;
  let in_progress = 0;
  let review = 0;
  let done = 0;
  let overdue = 0;

  for (const t of tasks) {
    if (t.status === 'todo') todo += 1;
    else if (t.status === 'in_progress') in_progress += 1;
    else if (t.status === 'review') review += 1;
    else if (t.status === 'done') done += 1;
    if (isTaskOverdue(t, todayMs)) overdue += 1;
  }

  const total = tasks.length;
  const completionPct = total > 0 ? Math.round((done / total) * 100) : 0;
  return { total, todo, in_progress, review, done, overdue, completionPct };
}

/** Shared latest-assigned comparator used across overview & task queues. */
export function sortTasksLatestAssigned(tasks: Task[]): Task[] {
  return [...tasks].sort(
    (a, b) =>
      Math.max(b.assignedAt || 0, b.createdAt || 0) -
      Math.max(a.assignedAt || 0, a.createdAt || 0)
  );
}

/** Unified engineering squad progress calculation (optionally prioritized by user squads). */
export function computeSquadProgress(
  tasks: Task[],
  prioritizeDomains: TeamId[] = [],
  members?: TeamMemberEntry[]
): SquadProgressItem[] {
  const rows = TEAMS_LIST.filter((t) => t.id !== 'core').map((team) => {
    const teamTasks = tasks.filter((t) => t.teamId === team.id);
    const completed = teamTasks.filter((t) => t.status === 'done').length;
    const total = teamTasks.length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const memberCount = members
      ? members.filter((m) => getMemberDomains(m).includes(team.id)).length
      : 0;
    return {
      team,
      memberCount,
      completed,
      total,
      pct,
      isMySquad: prioritizeDomains.includes(team.id),
    };
  });

  if (prioritizeDomains.length === 0) return rows;

  return rows.sort((a, b) => {
    if (a.isMySquad && !b.isMySquad) return -1;
    if (!a.isMySquad && b.isMySquad) return 1;
    return 0;
  });
}

/** Compact relative timestamp formatter shared across activity feeds & focus cards. */
export function formatRelativeActivityTime(
  timestamp?: string | number,
  justNowLabel = 'recently'
): string {
  if (!timestamp) return justNowLabel;
  const ms = new Date(timestamp).getTime();
  if (Number.isNaN(ms)) return justNowLabel;
  const mins = Math.floor((Date.now() - ms) / 60000);
  if (mins < 1) return justNowLabel;
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ms).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' });
}
