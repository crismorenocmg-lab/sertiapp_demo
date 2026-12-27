import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowUpDown,
  Cable,
  Camera,
  Minimize2,
  Plus,
  RefreshCw,
  Trash2,
  Zap,
} from 'lucide-react';
import type { SessionUser } from '../../../core/storage/offline-session';
import { useToast } from '../../../core/ui/toast.context';
import { DeviceCatalogModal } from './DeviceCatalogModal';
import { type DeviceSvgView } from './DeviceSvgRenderer';
import { DoubleConfirmDeleteModal } from './DoubleConfirmDeleteModal';
import { TrashRecoveryModal } from './TrashRecoveryModal';
import {
  UnifiedRackCabinetSvg,
  type CabinetDisplayMode,
} from './UnifiedRackCabinetSvg';
import { resolveDeviceSpec } from './netboxCatalog';
import { rackmapApi } from './rackmap.api';
import {
  CABLE_COLOR_LIST,
  CABLE_COLORS,
  EXTERNAL_CATEGORIES,
  compressImageToDataUrl,
} from './rackmap.constants';
import { enqueueOfflineOp } from './rackmap.offline';
import type {
  DeviceTemplateItem,
  RackDetailItem,
  RackDeviceItem,
  RackFloatingPointItem,
  RackStatus,
  RackSummaryItem,
} from './rackmap.types';

interface RackElevationTabProps {
  user: SessionUser;
  visibleRacks: RackSummaryItem[];
  selectedRackId: string;
  selectedLocationId: string;
  rackDetail: RackDetailItem | null;
  templates?: DeviceTemplateItem[];
  loading: boolean;
  onSelectRack: (id: string) => void;
  onRefreshHierarchy: () => Promise<void>;
  onReloadRack: () => Promise<void>;
  onPendingOpsChange?: (count: number) => void;
}

function getStatusBadge(status: RackStatus): { label: string; color: string; bg: string } {
  if (status === 'COMPLETADO') {
    return { label: 'Completado', color: 'var(--green)', bg: 'rgba(46, 158, 107, 0.14)' };
  }
  if (status === 'EN_PROCESO') {
    return { label: 'En Proceso', color: 'var(--blue)', bg: 'rgba(47, 111, 143, 0.16)' };
  }
  return { label: 'Pendiente', color: 'var(--red)', bg: 'rgba(214, 69, 69, 0.14)' };
}

function isNetworkFailure(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  return err instanceof TypeError;
}

