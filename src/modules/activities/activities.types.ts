export type ActivityStatus = 'PENDIENTE' | 'EN_PROGRESO' | 'COMPLETADA' | 'CANCELADA';
export type RequestPriority = 'BAJA' | 'MEDIA' | 'ALTA' | 'URGENTE';

export interface ChecklistItem {
  id: string;
  label: string;
  required?: boolean;
  completed?: boolean;
}

export interface ActivityItem {
  id: string;
  clientUuid: string | null;
  requestId: string | null;
  clientId: string;
  technicianId: string | null;
  temporaryTechnicianId?: string | null;
  createdById: string;
  serviceId: string | null;
  representedCompany?: string;
  suggestedEquipment?: string[];
  title: string;
  description: string | null;
  location: string;
  priority: RequestPriority;
  status: ActivityStatus;
  scheduledStart: string;
  scheduledEnd: string;
  startedAt: string | null;
  completedAt: string | null;
  technicalNotes: string | null;
  checklist: ChecklistItem[];
  version: number;
  lastSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
  client: {
    id: string;
    name: string;
    contactEmail: string;
    contactPhone: string | null;
    address: string | null;
  };
  technician: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
  } | null;
  temporaryTechnician?: {
    id: string;
    fullName: string;
    phone: string | null;
    contractorCompany: string | null;
    specialty: string | null;
    isActive: boolean;
  } | null;
  service: {
    id: string;
    code: string;
    name: string;
    estimatedMinutes: number;
  } | null;
  request: {
    id: string;
    title: string;
    status: string;
  } | null;
  serviceReport: {
    id: string;
    reportNumber: string;
    signedAt: string;
  } | null;
}

export interface ActivityCounts {
  total: number;
  open: number;
  urgent: number;
  today: number;
  completed: number;
}

export interface ActivityFilters {
  status?: ActivityStatus | '';
  priority?: RequestPriority | '';
  onlyOpen?: boolean;
}

export interface UpdateActivityExecutionPayload {
  status?: ActivityStatus;
  technicalNotes?: string | null;
  checklist?: ChecklistItem[];
}
