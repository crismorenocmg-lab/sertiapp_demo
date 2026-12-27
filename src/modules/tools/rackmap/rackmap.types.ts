export type RackMapTab = 'racks' | 'equipos' | 'conexiones' | 'informe';

export type RackStatus = 'PENDIENTE' | 'EN_PROCESO' | 'COMPLETADO';

export type RackDestinationType =
  | 'INTRA_RACK'
  | 'INTER_RACK'
  | 'FLOATING_POINT'
  | 'EXTERNAL_DEVICE';

export type RackFloatingStatus = 'SIN_CONECTAR' | 'PARCHEADO' | 'REVISAR' | 'DANADO';

export type PortSurveyStatus = 'libre' | 'conectado' | 'revisar' | 'danado';

export type RackPortType =
  | 'RJ45_GE'
  | 'RJ45_CONSOLE'
  | 'SFP'
  | 'USB_A'
  | 'DC_BARREL'
  | 'OTHER';

export interface DevicePortSpec {
  id: string;
  label: string;
  type: RackPortType;
  description?: string;
  hasFrontLed: boolean;
}

export interface DevicePortGroupSpec {
  id: string;
  label: string;
  rows: 1 | 2;
  ports: DevicePortSpec[];
}

export interface FrontSystemLedSpec {
  id: string;
  label: string;
  color: string;
}

export interface DeviceDimensionsSpec {
  chassisWidth: number;
  chassisHeight: number;
  rackWidth: number;
  rackHeight: number;
}

export interface DeviceTemplateSpec {
  id: string;
  manufacturer: string;
  model: string;
  category: string;
  uHeight: number;
  isDesktop: boolean;
  rackMountTray: boolean;
  dimensions: DeviceDimensionsSpec;
  frontSystemLeds: FrontSystemLedSpec[];
  portGroups: DevicePortGroupSpec[];
}

export interface PortStateEntry {
  status: PortSurveyStatus;
  destination?: string;
  cableLabel?: string;
  patchColor?: string;
  vlan?: string;
  notes?: string;
  connectionId?: string;
}

export type PortStatesMap = Record<string, PortStateEntry>;

export interface SertiAppClientOption {
  id: string;
  name: string;
  taxId?: string | null;
}

export interface RackCompanyItem {
  id: string;
  name: string;
  clientId: string | null;
  notes: string | null;
  createdById: string | null;
  createdAt?: string;
  updatedAt?: string;
  client?: SertiAppClientOption | null;
  _count?: {
    locations: number;
  };
}

export interface RackLocationItem {
  id: string;
  companyId: string;
  name: string;
  address: string | null;
  floorOrRoom: string | null;
  notes: string | null;
  createdAt?: string;
  updatedAt?: string;
  company?: {
    id: string;
    name: string;
    clientId: string | null;
  };
  _count?: {
    racks: number;
  };
}

export interface RackSummaryItem {
  id: string;
  code: string;
  locationId: string;
  name: string;
  totalU: number;
  status: RackStatus;
  photoBeforeUrl: string | null;
  photoAfterUrl: string | null;
  activityId: string | null;
  notes: string | null;
  createdById: string | null;
  version: number;
  createdAt?: string;
  updatedAt?: string;
  location?: {
    id: string;
    name: string;
    floorOrRoom?: string | null;
    company?: {
      id: string;
      name: string;
      clientId: string | null;
    };
  };
  _count?: {
    devices: number;
    floatingPoints: number;
  };
}

export interface DeviceTemplateItem {
  id: string;
  slug: string;
  manufacturer: string;
  model: string;
  category: string;
  uHeight: number;
  isDesktop: boolean;
  rackMountTray: boolean;
  source: 'CUSTOM' | 'NETBOX';
  status: 'PENDIENTE' | 'APROBADA';
  specJson: DeviceTemplateSpec;
}

export interface RackDeviceItem {
  id: string;
  rackId: string;
  templateId: string | null;
  label: string;
  brand: string;
  model: string;
  category: string;
  serial: string | null;
  mgmtIp: string | null;
  uStart: number;
  uHeight: number;
  rackMountTray: boolean;
  customSpecJson: DeviceTemplateSpec | null;
  portStatesJson: PortStatesMap;
  notes: string | null;
  template?: DeviceTemplateItem | null;
}

export interface RackConnectionItem {
  id: string;
  srcDeviceId: string;
  srcPortId: string;
  dstType: RackDestinationType;
  dstDeviceId: string | null;
  dstPortId: string | null;
  dstExternalCategory: string | null;
  dstLabel: string;
  dstPhysicalLocation: string | null;
  patchColor: string;
  cableType: string;
  vlan: string | null;
  poe: boolean;
  notes: string | null;
  srcDevice?: { id: string; label: string; rackId: string };
  dstDevice?: { id: string; label: string; rackId: string } | null;
}

export interface RackFloatingPointItem {
  id: string;
  rackId: string;
  label: string;
  category: string;
  physicalLocation: string | null;
  cableColor: string | null;
  cableType: string | null;
  status: RackFloatingStatus;
  notes: string | null;
}

export interface RackDetailItem extends RackSummaryItem {
  activity?: { id: string; title: string; status: string } | null;
  devices: RackDeviceItem[];
  connections: RackConnectionItem[];
  floatingPoints: RackFloatingPointItem[];
}

export interface TrashRackItem {
  id: string;
  code: string;
  name: string;
  totalU: number;
  deletedAt: string;
  location?: {
    id: string;
    name: string;
    company?: { id: string; name: string };
  };
  _count?: { devices: number; floatingPoints: number };
}

export interface TrashDeviceItem {
  id: string;
  label: string;
  brand: string;
  model: string;
  uStart: number;
  uHeight: number;
  deletedAt: string;
  rack?: {
    id: string;
    code: string;
    name: string;
    locationId: string;
  };
}

export interface RackMapTrashResponse {
  racks: TrashRackItem[];
  devices: TrashDeviceItem[];
}
