import {
  loadDemoDb,
  saveDemoDb,
  toSessionUser,
  type DemoActivityRecord,
  type DemoClientRecord,
  type DemoDatabase,
  type DemoEquipmentEventRecord,
  type DemoEquipmentRecord,
  type DemoExternalActRecord,
  type DemoServiceCatalogRecord,
  type DemoServiceReportRecord,
  type DemoServiceRequestRecord,
  type DemoTaskRecord,
  type DemoTemporaryTechnicianRecord,
  type DemoUserRecord,
} from './mock-db';
import type { SessionUser, UserRole } from '../storage/offline-session';
import type {
  ActivityCounts,
  ActivityItem,
  ActivityStatus,
  ChecklistItem,
  RequestPriority,
} from '../../modules/activities/activities.types';
import type { CalendarSummary } from '../../modules/calendar/calendar.types';
import {
  computeWeeklyHours,
  detectActivityOverlaps,
  type OverlapCandidateActivity,
} from '../../modules/calendar/calendar.overlap';
import type {
  CompanyEquipmentSummary,
  EquipmentCounts,
  EquipmentEventType,
  EquipmentItem,
  EquipmentStatus,
} from '../../modules/equipment/equipment.types';
import type { RequestStatus, ServiceRequestItem } from '../../modules/requests/requests.types';
import type {
  ActType,
  ExternalActItem,
  ServiceReportItem,
} from '../../modules/service-reports/service-reports.types';
import type {
  TaskCounts,
  TaskItem,
  TaskKind,
  TaskStatus,
  TaskUserBrief,
} from '../../modules/tasks/tasks.types';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let activeAccessToken: string | null = null;

export function setAuthToken(token: string | null): void {
  activeAccessToken = token;
}

