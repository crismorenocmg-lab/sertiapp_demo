import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CalendarPlus,
  Edit3,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Server,
  Wrench,
  X,
} from 'lucide-react';
import { ApiError } from '../../../core/api/http-client';
import type { SessionUser } from '../../../core/storage/offline-session';
import { useToast } from '../../../core/ui/toast.context';
import {
  equipmentApi,
  loadCachedEquipment,
  saveCachedEquipment,
} from '../equipment.service';
import type {
  CompanyEquipmentSummary,
  EquipmentClientOption,
  EquipmentCounts,
  EquipmentEventType,
  EquipmentItem,
  EquipmentStatus,
} from '../equipment.types';

interface EquipmentViewProps {
  user: SessionUser;
  isOnline: boolean;
}

type EquipmentTabMode = 'ind' | 'emp';
type EquipmentFilterChip = 'todos' | EquipmentStatus;

const STATUS_LABELS: Record<EquipmentStatus, string> = {
  ALQUILADO: 'Alquilado',
  BODEGA: 'En bodega',
  MANTENIMIENTO: 'En mantenimiento',
};

const EVENT_TYPE_LABELS: Record<EquipmentEventType, string> = {
  ENTREGA: 'Entrega / Movimiento',
  MANTENIMIENTO: 'Mantenimiento',
  FALLA: 'Falla reportada',
  PROGRAMADO: 'Programado',
};

const EVENT_TYPE_CLASS: Record<EquipmentEventType, string> = {
  ENTREGA: 'entrega',
  MANTENIMIENTO: '',
  FALLA: 'falla',
  PROGRAMADO: 'prog',
};

const EMPTY_COUNTS: EquipmentCounts = {
  total: 0,
  alquilado: 0,
  bodega: 0,
  mantenimiento: 0,
  upcomingSoon: 0,
};

function formatDateShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatMaintenanceText(days: number | null): string {
  if (days === null) return 'Sin mantenimiento programado';
  if (days === 0) return 'Mantenimiento hoy';
  if (days === 1) return 'Mantenimiento en 1 día';
  return `Mantenimiento en ${days} días`;
}

function formatCompanyMaintenanceText(days: number | null): string {
  if (days === null) return 'Sin mantenimientos próximos';
  if (days === 0) return 'Próximo mantenimiento hoy';
  if (days === 1) return 'Próximo mantenimiento en 1 día';
  return `Próximo mantenimiento en ${days} días`;
}

