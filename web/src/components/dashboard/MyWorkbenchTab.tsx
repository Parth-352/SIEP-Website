"use client";

import React, { useState, useMemo } from 'react';
import { UserProfile, Task, TaskStatus, TeamId } from '@/lib/types';
import { TEAMS_LIST } from '@/lib/teams';
import { STATUS_COLUMNS } from '@/constants/dashboard';
import { DashboardTab } from '@/types/dashboard';
import OperationsBanner from './OperationsBanner';
import TaskCard from '@/components/shared/TaskCard';
import MobileMyTasksView from './MobileMyTasksView';

interface MyWorkbenchTabProps {
  user: UserProfile;
  myAssignedTasks: Task[];
  myTasksBreakdown: { done: number; total: number; completionPct: number };
  myTasksTabStatusFilter: 'all' | TaskStatus;
  setMyTasksTabStatusFilter: (filter: 'all' | TaskStatus) => void;
  handleOpenTaskDetail: (task: Task) => void;
  handleMoveStatus: (e: React.MouseEvent, taskId: string, newStatus: TaskStatus) => void;
  setActiveTab: (tab: DashboardTab) => void;
  memberDomainIds?: TeamId[];
  isCoreAdmin?: boolean;
  domainViewScope?: 'assigned' | 'all';
  canApproveCompletion?: boolean;
}

export default function MyWorkbenchTab({
  user,
  myAssignedTasks,
  myTasksBreakdown,
  myTasksTabStatusFilter,
  setMyTasksTabStatusFilter,
  handleOpenTaskDetail,
  handleMoveStatus,
  setActiveTab,
  memberDomainIds,
  isCoreAdmin,
  domainViewScope,
  canApproveCompletion = false,
}: MyWorkbenchTabProps) {
  const [mobileSearchQuery, setMobileSearchQuery] = useState('');
  const [mobileDomainFilter, setMobileDomainFilter] = useState('all');
  const [mobilePriorityFilter, setMobilePriorityFilter] = useState('all');
  const [mobileStatusTab, setMobileStatusTab] = useState<TaskStatus>('todo');

  const statusCounts = useMemo<Record<TaskStatus, number>>(
    () => ({
      todo: myAssignedTasks.filter((t) => t.status === 'todo').length,
      in_progress: myAssignedTasks.filter((t) => t.status === 'in_progress').length,
      review: myAssignedTasks.filter((t) => t.status === 'review').length,
      done: myAssignedTasks.filter((t) => t.status === 'done').length,
    }),
    [myAssignedTasks]
  );

  const userTaskDomains = useMemo(() => {
    const ids = Array.from(new Set(myAssignedTasks.map((item) => item.teamId)));
    if ((!isCoreAdmin || domainViewScope !== 'all') && Array.isArray(memberDomainIds)) {
      memberDomainIds.forEach((id) => {
        if (!ids.includes(id)) ids.push(id);
      });
    }
    return TEAMS_LIST.filter((team) => ids.includes(team.id));
  }, [myAssignedTasks, isCoreAdmin, domainViewScope, memberDomainIds]);

  const visibleMobileTasks = useMemo(() => {
    return myAssignedTasks.filter((t) => {
      if (t.status !== mobileStatusTab) return false;
      if (mobileDomainFilter !== 'all' && t.teamId !== mobileDomainFilter) return false;
      if (mobilePriorityFilter !== 'all' && t.priority !== mobilePriorityFilter) return false;
      if (mobileSearchQuery.trim()) {
        const q = mobileSearchQuery.toLowerCase();
        if (!t.title.toLowerCase().includes(q) && !t.description?.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [myAssignedTasks, mobileStatusTab, mobileDomainFilter, mobilePriorityFilter, mobileSearchQuery]);

  return (
    <div className="space-y-6">
      <MobileMyTasksView
        myTasksBreakdown={myTasksBreakdown}
        mobileStatusTab={mobileStatusTab}
        setMobileStatusTab={setMobileStatusTab}
        statusCounts={statusCounts}
        mobileSearchQuery={mobileSearchQuery}
        setMobileSearchQuery={setMobileSearchQuery}
        mobileDomainFilter={mobileDomainFilter}
        setMobileDomainFilter={setMobileDomainFilter}
        mobilePriorityFilter={mobilePriorityFilter}
        setMobilePriorityFilter={setMobilePriorityFilter}
        userTaskDomains={userTaskDomains}
        visibleMobileTasks={visibleMobileTasks}
        canApproveCompletion={canApproveCompletion}
        handleOpenTaskDetail={handleOpenTaskDetail}
        handleMoveStatus={handleMoveStatus}
      />

      {/* DESKTOP VIEW: PERSONAL WORKBENCH */}
      <div className="hidden md:block space-y-6">
        <OperationsBanner
          subtitle="PERSONAL WORKBENCH"
          title="My Tasks"
          description={`Managing ${myAssignedTasks.length} deliverables assigned to ${user.displayName} (${myTasksBreakdown.done}/${myTasksBreakdown.total} completed — ${myTasksBreakdown.completionPct}%)`}
        />

        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMyTasksTabStatusFilter('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 ${
              myTasksTabStatusFilter === 'all'
                ? 'bg-[#0e131f] text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span>All Assigned</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${myTasksTabStatusFilter === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
              {myAssignedTasks.length}
            </span>
          </button>

          {STATUS_COLUMNS.map((col) => {
            const isSelected = myTasksTabStatusFilter === col.id;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => setMyTasksTabStatusFilter(col.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 ${
                  isSelected
                    ? 'bg-[#0e131f] text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${col.dotColor}`} />
                <span>{col.label}</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {statusCounts[col.id]}
                </span>
              </button>
            );
          })}
        </div>

        {myAssignedTasks.length === 0 ? (
          <div className="bg-white border border-slate-200/80 rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-3 shadow-xs">
            <h4 className="text-base font-bold text-slate-900">No Active Tasks Assigned to You</h4>
            <p className="text-xs text-slate-500 max-w-md">
              When tasks are assigned to <strong>{user.displayName}</strong>, they will appear here.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('team_tasks')}
              className="mt-2 px-5 py-2.5 rounded-xl bg-[#0e131f] text-white hover:bg-orange-500 transition-all text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Go to Team Task Board &rarr;
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            {STATUS_COLUMNS.map((col) => {
              const columnTasks = myAssignedTasks
                .filter((t) => t.status === col.id)
                .filter((t) => myTasksTabStatusFilter === 'all' || myTasksTabStatusFilter === col.id);

              return (
                <div
                  key={col.id}
                  className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 flex flex-col min-h-[180px] h-fit shadow-xs"
                >
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`} />
                      <h4 className="text-sm font-sans font-bold text-slate-800">{col.label}</h4>
                    </div>
                    <span className="text-xs font-sans px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold border border-slate-200">
                      {columnTasks.length}
                    </span>
                  </div>

                  <div className="space-y-3 flex-1 overflow-y-auto pr-0.5">
                    {columnTasks.length === 0 ? (
                      <div className="py-6 px-3 border border-dashed border-slate-200 rounded-xl flex items-center justify-center text-center">
                        <span className="text-xs text-slate-500 font-sans">No tasks in {col.label}</span>
                      </div>
                    ) : (
                      columnTasks.map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          colId={col.id}
                          isAssignedToMe={true}
                          canManage={true}
                          canApproveCompletion={canApproveCompletion}
                          onOpenDetail={handleOpenTaskDetail}
                          onMoveStatus={handleMoveStatus}
                          showLogLink={true}
                        />
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
