import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Circle,
  Edit3,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { ApiError } from '../../../core/api/http-client';
import type { SessionUser } from '../../../core/storage/offline-session';
import { useToast } from '../../../core/ui/toast.context';
import { tasksApi } from '../tasks.service';
import type {
  RequestPriority,
  TaskCounts,
  TaskItem,
  TaskKind,
  TaskUserBrief,
} from '../tasks.types';

interface TasksViewProps {
  user: SessionUser;
  isOnline: boolean;
}

type FilterChip = 'today' | 'overdue' | 'shared' | 'mine' | 'all' | 'completed';
type AssignMode = 'self' | 'shared' | 'delegate';

const PRIORITY_LABELS: Record<RequestPriority, string> = {
  BAJA: 'Baja',
  MEDIA: 'Media',
  ALTA: 'Alta',
  URGENTE: 'Urgente',
};

const KIND_LABELS: Record<TaskKind, string> = {
  PERSONAL: 'Personal',
  ASIGNADA: 'Asignada',
  COMPARTIDA: 'Compartida',
};

const EMPTY_COUNTS: TaskCounts = {
  total: 0,
  pending: 0,
  overdue: 0,
  today: 0,
  shared: 0,
  completed: 0,
};

function toDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function addDaysKey(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return toDateKey(d);
}

function formatDayHeading(dateKey: string, todayKey: string, tomorrowKey: string): string {
  if (dateKey === todayKey) return 'Hoy';
  if (dateKey === tomorrowKey) return 'Mañana';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
}

