import { NETBOX_CATALOG_INDEX, buildNetboxSpec } from './netboxCatalog';
import type {
  DeviceTemplateItem,
  DeviceTemplateSpec,
  PortStatesMap,
  PortSurveyStatus,
  RackCompanyItem,
  RackConnectionItem,
  RackDestinationType,
  RackDetailItem,
  RackDeviceItem,
  RackFloatingPointItem,
  RackFloatingStatus,
  RackLocationItem,
  RackMapTrashResponse,
  RackStatus,
  RackSummaryItem,
  SertiAppClientOption,
} from './rackmap.types';

export interface SertiAppActivityOption {
  id: string;
  title: string;
  status: string;
  location: string;
}

interface DemoRackItem extends RackSummaryItem {
  deletedAt?: string | null;
}

interface DemoDeviceItem extends RackDeviceItem {
  deletedAt?: string | null;
}

interface DemoRackMapStore {
  companies: RackCompanyItem[];
  locations: RackLocationItem[];
  racks: DemoRackItem[];
  templates: DeviceTemplateItem[];
  devices: DemoDeviceItem[];
  connections: RackConnectionItem[];
  floatingPoints: RackFloatingPointItem[];
}

const STORAGE_KEY = 'sertiapp.demo.rackmap.v1';

const DEMO_CLIENTS: SertiAppClientOption[] = [
  { id: 'cli-sertic-01', name: 'Cliente Corporativo SERTIC', taxId: '900123456-1' },
  { id: 'cli-clinica-02', name: 'Clínica Central Demo', taxId: '800456789-2' },
];

const DEMO_ACTIVITIES: SertiAppActivityOption[] = [
  {
    id: 'act-demo-01',
    title: 'Peinado y certificación MDF Principal',
    status: 'EN_PROGRESO',
    location: 'Sede Principal · Piso 1',
  },
  {
    id: 'act-demo-02',
    title: 'Mantenimiento preventivo Switch Core',
    status: 'PENDIENTE',
    location: 'Sede Principal · Piso 3',
  },
];

