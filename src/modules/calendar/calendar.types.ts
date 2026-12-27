export type ActivityStatus = 'PENDIENTE' | 'EN_PROGRESO' | 'COMPLETADA' | 'CANCELADA';
export type RequestPriority = 'BAJA' | 'MEDIA' | 'ALTA' | 'URGENTE';
export type OverlapSeverity = 'CONFLICT' | 'SAME_SITE_SHORT_EXCEPTION';
export type WeeklyHoursStatus = 'NORMAL' | 'WARNING' | 'OVER_LIMIT';
export type AssigneeKind = 'USER' | 'TEMPORARY';

export const WEEKLY_HOURS_WARNING_THRESHOLD = 38;
export const WEEKLY_HOURS_LIMIT = 42;
export const SHORT_EXCEPTION_MAX_MINUTES = 60;

export interface ChecklistItem {
  id: string;
  label: string;
  required?: boolean;
  completed?: boolean;
}

export interface TemporaryTechnicianItem {
  id: string;
  fullName: string;
  phone: string | null;
  documentId: string | null;
  contractorCompany: string | null;
  specialty: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTemporaryTechnicianPayload {
  fullName: string;
  phone?: string | null;
  documentId?: string | null;
  contractorCompany?: string | null;
  specialty?: string | null;
  notes?: string | null;
  isActive?: boolean;
}

export interface UpdateTemporaryTechnicianPayload {
  fullName?: string;
  phone?: string | null;
  documentId?: string | null;
  contractorCompany?: string | null;
  specialty?: string | null;
  notes?: string | null;
  isActive?: boolean;
}

export interface CalendarActivityItem {
  id: string;
  requestId: string | null;
  clientId: string;
  technicianId: string | null;
  temporaryTechnicianId: string | null;
  createdById: string;
  serviceId: string | null;
  representedCompany: string;
  suggestedEquipment: string[];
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
  temporaryTechnician: {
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
    defaultSuggestedEquipment?: string[];
  } | null;
  request: {
    id: string;
    title: string;
    status: string;
  } | null;
}

export interface ActivityOverlapAlert {
  assigneeKey: string;
  assigneeKind: AssigneeKind;
  assigneeId: string;
  assigneeName: string;
  activityAId: string;
  activityATitle: string;
  activityBId: string;
  activityBTitle: string;
  severity: OverlapSeverity;
  sameSite: boolean;
  overlapMinutes: number;
  shortestActivityMinutes: number;
  overlapStart: string;
  overlapEnd: string;
  reason: string;
}

export interface WeeklyHoursSummaryItem {
  assigneeKey: string;
  assigneeKind: AssigneeKind;
  assigneeId: string;
  assigneeName: string;
  totalMinutes: number;
  totalHours: number;
  activityCount: number;
  status: WeeklyHoursStatus;
  overtimeHours: number;
  needsAdjustment: boolean;
}

export interface CalendarSummary {
  total: number;
  PENDIENTE: number;
  EN_PROGRESO: number;
  COMPLETADA: number;
  CANCELADA: number;
}

export interface CalendarListResponse {
  activities: CalendarActivityItem[];
  summary: CalendarSummary;
  overlaps?: ActivityOverlapAlert[];
  weeklyHours?: WeeklyHoursSummaryItem[];
  unassignedCount?: number;
}

export interface CalendarFilters {
  startDate?: string;
  endDate?: string;
  technicianId?: string;
  temporaryTechnicianId?: string;
  unassignedOnly?: boolean;
  clientId?: string;
  status?: ActivityStatus | '';
}

export interface CreateCalendarActivityPayload {
  clientId: string;
  technicianId?: string | null;
  temporaryTechnicianId?: string | null;
  serviceId?: string | null;
  representedCompany?: string;
  suggestedEquipment?: string[];
  title: string;
  description?: string | null;
  location: string;
  priority: RequestPriority;
  scheduledStart: string;
  scheduledEnd: string;
  technicalNotes?: string | null;
}

export interface UpdateCalendarActivityPayload {
  technicianId?: string | null;
  temporaryTechnicianId?: string | null;
  serviceId?: string | null;
  representedCompany?: string;
  suggestedEquipment?: string[];
  title?: string;
  description?: string | null;
  location?: string;
  priority?: RequestPriority;
  status?: ActivityStatus;
  scheduledStart?: string;
  scheduledEnd?: string;
  technicalNotes?: string | null;
}

export interface CalendarCatalogService {
  id: string;
  code: string;
  name: string;
  estimatedMinutes: number;
  defaultSuggestedEquipment?: string[];
}

export interface CalendarClientOption {
  id: string;
  name: string;
  address: string | null;
}

export interface CalendarTechnicianOption {
  id: string;
  fullName: string;
  email: string;
}
