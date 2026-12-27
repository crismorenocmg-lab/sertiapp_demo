import { apiRequest } from '../../core/api/http-client';
import type {
  CreateExternalActPayload,
  CreateServiceReportPayload,
  ExternalActFilters,
  ExternalActItem,
  ReportActivityOption,
  ServiceReportItem,
  UpdateExternalActPayload,
} from './service-reports.types';

const CACHE_PREFIX = 'sertiapp.reports_cache.v1.';

export interface CachedReportsPayload {
  reports: ServiceReportItem[];
  cachedAt: string;
}

export function loadCachedReports(userId: string): CachedReportsPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    return JSON.parse(raw) as CachedReportsPayload;
  } catch {
    return null;
  }
}

export function saveCachedReports(userId: string, reports: ServiceReportItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: CachedReportsPayload = {
      reports,
      cachedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(`${CACHE_PREFIX}${userId}`, JSON.stringify(payload));
  } catch {
    // Ignorar error de cuota
  }
}

export const serviceReportsApi = {
  listReports(): Promise<{ reports: ServiceReportItem[] }> {
    return apiRequest<{ reports: ServiceReportItem[] }>('/service-reports');
  },

  getReport(id: string): Promise<{ report: ServiceReportItem }> {
    return apiRequest<{ report: ServiceReportItem }>(`/service-reports/${id}`);
  },

  createReport(
    payload: CreateServiceReportPayload,
  ): Promise<{ report: ServiceReportItem; idempotent: boolean }> {
    return apiRequest<{ report: ServiceReportItem; idempotent: boolean }>(
      '/service-reports',
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  async listOpenActivities(): Promise<ReportActivityOption[]> {
    const res = await apiRequest<{ activities: ReportActivityOption[] }>(
      '/activities?onlyOpen=true',
    );
    return res.activities.filter((act) => !act.serviceReport);
  },

  // Repositorio Híbrido de Actas Externas
  listExternalActs(filters?: ExternalActFilters): Promise<{ acts: ExternalActItem[] }> {
    const query = new URLSearchParams();
    if (filters?.actType) query.set('actType', filters.actType);
    if (filters?.clientId) query.set('clientId', filters.clientId);
    if (filters?.search?.trim()) query.set('search', filters.search.trim());
    if (filters?.from) query.set('from', filters.from);
    if (filters?.to) query.set('to', filters.to);
    const qs = query.toString();
    return apiRequest<{ acts: ExternalActItem[] }>(
      `/service-reports/external-acts${qs ? `?${qs}` : ''}`,
    );
  },

  createExternalAct(
    payload: CreateExternalActPayload,
  ): Promise<{ act: ExternalActItem; idempotent: boolean }> {
    return apiRequest<{ act: ExternalActItem; idempotent: boolean }>(
      '/service-reports/external-acts',
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  updateExternalAct(
    id: string,
    payload: UpdateExternalActPayload,
  ): Promise<{ act: ExternalActItem }> {
    return apiRequest<{ act: ExternalActItem }>(`/service-reports/external-acts/${id}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  deleteExternalAct(id: string): Promise<void> {
    return apiRequest<void>(`/service-reports/external-acts/${id}`, {
      method: 'DELETE',
    });
  },

  listClients(): Promise<{ clients: Array<{ id: string; name: string }> }> {
    return apiRequest<{ clients: Array<{ id: string; name: string }> }>('/clients');
  },
};
