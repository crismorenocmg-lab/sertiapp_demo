import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { ApiError } from '../../../core/api/http-client';
import type { SessionUser } from '../../../core/storage/offline-session';
import { useToast } from '../../../core/ui/toast.context';
import { requestsApi } from '../requests.service';
import type {
  ClientOption,
  RequestPriority,
  RequestStatus,
  ServiceCatalogItem,
  ServiceRequestItem,
  TechnicianOption,
} from '../requests.types';

interface RequestsViewProps {
  user: SessionUser;
  isOnline: boolean;
  onNavigateToCalendar?: () => void;
}

type QuickChip = 'ALL' | RequestStatus | 'URGENT';

const PRIORITY_LABELS: Record<RequestPriority, string> = {
  BAJA: 'Baja',
  MEDIA: 'Media',
  ALTA: 'Alta',
  URGENTE: 'Urgente',
};

const PRIORITY_CLASS: Record<RequestPriority, string> = {
  BAJA: 'prio-baja',
  MEDIA: 'prio-media',
  ALTA: 'prio-alta',
  URGENTE: 'prio-urgente',
};

const STATUS_LABELS: Record<RequestStatus, string> = {
  PENDIENTE: 'Pendiente',
  APROBADA: 'Aprobada',
  RECHAZADA: 'Rechazada',
  CONVERTIDA: 'Convertida',
};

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

