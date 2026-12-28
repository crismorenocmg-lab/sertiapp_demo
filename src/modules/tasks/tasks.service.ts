import { apiRequest } from '../../core/api/http-client';
import type {
  CreateTaskPayload,
  TaskCounts,
  TaskFilters,
  TaskItem,
  TaskUserBrief,
  UpdateTaskPayload,
} from './tasks.types';

export const tasksApi = {
  listTasks(filters?: TaskFilters): Promise<{ tasks: TaskItem[]; counts: TaskCounts }> {
    const query = new URLSearchParams();
    if (filters?.status) query.set('status', filters.status);
    if (filters?.priority) query.set('priority', filters.priority);
    if (filters?.assigneeId) query.set('assigneeId', filters.assigneeId);
    if (filters?.onlyMine) query.set('onlyMine', 'true');
    if (filters?.onlyOverdue) query.set('onlyOverdue', 'true');
    if (filters?.sharedOnly) query.set('sharedOnly', 'true');
    if (filters?.search?.trim()) query.set('search', filters.search.trim());
    const qs = query.toString();
    return apiRequest<{ tasks: TaskItem[]; counts: TaskCounts }>(
      `/tasks${qs ? `?${qs}` : ''}`,
    );
  },

  listAssignees(): Promise<{ assignees: TaskUserBrief[] }> {
    return apiRequest<{ assignees: TaskUserBrief[] }>('/tasks/assignees');
  },

  listClients(): Promise<{ clients: Array<{ id: string; name: string }> }> {
    return apiRequest<{ clients: Array<{ id: string; name: string }> }>('/clients');
  },

  createTask(payload: CreateTaskPayload): Promise<{ task: TaskItem }> {
    return apiRequest<{ task: TaskItem }>('/tasks', {
      method: 'POST',
      body: payload,
    });
  },

  updateTask(id: string, payload: UpdateTaskPayload): Promise<{ task: TaskItem }> {
    return apiRequest<{ task: TaskItem }>(`/tasks/${id}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  deleteTask(id: string): Promise<void> {
    return apiRequest<void>(`/tasks/${id}`, {
      method: 'DELETE',
    });
  },
};
