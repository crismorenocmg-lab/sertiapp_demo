export type RequestPriority = 'BAJA' | 'MEDIA' | 'ALTA' | 'URGENTE';
export type RequestStatus = 'PENDIENTE' | 'APROBADA' | 'RECHAZADA' | 'CONVERTIDA';
export type ActivityStatus = 'PENDIENTE' | 'EN_PROGRESO' | 'COMPLETADA' | 'CANCELADA';

export interface ServiceCatalogItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  estimatedMinutes: number;
  isActive: boolean;
}

export interface ServiceRequestItem {
  id: string;
  clientId: string;
  createdById: string;
  serviceId: string | null;
  title: string;
  description: string;
  priority: RequestPriority;
  location: string;
  suggestedDate: string | null;
  status: RequestStatus;
  adminNotes: string | null;
  createdAt: string;
  updatedAt: string;
  client: {
    id: string;
    name: string;
    contactEmail: string;
    contactPhone: string | null;
    address: string | null;
  };
  createdBy: {
    id: string;
    fullName: string;
    email: string;
    role: string;
  };
  service: {
    id: string;
    code: string;
    name: string;
    estimatedMinutes: number;
  } | null;
  activity: {
    id: string;
    title: string;
    status: ActivityStatus;
    scheduledStart: string;
    scheduledEnd: string;
    technician: {
      id: string;
      fullName: string;
      email: string;
    };
  } | null;
}

export interface RequestFilters {
  status?: RequestStatus | '';
  priority?: RequestPriority | '';
  clientId?: string;
  search?: string;
}

export interface CreateRequestPayload {
  clientId?: string;
  serviceId?: string | null;
  title: string;
  description: string;
  priority: RequestPriority;
  location: string;
  suggestedDate?: string | null;
}

export interface ReviewRequestPayload {
  status: 'APROBADA' | 'RECHAZADA';
  adminNotes?: string | null;
}

export interface ConvertRequestPayload {
  technicianId: string;
  scheduledStart: string;
  scheduledEnd: string;
  serviceId?: string | null;
  priority?: RequestPriority;
  location?: string;
  title?: string;
  description?: string | null;
  adminNotes?: string | null;
}

export interface TechnicianOption {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
}

export interface ClientOption {
  id: string;
  name: string;
  contactEmail: string;
  address: string | null;
  isActive: boolean;
}