function formatDateTime(iso: string | null): string {
  if (!iso) return 'Sin definir';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function RequestsView({ user, isOnline, onNavigateToCalendar }: RequestsViewProps) {
  const { showToast } = useToast();
  const isAdmin = user.role === 'ADMIN';
  const canCreate = user.role === 'ADMIN' || user.role === 'CLIENTE';

  const [requests, setRequests] = useState<ServiceRequestItem[]>([]);
  const [catalog, setCatalog] = useState<ServiceCatalogItem[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [technicians, setTechnicians] = useState<TechnicianOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    text: string;
    showCalendarLink?: boolean;
  } | null>(null);

  const [quickChip, setQuickChip] = useState<QuickChip>('ALL');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<RequestPriority | ''>('');
  const [clientFilter, setClientFilter] = useState('');

  // Modal Nueva Solicitud
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newClientId, setNewClientId] = useState(user.clientId || '');
  const [newServiceId, setNewServiceId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPriority, setNewPriority] = useState<RequestPriority>('MEDIA');
  const [newLocation, setNewLocation] = useState('');
  const [newSuggestedDate, setNewSuggestedDate] = useState('');

  // Modal Revisión
  const [reviewTarget, setReviewTarget] = useState<ServiceRequestItem | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'APROBADA' | 'RECHAZADA'>('APROBADA');
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewing, setReviewing] = useState(false);

  // Modal Conversión a Actividad
  const [convertTarget, setConvertTarget] = useState<ServiceRequestItem | null>(null);
  const [convertTechId, setConvertTechId] = useState('');
  const [convertServiceId, setConvertServiceId] = useState('');
  const [convertTitle, setConvertTitle] = useState('');
  const [convertDescription, setConvertDescription] = useState('');
  const [convertLocation, setConvertLocation] = useState('');
  const [convertPriority, setConvertPriority] = useState<RequestPriority>('MEDIA');
  const [convertStart, setConvertStart] = useState('');
  const [convertEnd, setConvertEnd] = useState('');
  const [convertNotes, setConvertNotes] = useState('');
  const [converting, setConverting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [reqRes, catRes, cliRes, techRes] = await Promise.all([
        requestsApi.listRequests({
          priority: priorityFilter,
          clientId: clientFilter || undefined,
          search,
        }),
        requestsApi.listCatalog(),
        requestsApi.listClients(),
        isAdmin ? requestsApi.listTechnicians() : Promise.resolve({ technicians: [] }),
      ]);
      setRequests(reqRes.requests);
      setCatalog(catRes.services);
      setClients(cliRes.clients);
      setTechnicians(techRes.technicians);
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError
          ? error.message
          : 'No se pudieron cargar las solicitudes de servicio.',
      );
    } finally {
      setLoading(false);
    }
  }, [clientFilter, isAdmin, priorityFilter, search]);

  useEffect(() => {
    if (isOnline) {
      void loadData();
    } else {
      setLoading(false);
    }
  }, [isOnline, loadData]);

  const metrics = useMemo(() => {
    return requests.reduce(
      (acc, item) => {
        acc.total += 1;
        acc[item.status] += 1;
        if (
          (item.priority === 'URGENTE' || item.priority === 'ALTA') &&
          item.status !== 'CONVERTIDA' &&
          item.status !== 'RECHAZADA'
        ) {
          acc.urgent += 1;
        }
        return acc;
      },
      { total: 0, PENDIENTE: 0, APROBADA: 0, RECHAZADA: 0, CONVERTIDA: 0, urgent: 0 },
    );
  }, [requests]);

  const visibleRequests = useMemo(() => {
    if (quickChip === 'ALL') return requests;
    if (quickChip === 'URGENT') {
      return requests.filter(
        (item) =>
          (item.priority === 'URGENTE' || item.priority === 'ALTA') &&
          item.status !== 'CONVERTIDA' &&
          item.status !== 'RECHAZADA',
      );
    }
    return requests.filter((item) => item.status === quickChip);
  }, [quickChip, requests]);

  const openCreateModal = () => {
    const defaultClient = isAdmin ? clients[0] : clients.find((c) => c.id === user.clientId);
    setNewClientId(user.clientId || defaultClient?.id || '');
    setNewServiceId('');
    setNewTitle('');
    setNewDescription('');
    setNewPriority('MEDIA');
    setNewLocation(defaultClient?.address || '');
    const defaultSuggested = new Date();
    defaultSuggested.setDate(defaultSuggested.getDate() + 1);
    defaultSuggested.setHours(9, 0, 0, 0);
    setNewSuggestedDate(toLocalDateTimeInput(defaultSuggested));
    setShowCreateModal(true);
    setErrorMsg(null);
    setSuccessInfo(null);
  };

  const handleClientChangeInCreate = (clientId: string) => {
    setNewClientId(clientId);
    const selected = clients.find((c) => c.id === clientId);
    if (selected?.address && !newLocation.trim()) {
      setNewLocation(selected.address);
    }
  };

  const handleCreateSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setCreating(true);
    setErrorMsg(null);

    try {
      await requestsApi.createRequest({
        clientId: isAdmin ? newClientId : undefined,
        serviceId: newServiceId || null,
        title: newTitle.trim(),
        description: newDescription.trim(),
        priority: newPriority,
        location: newLocation.trim(),
        suggestedDate: newSuggestedDate ? new Date(newSuggestedDate).toISOString() : null,
      });
      setShowCreateModal(false);
      showToast('Solicitud registrada');
      await loadData();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'Error al registrar la solicitud.',
      );
    } finally {
      setCreating(false);
    }
  };

  const openReviewModal = (item: ServiceRequestItem, decision: 'APROBADA' | 'RECHAZADA') => {
    setReviewTarget(item);
    setReviewDecision(decision);
    setReviewNotes(item.adminNotes || '');
    setErrorMsg(null);
  };

  const handleReviewSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!reviewTarget) return;
    setReviewing(true);
    setErrorMsg(null);

    try {
      await requestsApi.reviewRequest(reviewTarget.id, {
        status: reviewDecision,
        adminNotes: reviewNotes.trim() || null,
      });
      setReviewTarget(null);
      showToast(
        reviewDecision === 'APROBADA' ? 'Solicitud aprobada' : 'Solicitud rechazada',
      );
      await loadData();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'No se pudo actualizar la solicitud.',
      );
    } finally {
      setReviewing(false);
    }
  };

  const openConvertModal = (item: ServiceRequestItem) => {
    const defaultServiceId = item.serviceId || catalog[0]?.id || '';
    const serviceObj = catalog.find((s) => s.id === defaultServiceId);
    const duration = serviceObj?.estimatedMinutes || 90;

    let baseStart = new Date();
    if (item.suggestedDate && !Number.isNaN(Date.parse(item.suggestedDate))) {
      baseStart = new Date(item.suggestedDate);
    } else {
      baseStart.setHours(baseStart.getHours() + 1, 0, 0, 0);
    }

    const startStr = toLocalDateTimeInput(baseStart);
    const endStr = addMinutesLocalInput(startStr, duration);

    setConvertTarget(item);
    setConvertTechId(technicians[0]?.id || '');
    setConvertServiceId(defaultServiceId);
    setConvertTitle(item.title);
    setConvertDescription(item.description);
    setConvertLocation(item.location);
    setConvertPriority(item.priority);
    setConvertStart(startStr);
    setConvertEnd(endStr);
    setConvertNotes(item.adminNotes || '');
    setErrorMsg(null);
  };

  const handleConvertServiceChange = (serviceId: string) => {
    setConvertServiceId(serviceId);
    const selectedService = catalog.find((s) => s.id === serviceId);
    if (selectedService && convertStart) {
      setConvertEnd(addMinutesLocalInput(convertStart, selectedService.estimatedMinutes));
    }
  };

  const handleConvertStartChange = (nextStart: string) => {
    setConvertStart(nextStart);
    const selectedService = catalog.find((s) => s.id === convertServiceId);
    const duration = selectedService?.estimatedMinutes || 90;
    if (nextStart) {
      setConvertEnd(addMinutesLocalInput(nextStart, duration));
    }
  };

  const handleConvertSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!convertTarget) return;
    setConverting(true);
    setErrorMsg(null);

    try {
      await requestsApi.convertRequest(convertTarget.id, {
        technicianId: convertTechId,
        serviceId: convertServiceId || null,
        title: convertTitle.trim(),
        description: convertDescription.trim() || null,
        location: convertLocation.trim(),
        priority: convertPriority,
        scheduledStart: new Date(convertStart).toISOString(),
        scheduledEnd: new Date(convertEnd).toISOString(),
        adminNotes: convertNotes.trim() || null,
      });
      setConvertTarget(null);
      showToast('Actividad programada en calendario');
      setSuccessInfo({
        text: 'Solicitud convertida y agendada en el calendario.',
        showCalendarLink: true,
      });
      await loadData();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'No se pudo convertir la solicitud.',
      );
    } finally {
      setConverting(false);
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Solicitudes de servicio</h1>
          <p>
            {isAdmin
              ? 'Gestiona tickets, aprueba requerimientos y conviértelos en órdenes de trabajo.'
              : user.role === 'CLIENTE'
                ? 'Crea solicitudes de soporte técnico y consulta el avance de tus tickets.'
                : 'Consulta requerimientos aprobados asociados a tus actividades.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={!isOnline || loading}
            className="btn ghost sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={openCreateModal}
              disabled={!isOnline}
              className="btn"
            >
              <Plus className="w-4 h-4" />
              Nueva solicitud
            </button>
          )}
        </div>
      </div>

      {!isOnline && (
        <div className="banner warn mb-4">
          Sin conexión: la creación y gestión de solicitudes requiere conectividad con el servidor.
        </div>
      )}

      {errorMsg && <div className="banner error mb-4">{errorMsg}</div>}

      {successInfo && (
        <div className="banner success mb-4 flex flex-wrap items-center justify-between gap-2">
          <span>{successInfo.text}</span>
          {successInfo.showCalendarLink && onNavigateToCalendar && (
            <button
              type="button"
              onClick={onNavigateToCalendar}
              className="btn sm"
            >
              Ver en calendario
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Chips de estado */}
      <div className="chips" role="group" aria-label="Filtrar solicitudes">
        <button
          type="button"
          aria-pressed={quickChip === 'ALL'}
          onClick={() => setQuickChip('ALL')}
        >
          Todas ({metrics.total})
        </button>
        <button
          type="button"
          aria-pressed={quickChip === 'PENDIENTE'}
          onClick={() => setQuickChip('PENDIENTE')}
        >
          Pendientes ({metrics.PENDIENTE})
        </button>
        <button
          type="button"
          aria-pressed={quickChip === 'APROBADA'}
          onClick={() => setQuickChip('APROBADA')}
        >
          Aprobadas ({metrics.APROBADA})
        </button>
        <button
          type="button"
          aria-pressed={quickChip === 'CONVERTIDA'}
          onClick={() => setQuickChip('CONVERTIDA')}
        >
          Convertidas ({metrics.CONVERTIDA})
        </button>
        <button
          type="button"
          aria-pressed={quickChip === 'URGENT'}
          onClick={() => setQuickChip('URGENT')}
        >
          Urgentes ({metrics.urgent})
        </button>
        <button
          type="button"
          aria-pressed={quickChip === 'RECHAZADA'}
          onClick={() => setQuickChip('RECHAZADA')}
        >
          Rechazadas ({metrics.RECHAZADA})
        </button>
      </div>

      {/* Búsqueda y filtros */}
      <div className="panel mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--muted)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título, descripción o sede..."
            className="field-input text-sm"
            style={{ paddingLeft: '36px' }}
          />
        </div>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as RequestPriority | '')}
          className="field-input text-sm sm:w-48"
        >
          <option value="">Todas las prioridades</option>
          <option value="URGENTE">Urgente</option>
          <option value="ALTA">Alta</option>
          <option value="MEDIA">Media</option>
          <option value="BAJA">Baja</option>
        </select>

        {isAdmin && (
          <select
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            className="field-input text-sm sm:w-56"
          >
            <option value="">Todos los clientes</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div className="panel text-sm" style={{ color: 'var(--muted)' }}>
          Cargando solicitudes...
        </div>
      ) : visibleRequests.length === 0 ? (
        <div className="panel">
          <p className="empty-msg">
            No hay solicitudes en esta vista.{' '}
            {canCreate ? 'Crea una nueva solicitud para iniciar el flujo.' : ''}
          </p>
        </div>
      ) : (
        <div className="card-list">
          {visibleRequests.map((item) => {
            const isConverted = item.status === 'CONVERTIDA';
            const isRejected = item.status === 'RECHAZADA';
            const stateClass = isConverted
              ? 'state-hecho'
              : isRejected
                ? 'state-rechazada'
                : '';

            return (
              <article
                key={item.id}
                className={`svc-card ${PRIORITY_CLASS[item.priority]} ${stateClass}`}
              >
                <div className="svc-top">
                  <span className="svc-meta" style={{ fontSize: '12px', fontWeight: 600 }}>
                    {formatDateTime(item.createdAt)}
                  </span>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {!isConverted &&
                      !isRejected &&
                      (item.priority === 'URGENTE' || item.priority === 'ALTA') && (
                        <span className="tag urgente">
                          {PRIORITY_LABELS[item.priority]}
                        </span>
                      )}
                    <span
                      className={`tag ${
                        item.status === 'APROBADA'
                          ? 'curso'
                          : isConverted
                            ? 'hecho'
                            : isRejected
                              ? 'urgente'
                              : ''
                      }`}
                    >
                      {STATUS_LABELS[item.status]}
                    </span>
                  </div>
                </div>

                <h3>{item.title}</h3>
                {item.service && (
                  <p className="svc-meta" style={{ fontWeight: 600 }}>
                    {item.service.code} · {item.service.name}
                  </p>
                )}
                <p className="svc-meta" style={{ marginTop: '6px' }}>
                  {item.description}
                </p>

                <div className="space-y-1 mt-2 text-xs" style={{ color: 'var(--muted)' }}>
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      <strong>Cliente:</strong> {item.client.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      <strong>Sede:</strong> {item.location}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      <strong>Sugerida:</strong> {formatDateTime(item.suggestedDate)}
                    </span>
                  </div>
                </div>

                {item.adminNotes && (
                  <div className="banner info mt-3 text-xs">
                    <strong>Notas admin:</strong> {item.adminNotes}
                  </div>
                )}

                {item.activity && (
                  <div className="banner success mt-3 text-xs flex flex-col gap-2">
                    <div>
                      <p className="font-semibold">
                        Actividad programada ({item.activity.status})
                      </p>
                      <p>
                        Técnico:{' '}
                        <strong>
                          {item.activity.technician?.fullName ?? 'Sin asignar'}
                        </strong>{' '}
                        ·{' '}
                        {formatDateTime(item.activity.scheduledStart)}
                      </p>
                    </div>
                    {onNavigateToCalendar && (
                      <button
                        type="button"
                        onClick={onNavigateToCalendar}
                        className="btn sm self-start"
                      >
                        <CalendarIcon className="w-3.5 h-3.5" />
                        Ver en calendario
                      </button>
                    )}
                  </div>
                )}

                {isAdmin && (item.status === 'PENDIENTE' || item.status === 'APROBADA') && (
                  <div className="svc-act">
                    {item.status === 'PENDIENTE' && (
                      <>
                        <button
                          type="button"
                          onClick={() => openReviewModal(item, 'APROBADA')}
                          className="btn ghost sm"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Aprobar
                        </button>
                        <button
                          type="button"
                          onClick={() => openReviewModal(item, 'RECHAZADA')}
                          className="btn danger sm"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Rechazar
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => openConvertModal(item)}
                      className="btn sm"
                    >
                      <CalendarIcon className="w-3.5 h-3.5" />
                      Convertir en actividad
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Nueva Solicitud */}
      {showCreateModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Nueva solicitud">
          <div className="modal-box">
            <div className="modal-head">
              <h2 className="text-base font-bold">Nueva solicitud de servicio</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="btn-icon"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateSubmit(e)} className="modal-body form-grid text-sm">
              {isAdmin && (
                <label className="field-label">
                  <span>Cliente *</span>
                  <select
                    required
                    value={newClientId}
                    onChange={(e) => handleClientChangeInCreate(e.target.value)}
                    className="field-input"
                  >
                    <option value="">Selecciona un cliente...</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="field-label">
                <span>Servicio del catálogo (Opcional)</span>
                <select
                  value={newServiceId}
                  onChange={(e) => setNewServiceId(e.target.value)}
                  className="field-input"
                >
                  <option value="">Sin especificar / Diagnóstico general</option>
                  {catalog.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.code} · {service.name} ({service.estimatedMinutes} min)
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-label">
                <span>Título del requerimiento *</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ej: Falla en switch de distribución piso 2"
                  className="field-input"
                />
              </label>

              <label className="field-label">
                <span>Descripción detallada *</span>
                <textarea
                  required
                  minLength={5}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Describe el problema, equipo afectado o trabajos requeridos..."
                  className="field-input"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="field-label">
                  <span>Prioridad *</span>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value as RequestPriority)}
                    className="field-input"
                  >
                    <option value="BAJA">Baja</option>
                    <option value="MEDIA">Media</option>
                    <option value="ALTA">Alta</option>
                    <option value="URGENTE">Urgente</option>
                  </select>
                </label>

                <label className="field-label">
                  <span>Fecha sugerida</span>
                  <input
                    type="datetime-local"
                    value={newSuggestedDate}
                    onChange={(e) => setNewSuggestedDate(e.target.value)}
                    className="field-input"
                  />
                </label>
              </div>

              <label className="field-label">
                <span>Ubicación / Sede *</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="Ej: Sede Norte - Cuarto Técnico"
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
                  disabled={creating}
                  className="btn sm"
                >
                  {creating ? 'Guardando...' : 'Crear solicitud'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Revisión */}
      {reviewTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Revisar solicitud">
          <div className="modal-box" style={{ maxWidth: '460px' }}>
            <div className="modal-head">
              <h2 className="text-base font-bold">
                {reviewDecision === 'APROBADA' ? 'Aprobar solicitud' : 'Rechazar solicitud'}
              </h2>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="btn-icon"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleReviewSubmit(e)} className="modal-body form-grid text-sm">
              <div className="panel" style={{ background: 'var(--bg)', padding: '12px' }}>
                <p className="font-semibold">{reviewTarget.title}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                  {reviewTarget.client.name}
                </p>
              </div>

              <label className="field-label">
                <span>Decisión</span>
                <select
                  value={reviewDecision}
                  onChange={(e) => setReviewDecision(e.target.value as 'APROBADA' | 'RECHAZADA')}
                  className="field-input"
                >
                  <option value="APROBADA">Aprobar solicitud</option>
                  <option value="RECHAZADA">Rechazar solicitud</option>
                </select>
              </label>

              <label className="field-label">
                <span>Notas de administración</span>
                <textarea
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Observaciones o motivo de la decisión..."
                  className="field-input"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
                <button
                  type="button"
                  onClick={() => setReviewTarget(null)}
                  className="btn ghost sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={reviewing}
                  className={`btn sm ${reviewDecision === 'RECHAZADA' ? 'danger' : ''}`}
                >
                  {reviewing ? 'Guardando...' : 'Confirmar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Conversión a Actividad */}
      {convertTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Convertir solicitud">
          <div className="modal-box">
            <div className="modal-head">
              <div>
                <h2 className="text-base font-bold">Convertir en actividad programada</h2>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  {convertTarget.client.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConvertTarget(null)}
                className="btn-icon"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleConvertSubmit(e)} className="modal-body form-grid text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="field-label">
                  <span>Técnico asignado *</span>
                  <select
                    required
                    value={convertTechId}
                    onChange={(e) => setConvertTechId(e.target.value)}
                    className="field-input"
                  >
                    <option value="">Selecciona técnico...</option>
                    {technicians.map((tech) => (
                      <option key={tech.id} value={tech.id}>
                        {tech.fullName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field-label">
                  <span>Servicio / Checklist</span>
                  <select
                    value={convertServiceId}
                    onChange={(e) => handleConvertServiceChange(e.target.value)}
                    className="field-input"
                  >
                    <option value="">Sin plantilla de servicio</option>
                    {catalog.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} · {s.name} ({s.estimatedMinutes} min)
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="field-label">
                <span>Título de la actividad *</span>
                <input
                  type="text"
                  required
                  value={convertTitle}
                  onChange={(e) => setConvertTitle(e.target.value)}
                  className="field-input"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="field-label">
                  <span>Inicio programado *</span>
                  <input
                    type="datetime-local"
                    required
                    value={convertStart}
                    onChange={(e) => handleConvertStartChange(e.target.value)}
                    className="field-input"
                  />
                </label>
                <label className="field-label">
                  <span>Fin programado *</span>
                  <input
                    type="datetime-local"
                    required
                    value={convertEnd}
                    onChange={(e) => setConvertEnd(e.target.value)}
                    className="field-input"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="field-label">
                  <span>Ubicación / Sede *</span>
                  <input
                    type="text"
                    required
                    value={convertLocation}
                    onChange={(e) => setConvertLocation(e.target.value)}
                    className="field-input"
                  />
                </label>
                <label className="field-label">
                  <span>Prioridad</span>
                  <select
                    value={convertPriority}
                    onChange={(e) => setConvertPriority(e.target.value as RequestPriority)}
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
                <span>Descripción técnica</span>
                <textarea
                  value={convertDescription}
                  onChange={(e) => setConvertDescription(e.target.value)}
                  className="field-input"
                  style={{ minHeight: '72px' }}
                />
              </label>

              <label className="field-label">
                <span>Notas administrativas</span>
                <input
                  type="text"
                  value={convertNotes}
                  onChange={(e) => setConvertNotes(e.target.value)}
                  placeholder="Instrucciones de acceso o comentarios de programación"
                  className="field-input"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
                <button
                  type="button"
                  onClick={() => setConvertTarget(null)}
                  className="btn ghost sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={converting || !convertTechId}
                  className="btn sm"
                >
                  {converting ? 'Agendando...' : 'Aprobar y programar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
