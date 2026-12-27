import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckSquare,
  ClipboardCheck,
  Clock,
  FileSignature,
  MapPin,
  Play,
  Plus,
  RefreshCw,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ApiError } from '../../../core/api/http-client';
import type { SessionUser } from '../../../core/storage/offline-session';
import { useToast } from '../../../core/ui/toast.context';
import {
  activitiesApi,
  loadCachedActivities,
  saveCachedActivities,
} from '../activities.service';
import type {
  ActivityCounts,
  ActivityItem,
  ActivityStatus,
  ChecklistItem,
  RequestPriority,
} from '../activities.types';

interface ActivitiesViewProps {
  user: SessionUser;
  isOnline: boolean;
  onCreateReport?: (activityId: string) => void;
  onNavigateToCalendar?: () => void;
}

type FilterChip = 'todos' | 'alta' | 'hoy' | 'hecho';

const STATUS_LABELS: Record<ActivityStatus, string> = {
  PENDIENTE: 'Pendiente',
  EN_PROGRESO: 'En curso',
  COMPLETADA: 'Hecho',
  CANCELADA: 'Cancelada',
};

const PRIORITY_CLASS: Record<RequestPriority, string> = {
  BAJA: 'prio-baja',
  MEDIA: 'prio-media',
  ALTA: 'prio-alta',
  URGENTE: 'prio-urgente',
};

const EMPTY_COUNTS: ActivityCounts = {
  total: 0,
  open: 0,
  urgent: 0,
  today: 0,
  completed: 0,
};

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getRelativeDayLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const target = new Date(date);
  target.setHours(0, 0, 0, 0);

  const diffDays = Math.round((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
  if (diffDays === 0) return 'Hoy';
  if (diffDays === 1) return 'Mañana';
  if (diffDays === -1) return 'Ayer';

  return target.toLocaleDateString('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function formatHourRange(startIso: string, endIso: string): string {
  return `${formatTime(startIso)} – ${formatTime(endIso)}`;
}

function normalizeChecklist(raw: unknown): ChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Partial<ChecklistItem>;
    return {
      id: typeof obj.id === 'string' && obj.id ? obj.id : `chk-${idx + 1}`,
      label: typeof obj.label === 'string' && obj.label ? obj.label : `Paso ${idx + 1}`,
      required: Boolean(obj.required),
      completed: Boolean(obj.completed),
    };
  });
}

