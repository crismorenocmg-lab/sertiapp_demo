import type { UserRole } from '../../core/storage/offline-session';

export type TaskStatus = 'PENDIENTE' | 'EN_PROGRESO' | 'COMPLETADA' | 'CANCELADA';
export type RequestPriority = 'BAJA' | 'MEDIA' | 'ALTA' | 'URGENTE';
export type TaskKind = 'PERSONAL' | 'ASIGNADA' | 'COMPARTIDA';

export interface TaskUserBrief {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  dueDate: string;
  originalDueDateKey: string;
  effectiveDateKey: string;
  isOverdue: boolean;
  delayDays: number;
  priority: RequestPriority;
  status: TaskStatus;
  isShared: boolean;
  kind: TaskKind;
  clientId: string | null;
  client: {
    id: string;
    name: string;
  } | null;
  createdById: string;
  createdBy: TaskUserBrief;
  completedById: string | null;
  completedBy: TaskUserBrief | null;
  completedAt: string | null;
  assignees: TaskUserBrief[];
  createdAt: string;
  updatedAt: string;
}

export interface TaskCounts {
  total: number;
  pending: number;
  overdue: number;
  today: number;
  shared: number;
  completed: number;
}

export interface TaskFilters {
  status?: TaskStatus | '';
  priority?: RequestPriority | '';
  assigneeId?: string;
  onlyMine?: boolean;
  onlyOverdue?: boolean;
  sharedOnly?: boolean;
  search?: string;
}

export interface CreateTaskPayload {
  title: string;
  description?: string | null;
  dueDate: string;
  priority?: RequestPriority;
  isShared?: boolean;
  clientId?: string | null;
  assigneeIds?: string[];
}

export interface UpdateTaskPayload {
  title?: string;
  description?: string | null;
  dueDate?: string;
  priority?: RequestPriority;
  status?: TaskStatus;
  isShared?: boolean;
  clientId?: string | null;
  assigneeIds?: string[];
}
