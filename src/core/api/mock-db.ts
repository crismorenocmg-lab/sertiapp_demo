import type { SessionUser, UserRole } from '../storage/offline-session';
import type {
  ActivityStatus,
  ChecklistItem,
  RequestPriority,
} from '../../modules/activities/activities.types';
import type { RequestStatus } from '../../modules/requests/requests.types';
import type {
  ActSource,
  ActType,
  EmailDeliveryStatus,
} from '../../modules/service-reports/service-reports.types';
import type { TaskStatus } from '../../modules/tasks/tasks.types';
import type {
  EquipmentEventType,
  EquipmentStatus,
} from '../../modules/equipment/equipment.types';

export const DEMO_DB_STORAGE_KEY = 'sertiapp.demo.db.v1';

export interface DemoClientRecord {
  id: string;
  name: string;
  taxId: string | null;
  contactEmail: string;
  contactPhone: string | null;
  address: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DemoUserRecord {
  id: string;
  email: string;
  password: string;
  fullName: string;
  phone: string | null;
  documentId: string | null;
  role: UserRole;
  isActive: boolean;
  clientId: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoServiceCatalogRecord {
  id: string;
  code: string;
  name: string;
  description: string | null;
  estimatedMinutes: number;
  defaultChecklist: ChecklistItem[];
  isActive: boolean;
}

export interface DemoServiceRequestRecord {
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
}

export interface DemoTemporaryTechnicianRecord {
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

export interface DemoExternalActRecord {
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
}

export interface DemoActivityRecord {
  id: string;
  clientUuid: string | null;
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
  lastSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoServiceReportRecord {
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
}

export interface DemoEquipmentEventRecord {
  id: string;
  equipmentId: string;
  type: EquipmentEventType;
  title: string;
  description: string | null;
  eventDate: string;
  createdById: string | null;
  createdAt: string;
}

export interface DemoEquipmentRecord {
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
  events: DemoEquipmentEventRecord[];
}

export interface DemoTaskRecord {
  id: string;
  title: string;
  description: string | null;
  dueDate: string; // YYYY-MM-DD
  priority: RequestPriority;
  status: TaskStatus;
  isShared: boolean;
  clientId: string | null;
  createdById: string;
  completedById: string | null;
  completedAt: string | null;
  assigneeIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DemoDatabase {
  users: DemoUserRecord[];
  clients: DemoClientRecord[];
  catalog: DemoServiceCatalogRecord[];
  requests: DemoServiceRequestRecord[];
  activities: DemoActivityRecord[];
  temporaryTechnicians: DemoTemporaryTechnicianRecord[];
  reports: DemoServiceReportRecord[];
  externalActs: DemoExternalActRecord[];
  tasks: DemoTaskRecord[];
  equipment: DemoEquipmentRecord[];
  nextReportSeq: number;
  nextExternalActSeq: number;
}

const SAMPLE_SIGNATURE_SVG_CLIENT =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="110" viewBox="0 0 320 110">
      <path d="M25,75 C55,25 75,85 110,45 C135,20 150,80 185,50 C210,30 245,70 295,40" fill="none" stroke="#10303B" stroke-width="3.2" stroke-linecap="round"/>
      <text x="160" y="100" font-family="sans-serif" font-size="11" fill="#5A717A" text-anchor="middle">Firma Digital Cliente (Demo)</text>
    </svg>`,
  );

const SAMPLE_SIGNATURE_SVG_TECH =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="110" viewBox="0 0 320 110">
      <path d="M35,65 Q75,15 115,65 T195,55 T285,45" fill="none" stroke="#1E5E74" stroke-width="3.2" stroke-linecap="round"/>
      <text x="160" y="100" font-family="sans-serif" font-size="11" fill="#5A717A" text-anchor="middle">Firma Digital Técnico (Demo)</text>
    </svg>`,
  );

function isoOffsetHours(hoursFromNow: number, durationMinutes = 0): string {
  const base = new Date();
  base.setMinutes(0, 0, 0);
  base.setTime(base.getTime() + hoursFromNow * 60 * 60 * 1000 + durationMinutes * 60 * 1000);
  return base.toISOString();
}

function isoOffsetDays(daysFromToday: number): string {
  const base = new Date();
  base.setHours(9, 0, 0, 0);
  base.setDate(base.getDate() + daysFromToday);
  return base.toISOString();
}

function weekDayIso(dayIndexFromMonday: number, hour: number, minute = 0): string {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = base.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  base.setDate(base.getDate() + diff + dayIndexFromMonday);
  base.setHours(hour, minute, 0, 0);
  return base.toISOString();
}

function dayKeyOffset(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function createSeedTasks(nowIso: string): DemoTaskRecord[] {
  return [
    {
      id: 'task-demo-01',
      title: 'Entregar informe fotográfico Rack Piso 3',
      description: 'Subir evidencias y confirmar recibido con el líder operativo.',
      dueDate: dayKeyOffset(-2),
      priority: 'ALTA',
      status: 'PENDIENTE',
      isShared: false,
      clientId: 'cli-clinica-03',
      createdById: 'usr-lider-01',
      completedById: null,
      completedAt: null,
      assigneeIds: ['usr-tec-01'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'task-demo-02',
      title: 'Alistar patch cords y etiquetas para visita semanal',
      description: 'Tarea compartida de alistamiento en bodega antes de salida a campo.',
      dueDate: dayKeyOffset(0),
      priority: 'MEDIA',
      status: 'PENDIENTE',
      isShared: true,
      clientId: null,
      createdById: 'usr-lider-01',
      completedById: null,
      completedAt: null,
      assigneeIds: ['usr-lider-01', 'usr-tec-01', 'usr-tec-02'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'task-demo-03',
      title: 'Revisar inventario de herramientas prestadas',
      description: 'Validar devolución de certificador Fluke y ponchadora.',
      dueDate: dayKeyOffset(1),
      priority: 'BAJA',
      status: 'PENDIENTE',
      isShared: false,
      clientId: null,
      createdById: 'usr-lider-01',
      completedById: null,
      completedAt: null,
      assigneeIds: ['usr-lider-01'],
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

function createSeedTempTechnicians(nowIso: string): DemoTemporaryTechnicianRecord[] {
  return [
    {
      id: 'temp-demo-01',
      fullName: 'Carlos Méndez',
      phone: '+57 315 800 1122',
      documentId: '1018456789',
      contractorCompany: 'Redes & Cableado Andino',
      specialty: 'Cableado estructurado y fibra',
      notes: 'Apoyo contratista para tendido de cableado y certificación.',
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

function createSeedExternalActs(nowIso: string): DemoExternalActRecord[] {
  return [
    {
      id: 'ext-demo-01',
      externalAppId: null,
      actNumber: 'ACT-SRV-001',
      actType: 'SERVICIO',
      source: 'MANUAL',
      clientId: 'cli-sertic-01',
      clientName: 'Cliente Corporativo SERTIC',
      activityId: null,
      representedCompany: 'SERTIC',
      location: 'Sede Principal - Rack Principal',
      performedAt: isoOffsetDays(-2),
      technicianName: 'Técnico de Campo SERTIC',
      clientSignerName: 'Ana Torres',
      clientSignerDoc: '52987654',
      summary: 'Mantenimiento preventivo a switch troncal y verificación de UPS.',
      plainTextContent:
        'Se realizó inspección física de gabinete principal, limpieza de filtros de aire y verificación de parámetros de voltaje en UPS. Los enlaces troncales SFP operan con normalidad sin errores CRC.\n\nRecomendación: programar limpieza de ventiladores en 90 días.',
      structuredData: null,
      driveFileUrl: 'https://drive.google.com/drive/folders/ejemplo-actas-servicio',
      driveFolderUrl: 'https://drive.google.com/drive/folders/ejemplo-fotos-servicio',
      createdById: 'usr-lider-01',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'ext-demo-02',
      externalAppId: 'mobile-demo-ent-001',
      actNumber: 'ACT-ENT-001',
      actType: 'ENTREGA',
      source: 'MOBILE_APP',
      clientId: 'cli-clinica-03',
      clientName: 'Clínica Médica San Rafael',
      activityId: null,
      representedCompany: 'Aliado Tecnológico Norte',
      location: 'Av. Las Américas #45-20 - Torre B Piso 4',
      performedAt: isoOffsetDays(-5),
      technicianName: 'Carlos Méndez',
      clientSignerName: 'Dr. Ricardo Peña',
      clientSignerDoc: '79456123',
      summary: 'Entrega de 2 Access Points UniFi U6 Pro y patch cords Cat6A.',
      plainTextContent:
        'Se hace entrega formal de 2 unidades Ubiquiti UniFi U6 Pro (seriales AP-U6-01, AP-U6-02), 2 inyectores PoE+ y 4 patch cords Cat6A certificados de 2 metros en perfecto estado operativo.\n\nEl cliente verifica seriales y recibe a satisfacción.',
      structuredData: null,
      driveFileUrl: 'https://drive.google.com/drive/folders/ejemplo-actas-entrega',
      driveFolderUrl: null,
      createdById: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

function createSeedExtraWeeklyActivities(nowIso: string): DemoActivityRecord[] {
  const baseChk: ChecklistItem[] = [
    { id: 'chk-1', label: 'Verificación inicial en sitio', required: true, completed: false },
    { id: 'chk-2', label: 'Ejecución y pruebas', required: true, completed: false },
  ];
  return [
    // Conflicto en distinto sitio (Lunes 08:00-10:30 vs 09:00-11:30 -> usr-tec-01)
    {
      id: 'act-demo-conflict-a',
      clientUuid: 'uuid-act-ca',
      requestId: null,
      clientId: 'cli-sertic-01',
      technicianId: 'usr-tec-01',
      temporaryTechnicianId: null,
      createdById: 'usr-lider-01',
      serviceId: 'srv-prev-01',
      representedCompany: 'SERTIC',
      suggestedEquipment: ['Sopladora', 'Multímetro', 'Kit destornilladores'],
      title: 'Mantenimiento preventivo UPS Principal',
      description: 'Medición de baterías y limpieza de gabinete.',
      location: 'Sede Principal - Cuarto UPS',
      priority: 'ALTA',
      status: 'PENDIENTE',
      scheduledStart: weekDayIso(0, 8, 0),
      scheduledEnd: weekDayIso(0, 12, 0),
      startedAt: null,
      completedAt: null,
      technicalNotes: null,
      checklist: baseChk,
      version: 1,
      lastSyncedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'act-demo-conflict-b',
      clientUuid: 'uuid-act-cb',
      requestId: null,
      clientId: 'cli-logistica-02',
      technicianId: 'usr-tec-01',
      temporaryTechnicianId: null,
      createdById: 'usr-lider-01',
      serviceId: 'srv-corr-01',
      representedCompany: 'SERTIC',
      suggestedEquipment: ['Tester de red', 'Cable consola', 'Patch cords Cat6A'],
      title: 'Soporte enlace fibra Bodega 14',
      description: 'Diagnóstico de pérdida de paquetes en puerto SFP.',
      location: 'Parque Industrial Norte - Bodega 14',
      priority: 'URGENTE',
      status: 'PENDIENTE',
      scheduledStart: weekDayIso(0, 10, 0),
      scheduledEnd: weekDayIso(0, 16, 0),
      startedAt: null,
      completedAt: null,
      technicalNotes: null,
      checklist: baseChk,
      version: 1,
      lastSyncedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    // Excepción mismo sitio ≤ 60 min (Martes 08:00-14:00 vs 09:00-09:45 -> usr-tec-01)
    {
      id: 'act-demo-exc-a',
      clientUuid: 'uuid-act-ea',
      requestId: null,
      clientId: 'cli-clinica-03',
      technicianId: 'usr-tec-01',
      temporaryTechnicianId: null,
      createdById: 'usr-lider-01',
      serviceId: 'srv-red-01',
      representedCompany: 'Aliado Tecnológico Norte',
      suggestedEquipment: ['Ponchadora RJ45', 'Tester de red', 'Etiquetadora'],
      title: 'Peinado y etiquetado Rack Torre B',
      description: 'Organización de cableado horizontal y etiquetado ANSI.',
      location: 'Av. Las Américas #45-20 - Torre B Piso 4',
      priority: 'MEDIA',
      status: 'PENDIENTE',
      scheduledStart: weekDayIso(1, 8, 0),
      scheduledEnd: weekDayIso(1, 16, 0),
      startedAt: null,
      completedAt: null,
      technicalNotes: null,
      checklist: baseChk,
      version: 1,
      lastSyncedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'act-demo-exc-b',
      clientUuid: 'uuid-act-eb',
      requestId: null,
      clientId: 'cli-clinica-03',
      technicianId: 'usr-tec-01',
      temporaryTechnicianId: null,
      createdById: 'usr-lider-01',
      serviceId: 'srv-prev-01',
      representedCompany: 'Aliado Tecnológico Norte',
      suggestedEquipment: ['Portátil de diagnóstico', 'Cable consola'],
      title: 'Revisión rápida AP Piso 4',
      description: 'Reinicio y verificación de potencia PoE en el mismo sitio.',
      location: 'Av. Las Américas #45-20 - Torre B Piso 4',
      priority: 'BAJA',
      status: 'PENDIENTE',
      scheduledStart: weekDayIso(1, 9, 0),
      scheduledEnd: weekDayIso(1, 9, 45),
      startedAt: null,
      completedAt: null,
      technicalNotes: null,
      checklist: baseChk,
      version: 1,
      lastSyncedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    // Jornadas para superar 42h semanales en usr-tec-01
    {
      id: 'act-demo-wk-wed',
      clientUuid: 'uuid-act-ww',
      requestId: null,
      clientId: 'cli-notaria-04',
      technicianId: 'usr-tec-01',
      temporaryTechnicianId: null,
      createdById: 'usr-lider-01',
      serviceId: 'srv-red-01',
      representedCompany: 'SERTIC',
      suggestedEquipment: ['Escalera', 'Ponchadora RJ45', 'Tester de red'],
      title: 'Instalación puntos de red Archivo Notaría 12',
      description: 'Tendido de 12 puntos Cat6A y certificación.',
      location: 'Calle 50 #7-21',
      priority: 'MEDIA',
      status: 'PENDIENTE',
      scheduledStart: weekDayIso(2, 7, 0),
      scheduledEnd: weekDayIso(2, 16, 0),
      startedAt: null,
      completedAt: null,
      technicalNotes: null,
      checklist: baseChk,
      version: 1,
      lastSyncedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'act-demo-wk-thu',
      clientUuid: 'uuid-act-wt',
      requestId: null,
      clientId: 'cli-lumbre-05',
      technicianId: 'usr-tec-01',
      temporaryTechnicianId: null,
      createdById: 'usr-lider-01',
      serviceId: 'srv-prev-01',
      representedCompany: 'SERTIC',
      suggestedEquipment: ['Sopladora', 'Kit destornilladores'],
      title: 'Mantenimiento estaciones Estudio Lumbre',
      description: 'Limpieza física y revisión de discos.',
      location: 'Calle 8 #45-12',
      priority: 'MEDIA',
      status: 'PENDIENTE',
      scheduledStart: weekDayIso(3, 8, 0),
      scheduledEnd: weekDayIso(3, 17, 0),
      startedAt: null,
      completedAt: null,
      technicalNotes: null,
      checklist: baseChk,
      version: 1,
      lastSyncedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'act-demo-wk-fri',
      clientUuid: 'uuid-act-wf',
      requestId: null,
      clientId: 'cli-sertic-01',
      technicianId: 'usr-tec-01',
      temporaryTechnicianId: null,
      createdById: 'usr-lider-01',
      serviceId: 'srv-corr-01',
      representedCompany: 'SERTIC',
      suggestedEquipment: ['Portátil de diagnóstico', 'Cable consola', 'Multímetro'],
      title: 'Migración switch core Piso 2',
      description: 'Ventana de mantenimiento y respaldo de VLANs.',
      location: 'Sede Principal - Piso 2',
      priority: 'ALTA',
      status: 'PENDIENTE',
      scheduledStart: weekDayIso(4, 8, 0),
      scheduledEnd: weekDayIso(4, 16, 0),
      startedAt: null,
      completedAt: null,
      technicalNotes: null,
      checklist: baseChk,
      version: 1,
      lastSyncedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    // Asignada a técnico temporal
    {
      id: 'act-demo-temp-01',
      clientUuid: 'uuid-act-tmp1',
      requestId: null,
      clientId: 'cli-clinica-03',
      technicianId: null,
      temporaryTechnicianId: 'temp-demo-01',
      createdById: 'usr-lider-01',
      serviceId: 'srv-red-01',
      representedCompany: 'Redes & Cableado Andino',
      suggestedEquipment: ['Escalera', 'Ponchadora RJ45', 'Etiquetadora'],
      title: 'Tendido de fibra troncal Torre A → Torre B',
      description: 'Apoyo externo contratista para canalización y fusión.',
      location: 'Av. Las Américas #45-20 - Torre A/B',
      priority: 'ALTA',
      status: 'PENDIENTE',
      scheduledStart: weekDayIso(3, 8, 0),
      scheduledEnd: weekDayIso(3, 14, 0),
      startedAt: null,
      completedAt: null,
      technicalNotes: null,
      checklist: baseChk,
      version: 1,
      lastSyncedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    // Sin asignar (bandeja líder operativo)
    {
      id: 'act-demo-unassigned-01',
      clientUuid: 'uuid-act-un1',
      requestId: null,
      clientId: 'cli-notaria-04',
      technicianId: null,
      temporaryTechnicianId: null,
      createdById: 'usr-lider-01',
      serviceId: 'srv-prev-01',
      representedCompany: 'SERTIC',
      suggestedEquipment: ['Multímetro', 'Sopladora'],
      title: 'Revisión urgente UPS de caja principal',
      description: 'Pendiente por asignar técnico según disponibilidad semanal.',
      location: 'Calle 50 #7-21',
      priority: 'ALTA',
      status: 'PENDIENTE',
      scheduledStart: weekDayIso(4, 10, 0),
      scheduledEnd: weekDayIso(4, 12, 0),
      startedAt: null,
      completedAt: null,
      technicalNotes: null,
      checklist: baseChk,
      version: 1,
      lastSyncedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

function buildExtraEquipmentClients(nowIso: string): DemoClientRecord[] {
  return [
    {
      id: 'cli-notaria-04',
      name: 'Notaría 12',
      taxId: '900456789-2',
      contactEmail: 'administracion@notaria12.co',
      contactPhone: '+57 312 444 5500',
      address: 'Calle 50 #7-21',
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'cli-lumbre-05',
      name: 'Estudio Lumbre',
      taxId: '901234567-8',
      contactEmail: 'operaciones@estudiolumbre.co',
      contactPhone: '+57 314 777 8899',
      address: 'Calle 8 #45-12',
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

function createSeedEquipment(nowIso: string): DemoEquipmentRecord[] {
  const makeEvent = (
    equipmentId: string,
    idx: number,
    offsetDays: number,
    title: string,
    type: EquipmentEventType,
    description: string | null = null,
  ): DemoEquipmentEventRecord => ({
    id: `ev-${equipmentId}-${idx}`,
    equipmentId,
    type,
    title,
    description,
    eventDate: isoOffsetDays(offsetDays),
    createdById: 'usr-admin-01',
    createdAt: nowIso,
  });

  return [
    {
      id: 'eq-demo-01',
      name: 'Servidor Dell R740',
      serialNumber: 'SRV-0412',
      category: 'Servidores',
      brand: 'Dell',
      model: 'PowerEdge R740',
      status: 'ALQUILADO',
      clientId: 'cli-clinica-03',
      location: 'Av. Las Américas #45-20 - Torre B Piso 4 · Rack Principal',
      notes: 'Servidor de virtualización principal en contrato de arrendamiento.',
      isActive: true,
      createdAt: isoOffsetDays(-210),
      updatedAt: nowIso,
      events: [
        makeEvent('eq-demo-01', 1, -210, 'Entrega e instalación', 'ENTREGA'),
        makeEvent('eq-demo-01', 2, -120, 'Mantenimiento preventivo', 'MANTENIMIENTO'),
        makeEvent(
          'eq-demo-01',
          3,
          -45,
          'Falla de disco, reemplazado',
          'FALLA',
          'Sustitución en caliente de disco SAS bahía 3 y reconstrucción RAID.',
        ),
        makeEvent('eq-demo-01', 4, 21, 'Mantenimiento programado', 'PROGRAMADO'),
      ],
    },
    {
      id: 'eq-demo-02',
      name: 'UPS APC 3 kVA',
      serialNumber: 'UPS-0107',
      category: 'Energía / UPS',
      brand: 'APC',
      model: 'Smart-UPS SRT 3000VA',
      status: 'ALQUILADO',
      clientId: 'cli-notaria-04',
      location: 'Calle 50 #7-21 · Cuarto Técnico',
      notes: 'Respaldo eléctrico de estación de servidores y cajas.',
      isActive: true,
      createdAt: isoOffsetDays(-300),
      updatedAt: nowIso,
      events: [
        makeEvent('eq-demo-02', 1, -300, 'Entrega e instalación', 'ENTREGA'),
        makeEvent('eq-demo-02', 2, -150, 'Cambio de baterías', 'MANTENIMIENTO'),
        makeEvent('eq-demo-02', 3, 40, 'Mantenimiento programado', 'PROGRAMADO'),
      ],
    },
    {
      id: 'eq-demo-03',
      name: 'Portátil Lenovo T14',
      serialNumber: 'PT-0238',
      category: 'Cómputo',
      brand: 'Lenovo',
      model: 'ThinkPad T14 Gen 4',
      status: 'ALQUILADO',
      clientId: 'cli-lumbre-05',
      location: 'Calle 8 #45-12 · Dirección Operativa',
      notes: 'Equipo asignado a coordinación operativa.',
      isActive: true,
      createdAt: isoOffsetDays(-90),
      updatedAt: nowIso,
      events: [
        makeEvent('eq-demo-03', 1, -90, 'Entrega al cliente', 'ENTREGA'),
        makeEvent('eq-demo-03', 2, 90, 'Revisión programada', 'PROGRAMADO'),
      ],
    },
    {
      id: 'eq-demo-04',
      name: 'Switch Cisco Catalyst 9200',
      serialNumber: 'SW-0881',
      category: 'Redes',
      brand: 'Cisco',
      model: 'Catalyst 9200L-24P',
      status: 'ALQUILADO',
      clientId: 'cli-clinica-03',
      location: 'Av. Las Américas #45-20 - Torre B Piso 4 · Rack Piso 3',
      notes: 'Switch PoE+ de distribución troncal.',
      isActive: true,
      createdAt: isoOffsetDays(-140),
      updatedAt: nowIso,
      events: [
        makeEvent('eq-demo-04', 1, -140, 'Entrega e instalación', 'ENTREGA'),
        makeEvent('eq-demo-04', 2, -35, 'Revisión de puertos SFP', 'MANTENIMIENTO'),
        makeEvent('eq-demo-04', 3, 14, 'Mantenimiento programado', 'PROGRAMADO'),
      ],
    },
    {
      id: 'eq-demo-05',
      name: 'UPS Eaton 5 kVA',
      serialNumber: 'UPS-0121',
      category: 'Energía / UPS',
      brand: 'Eaton',
      model: '9PX 5000i',
      status: 'BODEGA',
      clientId: null,
      location: 'En bodega',
      notes: 'Equipo disponible para asignación tras mantenimiento preventivo.',
      isActive: true,
      createdAt: isoOffsetDays(-60),
      updatedAt: nowIso,
      events: [
        makeEvent('eq-demo-05', 1, -60, 'Devolución del cliente', 'ENTREGA'),
        makeEvent('eq-demo-05', 2, -30, 'Mantenimiento y limpieza', 'MANTENIMIENTO'),
      ],
    },
    {
      id: 'eq-demo-06',
      name: 'Firewall FortiGate 60F',
      serialNumber: 'FW-0305',
      category: 'Seguridad / Redes',
      brand: 'Fortinet',
      model: 'FortiGate 60F',
      status: 'ALQUILADO',
      clientId: 'cli-sertic-01',
      location: 'Sede Principal - Data Center',
      notes: 'Firewall perimetral con túneles VPN IPsec activos.',
      isActive: true,
      createdAt: isoOffsetDays(-180),
      updatedAt: nowIso,
      events: [
        makeEvent('eq-demo-06', 1, -180, 'Entrega e instalación en Rack Principal', 'ENTREGA'),
        makeEvent(
          'eq-demo-06',
          2,
          -20,
          'Actualización de firmware y backup de políticas',
          'MANTENIMIENTO',
        ),
        makeEvent('eq-demo-06', 3, 25, 'Mantenimiento preventivo programado', 'PROGRAMADO'),
      ],
    },
  ];
}

export function createInitialDemoDatabase(): DemoDatabase {
  const nowIso = new Date().toISOString();

  const clients: DemoClientRecord[] = [
    {
      id: 'cli-sertic-01',
      name: 'Cliente Corporativo SERTIC',
      taxId: '900123456-1',
      contactEmail: 'contacto@cliente.sertic.lan',
      contactPhone: '+57 300 000 0000',
      address: 'Sede Principal - Oficina Central',
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'cli-logistica-02',
      name: 'Centro Logístico Andino S.A.S.',
      taxId: '901458796-4',
      contactEmail: 'infraestructura@logisticaandina.co',
      contactPhone: '+57 315 440 8899',
      address: 'Parque Industrial Norte - Bodega 14',
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'cli-clinica-03',
      name: 'Clínica Médica San Rafael',
      taxId: '800987654-3',
      contactEmail: 'sistemas@clinicasanrafael.org',
      contactPhone: '+57 310 555 1234',
      address: 'Av. Las Américas #45-20 - Torre B Piso 4',
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ...buildExtraEquipmentClients(nowIso),
  ];

  const users: DemoUserRecord[] = [
    {
      id: 'usr-admin-01',
      email: 'admin@sertic.lan',
      password: 'demo',
      fullName: 'Administrador SERTIAPP',
      phone: '+57 300 111 0001',
      documentId: 'ADM-0001',
      role: 'ADMIN',
      isActive: true,
      clientId: null,
      lastLoginAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'usr-lider-01',
      email: 'lider@sertic.demo',
      password: 'demo',
      fullName: 'Líder Operativo Demo',
      phone: '+57 300 111 0099',
      documentId: 'LID-0001',
      role: 'LIDER_OPERATIVO',
      isActive: true,
      clientId: null,
      lastLoginAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'usr-tec-01',
      email: 'tecnico@sertic.lan',
      password: 'demo',
      fullName: 'Técnico de Campo SERTIC',
      phone: '+57 300 111 0002',
      documentId: 'TEC-0001',
      role: 'TECNICO',
      isActive: true,
      clientId: null,
      lastLoginAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'usr-tec-02',
      email: 'camila.rojas@sertic.lan',
      password: 'demo',
      fullName: 'Camila Rojas (Especialista Redes)',
      phone: '+57 300 222 0044',
      documentId: 'TEC-0002',
      role: 'TECNICO',
      isActive: true,
      clientId: null,
      lastLoginAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'usr-cli-01',
      email: 'cliente@sertic.lan',
      password: 'demo',
      fullName: 'Usuario Cliente Corporativo',
      phone: '+57 300 111 0003',
      documentId: 'CLI-0001',
      role: 'CLIENTE',
      isActive: true,
      clientId: 'cli-sertic-01',
      lastLoginAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const catalog: DemoServiceCatalogRecord[] = [
    {
      id: 'srv-prev-01',
      code: 'MANT-PREV-01',
      name: 'Mantenimiento Preventivo General',
      description: 'Inspección física, limpieza técnica, verificación eléctrica y pruebas operativas.',
      estimatedMinutes: 90,
      defaultChecklist: [
        { id: 'chk-1', label: 'Inspección visual y limpieza general', required: true, completed: false },
        { id: 'chk-2', label: 'Verificación de parámetros eléctricos y red', required: true, completed: false },
        { id: 'chk-3', label: 'Pruebas funcionales con usuario responsable', required: true, completed: false },
      ],
      isActive: true,
    },
    {
      id: 'srv-corr-01',
      code: 'SOP-CORR-01',
      name: 'Soporte Correctivo en Sitio',
      description: 'Diagnóstico de fallas críticas, reemplazo de componentes y restablecimiento operativo.',
      estimatedMinutes: 120,
      defaultChecklist: [
        { id: 'chk-1', label: 'Diagnóstico inicial y aislamiento de falla', required: true, completed: false },
        { id: 'chk-2', label: 'Corrección o sustitución de componente afectado', required: true, completed: false },
        { id: 'chk-3', label: 'Validación de estabilidad post-reparación', required: true, completed: false },
      ],
      isActive: true,
    },
    {
      id: 'srv-red-01',
      code: 'INST-RED-01',
      name: 'Instalación y Certificación de Puntos de Red',
      description: 'Tendido de cableado estructurado, ponchado, etiquetado y certificación de enlaces.',
      estimatedMinutes: 180,
      defaultChecklist: [
        { id: 'chk-1', label: 'Verificación de canalización y etiquetado', required: true, completed: false },
        { id: 'chk-2', label: 'Ponchado y pruebas de continuidad/certificación', required: true, completed: false },
        { id: 'chk-3', label: 'Entrega de mapa de puertos al cliente', required: true, completed: false },
      ],
      isActive: true,
    },
  ];

  const requests: DemoServiceRequestRecord[] = [
    {
      id: 'req-demo-01',
      clientId: 'cli-sertic-01',
      createdById: 'usr-cli-01',
      serviceId: 'srv-prev-01',
      title: 'Revisión preventiva y diagnóstico de UPS en Rack Principal',
      description:
        'Se requiere inspección de baterías, medición de carga térmica y verificación de bypass en UPS principal.',
      priority: 'ALTA',
      location: 'Sede Principal - Cuarto de Comunicaciones',
      suggestedDate: isoOffsetHours(24),
      status: 'PENDIENTE',
      adminNotes: null,
      createdAt: isoOffsetHours(-5),
      updatedAt: isoOffsetHours(-5),
    },
    {
      id: 'req-demo-02',
      clientId: 'cli-logistica-02',
      createdById: 'usr-admin-01',
      serviceId: 'srv-corr-01',
      title: 'Intermitencia en enlace fibra óptica Bodega 14',
      description:
        'Pérdida de paquetes hacia el switch core de despacho. Urgente revisión de transceptores SFP y patch cord.',
      priority: 'URGENTE',
      location: 'Parque Industrial Norte - Bodega 14',
      suggestedDate: isoOffsetHours(4),
      status: 'APROBADA',
      adminNotes: 'Autorizado ingreso inmediato por jefe de planta.',
      createdAt: isoOffsetHours(-3),
      updatedAt: isoOffsetHours(-2),
    },
    {
      id: 'req-demo-03',
      clientId: 'cli-sertic-01',
      createdById: 'usr-cli-01',
      serviceId: 'srv-prev-01',
      title: 'Mantenimiento trimestral de servidores y switches',
      description:
        'Limpieza interna, ajuste de cableado en gabinete de distribución y validación de enlaces troncales.',
      priority: 'MEDIA',
      location: 'Sede Principal - Oficina Central',
      suggestedDate: isoOffsetHours(1),
      status: 'CONVERTIDA',
      adminNotes: 'Aprobada y asignada al técnico de turno para ejecución programada.',
      createdAt: isoOffsetHours(-24),
      updatedAt: isoOffsetHours(-12),
    },
  ];

  const activities: DemoActivityRecord[] = [
    {
      id: 'act-demo-01',
      clientUuid: 'uuid-act-01',
      requestId: 'req-demo-03',
      clientId: 'cli-sertic-01',
      technicianId: 'usr-tec-01',
      temporaryTechnicianId: null,
      createdById: 'usr-admin-01',
      serviceId: 'srv-prev-01',
      representedCompany: 'SERTIC',
      suggestedEquipment: ['Sopladora', 'Kit destornilladores', 'Multímetro'],
      title: 'Mantenimiento trimestral de servidores y switches',
      description:
        'Limpieza interna, ajuste de cableado en gabinete de distribución y validación de enlaces troncales.',
      location: 'Sede Principal - Oficina Central',
      priority: 'MEDIA',
      status: 'EN_PROGRESO',
      scheduledStart: isoOffsetHours(0),
      scheduledEnd: isoOffsetHours(0, 90),
      startedAt: isoOffsetHours(-1),
      completedAt: null,
      technicalNotes: 'Se completó limpieza de rack 1. Verificando voltajes de salida en PDU.',
      checklist: [
        { id: 'chk-1', label: 'Inspección visual y limpieza general', required: true, completed: true },
        { id: 'chk-2', label: 'Verificación de parámetros eléctricos y red', required: true, completed: true },
        { id: 'chk-3', label: 'Pruebas funcionales con usuario responsable', required: true, completed: false },
      ],
      version: 2,
      lastSyncedAt: nowIso,
      createdAt: isoOffsetHours(-12),
      updatedAt: nowIso,
    },
    {
      id: 'act-demo-02',
      clientUuid: 'uuid-act-02',
      requestId: null,
      clientId: 'cli-logistica-02',
      technicianId: 'usr-tec-01',
      temporaryTechnicianId: null,
      createdById: 'usr-admin-01',
      serviceId: 'srv-corr-01',
      representedCompany: 'SERTIC',
      suggestedEquipment: ['Tester de red', 'Patch cords Cat6A', 'Escalera'],
      title: 'Restablecimiento de Access Points Wi-Fi 6 en Zona Picking',
      description:
        'Revisión de inyectores PoE y reconfiguración de canales para terminales portátiles de inventario.',
      location: 'Parque Industrial Norte - Bodega 14',
      priority: 'URGENTE',
      status: 'PENDIENTE',
      scheduledStart: isoOffsetHours(2),
      scheduledEnd: isoOffsetHours(2, 120),
      startedAt: null,
      completedAt: null,
      technicalNotes: null,
      checklist: [
        { id: 'chk-1', label: 'Diagnóstico inicial y aislamiento de falla', required: true, completed: false },
        { id: 'chk-2', label: 'Corrección o sustitución de componente afectado', required: true, completed: false },
        { id: 'chk-3', label: 'Validación de estabilidad post-reparación', required: true, completed: false },
      ],
      version: 1,
      lastSyncedAt: nowIso,
      createdAt: isoOffsetHours(-6),
      updatedAt: isoOffsetHours(-6),
    },
    {
      id: 'act-demo-03',
      clientUuid: 'uuid-act-03',
      requestId: null,
      clientId: 'cli-clinica-03',
      technicianId: 'usr-tec-02',
      temporaryTechnicianId: null,
      createdById: 'usr-admin-01',
      serviceId: 'srv-red-01',
      representedCompany: 'Aliado Tecnológico Norte',
      suggestedEquipment: ['Certificador Fluke', 'Ponchadora RJ45', 'Etiquetadora'],
      title: 'Certificación de 8 puntos de red Categoría 6A en Laboratorio',
      description: 'Ponchado de jacks blindados, escaneo con certificador Fluke y entrega de reporte.',
      location: 'Av. Las Américas #45-20 - Torre B Piso 4',
      priority: 'ALTA',
      status: 'PENDIENTE',
      scheduledStart: isoOffsetHours(26),
      scheduledEnd: isoOffsetHours(26, 180),
      startedAt: null,
      completedAt: null,
      technicalNotes: null,
      checklist: [
        { id: 'chk-1', label: 'Verificación de canalización y etiquetado', required: true, completed: false },
        { id: 'chk-2', label: 'Ponchado y pruebas de continuidad/certificación', required: true, completed: false },
        { id: 'chk-3', label: 'Entrega de mapa de puertos al cliente', required: true, completed: false },
      ],
      version: 1,
      lastSyncedAt: nowIso,
      createdAt: isoOffsetHours(-10),
      updatedAt: isoOffsetHours(-10),
    },
    {
      id: 'act-demo-04',
      clientUuid: 'uuid-act-04',
      requestId: null,
      clientId: 'cli-sertic-01',
      technicianId: 'usr-tec-01',
      temporaryTechnicianId: null,
      createdById: 'usr-admin-01',
      serviceId: 'srv-prev-01',
      representedCompany: 'SERTIC',
      suggestedEquipment: ['Portátil de diagnóstico', 'Cable consola'],
      title: 'Actualización de firmware Firewall Fortigate y backup de políticas',
      description: 'Respaldo de configuración, upgrade a versión estable y verificación de túneles VPN IPsec.',
      location: 'Sede Principal - Data Center',
      priority: 'ALTA',
      status: 'COMPLETADA',
      scheduledStart: isoOffsetHours(-26),
      scheduledEnd: isoOffsetHours(-24),
      startedAt: isoOffsetHours(-26),
      completedAt: isoOffsetHours(-24),
      technicalNotes: 'Todos los túneles IPsec levantaron sin pérdida de paquetes.',
      checklist: [
        { id: 'chk-1', label: 'Inspección visual y limpieza general', required: true, completed: true },
        { id: 'chk-2', label: 'Verificación de parámetros eléctricos y red', required: true, completed: true },
        { id: 'chk-3', label: 'Pruebas funcionales con usuario responsable', required: true, completed: true },
      ],
      version: 3,
      lastSyncedAt: isoOffsetHours(-24),
      createdAt: isoOffsetHours(-48),
      updatedAt: isoOffsetHours(-24),
    },
    ...createSeedExtraWeeklyActivities(nowIso),
  ];

  const reports: DemoServiceReportRecord[] = [
    {
      id: 'rep-demo-01',
      clientUuid: 'uuid-rep-01',
      reportNumber: 'ACTA-2026-0001',
      activityId: 'act-demo-04',
      summary: 'Actualización de firmware Firewall Fortigate y backup de políticas completada con éxito.',
      workPerformed:
        'Se realizó backup completo de políticas de seguridad, actualización de FortiOS a rama recomendada y pruebas de failover en túneles VPN.',
      recommendations: 'Programar revisión mensual de logs de intentos de intrusión en WAN1.',
      technicianSignature: SAMPLE_SIGNATURE_SVG_TECH,
      technicianSignedName: 'Técnico de Campo SERTIC',
      technicianSignedDoc: 'TEC-0001',
      clientSignature: SAMPLE_SIGNATURE_SVG_CLIENT,
      clientSignerName: 'Carlos Mendoza',
      clientSignerDoc: '79.854.321',
      clientSignerRole: 'Coordinador de Infraestructura TI',
      signedAt: isoOffsetHours(-24),
      emailStatus: 'ENVIADO',
      createdAt: isoOffsetHours(-24),
    },
  ];

  return {
    users,
    clients,
    catalog,
    requests,
    activities,
    temporaryTechnicians: createSeedTempTechnicians(nowIso),
    reports,
    externalActs: createSeedExternalActs(nowIso),
    tasks: createSeedTasks(nowIso),
    equipment: createSeedEquipment(nowIso),
    nextReportSeq: 2,
    nextExternalActSeq: 3,
  };
}

export function loadDemoDb(): DemoDatabase {
  if (typeof window === 'undefined') {
    return createInitialDemoDatabase();
  }
  try {
    const raw = window.localStorage.getItem(DEMO_DB_STORAGE_KEY);
    if (!raw) {
      const seeded = createInitialDemoDatabase();
      saveDemoDb(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as DemoDatabase;
    if (!parsed || !Array.isArray(parsed.users) || !Array.isArray(parsed.activities)) {
      const seeded = createInitialDemoDatabase();
      saveDemoDb(seeded);
      return seeded;
    }

    // Migración transparente para sesiones demo previas sin módulo de equipos
    let dirty = false;
    if (!Array.isArray(parsed.equipment)) {
      const nowIso = new Date().toISOString();
      const extraClients = buildExtraEquipmentClients(nowIso);
      for (const extra of extraClients) {
        if (!parsed.clients.some((c) => c.id === extra.id)) {
          parsed.clients.push(extra);
        }
      }
      parsed.equipment = createSeedEquipment(nowIso);
      dirty = true;
    }

    // Migración transparente para rol LIDER_OPERATIVO, técnicos temporales y actas externas
    if (!parsed.users.some((u) => u.email === 'lider@sertic.demo')) {
      const nowIso = new Date().toISOString();
      parsed.users.splice(1, 0, {
        id: 'usr-lider-01',
        email: 'lider@sertic.demo',
        password: 'demo',
        fullName: 'Líder Operativo Demo',
        phone: '+57 300 111 0099',
        documentId: 'LID-0001',
        role: 'LIDER_OPERATIVO',
        isActive: true,
        clientId: null,
        lastLoginAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      dirty = true;
    }

    if (!Array.isArray(parsed.temporaryTechnicians)) {
      parsed.temporaryTechnicians = createSeedTempTechnicians(new Date().toISOString());
      dirty = true;
    }

    if (!Array.isArray(parsed.externalActs)) {
      parsed.externalActs = createSeedExternalActs(new Date().toISOString());
      parsed.nextExternalActSeq = 3;
      dirty = true;
    }

    if (!Array.isArray(parsed.tasks)) {
      parsed.tasks = createSeedTasks(new Date().toISOString());
      dirty = true;
    }

    for (const act of parsed.activities) {
      if (act.temporaryTechnicianId === undefined) {
        act.temporaryTechnicianId = null;
        dirty = true;
      }
      if (!act.representedCompany) {
        act.representedCompany = 'SERTIC';
        dirty = true;
      }
      if (!Array.isArray(act.suggestedEquipment)) {
        act.suggestedEquipment = [];
        dirty = true;
      }
    }

    if (!parsed.activities.some((a) => a.id === 'act-demo-unassigned-01')) {
      parsed.activities.push(...createSeedExtraWeeklyActivities(new Date().toISOString()));
      dirty = true;
    }

    if (dirty) {
      saveDemoDb(parsed);
    }

    return parsed;
  } catch {
    const seeded = createInitialDemoDatabase();
    saveDemoDb(seeded);
    return seeded;
  }
}

export function saveDemoDb(db: DemoDatabase): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetDemoDb(): DemoDatabase {
  const fresh = createInitialDemoDatabase();
  saveDemoDb(fresh);
  if (typeof window !== 'undefined') {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (
        k &&
        (k.startsWith('sertiapp.activities_cache.') ||
          k.startsWith('sertiapp.reports_cache.') ||
          k.startsWith('sertiapp.equipment_cache.'))
      ) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  }
  return fresh;
}

export function toSessionUser(user: DemoUserRecord, clients: DemoClientRecord[]): SessionUser {
  const client = user.clientId ? clients.find((c) => c.id === user.clientId) || null : null;
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    documentId: user.documentId,
    role: user.role,
    isActive: user.isActive,
    clientId: user.clientId,
    client: client
      ? {
        id: client.id,
        name: client.name,
        contactEmail: client.contactEmail,
      }
      : null,
    lastLoginAt: user.lastLoginAt,
  };
}
