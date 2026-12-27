export type ActivityStatus = 'PENDIENTE' | 'EN_PROGRESO' | 'COMPLETADA' | 'CANCELADA';
export type RequestPriority = 'BAJA' | 'MEDIA' | 'ALTA' | 'URGENTE';
export type EmailDeliveryStatus = 'PENDIENTE' | 'ENVIADO' | 'FALLIDO';
export type ActType = 'SERVICIO' | 'ENTREGA';
export type ActSource = 'MANUAL' | 'MOBILE_APP';

export interface ServiceReportChecklistItem {
  id: string;
  label: string;
  required?: boolean;
  completed?: boolean;
}

export interface ReportActivityOption {
  id: string;
  title: string;
  location: string;
  priority: RequestPriority;
  status: ActivityStatus;
  scheduledStart: string;
  representedCompany?: string;
  checklist: ServiceReportChecklistItem[];
  client: {
    id: string;
    name: string;
  };
  technician: {
    id: string;
    fullName: string;
  } | null;
  temporaryTechnician?: {
    id: string;
    fullName: string;
    contractorCompany: string | null;
  } | null;
  serviceReport: {
    id: string;
    reportNumber: string;
  } | null;
}

export interface ServiceReportItem {
  id: string;
  clientUuid: string;
  reportNumber: string;
  activityId: string;
  summary: string;
  workPerformed: string;
  recommendations: string | null;
  technicianSignature: string;
  technicianSignedName: string;
  technicianSignedDoc: string | null;
  clientSignature: string;
  clientSignerName: string;
  clientSignerDoc: string;
  clientSignerRole: string | null;
  signedAt: string;
  emailStatus: EmailDeliveryStatus;
  createdAt: string;
  activity: {
    id: string;
    title: string;
    location: string;
    priority: RequestPriority;
    status: ActivityStatus;
    scheduledStart: string;
    representedCompany?: string;
    checklist: ServiceReportChecklistItem[];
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
      documentId: string | null;
    } | null;
    temporaryTechnician?: {
      id: string;
      fullName: string;
      contractorCompany: string | null;
    } | null;
  };
}

export interface CreateServiceReportPayload {
  clientUuid: string;
  activityId: string;
  workPerformed: string;
  summary?: string;
  recommendations?: string | null;
  checklist?: ServiceReportChecklistItem[];
  technicianSignature: string;
  technicianSignedName: string;
  technicianSignedDoc?: string | null;
  clientSignature: string;
  clientSignerName: string;
  clientSignerDoc: string;
  clientSignerRole?: string | null;
  signedAt?: string;
}

export interface ExternalActItem {
  id: string;
  externalAppId: string | null;
  actNumber: string;
  actType: ActType;
  source: ActSource;
  clientId: string | null;
  clientName: string;
  activityId: string | null;
  representedCompany: string;
  location: string | null;
  performedAt: string;
  technicianName: string;
  clientSignerName: string | null;
  clientSignerDoc: string | null;
  summary: string;
  plainTextContent: string;
  structuredData: Record<string, unknown> | null;
  driveFileUrl: string | null;
  driveFolderUrl: string | null;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
  client: {
    id: string;
    name: string;
  } | null;
  activity: {
    id: string;
    title: string;
  } | null;
}

export interface ExternalActFilters {
  actType?: ActType | '';
  clientId?: string;
  search?: string;
  from?: string;
  to?: string;
}

export interface CreateExternalActPayload {
  externalAppId?: string | null;
  actNumber?: string;
  actType: ActType;
  source?: ActSource;
  clientId?: string | null;
  clientName: string;
  activityId?: string | null;
  representedCompany?: string;
  location?: string | null;
  performedAt: string;
  technicianName: string;
  clientSignerName?: string | null;
  clientSignerDoc?: string | null;
  summary: string;
  plainTextContent: string;
  driveFileUrl?: string | null;
  driveFolderUrl?: string | null;
}

export type UpdateExternalActPayload = Partial<CreateExternalActPayload>;
