import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Code2,
  Edit3,
  ExternalLink,
  FileText,
  FolderOpen,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { ApiError } from '../../../core/api/http-client';
import type { SessionUser } from '../../../core/storage/offline-session';
import { useToast } from '../../../core/ui/toast.context';
import { serviceReportsApi } from '../service-reports.service';
import type { ActType, ExternalActItem } from '../service-reports.types';

interface ExternalActsRepositoryTabProps {
  user: SessionUser;
  isOnline: boolean;
}

const ACT_TYPE_LABELS: Record<ActType, string> = {
  SERVICIO: 'Acta de Servicio',
  ENTREGA: 'Acta de Entrega',
};

function toLocalDateInput(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

interface FormState {
  actNumber: string;
  actType: ActType;
  clientId: string;
  clientName: string;
  representedCompany: string;
  location: string;
  performedAt: string;
  technicianName: string;
  clientSignerName: string;
  clientSignerDoc: string;
  summary: string;
  plainTextContent: string;
  driveFileUrl: string;
  driveFolderUrl: string;
}

function makeEmptyForm(defaultTechName: string): FormState {
  return {
    actNumber: '',
    actType: 'SERVICIO',
    clientId: '',
    clientName: '',
    representedCompany: 'SERTIC',
    location: '',
    performedAt: toLocalDateInput(),
    technicianName: defaultTechName,
    clientSignerName: '',
    clientSignerDoc: '',
    summary: '',
    plainTextContent: '',
    driveFileUrl: '',
    driveFolderUrl: '',
  };
}

export function ExternalActsRepositoryTab({
  user,
  isOnline,
}: ExternalActsRepositoryTabProps) {
  const { showToast } = useToast();
  const isOpsLeader = user.role === 'ADMIN' || user.role === 'LIDER_OPERATIVO';
  const canCreate = isOpsLeader || user.role === 'TECNICO';

  const [acts, setActs] = useState<ExternalActItem[]>([]);
  const [clients, setClients] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [actTypeFilter, setActTypeFilter] = useState<ActType | ''>('');
  const [clientFilter, setClientFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(() => makeEmptyForm(user.fullName));
  const [saving, setSaving] = useState(false);

  const [selectedAct, setSelectedAct] = useState<ExternalActItem | null>(null);
  const [showApiGuide, setShowApiGuide] = useState(false);

  const loadClients = useCallback(async () => {
    try {
      const res = await serviceReportsApi.listClients();
      setClients(res.clients);
    } catch {
      // No bloquear
    }
  }, []);

  const loadActs = useCallback(async () => {
    if (!isOnline) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await serviceReportsApi.listExternalActs({
        actType: actTypeFilter,
        clientId: clientFilter || undefined,
        search: search.trim() || undefined,
        from: fromDate ? new Date(`${fromDate}T00:00:00`).toISOString() : undefined,
        to: toDate ? new Date(`${toDate}T23:59:59`).toISOString() : undefined,
      });
      setActs(res.acts);
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError
          ? error.message
          : 'No se pudo cargar el repositorio de actas.',
      );
    } finally {
      setLoading(false);
    }
  }, [actTypeFilter, clientFilter, fromDate, isOnline, search, toDate]);

  useEffect(() => {
    if (isOnline && user.role !== 'CLIENTE') {
      void loadClients();
    }
  }, [isOnline, loadClients, user.role]);

  useEffect(() => {
    void loadActs();
  }, [loadActs]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm(makeEmptyForm(user.fullName));
    setShowForm(true);
    setErrorMsg(null);
  };

  const openEditForm = (act: ExternalActItem) => {
    setEditingId(act.id);
    setForm({
      actNumber: act.actNumber,
      actType: act.actType,
      clientId: act.clientId || '',
      clientName: act.clientName,
      representedCompany: act.representedCompany || 'SERTIC',
      location: act.location || '',
      performedAt: toLocalDateInput(act.performedAt),
      technicianName: act.technicianName,
      clientSignerName: act.clientSignerName || '',
      clientSignerDoc: act.clientSignerDoc || '',
      summary: act.summary,
      plainTextContent: act.plainTextContent,
      driveFileUrl: act.driveFileUrl || '',
      driveFolderUrl: act.driveFolderUrl || '',
    });
    setShowForm(true);
    setSelectedAct(null);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        actNumber: form.actNumber.trim() || undefined,
        actType: form.actType,
        clientId: form.clientId || null,
        clientName: form.clientName.trim(),
        representedCompany: form.representedCompany.trim() || 'SERTIC',
        location: form.location.trim() || null,
        performedAt: new Date(`${form.performedAt}T12:00:00`).toISOString(),
        technicianName: form.technicianName.trim(),
        clientSignerName: form.clientSignerName.trim() || null,
        clientSignerDoc: form.clientSignerDoc.trim() || null,
        summary: form.summary.trim(),
        plainTextContent: form.plainTextContent.trim(),
        driveFileUrl: form.driveFileUrl.trim() || null,
        driveFolderUrl: form.driveFolderUrl.trim() || null,
      };

      if (editingId) {
        await serviceReportsApi.updateExternalAct(editingId, payload);
        showToast('Acta actualizada');
      } else {
        await serviceReportsApi.createExternalAct(payload);
        showToast('Acta registrada en el repositorio');
      }
      setShowForm(false);
      setEditingId(null);
      await loadActs();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'No se pudo guardar el acta.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (act: ExternalActItem) => {
    if (!window.confirm(`¿Eliminar el acta ${act.actNumber} del repositorio?`)) return;
    try {
      await serviceReportsApi.deleteExternalAct(act.id);
      showToast('Acta eliminada');
      setSelectedAct(null);
      await loadActs();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'No se pudo eliminar el acta.',
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs" style={{ color: 'var(--muted)' }}>
          Modelo híbrido: texto estructurado en PostgreSQL (buscable e imprimible) + enlaces a respaldo en Google Drive.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {isOpsLeader && (
            <button
              type="button"
              onClick={() => setShowApiGuide((v) => !v)}
              className="btn ghost sm"
            >
              <Code2 className="w-4 h-4" />
              API App Móvil
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadActs()}
            disabled={loading || !isOnline}
            className="btn ghost sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          {canCreate && !showForm && (
            <button
              type="button"
              onClick={openCreateForm}
              disabled={!isOnline}
              className="btn sm"
            >
              <Plus className="w-4 h-4" />
              Registrar acta
            </button>
          )}
        </div>
      </div>

      {isOpsLeader && showApiGuide && (
        <div className="panel space-y-2 text-xs" style={{ background: 'var(--bg)' }}>
          <div className="flex items-center justify-between">
            <strong className="text-sm flex items-center gap-1.5">
              <Smartphone className="w-4 h-4" style={{ color: 'var(--blue)' }} />
              Integración automática desde App Móvil (Ingesta JSON)
            </strong>
            <button type="button" onClick={() => setShowApiGuide(false)} className="btn-icon">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p style={{ color: 'var(--muted)' }}>
            Endpoint: <code>POST /api/service-reports/external-acts/ingest</code> · Header requerido:{' '}
            <code>x-acts-api-key: &lt;EXTERNAL_ACTS_API_KEY&gt;</code>. Envía <code>externalAppId</code> para garantizar idempotencia.
          </p>
          <pre
            className="rounded-lg p-3 overflow-x-auto text-[11px]"
            style={{ background: 'rgba(15, 23, 42, 0.08)', color: 'var(--text)' }}
          >{`{
  "externalAppId": "movil-uuid-1234",
  "actType": "SERVICIO",
  "clientName": "Clínica San Rafael",
  "representedCompany": "SERTIC",
  "location": "Av. Central 120, piso 3",
  "performedAt": "2026-12-27T15:30:00.000Z",
  "technicianName": "Nombre Técnico",
  "clientSignerName": "Quien Recibe",
  "clientSignerDoc": "10203040",
  "summary": "Resumen corto del servicio o entrega",
  "plainTextContent": "Detalle completo en texto plano listo para imprimir...",
  "driveFileUrl": "https://drive.google.com/file/d/..."
}`}</pre>
        </div>
      )}

      {errorMsg && <div className="banner error">{errorMsg}</div>}

      {/* Filtros */}
      <div className="panel grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <div className="relative lg:col-span-2">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--muted)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por número, cliente, texto, técnico..."
            className="field-input text-sm"
            style={{ paddingLeft: '34px' }}
          />
        </div>

        <select
          value={actTypeFilter}
          onChange={(e) => setActTypeFilter(e.target.value as ActType | '')}
          className="field-input text-sm"
        >
          <option value="">Todos los tipos</option>
          <option value="SERVICIO">Actas de Servicio</option>
          <option value="ENTREGA">Actas de Entrega</option>
        </select>

        {user.role !== 'CLIENTE' ? (
          <select
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            className="field-input text-sm"
          >
            <option value="">Todos los clientes</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="field-input text-sm"
            aria-label="Desde"
          />
        )}

        <div className="flex gap-1.5">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="field-input text-xs flex-1"
            title="Desde"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="field-input text-xs flex-1"
            title="Hasta"
          />
        </div>
      </div>

      {/* Formulario registro / edición */}
      {showForm && canCreate && (
        <form onSubmit={(e) => void handleSubmit(e)} className="panel form-grid">
          <div className="flex items-center justify-between pb-2 border-b border-[var(--line)]">
            <h2 className="text-base font-bold">
              {editingId ? 'Editar acta del repositorio' : 'Registrar acta de app móvil / externa'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="btn-icon"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="field-label">
              <span>Tipo de acta *</span>
              <select
                value={form.actType}
                onChange={(e) => setForm((p) => ({ ...p, actType: e.target.value as ActType }))}
                className="field-input"
              >
                <option value="SERVICIO">Acta de Servicio</option>
                <option value="ENTREGA">Acta de Entrega</option>
              </select>
            </label>
            <label className="field-label">
              <span>Número (opcional, auto)</span>
              <input
                type="text"
                value={form.actNumber}
                onChange={(e) => setForm((p) => ({ ...p, actNumber: e.target.value }))}
                placeholder="Ej: ACT-SRV-002"
                className="field-input"
              />
            </label>
            <label className="field-label">
              <span>Fecha de realización *</span>
              <input
                type="date"
                required
                value={form.performedAt}
                onChange={(e) => setForm((p) => ({ ...p, performedAt: e.target.value }))}
                className="field-input"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="field-label">
              <span>Cliente registrado (opcional)</span>
              <select
                value={form.clientId}
                onChange={(e) => {
                  const id = e.target.value;
                  const found = clients.find((c) => c.id === id);
                  setForm((p) => ({
                    ...p,
                    clientId: id,
                    clientName: found ? found.name : p.clientName,
                  }));
                }}
                className="field-input"
              >
                <option value="">Otro / externo</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field-label">
              <span>Nombre del cliente *</span>
              <input
                type="text"
                required
                value={form.clientName}
                onChange={(e) => setForm((p) => ({ ...p, clientName: e.target.value }))}
                placeholder="Nombre empresa / cliente"
                className="field-input"
              />
            </label>
            <label className="field-label">
              <span>Empresa representada</span>
              <input
                type="text"
                value={form.representedCompany}
                onChange={(e) => setForm((p) => ({ ...p, representedCompany: e.target.value }))}
                placeholder="SERTIC"
                className="field-input"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="field-label">
              <span>Técnico que ejecutó *</span>
              <input
                type="text"
                required
                value={form.technicianName}
                onChange={(e) => setForm((p) => ({ ...p, technicianName: e.target.value }))}
                className="field-input"
              />
            </label>
            <label className="field-label">
              <span>Quien recibe (nombre)</span>
              <input
                type="text"
                value={form.clientSignerName}
                onChange={(e) => setForm((p) => ({ ...p, clientSignerName: e.target.value }))}
                className="field-input"
              />
            </label>
            <label className="field-label">
              <span>Documento de quien recibe</span>
              <input
                type="text"
                value={form.clientSignerDoc}
                onChange={(e) => setForm((p) => ({ ...p, clientSignerDoc: e.target.value }))}
                className="field-input"
              />
            </label>
          </div>

          <label className="field-label">
            <span>Ubicación / Sede</span>
            <input
              type="text"
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
              placeholder="Dirección o sede donde se realizó"
              className="field-input"
            />
          </label>

          <label className="field-label">
            <span>Resumen corto *</span>
            <input
              type="text"
              required
              minLength={3}
              value={form.summary}
              onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
              placeholder="Ej: Entrega de 2 switches Cisco y verificación de enlaces"
              className="field-input"
            />
          </label>

          <label className="field-label">
            <span>Contenido en texto plano (listo para imprimir como acta) *</span>
            <textarea
              required
              minLength={5}
              value={form.plainTextContent}
              onChange={(e) => setForm((p) => ({ ...p, plainTextContent: e.target.value }))}
              placeholder="Pega o escribe el detalle completo del acta para búsqueda e impresión formal..."
              className="field-input"
              style={{ minHeight: '120px' }}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="field-label">
              <span>Enlace archivo en Google Drive (PDF/Acta original)</span>
              <input
                type="url"
                value={form.driveFileUrl}
                onChange={(e) => setForm((p) => ({ ...p, driveFileUrl: e.target.value }))}
                placeholder="https://drive.google.com/file/d/..."
                className="field-input"
              />
            </label>
            <label className="field-label">
              <span>Enlace carpeta en Google Drive (fotos/anexos)</span>
              <input
                type="url"
                value={form.driveFolderUrl}
                onChange={(e) => setForm((p) => ({ ...p, driveFolderUrl: e.target.value }))}
                placeholder="https://drive.google.com/drive/folders/..."
                className="field-input"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="btn ghost sm"
            >
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="btn sm">
              {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Guardar acta'}
            </button>
          </div>
        </form>
      )}

      {/* Lista de actas */}
      {loading ? (
        <div className="panel text-sm" style={{ color: 'var(--muted)' }}>
          Cargando repositorio de actas...
        </div>
      ) : acts.length === 0 ? (
        <div className="panel">
          <p className="empty-msg">
            No se encontraron actas externas con los filtros actuales.
          </p>
        </div>
      ) : (
        <div className="card-list">
          {acts.map((act) => (
            <article key={act.id} className="svc-card">
              <div className="svc-top">
                <span className="svc-time">{act.actNumber}</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`tag ${act.actType === 'ENTREGA' ? 'blue' : 'hecho'}`}>
                    {ACT_TYPE_LABELS[act.actType]}
                  </span>
                  {act.source === 'MOBILE_APP' && (
                    <span className="tag" style={{ fontSize: '11px' }}>
                      <Smartphone className="w-3 h-3" /> App móvil
                    </span>
                  )}
                </div>
              </div>

              <h3>{act.clientName}</h3>
              <p className="svc-meta">{act.summary}</p>
              <p className="svc-meta" style={{ marginTop: '4px' }}>
                {formatDate(act.performedAt)} · Téc: {act.technicianName}
                {act.representedCompany && act.representedCompany !== 'SERTIC'
                  ? ` · En nombre de: ${act.representedCompany}`
                  : ''}
              </p>

              <div className="svc-act">
                <button
                  type="button"
                  onClick={() => setSelectedAct(act)}
                  className="btn ghost sm"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Ver / Imprimir acta
                </button>

                {act.driveFileUrl && (
                  <a
                    href={act.driveFileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn ghost sm"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    PDF Drive
                  </a>
                )}

                {act.driveFolderUrl && (
                  <a
                    href={act.driveFolderUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn ghost sm"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Carpeta Drive
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal imprimible */}
      {selectedAct && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`Acta ${selectedAct.actNumber}`}
        >
          <div className="modal-box" style={{ maxWidth: '720px' }}>
            <div className="modal-head">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="svc-time text-base">{selectedAct.actNumber}</span>
                  <span className={`tag ${selectedAct.actType === 'ENTREGA' ? 'blue' : 'hecho'}`}>
                    {ACT_TYPE_LABELS[selectedAct.actType]}
                  </span>
                </div>
                <h2 className="text-base font-bold">{selectedAct.clientName}</h2>
              </div>

              <div className="flex items-center gap-1.5 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn sm"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir / PDF
                </button>
                {isOpsLeader && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEditForm(selectedAct)}
                      className="btn ghost sm"
                      title="Editar"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(selectedAct)}
                      className="btn ghost sm"
                      title="Eliminar"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedAct(null)}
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
                  <strong>Empresa emisora:</strong> {selectedAct.representedCompany || 'SERTIC'}
                </div>
                <div>
                  <strong>Fecha:</strong> {formatDate(selectedAct.performedAt)}
                </div>
                <div>
                  <strong>Cliente:</strong> {selectedAct.clientName}
                </div>
                <div>
                  <strong>Ubicación:</strong> {selectedAct.location || 'No especificada'}
                </div>
                <div>
                  <strong>Técnico:</strong> {selectedAct.technicianName}
                </div>
                <div>
                  <strong>Recibe:</strong>{' '}
                  {selectedAct.clientSignerName || 'Sin especificar'}
                  {selectedAct.clientSignerDoc ? ` (${selectedAct.clientSignerDoc})` : ''}
                </div>
              </div>

              <div>
                <p
                  className="font-semibold text-xs uppercase tracking-wide mb-1"
                  style={{ color: 'var(--muted)' }}
                >
                  Resumen
                </p>
                <p className="font-medium">{selectedAct.summary}</p>
              </div>

              <div>
                <p
                  className="font-semibold text-xs uppercase tracking-wide mb-1"
                  style={{ color: 'var(--muted)' }}
                >
                  Contenido del acta
                </p>
                <div
                  className="rounded-lg border border-[var(--line)] p-3 whitespace-pre-line leading-relaxed"
                  style={{ background: 'var(--bg)' }}
                >
                  {selectedAct.plainTextContent}
                </div>
              </div>

              {(selectedAct.driveFileUrl || selectedAct.driveFolderUrl) && (
                <div className="flex flex-wrap gap-2 no-print pt-2 border-t border-[var(--line)]">
                  {selectedAct.driveFileUrl && (
                    <a
                      href={selectedAct.driveFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn ghost sm"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Abrir archivo original en Google Drive
                    </a>
                  )}
                  {selectedAct.driveFolderUrl && (
                    <a
                      href={selectedAct.driveFolderUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn ghost sm"
                    >
                      <FolderOpen className="w-4 h-4" />
                      Abrir carpeta de anexos en Drive
                    </a>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-8 pt-10 text-xs">
                <div className="border-t border-[var(--line)] pt-2">
                  <p className="font-semibold">{selectedAct.technicianName}</p>
                  <p style={{ color: 'var(--muted)' }}>
                    Técnico / {selectedAct.representedCompany || 'SERTIC'}
                  </p>
                </div>
                <div className="border-t border-[var(--line)] pt-2">
                  <p className="font-semibold">{selectedAct.clientSignerName || 'Firma cliente'}</p>
                  <p style={{ color: 'var(--muted)' }}>
                    {selectedAct.clientSignerDoc
                      ? `Doc: ${selectedAct.clientSignerDoc}`
                      : 'Recibió a conformidad'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
