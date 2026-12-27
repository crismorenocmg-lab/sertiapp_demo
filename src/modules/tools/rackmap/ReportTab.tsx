import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, FileJson, Link2, Printer, X } from 'lucide-react';
import type { SessionUser } from '../../../core/storage/offline-session';
import { useToast } from '../../../core/ui/toast.context';
import { RackSelectorStrip } from './RackSelectorStrip';
import { UnifiedRackCabinetSvg } from './UnifiedRackCabinetSvg';
import { rackmapApi, type SertiAppActivityOption } from './rackmap.api';
import { CABLE_COLORS } from './rackmap.constants';
import type { RackDetailItem, RackSummaryItem } from './rackmap.types';

interface ReportTabProps {
  user: SessionUser;
  rack: RackDetailItem | null;
  visibleRacks: RackSummaryItem[];
  selectedRackId: string;
  onSelectRack: (id: string) => void;
  activities: SertiAppActivityOption[];
  onReloadRack: () => Promise<void>;
  onRefreshHierarchy: () => Promise<void>;
}

export function ReportTab({
  user,
  rack,
  visibleRacks,
  selectedRackId,
  onSelectRack,
  activities,
  onReloadRack,
  onRefreshHierarchy,
}: ReportTabProps) {
  const { showToast } = useToast();
  const [selectedActivityId, setSelectedActivityId] = useState<string>('');
  const [savingActivity, setSavingActivity] = useState(false);
  const [showJsonModal, setShowJsonModal] = useState(false);
  const [includeRearSvg, setIncludeRearSvg] = useState(true);
  const [includeFrontSvg, setIncludeFrontSvg] = useState(false);

  useEffect(() => {
    setSelectedActivityId(rack?.activityId ?? '');
  }, [rack?.id, rack?.activityId]);

  const connectionByPortKey = useMemo(() => {
    const map = new Map<string, { label: string; color: string; vlan?: string | null }>();
    if (!rack) return map;
    for (const c of rack.connections) {
      map.set(`${c.srcDeviceId}:${c.srcPortId}`, {
        label: c.dstLabel,
        color: c.patchColor,
        vlan: c.vlan,
      });
      if (c.dstDeviceId && c.dstPortId) {
        map.set(`${c.dstDeviceId}:${c.dstPortId}`, {
          label: `${c.srcDevice?.label ?? ''}:${c.srcPortId}`,
          color: c.patchColor,
          vlan: c.vlan,
        });
      }
    }
    return map;
  }, [rack]);

  if (!rack) {
    return (
      <section className="flex flex-col gap-4">
        <RackSelectorStrip
          racks={visibleRacks}
          selectedRackId={selectedRackId}
          onSelectRack={onSelectRack}
        />
        <div
          className="rounded-lg border p-6 text-center text-sm"
          style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--muted)' }}
        >
          Selecciona un rack arriba para generar su informe técnico.
        </div>
      </section>
    );
  }

  const sortedDevices = [...rack.devices].sort((a, b) => b.uStart - a.uStart);
  const usedU = rack.devices.reduce((acc, d) => acc + d.uHeight, 0);

  const jsonBackupText = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      rack: {
        id: rack.id,
        code: rack.code,
        name: rack.name,
        totalU: rack.totalU,
        status: rack.status,
        company: rack.location?.company?.name ?? null,
        location: rack.location?.name ?? null,
        activityId: rack.activityId,
      },
      devices: rack.devices,
      connections: rack.connections,
      floatingPoints: rack.floatingPoints,
    },
    null,
    2,
  );

  const handleSaveActivityLink = async () => {
    setSavingActivity(true);
    try {
      await rackmapApi.updateRack(rack.id, {
        activityId: selectedActivityId || null,
        version: rack.version,
      });
      showToast(
        selectedActivityId
          ? 'Rack vinculado a la Actividad / Acta de SERTIAPP'
          : 'Vínculo con Actividad removido',
      );
      await Promise.all([onReloadRack(), onRefreshHierarchy()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo vincular la actividad');
    } finally {
      setSavingActivity(false);
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([jsonBackupText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${rack.code}_respaldo.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Respaldo ${rack.code}_respaldo.json descargado`);
  };

  return (
    <section className="flex flex-col gap-4">
      <RackSelectorStrip
        racks={visibleRacks}
        selectedRackId={selectedRackId}
        onSelectRack={onSelectRack}
      />

      {/* Barra de acciones (oculta al imprimir) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Informe Técnico y Respaldo</h1>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            Vista previa siempre en hoja blanca lista para PDF, con diagrama SVG del rack.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowJsonModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold"
            style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
          >
            <FileJson className="w-4 h-4" />
            <span>Respaldar JSON</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir / PDF</span>
          </button>
        </div>
      </div>

      {/* Opciones de SVG + Vinculación Actividad */}
      <div
        className="no-print rounded-lg border p-3.5 flex flex-col gap-3"
        style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
      >
        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
          <span style={{ color: 'var(--muted)' }}>Diagramas SVG en el informe:</span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeRearSvg}
              onChange={(e) => setIncludeRearSvg(e.target.checked)}
            />
            <span>Vista Trasera (Puertos)</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeFrontSvg}
              onChange={(e) => setIncludeFrontSvg(e.target.checked)}
            />
            <span>Vista Frontal (LEDs)</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: 'var(--line)' }}>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Link2 className="w-4 h-4" style={{ color: 'var(--blue)' }} />
            <span>Vincular a Actividad / Acta de SERTIAPP:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 flex-1 justify-end min-w-[240px]">
            <select
              aria-label="Seleccionar actividad de SertiApp"
              value={selectedActivityId}
              onChange={(e) => setSelectedActivityId(e.target.value)}
              className="rounded border px-2.5 py-1.5 text-xs max-w-sm flex-1"
              style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
            >
              <option value="">— Sin actividad vinculada —</option>
              {activities.map((act) => (
                <option key={act.id} value={act.id}>
                  {act.title} ({act.status})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={savingActivity}
              onClick={() => void handleSaveActivityLink()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded text-xs font-semibold disabled:opacity-50"
              style={{ background: 'var(--side-bg)', color: 'var(--side-ink)' }}
            >
              <Check className="w-3.5 h-3.5" />
              <span>{savingActivity ? 'Guardando...' : 'Guardar Vínculo'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Hoja Técnica Imprimible (SIEMPRE BLANCA) */}
      <article
        className="rackmap-print-sheet rounded-xl border p-5 sm:p-6 flex flex-col gap-5 max-w-4xl"
        style={{ background: '#FFFFFF', color: '#10303B', borderColor: '#CBD5E1' }}
      >
        <header
          className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b"
          style={{ borderColor: '#CBD5E1' }}
        >
          <div>
            <div className="font-mono text-xs font-bold uppercase" style={{ color: '#2F6F8F' }}>
              Certificado Técnico SERTIAPP · RackMap
            </div>
            <h2 className="text-xl font-bold mt-1" style={{ color: '#10303B' }}>
              {rack.code} — {rack.name}
            </h2>
            <p className="text-xs mt-1" style={{ color: '#475569' }}>
              Empresa: {rack.location?.company?.name ?? 'N/A'} · Ubicación:{' '}
              {rack.location?.name ?? 'N/A'} · Técnico: {user.fullName} · Fecha:{' '}
              {new Date().toLocaleDateString('es-CO')}
            </p>
            {rack.activity && (
              <p className="text-xs font-semibold mt-1" style={{ color: '#15803D' }}>
                Actividad vinculada: {rack.activity.title} ({rack.activity.status})
              </p>
            )}
          </div>
          <span
            className="font-mono text-xs font-bold px-2.5 py-1 rounded-full"
            style={{ background: '#F1F5F9', color: '#10303B', border: '1px solid #CBD5E1' }}
          >
            {rack.status}
          </span>
        </header>

        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-lg border p-3" style={{ background: '#F8FAFC', borderColor: '#CBD5E1' }}>
            <div className="text-xs" style={{ color: '#475569' }}>
              Unidades U
            </div>
            <div className="font-mono text-lg font-bold" style={{ color: '#10303B' }}>
              {usedU} / {rack.totalU}U
            </div>
          </div>
          <div className="rounded-lg border p-3" style={{ background: '#F8FAFC', borderColor: '#CBD5E1' }}>
            <div className="text-xs" style={{ color: '#475569' }}>
              Equipos
            </div>
            <div className="font-mono text-lg font-bold" style={{ color: '#10303B' }}>
              {rack.devices.length}
            </div>
          </div>
          <div className="rounded-lg border p-3" style={{ background: '#F8FAFC', borderColor: '#CBD5E1' }}>
            <div className="text-xs" style={{ color: '#475569' }}>
              Conexiones
            </div>
            <div className="font-mono text-lg font-bold" style={{ color: '#10303B' }}>
              {rack.connections.length}
            </div>
          </div>
          <div className="rounded-lg border p-3" style={{ background: '#F8FAFC', borderColor: '#CBD5E1' }}>
            <div className="text-xs" style={{ color: '#475569' }}>
              Puntos Flotantes
            </div>
            <div className="font-mono text-lg font-bold" style={{ color: '#10303B' }}>
              {rack.floatingPoints.length}
            </div>
          </div>
        </div>

        {/* SVG del Gabinete dentro del Informe */}
        {includeRearSvg && (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-bold" style={{ color: '#10303B' }}>
              Diagrama del Gabinete — Vista Trasera (Puertos)
            </h3>
            <UnifiedRackCabinetSvg
              rack={rack}
              connectionByPortKey={connectionByPortKey}
              displayMode="svg-rear"
              compactEmpty
              readOnly
            />
          </div>
        )}

        {includeFrontSvg && (
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-bold" style={{ color: '#10303B' }}>
              Diagrama del Gabinete — Vista Frontal (LEDs)
            </h3>
            <UnifiedRackCabinetSvg
              rack={rack}
              connectionByPortKey={connectionByPortKey}
              displayMode="svg-front"
              compactEmpty
              readOnly
            />
          </div>
        )}

        {/* Tabla Equipos */}
        <div>
          <h3 className="text-sm font-bold mb-2" style={{ color: '#10303B' }}>
            Inventario de Equipos
          </h3>
          <div className="overflow-x-auto rounded-lg border" style={{ borderColor: '#CBD5E1' }}>
            <table className="w-full text-left border-collapse text-xs" style={{ color: '#10303B' }}>
              <thead>
                <tr style={{ background: '#F1F5F9', borderBottom: '1px solid #CBD5E1' }}>
                  <th className="p-2">U</th>
                  <th className="p-2">Etiqueta</th>
                  <th className="p-2">Marca / Modelo</th>
                  <th className="p-2">Serial</th>
                  <th className="p-2">IP Gestión</th>
                </tr>
              </thead>
              <tbody>
                {sortedDevices.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-3 text-center" style={{ color: '#64748B' }}>
                      Sin equipos registrados.
                    </td>
                  </tr>
                ) : (
                  sortedDevices.map((d) => (
                    <tr key={d.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                      <td className="p-2 font-mono">U{String(d.uStart).padStart(2, '0')}</td>
                      <td className="p-2 font-mono font-semibold">{d.label}</td>
                      <td className="p-2">
                        {d.brand} {d.model}
                      </td>
                      <td className="p-2 font-mono">{d.serial || '—'}</td>
                      <td className="p-2 font-mono">{d.mgmtIp || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Tabla Conexiones */}
        <div>
          <h3 className="text-sm font-bold mb-2" style={{ color: '#10303B' }}>
            Listado de Conexiones
          </h3>
          <div className="overflow-x-auto rounded-lg border" style={{ borderColor: '#CBD5E1' }}>
            <table className="w-full text-left border-collapse text-xs" style={{ color: '#10303B' }}>
              <thead>
                <tr style={{ background: '#F1F5F9', borderBottom: '1px solid #CBD5E1' }}>
                  <th className="p-2">Origen</th>
                  <th className="p-2">Destino</th>
                  <th className="p-2">Tipo</th>
                  <th className="p-2">Color</th>
                  <th className="p-2">VLAN / Uso</th>
                </tr>
              </thead>
              <tbody>
                {rack.connections.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-3 text-center" style={{ color: '#64748B' }}>
                      Sin conexiones registradas.
                    </td>
                  </tr>
                ) : (
                  rack.connections.map((c) => {
                    const colorMeta = CABLE_COLORS[c.patchColor];
                    return (
                      <tr key={c.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                        <td className="p-2 font-mono">
                          {c.srcDevice?.label ?? ''}:{c.srcPortId}
                        </td>
                        <td className="p-2 font-mono">{c.dstLabel}</td>
                        <td className="p-2">{c.dstExternalCategory || c.dstType}</td>
                        <td className="p-2">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ background: colorMeta?.hex ?? '#2563EB' }}
                            />
                            <span>{colorMeta?.name ?? c.patchColor}</span>
                          </span>
                        </td>
                        <td className="p-2">{c.vlan || '—'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Tabla Puntos Flotantes */}
        {rack.floatingPoints.length > 0 && (
          <div>
            <h3 className="text-sm font-bold mb-2" style={{ color: '#10303B' }}>
              Cables Sueltos / Puntos Flotantes
            </h3>
            <div className="overflow-x-auto rounded-lg border" style={{ borderColor: '#CBD5E1' }}>
              <table className="w-full text-left border-collapse text-xs" style={{ color: '#10303B' }}>
                <thead>
                  <tr style={{ background: '#F1F5F9', borderBottom: '1px solid #CBD5E1' }}>
                    <th className="p-2">Etiqueta</th>
                    <th className="p-2">Categoría</th>
                    <th className="p-2">Ubicación</th>
                    <th className="p-2">Estado</th>
                    <th className="p-2">Notas</th>
                  </tr>
                </thead>
                <tbody>
                  {rack.floatingPoints.map((fp) => (
                    <tr key={fp.id} style={{ borderBottom: '1px solid #E2E8F0' }}>
                      <td className="p-2 font-mono font-semibold">{fp.label}</td>
                      <td className="p-2">{fp.category}</td>
                      <td className="p-2">{fp.physicalLocation || '—'}</td>
                      <td className="p-2 font-semibold">{fp.status}</td>
                      <td className="p-2">{fp.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Evidencia Fotográfica */}
        {(rack.photoBeforeUrl || rack.photoAfterUrl) && (
          <div>
            <h3 className="text-sm font-bold mb-2" style={{ color: '#10303B' }}>
              Evidencia Fotográfica (Antes / Después)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {rack.photoBeforeUrl && (
                <div className="rounded-lg border overflow-hidden" style={{ borderColor: '#CBD5E1' }}>
                  <img
                    src={rack.photoBeforeUrl}
                    alt="Foto antes del peinado"
                    className="w-full h-44 object-cover"
                  />
                  <div className="p-2 text-xs font-semibold" style={{ background: '#F8FAFC', color: '#10303B' }}>
                    Antes — Estado inicial
                  </div>
                </div>
              )}
              {rack.photoAfterUrl && (
                <div className="rounded-lg border overflow-hidden" style={{ borderColor: '#CBD5E1' }}>
                  <img
                    src={rack.photoAfterUrl}
                    alt="Foto después del peinado"
                    className="w-full h-44 object-cover"
                  />
                  <div className="p-2 text-xs font-semibold" style={{ background: '#F8FAFC', color: '#10303B' }}>
                    Después — Peinado completado
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </article>

      {/* Modal JSON Backup */}
      {showJsonModal && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(10, 20, 26, 0.75)' }}
        >
          <div
            className="w-full max-w-2xl rounded-xl border p-5 flex flex-col gap-3"
            style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--ink)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Respaldo JSON — {rack.code}</h3>
              <button
                type="button"
                onClick={() => setShowJsonModal(false)}
                aria-label="Cerrar"
                className="p-1 rounded hover:opacity-75"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre
              className="rounded-lg border p-3 font-mono text-xs overflow-auto max-h-80"
              style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
            >
              {jsonBackupText}
            </pre>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(jsonBackupText).catch(() => {});
                  showToast('JSON copiado al portapapeles');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold"
                style={{ borderColor: 'var(--line)' }}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Descargar .json</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