function uid(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function createInitialStore(): DemoRackMapStore {
  const fg60fEntry = NETBOX_CATALOG_INDEX.find((n) => n.slug === 'fortinet-fortigate-60f')!;
  const fg60fSpec = buildNetboxSpec(fg60fEntry);
  const c9300Entry = NETBOX_CATALOG_INDEX.find((n) => n.slug === 'cisco-c9300-48p')!;
  const c9300Spec = buildNetboxSpec(c9300Entry);
  const pp24Entry = NETBOX_CATALOG_INDEX.find((n) => n.slug === 'panduit-patch-panel-24p')!;
  const pp24Spec = buildNetboxSpec(pp24Entry);
  const ontEntry = NETBOX_CATALOG_INDEX.find((n) => n.slug === 'huawei-hg8245h')!;
  const ontSpec = buildNetboxSpec(ontEntry);
  const rtrEntry = NETBOX_CATALOG_INDEX.find((n) => n.slug === 'mikrotik-rb4011igs-rm')!;
  const rtrSpec = buildNetboxSpec(rtrEntry);

  const templates: DeviceTemplateItem[] = [
    {
      id: 'tpl-fg-60f',
      slug: fg60fEntry.slug,
      manufacturer: fg60fEntry.manufacturer,
      model: fg60fEntry.model,
      category: fg60fEntry.category,
      uHeight: fg60fEntry.uHeight,
      isDesktop: fg60fEntry.isDesktop,
      rackMountTray: true,
      source: 'CUSTOM',
      status: 'APROBADA',
      specJson: fg60fSpec,
    },
    {
      id: 'tpl-c9300-48p',
      slug: c9300Entry.slug,
      manufacturer: c9300Entry.manufacturer,
      model: c9300Entry.model,
      category: c9300Entry.category,
      uHeight: c9300Entry.uHeight,
      isDesktop: false,
      rackMountTray: false,
      source: 'CUSTOM',
      status: 'APROBADA',
      specJson: c9300Spec,
    },
    {
      id: 'tpl-pp-24p',
      slug: pp24Entry.slug,
      manufacturer: pp24Entry.manufacturer,
      model: pp24Entry.model,
      category: pp24Entry.category,
      uHeight: pp24Entry.uHeight,
      isDesktop: false,
      rackMountTray: false,
      source: 'CUSTOM',
      status: 'APROBADA',
      specJson: pp24Spec,
    },
    {
      id: 'tpl-huawei-ont',
      slug: ontEntry.slug,
      manufacturer: ontEntry.manufacturer,
      model: ontEntry.model,
      category: ontEntry.category,
      uHeight: ontEntry.uHeight,
      isDesktop: true,
      rackMountTray: false,
      source: 'CUSTOM',
      status: 'APROBADA',
      specJson: ontSpec,
    },
    {
      id: 'tpl-mikrotik-rb4011',
      slug: rtrEntry.slug,
      manufacturer: rtrEntry.manufacturer,
      model: rtrEntry.model,
      category: rtrEntry.category,
      uHeight: rtrEntry.uHeight,
      isDesktop: false,
      rackMountTray: false,
      source: 'CUSTOM',
      status: 'APROBADA',
      specJson: rtrSpec,
    },
  ];

  const companyId = 'comp-sertic-01';
  const locId = 'loc-sede-01';
  const rk1Id = 'rack-rk-01';
  const rk2Id = 'rack-rk-02';

  const fwId = 'dev-fw-01';
  const swId = 'dev-sw-01';
  const ppId = 'dev-pp-01';

  return {
    companies: [
      {
        id: companyId,
        name: 'Cliente Corporativo SERTIC',
        clientId: 'cli-sertic-01',
        notes: 'Cliente principal demo',
        createdById: null,
        client: DEMO_CLIENTS[0],
      },
    ],
    locations: [
      {
        id: locId,
        companyId,
        name: 'Sede Principal',
        address: 'Av. Principal #100',
        floorOrRoom: 'Piso 1 · Cuarto Técnico',
        notes: null,
      },
    ],
    racks: [
      {
        id: rk1Id,
        code: 'RK-01',
        locationId: locId,
        name: 'MDF Principal',
        totalU: 42,
        status: 'COMPLETADO',
        photoBeforeUrl: null,
        photoAfterUrl: null,
        activityId: 'act-demo-01',
        notes: 'Gabinete principal certificado',
        createdById: null,
        version: 1,
      },
      {
        id: rk2Id,
        code: 'RK-02',
        locationId: locId,
        name: 'IDF Piso 3',
        totalU: 24,
        status: 'EN_PROCESO',
        photoBeforeUrl: null,
        photoAfterUrl: null,
        activityId: null,
        notes: 'Pendiente peinado de patch cords',
        createdById: null,
        version: 1,
      },
    ],
    templates,
    devices: [
      {
        id: fwId,
        rackId: rk1Id,
        templateId: 'tpl-fg-60f',
        label: 'FW-EDGE-01',
        brand: 'Fortinet',
        model: 'FortiGate 60F',
        category: 'Firewall',
        serial: 'FG60FTK26001234',
        mgmtIp: '10.20.1.1',
        uStart: 40,
        uHeight: 1,
        rackMountTray: true,
        customSpecJson: null,
        portStatesJson: {
          P01: { status: 'conectado', destination: 'ONT ISP Fibra 1G', patchColor: 'cable-red', vlan: 'WAN' },
          P02: { status: 'conectado', destination: 'SW-CORE-01:SFP1', patchColor: 'cable-black', vlan: 'Trunk' },
          P04: { status: 'revisar', notes: 'Verificar atenuación / enlace intermitente' },
        },
        notes: null,
      },
      {
        id: swId,
        rackId: rk1Id,
        templateId: 'tpl-c9300-48p',
        label: 'SW-CORE-01',
        brand: 'Cisco',
        model: 'Catalyst 9300-48P',
        category: 'Switch',
        serial: 'FCW2418L09A',
        mgmtIp: '10.20.1.10',
        uStart: 38,
        uHeight: 1,
        rackMountTray: false,
        customSpecJson: null,
        portStatesJson: {
          P01: { status: 'conectado', destination: 'PP-01:P01', patchColor: 'cable-blue', vlan: 'VLAN 10' },
          P02: { status: 'conectado', destination: 'CAM-BODEGA-01', patchColor: 'cable-orange', vlan: 'VLAN 30' },
          SFP1: { status: 'conectado', destination: 'FW-EDGE-01:P02', patchColor: 'cable-black', vlan: 'Trunk' },
        },
        notes: null,
      },
      {
        id: ppId,
        rackId: rk1Id,
        templateId: 'tpl-pp-24p',
        label: 'PP-01',
        brand: 'Panduit',
        model: 'Patch Panel 24P Cat6A',
        category: 'Patch Panel',
        serial: 'PND-883412',
        mgmtIp: null,
        uStart: 36,
        uHeight: 1,
        rackMountTray: false,
        customSpecJson: null,
        portStatesJson: {
          P01: { status: 'conectado', destination: 'SW-CORE-01:P01', patchColor: 'cable-blue', vlan: 'VLAN 10' },
        },
        notes: null,
      },
    ],
    connections: [
      {
        id: 'conn-01',
        srcDeviceId: swId,
        srcPortId: 'P01',
        dstType: 'INTRA_RACK',
        dstDeviceId: ppId,
        dstPortId: 'P01',
        dstExternalCategory: null,
        dstLabel: 'PP-01:P01',
        dstPhysicalLocation: null,
        patchColor: 'cable-blue',
        cableType: 'Cat6A UTP',
        vlan: 'VLAN 10 · Datos',
        poe: false,
        notes: 'Carril izquierdo',
      },
      {
        id: 'conn-02',
        srcDeviceId: fwId,
        srcPortId: 'P01',
        dstType: 'EXTERNAL_DEVICE',
        dstDeviceId: null,
        dstPortId: null,
        dstExternalCategory: 'ISP / ONT',
        dstLabel: 'ONT ISP Fibra 1G',
        dstPhysicalLocation: 'Acometida Principal',
        patchColor: 'cable-red',
        cableType: 'Cat6A UTP',
        vlan: 'WAN Primaria',
        poe: false,
        notes: 'Enlace dedicado',
      },
      {
        id: 'conn-03',
        srcDeviceId: swId,
        srcPortId: 'P02',
        dstType: 'EXTERNAL_DEVICE',
        dstDeviceId: null,
        dstPortId: null,
        dstExternalCategory: 'Cámara IP',
        dstLabel: 'CAM-BODEGA-01',
        dstPhysicalLocation: 'Andén de Carga',
        patchColor: 'cable-orange',
        cableType: 'Cat6 F/UTP',
        vlan: 'VLAN 30 · CCTV',
        poe: true,
        notes: 'PoE+ 15W',
      },
    ],
    floatingPoints: [
      {
        id: 'fp-01',
        rackId: rk1Id,
        label: 'CAM-PARQUEADERO-02',
        category: 'Cámara IP',
        physicalLocation: 'Entrada Vehicular',
        cableColor: 'cable-orange',
        cableType: 'Cat6 F/UTP',
        status: 'SIN_CONECTAR',
        notes: 'Cable tendido sin ponchar en patch panel',
      },
      {
        id: 'fp-02',
        rackId: rk1Id,
        label: 'PUNTO-RECEPCION-SUELTO',
        category: 'Punto Flotante',
        physicalLocation: 'Recepción P1',
        cableColor: 'cable-blue',
        cableType: 'Cat6A UTP',
        status: 'SIN_CONECTAR',
        notes: 'Etiqueta borrosa, probar con fluke',
      },
    ],
  };
}

function readStore(): DemoRackMapStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DemoRackMapStore;
  } catch {
    // ignore parse error
  }
  const seeded = createInitialStore();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
  return seeded;
}

