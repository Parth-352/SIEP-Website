"use client";

import { useState, useMemo } from 'react';
import { Task, TeamId, TaskStatus, UserProfile } from '@/lib/types';
import { SpecialDeadlineFilter, DashboardTab } from '@/types/dashboard';
import { getMemberByEmail } from '@/lib/members';
import { isTaskAssignedToUser } from '@/lib/taskMatching';

interface UseDashboardFiltersOptions {
  user: UserProfile | null;
  tasks: Task[];
  activeTab: DashboardTab;
  isCoreAdmin: boolean;
  hasLeadAccess?: boolean;
}

export function useDashboardFilters({
  user,
  tasks,
  isCoreAdmin,
}: UseDashboardFiltersOptions) {
  const [domainViewScope, setDomainViewScope] = useState<'assigned' | 'all'>('assigned');

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubsystemFilter, setSelectedSubsystemFilter] = useState<string>('all');
  const [selectedPriorityFilter, setSelectedPriorityFilter] = useState<string>('all');
  const [assignedToMeOnly, setAssignedToMeOnly] = useState(false);
  const [specialDeadlineFilter, setSpecialDeadlineFilter] = useState<SpecialDeadlineFilter>('all');
  const [myTasksTabStatusFilter, setMyTasksTabStatusFilter] = useState<'all' | TaskStatus>('all');

  // Member's assigned domain IDs (primary + secondary, verified against roster)
  const memberDomainIds: TeamId[] = useMemo(() => {
    if (!user) return [];
    const list: TeamId[] = [user.teamId];
    if (Array.isArray(user.secondaryTeams)) {
      user.secondaryTeams.forEach((t: TeamId) => {
        if (t && !list.includes(t)) list.push(t);
      });
    }
    const member = getMemberByEmail(user.email);
    if (member) {
      if (!list.includes(member.teamId)) list.push(member.teamId);
      if (Array.isArray(member.secondaryTeams)) {
        member.secondaryTeams.forEach((t: TeamId) => {
          if (t && !list.includes(t)) list.push(t);
        });
      }
    }
    return list;
  }, [user]);

  const sortLatestAssignedFirst = (a: Task, b: Task) =>
    Math.max(b.assignedAt || 0, b.createdAt || 0) - Math.max(a.assignedAt || 0, a.createdAt || 0);

  // My Tasks (Website 'My Tasks' button & Mobile 'Assigned' tab): ONLY tasks assigned directly to user across ANY domain
  const myAssignedTasks = useMemo(() => {
    if (!user) return [];
    return tasks.filter((t) => isTaskAssignedToUser(t, user)).sort(sortLatestAssignedFirst);
  }, [tasks, user]);

  const myAssignedCount = myAssignedTasks.length;

  const myTasksBreakdown = useMemo(() => {
    const todo = myAssignedTasks.filter((t) => t.status === 'todo').length;
    const inProgress = myAssignedTasks.filter((t) => t.status === 'in_progress').length;
    const review = myAssignedTasks.filter((t) => t.status === 'review').length;
    const done = myAssignedTasks.filter((t) => t.status === 'done').length;
    const total = myAssignedTasks.length;
    const completionPct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { todo, inProgress, review, done, total, completionPct };
  }, [myAssignedTasks]);

  // Team Tasks Scope: STRICTLY user's own domain(s) only, newest assigned on top
  const domainScopedTasks = useMemo(() => {
    if (!user) return [];
    const nonCoreDomains: TeamId[] = memberDomainIds.filter((d) => d !== 'core');
    const visible =
      nonCoreDomains.length > 0
        ? tasks.filter((t) => nonCoreDomains.includes(t.teamId))
        : isCoreAdmin || user.teamId === 'core'
        ? tasks
        : [];
    return [...visible].sort(sortLatestAssignedFirst);
  }, [tasks, user, memberDomainIds, isCoreAdmin]);

  const { overdueTasksList, dueThisWeekTasksList, underReviewTasksList } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

    const overdue: Task[] = [];
    const dueThisWeek: Task[] = [];
    const review: Task[] = [];

    domainScopedTasks.forEach((t) => {
      if (t.status === 'review') review.push(t);
      if (t.status !== 'done' && t.dueDate) {
        const parts = t.dueDate.split('-');
        if (parts.length === 3) {
          const target = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]), 23, 59, 59);
          if (target.getTime() < today.getTime()) overdue.push(t);
          else if (target.getTime() <= nextWeek.getTime()) dueThisWeek.push(t);
        }
      }
    });

    return { overdueTasksList: overdue, dueThisWeekTasksList: dueThisWeek, underReviewTasksList: review };
  }, [domainScopedTasks]);

  // Filtered Team Tasks (strictly domain-scoped on ALL tabs so badge counts match 1:1)
  const filteredTasks = useMemo(() => {
    return domainScopedTasks.filter((task) => {
      if (assignedToMeOnly && user && !isTaskAssignedToUser(task, user)) return false;
      if (!assignedToMeOnly && selectedSubsystemFilter !== 'all' && task.teamId !== selectedSubsystemFilter) return false;
      if (selectedPriorityFilter !== 'all' && task.priority !== selectedPriorityFilter) return false;

      if (specialDeadlineFilter === 'overdue') {
        if (task.status === 'done' || !task.dueDate) return false;
        const parts = task.dueDate.split('-');
        if (parts.length !== 3) return false;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const target = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]), 23, 59, 59);
        if (target.getTime() >= today.getTime()) return false;
      } else if (specialDeadlineFilter === 'due_week') {
        if (task.status === 'done' || !task.dueDate) return false;
        const parts = task.dueDate.split('-');
        if (parts.length !== 3) return false;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
        const target = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]), 23, 59, 59);
        if (target.getTime() < today.getTime() || target.getTime() > nextWeek.getTime()) return false;
      } else if (
        specialDeadlineFilter === 'review' ||
        specialDeadlineFilter === 'todo' ||
        specialDeadlineFilter === 'in_progress' ||
        specialDeadlineFilter === 'done'
      ) {
        if (task.status !== specialDeadlineFilter) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const titleMatch = task.title.toLowerCase().includes(q);
        const descMatch = (task.description || '').toLowerCase().includes(q);
        const memberMatch = Array.isArray(task.assignedMembers)
          ? task.assignedMembers.some((m) => m.toLowerCase().includes(q))
          : String(task.assignedMembers || '').toLowerCase().includes(q);
        const teamMatch = (task.teamId || '').toLowerCase().includes(q);
        if (!titleMatch && !descMatch && !memberMatch && !teamMatch) return false;
      }
      return true;
    });
  }, [
    domainScopedTasks,
    selectedSubsystemFilter,
    selectedPriorityFilter,
    searchQuery,
    assignedToMeOnly,
    specialDeadlineFilter,
    user,
  ]);

  return {
    domainViewScope,
    setDomainViewScope,
    memberDomainIds,
    searchQuery,
    setSearchQuery,
    selectedSubsystemFilter,
    setSelectedSubsystemFilter,
    selectedPriorityFilter,
    setSelectedPriorityFilter,
    assignedToMeOnly,
    setAssignedToMeOnly,
    specialDeadlineFilter,
    setSpecialDeadlineFilter,
    myTasksTabStatusFilter,
    setMyTasksTabStatusFilter,
    myAssignedTasks,
    myAssignedCount,
    myTasksBreakdown,
    overdueTasksList,
    dueThisWeekTasksList,
    underReviewTasksList,
    filteredTasks,
  };
}
