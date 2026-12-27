import { apiRequest } from '../../core/api/http-client';
import type {
  ActivityCounts,
  ActivityFilters,
  ActivityItem,
  UpdateActivityExecutionPayload,
} from './activities.types';

const CACHE_PREFIX = 'sertiapp.activities_cache.v1.';

export interface CachedActivitiesPayload {
  activities: ActivityItem[];
  counts: ActivityCounts;
  cachedAt: string;
}

export function loadCachedActivities(userId: string): CachedActivitiesPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    return JSON.parse(raw) as CachedActivitiesPayload;
  } catch {
    return null;
  }
}

export function saveCachedActivities(
  userId: string,
  data: { activities: ActivityItem[]; counts: ActivityCounts },
): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: CachedActivitiesPayload = {
      activities: data.activities,
      counts: data.counts,
      cachedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(`${CACHE_PREFIX}${userId}`, JSON.stringify(payload));
  } catch {
    // Ignorar error de cuota
  }
}

export const activitiesApi = {
  listActivities(
    filters?: ActivityFilters,
  ): Promise<{ activities: ActivityItem[]; counts: ActivityCounts }> {
    const query = new URLSearchParams();
    if (filters?.status) query.set('status', filters.status);
    if (filters?.priority) query.set('priority', filters.priority);
    if (filters?.onlyOpen !== undefined) query.set('onlyOpen', String(filters.onlyOpen));
    const qs = query.toString();
    return apiRequest<{ activities: ActivityItem[]; counts: ActivityCounts }>(
      `/activities${qs ? `?${qs}` : ''}`,
    );
  },

  getActivity(id: string): Promise<{ activity: ActivityItem }> {
    return apiRequest<{ activity: ActivityItem }>(`/activities/${id}`);
  },

  updateExecution(
    id: string,
    payload: UpdateActivityExecutionPayload,
  ): Promise<{ activity: ActivityItem }> {
    return apiRequest<{ activity: ActivityItem }>(`/activities/${id}`, {
      method: 'PATCH',
      body: payload,
    });
  },
};
