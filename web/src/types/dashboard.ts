import { Task, WorkLog, TeamId, TaskStatus, TaskPriority, ActivityEvent } from '@/lib/types';

export type DashboardTab =
  | 'dashboard'
  | 'team_tasks'
  | 'kanban'
  | 'my_tasks'
  | 'profile'
  | 'teams'
  | 'videos'
  | 'metrics'
  | 'materials'
  | 'meetings'
  | 'roles'
  | 'accounts';

export interface UndoState {
  taskId: string;
  previousStatus: TaskStatus;
  message: string;
}

export type SpecialDeadlineFilter =
  | 'all'
  | 'due_week'
  | 'overdue'
  | 'review'
  | 'todo'
  | 'in_progress'
  | 'done';

export interface MemberCredential {
  id: string;
  name: string;
  email: string;
  role: string;
  teamId: TeamId;
  isCore: boolean;
  isLead: boolean;
  tier: number;
  password: string;
  isCustom: boolean;
}

export type { Task, WorkLog, TeamId, TaskStatus, TaskPriority, ActivityEvent };
