import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  FileSignature,
  FolderArchive,
  Printer,
  RefreshCw,
  UserCheck,
  X,
} from 'lucide-react';
import { ApiError } from '../../../core/api/http-client';
import type { SessionUser } from '../../../core/storage/offline-session';
import { useToast } from '../../../core/ui/toast.context';
import {
  loadCachedReports,
  saveCachedReports,
  serviceReportsApi,
} from '../service-reports.service';
import type {
  ReportActivityOption,
  ServiceReportChecklistItem,
  ServiceReportItem,
} from '../service-reports.types';
import { ExternalActsRepositoryTab } from './ExternalActsRepositoryTab';
import { SignaturePad } from './SignaturePad';

interface ServiceReportsViewProps {
  user: SessionUser;
  isOnline: boolean;
  preselectedActivityId?: string | null;
  onClearPreselected?: () => void;
}

type ReportsTab = 'repository' | 'reports';

const DEFAULT_CHECKLIST: ServiceReportChecklistItem[] = [
  { id: 'def-1', label: 'Equipo probado y funcionando', required: true, completed: false },
  { id: 'def-2', label: 'Área limpia al terminar', required: false, completed: false },
  { id: 'def-3', label: 'Cliente recibió la explicación', required: false, completed: false },
];

function generateClientUuid(): string {
  if (typeof window !== 'undefined' && window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function normalizeChecklist(raw: unknown): ServiceReportChecklistItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_CHECKLIST.map((item) => ({ ...item }));
  }
  return raw.map((item, idx) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Partial<ServiceReportChecklistItem>;
    return {
      id: typeof obj.id === 'string' && obj.id ? obj.id : `chk-${idx + 1}`,
      label: typeof obj.label === 'string' && obj.label ? obj.label : `Verificación ${idx + 1}`,
      required: Boolean(obj.required),
      completed: Boolean(obj.completed),
    };
  });
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
}

