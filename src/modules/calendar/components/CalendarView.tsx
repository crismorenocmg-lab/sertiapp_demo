import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSignature,
  MapPin,
  Play,
  Plus,
  RefreshCw,
  User as UserIcon,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import { ApiError } from '../../../core/api/http-client';
import type { SessionUser } from '../../../core/storage/offline-session';
import { useToast } from '../../../core/ui/toast.context';
import { tasksApi } from '../../tasks/tasks.service';
import { calendarApi } from '../calendar.service';
import {
  SHORT_EXCEPTION_MAX_MINUTES,
  WEEKLY_HOURS_LIMIT,
  type ActivityOverlapAlert,
  type ActivityStatus,
  type CalendarActivityItem,
  type CalendarCatalogService,
  type CalendarClientOption,
  type CalendarSummary,
  type CalendarTechnicianOption,
  type RequestPriority,
  type TemporaryTechnicianItem,
  type WeeklyHoursSummaryItem,
} from '../calendar.types';
import { TemporaryTechniciansModal } from './TemporaryTechniciansModal';
import { WeeklyScheduleGrid } from './WeeklyScheduleGrid';

interface CalendarViewProps {
  user: SessionUser;
  isOnline: boolean;
  onCreateReport?: (activityId: string) => void;
  onNavigateToTasks?: () => void;
}

type ViewMode = 'month' | 'week';

const WEEKDAY_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const QUICK_EQUIPMENT_SUGGESTIONS = [
  'Portátil de diagnóstico',
  'Ponchadora RJ45',
  'Tester de red',
  'Escalera',
  'Kit destornilladores',
  'Sopladora',
  'Multímetro',
  'Patch cords Cat6A',
  'Cable consola',
  'Etiquetadora',
];

const STATUS_LABELS: Record<ActivityStatus, string> = {
  PENDIENTE: 'Pendiente',
  EN_PROGRESO: 'En curso',
  COMPLETADA: 'Hecho',
  CANCELADA: 'Cancelada',
};

const PRIORITY_LABELS: Record<RequestPriority, string> = {
  BAJA: 'Baja',
  MEDIA: 'Media',
  ALTA: 'Alta',
  URGENTE: 'Urgente',
};

const EMPTY_SUMMARY: CalendarSummary = {
  total: 0,
  PENDIENTE: 0,
  EN_PROGRESO: 0,
  COMPLETADA: 0,
  CANCELADA: 0,
};

function getStartOfWeek(date: Date): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = result.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  result.setDate(result.getDate() + diff);
  result.setHours(0, 0, 0, 0);
  return result;
}

function getEndOfDay(date: Date): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setHours(23, 59, 59, 999);
  return result;
}

function toDayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function toLocalDateTimeInput(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function addMinutesLocalInput(startValue: string, minutes: number): string {
  const parsed = new Date(startValue);
  if (Number.isNaN(parsed.getTime())) return startValue;
  return toLocalDateTimeInput(new Date(parsed.getTime() + minutes * 60 * 1000));
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatHourRange(startIso: string, endIso: string): string {
  return `${formatTime(startIso)} – ${formatTime(endIso)}`;
}

function encodeAssignee(
  technicianId?: string | null,
  temporaryTechnicianId?: string | null,
): string {
  if (technicianId) return `user:${technicianId}`;
  if (temporaryTechnicianId) return `temp:${temporaryTechnicianId}`;
  return '';
}

function decodeAssignee(value: string): {
  technicianId: string | null;
  temporaryTechnicianId: string | null;
} {
  if (value.startsWith('user:')) {
    return { technicianId: value.slice(5), temporaryTechnicianId: null };
  }
  if (value.startsWith('temp:')) {
    return { technicianId: null, temporaryTechnicianId: value.slice(5) };
  }
  return { technicianId: null, temporaryTechnicianId: null };
}

function getAssigneeDisplayName(act: CalendarActivityItem): string {
  if (act.technician) return act.technician.fullName;
  if (act.temporaryTechnician) return `${act.temporaryTechnician.fullName} (Temp)`;
  return 'Sin asignar';
}

function normalizeSite(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function checkLiveOverlapPreview(
  activities: CalendarActivityItem[],
  excludeId: string | null,
  assigneeValue: string,
  startIso: string,
  endIso: string,
  location: string,
): Array<{ title: string; sameSite: boolean; isException: boolean; overlapMinutes: number }> {
  if (!assigneeValue || !startIso || !endIso) return [];
  const startMs = Date.parse(startIso);
  const endMs = Date.parse(endIso);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return [];

  const { technicianId, temporaryTechnicianId } = decodeAssignee(assigneeValue);
  const normLoc = normalizeSite(location);
  const draftDurMin = Math.round((endMs - startMs) / 60000);

  const hits: Array<{ title: string; sameSite: boolean; isException: boolean; overlapMinutes: number }> = [];
  for (const act of activities) {
    if (act.id === excludeId || act.status === 'CANCELADA') continue;
    const sameAssignee = technicianId
      ? act.technicianId === technicianId
      : Boolean(temporaryTechnicianId && act.temporaryTechnicianId === temporaryTechnicianId);
    if (!sameAssignee) continue;

    const aStart = Date.parse(act.scheduledStart);
    const aEnd = Date.parse(act.scheduledEnd);
    const overlapStart = Math.max(startMs, aStart);
    const overlapEnd = Math.min(endMs, aEnd);
    if (overlapEnd <= overlapStart) continue;

    const overlapMinutes = Math.round((overlapEnd - overlapStart) / 60000);
    const otherDurMin = Math.round((aEnd - aStart) / 60000);
    const sameSite = Boolean(normLoc && normalizeSite(act.location) === normLoc);
    const isException =
      sameSite &&
      Math.min(draftDurMin, otherDurMin) <= SHORT_EXCEPTION_MAX_MINUTES &&
      overlapMinutes <= SHORT_EXCEPTION_MAX_MINUTES;

    hits.push({ title: act.title, sameSite, isException, overlapMinutes });
  }
  return hits;
}

function SuggestedEquipmentEditor({
  items,
  onChange,
}: {
  items: string[];
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState('');

  const addItem = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    if (items.some((i) => i.toLowerCase() === clean.toLowerCase())) {
      setDraft('');
      return;
    }
    onChange([...items, clean]);
    setDraft('');
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addItem(draft);
            }
          }}
          placeholder="Ej: Escalera, Ponchadora, Switch 24p..."
          className="field-input flex-1 text-sm"
        />
        <button
          type="button"
          onClick={() => addItem(draft)}
          className="btn ghost sm"
        >
          <Plus className="w-3.5 h-3.5" />
          Añadir
        </button>
      </div>

      {items.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item) => (
            <span
              key={item}
              className="tag blue inline-flex items-center gap-1"
              style={{ fontSize: '12px' }}
            >
              {item}
              <button
                type="button"
                onClick={() => onChange(items.filter((x) => x !== item))}
                aria-label={`Quitar ${item}`}
                className="opacity-70 hover:opacity-100"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-1">
        {QUICK_EQUIPMENT_SUGGESTIONS.filter(
          (sug) => !items.some((i) => i.toLowerCase() === sug.toLowerCase()),
        )
          .slice(0, 6)
          .map((sug) => (
            <button
              key={sug}
              type="button"
              onClick={() => addItem(sug)}
              className="text-[11px] px-2 py-0.5 rounded-full border border-[var(--line)] hover:border-[var(--blue)] transition"
              style={{ color: 'var(--muted)' }}
            >
              + {sug}
            </button>
          ))}
      </div>
    </div>
  );
}

export function CalendarView({
  user,
  isOnline,
  onCreateReport,
  onNavigateToTasks,
}: CalendarViewProps) {
  const { showToast } = useToast();
  const isOpsLeader = user.role === 'ADMIN' || user.role === 'LIDER_OPERATIVO';
  const isTechnician = user.role === 'TECNICO';

  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => toDayKey(new Date()));

  const [activities, setActivities] = useState<CalendarActivityItem[]>([]);
  const [summary, setSummary] = useState<CalendarSummary>(EMPTY_SUMMARY);
  const [overlaps, setOverlaps] = useState<ActivityOverlapAlert[]>([]);
  const [weeklyHours, setWeeklyHours] = useState<WeeklyHoursSummaryItem[]>([]);
  const [unassignedCount, setUnassignedCount] = useState(0);

  const [catalog, setCatalog] = useState<CalendarCatalogService[]>([]);
  const [clients, setClients] = useState<CalendarClientOption[]>([]);
  const [technicians, setTechnicians] = useState<CalendarTechnicianOption[]>([]);
  const [tempTechnicians, setTempTechnicians] = useState<TemporaryTechnicianItem[]>([]);
  const [companySuggestions, setCompanySuggestions] = useState<string[]>(['SERTIC']);
  const [taskCountByDay, setTaskCountByDay] = useState<
    Record<string, { total: number; overdue: number }>
  >({});

  // Filtro unificado: "" | "unassigned" | "user:<id>" | "temp:<id>"
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [clientFilter, setClientFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<ActivityStatus | ''>('');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showTempModal, setShowTempModal] = useState(false);

  // Modal nueva actividad
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createClientId, setCreateClientId] = useState('');
  const [createAssignee, setCreateAssignee] = useState('');
  const [createServiceId, setCreateServiceId] = useState('');
  const [createCompany, setCreateCompany] = useState('SERTIC');
  const [createEquipment, setCreateEquipment] = useState<string[]>([]);
  const [createTitle, setCreateTitle] = useState('');
  const [createDescription, setCreateDescription] = useState('');
  const [createLocation, setCreateLocation] = useState('');
  const [createPriority, setCreatePriority] = useState<RequestPriority>('MEDIA');
  const [createStart, setCreateStart] = useState('');
  const [createEnd, setCreateEnd] = useState('');
  const [createNotes, setCreateNotes] = useState('');

  // Modal detalle / gestión
  const [selectedActivity, setSelectedActivity] = useState<CalendarActivityItem | null>(null);
  const [editStatus, setEditStatus] = useState<ActivityStatus>('PENDIENTE');
  const [editAssignee, setEditAssignee] = useState('');
  const [editCompany, setEditCompany] = useState('SERTIC');
  const [editEquipment, setEditEquipment] = useState<string[]>([]);
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editPriority, setEditPriority] = useState<RequestPriority>('MEDIA');
  const [editNotes, setEditNotes] = useState('');
  const [savingDetail, setSavingDetail] = useState(false);

  const { rangeDays, rangeStart, rangeEnd, periodTitle } = useMemo(() => {
    if (viewMode === 'week') {
      const start = getStartOfWeek(anchorDate);
      const days: Date[] = [];
      for (let i = 0; i < 7; i += 1) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        days.push(d);
      }
      const end = getEndOfDay(days[6]);
      const startLabel = start.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
      const endLabel = days[6].toLocaleDateString('es-CO', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      return {
        rangeDays: days,
        rangeStart: start,
        rangeEnd: end,
        periodTitle: `${startLabel} – ${endLabel}`,
      };
    }

    const firstOfMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    const lastOfMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0);
    const gridStart = getStartOfWeek(firstOfMonth);
    const lastWeekStart = getStartOfWeek(lastOfMonth);
    const gridEnd = getEndOfDay(
      new Date(lastWeekStart.getFullYear(), lastWeekStart.getMonth(), lastWeekStart.getDate() + 6),
    );

    const days: Date[] = [];
    const cursor = new Date(gridStart);
    while (cursor <= gridEnd) {
      days.push(new Date(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }

    const monthName = anchorDate.toLocaleDateString('es-CO', {
      month: 'long',
      year: 'numeric',
    });

    return {
      rangeDays: days,
      rangeStart: gridStart,
      rangeEnd: gridEnd,
      periodTitle: monthName,
    };
  }, [anchorDate, viewMode]);

  const loadReferenceData = useCallback(async () => {
    try {
      const [catRes, cliRes, techRes, compRes] = await Promise.all([
        calendarApi.listCatalog(),
        calendarApi.listClients(),
        calendarApi.listTechnicians(),
        calendarApi.listRepresentedCompanies().catch(() => ({ companies: ['SERTIC'] })),
      ]);
      setCatalog(catRes.services);
      setClients(cliRes.clients);
      setTechnicians(techRes.technicians);
      setCompanySuggestions(compRes.companies.length > 0 ? compRes.companies : ['SERTIC']);

      if (isOpsLeader) {
        const tempRes = await calendarApi.listTemporaryTechnicians(true);
        setTempTechnicians(tempRes.technicians);
      }

      if (user.role !== 'CLIENTE') {
        const tasksRes = await tasksApi.listTasks().catch(() => null);
        if (tasksRes) {
          const map: Record<string, { total: number; overdue: number }> = {};
          for (const t of tasksRes.tasks) {
            if (t.status !== 'PENDIENTE' && t.status !== 'EN_PROGRESO') continue;
            const entry = map[t.effectiveDateKey] ?? { total: 0, overdue: 0 };
            entry.total += 1;
            if (t.isOverdue) entry.overdue += 1;
            map[t.effectiveDateKey] = entry;
          }
          setTaskCountByDay(map);
        }
      }
    } catch {
      // No bloquear vista si falla una referencia
    }
  }, [isOpsLeader]);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const isUnassignedFilter = assigneeFilter === 'unassigned';
      const decoded = decodeAssignee(isUnassignedFilter ? '' : assigneeFilter);

      const response = await calendarApi.listActivities({
        startDate: rangeStart.toISOString(),
        endDate: rangeEnd.toISOString(),
        technicianId: decoded.technicianId || undefined,
        temporaryTechnicianId: decoded.temporaryTechnicianId || undefined,
        unassignedOnly: isUnassignedFilter || undefined,
        clientId: clientFilter || undefined,
        status: statusFilter,
      });

      setActivities(response.activities);
      setSummary(response.summary);
      setOverlaps(response.overlaps ?? []);
      setWeeklyHours(response.weeklyHours ?? []);
      setUnassignedCount(response.unassignedCount ?? 0);
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError
          ? error.message
          : 'No se pudo cargar el calendario de actividades.',
      );
    } finally {
      setLoading(false);
    }
  }, [assigneeFilter, clientFilter, rangeEnd, rangeStart, statusFilter]);

  useEffect(() => {
    if (isOnline) {
      void loadReferenceData();
    }
  }, [isOnline, loadReferenceData]);

  useEffect(() => {
    if (isOnline) {
      void loadActivities();
    } else {
      setLoading(false);
    }
  }, [isOnline, loadActivities]);

  const activeTempTechnicians = useMemo(
    () => tempTechnicians.filter((t) => t.isActive),
    [tempTechnicians],
  );

  const activitiesByDay = useMemo(() => {
    const grouped = new Map<string, CalendarActivityItem[]>();
    for (const item of activities) {
      const key = toDayKey(new Date(item.scheduledStart));
      const list = grouped.get(key) || [];
      list.push(item);
      grouped.set(key, list);
    }
    return grouped;
  }, [activities]);

  const unassignedActivities = useMemo(
    () =>
      activities.filter(
        (act) => !act.technicianId && !act.temporaryTechnicianId && act.status !== 'CANCELADA',
      ),
    [activities],
  );

  const conflictOverlaps = useMemo(
    () => overlaps.filter((o) => o.severity === 'CONFLICT'),
    [overlaps],
  );
  const exceptionOverlaps = useMemo(
    () => overlaps.filter((o) => o.severity === 'SAME_SITE_SHORT_EXCEPTION'),
    [overlaps],
  );

  const createOverlapPreview = useMemo(
    () =>
      showCreateModal
        ? checkLiveOverlapPreview(
            activities,
            null,
            createAssignee,
            createStart,
            createEnd,
            createLocation,
          )
        : [],
    [activities, createAssignee, createEnd, createLocation, createStart, showCreateModal],
  );

  const editOverlapPreview = useMemo(
    () =>
      selectedActivity && isOpsLeader
        ? checkLiveOverlapPreview(
            activities,
            selectedActivity.id,
            editAssignee,
            editStart,
            editEnd,
            editLocation,
          )
        : [],
    [activities, editAssignee, editEnd, editLocation, editStart, isOpsLeader, selectedActivity],
  );

  const navigatePeriod = (direction: -1 | 1) => {
    setAnchorDate((prev) => {
      const next = new Date(prev);
      if (viewMode === 'week') {
        next.setDate(next.getDate() + direction * 7);
      } else {
        next.setMonth(next.getMonth() + direction);
        const targetDay = new Date(next.getFullYear(), next.getMonth(), 1);
        setSelectedDayKey(toDayKey(targetDay));
      }
      return next;
    });
  };

  const goToToday = () => {
    const now = new Date();
    setAnchorDate(now);
    setSelectedDayKey(toDayKey(now));
  };

  const openCreateModal = (day?: Date, startHour = 9) => {
    const baseDate = day ? new Date(day) : parseDayKey(selectedDayKey);
    baseDate.setHours(startHour, 0, 0, 0);
    const defaultService = catalog[0];
    const startStr = toLocalDateTimeInput(baseDate);
    const endStr = addMinutesLocalInput(startStr, defaultService?.estimatedMinutes || 90);

    const firstClient = clients[0];
    setCreateClientId(firstClient?.id || '');
    setCreateAssignee(
      assigneeFilter && assigneeFilter !== 'unassigned' ? assigneeFilter : '',
    );
    setCreateServiceId(defaultService?.id || '');
    setCreateCompany('SERTIC');
    setCreateEquipment(
      Array.isArray(defaultService?.defaultSuggestedEquipment)
        ? [...defaultService.defaultSuggestedEquipment]
        : [],
    );
    setCreateTitle('');
    setCreateDescription('');
    setCreateLocation(firstClient?.address || '');
    setCreatePriority('MEDIA');
    setCreateStart(startStr);
    setCreateEnd(endStr);
    setCreateNotes('');
    setShowCreateModal(true);
    setErrorMsg(null);
  };

  const handleCreateClientChange = (clientId: string) => {
    setCreateClientId(clientId);
    const selected = clients.find((c) => c.id === clientId);
    if (selected?.address && !createLocation.trim()) {
      setCreateLocation(selected.address);
    }
  };

  const handleCreateServiceChange = (serviceId: string) => {
    setCreateServiceId(serviceId);
    const selected = catalog.find((s) => s.id === serviceId);
    if (selected && createStart) {
      setCreateEnd(addMinutesLocalInput(createStart, selected.estimatedMinutes));
    }
    if (selected?.defaultSuggestedEquipment && selected.defaultSuggestedEquipment.length > 0) {
      setCreateEquipment(selected.defaultSuggestedEquipment);
    }
  };

  const handleCreateStartChange = (nextStart: string) => {
    setCreateStart(nextStart);
    const selected = catalog.find((s) => s.id === createServiceId);
    const duration = selected?.estimatedMinutes || 90;
    if (nextStart) {
      setCreateEnd(addMinutesLocalInput(nextStart, duration));
    }
  };

  const handleCreateSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setCreating(true);
    setErrorMsg(null);

    try {
      const { technicianId, temporaryTechnicianId } = decodeAssignee(createAssignee);
      const res = await calendarApi.createActivity({
        clientId: createClientId,
        technicianId,
        temporaryTechnicianId,
        serviceId: createServiceId || null,
        representedCompany: createCompany.trim() || 'SERTIC',
        suggestedEquipment: createEquipment,
        title: createTitle.trim(),
        description: createDescription.trim() || null,
        location: createLocation.trim(),
        priority: createPriority,
        scheduledStart: new Date(createStart).toISOString(),
        scheduledEnd: new Date(createEnd).toISOString(),
        technicalNotes: createNotes.trim() || null,
      });

      setShowCreateModal(false);
      if (res.overlaps && res.overlaps.length > 0) {
        const hasConflict = res.overlaps.some((o) => o.severity === 'CONFLICT');
        showToast(
          hasConflict
            ? 'Actividad programada con alerta de conflicto de horario'
            : 'Actividad programada (excepción mismo sitio ≤ 60 min)',
        );
      } else {
        showToast(
          technicianId || temporaryTechnicianId
            ? 'Actividad programada'
            : 'Actividad guardada como sin asignar',
        );
      }
      await Promise.all([loadActivities(), loadReferenceData()]);
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'No se pudo programar la actividad.',
      );
    } finally {
      setCreating(false);
    }
  };

  const openDetailModal = (item: CalendarActivityItem) => {
    setSelectedActivity(item);
    setEditStatus(item.status);
    setEditAssignee(encodeAssignee(item.technicianId, item.temporaryTechnicianId));
    setEditCompany(item.representedCompany || 'SERTIC');
    setEditEquipment(Array.isArray(item.suggestedEquipment) ? [...item.suggestedEquipment] : []);
    setEditStart(toLocalDateTimeInput(item.scheduledStart));
    setEditEnd(toLocalDateTimeInput(item.scheduledEnd));
    setEditLocation(item.location);
    setEditPriority(item.priority);
    setEditNotes(item.technicalNotes || '');
    setErrorMsg(null);
  };

  const handleUpdateDetail = async (event: FormEvent, forcedStatus?: ActivityStatus) => {
    event.preventDefault();
    if (!selectedActivity) return;
    setSavingDetail(true);
    setErrorMsg(null);

    try {
      const targetStatus = forcedStatus ?? editStatus;
      let overlapRes: ActivityOverlapAlert[] = [];

      if (isOpsLeader) {
        const { technicianId, temporaryTechnicianId } = decodeAssignee(editAssignee);
        const res = await calendarApi.updateActivity(selectedActivity.id, {
          status: targetStatus,
          technicianId,
          temporaryTechnicianId,
          representedCompany: editCompany.trim() || 'SERTIC',
          suggestedEquipment: editEquipment,
          scheduledStart: new Date(editStart).toISOString(),
          scheduledEnd: new Date(editEnd).toISOString(),
          location: editLocation.trim(),
          priority: editPriority,
          technicalNotes: editNotes.trim() || null,
        });
        overlapRes = res.overlaps ?? [];
      } else if (isTechnician) {
        await calendarApi.updateActivity(selectedActivity.id, {
          status:
            targetStatus === 'EN_PROGRESO' || targetStatus === 'COMPLETADA'
              ? targetStatus
              : undefined,
          technicalNotes: editNotes.trim() || null,
        });
      }

      setSelectedActivity(null);
      if (overlapRes.some((o) => o.severity === 'CONFLICT')) {
        showToast('Actualizada con conflicto de horario detectado');
      } else if (overlapRes.length > 0) {
        showToast('Actualizada (excepción mismo sitio ≤ 60 min)');
      } else {
        showToast(
          forcedStatus === 'EN_PROGRESO'
            ? 'Servicio iniciado'
            : forcedStatus === 'COMPLETADA'
              ? 'Servicio completado'
              : 'Actividad actualizada',
        );
      }
      await Promise.all([loadActivities(), loadReferenceData()]);
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'No se pudo actualizar la actividad.',
      );
    } finally {
      setSavingDetail(false);
    }
  };

  const todayKey = toDayKey(new Date());
  const currentMonth = anchorDate.getMonth();
  const selectedDateObj = parseDayKey(selectedDayKey);
  const selectedDayActivities = activitiesByDay.get(selectedDayKey) || [];
  const filteredBySingleTechnician =
    assigneeFilter.startsWith('user:') || assigneeFilter.startsWith('temp:');

  return (
    <div>
      <datalist id="represented-company-options">
        {companySuggestions.map((company) => (
          <option key={company} value={company} />
        ))}
      </datalist>

      <div className="page-head">
        <div>
          <h1>Calendario</h1>
          <p>
            {isOpsLeader
              ? 'Agenda semanal por franjas horarias, carga de 42h y alertas operativas.'
              : isTechnician
                ? 'Tus actividades asignadas, empresa representada y equipo sugerido.'
                : 'Programación de servicios.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="chips" style={{ marginBottom: 0 }}>
            <button
              type="button"
              aria-pressed={viewMode === 'week'}
              onClick={() => setViewMode('week')}
            >
              Semana
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'month'}
              onClick={() => setViewMode('month')}
            >
              Mes
            </button>
          </div>

          {isOpsLeader && (
            <button
              type="button"
              onClick={() => setShowTempModal(true)}
              disabled={!isOnline}
              className="btn ghost sm"
            >
              <UserPlus className="w-4 h-4" />
              Temporales ({activeTempTechnicians.length})
            </button>
          )}

          <button
            type="button"
            onClick={() => void loadActivities()}
            disabled={!isOnline || loading}
            className="btn ghost sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>

          {isOpsLeader && (
            <button
              type="button"
              onClick={() => openCreateModal()}
              disabled={!isOnline}
              className="btn sm"
            >
              <Plus className="w-4 h-4" />
              Programar
            </button>
          )}
        </div>
      </div>

      {!isOnline && (
        <div className="banner warn mb-4">
          Sin conexión: el calendario requiere conectividad con el servidor para sincronizar la programación.
        </div>
      )}

      {errorMsg && <div className="banner error mb-4">{errorMsg}</div>}

      {/* Filtros y resumen */}
      <div className="panel mb-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="tag">Total: {summary.total}</span>
          <span className="tag">Pendientes: {summary.PENDIENTE}</span>
          <span className="tag curso">En curso: {summary.EN_PROGRESO}</span>
          <span className="tag hecho">Hechos: {summary.COMPLETADA}</span>
          {isOpsLeader && unassignedCount > 0 && (
            <button
              type="button"
              onClick={() =>
                setAssigneeFilter((prev) => (prev === 'unassigned' ? '' : 'unassigned'))
              }
              className="tag"
              style={{
                background: 'rgba(168, 85, 247, 0.16)',
                color: '#7e22ce',
                borderColor: '#c084fc',
                cursor: 'pointer',
              }}
            >
              Sin asignar: {unassignedCount}
            </button>
          )}
          {isOpsLeader && conflictOverlaps.length > 0 && (
            <span className="tag urgente">
              Conflictos: {conflictOverlaps.length}
            </span>
          )}
          {isOpsLeader && exceptionOverlaps.length > 0 && (
            <span
              className="tag"
              style={{
                background: 'rgba(217, 119, 6, 0.14)',
                color: '#b45309',
              }}
            >
              Excepciones mismo sitio: {exceptionOverlaps.length}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(isOpsLeader || user.role === 'CLIENTE') && (
            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="field-input text-sm"
            >
              <option value="">Todos los técnicos</option>
              {isOpsLeader && <option value="unassigned">Sin asignar</option>}
              <optgroup label="Técnicos de planta">
                {technicians.map((tech) => (
                  <option key={tech.id} value={`user:${tech.id}`}>
                    {tech.fullName}
                  </option>
                ))}
              </optgroup>
              {isOpsLeader && activeTempTechnicians.length > 0 && (
                <optgroup label="Técnicos temporales">
                  {activeTempTechnicians.map((temp) => (
                    <option key={temp.id} value={`temp:${temp.id}`}>
                      {temp.fullName} (Temp)
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          )}

          {(isOpsLeader || isTechnician) && (
            <select
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
              className="field-input text-sm"
            >
              <option value="">Todos los clientes</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  Cliente: {client.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ActivityStatus | '')}
            className="field-input text-sm"
          >
            <option value="">Todos los estados</option>
            <option value="PENDIENTE">Pendiente</option>
            <option value="EN_PROGRESO">En curso</option>
            <option value="COMPLETADA">Completada</option>
            <option value="CANCELADA">Cancelada</option>
          </select>
        </div>
      </div>

      {/* Alertas de solapamiento (solo Líder Operativo / Admin) */}
      {isOpsLeader && overlaps.length > 0 && (
        <div className="space-y-2 mb-4">
          {conflictOverlaps.length > 0 && (
            <div className="banner error text-xs space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-sm">
                <AlertTriangle className="w-4 h-4" />
                Solapamientos con conflicto ({conflictOverlaps.length})
              </div>
              {conflictOverlaps.slice(0, 5).map((alert) => (
                <div key={`${alert.activityAId}-${alert.activityBId}`}>
                  <strong>{alert.assigneeName}:</strong> &ldquo;{alert.activityATitle}&rdquo; y &ldquo;
                  {alert.activityBTitle}&rdquo; — {alert.reason}
                </div>
              ))}
            </div>
          )}

          {exceptionOverlaps.length > 0 && (
            <div className="banner warn text-xs space-y-1">
              <div className="font-bold flex items-center gap-1.5 text-sm">
                <AlertTriangle className="w-4 h-4" />
                Excepciones permitidas por mismo sitio ≤ {SHORT_EXCEPTION_MAX_MINUTES} min (
                {exceptionOverlaps.length})
              </div>
              {exceptionOverlaps.slice(0, 5).map((alert) => (
                <div key={`${alert.activityAId}-${alert.activityBId}`}>
                  <strong>{alert.assigneeName}:</strong> &ldquo;{alert.activityATitle}&rdquo; y &ldquo;
                  {alert.activityBTitle}&rdquo; — {alert.reason}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Panel Carga Semanal 42h (solo Líder Operativo / Admin) */}
      {isOpsLeader && viewMode === 'week' && weeklyHours.length > 0 && (
        <div className="panel mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold">
              Carga horaria semanal (límite {WEEKLY_HOURS_LIMIT}h)
            </h2>
            <span className="text-xs" style={{ color: 'var(--muted)' }}>
              Precaución ≥ 38h · Requiere ajuste &gt; 42h
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {weeklyHours.map((item) => {
              const pct = Math.min(100, Math.round((item.totalHours / WEEKLY_HOURS_LIMIT) * 100));
              const barColor =
                item.status === 'OVER_LIMIT'
                  ? '#dc2626'
                  : item.status === 'WARNING'
                    ? '#d97706'
                    : 'var(--green)';
              return (
                <button
                  key={item.assigneeKey}
                  type="button"
                  onClick={() =>
                    setAssigneeFilter((prev) =>
                      prev === item.assigneeKey ? '' : item.assigneeKey,
                    )
                  }
                  className="text-left rounded-lg border border-[var(--line)] p-2.5 transition hover:border-[var(--blue)]"
                  style={{
                    background:
                      assigneeFilter === item.assigneeKey
                        ? 'rgba(56, 189, 248, 0.08)'
                        : 'var(--bg)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">
                      {item.assigneeName}
                      {item.assigneeKind === 'TEMPORARY' ? ' (Temp)' : ''}
                    </span>
                    <span
                      className="text-[11px] font-bold shrink-0"
                      style={{ color: barColor }}
                    >
                      {item.totalHours}h / {WEEKLY_HOURS_LIMIT}h
                    </span>
                  </div>
                  <div
                    className="h-1.5 w-full rounded-full mt-1.5 overflow-hidden"
                    style={{ background: 'var(--line)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, background: barColor }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] mt-1" style={{ color: 'var(--muted)' }}>
                    <span>{item.activityCount} actividad(es)</span>
                    {item.status === 'OVER_LIMIT' && (
                      <span className="font-bold" style={{ color: '#dc2626' }}>
                        Ajustar (+{item.overtimeHours}h)
                      </span>
                    )}
                    {item.status === 'WARNING' && (
                      <span className="font-semibold" style={{ color: '#d97706' }}>
                        Cerca al límite
                      </span>
                    )}
                    {item.status === 'NORMAL' && (
                      <span style={{ color: 'var(--green)' }}>
                        {(WEEKLY_HOURS_LIMIT - item.totalHours).toFixed(1)}h disp.
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bandeja de actividades sin asignar (solo Líder Operativo / Admin) */}
      {isOpsLeader && unassignedActivities.length > 0 && (
        <div className="panel mb-4" style={{ borderColor: '#c084fc' }}>
          <h2 className="text-sm font-bold mb-2" style={{ color: '#7e22ce' }}>
            Actividades sin asignar ({unassignedActivities.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {unassignedActivities.map((act) => (
              <div
                key={act.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] p-2.5 text-xs"
                style={{ background: 'var(--bg)' }}
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{act.title}</div>
                  <div style={{ color: 'var(--muted)' }} className="truncate">
                    {new Date(act.scheduledStart).toLocaleDateString('es-CO', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}{' '}
                    · {formatHourRange(act.scheduledStart, act.scheduledEnd)} · {act.location}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openDetailModal(act)}
                  className="btn ghost sm shrink-0"
                >
                  Asignar
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="panel text-sm" style={{ color: 'var(--muted)' }}>
          Cargando programación del calendario...
        </div>
      ) : viewMode === 'week' ? (
        /* Vista Semana con grilla horaria */
        <div className="space-y-3">
          <div className="panel">
            <div className="mh" style={{ marginBottom: 0 }}>
              <button
                type="button"
                onClick={() => navigatePeriod(-1)}
                className="btn-icon"
                aria-label="Semana anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <h2>{periodTitle}</h2>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={goToToday} className="btn ghost sm">
                  Hoy
                </button>
                <button
                  type="button"
                  onClick={() => navigatePeriod(1)}
                  className="btn-icon"
                  aria-label="Semana siguiente"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <WeeklyScheduleGrid
            days={rangeDays}
            activities={activities}
            overlaps={overlaps}
            isOpsLeader={isOpsLeader}
            filteredBySingleTechnician={filteredBySingleTechnician}
            taskCountByDay={taskCountByDay}
            onOpenTasks={onNavigateToTasks}
            onSelectActivity={openDetailModal}
            onClickSlot={isOpsLeader && isOnline ? (day, hour) => openCreateModal(day, hour) : undefined}
          />
        </div>
      ) : (
        /* Vista Mes */
        <div className="cal-layout">
          <div className="panel">
            <div className="mh">
              <button
                type="button"
                onClick={() => navigatePeriod(-1)}
                className="btn-icon"
                aria-label="Mes anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <h2>{periodTitle}</h2>

              <div className="flex items-center gap-1.5">
                <button type="button" onClick={goToToday} className="btn ghost sm">
                  Hoy
                </button>
                <button
                  type="button"
                  onClick={() => navigatePeriod(1)}
                  className="btn-icon"
                  aria-label="Mes siguiente"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="cal-grid">
              {WEEKDAY_SHORT.map((dw) => (
                <div key={dw} className="dw">
                  {dw}
                </div>
              ))}

              {rangeDays.map((day) => {
                const key = toDayKey(day);
                const dayActs = activitiesByDay.get(key) || [];
                const isToday = key === todayKey;
                const isSelected = key === selectedDayKey;
                const isOutsideMonth = day.getMonth() !== currentMonth;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDayKey(key)}
                    aria-pressed={isSelected}
                    aria-label={day.toLocaleDateString('es-CO', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    })}
                    className={`day ${isToday ? 'today' : ''} ${isOutsideMonth ? 'out' : ''}`}
                  >
                    <span>{day.getDate()}</span>
                    <span className="dots">
                      {dayActs.slice(0, 3).map((act) => (
                        <i
                          key={act.id}
                          className={
                            act.status === 'COMPLETADA'
                              ? 'g'
                              : act.priority === 'URGENTE' || act.priority === 'ALTA'
                                ? 'a'
                                : ''
                          }
                        />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="panel">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="text-lg font-bold capitalize">
                {selectedDateObj.toLocaleDateString('es-CO', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })}
              </h2>
              {isOpsLeader && (
                <button
                  type="button"
                  disabled={!isOnline}
                  onClick={() => openCreateModal(selectedDateObj)}
                  className="btn ghost sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agendar
                </button>
              )}
            </div>

            {selectedDayActivities.length === 0 ? (
              <p className="empty-msg">Sin servicios este día.</p>
            ) : (
              <div>
                {selectedDayActivities.map((act) => {
                  const isUrgent =
                    act.status !== 'COMPLETADA' &&
                    (act.priority === 'URGENTE' || act.priority === 'ALTA');
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => openDetailModal(act)}
                      className="cal-row"
                    >
                      <b className="cal-row-time">{formatTime(act.scheduledStart)}</b>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-semibold leading-snug">{act.title}</span>
                          <div className="flex items-center gap-1">
                            {act.representedCompany && act.representedCompany !== 'SERTIC' && (
                              <span className="tag blue text-[10px]">
                                {act.representedCompany}
                              </span>
                            )}
                            {isUrgent && <span className="tag urgente">Urgente</span>}
                            <span
                              className={`tag ${
                                act.status === 'EN_PROGRESO'
                                  ? 'curso'
                                  : act.status === 'COMPLETADA'
                                    ? 'hecho'
                                    : ''
                              }`}
                            >
                              {STATUS_LABELS[act.status]}
                            </span>
                          </div>
                        </div>
                        <span className="cal-row-sub">
                          {act.client.name} · {act.location}
                        </span>
                        {isOpsLeader && (
                          <span className="cal-row-sub">
                            Téc: {getAssigneeDisplayName(act)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal técnicos temporales */}
      {showTempModal && isOpsLeader && (
        <TemporaryTechniciansModal
          technicians={tempTechnicians}
          onClose={() => setShowTempModal(false)}
          onChanged={async () => {
            await Promise.all([loadReferenceData(), loadActivities()]);
          }}
        />
      )}

      {/* Modal programar actividad (ADMIN / LIDER_OPERATIVO) */}
      {showCreateModal && isOpsLeader && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Programar actividad"
        >
          <div className="modal-box" style={{ maxWidth: '640px' }}>
            <div className="modal-head">
              <h2 className="text-base font-bold">Programar nueva actividad</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="btn-icon"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleCreateSubmit(e)}
              className="modal-body form-grid text-sm"
            >
              {createOverlapPreview.length > 0 && (
                <div
                  className={`banner text-xs space-y-1 ${
                    createOverlapPreview.some((h) => !h.isException) ? 'error' : 'warn'
                  }`}
                >
                  <strong className="flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Aviso de solapamiento (no bloqueante)
                  </strong>
                  {createOverlapPreview.map((hit, idx) => (
                    <div key={idx}>
                      Se solapa {hit.overlapMinutes} min con &ldquo;{hit.title}&rdquo; —{' '}
                      {hit.isException
                        ? 'Excepción permitida (mismo sitio ≤ 60 min)'
                        : hit.sameSite
                          ? 'Conflicto en mismo sitio (> 60 min)'
                          : 'Conflicto: distinto sitio'}
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="field-label">
                  <span>Cliente *</span>
                  <select
                    required
                    value={createClientId}
                    onChange={(e) => handleCreateClientChange(e.target.value)}
                    className="field-input"
                  >
                    <option value="">Selecciona cliente...</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field-label">
                  <span>Asignar a (opcional)</span>
                  <select
                    value={createAssignee}
                    onChange={(e) => setCreateAssignee(e.target.value)}
                    className="field-input"
                  >
                    <option value="">Sin asignar (dejar en bandeja)</option>
                    <optgroup label="Técnicos de planta">
                      {technicians.map((t) => (
                        <option key={t.id} value={`user:${t.id}`}>
                          {t.fullName}
                        </option>
                      ))}
                    </optgroup>
                    {activeTempTechnicians.length > 0 && (
                      <optgroup label="Técnicos temporales">
                        {activeTempTechnicians.map((t) => (
                          <option key={t.id} value={`temp:${t.id}`}>
                            {t.fullName} (Temp)
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="field-label">
                  <span>Empresa a la que representa *</span>
                  <input
                    type="text"
                    required
                    list="represented-company-options"
                    value={createCompany}
                    onChange={(e) => setCreateCompany(e.target.value)}
                    placeholder="SERTIC"
                    className="field-input"
                  />
                </label>

                <label className="field-label">
                  <span>Prioridad *</span>
                  <select
                    value={createPriority}
                    onChange={(e) => setCreatePriority(e.target.value as RequestPriority)}
                    className="field-input"
                  >
                    <option value="BAJA">Baja</option>
                    <option value="MEDIA">Media</option>
                    <option value="ALTA">Alta</option>
                    <option value="URGENTE">Urgente</option>
                  </select>
                </label>
              </div>

              <label className="field-label">
                <span>Servicio / Plantilla</span>
                <select
                  value={createServiceId}
                  onChange={(e) => handleCreateServiceChange(e.target.value)}
                  className="field-input"
                >
                  <option value="">Sin plantilla</option>
                  {catalog.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.name} ({s.estimatedMinutes} min)
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-label">
                <span>Actividad a realizar (Título) *</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  placeholder="Ej: Mantenimiento preventivo rack principal"
                  className="field-input"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="field-label">
                  <span>Inicio *</span>
                  <input
                    type="datetime-local"
                    required
                    value={createStart}
                    onChange={(e) => handleCreateStartChange(e.target.value)}
                    className="field-input"
                  />
                </label>
                <label className="field-label">
                  <span>Fin *</span>
                  <input
                    type="datetime-local"
                    required
                    value={createEnd}
                    onChange={(e) => setCreateEnd(e.target.value)}
                    className="field-input"
                  />
                </label>
              </div>

              <label className="field-label">
                <span>Dirección / Sede *</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={createLocation}
                  onChange={(e) => setCreateLocation(e.target.value)}
                  className="field-input"
                />
              </label>

              <div className="field-label">
                <span>Equipo / herramientas sugeridas a llevar</span>
                <SuggestedEquipmentEditor
                  items={createEquipment}
                  onChange={setCreateEquipment}
                />
              </div>

              <label className="field-label">
                <span>Descripción / Alcance</span>
                <textarea
                  value={createDescription}
                  onChange={(e) => setCreateDescription(e.target.value)}
                  className="field-input"
                  style={{ minHeight: '72px' }}
                />
              </label>

              <label className="field-label">
                <span>Notas técnicas iniciales</span>
                <input
                  type="text"
                  value={createNotes}
                  onChange={(e) => setCreateNotes(e.target.value)}
                  className="field-input"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn ghost sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creating || !createClientId}
                  className="btn sm"
                >
                  {creating ? 'Programando...' : 'Agendar actividad'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal detalle / gestión */}
      {selectedActivity && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Detalle de actividad"
        >
          <div className="modal-box" style={{ maxWidth: '640px' }}>
            <div className="modal-head">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span
                    className={`tag ${
                      selectedActivity.status === 'EN_PROGRESO'
                        ? 'curso'
                        : selectedActivity.status === 'COMPLETADA'
                          ? 'hecho'
                          : ''
                    }`}
                  >
                    {STATUS_LABELS[selectedActivity.status]}
                  </span>
                  <span
                    className={`tag ${
                      selectedActivity.priority === 'URGENTE' ||
                      selectedActivity.priority === 'ALTA'
                        ? 'urgente'
                        : ''
                    }`}
                  >
                    Prioridad {PRIORITY_LABELS[selectedActivity.priority]}
                  </span>
                  <span
                    className={`tag ${
                      selectedActivity.representedCompany !== 'SERTIC' ? 'blue' : ''
                    }`}
                  >
                    <Building2 className="w-3 h-3" />
                    {selectedActivity.representedCompany || 'SERTIC'}
                  </span>
                </div>
                <h2 className="text-base font-bold">{selectedActivity.title}</h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedActivity(null)}
                className="btn-icon"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleUpdateDetail(e)}
              className="modal-body form-grid text-sm"
            >
              <div
                className="panel grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"
                style={{ background: 'var(--bg)', padding: '12px' }}
              >
                <div className="flex items-center gap-1.5">
                  <UserIcon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--muted)' }} />
                  <span>
                    <strong>Cliente:</strong> {selectedActivity.client.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--muted)' }} />
                  <span>
                    <strong>Representa a:</strong>{' '}
                    {selectedActivity.representedCompany || 'SERTIC'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--muted)' }} />
                  <span>
                    <strong>Dirección:</strong> {selectedActivity.location}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--muted)' }} />
                  <span>
                    {formatHourRange(selectedActivity.scheduledStart, selectedActivity.scheduledEnd)}
                  </span>
                </div>
                {isOpsLeader && (
                  <div className="flex items-center gap-1.5 sm:col-span-2">
                    <UserIcon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--muted)' }} />
                    <span>
                      <strong>Asignado a:</strong> {getAssigneeDisplayName(selectedActivity)}
                    </span>
                  </div>
                )}
              </div>

              {/* Equipo sugerido visible para técnicos y líderes */}
              {Array.isArray(selectedActivity.suggestedEquipment) &&
                selectedActivity.suggestedEquipment.length > 0 && (
                  <div>
                    <p
                      className="font-semibold text-xs uppercase tracking-wide mb-1.5 flex items-center gap-1.5"
                      style={{ color: 'var(--muted)' }}
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      Equipo sugerido a llevar
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedActivity.suggestedEquipment.map((eq) => (
                        <span key={eq} className="tag blue" style={{ fontSize: '12px' }}>
                          {eq}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              {selectedActivity.description && (
                <div>
                  <p
                    className="font-semibold text-xs uppercase tracking-wide mb-1"
                    style={{ color: 'var(--muted)' }}
                  >
                    Actividad / Descripción
                  </p>
                  <p className="leading-relaxed">{selectedActivity.description}</p>
                </div>
              )}

              {selectedActivity.request && (
                <div className="banner info">
                  <strong>Solicitud origen:</strong> {selectedActivity.request.title}
                </div>
              )}

              {Array.isArray(selectedActivity.checklist) &&
                selectedActivity.checklist.length > 0 && (
                  <div>
                    <p className="font-semibold text-sm mb-1.5 flex items-center gap-1.5">
                      <CheckSquare className="w-4 h-4" style={{ color: 'var(--blue)' }} />
                      Checklist del servicio
                    </p>
                    <ul
                      className="panel space-y-1.5 text-xs"
                      style={{ background: 'var(--bg)', padding: '12px' }}
                    >
                      {selectedActivity.checklist.map((chk) => (
                        <li key={chk.id} className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{
                              background: chk.completed ? 'var(--green)' : 'var(--blue)',
                            }}
                          />
                          <span>{chk.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              {isOpsLeader && (
                <div className="space-y-3 pt-2 border-t border-[var(--line)]">
                  {editOverlapPreview.length > 0 && (
                    <div
                      className={`banner text-xs space-y-1 ${
                        editOverlapPreview.some((h) => !h.isException) ? 'error' : 'warn'
                      }`}
                    >
                      <strong className="flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Aviso de solapamiento (no bloqueante)
                      </strong>
                      {editOverlapPreview.map((hit, idx) => (
                        <div key={idx}>
                          Se solapa {hit.overlapMinutes} min con &ldquo;{hit.title}&rdquo; —{' '}
                          {hit.isException
                            ? 'Excepción permitida (mismo sitio ≤ 60 min)'
                            : hit.sameSite
                              ? 'Conflicto en mismo sitio (> 60 min)'
                              : 'Conflicto: distinto sitio'}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="field-label">
                      <span>Estado</span>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as ActivityStatus)}
                        className="field-input"
                      >
                        <option value="PENDIENTE">Pendiente</option>
                        <option value="EN_PROGRESO">En curso</option>
                        <option value="COMPLETADA">Completada</option>
                        <option value="CANCELADA">Cancelada</option>
                      </select>
                    </label>
                    <label className="field-label">
                      <span>Asignación</span>
                      <select
                        value={editAssignee}
                        onChange={(e) => setEditAssignee(e.target.value)}
                        className="field-input"
                      >
                        <option value="">Sin asignar</option>
                        <optgroup label="Técnicos de planta">
                          {technicians.map((t) => (
                            <option key={t.id} value={`user:${t.id}`}>
                              {t.fullName}
                            </option>
                          ))}
                        </optgroup>
                        {activeTempTechnicians.length > 0 && (
                          <optgroup label="Técnicos temporales">
                            {activeTempTechnicians.map((t) => (
                              <option key={t.id} value={`temp:${t.id}`}>
                                {t.fullName} (Temp)
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="field-label">
                      <span>Empresa a la que representa</span>
                      <input
                        type="text"
                        list="represented-company-options"
                        value={editCompany}
                        onChange={(e) => setEditCompany(e.target.value)}
                        className="field-input"
                      />
                    </label>
                    <label className="field-label">
                      <span>Prioridad</span>
                      <select
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value as RequestPriority)}
                        className="field-input"
                      >
                        <option value="BAJA">Baja</option>
                        <option value="MEDIA">Media</option>
                        <option value="ALTA">Alta</option>
                        <option value="URGENTE">Urgente</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="field-label">
                      <span>Inicio</span>
                      <input
                        type="datetime-local"
                        required
                        value={editStart}
                        onChange={(e) => setEditStart(e.target.value)}
                        className="field-input"
                      />
                    </label>
                    <label className="field-label">
                      <span>Fin</span>
                      <input
                        type="datetime-local"
                        required
                        value={editEnd}
                        onChange={(e) => setEditEnd(e.target.value)}
                        className="field-input"
                      />
                    </label>
                  </div>

                  <label className="field-label">
                    <span>Dirección / Ubicación</span>
                    <input
                      type="text"
                      required
                      value={editLocation}
                      onChange={(e) => setEditLocation(e.target.value)}
                      className="field-input"
                    />
                  </label>

                  <div className="field-label">
                    <span>Equipo sugerido a llevar</span>
                    <SuggestedEquipmentEditor
                      items={editEquipment}
                      onChange={setEditEquipment}
                    />
                  </div>
                </div>
              )}

              {(isOpsLeader || (isTechnician && selectedActivity.technicianId === user.id)) && (
                <label className="field-label">
                  <span>Notas técnicas</span>
                  <textarea
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Observaciones de campo o novedades de la orden..."
                    className="field-input"
                    style={{ minHeight: '80px' }}
                  />
                </label>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line)]">
                <div className="flex flex-wrap gap-2">
                  {!isOpsLeader &&
                    isTechnician &&
                    selectedActivity.technicianId === user.id &&
                    selectedActivity.status === 'PENDIENTE' && (
                      <button
                        type="button"
                        disabled={savingDetail}
                        onClick={(e) => void handleUpdateDetail(e, 'EN_PROGRESO')}
                        className="btn sm"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Iniciar servicio
                      </button>
                    )}

                  {(isOpsLeader ||
                    (isTechnician && selectedActivity.technicianId === user.id)) &&
                    selectedActivity.status === 'EN_PROGRESO' &&
                    onCreateReport && (
                      <button
                        type="button"
                        onClick={() => {
                          const actId = selectedActivity.id;
                          setSelectedActivity(null);
                          onCreateReport(actId);
                        }}
                        className="btn sm"
                      >
                        <FileSignature className="w-3.5 h-3.5" />
                        Crear informe
                      </button>
                    )}
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setSelectedActivity(null)}
                    className="btn ghost sm"
                  >
                    Cerrar
                  </button>
                  {(isOpsLeader || (isTechnician && selectedActivity.technicianId === user.id)) && (
                    <button type="submit" disabled={savingDetail} className="btn sm">
                      {savingDetail ? 'Guardando...' : 'Guardar cambios'}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
