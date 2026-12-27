import { apiRequest } from '../../core/api/http-client';
import type {
  CompanyEquipmentSummary,
  CreateEquipmentEventPayload,
  CreateEquipmentPayload,
  EquipmentClientOption,
  EquipmentCounts,
  EquipmentEventItem,
  EquipmentFilters,
  EquipmentItem,
  EquipmentListResponse,
  UpdateEquipmentPayload,
} from './equipment.types';

const CACHE_PREFIX = 'sertiapp.equipment_cache.v1.';

export interface CachedEquipmentPayload {
  equipment: EquipmentItem[];
  counts: EquipmentCounts;
  companies: CompanyEquipmentSummary[];
  cachedAt: string;
}

export function loadCachedEquipment(userId: string): CachedEquipmentPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    return JSON.parse(raw) as CachedEquipmentPayload;
  } catch {
    return null;
  }
}

export function saveCachedEquipment(userId: string, data: EquipmentListResponse): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: CachedEquipmentPayload = {
      equipment: data.equipment,
      counts: data.counts,
      companies: data.companies,
      cachedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(`${CACHE_PREFIX}${userId}`, JSON.stringify(payload));
  } catch {
    // Ignorar errores de cuota
  }
}

export const equipmentApi = {
  listEquipment(filters?: EquipmentFilters): Promise<EquipmentListResponse> {
    const query = new URLSearchParams();
    if (filters?.status) query.set('status', filters.status);
    if (filters?.clientId) query.set('clientId', filters.clientId);
    if (filters?.search?.trim()) query.set('search', filters.search.trim());
    const qs = query.toString();
    return apiRequest<EquipmentListResponse>(`/equipment${qs ? `?${qs}` : ''}`);
  },

  getEquipment(id: string): Promise<{ equipment: EquipmentItem }> {
    return apiRequest<{ equipment: EquipmentItem }>(`/equipment/${id}`);
  },

  getEquipmentBySerial(serial: string): Promise<{ equipment: EquipmentItem }> {
    return apiRequest<{ equipment: EquipmentItem }>(
      `/equipment/serial/${encodeURIComponent(serial.trim())}`,
    );
  },

  createEquipment(payload: CreateEquipmentPayload): Promise<{ equipment: EquipmentItem }> {
    return apiRequest<{ equipment: EquipmentItem }>('/equipment', {
      method: 'POST',
      body: payload,
    });
  },

  updateEquipment(
    id: string,
    payload: UpdateEquipmentPayload,
  ): Promise<{ equipment: EquipmentItem }> {
    return apiRequest<{ equipment: EquipmentItem }>(`/equipment/${id}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  addEvent(
    equipmentId: string,
    payload: CreateEquipmentEventPayload,
  ): Promise<{ equipment: EquipmentItem; event: EquipmentEventItem }> {
    return apiRequest<{ equipment: EquipmentItem; event: EquipmentEventItem }>(
      `/equipment/${equipmentId}/events`,
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  listClients(): Promise<{ clients: EquipmentClientOption[] }> {
    return apiRequest<{ clients: EquipmentClientOption[] }>('/clients');
  },
};
