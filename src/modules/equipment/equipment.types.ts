export type EquipmentStatus = 'ALQUILADO' | 'BODEGA' | 'MANTENIMIENTO';

export type EquipmentEventType = 'ENTREGA' | 'MANTENIMIENTO' | 'FALLA' | 'PROGRAMADO';

export interface EquipmentEventItem {
  id: string;
  equipmentId: string;
  type: EquipmentEventType;
  title: string;
  description: string | null;
  eventDate: string;
  createdById: string | null;
  createdAt: string;
}

export interface EquipmentClientOption {
  id: string;
  name: string;
  contactEmail: string;
  contactPhone: string | null;
  address: string | null;
}

export interface EquipmentItem {
  id: string;
  name: string;
  serialNumber: string;
  category: string | null;
  brand: string | null;
  model: string | null;
  status: EquipmentStatus;
  clientId: string | null;
  location: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  client: EquipmentClientOption | null;
  events: EquipmentEventItem[];
  nextMaintenanceDate: string | null;
  nextMaintenanceDays: number | null;
}

export interface EquipmentCounts {
  total: number;
  alquilado: number;
  bodega: number;
  mantenimiento: number;
  upcomingSoon: number;
}

export interface CompanyEquipmentMiniItem {
  id: string;
  name: string;
  serialNumber: string;
  status: EquipmentStatus;
  nextMaintenanceDays: number | null;
}

export interface CompanyEquipmentSummary {
  client: EquipmentClientOption;
  rentedCount: number;
  totalCount: number;
  nextMaintenanceDate: string | null;
  nextMaintenanceDays: number | null;
  rentedEquipment: CompanyEquipmentMiniItem[];
}

export interface EquipmentListResponse {
  equipment: EquipmentItem[];
  counts: EquipmentCounts;
  companies: CompanyEquipmentSummary[];
}

export interface EquipmentFilters {
  status?: EquipmentStatus;
  clientId?: string;
  search?: string;
}

export interface CreateEquipmentPayload {
  name: string;
  serialNumber: string;
  category?: string | null;
  brand?: string | null;
  model?: string | null;
  status?: EquipmentStatus;
  clientId?: string | null;
  location?: string | null;
  notes?: string | null;
  nextMaintenanceDate?: string | null;
}

export interface UpdateEquipmentPayload {
  name?: string;
  serialNumber?: string;
  category?: string | null;
  brand?: string | null;
  model?: string | null;
  status?: EquipmentStatus;
  clientId?: string | null;
  location?: string | null;
  notes?: string | null;
  isActive?: boolean;
}

export interface CreateEquipmentEventPayload {
  type: EquipmentEventType;
  title: string;
  description?: string | null;
  eventDate: string;
}