export function ServiceReportsView({
  user,
  isOnline,
  preselectedActivityId,
  onClearPreselected,
}: ServiceReportsViewProps) {
  const { showToast } = useToast();
  const canCreate =
    user.role === 'ADMIN' || user.role === 'LIDER_OPERATIVO' || user.role === 'TECNICO';

  const [activeTab, setActiveTab] = useState<ReportsTab>(
    preselectedActivityId ? 'reports' : 'repository',
  );

  const [reports, setReports] = useState<ServiceReportItem[]>([]);
  const [openActivities, setOpenActivities] = useState<ReportActivityOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingCache, setUsingCache] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Formulario de informe SertiApp
  const [showForm, setShowForm] = useState(false);
  const [selectedActivityId, setSelectedActivityId] = useState('');
  const [workPerformed, setWorkPerformed] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [checklist, setChecklist] = useState<ServiceReportChecklistItem[]>(() =>
    DEFAULT_CHECKLIST.map((c) => ({ ...c })),
  );
  const [clientSignerName, setClientSignerName] = useState('');
  const [clientSignerDoc, setClientSignerDoc] = useState('');
  const [clientSignerRole, setClientSignerRole] = useState('');
  const [technicianSignedName, setTechnicianSignedName] = useState(user.fullName);
  const [technicianSignedDoc, setTechnicianSignedDoc] = useState(user.documentId || '');
  const [clientSignature, setClientSignature] = useState<string | null>(null);
  const [technicianSignature, setTechnicianSignature] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [selectedReport, setSelectedReport] = useState<ServiceReportItem | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    if (!isOnline) {
      const cached = loadCachedReports(user.id);
      if (cached) {
        setReports(cached.reports);
        setUsingCache(true);
      } else {
        setUsingCache(false);
      }
      setLoading(false);
      return;
    }

    try {
      const [repRes, actList] = await Promise.all([
        serviceReportsApi.listReports(),
        canCreate ? serviceReportsApi.listOpenActivities() : Promise.resolve([]),
      ]);
      setReports(repRes.reports);
      setOpenActivities(actList);
      setUsingCache(false);
      saveCachedReports(user.id, repRes.reports);
    } catch (error) {
      const cached = loadCachedReports(user.id);
      if (cached) {
        setReports(cached.reports);
        setUsingCache(true);
      }
      setErrorMsg(
        error instanceof ApiError
          ? error.message
          : 'No se pudieron cargar los informes de SertiApp.',
      );
    } finally {
      setLoading(false);
    }
  }, [canCreate, isOnline, user.id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const initFormWithActivity = useCallback(
    (activityId: string) => {
      const target =
        openActivities.find((a) => a.id === activityId) || openActivities[0];
      setSelectedActivityId(target?.id || '');
      setChecklist(normalizeChecklist(target?.checklist));
      setWorkPerformed('');
      setRecommendations('');
      setClientSignerName('');
      setClientSignerDoc('');
      setClientSignerRole('');
      setTechnicianSignedName(user.fullName);
      setTechnicianSignedDoc(user.documentId || '');
      setClientSignature(null);
      setTechnicianSignature(null);
      setErrorMsg(null);
      setShowForm(true);
    },
    [openActivities, user.documentId, user.fullName],
  );

  useEffect(() => {
    if (preselectedActivityId) {
      setActiveTab('reports');
    }
    if (
      preselectedActivityId &&
      canCreate &&
      !loading &&
      openActivities.some((a) => a.id === preselectedActivityId)
    ) {
      initFormWithActivity(preselectedActivityId);
      onClearPreselected?.();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [
    canCreate,
    initFormWithActivity,
    loading,
    onClearPreselected,
    openActivities,
    preselectedActivityId,
  ]);

  const handleActivityChange = (activityId: string) => {
    setSelectedActivityId(activityId);
    const target = openActivities.find((a) => a.id === activityId);
    setChecklist(normalizeChecklist(target?.checklist));
  };

  const toggleChecklist = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item,
      ),
    );
  };

  const handleCancelForm = () => {
    setShowForm(false);
    setErrorMsg(null);
    onClearPreselected?.();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);

    if (!isOnline) {
      setErrorMsg('Se requiere conexión con el servidor para registrar y emitir el informe.');
      return;
    }

    if (!selectedActivityId) {
      setErrorMsg('Selecciona un servicio abierto para generar el informe.');
      return;
    }

    const missingRequired = checklist.some((c) => c.required && !c.completed);
    if (missingRequired) {
      setErrorMsg('Completa todos los puntos obligatorios del checklist antes de firmar.');
      return;
    }

    if (!clientSignature || !technicianSignature) {
      setErrorMsg('Captura tanto la firma del cliente como la firma del técnico.');
      return;
    }

    setSaving(true);
    try {
      await serviceReportsApi.createReport({
        clientUuid: generateClientUuid(),
        activityId: selectedActivityId,
        workPerformed: workPerformed.trim(),
        recommendations: recommendations.trim() || null,
        checklist,
        technicianSignature,
        technicianSignedName: technicianSignedName.trim(),
        technicianSignedDoc: technicianSignedDoc.trim() || null,
        clientSignature,
        clientSignerName: clientSignerName.trim(),
        clientSignerDoc: clientSignerDoc.trim(),
        clientSignerRole: clientSignerRole.trim() || null,
        signedAt: new Date().toISOString(),
      });

      setShowForm(false);
      showToast('Informe guardado');
      await loadData();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError
          ? error.message
          : 'No fue posible guardar el informe de servicio.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Actas e Informes</h1>
          <p>
            Repositorio de actas externas (servicio y entrega) e informes generados en SertiApp.
          </p>
        </div>

        <div className="chips" style={{ marginBottom: 0 }}>
          <button
            type="button"
            aria-pressed={activeTab === 'repository'}
            onClick={() => setActiveTab('repository')}
            className="inline-flex items-center gap-1.5"
          >
            <FolderArchive className="w-4 h-4" />
            Repositorio de Actas
          </button>
          <button
            type="button"
            aria-pressed={activeTab === 'reports'}
            onClick={() => setActiveTab('reports')}
            className="inline-flex items-center gap-1.5"
          >
            <FileSignature className="w-4 h-4" />
            Informes SertiApp
          </button>
        </div>
      </div>

      {!isOnline && (
        <div className="banner warn mb-4">
          {usingCache
            ? 'Sin conexión: visualizando informes almacenados en caché local.'
            : 'Sin conexión: conéctate para consultar o registrar actas e informes.'}
        </div>
      )}

      {activeTab === 'repository' ? (
        <ExternalActsRepositoryTab user={user} isOnline={isOnline} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Informes técnicos generados y firmados directamente desde SertiApp.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void loadData()}
                disabled={loading || !isOnline}
                className="btn ghost sm"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                Actualizar
              </button>

              {canCreate && !showForm && openActivities.length > 0 && (
                <button
                  type="button"
                  disabled={!isOnline}
                  onClick={() => initFormWithActivity(openActivities[0].id)}
                  className="btn sm"
                >
                  <FileSignature className="w-4 h-4" />
                  Nuevo informe
                </button>
              )}
            </div>
          </div>

          {errorMsg && <div className="banner error">{errorMsg}</div>}

          {showForm && canCreate && (
            <form onSubmit={(e) => void handleSubmit(e)} className="panel form-grid">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--line)]">
                <h2 className="text-lg font-bold">Diligenciar informe de servicio</h2>
                <button
                  type="button"
                  onClick={handleCancelForm}
                  className="btn-icon"
                  aria-label="Cerrar formulario"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <label className="field-label">
                <span>Servicio *</span>
                <select
                  required
                  value={selectedActivityId}
                  onChange={(e) => handleActivityChange(e.target.value)}
                  className="field-input"
                >
                  {openActivities.map((act) => (
                    <option key={act.id} value={act.id}>
                      {act.title} ({act.client.name})
                    </option>
                  ))}
                </select>
              </label>

              <label className="field-label">
                <span>Trabajo realizado *</span>
                <textarea
                  required
                  minLength={5}
                  value={workPerformed}
                  onChange={(e) => setWorkPerformed(e.target.value)}
                  placeholder="Describe qué hiciste y cómo quedó el equipo"
                  className="field-input"
                />
              </label>

              <label className="field-label">
                <span>Recomendaciones (opcional)</span>
                <textarea
                  value={recommendations}
                  onChange={(e) => setRecommendations(e.target.value)}
                  placeholder="Sugerencias de mantenimiento o próximos cambios..."
                  className="field-input"
                  style={{ minHeight: '72px' }}
                />
              </label>

              <div>
                <p className="font-semibold text-sm mb-2">Lista de verificación</p>
                <div className="checks">
                  {checklist.map((item) => (
                    <label key={item.id}>
                      <input
                        type="checkbox"
                        checked={Boolean(item.completed)}
                        onChange={() => toggleChecklist(item.id)}
                      />
                      <span>
                        {item.label}
                        {item.required ? ' *' : ''}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="field-label">
                  <span>Quien recibe (Cliente) *</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={clientSignerName}
                    onChange={(e) => setClientSignerName(e.target.value)}
                    placeholder="Nombre completo"
                    className="field-input"
                  />
                </label>
                <label className="field-label">
                  <span>Documento / Cédula *</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={clientSignerDoc}
                    onChange={(e) => setClientSignerDoc(e.target.value)}
                    placeholder="Número de identificación"
                    className="field-input"
                  />
                </label>
                <label className="field-label">
                  <span>Cargo (opcional)</span>
                  <input
                    type="text"
                    value={clientSignerRole}
                    onChange={(e) => setClientSignerRole(e.target.value)}
                    placeholder="Ej: Jefe de TI"
                    className="field-input"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="field-label">
                  <span>Técnico responsable *</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={technicianSignedName}
                    onChange={(e) => setTechnicianSignedName(e.target.value)}
                    className="field-input"
                  />
                </label>
                <label className="field-label">
                  <span>Documento del técnico</span>
                  <input
                    type="text"
                    value={technicianSignedDoc}
                    onChange={(e) => setTechnicianSignedDoc(e.target.value)}
                    placeholder="Opcional"
                    className="field-input"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <SignaturePad
                  label="Firma del cliente"
                  required
                  onChange={setClientSignature}
                />
                <SignaturePad
                  label="Firma del técnico"
                  required
                  onChange={setTechnicianSignature}
                />
              </div>

              <div className="svc-act">
                <button type="submit" disabled={saving || !isOnline} className="btn">
                  {saving ? 'Guardando informe...' : 'Guardar informe'}
                </button>
                <button type="button" onClick={handleCancelForm} className="btn ghost">
                  Cancelar
                </button>
              </div>
            </form>
          )}

          {loading ? (
            <div className="panel text-sm" style={{ color: 'var(--muted)' }}>
              Cargando informes registrados...
            </div>
          ) : reports.length === 0 ? (
            <div className="panel">
              <p className="empty-msg">
                Aún no hay informes firmados en SertiApp.{' '}
                {canCreate && openActivities.length > 0
                  ? 'Usa "Nuevo informe" para registrar el primero.'
                  : ''}
              </p>
            </div>
          ) : (
            <div className="card-list">
              {reports.map((report) => (
                <article key={report.id} className="svc-card state-hecho">
                  <div className="svc-top">
                    <span className="svc-time">{report.reportNumber}</span>
                    <span className="tag hecho">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Firmado
                    </span>
                  </div>

                  <h3>{report.activity.title}</h3>
                  <p className="svc-meta">{report.activity.client.name}</p>
                  <p className="svc-meta">{report.summary}</p>
                  <p className="svc-meta" style={{ marginTop: '6px' }}>
                    Recibió: {report.clientSignerName} · {formatDate(report.signedAt)}
                  </p>

                  <div className="svc-act">
                    <button
                      type="button"
                      onClick={() => setSelectedReport(report)}
                      className="btn ghost sm"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      Ver informe y firmas
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {selectedReport && (
            <div
              className="modal-backdrop"
              role="dialog"
              aria-modal="true"
              aria-label={`Detalle ${selectedReport.reportNumber}`}
            >
              <div className="modal-box" style={{ maxWidth: '680px' }}>
                <div className="modal-head">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="svc-time text-base">{selectedReport.reportNumber}</span>
                      <span className="tag hecho">Firmado</span>
                    </div>
                    <h2 className="text-base font-bold">{selectedReport.activity.title}</h2>
                  </div>

                  <div className="flex items-center gap-2 no-print">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="btn ghost sm"
                    >
                      <Printer className="w-4 h-4" />
                      Imprimir / PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedReport(null)}
                      className="btn-icon"
                      aria-label="Cerrar"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="modal-body space-y-4 text-sm">
                  <div
                    className="panel grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"
                    style={{ background: 'var(--bg)', padding: '12px' }}
                  >
                    <div>
                      <strong>Cliente:</strong> {selectedReport.activity.client.name}
                    </div>
                    <div>
                      <strong>Sede:</strong> {selectedReport.activity.location}
                    </div>
                    <div>
                      <strong>Técnico:</strong> {selectedReport.technicianSignedName}
                      {selectedReport.technicianSignedDoc
                        ? ` (${selectedReport.technicianSignedDoc})`
                        : ''}
                    </div>
                    <div>
                      <strong>Recibió:</strong> {selectedReport.clientSignerName} (
                      {selectedReport.clientSignerDoc})
                      {selectedReport.clientSignerRole
                        ? ` · ${selectedReport.clientSignerRole}`
                        : ''}
                    </div>
                    <div className="sm:col-span-2">
                      <strong>Fecha de firma:</strong> {formatDate(selectedReport.signedAt)}
                    </div>
                  </div>

                  <div>
                    <p
                      className="font-semibold text-xs uppercase tracking-wide mb-1"
                      style={{ color: 'var(--muted)' }}
                    >
                      Trabajo realizado
                    </p>
                    <p className="leading-relaxed whitespace-pre-line">
                      {selectedReport.workPerformed}
                    </p>
                  </div>

                  {selectedReport.recommendations && (
                    <div>
                      <p
                        className="font-semibold text-xs uppercase tracking-wide mb-1"
                        style={{ color: 'var(--muted)' }}
                      >
                        Recomendaciones
                      </p>
                      <p className="leading-relaxed whitespace-pre-line">
                        {selectedReport.recommendations}
                      </p>
                    </div>
                  )}

                  {Array.isArray(selectedReport.activity.checklist) &&
                    selectedReport.activity.checklist.length > 0 && (
                      <div>
                        <p
                          className="font-semibold text-xs uppercase tracking-wide mb-1.5"
                          style={{ color: 'var(--muted)' }}
                        >
                          Checklist verificado
                        </p>
                        <ul className="space-y-1 text-xs">
                          {selectedReport.activity.checklist.map((chk) => (
                            <li key={chk.id} className="flex items-center gap-2">
                              <span
                                className="inline-block w-2 h-2 rounded-full"
                                style={{
                                  background: chk.completed ? 'var(--green)' : 'var(--muted)',
                                }}
                              />
                              <span>
                                {chk.label} — {chk.completed ? 'Cumplido' : 'No marcado'}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--line)]">
                    <div>
                      <p className="text-xs font-semibold mb-1.5" style={{ color: 'var(--muted)' }}>
                        Firma del cliente
                      </p>
                      <div
                        className="rounded-xl border border-[var(--line)] overflow-hidden p-2"
                        style={{ background: '#F8FAFB' }}
                      >
                        <img
                          src={selectedReport.clientSignature}
                          alt={`Firma de ${selectedReport.clientSignerName}`}
                          className="w-full h-28 object-contain"
                        />
                      </div>
                      <p className="text-xs mt-1 font-medium">{selectedReport.clientSignerName}</p>
                    </div>

                    <div>
                      <p className="text-xs font-semibold mb-1.5" style={{ color: 'var(--muted)' }}>
                        Firma del técnico
                      </p>
                      <div
                        className="rounded-xl border border-[var(--line)] overflow-hidden p-2"
                        style={{ background: '#F8FAFB' }}
                      >
                        <img
                          src={selectedReport.technicianSignature}
                          alt={`Firma de ${selectedReport.technicianSignedName}`}
                          className="w-full h-28 object-contain"
                        />
                      </div>
                      <p className="text-xs mt-1 font-medium">
                        {selectedReport.technicianSignedName}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