function writeStore(store: DemoRackMapStore): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

export const rackmapApi = {
  async listSertiAppClients(): Promise<SertiAppClientOption[]> {
    return DEMO_CLIENTS;
  },

  async listCompanies(): Promise<RackCompanyItem[]> {
    const s = readStore();
    return s.companies.map((c) => ({
      ...c,
      client: DEMO_CLIENTS.find((cl) => cl.id === c.clientId) ?? null,
      _count: { locations: s.locations.filter((l) => l.companyId === c.id).length },
    }));
  },

  async createCompany(payload: { name: string; clientId?: string | null; notes?: string | null }) {
    const s = readStore();
    const created: RackCompanyItem = {
      id: uid('comp'),
      name: payload.name,
      clientId: payload.clientId ?? null,
      notes: payload.notes ?? null,
      createdById: null,
      client: DEMO_CLIENTS.find((cl) => cl.id === payload.clientId) ?? null,
    };
    s.companies.push(created);
    writeStore(s);
    return created;
  },

  async updateCompany(
    id: string,
    payload: { name?: string; clientId?: string | null; notes?: string | null },
  ) {
    const s = readStore();
    const idx = s.companies.findIndex((c) => c.id === id);
    if (idx < 0) throw new Error('Empresa no encontrada.');
    s.companies[idx] = {
      ...s.companies[idx],
      ...(payload.name !== undefined ? { name: payload.name } : {}),
      ...(payload.clientId !== undefined ? { clientId: payload.clientId } : {}),
      ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
      client: DEMO_CLIENTS.find((cl) => cl.id === (payload.clientId ?? s.companies[idx].clientId)) ?? null,
    };
    writeStore(s);
    return s.companies[idx];
  },

  async deleteCompany(id: string) {
    const s = readStore();
    const locIds = new Set(s.locations.filter((l) => l.companyId === id).map((l) => l.id));
    const rackIds = new Set(s.racks.filter((r) => locIds.has(r.locationId)).map((r) => r.id));
    s.companies = s.companies.filter((c) => c.id !== id);
    s.locations = s.locations.filter((l) => l.companyId !== id);
    s.racks = s.racks.filter((r) => !rackIds.has(r.id));
    s.devices = s.devices.filter((d) => !rackIds.has(d.rackId));
    s.floatingPoints = s.floatingPoints.filter((f) => !rackIds.has(f.rackId));
    writeStore(s);
    return { deleted: true, id };
  },

  async listLocations(companyId?: string): Promise<RackLocationItem[]> {
    const s = readStore();
    return s.locations
      .filter((l) => !companyId || l.companyId === companyId)
      .map((l) => ({
        ...l,
        _count: { racks: s.racks.filter((r) => r.locationId === l.id).length },
      }));
  },

  async createLocation(payload: {
    companyId: string;
    name: string;
    address?: string | null;
    floorOrRoom?: string | null;
    notes?: string | null;
  }) {
    const s = readStore();
    const created: RackLocationItem = {
      id: uid('loc'),
      companyId: payload.companyId,
      name: payload.name,
      address: payload.address ?? null,
      floorOrRoom: payload.floorOrRoom ?? null,
      notes: payload.notes ?? null,
    };
    s.locations.push(created);
    writeStore(s);
    return created;
  },

  async updateLocation(
    id: string,
    payload: { name?: string; address?: string | null; floorOrRoom?: string | null; notes?: string | null },
  ) {
    const s = readStore();
    const idx = s.locations.findIndex((l) => l.id === id);
    if (idx < 0) throw new Error('Ubicación no encontrada.');
    s.locations[idx] = { ...s.locations[idx], ...payload };
    writeStore(s);
    return s.locations[idx];
  },

  async deleteLocation(id: string) {
    const s = readStore();
    const rackIds = new Set(s.racks.filter((r) => r.locationId === id).map((r) => r.id));
    s.locations = s.locations.filter((l) => l.id !== id);
    s.racks = s.racks.filter((r) => r.locationId !== id);
    s.devices = s.devices.filter((d) => !rackIds.has(d.rackId));
    s.floatingPoints = s.floatingPoints.filter((f) => !rackIds.has(f.rackId));
    writeStore(s);
    return { deleted: true, id };
  },

  async listRacks(params?: { locationId?: string; companyId?: string; status?: RackStatus }) {
    const s = readStore();
    return s.racks
      .filter((r) => {
        if (r.deletedAt) return false;
        if (params?.locationId && r.locationId !== params.locationId) return false;
        if (params?.status && r.status !== params.status) return false;
        if (params?.companyId) {
          const loc = s.locations.find((l) => l.id === r.locationId);
          if (!loc || loc.companyId !== params.companyId) return false;
        }
        return true;
      })
      .map((r) => ({
        ...r,
        _count: {
          devices: s.devices.filter((d) => d.rackId === r.id && !d.deletedAt).length,
          floatingPoints: s.floatingPoints.filter((f) => f.rackId === r.id).length,
        },
      }));
  },

  async getRackDetail(id: string): Promise<RackDetailItem> {
    const s = readStore();
    const rack = s.racks.find((r) => r.id === id && !r.deletedAt);
    if (!rack) throw new Error('Rack no encontrado.');
    const loc = s.locations.find((l) => l.id === rack.locationId);
    const comp = loc ? s.companies.find((c) => c.id === loc.companyId) : undefined;
    const devices = s.devices
      .filter((d) => d.rackId === id && !d.deletedAt)
      .map((d) => ({
        ...d,
        template: s.templates.find((t) => t.id === d.templateId) ?? null,
      }));
    const devIds = new Set(devices.map((d) => d.id));
    const connections = s.connections
      .filter((c) => devIds.has(c.srcDeviceId) || (c.dstDeviceId && devIds.has(c.dstDeviceId)))
      .map((c) => {
        const srcD = s.devices.find((d) => d.id === c.srcDeviceId);
        const dstD = c.dstDeviceId ? s.devices.find((d) => d.id === c.dstDeviceId) : undefined;
        return {
          ...c,
          srcDevice: srcD ? { id: srcD.id, label: srcD.label, rackId: srcD.rackId } : undefined,
          dstDevice: dstD ? { id: dstD.id, label: dstD.label, rackId: dstD.rackId } : null,
        };
      });
    const floatingPoints = s.floatingPoints.filter((f) => f.rackId === id);
    const activity = rack.activityId
      ? DEMO_ACTIVITIES.find((a) => a.id === rack.activityId) ?? null
      : null;

    return {
      ...rack,
      location: loc
        ? {
            id: loc.id,
            name: loc.name,
            floorOrRoom: loc.floorOrRoom,
            company: comp ? { id: comp.id, name: comp.name, clientId: comp.clientId } : undefined,
          }
        : undefined,
      activity,
      devices,
      connections,
      floatingPoints,
    };
  },

  async createRack(payload: {
    locationId: string;
    code: string;
    name: string;
    totalU: number;
    status?: RackStatus;
    activityId?: string | null;
    notes?: string | null;
  }) {
    const s = readStore();
    const created: RackSummaryItem = {
      id: uid('rack'),
      locationId: payload.locationId,
      code: payload.code,
      name: payload.name,
      totalU: payload.totalU,
      status: payload.status ?? 'PENDIENTE',
      photoBeforeUrl: null,
      photoAfterUrl: null,
      activityId: payload.activityId ?? null,
      notes: payload.notes ?? null,
      createdById: null,
      version: 1,
    };
    s.racks.push(created);
    writeStore(s);
    return created;
  },

  async updateRack(
    id: string,
    payload: {
      code?: string;
      name?: string;
      totalU?: number;
      status?: RackStatus;
      activityId?: string | null;
      notes?: string | null;
      version?: number;
    },
  ) {
    const s = readStore();
    const idx = s.racks.findIndex((r) => r.id === id);
    if (idx < 0) throw new Error('Rack no encontrado.');
    s.racks[idx] = {
      ...s.racks[idx],
      ...payload,
      version: s.racks[idx].version + 1,
    };
    writeStore(s);
    return s.racks[idx];
  },

  async deleteRack(id: string) {
    const s = readStore();
    const idx = s.racks.findIndex((r) => r.id === id);
    if (idx >= 0) {
      s.racks[idx].deletedAt = new Date().toISOString();
      writeStore(s);
    }
    return { deleted: true, id };
  },

  async updateRackPhotos(
    id: string,
    payload: { photoBeforeUrl?: string | null; photoAfterUrl?: string | null },
  ) {
    const s = readStore();
    const idx = s.racks.findIndex((r) => r.id === id);
    if (idx < 0) throw new Error('Rack no encontrado.');
    s.racks[idx] = {
      ...s.racks[idx],
      ...(payload.photoBeforeUrl !== undefined ? { photoBeforeUrl: payload.photoBeforeUrl } : {}),
      ...(payload.photoAfterUrl !== undefined ? { photoAfterUrl: payload.photoAfterUrl } : {}),
      version: s.racks[idx].version + 1,
    };
    writeStore(s);
    return s.racks[idx];
  },

  async listTemplates(q?: string): Promise<DeviceTemplateItem[]> {
    const s = readStore();
    const term = q?.trim().toLowerCase() ?? '';
    return s.templates.filter(
      (t) =>
        !term ||
        t.manufacturer.toLowerCase().includes(term) ||
        t.model.toLowerCase().includes(term) ||
        t.category.toLowerCase().includes(term),
    );
  },

  async createTemplate(payload: {
    slug: string;
    manufacturer: string;
    model: string;
    category: string;
    uHeight: number;
    isDesktop: boolean;
    rackMountTray: boolean;
    source?: 'CUSTOM' | 'NETBOX';
    status?: 'PENDIENTE' | 'APROBADA';
    specJson: DeviceTemplateSpec;
  }): Promise<DeviceTemplateItem> {
    const s = readStore();
    const created: DeviceTemplateItem = {
      id: uid('tpl'),
      slug: payload.slug,
      manufacturer: payload.manufacturer,
      model: payload.model,
      category: payload.category,
      uHeight: payload.uHeight,
      isDesktop: payload.isDesktop,
      rackMountTray: payload.rackMountTray,
      source: payload.source ?? 'CUSTOM',
      status: payload.status ?? 'PENDIENTE',
      specJson: payload.specJson,
    };
    s.templates.push(created);
    writeStore(s);
    return created;
  },

  async updateTemplate(
    id: string,
    payload: Partial<{
      manufacturer: string;
      model: string;
      category: string;
      uHeight: number;
      isDesktop: boolean;
      rackMountTray: boolean;
      status: 'PENDIENTE' | 'APROBADA';
      specJson: DeviceTemplateSpec;
    }>,
  ) {
    const s = readStore();
    const idx = s.templates.findIndex((t) => t.id === id);
    if (idx < 0) throw new Error('Plantilla no encontrada.');
    s.templates[idx] = { ...s.templates[idx], ...payload };
    writeStore(s);
    return s.templates[idx];
  },

  async createDevice(
    rackId: string,
    payload: {
      templateId?: string | null;
      label: string;
      brand: string;
      model: string;
      category: string;
      serial?: string | null;
      mgmtIp?: string | null;
      uStart: number;
      uHeight: number;
      rackMountTray: boolean;
      customSpecJson?: DeviceTemplateSpec | null;
      notes?: string | null;
    },
  ): Promise<RackDeviceItem> {
    const s = readStore();
    const created: RackDeviceItem = {
      id: uid('dev'),
      rackId,
      templateId: payload.templateId ?? null,
      label: payload.label,
      brand: payload.brand,
      model: payload.model,
      category: payload.category,
      serial: payload.serial ?? null,
      mgmtIp: payload.mgmtIp ?? null,
      uStart: payload.uStart,
      uHeight: payload.uHeight,
      rackMountTray: payload.rackMountTray,
      customSpecJson: payload.customSpecJson ?? null,
      portStatesJson: {},
      notes: payload.notes ?? null,
    };
    s.devices.push(created);
    writeStore(s);
    return created;
  },

  async updateDevice(
    id: string,
    payload: Partial<{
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
      notes: string | null;
    }>,
  ) {
    const s = readStore();
    const idx = s.devices.findIndex((d) => d.id === id);
    if (idx < 0) throw new Error('Equipo no encontrado.');
    s.devices[idx] = { ...s.devices[idx], ...payload };
    writeStore(s);
    return s.devices[idx];
  },

  async updatePortState(
    deviceId: string,
    portId: string,
    payload: {
      status: PortSurveyStatus;
      destination?: string;
      cableLabel?: string;
      patchColor?: string;
      vlan?: string;
      notes?: string;
    },
  ) {
    const s = readStore();
    const idx = s.devices.findIndex((d) => d.id === deviceId);
    if (idx < 0) throw new Error('Equipo no encontrado.');
    const nextMap: PortStatesMap = { ...(s.devices[idx].portStatesJson ?? {}) };
    nextMap[portId] = { ...nextMap[portId], ...payload };
    s.devices[idx].portStatesJson = nextMap;
    writeStore(s);
    return s.devices[idx];
  },

  async deleteDevice(id: string) {
    const s = readStore();
    const idx = s.devices.findIndex((d) => d.id === id);
    if (idx >= 0) {
      s.devices[idx].deletedAt = new Date().toISOString();
      writeStore(s);
    }
    return { deleted: true, id };
  },

  async listConnections(params?: { rackId?: string; deviceId?: string }) {
    const s = readStore();
    const devIds = params?.rackId
      ? new Set(s.devices.filter((d) => d.rackId === params.rackId).map((d) => d.id))
      : null;
    return s.connections.filter((c) => {
      if (params?.deviceId && c.srcDeviceId !== params.deviceId && c.dstDeviceId !== params.deviceId) {
        return false;
      }
      if (devIds && !devIds.has(c.srcDeviceId) && !(c.dstDeviceId && devIds.has(c.dstDeviceId))) {
        return false;
      }
      return true;
    });
  },

  async createConnection(payload: {
    srcDeviceId: string;
    srcPortId: string;
    dstType: RackDestinationType;
    dstDeviceId?: string | null;
    dstPortId?: string | null;
    dstExternalCategory?: string | null;
    dstLabel: string;
    dstPhysicalLocation?: string | null;
    patchColor: string;
    cableType: string;
    vlan?: string | null;
    poe?: boolean;
    notes?: string | null;
  }): Promise<RackConnectionItem> {
    const s = readStore();
    const conn: RackConnectionItem = {
      id: uid('conn'),
      srcDeviceId: payload.srcDeviceId,
      srcPortId: payload.srcPortId,
      dstType: payload.dstType,
      dstDeviceId: payload.dstDeviceId ?? null,
      dstPortId: payload.dstPortId ?? null,
      dstExternalCategory: payload.dstExternalCategory ?? null,
      dstLabel: payload.dstLabel,
      dstPhysicalLocation: payload.dstPhysicalLocation ?? null,
      patchColor: payload.patchColor,
      cableType: payload.cableType,
      vlan: payload.vlan ?? null,
      poe: Boolean(payload.poe),
      notes: payload.notes ?? null,
    };
    s.connections.unshift(conn);

    const srcDev = s.devices.find((d) => d.id === payload.srcDeviceId);
    if (srcDev) {
      srcDev.portStatesJson = {
        ...srcDev.portStatesJson,
        [payload.srcPortId]: {
          status: 'conectado',
          destination: payload.dstLabel,
          patchColor: payload.patchColor,
          vlan: payload.vlan ?? undefined,
          connectionId: conn.id,
        },
      };
    }

    if (payload.dstDeviceId && payload.dstPortId) {
      const dstDev = s.devices.find((d) => d.id === payload.dstDeviceId);
      if (dstDev && srcDev) {
        dstDev.portStatesJson = {
          ...dstDev.portStatesJson,
          [payload.dstPortId]: {
            status: 'conectado',
            destination: `${srcDev.label}:${payload.srcPortId}`,
            patchColor: payload.patchColor,
            vlan: payload.vlan ?? undefined,
            connectionId: conn.id,
          },
        };
      }
    }

    writeStore(s);
    return conn;
  },

  async deleteConnection(id: string) {
    const s = readStore();
    const conn = s.connections.find((c) => c.id === id);
    if (conn) {
      const srcDev = s.devices.find((d) => d.id === conn.srcDeviceId);
      if (srcDev && srcDev.portStatesJson[conn.srcPortId]) {
        delete srcDev.portStatesJson[conn.srcPortId];
      }
      if (conn.dstDeviceId && conn.dstPortId) {
        const dstDev = s.devices.find((d) => d.id === conn.dstDeviceId);
        if (dstDev && dstDev.portStatesJson[conn.dstPortId]) {
          delete dstDev.portStatesJson[conn.dstPortId];
        }
      }
    }
    s.connections = s.connections.filter((c) => c.id !== id);
    writeStore(s);
    return { deleted: true, id };
  },

  async listFloatingPoints(rackId: string) {
    const s = readStore();
    return s.floatingPoints.filter((f) => f.rackId === rackId);
  },

  async createFloatingPoint(
    rackId: string,
    payload: {
      label: string;
      category?: string;
      physicalLocation?: string | null;
      cableColor?: string | null;
      cableType?: string | null;
      status?: RackFloatingStatus;
      notes?: string | null;
    },
  ): Promise<RackFloatingPointItem> {
    const s = readStore();
    const created: RackFloatingPointItem = {
      id: uid('fp'),
      rackId,
      label: payload.label,
      category: payload.category ?? 'Punto Flotante',
      physicalLocation: payload.physicalLocation ?? null,
      cableColor: payload.cableColor ?? null,
      cableType: payload.cableType ?? null,
      status: payload.status ?? 'SIN_CONECTAR',
      notes: payload.notes ?? null,
    };
    s.floatingPoints.unshift(created);
    writeStore(s);
    return created;
  },

  async updateFloatingPoint(
    id: string,
    payload: Partial<{
      label: string;
      category: string;
      physicalLocation: string | null;
      cableColor: string | null;
      cableType: string | null;
      status: RackFloatingStatus;
      notes: string | null;
    }>,
  ) {
    const s = readStore();
    const idx = s.floatingPoints.findIndex((f) => f.id === id);
    if (idx < 0) throw new Error('Punto flotante no encontrado.');
    s.floatingPoints[idx] = { ...s.floatingPoints[idx], ...payload };
    writeStore(s);
    return s.floatingPoints[idx];
  },

  async deleteFloatingPoint(id: string) {
    const s = readStore();
    s.floatingPoints = s.floatingPoints.filter((f) => f.id !== id);
    writeStore(s);
    return { deleted: true, id };
  },

  async patchFloatingPoint(
    id: string,
    payload: {
      srcDeviceId: string;
      srcPortId: string;
      dstType?: 'FLOATING_POINT' | 'EXTERNAL_DEVICE';
      patchColor?: string;
      cableType?: string;
      vlan?: string | null;
      poe?: boolean;
      notes?: string | null;
    },
  ) {
    const s = readStore();
    const fp = s.floatingPoints.find((f) => f.id === id);
    if (!fp) throw new Error('Punto flotante no encontrado.');
    const connection = await this.createConnection({
      srcDeviceId: payload.srcDeviceId,
      srcPortId: payload.srcPortId,
      dstType: payload.dstType ?? 'FLOATING_POINT',
      dstExternalCategory: fp.category,
      dstLabel: fp.label,
      dstPhysicalLocation: fp.physicalLocation,
      patchColor: payload.patchColor ?? fp.cableColor ?? 'cable-blue',
      cableType: payload.cableType ?? fp.cableType ?? 'Cat6A UTP',
      vlan: payload.vlan ?? null,
      poe: payload.poe ?? false,
      notes: payload.notes ?? fp.notes ?? null,
    });

    const freshStore = readStore();
    const idx = freshStore.floatingPoints.findIndex((f) => f.id === id);
    if (idx >= 0) {
      freshStore.floatingPoints[idx].status = 'PARCHEADO';
      writeStore(freshStore);
    }
    return { connection, floatingPoint: freshStore.floatingPoints[idx] ?? fp };
  },

  async listTrash(locationId?: string): Promise<RackMapTrashResponse> {
    const s = readStore();
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const racks = s.racks
      .filter((r) => {
        if (!r.deletedAt) return false;
        if (new Date(r.deletedAt).getTime() < cutoff) return false;
        if (locationId && r.locationId !== locationId) return false;
        return true;
      })
      .map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        totalU: r.totalU,
        deletedAt: r.deletedAt!,
        _count: {
          devices: s.devices.filter((d) => d.rackId === r.id).length,
          floatingPoints: s.floatingPoints.filter((f) => f.rackId === r.id).length,
        },
      }));

    const devices = s.devices
      .filter((d) => {
        if (!d.deletedAt) return false;
        if (new Date(d.deletedAt).getTime() < cutoff) return false;
        const parent = s.racks.find((r) => r.id === d.rackId);
        if (!parent || parent.deletedAt) return false;
        if (locationId && parent.locationId !== locationId) return false;
        return true;
      })
      .map((d) => {
        const parent = s.racks.find((r) => r.id === d.rackId);
        return {
          id: d.id,
          label: d.label,
          brand: d.brand,
          model: d.model,
          uStart: d.uStart,
          uHeight: d.uHeight,
          deletedAt: d.deletedAt!,
          rack: parent
            ? { id: parent.id, code: parent.code, name: parent.name, locationId: parent.locationId }
            : undefined,
        };
      });

    return { racks, devices };
  },

  async restoreRack(id: string): Promise<RackSummaryItem> {
    const s = readStore();
    const idx = s.racks.findIndex((r) => r.id === id);
    if (idx < 0) throw new Error('Rack no encontrado.');
    s.racks[idx].deletedAt = null;
    writeStore(s);
    return s.racks[idx];
  },

  async restoreDevice(id: string): Promise<RackDeviceItem> {
    const s = readStore();
    const idx = s.devices.findIndex((d) => d.id === id);
    if (idx < 0) throw new Error('Equipo no encontrado.');
    s.devices[idx].deletedAt = null;
    writeStore(s);
    return s.devices[idx];
  },

  async listActivities(): Promise<SertiAppActivityOption[]> {
    return DEMO_ACTIVITIES;
  },
};