export function ActivitiesView({
  user,
  isOnline,
  onCreateReport,
  onNavigateToCalendar,
}: ActivitiesViewProps) {
  const { showToast } = useToast();
  const isAdmin = user.role === 'ADMIN' || user.role === 'LIDER_OPERATIVO';
  const canExecute =
    user.role === 'ADMIN' || user.role === 'LIDER_OPERATIVO' || user.role === 'TECNICO';

  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [counts, setCounts] = useState<ActivityCounts>(EMPTY_COUNTS);
  const [filterChip, setFilterChip] = useState<FilterChip>('todos');
  const [loading, setLoading] = useState(true);
  const [usingCache, setUsingCache] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modal de detalle / checklist
  const [selected, setSelected] = useState<ActivityItem | null>(null);
  const [editChecklist, setEditChecklist] = useState<ChecklistItem[]>([]);
  const [editNotes, setEditNotes] = useState('');
  const [savingModal, setSavingModal] = useState(false);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    if (!isOnline) {
      const cached = loadCachedActivities(user.id);
      if (cached) {
        setActivities(cached.activities);
        setCounts(cached.counts);
        setUsingCache(true);
        setCachedAt(cached.cachedAt);
      } else {
        setUsingCache(false);
      }
      setLoading(false);
      return;
    }

    try {
      const response = await activitiesApi.listActivities();
      setActivities(response.activities);
      setCounts(response.counts);
      setUsingCache(false);
      setCachedAt(null);
      saveCachedActivities(user.id, response);
    } catch (error) {
      const cached = loadCachedActivities(user.id);
      if (cached) {
        setActivities(cached.activities);
        setCounts(cached.counts);
        setUsingCache(true);
        setCachedAt(cached.cachedAt);
      }
      setErrorMsg(
        error instanceof ApiError
          ? error.message
          : 'No se pudieron cargar las actividades asignadas.',
      );
    } finally {
      setLoading(false);
    }
  }, [isOnline, user.id]);

  useEffect(() => {
    void loadActivities();
  }, [loadActivities]);

  const filteredList = useMemo(() => {
    const today = new Date();
    return activities
      .filter((item) => {
        const isOpen = item.status === 'PENDIENTE' || item.status === 'EN_PROGRESO';
        if (filterChip === 'todos') return isOpen;
        if (filterChip === 'alta') {
          return isOpen && (item.priority === 'URGENTE' || item.priority === 'ALTA');
        }
        if (filterChip === 'hoy') {
          return item.status !== 'CANCELADA' && isSameLocalDay(new Date(item.scheduledStart), today);
        }
        return item.status === 'COMPLETADA';
      })
      .sort((a, b) => Date.parse(a.scheduledStart) - Date.parse(b.scheduledStart));
  }, [activities, filterChip]);

  const handleStartService = async (item: ActivityItem) => {
    if (!isOnline) {
      showToast('Requiere conexión para iniciar');
      return;
    }
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      await activitiesApi.updateExecution(item.id, { status: 'EN_PROGRESO' });
      showToast('Servicio iniciado');
      await loadActivities();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'No se pudo iniciar la actividad.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const openDetailModal = (item: ActivityItem) => {
    setSelected(item);
    setEditChecklist(normalizeChecklist(item.checklist));
    setEditNotes(item.technicalNotes || '');
  };

  const toggleChecklistItem = (id: string) => {
    setEditChecklist((prev) =>
      prev.map((chk) => (chk.id === id ? { ...chk, completed: !chk.completed } : chk)),
    );
  };

  const handleSaveModal = async (
    event: FormEvent | null,
    forcedStatus?: ActivityStatus,
  ) => {
    if (event) event.preventDefault();
    if (!selected) return;
    if (!isOnline) {
      showToast('Sin conexión: no es posible guardar cambios');
      return;
    }

    setSavingModal(true);
    setErrorMsg(null);
    try {
      await activitiesApi.updateExecution(selected.id, {
        ...(forcedStatus ? { status: forcedStatus } : {}),
        checklist: editChecklist,
        technicalNotes: editNotes.trim() || null,
      });

      if (forcedStatus === 'EN_PROGRESO') {
        showToast('Servicio iniciado');
      } else if (forcedStatus === 'COMPLETADA') {
        showToast('Servicio completado');
      } else {
        showToast('Progreso guardado');
      }

      setSelected(null);
      await loadActivities();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'No se pudo guardar el progreso.',
      );
    } finally {
      setSavingModal(false);
    }
  };

  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('es-CO', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }, []);

  const canActOnItem = (item: ActivityItem) =>
    isAdmin || (user.role === 'TECNICO' && item.technicianId === user.id);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>{isAdmin ? 'Servicios y órdenes' : 'Servicios pendientes'}</h1>
          <p className="cap">
            {todayFormatted}.{' '}
            {counts.open === 0
              ? 'No tienes servicios abiertos por ahora.'
              : counts.open === 1
                ? 'Tienes 1 servicio por atender.'
                : `Tienes ${counts.open} servicios por atender.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadActivities()}
            disabled={loading || !isOnline}
            className="btn ghost sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>

          {isAdmin && onNavigateToCalendar && (
            <button type="button" onClick={onNavigateToCalendar} className="btn sm">
              <Plus className="w-4 h-4" />
              Programar
            </button>
          )}
        </div>
      </div>

      {!isOnline && (
        <div className="banner warn mb-4">
          {usingCache && cachedAt
            ? `Sin conexión: mostrando última agenda guardada (${new Date(cachedAt).toLocaleString('es-CO')}).`
            : 'Sin conexión: conéctate para descargar tus servicios asignados.'}
        </div>
      )}

      {errorMsg && <div className="banner error mb-4">{errorMsg}</div>}

      <div className="chips" role="group" aria-label="Filtrar servicios">
        <button
          type="button"
          aria-pressed={filterChip === 'todos'}
          onClick={() => setFilterChip('todos')}
        >
          Todos ({counts.open})
        </button>
        <button
          type="button"
          aria-pressed={filterChip === 'alta'}
          onClick={() => setFilterChip('alta')}
        >
          Urgentes ({counts.urgent})
        </button>
        <button
          type="button"
          aria-pressed={filterChip === 'hoy'}
          onClick={() => setFilterChip('hoy')}
        >
          Hoy ({counts.today})
        </button>
        <button
          type="button"
          aria-pressed={filterChip === 'hecho'}
          onClick={() => setFilterChip('hecho')}
        >
          Terminados ({counts.completed})
        </button>
      </div>

      {loading ? (
        <div className="panel text-sm" style={{ color: 'var(--muted)' }}>
          Cargando servicios asignados...
        </div>
      ) : filteredList.length === 0 ? (
        <div className="panel">
          <p className="empty-msg">No hay servicios en esta vista.</p>
        </div>
      ) : (
        <div className="card-list">
          {filteredList.map((item) => {
            const checklist = normalizeChecklist(item.checklist);
            const completedChecks = checklist.filter((c) => c.completed).length;
            const isHecho = item.status === 'COMPLETADA';
            const isCancelada = item.status === 'CANCELADA';
            const isUrgentOpen =
              !isHecho &&
              !isCancelada &&
              (item.priority === 'URGENTE' || item.priority === 'ALTA');

            const cardStateClass = isHecho
              ? 'state-hecho'
              : isCancelada
                ? 'state-cancelada'
                : '';

            return (
              <article
                key={item.id}
                className={`svc-card ${PRIORITY_CLASS[item.priority]} ${cardStateClass}`}
              >
                <div className="svc-top">
                  <span className="svc-time">{formatTime(item.scheduledStart)}</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {isUrgentOpen && (
                      <span className="tag urgente">
                        {item.priority === 'URGENTE' ? 'Urgente' : 'Prioridad alta'}
                      </span>
                    )}
                    <span
                      className={`tag ${
                        item.status === 'EN_PROGRESO'
                          ? 'curso'
                          : isHecho
                            ? 'hecho'
                            : isCancelada
                              ? 'urgente'
                              : ''
                      }`}
                    >
                      {STATUS_LABELS[item.status]}
                    </span>
                  </div>
                </div>

                <h3>{item.title}</h3>
                <p className="svc-meta">{item.client.name}</p>
                <p className="svc-meta">{item.location}</p>
                <p className="svc-meta">
                  {getRelativeDayLabel(item.scheduledStart)}
                  {isAdmin
                    ? ` · ${item.technician?.fullName ?? (item.temporaryTechnician ? `${item.temporaryTechnician.fullName} (Temp)` : 'Sin asignar')}`
                    : ''}
                </p>
                {item.representedCompany && item.representedCompany !== 'SERTIC' && (
                  <p className="svc-meta">
                    <span className="tag blue text-[10px]">
                      En nombre de: {item.representedCompany}
                    </span>
                  </p>
                )}

                {checklist.length > 0 && (
                  <p className="svc-meta" style={{ marginTop: '6px' }}>
                    Checklist: {completedChecks}/{checklist.length} completados
                  </p>
                )}

                <div className="svc-act">
                  {canExecute && canActOnItem(item) && item.status === 'PENDIENTE' && (
                    <button
                      type="button"
                      disabled={busyId === item.id || !isOnline}
                      onClick={() => void handleStartService(item)}
                      className="btn sm"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {busyId === item.id ? 'Iniciando...' : 'Iniciar servicio'}
                    </button>
                  )}

                  {canExecute &&
                    canActOnItem(item) &&
                    item.status === 'EN_PROGRESO' &&
                    onCreateReport &&
                    !item.serviceReport && (
                      <button
                        type="button"
                        onClick={() => onCreateReport(item.id)}
                        className="btn sm"
                      >
                        <FileSignature className="w-3.5 h-3.5" />
                        Crear acta
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={() => openDetailModal(item)}
                    className="btn ghost sm"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    {isHecho ? 'Ver detalle' : 'Checklist y notas'}
                  </button>

                  {item.serviceReport && (
                    <span className="tag hecho">{item.serviceReport.reportNumber}</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selected && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Detalle del servicio"
        >
          <div className="modal-box">
            <div className="modal-head">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span
                    className={`tag ${
                      selected.status === 'EN_PROGRESO'
                        ? 'curso'
                        : selected.status === 'COMPLETADA'
                          ? 'hecho'
                          : ''
                    }`}
                  >
                    {STATUS_LABELS[selected.status]}
                  </span>
                  {(selected.priority === 'URGENTE' || selected.priority === 'ALTA') && (
                    <span className="tag urgente">{selected.priority}</span>
                  )}
                </div>
                <h2 className="text-base font-bold leading-snug">{selected.title}</h2>
              </div>

              <button
                type="button"
                onClick={() => setSelected(null)}
                className="btn-icon"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveModal(e)}
              className="modal-body form-grid text-sm"
            >
              <div
                className="panel grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"
                style={{ background: 'var(--bg)', padding: '12px' }}
              >
                <div className="flex items-center gap-1.5">
                  <UserIcon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--muted)' }} />
                  <span>
                    <strong>Cliente:</strong> {selected.client.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <UserIcon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--muted)' }} />
                  <span>
                    <strong>Técnico:</strong>{' '}
                    {selected.technician?.fullName ??
                      (selected.temporaryTechnician
                        ? `${selected.temporaryTechnician.fullName} (Temporal)`
                        : 'Sin asignar')}
                  </span>
                </div>
                {selected.representedCompany && (
                  <div className="flex items-center gap-1.5">
                    <span>
                      <strong>Empresa que representa:</strong> {selected.representedCompany}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--muted)' }} />
                  <span>
                    <strong>Sede:</strong> {selected.location}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--muted)' }} />
                  <span>
                    {getRelativeDayLabel(selected.scheduledStart)} ·{' '}
                    {formatHourRange(selected.scheduledStart, selected.scheduledEnd)}
                  </span>
                </div>
              </div>

              {selected.description && (
                <div>
                  <p className="font-semibold text-xs uppercase tracking-wide mb-1" style={{ color: 'var(--muted)' }}>
                    Alcance del servicio
                  </p>
                  <p className="leading-relaxed">{selected.description}</p>
                </div>
              )}

              {editChecklist.length > 0 && (
                <div>
                  <p className="font-semibold text-sm mb-2 flex items-center gap-1.5">
                    <CheckSquare className="w-4 h-4" style={{ color: 'var(--blue)' }} />
                    Checklist técnico
                  </p>
                  <div className="checks panel" style={{ background: 'var(--bg)', padding: '12px' }}>
                    {editChecklist.map((chk) => (
                      <label key={chk.id}>
                        <input
                          type="checkbox"
                          checked={Boolean(chk.completed)}
                          disabled={
                            !canExecute ||
                            !canActOnItem(selected) ||
                            selected.status === 'COMPLETADA' ||
                            selected.status === 'CANCELADA'
                          }
                          onChange={() => toggleChecklistItem(chk.id)}
                        />
                        <span>{chk.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {canExecute && canActOnItem(selected) && (
                <label className="field-label">
                  <span>Notas técnicas</span>
                  <textarea
                    className="field-input"
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    disabled={selected.status === 'COMPLETADA' || selected.status === 'CANCELADA'}
                    placeholder="Novedades de campo, lecturas o repuestos instalados..."
                  />
                </label>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line)]">
                <div className="flex flex-wrap gap-2">
                  {canExecute &&
                    canActOnItem(selected) &&
                    selected.status === 'PENDIENTE' && (
                      <button
                        type="button"
                        disabled={savingModal || !isOnline}
                        onClick={() => void handleSaveModal(null, 'EN_PROGRESO')}
                        className="btn sm"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Iniciar servicio
                      </button>
                    )}

                  {canExecute &&
                    canActOnItem(selected) &&
                    selected.status === 'EN_PROGRESO' &&
                    onCreateReport &&
                    !selected.serviceReport && (
                      <button
                        type="button"
                        onClick={() => {
                          const id = selected.id;
                          setSelected(null);
                          onCreateReport(id);
                        }}
                        className="btn sm"
                      >
                        <FileSignature className="w-3.5 h-3.5" />
                        Crear acta
                      </button>
                    )}
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="btn ghost sm"
                  >
                    Cerrar
                  </button>

                  {canExecute &&
                    canActOnItem(selected) &&
                    selected.status !== 'COMPLETADA' &&
                    selected.status !== 'CANCELADA' && (
                      <button
                        type="submit"
                        disabled={savingModal || !isOnline}
                        className="btn sm"
                      >
                        {savingModal ? 'Guardando...' : 'Guardar cambios'}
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