export function getAuthToken(): string | null {
  return activeAccessToken;
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  token?: string | null;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function resolveCurrentUser(db: DemoDatabase, token: string | null): DemoUserRecord {
  if (token && token.startsWith('demo-token:')) {
    const userId = token.replace('demo-token:', '');
    const found = db.users.find((u) => u.id === userId && u.isActive);
    if (found) return found;
  }

  try {
    const raw = window.localStorage.getItem('sertiapp.offline_session.v1');
    if (raw) {
      const parsed = JSON.parse(raw) as { user?: { id?: string; email?: string } };
      const byId = db.users.find((u) => u.id === parsed?.user?.id && u.isActive);
      if (byId) return byId;
      const byEmail = db.users.find((u) => u.email === parsed?.user?.email && u.isActive);
      if (byEmail) return byEmail;
    }
  } catch {
    // ignore
  }

  return db.users[0];
}

function hydrateActivity(db: DemoDatabase, act: DemoActivityRecord): ActivityItem {
  const client: DemoClientRecord = db.clients.find((c) => c.id === act.clientId) ||
    db.clients[0] || {
      id: act.clientId,
      name: 'Cliente SERTIC',
      taxId: null,
      contactEmail: 'contacto@sertic.lan',
      contactPhone: null,
      address: act.location,
      isActive: true,
      createdAt: act.createdAt,
      updatedAt: act.updatedAt,
    };

  const technician: DemoUserRecord | null = act.technicianId
    ? db.users.find((u) => u.id === act.technicianId) || null
    : null;

  const tempTech: DemoTemporaryTechnicianRecord | null = act.temporaryTechnicianId
    ? db.temporaryTechnicians.find((t) => t.id === act.temporaryTechnicianId) || null
    : null;

  const service: DemoServiceCatalogRecord | null = act.serviceId
    ? db.catalog.find((s) => s.id === act.serviceId) || null
    : null;

  const request: DemoServiceRequestRecord | null = act.requestId
    ? db.requests.find((r) => r.id === act.requestId) || null
    : null;

  const report: DemoServiceReportRecord | null =
    db.reports.find((rep) => rep.activityId === act.id) || null;

  return {
    ...act,
    representedCompany: act.representedCompany || 'SERTIC',
    suggestedEquipment: Array.isArray(act.suggestedEquipment) ? act.suggestedEquipment : [],
    client: {
      id: client.id,
      name: client.name,
      contactEmail: client.contactEmail,
      contactPhone: client.contactPhone,
      address: client.address,
    },
    technician: technician
      ? {
          id: technician.id,
          fullName: technician.fullName,
          email: technician.email,
          phone: technician.phone,
        }
      : null,
    temporaryTechnician: tempTech
      ? {
          id: tempTech.id,
          fullName: tempTech.fullName,
          phone: tempTech.phone,
          contractorCompany: tempTech.contractorCompany,
          specialty: tempTech.specialty,
          isActive: tempTech.isActive,
        }
      : null,
    service: service
      ? {
          id: service.id,
          code: service.code,
          name: service.name,
          estimatedMinutes: service.estimatedMinutes,
        }
      : null,
    request: request
      ? {
          id: request.id,
          title: request.title,
          status: request.status,
        }
      : null,
    serviceReport: report
      ? {
          id: report.id,
          reportNumber: report.reportNumber,
          signedAt: report.signedAt,
        }
      : null,
  };
}

function hydrateRequest(db: DemoDatabase, req: DemoServiceRequestRecord): ServiceRequestItem {
  const client = db.clients.find((c) => c.id === req.clientId) || db.clients[0];
  const createdBy = db.users.find((u) => u.id === req.createdById) || db.users[0];
  const service = req.serviceId ? db.catalog.find((s) => s.id === req.serviceId) || null : null;
  const linkedAct = db.activities.find((a) => a.requestId === req.id) || null;
  const tech = linkedAct
    ? db.users.find((u) => u.id === linkedAct.technicianId) || db.users[0]
    : null;

  return {
    ...req,
    client: {
      id: client.id,
      name: client.name,
      contactEmail: client.contactEmail,
      contactPhone: client.contactPhone,
      address: client.address,
    },
    createdBy: {
      id: createdBy.id,
      fullName: createdBy.fullName,
      email: createdBy.email,
      role: createdBy.role,
    },
    service: service
      ? {
          id: service.id,
          code: service.code,
          name: service.name,
          estimatedMinutes: service.estimatedMinutes,
        }
      : null,
    activity:
      linkedAct && tech
        ? {
            id: linkedAct.id,
            title: linkedAct.title,
            status: linkedAct.status,
            scheduledStart: linkedAct.scheduledStart,
            scheduledEnd: linkedAct.scheduledEnd,
            technician: {
              id: tech.id,
              fullName: tech.fullName,
              email: tech.email,
            },
          }
        : null,
  };
}

function hydrateExternalAct(db: DemoDatabase, act: DemoExternalActRecord): ExternalActItem {
  const client = act.clientId ? db.clients.find((c) => c.id === act.clientId) || null : null;
  const linkedAct = act.activityId
    ? db.activities.find((a) => a.id === act.activityId) || null
    : null;
  return {
    ...act,
    representedCompany: act.representedCompany || 'SERTIC',
    client: client ? { id: client.id, name: client.name } : null,
    activity: linkedAct ? { id: linkedAct.id, title: linkedAct.title } : null,
  };
}

function toDemoOverlapCandidate(
  db: DemoDatabase,
  act: DemoActivityRecord,
): OverlapCandidateActivity {
  const client = db.clients.find((c) => c.id === act.clientId);
  const tech = act.technicianId ? db.users.find((u) => u.id === act.technicianId) : null;
  const temp = act.temporaryTechnicianId
    ? db.temporaryTechnicians.find((t) => t.id === act.temporaryTechnicianId)
    : null;
  return {
    id: act.id,
    title: act.title,
    clientId: act.clientId,
    clientName: client?.name ?? null,
    location: act.location,
    status: act.status,
    technicianId: act.technicianId,
    technicianName: tech?.fullName ?? null,
    temporaryTechnicianId: act.temporaryTechnicianId,
    temporaryTechnicianName: temp?.fullName ?? null,
    scheduledStart: act.scheduledStart,
    scheduledEnd: act.scheduledEnd,
  };
}

function isOpsLeaderRole(role: UserRole): boolean {
  return role === 'ADMIN' || role === 'LIDER_OPERATIVO';
}

function toDemoDateKey(input: Date | string): string {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return input.trim();
  }
  const d = input instanceof Date ? input : new Date(input);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function diffDemoCalendarDays(laterKey: string, earlierKey: string): number {
  const [ly, lm, ld] = laterKey.split('-').map(Number);
  const [ey, em, ed] = earlierKey.split('-').map(Number);
  return Math.round(
    (Date.UTC(ly, (lm || 1) - 1, ld || 1) - Date.UTC(ey, (em || 1) - 1, ed || 1)) /
      (24 * 60 * 60 * 1000),
  );
}

function toTaskUserBrief(u: DemoUserRecord): TaskUserBrief {
  return { id: u.id, fullName: u.fullName, email: u.email, role: u.role };
}

function hydrateDemoTask(db: DemoDatabase, task: DemoTaskRecord): TaskItem {
  const todayKey = toDemoDateKey(new Date());
  const originalDueDateKey = toDemoDateKey(task.dueDate);
  const isOpen = task.status === 'PENDIENTE' || task.status === 'EN_PROGRESO';
  const isOverdue = isOpen && originalDueDateKey < todayKey;
  const delayDays = isOverdue ? Math.max(1, diffDemoCalendarDays(todayKey, originalDueDateKey)) : 0;
  const effectiveDateKey = isOverdue ? todayKey : originalDueDateKey;

  const assignees = task.assigneeIds
    .map((id) => db.users.find((u) => u.id === id))
    .filter((u): u is DemoUserRecord => Boolean(u))
    .map(toTaskUserBrief);

  const createdBy = db.users.find((u) => u.id === task.createdById) || db.users[0];
  const completedBy = task.completedById
    ? db.users.find((u) => u.id === task.completedById) || null
    : null;
  const client = task.clientId ? db.clients.find((c) => c.id === task.clientId) || null : null;

  const kind: TaskKind =
    task.isShared || assignees.length > 1
      ? 'COMPARTIDA'
      : assignees.length === 1 && assignees[0].id === task.createdById
        ? 'PERSONAL'
        : 'ASIGNADA';

  return {
    id: task.id,
    title: task.title,
    description: task.description,
    dueDate: task.dueDate,
    originalDueDateKey,
    effectiveDateKey,
    isOverdue,
    delayDays,
    priority: task.priority,
    status: task.status,
    isShared: task.isShared || assignees.length > 1,
    kind,
    clientId: task.clientId,
    client: client ? { id: client.id, name: client.name } : null,
    createdById: task.createdById,
    createdBy: toTaskUserBrief(createdBy),
    completedById: task.completedById,
    completedBy: completedBy ? toTaskUserBrief(completedBy) : null,
    completedAt: task.completedAt,
    assignees,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}

function hydrateReport(db: DemoDatabase, rep: DemoServiceReportRecord): ServiceReportItem {
  const act = db.activities.find((a) => a.id === rep.activityId) || db.activities[0];
  const client = db.clients.find((c) => c.id === act.clientId) || db.clients[0];
  const technician = act.technicianId
    ? db.users.find((u) => u.id === act.technicianId) || null
    : null;

  return {
    ...rep,
    activity: {
      id: act.id,
      title: act.title,
      location: act.location,
      priority: act.priority,
      status: act.status,
      scheduledStart: act.scheduledStart,
      representedCompany: act.representedCompany || 'SERTIC',
      checklist: act.checklist,
      client: {
        id: client.id,
        name: client.name,
        contactEmail: client.contactEmail,
        contactPhone: client.contactPhone,
        address: client.address,
      },
      technician: technician
        ? {
            id: technician.id,
            fullName: technician.fullName,
            email: technician.email,
            documentId: technician.documentId,
          }
        : null,
    },
  };
}

function filterActivitiesForRole(
  db: DemoDatabase,
  user: DemoUserRecord,
): DemoActivityRecord[] {
  if (user.role === 'TECNICO') {
    return db.activities.filter((a) => a.technicianId === user.id);
  }
  if (user.role === 'CLIENTE' && user.clientId) {
    return db.activities.filter((a) => a.clientId === user.clientId);
  }
  return db.activities;
}

function computeActivityCounts(items: DemoActivityRecord[]): ActivityCounts {
  const today = new Date();
  let open = 0;
  let urgent = 0;
  let todayCount = 0;
  let completed = 0;

  for (const item of items) {
    const isOpen = item.status === 'PENDIENTE' || item.status === 'EN_PROGRESO';
    if (isOpen) {
      open += 1;
      if (item.priority === 'URGENTE' || item.priority === 'ALTA') {
        urgent += 1;
      }
    }
    if (item.status !== 'CANCELADA' && isSameLocalDay(new Date(item.scheduledStart), today)) {
      todayCount += 1;
    }
    if (item.status === 'COMPLETADA') {
      completed += 1;
    }
  }

  return {
    total: items.length,
    open,
    urgent,
    today: todayCount,
    completed,
  };
}

function hydrateEquipment(db: DemoDatabase, eq: DemoEquipmentRecord): EquipmentItem {
  const client = eq.clientId ? db.clients.find((c) => c.id === eq.clientId) || null : null;
  const sortedEvents = [...eq.events].sort(
    (a, b) => Date.parse(b.eventDate) - Date.parse(a.eventDate),
  );

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const upcoming = sortedEvents
    .filter((ev) => ev.type === 'PROGRAMADO' && Date.parse(ev.eventDate) >= todayStart.getTime())
    .sort((a, b) => Date.parse(a.eventDate) - Date.parse(b.eventDate));

  let nextMaintenanceDate: string | null = null;
  let nextMaintenanceDays: number | null = null;
  if (upcoming.length > 0) {
    nextMaintenanceDate = upcoming[0].eventDate;
    const targetDay = new Date(nextMaintenanceDate);
    targetDay.setHours(0, 0, 0, 0);
    nextMaintenanceDays = Math.round(
      (targetDay.getTime() - todayStart.getTime()) / (24 * 60 * 60 * 1000),
    );
  }

  return {
    ...eq,
    client: client
      ? {
          id: client.id,
          name: client.name,
          contactEmail: client.contactEmail,
          contactPhone: client.contactPhone,
          address: client.address,
        }
      : null,
    events: sortedEvents,
    nextMaintenanceDate,
    nextMaintenanceDays,
  };
}

function computeEquipmentCounts(items: EquipmentItem[]): EquipmentCounts {
  let alquilado = 0;
  let bodega = 0;
  let mantenimiento = 0;
  let upcomingSoon = 0;

  for (const item of items) {
    if (item.status === 'ALQUILADO') alquilado += 1;
    else if (item.status === 'BODEGA') bodega += 1;
    else if (item.status === 'MANTENIMIENTO') mantenimiento += 1;

    if (item.nextMaintenanceDays !== null && item.nextMaintenanceDays <= 30) {
      upcomingSoon += 1;
    }
  }

  return {
    total: items.length,
    alquilado,
    bodega,
    mantenimiento,
    upcomingSoon,
  };
}

function buildDemoCompaniesSummary(
  items: EquipmentItem[],
  clients: DemoClientRecord[],
): CompanyEquipmentSummary[] {
  return [...clients]
    .filter((c) => c.isActive)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
    .map((client) => {
      const clientItems = items.filter((eq) => eq.clientId === client.id);
      const rented = clientItems.filter((eq) => eq.status === 'ALQUILADO');
      const upcoming = rented
        .filter((eq) => eq.nextMaintenanceDate !== null && eq.nextMaintenanceDays !== null)
        .sort((a, b) => (a.nextMaintenanceDays ?? 99999) - (b.nextMaintenanceDays ?? 99999));
      const earliest = upcoming[0] || null;

      return {
        client: {
          id: client.id,
          name: client.name,
          contactEmail: client.contactEmail,
          contactPhone: client.contactPhone,
          address: client.address,
        },
        rentedCount: rented.length,
        totalCount: clientItems.length,
        nextMaintenanceDate: earliest ? earliest.nextMaintenanceDate : null,
        nextMaintenanceDays: earliest ? earliest.nextMaintenanceDays : null,
        rentedEquipment: rented.map((eq) => ({
          id: eq.id,
          name: eq.name,
          serialNumber: eq.serialNumber,
          status: eq.status,
          nextMaintenanceDays: eq.nextMaintenanceDays,
        })),
      };
    });
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  // Small simulated latency for realistic UI feedback
  await new Promise((resolve) => setTimeout(resolve, 60));

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(normalizedPath, 'http://demo.local');
  const pathname = url.pathname;
  const query = url.searchParams;
  const method = (options.method || 'GET').toUpperCase();
  const body = (options.body || {}) as Record<string, unknown>;
  const tokenToUse = options.token !== undefined ? options.token : activeAccessToken;

  const db = loadDemoDb();
  const nowIso = new Date().toISOString();

  // -------------------------------------------------------------------------
  // 1. AUTHENTICATION (/auth/*)
  // -------------------------------------------------------------------------
  if (pathname === '/auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    let user = db.users.find((u) => u.email.toLowerCase() === email);

    if (!user) {
      throw new ApiError(
        401,
        'INVALID_CREDENTIALS',
        'Usuario no encontrado. Usa admin@sertic.lan, tecnico@sertic.lan o cliente@sertic.lan.',
      );
    }

    if (!user.isActive) {
      throw new ApiError(403, 'USER_INACTIVE', 'Esta cuenta de usuario está desactivada.');
    }

    user.lastLoginAt = nowIso;
    user.updatedAt = nowIso;
    saveDemoDb(db);

    const sessionUser = toSessionUser(user, db.clients);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const accessToken = `demo-token:${user.id}`;

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresAt,
      user: sessionUser,
    } as unknown as T;
  }

  if (pathname === '/auth/me' && method === 'GET') {
    const currentUser = resolveCurrentUser(db, tokenToUse);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    return {
      user: toSessionUser(currentUser, db.clients),
      expiresAt,
    } as unknown as T;
  }

  if (pathname === '/auth/verify-offline' && method === 'POST') {
    const currentUser = resolveCurrentUser(db, tokenToUse);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    return {
      valid: true,
      verifiedAt: nowIso,
      expiresAt,
      user: toSessionUser(currentUser, db.clients),
    } as unknown as T;
  }

  const currentUser = resolveCurrentUser(db, tokenToUse);

  // -------------------------------------------------------------------------
  // 2. USERS & CLIENTS (/users/*, /clients/*)
  // -------------------------------------------------------------------------
  if (pathname === '/users/technicians' && method === 'GET') {
    const technicians = db.users
      .filter((u) => u.role === 'TECNICO' && u.isActive)
      .map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
      }));
    return { technicians } as unknown as T;
  }

  if (pathname === '/users' && method === 'GET') {
    const roleFilter = query.get('role') as UserRole | null;
    const isActiveFilter = query.get('isActive');
    const search = (query.get('search') || '').trim().toLowerCase();

    const filtered = db.users
      .filter((u) => {
        if (roleFilter && u.role !== roleFilter) return false;
        if (isActiveFilter === 'true' && !u.isActive) return false;
        if (isActiveFilter === 'false' && u.isActive) return false;
        if (search) {
          const haystack = `${u.fullName} ${u.email} ${u.documentId || ''}`.toLowerCase();
          if (!haystack.includes(search)) return false;
        }
        return true;
      })
      .map((u) => toSessionUser(u, db.clients));

    return { users: filtered } as unknown as T;
  }

  if (pathname === '/users' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      throw new ApiError(409, 'EMAIL_EXISTS', 'Ya existe un usuario con ese correo electrónico.');
    }

    const newUser: DemoUserRecord = {
      id: makeId('usr'),
      email,
      password: String(body.password || 'demo'),
      fullName: String(body.fullName || 'Nuevo Usuario').trim(),
      phone: body.phone ? String(body.phone) : null,
      documentId: body.documentId ? String(body.documentId) : null,
      role: (body.role as UserRole) || 'TECNICO',
      clientId: body.clientId ? String(body.clientId) : null,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      lastLoginAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.users.unshift(newUser);
    saveDemoDb(db);
    return { user: toSessionUser(newUser, db.clients) } as unknown as T;
  }

  const userRoleMatch = pathname.match(/^\/users\/([^/]+)\/role$/);
  if (userRoleMatch && method === 'PATCH') {
    const userId = userRoleMatch[1];
    const target = db.users.find((u) => u.id === userId);
    if (!target) throw new ApiError(404, 'NOT_FOUND', 'Usuario no encontrado.');
    target.role = (body.role as UserRole) || target.role;
    target.updatedAt = nowIso;
    saveDemoDb(db);
    return { user: toSessionUser(target, db.clients) } as unknown as T;
  }

  const userItemMatch = pathname.match(/^\/users\/([^/]+)$/);
  if (userItemMatch) {
    const userId = userItemMatch[1];
    const target = db.users.find((u) => u.id === userId);
    if (!target) throw new ApiError(404, 'NOT_FOUND', 'Usuario no encontrado.');

    if (method === 'PUT') {
      if (body.email !== undefined) target.email = String(body.email).trim().toLowerCase();
      if (body.password !== undefined && String(body.password).trim()) {
        target.password = String(body.password);
      }
      if (body.fullName !== undefined) target.fullName = String(body.fullName).trim();
      if (body.phone !== undefined) target.phone = body.phone ? String(body.phone) : null;
      if (body.documentId !== undefined) {
        target.documentId = body.documentId ? String(body.documentId) : null;
      }
      if (body.role !== undefined) target.role = body.role as UserRole;
      if (body.clientId !== undefined) {
        target.clientId = body.clientId ? String(body.clientId) : null;
      }
      if (body.isActive !== undefined) target.isActive = Boolean(body.isActive);
      target.updatedAt = nowIso;
      saveDemoDb(db);
      return { user: toSessionUser(target, db.clients) } as unknown as T;
    }

    if (method === 'DELETE') {
      target.isActive = false;
      target.updatedAt = nowIso;
      saveDemoDb(db);
      return { user: toSessionUser(target, db.clients) } as unknown as T;
    }
  }

  if (pathname === '/clients' && method === 'GET') {
    return { clients: db.clients } as unknown as T;
  }

  if (pathname === '/clients' && method === 'POST') {
    const newClient: DemoClientRecord = {
      id: makeId('cli'),
      name: String(body.name || 'Nuevo Cliente').trim(),
      taxId: body.taxId ? String(body.taxId) : null,
      contactEmail: String(body.contactEmail || 'contacto@cliente.co').trim(),
      contactPhone: body.contactPhone ? String(body.contactPhone) : null,
      address: body.address ? String(body.address) : null,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.clients.unshift(newClient);
    saveDemoDb(db);
    return { client: newClient } as unknown as T;
  }

  // -------------------------------------------------------------------------
  // 3. ACTIVITIES (/activities/*)
  // -------------------------------------------------------------------------
  if (pathname === '/activities' && method === 'GET') {
    const roleScoped = filterActivitiesForRole(db, currentUser);
    const counts = computeActivityCounts(roleScoped);

    const statusFilter = query.get('status') as ActivityStatus | null;
    const priorityFilter = query.get('priority') as RequestPriority | null;
    const onlyOpen = query.get('onlyOpen') === 'true';

    const filtered = roleScoped
      .filter((a) => {
        if (statusFilter && a.status !== statusFilter) return false;
        if (priorityFilter && a.priority !== priorityFilter) return false;
        if (onlyOpen && a.status !== 'PENDIENTE' && a.status !== 'EN_PROGRESO') return false;
        return true;
      })
      .map((a) => hydrateActivity(db, a));

    return { activities: filtered, counts } as unknown as T;
  }

  const activityMatch = pathname.match(/^\/activities\/([^/]+)$/);
  if (activityMatch) {
    const actId = activityMatch[1];
    const target = db.activities.find((a) => a.id === actId);
    if (!target) throw new ApiError(404, 'NOT_FOUND', 'Actividad no encontrada.');

    if (method === 'GET') {
      return { activity: hydrateActivity(db, target) } as unknown as T;
    }

    if (method === 'PATCH') {
      if (body.status !== undefined) {
        const nextStatus = body.status as ActivityStatus;
        target.status = nextStatus;
        if (nextStatus === 'EN_PROGRESO' && !target.startedAt) {
          target.startedAt = nowIso;
        }
        if (nextStatus === 'COMPLETADA') {
          target.completedAt = nowIso;
        }
      }
      if (body.technicalNotes !== undefined) {
        target.technicalNotes = body.technicalNotes ? String(body.technicalNotes) : null;
      }
      if (Array.isArray(body.checklist)) {
        target.checklist = body.checklist as ChecklistItem[];
      }
      target.version += 1;
      target.lastSyncedAt = nowIso;
      target.updatedAt = nowIso;
      saveDemoDb(db);
      return { activity: hydrateActivity(db, target) } as unknown as T;
    }
  }

  // -------------------------------------------------------------------------
  // 4. CALENDAR (/calendar/*)
  // -------------------------------------------------------------------------
  if (pathname === '/calendar/represented-companies' && method === 'GET') {
    const set = new Set<string>(['SERTIC']);
    for (const a of db.activities) {
      if (a.representedCompany?.trim()) set.add(a.representedCompany.trim());
    }
    for (const e of db.externalActs) {
      if (e.representedCompany?.trim()) set.add(e.representedCompany.trim());
    }
    const companies = Array.from(set).sort((a, b) => {
      if (a === 'SERTIC') return -1;
      if (b === 'SERTIC') return 1;
      return a.localeCompare(b, 'es');
    });
    return { companies } as unknown as T;
  }

  if (pathname === '/calendar/temporary-technicians' && method === 'GET') {
    if (!isOpsLeaderRole(currentUser.role)) {
      throw new ApiError(403, 'FORBIDDEN', 'Exclusivo para Líder Operativo o Administrador.');
    }
    const includeInactive = query.get('includeInactive') === 'true';
    const technicians = db.temporaryTechnicians
      .filter((t) => includeInactive || t.isActive)
      .sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.fullName.localeCompare(b.fullName, 'es'));
    return { technicians } as unknown as T;
  }

  if (pathname === '/calendar/temporary-technicians' && method === 'POST') {
    if (!isOpsLeaderRole(currentUser.role)) {
      throw new ApiError(403, 'FORBIDDEN', 'Exclusivo para Líder Operativo o Administrador.');
    }
    const newTemp: DemoTemporaryTechnicianRecord = {
      id: makeId('temp'),
      fullName: String(body.fullName || '').trim(),
      phone: body.phone ? String(body.phone).trim() : null,
      documentId: body.documentId ? String(body.documentId).trim() : null,
      contractorCompany: body.contractorCompany ? String(body.contractorCompany).trim() : null,
      specialty: body.specialty ? String(body.specialty).trim() : null,
      notes: body.notes ? String(body.notes).trim() : null,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.temporaryTechnicians.push(newTemp);
    saveDemoDb(db);
    return { technician: newTemp } as unknown as T;
  }

  const tempTechMatch = pathname.match(/^\/calendar\/temporary-technicians\/([^/]+)$/);
  if (tempTechMatch && method === 'PATCH') {
    if (!isOpsLeaderRole(currentUser.role)) {
      throw new ApiError(403, 'FORBIDDEN', 'Exclusivo para Líder Operativo o Administrador.');
    }
    const target = db.temporaryTechnicians.find((t) => t.id === tempTechMatch[1]);
    if (!target) throw new ApiError(404, 'NOT_FOUND', 'Técnico temporal no encontrado.');
    if (body.fullName !== undefined) target.fullName = String(body.fullName).trim();
    if (body.phone !== undefined) target.phone = body.phone ? String(body.phone).trim() : null;
    if (body.documentId !== undefined) {
      target.documentId = body.documentId ? String(body.documentId).trim() : null;
    }
    if (body.contractorCompany !== undefined) {
      target.contractorCompany = body.contractorCompany ? String(body.contractorCompany).trim() : null;
    }
    if (body.specialty !== undefined) {
      target.specialty = body.specialty ? String(body.specialty).trim() : null;
    }
    if (body.notes !== undefined) target.notes = body.notes ? String(body.notes).trim() : null;
    if (body.isActive !== undefined) target.isActive = Boolean(body.isActive);
    target.updatedAt = nowIso;
    saveDemoDb(db);
    return { technician: target } as unknown as T;
  }

  if (pathname === '/calendar/activities' && method === 'GET') {
    const startDate = query.get('startDate');
    const endDate = query.get('endDate');
    const technicianId = query.get('technicianId');
    const temporaryTechnicianId = query.get('temporaryTechnicianId');
    const unassignedOnly = query.get('unassignedOnly') === 'true';
    const clientId = query.get('clientId');
    const status = query.get('status') as ActivityStatus | null;

    const roleScoped = filterActivitiesForRole(db, currentUser);
    const inWindow = roleScoped.filter((a) => {
      const startMs = Date.parse(a.scheduledStart);
      if (startDate && !Number.isNaN(Date.parse(startDate)) && startMs < Date.parse(startDate)) {
        return false;
      }
      if (endDate && !Number.isNaN(Date.parse(endDate)) && startMs > Date.parse(endDate)) {
        return false;
      }
      return true;
    });

    const filtered = inWindow.filter((a) => {
      if (unassignedOnly) {
        if (a.technicianId || a.temporaryTechnicianId) return false;
      } else {
        if (technicianId && a.technicianId !== technicianId) return false;
        if (temporaryTechnicianId && a.temporaryTechnicianId !== temporaryTechnicianId) return false;
      }
      if (clientId && a.clientId !== clientId) return false;
      if (status && a.status !== status) return false;
      return true;
    });

    const summary: CalendarSummary = {
      total: filtered.length,
      PENDIENTE: filtered.filter((a) => a.status === 'PENDIENTE').length,
      EN_PROGRESO: filtered.filter((a) => a.status === 'EN_PROGRESO').length,
      COMPLETADA: filtered.filter((a) => a.status === 'COMPLETADA').length,
      CANCELADA: filtered.filter((a) => a.status === 'CANCELADA').length,
    };

    const hydrated = filtered
      .sort((a, b) => Date.parse(a.scheduledStart) - Date.parse(b.scheduledStart))
      .map((a) => hydrateActivity(db, a));

    if (!isOpsLeaderRole(currentUser.role)) {
      return { activities: hydrated, summary } as unknown as T;
    }

    const candidates = inWindow.map((a) => toDemoOverlapCandidate(db, a));
    const overlaps = detectActivityOverlaps(candidates);
    const weeklyHours = computeWeeklyHours(candidates);
    const unassignedCount = inWindow.filter(
      (a) => !a.technicianId && !a.temporaryTechnicianId && a.status !== 'CANCELADA',
    ).length;

    return { activities: hydrated, summary, overlaps, weeklyHours, unassignedCount } as unknown as T;
  }

  if (pathname === '/calendar/activities' && method === 'POST') {
    const serviceId = body.serviceId ? String(body.serviceId) : null;
    const serviceObj = serviceId ? db.catalog.find((s) => s.id === serviceId) : null;
    const defaultChecklist: ChecklistItem[] = serviceObj
      ? serviceObj.defaultChecklist.map((c) => ({ ...c, completed: false }))
      : [
          { id: 'chk-1', label: 'Verificación inicial en sitio', required: true, completed: false },
          { id: 'chk-2', label: 'Ejecución técnica y pruebas', required: true, completed: false },
          { id: 'chk-3', label: 'Entrega a conformidad al cliente', required: true, completed: false },
        ];

    const technicianId = body.technicianId ? String(body.technicianId) : null;
    const temporaryTechnicianId = body.temporaryTechnicianId
      ? String(body.temporaryTechnicianId)
      : null;

    const newAct: DemoActivityRecord = {
      id: makeId('act'),
      clientUuid: makeId('uuid'),
      requestId: null,
      clientId: String(body.clientId || db.clients[0].id),
      technicianId: temporaryTechnicianId ? null : technicianId,
      temporaryTechnicianId: technicianId ? null : temporaryTechnicianId,
      createdById: currentUser.id,
      serviceId,
      representedCompany: String(body.representedCompany || 'SERTIC').trim() || 'SERTIC',
      suggestedEquipment: Array.isArray(body.suggestedEquipment)
        ? body.suggestedEquipment.map((i) => String(i).trim()).filter(Boolean)
        : [],
      title: String(body.title || 'Servicio técnico programado').trim(),
      description: body.description ? String(body.description) : null,
      location: String(body.location || 'Sede Principal').trim(),
      priority: (body.priority as RequestPriority) || 'MEDIA',
      status: 'PENDIENTE',
      scheduledStart: String(body.scheduledStart || nowIso),
      scheduledEnd: String(body.scheduledEnd || nowIso),
      startedAt: null,
      completedAt: null,
      technicalNotes: body.technicalNotes ? String(body.technicalNotes) : null,
      checklist: defaultChecklist,
      version: 1,
      lastSyncedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.activities.push(newAct);
    saveDemoDb(db);
    const overlaps = detectActivityOverlaps(
      db.activities.map((a) => toDemoOverlapCandidate(db, a)),
    ).filter((o) => o.activityAId === newAct.id || o.activityBId === newAct.id);
    return { activity: hydrateActivity(db, newAct), overlaps } as unknown as T;
  }

  const calendarItemMatch = pathname.match(/^\/calendar\/activities\/([^/]+)$/);
  if (calendarItemMatch && method === 'PATCH') {
    const actId = calendarItemMatch[1];
    const target = db.activities.find((a) => a.id === actId);
    if (!target) throw new ApiError(404, 'NOT_FOUND', 'Actividad no encontrada.');

    if (body.technicianId !== undefined || body.temporaryTechnicianId !== undefined) {
      const nextTech = body.technicianId ? String(body.technicianId) : null;
      const nextTemp = body.temporaryTechnicianId ? String(body.temporaryTechnicianId) : null;
      if (nextTech) {
        target.technicianId = nextTech;
        target.temporaryTechnicianId = null;
      } else if (nextTemp) {
        target.temporaryTechnicianId = nextTemp;
        target.technicianId = null;
      } else {
        if (body.technicianId === null) target.technicianId = null;
        if (body.temporaryTechnicianId === null) target.temporaryTechnicianId = null;
      }
    }
    if (body.serviceId !== undefined) {
      target.serviceId = body.serviceId ? String(body.serviceId) : null;
    }
    if (body.representedCompany !== undefined) {
      target.representedCompany = String(body.representedCompany || 'SERTIC').trim() || 'SERTIC';
    }
    if (Array.isArray(body.suggestedEquipment)) {
      target.suggestedEquipment = body.suggestedEquipment
        .map((i) => String(i).trim())
        .filter(Boolean);
    }
    if (body.title !== undefined) target.title = String(body.title).trim();
    if (body.description !== undefined) {
      target.description = body.description ? String(body.description) : null;
    }
    if (body.location !== undefined) target.location = String(body.location).trim();
    if (body.priority !== undefined) target.priority = body.priority as RequestPriority;
    if (body.status !== undefined) {
      const nextStatus = body.status as ActivityStatus;
      target.status = nextStatus;
      if (nextStatus === 'EN_PROGRESO' && !target.startedAt) target.startedAt = nowIso;
      if (nextStatus === 'COMPLETADA') target.completedAt = nowIso;
    }
    if (body.scheduledStart !== undefined) target.scheduledStart = String(body.scheduledStart);
    if (body.scheduledEnd !== undefined) target.scheduledEnd = String(body.scheduledEnd);
    if (body.technicalNotes !== undefined) {
      target.technicalNotes = body.technicalNotes ? String(body.technicalNotes) : null;
    }
    target.version += 1;
    target.updatedAt = nowIso;
    saveDemoDb(db);
    const overlaps = isOpsLeaderRole(currentUser.role)
      ? detectActivityOverlaps(db.activities.map((a) => toDemoOverlapCandidate(db, a))).filter(
          (o) => o.activityAId === target.id || o.activityBId === target.id,
        )
      : [];
    return { activity: hydrateActivity(db, target), overlaps } as unknown as T;
  }

  // -------------------------------------------------------------------------
  // 5. SERVICE REQUESTS (/requests/*)
  // -------------------------------------------------------------------------
  if (pathname === '/requests/catalog' && method === 'GET') {
    return { services: db.catalog } as unknown as T;
  }

  if (pathname === '/requests' && method === 'GET') {
    const status = query.get('status') as RequestStatus | null;
    const priority = query.get('priority') as RequestPriority | null;
    const clientId = query.get('clientId');
    const search = (query.get('search') || '').trim().toLowerCase();

    const filtered = db.requests
      .filter((r) => {
        if (currentUser.role === 'CLIENTE' && currentUser.clientId && r.clientId !== currentUser.clientId) {
          return false;
        }
        if (status && r.status !== status) return false;
        if (priority && r.priority !== priority) return false;
        if (clientId && r.clientId !== clientId) return false;
        if (search) {
          const haystack = `${r.title} ${r.description} ${r.location}`.toLowerCase();
          if (!haystack.includes(search)) return false;
        }
        return true;
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((r) => hydrateRequest(db, r));

    return { requests: filtered } as unknown as T;
  }

  if (pathname === '/requests' && method === 'POST') {
    const resolvedClientId =
      (body.clientId ? String(body.clientId) : null) ||
      currentUser.clientId ||
      db.clients[0].id;

    const newReq: DemoServiceRequestRecord = {
      id: makeId('req'),
      clientId: resolvedClientId,
      createdById: currentUser.id,
      serviceId: body.serviceId ? String(body.serviceId) : null,
      title: String(body.title || 'Solicitud de soporte').trim(),
      description: String(body.description || '').trim(),
      priority: (body.priority as RequestPriority) || 'MEDIA',
      location: String(body.location || 'Sede Principal').trim(),
      suggestedDate: body.suggestedDate ? String(body.suggestedDate) : null,
      status: 'PENDIENTE',
      adminNotes: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.requests.unshift(newReq);
    saveDemoDb(db);
    return { request: hydrateRequest(db, newReq) } as unknown as T;
  }

  const reqReviewMatch = pathname.match(/^\/requests\/([^/]+)\/review$/);
  if (reqReviewMatch && method === 'PATCH') {
    const reqId = reqReviewMatch[1];
    const target = db.requests.find((r) => r.id === reqId);
    if (!target) throw new ApiError(404, 'NOT_FOUND', 'Solicitud no encontrada.');

    target.status = (body.status as 'APROBADA' | 'RECHAZADA') || 'APROBADA';
    if (body.adminNotes !== undefined) {
      target.adminNotes = body.adminNotes ? String(body.adminNotes) : null;
    }
    target.updatedAt = nowIso;
    saveDemoDb(db);
    return { request: hydrateRequest(db, target) } as unknown as T;
  }

  const reqConvertMatch = pathname.match(/^\/requests\/([^/]+)\/convert$/);
  if (reqConvertMatch && method === 'POST') {
    const reqId = reqConvertMatch[1];
    const target = db.requests.find((r) => r.id === reqId);
    if (!target) throw new ApiError(404, 'NOT_FOUND', 'Solicitud no encontrada.');

    const serviceId =
      body.serviceId !== undefined
        ? body.serviceId
          ? String(body.serviceId)
          : null
        : target.serviceId;
    const serviceObj = serviceId ? db.catalog.find((s) => s.id === serviceId) : null;

    const checklist: ChecklistItem[] = serviceObj
      ? serviceObj.defaultChecklist.map((c) => ({ ...c, completed: false }))
      : [
          { id: 'chk-1', label: 'Inspección y diagnóstico en sitio', required: true, completed: false },
          { id: 'chk-2', label: 'Ejecución de soporte técnico', required: true, completed: false },
          { id: 'chk-3', label: 'Validación final con el usuario', required: true, completed: false },
        ];

    const newAct: DemoActivityRecord = {
      id: makeId('act'),
      clientUuid: makeId('uuid'),
      requestId: target.id,
      clientId: target.clientId,
      technicianId: String(
        body.technicianId ||
          db.users.find((u) => u.role === 'TECNICO')?.id ||
          currentUser.id,
      ),
      temporaryTechnicianId: null,
      createdById: currentUser.id,
      serviceId,
      representedCompany: 'SERTIC',
      suggestedEquipment: [],
      title: body.title ? String(body.title).trim() : target.title,
      description:
        body.description !== undefined
          ? body.description
            ? String(body.description)
            : null
          : target.description,
      location: body.location ? String(body.location).trim() : target.location,
      priority: (body.priority as RequestPriority) || target.priority,
      status: 'PENDIENTE',
      scheduledStart: String(body.scheduledStart || nowIso),
      scheduledEnd: String(body.scheduledEnd || nowIso),
      startedAt: null,
      completedAt: null,
      technicalNotes: null,
      checklist,
      version: 1,
      lastSyncedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    target.status = 'CONVERTIDA';
    if (body.adminNotes !== undefined) {
      target.adminNotes = body.adminNotes ? String(body.adminNotes) : target.adminNotes;
    }
    target.updatedAt = nowIso;

    db.activities.push(newAct);
    saveDemoDb(db);

    return {
      request: hydrateRequest(db, target),
      activity: { id: newAct.id },
    } as unknown as T;
  }

  // -------------------------------------------------------------------------
  // 6. SERVICE REPORTS & EXTERNAL ACTS (/service-reports/*)
  // -------------------------------------------------------------------------
  if (pathname === '/service-reports/external-acts' && method === 'GET') {
    const actType = query.get('actType') as ActType | null;
    const clientId = query.get('clientId');
    const search = (query.get('search') || '').trim().toLowerCase();
    const from = query.get('from');
    const to = query.get('to');

    const filtered = db.externalActs
      .filter((act) => {
        if (currentUser.role === 'CLIENTE' && act.clientId !== currentUser.clientId) return false;
        if (actType && act.actType !== actType) return false;
        if (clientId && act.clientId !== clientId) return false;
        const ts = Date.parse(act.performedAt);
        if (from && !Number.isNaN(Date.parse(from)) && ts < Date.parse(from)) return false;
        if (to && !Number.isNaN(Date.parse(to)) && ts > Date.parse(to)) return false;
        if (search) {
          const hay = [
            act.actNumber,
            act.clientName,
            act.representedCompany,
            act.technicianName,
            act.summary,
            act.plainTextContent,
            act.location || '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .sort((a, b) => Date.parse(b.performedAt) - Date.parse(a.performedAt))
      .map((act) => hydrateExternalAct(db, act));

    return { acts: filtered } as unknown as T;
  }

  if (pathname === '/service-reports/external-acts' && method === 'POST') {
    const actType = (body.actType as ActType) || 'SERVICIO';
    const prefix = actType === 'ENTREGA' ? 'ACT-ENT' : 'ACT-SRV';
    const seq = db.nextExternalActSeq || db.externalActs.length + 1;
    db.nextExternalActSeq = seq + 1;
    const actNumber = body.actNumber
      ? String(body.actNumber).trim()
      : `${prefix}-${String(seq).padStart(3, '0')}`;

    const newAct: DemoExternalActRecord = {
      id: makeId('ext'),
      externalAppId: body.externalAppId ? String(body.externalAppId).trim() : null,
      actNumber,
      actType,
      source: 'MANUAL',
      clientId: body.clientId ? String(body.clientId) : null,
      clientName: String(body.clientName || 'Cliente').trim(),
      activityId: body.activityId ? String(body.activityId) : null,
      representedCompany: String(body.representedCompany || 'SERTIC').trim() || 'SERTIC',
      location: body.location ? String(body.location).trim() : null,
      performedAt: String(body.performedAt || nowIso),
      technicianName: String(body.technicianName || currentUser.fullName).trim(),
      clientSignerName: body.clientSignerName ? String(body.clientSignerName).trim() : null,
      clientSignerDoc: body.clientSignerDoc ? String(body.clientSignerDoc).trim() : null,
      summary: String(body.summary || '').trim(),
      plainTextContent: String(body.plainTextContent || '').trim(),
      structuredData: null,
      driveFileUrl: body.driveFileUrl ? String(body.driveFileUrl).trim() : null,
      driveFolderUrl: body.driveFolderUrl ? String(body.driveFolderUrl).trim() : null,
      createdById: currentUser.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.externalActs.unshift(newAct);
    saveDemoDb(db);
    return { act: hydrateExternalAct(db, newAct), idempotent: false } as unknown as T;
  }

  const extActMatch = pathname.match(/^\/service-reports\/external-acts\/([^/]+)$/);
  if (extActMatch) {
    const idx = db.externalActs.findIndex((a) => a.id === extActMatch[1]);
    if (idx === -1) throw new ApiError(404, 'NOT_FOUND', 'Acta externa no encontrada.');
    const target = db.externalActs[idx];

    if (method === 'GET') {
      return { act: hydrateExternalAct(db, target) } as unknown as T;
    }

    if (method === 'PATCH') {
      if (body.actNumber !== undefined) target.actNumber = String(body.actNumber).trim();
      if (body.actType !== undefined) target.actType = body.actType as ActType;
      if (body.clientId !== undefined) target.clientId = body.clientId ? String(body.clientId) : null;
      if (body.clientName !== undefined) target.clientName = String(body.clientName).trim();
      if (body.representedCompany !== undefined) {
        target.representedCompany = String(body.representedCompany || 'SERTIC').trim() || 'SERTIC';
      }
      if (body.location !== undefined) target.location = body.location ? String(body.location).trim() : null;
      if (body.performedAt !== undefined) target.performedAt = String(body.performedAt);
      if (body.technicianName !== undefined) target.technicianName = String(body.technicianName).trim();
      if (body.clientSignerName !== undefined) {
        target.clientSignerName = body.clientSignerName ? String(body.clientSignerName).trim() : null;
      }
      if (body.clientSignerDoc !== undefined) {
        target.clientSignerDoc = body.clientSignerDoc ? String(body.clientSignerDoc).trim() : null;
      }
      if (body.summary !== undefined) target.summary = String(body.summary).trim();
      if (body.plainTextContent !== undefined) {
        target.plainTextContent = String(body.plainTextContent).trim();
      }
      if (body.driveFileUrl !== undefined) {
        target.driveFileUrl = body.driveFileUrl ? String(body.driveFileUrl).trim() : null;
      }
      if (body.driveFolderUrl !== undefined) {
        target.driveFolderUrl = body.driveFolderUrl ? String(body.driveFolderUrl).trim() : null;
      }
      target.updatedAt = nowIso;
      saveDemoDb(db);
      return { act: hydrateExternalAct(db, target) } as unknown as T;
    }

    if (method === 'DELETE') {
      db.externalActs.splice(idx, 1);
      saveDemoDb(db);
      return undefined as unknown as T;
    }
  }

  if (pathname === '/service-reports' && method === 'GET') {
    const visibleReports = db.reports
      .filter((rep) => {
        const act = db.activities.find((a) => a.id === rep.activityId);
        if (!act) return true;
        if (currentUser.role === 'TECNICO') return act.technicianId === currentUser.id;
        if (currentUser.role === 'CLIENTE' && currentUser.clientId) {
          return act.clientId === currentUser.clientId;
        }
        return true;
      })
      .sort((a, b) => Date.parse(b.signedAt) - Date.parse(a.signedAt))
      .map((rep) => hydrateReport(db, rep));

    return { reports: visibleReports } as unknown as T;
  }

  if (pathname === '/service-reports' && method === 'POST') {
    const activityId = String(body.activityId || '');
    const act = db.activities.find((a) => a.id === activityId);
    if (!act) {
      throw new ApiError(404, 'ACTIVITY_NOT_FOUND', 'La actividad seleccionada no existe.');
    }

    const existing = db.reports.find((r) => r.activityId === activityId);
    if (existing) {
      return { report: hydrateReport(db, existing), idempotent: true } as unknown as T;
    }

    const seq = db.nextReportSeq || db.reports.length + 1;
    db.nextReportSeq = seq + 1;
    const reportNumber = `ACTA-2026-${String(seq).padStart(4, '0')}`;

    const workPerformed = String(body.workPerformed || '').trim();
    const summary = body.summary
      ? String(body.summary).trim()
      : workPerformed.length > 110
        ? `${workPerformed.slice(0, 107)}...`
        : workPerformed;

    if (Array.isArray(body.checklist)) {
      act.checklist = body.checklist as ChecklistItem[];
    }
    act.status = 'COMPLETADA';
    act.completedAt = nowIso;
    act.updatedAt = nowIso;

    const newReport: DemoServiceReportRecord = {
      id: makeId('rep'),
      clientUuid: String(body.clientUuid || makeId('uuid')),
      reportNumber,
      activityId: act.id,
      summary,
      workPerformed,
      recommendations: body.recommendations ? String(body.recommendations) : null,
      technicianSignature: String(body.technicianSignature || ''),
      technicianSignedName: String(body.technicianSignedName || currentUser.fullName),
      technicianSignedDoc: body.technicianSignedDoc ? String(body.technicianSignedDoc) : null,
      clientSignature: String(body.clientSignature || ''),
      clientSignerName: String(body.clientSignerName || ''),
      clientSignerDoc: String(body.clientSignerDoc || ''),
      clientSignerRole: body.clientSignerRole ? String(body.clientSignerRole) : null,
      signedAt: body.signedAt ? String(body.signedAt) : nowIso,
      emailStatus: 'ENVIADO',
      createdAt: nowIso,
    };

    db.reports.unshift(newReport);
    saveDemoDb(db);

    return {
      report: hydrateReport(db, newReport),
      idempotent: false,
    } as unknown as T;
  }

  const reportMatch = pathname.match(/^\/service-reports\/([^/]+)$/);
  if (reportMatch && method === 'GET') {
    const rep = db.reports.find((r) => r.id === reportMatch[1]);
    if (!rep) throw new ApiError(404, 'NOT_FOUND', 'Acta no encontrada.');
    return { report: hydrateReport(db, rep) } as unknown as T;
  }

  // -------------------------------------------------------------------------
  // 6.5. TASKS / TAREAS PENDIENTES (/tasks/*)
  // -------------------------------------------------------------------------
  if (pathname === '/tasks/status' && method === 'GET') {
    return { module: 'tasks', status: 'active' } as unknown as T;
  }

  if (pathname === '/tasks/assignees' && method === 'GET') {
    if (currentUser.role === 'CLIENTE') {
      throw new ApiError(403, 'FORBIDDEN', 'Solo personal interno.');
    }
    const assignees = db.users
      .filter((u) => u.isActive && u.role !== 'CLIENTE')
      .map(toTaskUserBrief)
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'));
    return { assignees } as unknown as T;
  }

  if (pathname === '/tasks' && method === 'GET') {
    if (currentUser.role === 'CLIENTE') {
      throw new ApiError(403, 'FORBIDDEN', 'Solo personal interno.');
    }
    const isLeader = isOpsLeaderRole(currentUser.role);
    const statusFilter = query.get('status') as TaskStatus | null;
    const priorityFilter = query.get('priority') as RequestPriority | null;
    const assigneeId = query.get('assigneeId');
    const onlyMine = query.get('onlyMine') === 'true';
    const onlyOverdue = query.get('onlyOverdue') === 'true';
    const sharedOnly = query.get('sharedOnly') === 'true';
    const search = (query.get('search') || '').trim().toLowerCase();

    const scoped = db.tasks
      .filter((t) => {
        if (!isLeader) {
          if (t.createdById !== currentUser.id && !t.assigneeIds.includes(currentUser.id)) {
            return false;
          }
        } else if (onlyMine) {
          if (!t.assigneeIds.includes(currentUser.id)) return false;
        } else if (assigneeId) {
          if (!t.assigneeIds.includes(assigneeId)) return false;
        }
        if (statusFilter && t.status !== statusFilter) return false;
        if (priorityFilter && t.priority !== priorityFilter) return false;
        if (search) {
          const client = t.clientId ? db.clients.find((c) => c.id === t.clientId) : null;
          const hay = `${t.title} ${t.description || ''} ${client?.name || ''}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .map((t) => hydrateDemoTask(db, t));

    const todayKey = toDemoDateKey(new Date());
    const counts: TaskCounts = {
      total: scoped.length,
      pending: scoped.filter((t) => t.status === 'PENDIENTE' || t.status === 'EN_PROGRESO').length,
      overdue: scoped.filter(
        (t) => (t.status === 'PENDIENTE' || t.status === 'EN_PROGRESO') && t.isOverdue,
      ).length,
      today: scoped.filter(
        (t) =>
          (t.status === 'PENDIENTE' || t.status === 'EN_PROGRESO') &&
          t.effectiveDateKey === todayKey,
      ).length,
      shared: scoped.filter((t) => t.isShared || t.assignees.length > 1).length,
      completed: scoped.filter((t) => t.status === 'COMPLETADA').length,
    };

    let filtered = scoped;
    if (onlyOverdue) filtered = filtered.filter((t) => t.isOverdue);
    if (sharedOnly) filtered = filtered.filter((t) => t.isShared || t.assignees.length > 1);

    filtered.sort((a, b) => {
      if (a.effectiveDateKey !== b.effectiveDateKey) {
        return a.effectiveDateKey.localeCompare(b.effectiveDateKey);
      }
      if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
      return b.delayDays - a.delayDays;
    });

    return { tasks: filtered, counts } as unknown as T;
  }

  if (pathname === '/tasks' && method === 'POST') {
    if (currentUser.role === 'CLIENTE') {
      throw new ApiError(403, 'FORBIDDEN', 'Solo personal interno.');
    }
    const isLeader = isOpsLeaderRole(currentUser.role);
    const rawIds = Array.isArray(body.assigneeIds)
      ? body.assigneeIds.map((id) => String(id)).filter(Boolean)
      : [currentUser.id];
    const assigneeIds = Array.from(new Set(rawIds.length > 0 ? rawIds : [currentUser.id]));
    if (!isLeader && !assigneeIds.includes(currentUser.id)) {
      throw new ApiError(
        403,
        'FORBIDDEN_ASSIGNMENT',
        'Solo el Líder Operativo puede asignar tareas a otros sin incluirse.',
      );
    }

    const newTask: DemoTaskRecord = {
      id: makeId('task'),
      title: String(body.title || '').trim(),
      description: body.description ? String(body.description).trim() : null,
      dueDate: toDemoDateKey(String(body.dueDate || nowIso)),
      priority: (body.priority as RequestPriority) || 'MEDIA',
      status: 'PENDIENTE',
      isShared: Boolean(body.isShared) || assigneeIds.length > 1,
      clientId: body.clientId ? String(body.clientId) : null,
      createdById: currentUser.id,
      completedById: null,
      completedAt: null,
      assigneeIds,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.tasks.unshift(newTask);
    saveDemoDb(db);
    return { task: hydrateDemoTask(db, newTask) } as unknown as T;
  }

  const taskIdMatch = pathname.match(/^\/tasks\/([^/]+)$/);
  if (taskIdMatch) {
    if (currentUser.role === 'CLIENTE') {
      throw new ApiError(403, 'FORBIDDEN', 'Solo personal interno.');
    }
    const idx = db.tasks.findIndex((t) => t.id === taskIdMatch[1]);
    if (idx === -1) throw new ApiError(404, 'TASK_NOT_FOUND', 'Tarea no encontrada.');
    const target = db.tasks[idx];

    if (method === 'PATCH') {
      if (body.title !== undefined) target.title = String(body.title).trim();
      if (body.description !== undefined) {
        target.description = body.description ? String(body.description).trim() : null;
      }
      if (body.dueDate !== undefined) target.dueDate = toDemoDateKey(String(body.dueDate));
      if (body.priority !== undefined) target.priority = body.priority as RequestPriority;
      if (body.clientId !== undefined) {
        target.clientId = body.clientId ? String(body.clientId) : null;
      }
      if (Array.isArray(body.assigneeIds) && body.assigneeIds.length > 0) {
        target.assigneeIds = Array.from(new Set(body.assigneeIds.map((id) => String(id))));
        target.isShared = Boolean(body.isShared) || target.assigneeIds.length > 1;
      } else if (body.isShared !== undefined) {
        target.isShared = Boolean(body.isShared) || target.assigneeIds.length > 1;
      }
      if (body.status !== undefined) {
        target.status = body.status as TaskStatus;
        if (target.status === 'COMPLETADA') {
          target.completedById = currentUser.id;
          target.completedAt = nowIso;
        } else {
          target.completedById = null;
          target.completedAt = null;
        }
      }
      target.updatedAt = nowIso;
      saveDemoDb(db);
      return { task: hydrateDemoTask(db, target) } as unknown as T;
    }

    if (method === 'DELETE') {
      db.tasks.splice(idx, 1);
      saveDemoDb(db);
      return undefined as unknown as T;
    }
  }

  // -------------------------------------------------------------------------
  // 7. EQUIPMENT / EQUIPOS (/equipment/*)
  // -------------------------------------------------------------------------
  if (pathname === '/equipment/status' && method === 'GET') {
    return { module: 'equipment', stage: 5, status: 'active' } as unknown as T;
  }

  if (pathname === '/equipment' && method === 'GET') {
    const statusFilter = query.get('status') as EquipmentStatus | null;
    const clientIdFilter = query.get('clientId');
    const search = (query.get('search') || '').trim().toLowerCase();

    const visibleClients =
      currentUser.role === 'CLIENTE'
        ? currentUser.clientId
          ? db.clients.filter((c) => c.id === currentUser.clientId && c.isActive)
          : []
        : db.clients.filter((c) => c.isActive);

    const visibleEquipment = db.equipment
      .filter((eq) => {
        if (!eq.isActive) return false;
        if (currentUser.role === 'CLIENTE') {
          return Boolean(currentUser.clientId && eq.clientId === currentUser.clientId);
        }
        return true;
      })
      .map((eq) => hydrateEquipment(db, eq));

    const counts = computeEquipmentCounts(visibleEquipment);
    const companies = buildDemoCompaniesSummary(visibleEquipment, visibleClients);

    const filtered = visibleEquipment.filter((item) => {
      if (statusFilter && item.status !== statusFilter) return false;
      if (clientIdFilter && item.clientId !== clientIdFilter) return false;
      if (search) {
        const haystack = [
          item.name,
          item.serialNumber,
          item.category || '',
          item.brand || '',
          item.model || '',
          item.client?.name || '',
          item.location || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    return {
      equipment: filtered,
      counts,
      companies,
    } as unknown as T;
  }

  const eqSerialMatch = pathname.match(/^\/equipment\/serial\/([^/]+)$/);
  if (eqSerialMatch && method === 'GET') {
    const targetSerial = decodeURIComponent(eqSerialMatch[1]).trim().toUpperCase();
    const found = db.equipment.find(
      (eq) => eq.isActive && eq.serialNumber.toUpperCase() === targetSerial,
    );
    if (!found) {
      throw new ApiError(
        404,
        'EQUIPMENT_NOT_FOUND',
        `No se encontró ningún equipo con serial "${targetSerial}".`,
      );
    }
    if (currentUser.role === 'CLIENTE' && found.clientId !== currentUser.clientId) {
      throw new ApiError(403, 'FORBIDDEN', 'No tienes permisos para consultar este equipo.');
    }
    return { equipment: hydrateEquipment(db, found) } as unknown as T;
  }

  const eqEventsMatch = pathname.match(/^\/equipment\/([^/]+)\/events$/);
  if (eqEventsMatch && method === 'POST') {
    if (currentUser.role === 'CLIENTE') {
      throw new ApiError(403, 'FORBIDDEN', 'No tienes permisos para registrar eventos.');
    }
    const target = db.equipment.find((eq) => eq.id === eqEventsMatch[1] && eq.isActive);
    if (!target) {
      throw new ApiError(404, 'EQUIPMENT_NOT_FOUND', 'El equipo solicitado no existe.');
    }

    const newEvent: DemoEquipmentEventRecord = {
      id: makeId('ev'),
      equipmentId: target.id,
      type: (body.type as EquipmentEventType) || 'MANTENIMIENTO',
      title: String(body.title || '').trim(),
      description: body.description ? String(body.description) : null,
      eventDate: String(body.eventDate || nowIso),
      createdById: currentUser.id,
      createdAt: nowIso,
    };

    target.events.push(newEvent);
    target.updatedAt = nowIso;
    saveDemoDb(db);

    return {
      equipment: hydrateEquipment(db, target),
      event: newEvent,
    } as unknown as T;
  }

  if (pathname === '/equipment' && method === 'POST') {
    if (currentUser.role !== 'ADMIN') {
      throw new ApiError(403, 'FORBIDDEN', 'Solo un administrador puede registrar equipos.');
    }

    const serialNumber = String(body.serialNumber || '').trim().toUpperCase();
    if (!serialNumber || !body.name) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Nombre y serial del equipo son obligatorios.');
    }
    if (db.equipment.some((eq) => eq.serialNumber.toUpperCase() === serialNumber)) {
      throw new ApiError(
        409,
        'SERIAL_EXISTS',
        `Ya existe un equipo registrado con el serial ${serialNumber}.`,
      );
    }

    const status = (body.status as EquipmentStatus) || 'BODEGA';
    const clientId = body.clientId ? String(body.clientId) : null;
    if (status === 'ALQUILADO' && !clientId) {
      throw new ApiError(
        400,
        'CLIENT_REQUIRED',
        'Debes seleccionar una empresa cliente para un equipo alquilado.',
      );
    }

    const newId = makeId('eq');
    const assignedClient = clientId ? db.clients.find((c) => c.id === clientId) : null;
    const resolvedLocation = body.location
      ? String(body.location).trim()
      : status === 'BODEGA'
        ? 'En bodega'
        : assignedClient?.address || null;

    const events: DemoEquipmentEventRecord[] = [
      {
        id: makeId('ev'),
        equipmentId: newId,
        type: status === 'ALQUILADO' ? 'ENTREGA' : 'MANTENIMIENTO',
        title:
          status === 'ALQUILADO'
            ? 'Entrega e instalación en cliente'
            : 'Registro inicial en inventario SERTIC',
        description: body.notes ? String(body.notes) : null,
        eventDate: nowIso,
        createdById: currentUser.id,
        createdAt: nowIso,
      },
    ];

    if (body.nextMaintenanceDate) {
      events.push({
        id: makeId('ev'),
        equipmentId: newId,
        type: 'PROGRAMADO',
        title: 'Mantenimiento programado',
        description: null,
        eventDate: String(body.nextMaintenanceDate),
        createdById: currentUser.id,
        createdAt: nowIso,
      });
    }

    const newEquipment: DemoEquipmentRecord = {
      id: newId,
      name: String(body.name).trim(),
      serialNumber,
      category: body.category ? String(body.category) : null,
      brand: body.brand ? String(body.brand) : null,
      model: body.model ? String(body.model) : null,
      status,
      clientId,
      location: resolvedLocation,
      notes: body.notes ? String(body.notes) : null,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
      events,
    };

    db.equipment.unshift(newEquipment);
    saveDemoDb(db);
    return { equipment: hydrateEquipment(db, newEquipment) } as unknown as T;
  }

  const eqIdMatch = pathname.match(/^\/equipment\/([^/]+)$/);
  if (eqIdMatch) {
    const target = db.equipment.find((eq) => eq.id === eqIdMatch[1] && eq.isActive);
    if (!target) {
      throw new ApiError(404, 'EQUIPMENT_NOT_FOUND', 'El equipo solicitado no existe.');
    }

    if (method === 'GET') {
      if (currentUser.role === 'CLIENTE' && target.clientId !== currentUser.clientId) {
        throw new ApiError(403, 'FORBIDDEN', 'No tienes permisos para consultar este equipo.');
      }
      return { equipment: hydrateEquipment(db, target) } as unknown as T;
    }

    if (method === 'PATCH') {
      if (currentUser.role === 'CLIENTE') {
        throw new ApiError(403, 'FORBIDDEN', 'No tienes permisos para editar equipos.');
      }
      if (currentUser.role === 'ADMIN') {
        if (body.name !== undefined) target.name = String(body.name).trim();
        if (body.serialNumber !== undefined) {
          target.serialNumber = String(body.serialNumber).trim().toUpperCase();
        }
        if (body.category !== undefined) {
          target.category = body.category ? String(body.category) : null;
        }
        if (body.brand !== undefined) target.brand = body.brand ? String(body.brand) : null;
        if (body.model !== undefined) target.model = body.model ? String(body.model) : null;
        if (body.clientId !== undefined) {
          target.clientId = body.clientId ? String(body.clientId) : null;
        }
      }
      if (body.status !== undefined) {
        target.status = body.status as EquipmentStatus;
        if (target.status === 'BODEGA' && body.clientId === undefined) {
          target.clientId = null;
        }
      }
      if (body.location !== undefined) {
        target.location = body.location ? String(body.location) : null;
      }
      if (body.notes !== undefined) {
        target.notes = body.notes ? String(body.notes) : null;
      }
      target.updatedAt = nowIso;
      saveDemoDb(db);
      return { equipment: hydrateEquipment(db, target) } as unknown as T;
    }

    if (method === 'DELETE') {
      if (currentUser.role !== 'ADMIN') {
        throw new ApiError(403, 'FORBIDDEN', 'Solo un administrador puede eliminar equipos.');
      }
      target.isActive = false;
      target.updatedAt = nowIso;
      saveDemoDb(db);
      return { deleted: true, id: target.id } as unknown as T;
    }
  }

  throw new ApiError(404, 'ENDPOINT_NOT_FOUND', `Ruta demo no implementada: ${method} ${pathname}`);
}

export type { SessionUser };
