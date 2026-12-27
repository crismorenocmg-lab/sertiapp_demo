import { apiRequest } from '../../core/api/http-client';
import type {
  ClientOption,
  ConvertRequestPayload,
  CreateRequestPayload,
  RequestFilters,
  ReviewRequestPayload,
  ServiceCatalogItem,
  ServiceRequestItem,
  TechnicianOption,
} from './requests.types';

export const requestsApi = {
  listRequests(filters?: RequestFilters): Promise<{ requests: ServiceRequestItem[] }> {
    const query = new URLSearchParams();
    if (filters?.status) query.set('status', filters.status);
    if (filters?.priority) query.set('priority', filters.priority);
    if (filters?.clientId) query.set('clientId', filters.clientId);
    if (filters?.search?.trim()) query.set('search', filters.search.trim());
    const qs = query.toString();
    return apiRequest<{ requests: ServiceRequestItem[] }>(`/requests${qs ? `?${qs}` : ''}`);
  },

  createRequest(payload: CreateRequestPayload): Promise<{ request: ServiceRequestItem }> {
    return apiRequest<{ request: ServiceRequestItem }>('/requests', {
      method: 'POST',
      body: payload,
    });
  },

  reviewRequest(
    id: string,
    payload: ReviewRequestPayload,
  ): Promise<{ request: ServiceRequestItem }> {
    return apiRequest<{ request: ServiceRequestItem }>(`/requests/${id}/review`, {
      method: 'PATCH',
      body: payload,
    });
  },

  convertRequest(
    id: string,
    payload: ConvertRequestPayload,
  ): Promise<{ request: ServiceRequestItem; activity: { id: string } }> {
    return apiRequest<{ request: ServiceRequestItem; activity: { id: string } }>(
      `/requests/${id}/convert`,
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  listCatalog(): Promise<{ services: ServiceCatalogItem[] }> {
    return apiRequest<{ services: ServiceCatalogItem[] }>('/requests/catalog');
  },

  listClients(): Promise<{ clients: ClientOption[] }> {
    return apiRequest<{ clients: ClientOption[] }>('/clients');
  },

  listTechnicians(): Promise<{ technicians: TechnicianOption[] }> {
    return apiRequest<{ technicians: TechnicianOption[] }>('/users/technicians');
  },
};