function toDateInputValue(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateInputToIso(dateStr: string): string {
  return new Date(`${dateStr}T09:00:00`).toISOString();
}

function getStatusTagClass(status: EquipmentStatus): string {
  if (status === 'ALQUILADO') return 'tag curso';
  if (status === 'MANTENIMIENTO') return 'tag urgente';
  return 'tag';
}

export function EquipmentView({ user, isOnline }: EquipmentViewProps) {
  const { showToast } = useToast();
  const isAdmin = user.role === 'ADMIN';
  const canEdit = user.role === 'ADMIN' || user.role === 'TECNICO';

  const [equipmentList, setEquipmentList] = useState<EquipmentItem[]>([]);
  const [counts, setCounts] = useState<EquipmentCounts>(EMPTY_COUNTS);
  const [companies, setCompanies] = useState<CompanyEquipmentSummary[]>([]);
  const [clients, setClients] = useState<EquipmentClientOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingCache, setUsingCache] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Navegación interna de Equipos
  const [tabMode, setTabMode] = useState<EquipmentTabMode>('ind');
  const [filterChip, setFilterChip] = useState<EquipmentFilterChip>('todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClientFilter, setSelectedClientFilter] = useState<string | null>(null);
  const [selectedEquipment, setSelectedEquipment] = useState<EquipmentItem | null>(null);

  // Modal QR / Serial
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrSerialInput, setQrSerialInput] = useState('');
  const [qrSearching, setQrSearching] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Modal Crear / Editar Equipo
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState<EquipmentItem | null>(null);
  const [formName, setFormName] = useState('');
  const [formSerial, setFormSerial] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formModel, setFormModel] = useState('');
  const [formStatus, setFormStatus] = useState<EquipmentStatus>('ALQUILADO');
  const [formClientId, setFormClientId] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formNextMaint, setFormNextMaint] = useState('');
  const [savingForm, setSavingForm] = useState(false);

  // Modal Evento (Hoja de vida)
  const [showEventModal, setShowEventModal] = useState(false);
  const [evType, setEvType] = useState<EquipmentEventType>('MANTENIMIENTO');
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(() => toDateInputValue());
  const [evDescription, setEvDescription] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const loadEquipment = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    if (!isOnline) {
      const cached = loadCachedEquipment(user.id);
      if (cached) {
        setEquipmentList(cached.equipment);
        setCounts(cached.counts);
        setCompanies(cached.companies);
        setUsingCache(true);
        setCachedAt(cached.cachedAt);
      } else {
        setUsingCache(false);
      }
      setLoading(false);
      return;
    }

    try {
      const [eqRes, cliRes] = await Promise.all([
        equipmentApi.listEquipment(),
        canEdit ? equipmentApi.listClients() : Promise.resolve({ clients: [] }),
      ]);
      setEquipmentList(eqRes.equipment);
      setCounts(eqRes.counts);
      setCompanies(eqRes.companies);
      if (canEdit) {
        setClients(cliRes.clients);
      }
      setUsingCache(false);
      setCachedAt(null);
      saveCachedEquipment(user.id, eqRes);

      setSelectedEquipment((prev) =>
        prev ? (eqRes.equipment.find((item) => item.id === prev.id) ?? prev) : null,
      );
    } catch (error) {
      const cached = loadCachedEquipment(user.id);
      if (cached) {
        setEquipmentList(cached.equipment);
        setCounts(cached.counts);
        setCompanies(cached.companies);
        setUsingCache(true);
        setCachedAt(cached.cachedAt);
      }
      setErrorMsg(
        error instanceof ApiError
          ? error.message
          : 'No se pudo cargar el inventario de equipos.',
      );
    } finally {
      setLoading(false);
    }
  }, [canEdit, isOnline, user.id]);

  useEffect(() => {
    void loadEquipment();
  }, [loadEquipment]);

  const filteredEquipment = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return equipmentList.filter((item) => {
      if (filterChip !== 'todos' && item.status !== filterChip) return false;
      if (q) {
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
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [equipmentList, filterChip, searchTerm]);

  const visibleCompanies = useMemo(() => {
    if (!selectedClientFilter) return companies;
    return companies.filter((c) => c.client.id === selectedClientFilter);
  }, [companies, selectedClientFilter]);

  const openEquipmentDetailById = async (id: string) => {
    const localMatch = equipmentList.find((e) => e.id === id);
    if (localMatch) {
      setSelectedEquipment(localMatch);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (!isOnline) return;
    try {
      const res = await equipmentApi.getEquipment(id);
      setSelectedEquipment(res.equipment);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      if (!localMatch) {
        showToast(
          error instanceof ApiError ? error.message : 'No se pudo cargar la hoja de vida.',
        );
      }
    }
  };

  const lookupSerial = async (serialValue: string) => {
    const normalized = serialValue.trim().toUpperCase();
    if (!normalized) return;
    setQrError(null);

    if (!isOnline) {
      const localMatch = equipmentList.find(
        (item) => item.serialNumber.toUpperCase() === normalized,
      );
      if (localMatch) {
        stopCamera();
        setShowQrModal(false);
        setSelectedEquipment(localMatch);
        showToast(`Equipo ${localMatch.serialNumber} abierto desde caché`);
      } else {
        setQrError(`No se encontró el serial ${normalized} en la caché local.`);
      }
      return;
    }

    setQrSearching(true);
    try {
      const res = await equipmentApi.getEquipmentBySerial(normalized);
      stopCamera();
      setShowQrModal(false);
      setSelectedEquipment(res.equipment);
      showToast(`Hoja de vida: ${res.equipment.serialNumber}`);
    } catch (error) {
      setQrError(
        error instanceof ApiError
          ? error.message
          : `No se encontró ningún equipo con serial ${normalized}.`,
      );
    } finally {
      setQrSearching(false);
    }
  };

  const handleQrSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void lookupSerial(qrSerialInput);
  };

  const startCameraScan = async () => {
    setCameraError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        'La cámara requiere un contexto seguro (HTTPS o localhost). Usa la búsqueda por serial arriba.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);

      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);

      const BarcodeDetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts?: { formats: string[] }) => {
            detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
          };
        }
      ).BarcodeDetector;

      if (!BarcodeDetectorCtor) {
        setCameraError(
          'Cámara activa, pero este navegador no soporta BarcodeDetector nativo. Digita el serial manualmente.',
        );
        return;
      }

      const detector = new BarcodeDetectorCtor({ formats: ['qr_code', 'code_128'] });
      const scanTick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          const first = codes.find((c) => c.rawValue?.trim());
          if (first?.rawValue) {
            setQrSerialInput(first.rawValue.trim());
            await lookupSerial(first.rawValue.trim());
            return;
          }
        } catch {
          // Seguir intentando
        }
        if (streamRef.current) {
          window.setTimeout(() => void scanTick(), 450);
        }
      };
      window.setTimeout(() => void scanTick(), 450);
    } catch {
      setCameraError(
        'No fue posible abrir la cámara (permiso denegado o sin dispositivo). Ingresa el serial manualmente.',
      );
      stopCamera();
    }
  };

  const openCreateModal = () => {
    setEditingEquipment(null);
    setFormName('');
    setFormSerial('');
    setFormCategory('Servidores');
    setFormBrand('');
    setFormModel('');
    setFormStatus('ALQUILADO');
    setFormClientId(clients[0]?.id || '');
    setFormLocation('');
    setFormNotes('');
    setFormNextMaint('');
    setShowFormModal(true);
  };

  const openEditModal = (item: EquipmentItem) => {
    setEditingEquipment(item);
    setFormName(item.name);
    setFormSerial(item.serialNumber);
    setFormCategory(item.category || '');
    setFormBrand(item.brand || '');
    setFormModel(item.model || '');
    setFormStatus(item.status);
    setFormClientId(item.clientId || '');
    setFormLocation(item.location || '');
    setFormNotes(item.notes || '');
    setFormNextMaint('');
    setShowFormModal(true);
  };

  const handleSaveEquipment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isOnline) {
      showToast('Sin conexión: no es posible guardar cambios');
      return;
    }

    setSavingForm(true);
    try {
      if (editingEquipment) {
        const payload = isAdmin
          ? {
              name: formName.trim(),
              serialNumber: formSerial.trim().toUpperCase(),
              category: formCategory.trim() || null,
              brand: formBrand.trim() || null,
              model: formModel.trim() || null,
              status: formStatus,
              clientId: formStatus === 'BODEGA' ? null : formClientId || null,
              location: formLocation.trim() || null,
              notes: formNotes.trim() || null,
            }
          : {
              status: formStatus,
              location: formLocation.trim() || null,
              notes: formNotes.trim() || null,
            };

        const res = await equipmentApi.updateEquipment(editingEquipment.id, payload);
        setSelectedEquipment((prev) =>
          prev && prev.id === res.equipment.id ? res.equipment : prev,
        );
        showToast('Equipo actualizado');
      } else {
        const res = await equipmentApi.createEquipment({
          name: formName.trim(),
          serialNumber: formSerial.trim().toUpperCase(),
          category: formCategory.trim() || null,
          brand: formBrand.trim() || null,
          model: formModel.trim() || null,
          status: formStatus,
          clientId: formStatus === 'BODEGA' ? null : formClientId || null,
          location: formLocation.trim() || null,
          notes: formNotes.trim() || null,
          nextMaintenanceDate: formNextMaint ? dateInputToIso(formNextMaint) : null,
        });
        setSelectedEquipment(res.equipment);
        showToast('Equipo registrado en inventario');
      }

      setShowFormModal(false);
      await loadEquipment();
    } catch (error) {
      showToast(
        error instanceof ApiError ? error.message : 'No se pudo guardar el equipo.',
      );
    } finally {
      setSavingForm(false);
    }
  };

  const openEventModal = (presetType: EquipmentEventType = 'MANTENIMIENTO') => {
    setEvType(presetType);
    setEvTitle(
      presetType === 'PROGRAMADO'
        ? 'Mantenimiento programado'
        : presetType === 'MANTENIMIENTO'
          ? 'Mantenimiento preventivo'
          : presetType === 'FALLA'
            ? 'Reporte de falla técnica'
            : 'Entrega / Traslado de equipo',
    );
    const defaultDate = new Date();
    if (presetType === 'PROGRAMADO') {
      defaultDate.setDate(defaultDate.getDate() + 30);
    }
    setEvDate(toDateInputValue(defaultDate));
    setEvDescription('');
    setShowEventModal(true);
  };

  const handleSaveEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedEquipment) return;
    if (!isOnline) {
      showToast('Sin conexión: no es posible registrar eventos');
      return;
    }

    setSavingEvent(true);
    try {
      const res = await equipmentApi.addEvent(selectedEquipment.id, {
        type: evType,
        title: evTitle.trim(),
        description: evDescription.trim() || null,
        eventDate: dateInputToIso(evDate),
      });
      setSelectedEquipment(res.equipment);
      setShowEventModal(false);
      showToast('Evento agregado a la hoja de vida');
      await loadEquipment();
    } catch (error) {
      showToast(
        error instanceof ApiError ? error.message : 'No se pudo registrar el evento.',
      );
    } finally {
      setSavingEvent(false);
    }
  };

  // =========================================================================
  // Modales compartidos (QR, Crear/Editar equipo, Agregar evento)
  // =========================================================================
  const renderModals = () => (
    <>
      {showQrModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Escanear QR">
          <div className="modal-box">
            <div className="modal-head">
              <div>
                <h2 className="text-lg font-bold">Escanear QR o buscar serial</h2>
                <p className="text-xs text-[var(--muted)]">
                  Abre la hoja de vida de un equipo por su código serial.
                </p>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => {
                  stopCamera();
                  setShowQrModal(false);
                }}
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="modal-body space-y-4">
              <form onSubmit={handleQrSubmit} className="form-grid">
                <label className="field-label">
                  Código serial del equipo
                  <div className="flex gap-2">
                    <input
                      type="text"
                      className="field-input"
                      placeholder="Ej: SRV-0412, UPS-0107..."
                      value={qrSerialInput}
                      onChange={(e) => setQrSerialInput(e.target.value)}
                      autoFocus
                    />
                    <button type="submit" className="btn sm" disabled={qrSearching}>
                      <Search className="w-4 h-4" />
                      Buscar
                    </button>
                  </div>
                </label>
              </form>

              {qrError && <div className="banner error">{qrError}</div>}

              {equipmentList.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[var(--muted)] mb-2">
                    Accesos rápidos por serial:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {equipmentList.slice(0, 6).map((eq) => (
                      <button
                        key={eq.id}
                        type="button"
                        className="btn ghost sm"
                        onClick={() => {
                          setQrSerialInput(eq.serialNumber);
                          void lookupSerial(eq.serialNumber);
                        }}
                      >
                        {eq.serialNumber}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-[var(--line)] space-y-2">
                {!cameraActive ? (
                  <button
                    type="button"
                    className="btn ghost sm w-full"
                    onClick={() => void startCameraScan()}
                  >
                    <QrCode className="w-4 h-4" />
                    Activar cámara para leer QR
                  </button>
                ) : (
                  <div className="space-y-2">
                    <video
                      ref={videoRef}
                      className="w-full rounded-xl border border-[var(--line)] bg-black max-h-56 object-cover"
                      playsInline
                      muted
                    />
                    <button
                      type="button"
                      className="btn ghost sm w-full"
                      onClick={stopCamera}
                    >
                      Detener cámara
                    </button>
                  </div>
                )}
                {cameraError && <p className="text-xs text-[var(--muted)]">{cameraError}</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {showFormModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={editingEquipment ? 'Editar equipo' : 'Nuevo equipo'}
        >
          <div className="modal-box">
            <div className="modal-head">
              <h2 className="text-lg font-bold">
                {editingEquipment ? `Editar ${editingEquipment.serialNumber}` : 'Nuevo equipo'}
              </h2>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setShowFormModal(false)}
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="modal-body">
              <form onSubmit={(e) => void handleSaveEquipment(e)} className="form-grid">
                <label className="field-label">
                  Nombre del equipo
                  <input
                    type="text"
                    className="field-input"
                    required
                    disabled={Boolean(editingEquipment) && !isAdmin}
                    placeholder="Ej: Servidor Dell R740"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="field-label">
                    Serial
                    <input
                      type="text"
                      className="field-input"
                      required
                      disabled={Boolean(editingEquipment) && !isAdmin}
                      placeholder="Ej: SRV-0415"
                      value={formSerial}
                      onChange={(e) => setFormSerial(e.target.value)}
                    />
                  </label>

                  <label className="field-label">
                    Estado
                    <select
                      className="field-input"
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value as EquipmentStatus)}
                    >
                      <option value="ALQUILADO">Alquilado</option>
                      <option value="BODEGA">En bodega</option>
                      <option value="MANTENIMIENTO">En mantenimiento</option>
                    </select>
                  </label>
                </div>

                {formStatus !== 'BODEGA' && (
                  <label className="field-label">
                    Empresa cliente asignada
                    <select
                      className="field-input"
                      required={formStatus === 'ALQUILADO'}
                      disabled={Boolean(editingEquipment) && !isAdmin}
                      value={formClientId}
                      onChange={(e) => setFormClientId(e.target.value)}
                    >
                      <option value="">Selecciona una empresa...</option>
                      {clients.map((cli) => (
                        <option key={cli.id} value={cli.id}>
                          {cli.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="field-label">
                    Categoría
                    <input
                      type="text"
                      className="field-input"
                      disabled={Boolean(editingEquipment) && !isAdmin}
                      placeholder="Servidores, UPS..."
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                    />
                  </label>

                  <label className="field-label">
                    Marca
                    <input
                      type="text"
                      className="field-input"
                      disabled={Boolean(editingEquipment) && !isAdmin}
                      placeholder="Dell, APC, Cisco..."
                      value={formBrand}
                      onChange={(e) => setFormBrand(e.target.value)}
                    />
                  </label>

                  <label className="field-label">
                    Modelo
                    <input
                      type="text"
                      className="field-input"
                      disabled={Boolean(editingEquipment) && !isAdmin}
                      placeholder="Ej: R740"
                      value={formModel}
                      onChange={(e) => setFormModel(e.target.value)}
                    />
                  </label>
                </div>

                <label className="field-label">
                  Ubicación / Sede
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Ej: Rack Principal Piso 3 o En bodega"
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                  />
                </label>

                {!editingEquipment && (
                  <label className="field-label">
                    Próximo mantenimiento programado (opcional)
                    <input
                      type="date"
                      className="field-input"
                      value={formNextMaint}
                      onChange={(e) => setFormNextMaint(e.target.value)}
                    />
                  </label>
                )}

                <label className="field-label">
                  Notas técnicas
                  <textarea
                    className="field-input"
                    placeholder="Observaciones de hardware, garantía o condiciones de operación..."
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                  />
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => setShowFormModal(false)}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="btn sm" disabled={savingForm || !isOnline}>
                    {savingForm ? 'Guardando...' : editingEquipment ? 'Guardar cambios' : 'Registrar equipo'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {showEventModal && selectedEquipment && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Registrar evento en hoja de vida"
        >
          <div className="modal-box">
            <div className="modal-head">
              <div>
                <h2 className="text-lg font-bold">Registrar evento en hoja de vida</h2>
                <p className="text-xs text-[var(--muted)]">
                  {selectedEquipment.name} · {selectedEquipment.serialNumber}
                </p>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setShowEventModal(false)}
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="modal-body">
              <form onSubmit={(e) => void handleSaveEvent(e)} className="form-grid">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="field-label">
                    Tipo de evento
                    <select
                      className="field-input"
                      value={evType}
                      onChange={(e) => setEvType(e.target.value as EquipmentEventType)}
                    >
                      <option value="MANTENIMIENTO">Mantenimiento ejecutado</option>
                      <option value="PROGRAMADO">Mantenimiento programado</option>
                      <option value="ENTREGA">Entrega / Traslado</option>
                      <option value="FALLA">Falla / Reemplazo</option>
                    </select>
                  </label>

                  <label className="field-label">
                    Fecha del evento
                    <input
                      type="date"
                      className="field-input"
                      required
                      value={evDate}
                      onChange={(e) => setEvDate(e.target.value)}
                    />
                  </label>
                </div>

                <label className="field-label">
                  Título del evento
                  <input
                    type="text"
                    className="field-input"
                    required
                    placeholder="Ej: Cambio de baterías, Revisión preventiva..."
                    value={evTitle}
                    onChange={(e) => setEvTitle(e.target.value)}
                  />
                </label>

                <label className="field-label">
                  Detalle técnico (opcional)
                  <textarea
                    className="field-input"
                    placeholder="Repuestos utilizados, mediciones o recomendaciones..."
                    value={evDescription}
                    onChange={(e) => setEvDescription(e.target.value)}
                  />
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => setShowEventModal(false)}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="btn sm" disabled={savingEvent || !isOnline}>
                    {savingEvent ? 'Guardando...' : 'Agregar a línea de tiempo'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );

  // =========================================================================
  // Vista Detalle: Hoja de vida del equipo
  // =========================================================================
  if (selectedEquipment) {
    const eq = selectedEquipment;
    return (
      <section>
        <div className="page-head">
          <div>
            <button
              type="button"
              className="btn ghost sm mb-3"
              onClick={() => setSelectedEquipment(null)}
            >
              <ArrowLeft className="w-4 h-4" />
              Volver a equipos
            </button>
            <h1>{eq.name}</h1>
            <p>
              Serial {eq.serialNumber} · {eq.client?.name || eq.location || 'En bodega'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className={getStatusTagClass(eq.status)}>{STATUS_LABELS[eq.status]}</span>
            {canEdit && (
              <>
                <button
                  type="button"
                  className="btn ghost sm"
                  onClick={() => openEditModal(eq)}
                  disabled={!isOnline}
                >
                  <Edit3 className="w-4 h-4" />
                  Editar
                </button>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => openEventModal('MANTENIMIENTO')}
                  disabled={!isOnline}
                >
                  <Wrench className="w-4 h-4" />
                  Registrar evento
                </button>
              </>
            )}
          </div>
        </div>

        <div className="cal-layout">
          <div className="panel">
            <h2 className="text-lg font-bold mb-4">Línea de tiempo</h2>
            {eq.events.length === 0 ? (
              <p className="empty-msg">Este equipo aún no tiene eventos registrados.</p>
            ) : (
              <div className="tl">
                {eq.events.map((ev) => (
                  <div key={ev.id} className={`ev ${EVENT_TYPE_CLASS[ev.type]}`}>
                    <b>{ev.title}</b>
                    <span>
                      {formatDateShort(ev.eventDate)} · {EVENT_TYPE_LABELS[ev.type]}
                    </span>
                    {ev.description && (
                      <p className="text-sm text-[var(--ink)] mt-1">{ev.description}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="panel">
              <h2 className="text-lg font-bold">Próximo mantenimiento</h2>
              <p
                style={{
                  fontFamily: '"Bricolage Grotesque", "IBM Plex Sans", sans-serif',
                  fontWeight: 800,
                  fontSize: '34px',
                  lineHeight: 1.1,
                }}
                className="my-2"
              >
                {eq.nextMaintenanceDays !== null
                  ? eq.nextMaintenanceDays === 0
                    ? 'Hoy'
                    : eq.nextMaintenanceDays === 1
                      ? 'En 1 día'
                      : `En ${eq.nextMaintenanceDays} días`
                  : 'Sin programar'}
              </p>
              <p className="text-sm text-[var(--muted)]">
                {eq.nextMaintenanceDate
                  ? formatDateShort(eq.nextMaintenanceDate)
                  : 'Prográmalo para que aparezca en el calendario.'}
              </p>

              {canEdit && (
                <button
                  type="button"
                  className="btn ghost sm mt-4"
                  onClick={() => openEventModal('PROGRAMADO')}
                  disabled={!isOnline}
                >
                  <CalendarPlus className="w-4 h-4" />
                  Programar mantenimiento
                </button>
              )}
            </div>

            <div className="panel space-y-2 text-sm">
              <h2 className="text-lg font-bold mb-2">Ficha técnica</h2>
              <div className="flex justify-between gap-2 py-1 border-b border-[var(--line)]">
                <span className="text-[var(--muted)]">Serial</span>
                <span className="font-semibold">{eq.serialNumber}</span>
              </div>
              <div className="flex justify-between gap-2 py-1 border-b border-[var(--line)]">
                <span className="text-[var(--muted)]">Categoría</span>
                <span className="font-semibold">{eq.category || 'Sin especificar'}</span>
              </div>
              <div className="flex justify-between gap-2 py-1 border-b border-[var(--line)]">
                <span className="text-[var(--muted)]">Marca / Modelo</span>
                <span className="font-semibold text-right">
                  {[eq.brand, eq.model].filter(Boolean).join(' · ') || 'Sin especificar'}
                </span>
              </div>
              <div className="flex justify-between gap-2 py-1 border-b border-[var(--line)]">
                <span className="text-[var(--muted)]">Cliente / Ubicación</span>
                <span className="font-semibold text-right">
                  {eq.client?.name || eq.location || 'En bodega'}
                </span>
              </div>
              {eq.location && eq.client && (
                <div className="flex justify-between gap-2 py-1 border-b border-[var(--line)]">
                  <span className="text-[var(--muted)]">Sede</span>
                  <span className="font-semibold text-right">{eq.location}</span>
                </div>
              )}
              {eq.notes && (
                <div className="pt-1">
                  <span className="text-[var(--muted)] block mb-1">Notas técnicas</span>
                  <p className="text-[var(--ink)]">{eq.notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {renderModals()}
      </section>
    );
  }

  // =========================================================================
  // Vista Principal: Selector segmentado (Independientes / Por empresas)
  // =========================================================================
  return (
    <section>
      <div className="page-head">
        <div>
          <h1>{tabMode === 'emp' ? 'Equipos por empresa' : 'Equipos'}</h1>
          <p>
            {tabMode === 'emp'
              ? 'Cantidad de equipos alquilados y estado por cliente.'
              : 'Inventario independiente y hoja de vida de cada equipo.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadEquipment()}
            disabled={loading || !isOnline}
            className="btn ghost sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={openCreateModal}
              disabled={!isOnline}
              className="btn ghost sm"
            >
              <Plus className="w-4 h-4" />
              Nuevo equipo
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setQrError(null);
              setCameraError(null);
              setShowQrModal(true);
            }}
            className="btn sm"
          >
            <QrCode className="w-4 h-4" />
            Escanear QR
          </button>
        </div>
      </div>

      {!isOnline && (
        <div className="banner warn mb-4">
          {usingCache && cachedAt
            ? `Sin conexión: mostrando último inventario guardado (${new Date(cachedAt).toLocaleString('es-CO')}).`
            : 'Sin conexión: conéctate para sincronizar el inventario de equipos.'}
        </div>
      )}

      {errorMsg && <div className="banner error mb-4">{errorMsg}</div>}

      <div className="seg" role="group" aria-label="Modo de vista de equipos">
        <button
          type="button"
          aria-pressed={tabMode === 'ind'}
          onClick={() => {
            setTabMode('ind');
            setSelectedClientFilter(null);
          }}
        >
          Equipos independientes
        </button>
        <button
          type="button"
          aria-pressed={tabMode === 'emp'}
          onClick={() => {
            setTabMode('emp');
            setSelectedClientFilter(null);
          }}
        >
          Por empresas
        </button>
      </div>

      {tabMode === 'emp' ? (
        <>
          <div className="chips" role="group" aria-label="Filtrar por empresa">
            <button
              type="button"
              aria-pressed={selectedClientFilter === null}
              onClick={() => setSelectedClientFilter(null)}
            >
              Todas ({companies.length})
            </button>
            {companies.map(({ client }) => (
              <button
                key={client.id}
                type="button"
                aria-pressed={selectedClientFilter === client.id}
                onClick={() => setSelectedClientFilter(client.id)}
              >
                {client.name}
              </button>
            ))}
          </div>

          {loading && companies.length === 0 ? (
            <div className="panel text-sm text-[var(--muted)]">Cargando inventario por empresa...</div>
          ) : visibleCompanies.length === 0 ? (
            <div className="panel text-sm text-[var(--muted)]">
              No hay empresas clientes registradas para mostrar.
            </div>
          ) : (
            <div className="card-list">
              {visibleCompanies.map(
                ({ client, rentedCount, nextMaintenanceDays, rentedEquipment }) => {
                  const isSoon = nextMaintenanceDays !== null && nextMaintenanceDays <= 30;
                  return (
                    <article
                      key={client.id}
                      className={`svc-card ${isSoon ? 'prio-alta' : ''}`}
                    >
                      <div className="svc-top">
                        <span className="svc-time">{client.name}</span>
                        <span className={`tag ${rentedCount > 0 ? 'curso' : ''}`}>
                          {rentedCount} {rentedCount === 1 ? 'alquilado' : 'alquilados'}
                        </span>
                      </div>
                      <p className="svc-meta">{client.address || client.contactEmail}</p>

                      <div className="kpi-box">
                        <span className="kpi-num">{rentedCount}</span>
                        <span className="kpi-lbl">
                          {rentedCount === 1
                            ? 'equipo alquilado actualmente'
                            : 'equipos alquilados actualmente'}
                        </span>
                      </div>

                      <p className="svc-meta">
                        {formatCompanyMaintenanceText(nextMaintenanceDays)}
                      </p>

                      <div className="mini-eqs">
                        {rentedEquipment.length > 0 ? (
                          rentedEquipment.map((eq) => (
                            <div key={eq.id} className="mini-eq">
                              <div>
                                <b>{eq.name}</b> <span>({eq.serialNumber})</span>
                              </div>
                              <button
                                type="button"
                                className="btn ghost sm"
                                onClick={() => void openEquipmentDetailById(eq.id)}
                              >
                                Hoja de vida
                              </button>
                            </div>
                          ))
                        ) : (
                          <p className="empty-msg" style={{ padding: '4px 0' }}>
                            Sin equipos alquilados registrados.
                          </p>
                        )}
                      </div>
                    </article>
                  );
                },
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="mb-3 max-w-md">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                className="field-input"
                style={{ paddingLeft: '36px' }}
                placeholder="Buscar por nombre, serial, categoría o cliente..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <div className="chips" role="group" aria-label="Filtrar equipos por estado">
            <button
              type="button"
              aria-pressed={filterChip === 'todos'}
              onClick={() => setFilterChip('todos')}
            >
              Todos ({counts.total})
            </button>
            <button
              type="button"
              aria-pressed={filterChip === 'ALQUILADO'}
              onClick={() => setFilterChip('ALQUILADO')}
            >
              Alquilados ({counts.alquilado})
            </button>
            <button
              type="button"
              aria-pressed={filterChip === 'BODEGA'}
              onClick={() => setFilterChip('BODEGA')}
            >
              En bodega ({counts.bodega})
            </button>
            {counts.mantenimiento > 0 && (
              <button
                type="button"
                aria-pressed={filterChip === 'MANTENIMIENTO'}
                onClick={() => setFilterChip('MANTENIMIENTO')}
              >
                En mantenimiento ({counts.mantenimiento})
              </button>
            )}
          </div>

          {loading && equipmentList.length === 0 ? (
            <div className="panel text-sm text-[var(--muted)]">Cargando equipos...</div>
          ) : filteredEquipment.length === 0 ? (
            <div className="panel flex flex-col items-center justify-center py-8 text-center">
              <Server className="w-8 h-8 text-[var(--muted)] mb-2" />
              <p className="empty-msg" style={{ padding: 0 }}>
                No hay equipos en este filtro.
              </p>
            </div>
          ) : (
            <div className="card-list">
              {filteredEquipment.map((eq) => {
                const isSoon =
                  eq.nextMaintenanceDays !== null && eq.nextMaintenanceDays <= 30;
                const prioClass = isSoon
                  ? 'prio-alta'
                  : eq.status === 'MANTENIMIENTO'
                    ? 'prio-media'
                    : '';

                return (
                  <article key={eq.id} className={`svc-card ${prioClass}`}>
                    <div className="svc-top">
                      <span className="svc-time">{eq.serialNumber}</span>
                      <span className={getStatusTagClass(eq.status)}>
                        {STATUS_LABELS[eq.status]}
                      </span>
                    </div>
                    <h3>{eq.name}</h3>
                    <p className="svc-meta">{eq.client?.name || eq.location || 'En bodega'}</p>
                    <p className="svc-meta">
                      {formatMaintenanceText(eq.nextMaintenanceDays)}
                    </p>
                    <div className="svc-act">
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => void openEquipmentDetailById(eq.id)}
                      >
                        Ver hoja de vida
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {renderModals()}
    </section>
  );
}
