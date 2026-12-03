"use client";

import React, { useState, useMemo } from 'react';
import { TEAMS_LIST } from '@/lib/teams';
import { Task, TaskStatus, TeamId, UserProfile } from '@/lib/types';
import { SpecialDeadlineFilter } from '@/types/dashboard';
import OperationsBanner from './OperationsBanner';
import MobileTeamTasksView from './tasks/MobileTeamTasksView';
import DesktopTaskControls, { DesktopTaskFilterPill } from './tasks/DesktopTaskControls';
import DesktopTaskTable from './tasks/DesktopTaskTable';
import DesktopTaskKanban from './tasks/DesktopTaskKanban';

interface TeamTasksTabProps {
  user: UserProfile;
  isCoreAdmin: boolean;
  memberDomainIds: TeamId[];
  domainViewScope: 'assigned' | 'all';
  setDomainViewScope: (scope: 'assigned' | 'all') => void;
  tasks: Task[];
  filteredTasks: Task[];
  myAssignedTasks?: Task[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedPriorityFilter: string;
  setSelectedPriorityFilter: (filter: string) => void;
  selectedSubsystemFilter: string;
  setSelectedSubsystemFilter: (filter: string) => void;
  assignedToMeOnly: boolean;
  setAssignedToMeOnly: (val: boolean) => void;
  myAssignedCount: number;
  specialDeadlineFilter: SpecialDeadlineFilter;
  setSpecialDeadlineFilter: (filter: SpecialDeadlineFilter) => void;
  handleOpenTaskDetail: (task: Task) => void;
  handleMoveStatus: (e: React.MouseEvent, taskId: string, newStatus: TaskStatus) => void;
  handleQuickAssignToMe: (e: React.MouseEvent, task: Task) => void;
  setCardTaskToDelete: (task: Task | null) => void;
  cardMenuTaskId: string | null;
  setCardMenuTaskId: (id: string | null) => void;
  canApproveCompletion?: boolean;
  handleDragOver: (e: React.DragEvent) => void;
  handleDrop: (e: React.DragEvent, status: TaskStatus) => void;
  handleDragStart: (e: React.DragEvent, taskId: string) => void;
}

export default function TeamTasksTab({
  user,
  isCoreAdmin,
  memberDomainIds,
  domainViewScope,
  setDomainViewScope,
  filteredTasks,
  myAssignedTasks = [],
  myAssignedCount,
  searchQuery,
  setSearchQuery,
  selectedPriorityFilter,
  setSelectedPriorityFilter,
  selectedSubsystemFilter,
  setSelectedSubsystemFilter,
  setAssignedToMeOnly,
  specialDeadlineFilter,
  setSpecialDeadlineFilter,
  handleOpenTaskDetail,
  handleMoveStatus,
  canApproveCompletion = false,
  handleDragOver,
  handleDrop,
  handleDragStart,
}: TeamTasksTabProps) {
  const [mobileStatusTab, setMobileStatusTab] = useState<TaskStatus>('todo');
  const [desktopFilterPill, setDesktopFilterPill] = useState<DesktopTaskFilterPill>('all');
  const [prevSpecialFilter, setPrevSpecialFilter] = useState<SpecialDeadlineFilter>(specialDeadlineFilter);
  const [desktopViewMode, setDesktopViewMode] = useState<'table' | 'kanban'>('table');
  const [desktopTablePage, setDesktopTablePage] = useState<number>(1);
  const [isFilterDropdownOpen, setIsFilterDropdownOpen] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());

  // Sync incoming KPI filter from DashboardOverviewTab without effect cascading
  if (specialDeadlineFilter !== prevSpecialFilter) {
    setPrevSpecialFilter(specialDeadlineFilter);
    if (
      specialDeadlineFilter === 'todo' ||
      specialDeadlineFilter === 'in_progress' ||
      specialDeadlineFilter === 'review' ||
      specialDeadlineFilter === 'done'
    ) {
      setMobileStatusTab(specialDeadlineFilter);
      setDesktopFilterPill(specialDeadlineFilter);
    } else if (specialDeadlineFilter === 'all') {
      setDesktopFilterPill('all');
    }
  }

  const statusCounts = useMemo<Record<TaskStatus, number>>(
    () => ({
      todo: filteredTasks.filter((t) => t.status === 'todo').length,
      in_progress: filteredTasks.filter((t) => t.status === 'in_progress').length,
      review: filteredTasks.filter((t) => t.status === 'review').length,
      done: filteredTasks.filter((t) => t.status === 'done').length,
    }),
    [filteredTasks]
  );

  // Website 'My Tasks' pill shows ALL tasks assigned to the user (across any domain), synced 1:1 with Mobile 'Assigned'
  const desktopFilteredTasks = useMemo(() => {
    if (desktopFilterPill === 'my') {
      const q = searchQuery.trim().toLowerCase();
      return myAssignedTasks.filter((t) => {
        if (selectedPriorityFilter !== 'all' && t.priority !== selectedPriorityFilter) return false;
        if (q) {
          const hit =
            t.title.toLowerCase().includes(q) ||
            (t.description || '').toLowerCase().includes(q) ||
            t.teamId.toLowerCase().includes(q) ||
            (t.assignedMembers || []).some((m) => m.toLowerCase().includes(q));
          if (!hit) return false;
        }
        return true;
      });
    }
    return filteredTasks.filter((t) => {
      if (desktopFilterPill === 'todo') return t.status === 'todo';
      if (desktopFilterPill === 'in_progress') return t.status === 'in_progress';
      if (desktopFilterPill === 'review') return t.status === 'review';
      if (desktopFilterPill === 'done') return t.status === 'done';
      return true;
    });
  }, [filteredTasks, myAssignedTasks, desktopFilterPill, searchQuery, selectedPriorityFilter]);