export function TasksView({ user, isOnline }: TasksViewProps) {
  const { showToast } = useToast();
  const isOpsLeader = user.role === 'ADMIN' || user.role === 'LIDER_OPERATIVO';

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [counts, setCounts] = useState<TaskCounts>(EMPTY_COUNTS);
  const [assignees, setAssignees] = useState<TaskUserBrief[]>([]);
  const [clients, setClients] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeChip, setActiveChip] = useState<FilterChip>('today');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [search, setSearch] = useState('');

  // Modal crear / editar
  const [showModal, setShowModal] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [assignMode, setAssignMode] = useState<AssignMode>('self');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formDueDate, setFormDueDate] = useState(() => addDaysKey(0));
  const [formPriority, setFormPriority] = useState<RequestPriority>('MEDIA');
  const [formClientId, setFormClientId] = useState('');
  const [formAssigneeIds, setFormAssigneeIds] = useState<string[]>([user.id]);
  const [saving, setSaving] = useState(false);

  // Modal reprogramar rápido
  const [rescheduleTask, setRescheduleTask] = useState<TaskItem | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(() => addDaysKey(1));

  const loadReferenceData = useCallback(async () => {
    try {
      const [assRes, cliRes] = await Promise.all([
        tasksApi.listAssignees(),
        tasksApi.listClients(),
      ]);
      setAssignees(assRes.assignees);
      setClients(cliRes.clients);
    } catch {
      // No bloquear
    }
  }, []);

  const loadTasks = useCallback(async () => {
    if (!isOnline) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await tasksApi.listTasks({
        assigneeId: isOpsLeader && assigneeFilter ? assigneeFilter : undefined,
        onlyMine: activeChip === 'mine' ? true : undefined,
        search: search.trim() || undefined,
      });
      setTasks(res.tasks);
      setCounts(res.counts);
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'No se pudieron cargar las tareas pendientes.',
      );
    } finally {
      setLoading(false);
    }
  }, [activeChip, assigneeFilter, isOnline, isOpsLeader, search]);

  useEffect(() => {
    if (isOnline) {
      void loadReferenceData();
    }
  }, [isOnline, loadReferenceData]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  const todayKey = toDateKey(new Date());
  const tomorrowKey = addDaysKey(1);

  const visibleTasks = useMemo(() => {
    return tasks.filter((t) => {
      const isOpen = t.status === 'PENDIENTE' || t.status === 'EN_PROGRESO';
      if (activeChip === 'today') return isOpen && t.effectiveDateKey === todayKey;
      if (activeChip === 'overdue') return isOpen && t.isOverdue;
      if (activeChip === 'shared') return isOpen && (t.isShared || t.assignees.length > 1);
      if (activeChip === 'mine') {
        return isOpen && t.assignees.some((a) => a.id === user.id);
      }
      if (activeChip === 'completed') return t.status === 'COMPLETADA';
      return isOpen; // 'all' muestra todas las pendientes/en progreso agrupadas por día
    });
  }, [activeChip, tasks, todayKey, user.id]);

  const groupedByDay = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const task of visibleTasks) {
      const list = map.get(task.effectiveDateKey) ?? [];
      list.push(task);
      map.set(task.effectiveDateKey, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [visibleTasks]);

  const openCreateModal = (mode: AssignMode = 'self') => {
    setEditingTask(null);
    setAssignMode(mode);
    setFormTitle('');
    setFormDescription('');
    setFormDueDate(todayKey);
    setFormPriority('MEDIA');
    setFormClientId('');
    setFormAssigneeIds(mode === 'delegate' ? [] : [user.id]);
    setShowModal(true);
    setErrorMsg(null);
  };

  const openEditModal = (task: TaskItem) => {
    setEditingTask(task);
    const ids = task.assignees.map((a) => a.id);
    const derivedMode: AssignMode =
      task.isShared || ids.length > 1
        ? 'shared'
        : ids.length === 1 && ids[0] === user.id
          ? 'self'
          : 'delegate';
    setAssignMode(derivedMode);
    setFormTitle(task.title);
    setFormDescription(task.description || '');
    setFormDueDate(task.originalDueDateKey);
    setFormPriority(task.priority);
    setFormClientId(task.clientId || '');
    setFormAssigneeIds(ids);
    setShowModal(true);
    setErrorMsg(null);
  };

  const handleModeChange = (mode: AssignMode) => {
    setAssignMode(mode);
    if (mode === 'self') {
      setFormAssigneeIds([user.id]);
    } else if (mode === 'shared') {
      setFormAssigneeIds((prev) =>
        prev.includes(user.id) ? prev : [user.id, ...prev],
      );
    } else if (mode === 'delegate') {
      setFormAssigneeIds((prev) => prev.filter((id) => id !== user.id));
    }
  };

  const toggleAssignee = (id: string) => {
    // Un técnico en modo compartida no puede quitarse a sí mismo
    if (!isOpsLeader && id === user.id) return;
    setFormAssigneeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSaveTask = async (e: FormEvent) => {
    e.preventDefault();
    const finalAssignees =
      assignMode === 'self'
        ? [user.id]
        : Array.from(
            new Set(
              !isOpsLeader && !formAssigneeIds.includes(user.id)
                ? [user.id, ...formAssigneeIds]
                : formAssigneeIds,
            ),
          );

    if (finalAssignees.length === 0) {
      setErrorMsg('Selecciona al menos un usuario asignado.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        title: formTitle.trim(),
        description: formDescription.trim() || null,
        dueDate: formDueDate,
        priority: formPriority,
        isShared: assignMode === 'shared' || finalAssignees.length > 1,
        clientId: formClientId || null,
        assigneeIds: finalAssignees,
      };

      if (editingTask) {
        await tasksApi.updateTask(editingTask.id, payload);
        showToast('Tarea actualizada');
      } else {
        await tasksApi.createTask(payload);
        showToast('Tarea creada');
      }
      setShowModal(false);
      await loadTasks();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'No se pudo guardar la tarea.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleComplete = async (task: TaskItem) => {
    const nextStatus = task.status === 'COMPLETADA' ? 'PENDIENTE' : 'COMPLETADA';
    try {
      await tasksApi.updateTask(task.id, { status: nextStatus });
      showToast(
        nextStatus === 'COMPLETADA'
          ? 'Tarea completada'
          : 'Tarea reabierta como pendiente',
      );
      await loadTasks();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'No se pudo actualizar el estado.',
      );
    }
  };

  const handleConfirmReschedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!rescheduleTask || !rescheduleDate) return;
    try {
      await tasksApi.updateTask(rescheduleTask.id, { dueDate: rescheduleDate });
      showToast(`Tarea reprogramada para ${formatShortDate(rescheduleDate)}`);
      setRescheduleTask(null);
      await loadTasks();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'No se pudo reprogramar la tarea.',
      );
    }
  };

  const handleDelete = async (task: TaskItem) => {
    if (!window.confirm(`¿Eliminar la tarea "${task.title}"?`)) return;
    try {
      await tasksApi.deleteTask(task.id);
      showToast('Tarea eliminada');
      await loadTasks();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'No se pudo eliminar la tarea.',
      );
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Tareas pendientes</h1>
          <p>
            Lista diaria personal, compartida y asignada. Las tareas sin ejecutar saltan automáticamente a hoy con sus días de retraso.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadTasks()}
            disabled={!isOnline || loading}
            className="btn ghost sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          <button
            type="button"
            onClick={() => openCreateModal('self')}
            disabled={!isOnline}
            className="btn sm"
          >
            <Plus className="w-4 h-4" />
            Nueva tarea
          </button>
        </div>
      </div>

      {!isOnline && (
        <div className="banner warn mb-4">
          Sin conexión: conéctate para gestionar y sincronizar tareas pendientes.
        </div>
      )}

      {errorMsg && <div className="banner error mb-4">{errorMsg}</div>}

      {/* Filtros y KPIs */}
      <div className="panel mb-4 space-y-3">
        <div className="chips" style={{ marginBottom: 0 }}>
          <button
            type="button"
            aria-pressed={activeChip === 'today'}
            onClick={() => setActiveChip('today')}
          >
            Hoy ({counts.today})
          </button>
          <button
            type="button"
            aria-pressed={activeChip === 'overdue'}
            onClick={() => setActiveChip('overdue')}
            style={
              counts.overdue > 0 && activeChip !== 'overdue'
                ? { borderColor: '#dc2626', color: '#dc2626' }
                : undefined
            }
          >
            Retrasadas ({counts.overdue})
          </button>
          <button
            type="button"
            aria-pressed={activeChip === 'shared'}
            onClick={() => setActiveChip('shared')}
          >
            Compartidas ({counts.shared})
          </button>
          <button
            type="button"
            aria-pressed={activeChip === 'mine'}
            onClick={() => setActiveChip('mine')}
          >
            Mis tareas
          </button>
          <button
            type="button"
            aria-pressed={activeChip === 'all'}
            onClick={() => setActiveChip('all')}
          >
            Todas abiertas ({counts.pending})
          </button>
          <button
            type="button"
            aria-pressed={activeChip === 'completed'}
            onClick={() => setActiveChip('completed')}
          >
            Completadas ({counts.completed})
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--muted)' }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título, descripción o cliente..."
              className="field-input text-sm"
              style={{ paddingLeft: '34px' }}
            />
          </div>

          {isOpsLeader && (
            <select
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="field-input text-sm"
            >
              <option value="">Todos los usuarios</option>
              {assignees.map((u) => (
                <option key={u.id} value={u.id}>
                  Asignado a: {u.fullName}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Lista diaria */}
      {loading ? (
        <div className="panel text-sm" style={{ color: 'var(--muted)' }}>
          Cargando tareas pendientes...
        </div>
      ) : groupedByDay.length === 0 ? (
        <div className="panel">
          <p className="empty-msg">
            No hay tareas en esta vista. Usa &ldquo;Nueva tarea&rdquo; para crear una personal, compartida o asignada.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDay.map(([dateKey, dayTasks]) => {
            const overdueInGroup = dayTasks.filter((t) => t.isOverdue).length;
            return (
              <section key={dateKey} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold capitalize">
                      {formatDayHeading(dateKey, todayKey, tomorrowKey)}
                    </h2>
                    <span className="tag">{dayTasks.length}</span>
                    {overdueInGroup > 0 && (
                      <span className="tag urgente">
                        {overdueInGroup} retrasada{overdueInGroup > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                </div>

                <div className="card-list">
                  {dayTasks.map((task) => {
                    const isDone = task.status === 'COMPLETADA';
                    const canDelete = isOpsLeader || task.createdById === user.id;

                    return (
                      <article
                        key={task.id}
                        className={`svc-card ${isDone ? 'state-hecho' : ''}`}
                        style={
                          task.isOverdue && !isDone
                            ? { borderLeft: '4px solid #dc2626' }
                            : undefined
                        }
                      >
                        <div className="svc-top">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {task.isOverdue && !isDone && (
                              <span
                                className="tag urgente inline-flex items-center gap-1"
                                title={`Fecha original: ${task.originalDueDateKey}`}
                              >
                                <AlertTriangle className="w-3 h-3" />
                                Retrasada · {task.delayDays}{' '}
                                {task.delayDays === 1 ? 'día' : 'días'}
                              </span>
                            )}
                            <span
                              className={`tag ${
                                task.kind === 'COMPARTIDA'
                                  ? 'blue'
                                  : task.kind === 'ASIGNADA'
                                    ? 'curso'
                                    : ''
                              }`}
                            >
                              {task.kind === 'COMPARTIDA' ? (
                                <Users className="w-3 h-3" />
                              ) : (
                                <UserIcon className="w-3 h-3" />
                              )}
                              {KIND_LABELS[task.kind]}
                            </span>
                            <span
                              className={`tag ${
                                task.priority === 'URGENTE' || task.priority === 'ALTA'
                                  ? 'urgente'
                                  : ''
                              }`}
                            >
                              {PRIORITY_LABELS[task.priority]}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => void handleToggleComplete(task)}
                            className={`btn sm ${isDone ? 'ghost' : ''}`}
                            title={isDone ? 'Reabrir tarea' : 'Marcar como completada'}
                          >
                            {isDone ? (
                              <>
                                <CheckCircle2 className="w-4 h-4" />
                                Completada
                              </>
                            ) : (
                              <>
                                <Circle className="w-4 h-4" />
                                Completar
                              </>
                            )}
                          </button>
                        </div>

                        <h3 className={isDone ? 'line-through opacity-75' : ''}>{task.title}</h3>
                        {task.description && (
                          <p className="svc-meta">{task.description}</p>
                        )}

                        <p className="svc-meta" style={{ marginTop: '6px' }}>
                          <strong>Asignados:</strong>{' '}
                          {task.assignees.map((a) => a.fullName).join(', ')}
                          {task.client ? ` · Cliente: ${task.client.name}` : ''}
                        </p>

                        {task.isOverdue && !isDone && (
                          <p className="text-xs font-medium mt-1" style={{ color: '#dc2626' }}>
                            Fecha original programada: {formatShortDate(task.originalDueDateKey)}
                          </p>
                        )}

                        {isDone && task.completedBy && (
                          <p className="text-xs mt-1" style={{ color: 'var(--green)' }}>
                            Completada por <strong>{task.completedBy.fullName}</strong>
                            {task.completedAt
                              ? ` · ${new Date(task.completedAt).toLocaleString('es-CO', {
                                  dateStyle: 'short',
                                  timeStyle: 'short',
                                })}`
                              : ''}
                          </p>
                        )}

                        <div className="svc-act">
                          {!isDone && (
                            <button
                              type="button"
                              onClick={() => {
                                setRescheduleTask(task);
                                setRescheduleDate(tomorrowKey);
                              }}
                              className="btn ghost sm"
                            >
                              <CalendarClock className="w-3.5 h-3.5" />
                              Reprogramar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(task)}
                            className="btn ghost sm"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Editar
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(task)}
                              className="btn ghost sm"
                              title="Eliminar"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Modal crear / editar tarea */}
      {showModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={editingTask ? 'Editar tarea' : 'Nueva tarea'}
        >
          <div className="modal-box" style={{ maxWidth: '580px' }}>
            <div className="modal-head">
              <h2 className="text-base font-bold">
                {editingTask ? 'Editar tarea' : 'Nueva tarea pendiente'}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="btn-icon"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSaveTask(e)}
              className="modal-body form-grid text-sm"
            >
              <div>
                <span className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--muted)' }}>
                  Tipo de asignación
                </span>
                <div className="chips" style={{ marginBottom: 0 }}>
                  <button
                    type="button"
                    aria-pressed={assignMode === 'self'}
                    onClick={() => handleModeChange('self')}
                  >
                    Para mí
                  </button>
                  <button
                    type="button"
                    aria-pressed={assignMode === 'shared'}
                    onClick={() => handleModeChange('shared')}
                  >
                    Compartida
                  </button>
                  {isOpsLeader && (
                    <button
                      type="button"
                      aria-pressed={assignMode === 'delegate'}
                      onClick={() => handleModeChange('delegate')}
                    >
                      Asignar a técnico(s)
                    </button>
                  )}
                </div>
              </div>

              {(assignMode === 'shared' || assignMode === 'delegate') && (
                <div>
                  <span className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--muted)' }}>
                    {assignMode === 'shared'
                      ? 'Participantes de la tarea compartida (cualquiera puede cerrarla)'
                      : 'Técnicos asignados'}
                  </span>
                  <div
                    className="panel grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto"
                    style={{ background: 'var(--bg)', padding: '10px' }}
                  >
                    {assignees.map((u) => {
                      const checked = formAssigneeIds.includes(u.id);
                      const lockedSelf = !isOpsLeader && u.id === user.id;
                      return (
                        <label
                          key={u.id}
                          className="flex items-center gap-2 text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={lockedSelf}
                            onChange={() => toggleAssignee(u.id)}
                          />
                          <span className="truncate">
                            {u.fullName}
                            {u.id === user.id ? ' (Tú)' : ''}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <label className="field-label">
                <span>Título de la tarea *</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Ej: Recoger patch cords en bodega / Enviar informe al cliente"
                  className="field-input"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="field-label">
                  <span>Fecha objetivo *</span>
                  <input
                    type="date"
                    required
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="field-input"
                  />
                </label>

                <label className="field-label">
                  <span>Prioridad</span>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as RequestPriority)}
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
                <span>Cliente relacionado (opcional)</span>
                <select
                  value={formClientId}
                  onChange={(e) => setFormClientId(e.target.value)}
                  className="field-input"
                >
                  <option value="">Sin cliente específico</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-label">
                <span>Descripción / notas</span>
                <textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Detalles adicionales, materiales o contexto..."
                  className="field-input"
                  style={{ minHeight: '78px' }}
                />
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn ghost sm"
                >
                  Cancelar
                </button>
                <button type="submit" disabled={saving} className="btn sm">
                  {saving ? 'Guardando...' : editingTask ? 'Guardar cambios' : 'Crear tarea'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal reprogramar rápido */}
      {rescheduleTask && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Reprogramar tarea"
        >
          <div className="modal-box" style={{ maxWidth: '420px' }}>
            <div className="modal-head">
              <h2 className="text-base font-bold">Reprogramar tarea</h2>
              <button
                type="button"
                onClick={() => setRescheduleTask(null)}
                className="btn-icon"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => void handleConfirmReschedule(e)}
              className="modal-body form-grid text-sm"
            >
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                <strong>{rescheduleTask.title}</strong> — moverla a una nueva fecha reinicia el contador de retraso.
              </p>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setRescheduleDate(todayKey)}
                  className="btn ghost sm"
                >
                  Hoy
                </button>
                <button
                  type="button"
                  onClick={() => setRescheduleDate(addDaysKey(1))}
                  className="btn ghost sm"
                >
                  Mañana
                </button>
                <button
                  type="button"
                  onClick={() => setRescheduleDate(addDaysKey(3))}
                  className="btn ghost sm"
                >
                  +3 días
                </button>
                <button
                  type="button"
                  onClick={() => setRescheduleDate(addDaysKey(7))}
                  className="btn ghost sm"
                >
                  +1 semana
                </button>
              </div>

              <label className="field-label">
                <span>Nueva fecha *</span>
                <input
                  type="date"
                  required
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="field-input"
                />
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRescheduleTask(null)}
                  className="btn ghost sm"
                >
                  Cancelar
                </button>
                <button type="submit" className="btn sm">
                  Confirmar fecha
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
