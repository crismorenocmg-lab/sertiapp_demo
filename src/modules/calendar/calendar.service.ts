import { apiRequest } from '../../core/api/http-client';
import type {
  ActivityOverlapAlert,
  CalendarActivityItem,
  CalendarCatalogService,
  CalendarClientOption,
  CalendarFilters,
  CalendarListResponse,
  CalendarTechnicianOption,
  CreateCalendarActivityPayload,
  CreateTemporaryTechnicianPayload,
  TemporaryTechnicianItem,
  UpdateCalendarActivityPayload,
  UpdateTemporaryTechnicianPayload,
} from './calendar.types';

export const calendarApi = {
  listActivities(filters?: CalendarFilters): Promise<CalendarListResponse> {
    const query = new URLSearchParams();
    if (filters?.startDate) query.set('startDate', filters.startDate);
    if (filters?.endDate) query.set('endDate', filters.endDate);
    if (filters?.technicianId) query.set('technicianId', filters.technicianId);
    if (filters?.temporaryTechnicianId) {
      query.set('temporaryTechnicianId', filters.temporaryTechnicianId);
    }
    if (filters?.unassignedOnly) query.set('unassignedOnly', 'true');
    if (filters?.clientId) query.set('clientId', filters.clientId);
    if (filters?.status) query.set('status', filters.status);
    const qs = query.toString();
    return apiRequest<CalendarListResponse>(`/calendar/activities${qs ? `?${qs}` : ''}`);
  },

  createActivity(
    payload: CreateCalendarActivityPayload,
  ): Promise<{ activity: CalendarActivityItem; overlaps?: ActivityOverlapAlert[] }> {
    return apiRequest<{ activity: CalendarActivityItem; overlaps?: ActivityOverlapAlert[] }>(
      '/calendar/activities',
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  updateActivity(
    id: string,
    payload: UpdateCalendarActivityPayload,
  ): Promise<{ activity: CalendarActivityItem; overlaps?: ActivityOverlapAlert[] }> {
    return apiRequest<{ activity: CalendarActivityItem; overlaps?: ActivityOverlapAlert[] }>(
      `/calendar/activities/${id}`,
      {
        method: 'PATCH',
        body: payload,
      },
    );
  },

  listCatalog(): Promise<{ services: CalendarCatalogService[] }> {
    return apiRequest<{ services: CalendarCatalogService[] }>('/requests/catalog');
  },

  listClients(): Promise<{ clients: CalendarClientOption[] }> {
    return apiRequest<{ clients: CalendarClientOption[] }>('/clients');
  },

  listTechnicians(): Promise<{ technicians: CalendarTechnicianOption[] }> {
    return apiRequest<{ technicians: CalendarTechnicianOption[] }>('/users/technicians');
  },

  listTemporaryTechnicians(
    includeInactive = true,
  ): Promise<{ technicians: TemporaryTechnicianItem[] }> {
    return apiRequest<{ technicians: TemporaryTechnicianItem[] }>(
      `/calendar/temporary-technicians?includeInactive=${includeInactive ? 'true' : 'false'}`,
    );
  },

  createTemporaryTechnician(
    payload: CreateTemporaryTechnicianPayload,
  ): Promise<{ technician: TemporaryTechnicianItem }> {
    return apiRequest<{ technician: TemporaryTechnicianItem }>(
      '/calendar/temporary-technicians',
      {
        method: 'POST',
        body: payload,
      },
    );
  },

  updateTemporaryTechnician(
    id: string,
    payload: UpdateTemporaryTechnicianPayload,
  ): Promise<{ technician: TemporaryTechnicianItem }> {
    return apiRequest<{ technician: TemporaryTechnicianItem }>(
      `/calendar/temporary-technicians/${id}`,
      {
        method: 'PATCH',
        body: payload,
      },
    );
  },

  listRepresentedCompanies(): Promise<{ companies: string[] }> {
    return apiRequest<{ companies: string[] }>('/calendar/represented-companies');
  },
};