  const ITEMS_PER_PAGE = 8;
  const totalPages = Math.max(1, Math.ceil(desktopFilteredTasks.length / ITEMS_PER_PAGE));
  const paginatedTasks = useMemo(() => {
    const start = (desktopTablePage - 1) * ITEMS_PER_PAGE;
    return desktopFilteredTasks.slice(start, start + ITEMS_PER_PAGE);
  }, [desktopFilteredTasks, desktopTablePage]);

  const availableSquads = useMemo(() => {
    const nonCore: TeamId[] = memberDomainIds.filter((d) => d !== 'core');
    if (nonCore.length === 0 && isCoreAdmin) {
      return TEAMS_LIST;
    }
    return TEAMS_LIST.filter((team) => nonCore.includes(team.id));
  }, [isCoreAdmin, memberDomainIds]);

  const visibleMobileTasks = useMemo(
    () => filteredTasks.filter((t) => t.status === mobileStatusTab),
    [filteredTasks, mobileStatusTab]
  );

  const handleSelectStagePill = (pill: DesktopTaskFilterPill) => {
    if (specialDeadlineFilter !== 'all') setSpecialDeadlineFilter('all');
    setDesktopFilterPill(pill);
    setDesktopTablePage(1);
  };

  return (
    <div className="space-y-6">
      <MobileTeamTasksView
        isCoreAdmin={false}
        domainViewScope={domainViewScope}
        setDomainViewScope={setDomainViewScope}
        mobileStatusTab={mobileStatusTab}
        setMobileStatusTab={(st) => {
          if (specialDeadlineFilter !== 'all') setSpecialDeadlineFilter('all');
          setMobileStatusTab(st);
        }}
        statusCounts={statusCounts}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedSubsystemFilter={selectedSubsystemFilter}
        setSelectedSubsystemFilter={setSelectedSubsystemFilter}
        selectedPriorityFilter={selectedPriorityFilter}
        setSelectedPriorityFilter={setSelectedPriorityFilter}
        setAssignedToMeOnly={setAssignedToMeOnly}
        availableSquads={availableSquads}
        visibleMobileTasks={visibleMobileTasks}
        user={user}
        memberDomainIds={memberDomainIds}
        canApproveCompletion={canApproveCompletion}
        handleOpenTaskDetail={handleOpenTaskDetail}
        handleMoveStatus={handleMoveStatus}
      />

      <div className="hidden md:block space-y-6">
        <OperationsBanner
          subtitle="PROJECT OPERATIONS"
          title="Tasks"
          description="Create, assign and track work across your squads"
          action={{
            label: '+ New Task',
            onClick: () => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('siep_open_create_modal'));
              }
            },
          }}
        />

        {specialDeadlineFilter !== 'all' && (
          <div className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded-xl px-4 py-2 text-xs font-sans text-amber-900">
            <span>
              Active quick filter: <strong className="uppercase">{specialDeadlineFilter.replace('_', ' ')}</strong>
            </span>
            <button
              type="button"
              onClick={() => setSpecialDeadlineFilter('all')}
              className="font-bold text-orange-600 hover:underline cursor-pointer"
            >
              Clear Filter
            </button>
          </div>
        )}

        <DesktopTaskControls
          isCoreAdmin={false}
          domainViewScope={domainViewScope}
          setDomainViewScope={setDomainViewScope}
          desktopFilterPill={desktopFilterPill}
          setDesktopFilterPill={handleSelectStagePill}
          setDesktopTablePage={setDesktopTablePage}
          totalTasksCount={filteredTasks.length}
          myAssignedCount={myAssignedCount}
          todoCount={statusCounts.todo}
          inProgressCount={statusCounts.in_progress}
          reviewCount={statusCounts.review}
          doneCount={statusCounts.done}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          isFilterDropdownOpen={isFilterDropdownOpen}
          setIsFilterDropdownOpen={setIsFilterDropdownOpen}
          selectedSubsystemFilter={selectedSubsystemFilter}
          setSelectedSubsystemFilter={setSelectedSubsystemFilter}
          selectedPriorityFilter={selectedPriorityFilter}
          setSelectedPriorityFilter={setSelectedPriorityFilter}
          availableSquads={availableSquads}
          scopedTasks={filteredTasks}
          desktopViewMode={desktopViewMode}
          setDesktopViewMode={setDesktopViewMode}
        />

        {desktopViewMode === 'table' ? (
          <DesktopTaskTable
            paginatedTasks={paginatedTasks}
            selectedTaskIds={selectedTaskIds}
            setSelectedTaskIds={setSelectedTaskIds}
            handleOpenTaskDetail={handleOpenTaskDetail}
            handleMoveStatus={handleMoveStatus}
            canApproveCompletion={canApproveCompletion}
            desktopFilteredTasksCount={desktopFilteredTasks.length}
            desktopTablePage={desktopTablePage}
            setDesktopTablePage={setDesktopTablePage}
            ITEMS_PER_PAGE={ITEMS_PER_PAGE}
            totalPages={totalPages}
            user={user}
            memberDomainIds={memberDomainIds}
          />
        ) : (
          <DesktopTaskKanban
            desktopFilteredTasks={desktopFilteredTasks}
            handleDragOver={handleDragOver}
            handleDrop={handleDrop}
            handleDragStart={handleDragStart}
            handleOpenTaskDetail={handleOpenTaskDetail}
            handleMoveStatus={handleMoveStatus}
            user={user}
            memberDomainIds={memberDomainIds}
            isCoreAdmin={isCoreAdmin}
            canApproveCompletion={canApproveCompletion}
          />
        )}
      </div>
    </div>
  );
}