export function RackElevationTab({
  user,
  visibleRacks,
  selectedRackId,
  selectedLocationId,
  rackDetail,
  templates = [],
  loading,
  onSelectRack,
  onRefreshHierarchy,
  onReloadRack,
  onPendingOpsChange,
}: RackElevationTabProps) {
  const { showToast } = useToast();

  // Controles de elevación
  const [uOrder, setUOrder] = useState<'top-down' | 'bottom-up'>('top-down');
  const [compactEmpty, setCompactEmpty] = useState(true);
  const [displayMode, setDisplayMode] = useState<CabinetDisplayMode>('svg-rear');
  const [deviceViewOverride, setDeviceViewOverride] = useState<Record<string, DeviceSvgView>>({});

  // Modo Conectar Rápido (persistente hasta desactivar manualmente o cambiar de módulo)
  const [quickConnect, setQuickConnect] = useState(false);
  const [qcColor, setQcColor] = useState('cable-blue');
  const [qcFirstPort, setQcFirstPort] = useState<{
    deviceId: string;
    deviceLabel: string;
    portId: string;
  } | null>(null);

  useEffect(() => {
    return () => {
      setQuickConnect(false);
      setQcFirstPort(null);
    };
  }, []);

  // Confirmación doble y Papelera 24h
  const [rackToDelete, setRackToDelete] = useState<RackSummaryItem | null>(null);
  const [showTrashModal, setShowTrashModal] = useState(false);
  const [showCatalogModal, setShowCatalogModal] = useState(false);

  // Comparador Antes / Después
  const [comparePct, setComparePct] = useState(50);
  const [uploadingPhoto, setUploadingPhoto] = useState<'before' | 'after' | null>(null);

  // Cables Sueltos / Puntos Flotantes
  const [showFloatingForm, setShowFloatingForm] = useState(false);
  const [fpLabel, setFpLabel] = useState('');
  const [fpCategory, setFpCategory] = useState('Punto Flotante');
  const [fpLocation, setFpLocation] = useState('');
  const [fpColor, setFpColor] = useState('cable-blue');
  const [fpNotes, setFpNotes] = useState('');
  const [patchingFp, setPatchingFp] = useState<RackFloatingPointItem | null>(null);
  const [patchDeviceId, setPatchDeviceId] = useState('');
  const [patchPortId, setPatchPortId] = useState('');

  // Mapa rápido de conexiones por puerto `${deviceId}:${portId}`
  const connectionByPortKey = useMemo(() => {
    const map = new Map<string, { label: string; color: string; vlan?: string | null }>();
    if (!rackDetail) return map;
    for (const c of rackDetail.connections) {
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
  }, [rackDetail]);

  const handleConfirmDeleteRack = async () => {
    if (!rackToDelete) return;
    try {
      await rackmapApi.deleteRack(rackToDelete.id);
      showToast(`Rack ${rackToDelete.code} enviado a la Papelera (recuperable 24h)`);
      setRackToDelete(null);
      await onRefreshHierarchy();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar el rack');
    }
  };

  const handleStatusChange = async (status: RackStatus) => {
    if (!rackDetail) return;
    try {
      await rackmapApi.updateRack(rackDetail.id, { status, version: rackDetail.version });
      showToast(`Estado actualizado a ${status}`);
      await Promise.all([onReloadRack(), onRefreshHierarchy()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al cambiar el estado');
    }
  };

  const handlePhotoUpload = async (side: 'before' | 'after', e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !rackDetail) return;
    setUploadingPhoto(side);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      await rackmapApi.updateRackPhotos(
        rackDetail.id,
        side === 'before' ? { photoBeforeUrl: dataUrl } : { photoAfterUrl: dataUrl },
      );
      showToast(`Foto ${side === 'before' ? 'Antes' : 'Después'} guardada`);
      await onReloadRack();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo subir la foto');
    } finally {
      setUploadingPhoto(null);
    }
  };

  const handleMoveDeviceU = async (device: RackDeviceItem, delta: number) => {
    if (!rackDetail) return;
    const nextU = device.uStart + delta;
    if (nextU < 1 || nextU + device.uHeight - 1 > rackDetail.totalU) {
      showToast(`Límite de unidades U alcanzado (${rackDetail.totalU}U)`);
      return;
    }
    try {
      await rackmapApi.updateDevice(device.id, { uStart: nextU });
      showToast(`${device.label} movido a U${String(nextU).padStart(2, '0')}`);
      await onReloadRack();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo mover el equipo');
    }
  };

  const handleElevationPortClick = async (device: RackDeviceItem, portId: string) => {
    const key = `${device.id}:${portId}`;
    const existing = connectionByPortKey.get(key);

    if (!quickConnect) {
      if (existing) {
        const colName = CABLE_COLORS[existing.color]?.name ?? existing.color;
        showToast(`${device.label}:${portId} ↔ ${existing.label} (${colName})`);
      } else {
        const st = device.portStatesJson?.[portId]?.status ?? 'libre';
        showToast(`${device.label}:${portId} (${st}) — Activa "Conectar Rápido" para enlazar.`);
      }
      return;
    }

    if (!qcFirstPort) {
      if (existing) {
        showToast(`El puerto ${device.label}:${portId} ya está conectado.`);
        return;
      }
      setQcFirstPort({ deviceId: device.id, deviceLabel: device.label, portId });
      return;
    }

    if (qcFirstPort.deviceId === device.id && qcFirstPort.portId === portId) {
      setQcFirstPort(null);
      return;
    }

    const connPayload = {
      srcDeviceId: qcFirstPort.deviceId,
      srcPortId: qcFirstPort.portId,
      dstType: 'INTRA_RACK' as const,
      dstDeviceId: device.id,
      dstPortId: portId,
      dstLabel: `${device.label}:${portId}`,
      patchColor: qcColor,
      cableType: qcColor === 'cable-aqua' ? 'Fibra OM4 LC-LC' : 'Cat6A UTP',
      vlan: 'VLAN 10 · Datos',
    };

    try {
      await rackmapApi.createConnection(connPayload);
      showToast(
        `Conectado ${qcFirstPort.deviceLabel}:${qcFirstPort.portId} → ${device.label}:${portId} (Conectar Rápido sigue activo)`,
      );
      setQcFirstPort(null);
      await onReloadRack();
    } catch (err) {
      if (isNetworkFailure(err)) {
        const count = await enqueueOfflineOp({
          kind: 'CREATE_CONNECTION',
          payload: connPayload,
        });
        onPendingOpsChange?.(count);
        setQcFirstPort(null);
        showToast('Sin internet: conexión guardada en cola offline local');
      } else {
        showToast(err instanceof Error ? err.message : 'No se pudo crear la conexión');
      }
    }
  };

  const handleQuickPatchFloating = async (fp: RackFloatingPointItem) => {
    if (!qcFirstPort) return;
    const payload = {
      srcDeviceId: qcFirstPort.deviceId,
      srcPortId: qcFirstPort.portId,
      dstType: (fp.category === 'Punto Flotante' ? 'FLOATING_POINT' : 'EXTERNAL_DEVICE') as
        | 'FLOATING_POINT'
        | 'EXTERNAL_DEVICE',
      patchColor: qcColor || fp.cableColor || 'cable-blue',
    };

    try {
      await rackmapApi.patchFloatingPoint(fp.id, payload);
      showToast(
        `Parcheado ${qcFirstPort.deviceLabel}:${qcFirstPort.portId} → ${fp.label} (Conectar Rápido sigue activo)`,
      );
      setQcFirstPort(null);
      await Promise.all([onReloadRack(), onRefreshHierarchy()]);
    } catch (err) {
      if (isNetworkFailure(err)) {
        const count = await enqueueOfflineOp({
          kind: 'PATCH_FLOATING',
          floatingPointId: fp.id,
          payload,
        });
        onPendingOpsChange?.(count);
        setQcFirstPort(null);
        showToast('Sin internet: parcheo guardado en cola offline local');
      } else {
        showToast(err instanceof Error ? err.message : 'No se pudo parchear el cable');
      }
    }
  };

  const handleCreateFloatingPoint = async (e: FormEvent) => {
    e.preventDefault();
    if (!rackDetail || !fpLabel.trim()) return;
    const payload = {
      label: fpLabel.trim(),
      category: fpCategory,
      physicalLocation: fpLocation.trim() || null,
      cableColor: fpColor,
      notes: fpNotes.trim() || null,
    };
    try {
      await rackmapApi.createFloatingPoint(rackDetail.id, {
        ...payload,
        status: 'SIN_CONECTAR',
      });
      showToast(`Cable suelto "${fpLabel.trim()}" registrado`);
      setFpLabel('');
      setFpLocation('');
      setFpNotes('');
      setShowFloatingForm(false);
      await Promise.all([onReloadRack(), onRefreshHierarchy()]);
    } catch (err) {
      if (isNetworkFailure(err)) {
        const count = await enqueueOfflineOp({
          kind: 'CREATE_FLOATING',
          rackId: rackDetail.id,
          payload,
        });
        onPendingOpsChange?.(count);
        setFpLabel('');
        setFpLocation('');
        setFpNotes('');
        setShowFloatingForm(false);
        showToast('Sin internet: punto flotante guardado en cola offline local');
      } else {
        showToast(err instanceof Error ? err.message : 'Error al registrar cable suelto');
      }
    }
  };

  const handleDeleteFloatingPoint = async (fpId: string) => {
    try {
      await rackmapApi.deleteFloatingPoint(fpId);
      showToast('Punto flotante eliminado');
      await Promise.all([onReloadRack(), onRefreshHierarchy()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar');
    }
  };

  const openPatchFloating = (fp: RackFloatingPointItem) => {
    if (!rackDetail || rackDetail.devices.length === 0) {
      showToast('Agrega primero un equipo en la pestaña Equipos para parchear este cable.');
      return;
    }
    const firstDev = rackDetail.devices[0];
    const spec = resolveDeviceSpec(firstDev);
    const firstPort = spec.portGroups.flatMap((g) => g.ports)[0]?.id ?? 'P01';
    setPatchingFp(fp);
    setPatchDeviceId(firstDev.id);
    setPatchPortId(firstPort);
  };

  const handleConfirmPatchFloating = async (e: FormEvent) => {
    e.preventDefault();
    if (!patchingFp || !patchDeviceId || !patchPortId) return;
    try {
      await rackmapApi.patchFloatingPoint(patchingFp.id, {
        srcDeviceId: patchDeviceId,
        srcPortId: patchPortId,
        dstType: patchingFp.category === 'Punto Flotante' ? 'FLOATING_POINT' : 'EXTERNAL_DEVICE',
        patchColor: patchingFp.cableColor ?? 'cable-blue',
      });
      showToast(`Parcheado "${patchingFp.label}" al puerto ${patchPortId}`);
      setPatchingFp(null);
      await Promise.all([onReloadRack(), onRefreshHierarchy()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo parchear el cable');
    }
  };

  const patchDevicePorts = useMemo(() => {
    if (!rackDetail || !patchDeviceId) return [];
    const dev = rackDetail.devices.find((d) => d.id === patchDeviceId);
    if (!dev) return [];
    return resolveDeviceSpec(dev).portGroups.flatMap((g) => g.ports);
  }, [rackDetail, patchDeviceId]);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Racks y Elevación Física</h1>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            Gabinete SVG unificado sin scroll lateral, Conectar Rápido continuo y puntos flotantes
            al pie del rack.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {rackDetail && (
            <button
              type="button"
              onClick={() => {
                setQuickConnect((q) => !q);
                setQcFirstPort(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
              style={
                quickConnect
                  ? { background: 'var(--blue)', color: '#FFFFFF' }
                  : { background: 'var(--accent)', color: 'var(--accent-ink)' }
              }
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{quickConnect ? 'Desactivar Conectar Rápido' : 'Conectar Rápido'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowTrashModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold"
            style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
          >
            <Trash2 className="w-3.5 h-3.5" style={{ color: 'var(--muted)' }} />
            <span>Papelera (24h)</span>
          </button>
          <button
            type="button"
            onClick={() => void onRefreshHierarchy()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold"
            style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {/* Banner Conectar Rápido */}
      {quickConnect && (
        <div
          className="rounded-lg border p-3 flex flex-wrap items-center justify-between gap-3"
          style={{
            background: 'rgba(255, 201, 60, 0.16)',
            borderColor: 'var(--accent)',
          }}
        >
          <div className="flex items-center gap-2 text-sm">
            <Cable className="w-4 h-4 shrink-0" />
            <span>
              {qcFirstPort ? (
                <>
                  Origen (A):{' '}
                  <strong className="font-mono">
                    {qcFirstPort.deviceLabel}:{qcFirstPort.portId}
                  </strong>{' '}
                  — Toca otro puerto del rack o un <strong>Cable Suelto</strong> al pie del
                  gabinete.
                </>
              ) : (
                'Modo continuo activo: toca el puerto origen (A) y luego el destino (B). Seguirá activo hasta que lo desactives.'
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span>Color:</span>
            <select
              value={qcColor}
              onChange={(e) => setQcColor(e.target.value)}
              className="rounded border px-2 py-1"
              style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--ink)' }}
            >
              {CABLE_COLOR_LIST.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 min-[900px]:grid-cols-12 gap-4 items-start">
        {/* MASTER (Columna Izquierda): Lista de Racks + Comparador Fotos */}
        <div className="min-[900px]:col-span-4 flex flex-col gap-3">
          {visibleRacks.length === 0 ? (
            <div
              className="rounded-lg border border-dashed p-6 text-center text-sm"
              style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--muted)' }}
            >
              {selectedLocationId
                ? 'Esta ubicación aún no tiene racks. Usa el botón "Nuevo Rack" arriba.'
                : 'Selecciona una ubicación para ver sus racks.'}
            </div>
          ) : (
            visibleRacks.map((rack) => {
              const badge = getStatusBadge(rack.status);
              const isSelected = rack.id === selectedRackId;
              const canDelete = user.role === 'ADMIN' || rack.createdById === user.id;
              return (
                <div
                  key={rack.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectRack(rack.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onSelectRack(rack.id);
                  }}
                  className="rounded-lg border p-3.5 flex flex-col gap-2 cursor-pointer transition-all"
                  style={{
                    background: 'var(--surface)',
                    borderColor: isSelected ? 'var(--accent)' : 'var(--line)',
                    boxShadow: isSelected ? '0 0 0 2px rgba(255, 201, 60, 0.35)' : undefined,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="font-mono text-xs font-semibold px-2 py-0.5 rounded"
                        style={{ background: 'var(--side-bg)', color: 'var(--side-ink)' }}
                      >
                        {rack.code}
                      </span>
                      <span className="font-bold text-sm truncate">{rack.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: badge.bg, color: badge.color }}
                      >
                        {badge.label}
                      </span>
                      {canDelete && (
                        <button
                          type="button"
                          aria-label={`Eliminar rack ${rack.code}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setRackToDelete(rack);
                          }}
                          className="p-1 rounded hover:opacity-75"
                          style={{ color: 'var(--red)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div
                    className="flex items-center justify-between text-xs font-mono"
                    style={{ color: 'var(--muted)' }}
                  >
                    <span>{rack.totalU}U totales</span>
                    <span>
                      {rack._count?.devices ?? 0} equipos · {rack._count?.floatingPoints ?? 0} flotantes
                    </span>
                  </div>
                </div>
              );
            })
          )}

          {/* Comparador Antes / Después */}
          {rackDetail && (
            <div
              className="rounded-lg border p-3.5 flex flex-col gap-3"
              style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold flex items-center gap-1.5">
                  <Camera className="w-4 h-4" style={{ color: 'var(--blue)' }} />
                  <span>Comparador Antes / Después</span>
                </h2>
                <div className="flex items-center gap-1.5">
                  <label
                    className="px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer"
                    style={{ borderColor: 'var(--line)', background: 'var(--bg)' }}
                  >
                    {uploadingPhoto === 'before' ? 'Subiendo...' : 'Subir Antes'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handlePhotoUpload('before', e)}
                    />
                  </label>
                  <label
                    className="px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer"
                    style={{ borderColor: 'var(--line)', background: 'var(--bg)' }}
                  >
                    {uploadingPhoto === 'after' ? 'Subiendo...' : 'Subir Después'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => void handlePhotoUpload('after', e)}
                    />
                  </label>
                </div>
              </div>

              {rackDetail.photoBeforeUrl || rackDetail.photoAfterUrl ? (
                <>
                  <div
                    className="relative w-full h-44 rounded overflow-hidden border select-none"
                    style={{ borderColor: 'var(--line)', background: 'var(--bg)' }}
                  >
                    {rackDetail.photoAfterUrl ? (
                      <img
                        src={rackDetail.photoAfterUrl}
                        alt="Rack después"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center text-xs"
                        style={{ color: 'var(--muted)' }}
                      >
                        Sin foto Después
                      </div>
                    )}
                    {rackDetail.photoBeforeUrl && (
                      <div
                        className="absolute inset-y-0 left-0 overflow-hidden border-r-2"
                        style={{ width: `${comparePct}%`, borderColor: 'var(--accent)' }}
                      >
                        <img
                          src={rackDetail.photoBeforeUrl}
                          alt="Rack antes"
                          className="h-full object-cover max-w-none"
                          style={{ width: '420px' }}
                        />
                      </div>
                    )}
                    <span
                      className="absolute top-2 left-2 px-1.5 py-0.5 rounded text-[10px] font-semibold"
                      style={{ background: 'var(--side-bg)', color: 'var(--side-ink)' }}
                    >
                      Antes
                    </span>
                    <span
                      className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[10px] font-semibold"
                      style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                    >
                      Después
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={comparePct}
                    onChange={(e) => setComparePct(Number(e.target.value))}
                    aria-label="Deslizador comparador antes y después"
                    className="w-full"
                  />
                </>
              ) : (
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  Sube fotos del gabinete antes y después del peinado para documentar la entrega.
                </p>
              )}
            </div>
          )}
        </div>

        {/* DETAIL (Columna Derecha): Gabinete SVG Unificado + Zona de Puntos Flotantes al pie */}
        <div className="min-[900px]:col-span-8 flex flex-col gap-4">
          <div
            className="rounded-lg border p-4 flex flex-col gap-3"
            style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
          >
            {rackDetail ? (
              <>
                <div
                  className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold">
                        {rackDetail.code} · {rackDetail.name}
                      </h2>
                      <span
                        className="font-mono text-xs px-2 py-0.5 rounded"
                        style={{ background: 'var(--bg)' }}
                      >
                        {rackDetail.totalU}U
                      </span>
                    </div>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                      {rackDetail.location?.company?.name} › {rackDetail.location?.name}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <div
                      className="inline-flex rounded-md border p-0.5 gap-0.5"
                      style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                    >
                      {(
                        [
                          ['svg-rear', 'SVG Trasera'],
                          ['svg-front', 'SVG Frontal'],
                          ['compact', 'Compacta'],
                        ] as const
                      ).map(([mode, lbl]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => {
                            setDisplayMode(mode);
                            setDeviceViewOverride({});
                          }}
                          className="px-2 py-1 rounded text-[11px] font-semibold"
                          style={
                            displayMode === mode
                              ? { background: 'var(--side-bg)', color: 'var(--side-ink)' }
                              : { color: 'var(--muted)' }
                          }
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>

                    <select
                      aria-label="Estado del rack"
                      value={rackDetail.status}
                      onChange={(e) => void handleStatusChange(e.target.value as RackStatus)}
                      className="rounded border px-2 py-1 text-xs font-semibold"
                      style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
                    >
                      <option value="PENDIENTE">Pendiente</option>
                      <option value="EN_PROCESO">En Proceso</option>
                      <option value="COMPLETADO">Completado</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => setCompactEmpty((c) => !c)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border text-xs font-semibold"
                      style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                    >
                      <Minimize2 className="w-3.5 h-3.5" />
                      <span>{compactEmpty ? 'Todas U' : 'Compactar'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setUOrder((o) => (o === 'top-down' ? 'bottom-up' : 'top-down'))}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border text-xs font-semibold"
                      style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                    >
                      <ArrowUpDown className="w-3.5 h-3.5" />
                      <span>{uOrder === 'top-down' ? 'Top-Down' : 'Bottom-Up'}</span>
                    </button>
                  </div>
                </div>

                {/* Gabinete SVG Unificado sin scroll horizontal */}
                <UnifiedRackCabinetSvg
                  rack={rackDetail}
                  connectionByPortKey={connectionByPortKey}
                  displayMode={displayMode}
                  uOrder={uOrder}
                  compactEmpty={compactEmpty}
                  quickConnect={quickConnect}
                  qcFirstPort={qcFirstPort}
                  deviceViewOverride={deviceViewOverride}
                  onToggleDeviceView={(devId, nextView) =>
                    setDeviceViewOverride((prev) => ({ ...prev, [devId]: nextView }))
                  }
                  onMoveDeviceU={(dev, delta) => void handleMoveDeviceU(dev, delta)}
                  onPortClick={(dev, portId) => void handleElevationPortClick(dev, portId)}
                  onAddDevice={() => setShowCatalogModal(true)}
                />

                {/* ZONA DE PUNTOS FLOTANTES / CABLES SUELTOS AL PIE DEL GABINETE */}
                <div
                  className="rounded-lg border p-3.5 flex flex-col gap-3 mt-1"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold">
                        Zona de Puntos Flotantes / Cables Sueltos ({rackDetail.floatingPoints.length})
                      </h3>
                      <p className="text-xs" style={{ color: 'var(--muted)' }}>
                        Cables salientes o equipos externos del rack (cámaras, APs, tomas) sin
                        parchear o ya parcheados.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowFloatingForm((v) => !v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-xs font-semibold"
                      style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agregar Punto Flotante</span>
                    </button>
                  </div>

                  {showFloatingForm && (
                    <form
                      onSubmit={(e) => void handleCreateFloatingPoint(e)}
                      className="rounded-md border p-3 flex flex-col gap-2"
                      style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          required
                          value={fpLabel}
                          onChange={(e) => setFpLabel(e.target.value)}
                          placeholder="Etiqueta (ej. CAM-ENTRADA, AP-PISO2)"
                          className="rounded border px-2.5 py-1.5 text-xs"
                          style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                        />
                        <select
                          value={fpCategory}
                          onChange={(e) => setFpCategory(e.target.value)}
                          className="rounded border px-2.5 py-1.5 text-xs"
                          style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                        >
                          {EXTERNAL_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          value={fpLocation}
                          onChange={(e) => setFpLocation(e.target.value)}
                          placeholder="Ubicación física (ej. Pasillo Norte)"
                          className="rounded border px-2.5 py-1.5 text-xs"
                          style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                        />
                        <select
                          value={fpColor}
                          onChange={(e) => setFpColor(e.target.value)}
                          className="rounded border px-2.5 py-1.5 text-xs"
                          style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                        >
                          {CABLE_COLOR_LIST.map((c) => (
                            <option key={c.key} value={c.key}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <input
                        value={fpNotes}
                        onChange={(e) => setFpNotes(e.target.value)}
                        placeholder="Notas técnicas..."
                        className="rounded border px-2.5 py-1.5 text-xs"
                        style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowFloatingForm(false)}
                          className="px-3 py-1 rounded border text-xs"
                          style={{ borderColor: 'var(--line)' }}
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="px-3 py-1 rounded text-xs font-semibold"
                          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                        >
                          Guardar
                        </button>
                      </div>
                    </form>
                  )}

                  {patchingFp && (
                    <form
                      onSubmit={(e) => void handleConfirmPatchFloating(e)}
                      className="rounded-md border p-3 flex flex-col gap-2"
                      style={{ background: 'var(--surface)', borderColor: 'var(--blue)' }}
                    >
                      <div className="text-xs font-bold">
                        Parchear &quot;{patchingFp.label}&quot; a un puerto del rack:
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={patchDeviceId}
                          onChange={(e) => {
                            const devId = e.target.value;
                            setPatchDeviceId(devId);
                            const dev = rackDetail.devices.find((d) => d.id === devId);
                            if (dev) {
                              const firstP =
                                resolveDeviceSpec(dev).portGroups.flatMap((g) => g.ports)[0]?.id ??
                                '';
                              setPatchPortId(firstP);
                            }
                          }}
                          className="rounded border px-2 py-1 text-xs"
                          style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                        >
                          {rackDetail.devices.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.label}
                            </option>
                          ))}
                        </select>
                        <select
                          value={patchPortId}
                          onChange={(e) => setPatchPortId(e.target.value)}
                          className="rounded border px-2 py-1 text-xs font-mono"
                          style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                        >
                          {patchDevicePorts.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.id}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setPatchingFp(null)}
                          className="px-2.5 py-1 rounded border text-xs"
                          style={{ borderColor: 'var(--line)' }}
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="px-3 py-1 rounded text-xs font-semibold"
                          style={{ background: 'var(--green)', color: '#FFFFFF' }}
                        >
                          Confirmar Parcheo
                        </button>
                      </div>
                    </form>
                  )}

                  {rackDetail.floatingPoints.length === 0 ? (
                    <p className="text-xs" style={{ color: 'var(--muted)' }}>
                      Sin cables sueltos o puntos flotantes registrados en este gabinete.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {rackDetail.floatingPoints.map((fp) => {
                        const canQuickPatch =
                          Boolean(quickConnect && qcFirstPort) && fp.status === 'SIN_CONECTAR';
                        return (
                          <div
                            key={fp.id}
                            onClick={() => {
                              if (canQuickPatch) void handleQuickPatchFloating(fp);
                            }}
                            className={`rounded-md border p-2.5 flex items-center justify-between gap-2 text-xs ${
                              canQuickPatch ? 'cursor-pointer' : ''
                            }`}
                            style={{
                              background: 'var(--surface)',
                              borderColor: canQuickPatch ? 'var(--accent)' : 'var(--line)',
                              boxShadow: canQuickPatch
                                ? '0 0 0 2px rgba(255, 201, 60, 0.35)'
                                : undefined,
                            }}
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-bold truncate">{fp.label}</div>
                              <div style={{ color: 'var(--muted)' }}>
                                {fp.category}
                                {fp.physicalLocation ? ` · ${fp.physicalLocation}` : ''} ·{' '}
                                <span
                                  className="font-semibold"
                                  style={{
                                    color:
                                      fp.status === 'PARCHEADO' ? 'var(--green)' : 'var(--ink)',
                                  }}
                                >
                                  {fp.status}
                                </span>
                              </div>
                              {canQuickPatch && (
                                <div
                                  className="text-[11px] font-semibold mt-0.5"
                                  style={{ color: 'var(--blue)' }}
                                >
                                  Clic aquí para parchear con {qcFirstPort?.deviceLabel}:
                                  {qcFirstPort?.portId}
                                </div>
                              )}
                            </div>

                            <div
                              className="flex items-center gap-1 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {fp.status === 'SIN_CONECTAR' && !canQuickPatch && (
                                <button
                                  type="button"
                                  onClick={() => openPatchFloating(fp)}
                                  className="px-2 py-1 rounded text-[11px] font-semibold"
                                  style={{ background: 'var(--blue)', color: '#FFFFFF' }}
                                >
                                  Parchear
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleDeleteFloatingPoint(fp.id)}
                                className="p-1 rounded hover:opacity-75"
                                style={{ color: 'var(--red)' }}
                                aria-label={`Eliminar ${fp.label}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="py-10 text-center text-sm" style={{ color: 'var(--muted)' }}>
                Selecciona un rack para inspeccionar su elevación física.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Confirmación Doble para Eliminar Rack */}
      {rackToDelete && (
        <DoubleConfirmDeleteModal
          entityType="Rack"
          itemName={`${rackToDelete.code} (${rackToDelete.name})`}
          confirmCode={rackToDelete.code}
          impactSummary={`Se ocultarán ${rackToDelete._count?.devices ?? 0} equipos y ${
            rackToDelete._count?.floatingPoints ?? 0
          } puntos flotantes asociados.`}
          onCancel={() => setRackToDelete(null)}
          onConfirm={handleConfirmDeleteRack}
        />
      )}

      {/* Modal Papelera 24h */}
      {showTrashModal && (
        <TrashRecoveryModal
          locationId={selectedLocationId || undefined}
          onClose={() => setShowTrashModal(false)}
          onRestored={async () => {
            await onRefreshHierarchy();
            await onReloadRack();
          }}
        />
      )}

      {/* Modal Catálogo para Agregar Dispositivo */}
      {showCatalogModal && rackDetail && (
        <DeviceCatalogModal
          rack={rackDetail}
          templates={templates}
          onClose={() => setShowCatalogModal(false)}
          onDeviceAdded={async () => {
            await Promise.all([onReloadRack(), onRefreshHierarchy()]);
          }}
        />
      )}
    </section>
  );
}
