import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Download, Image as ImageIcon, Link2, Search, Trash2 } from 'lucide-react';
import { useToast } from '../../../core/ui/toast.context';
import { downloadSvgElement } from './DeviceSvgRenderer';
import { RackSelectorStrip } from './RackSelectorStrip';
import { resolveDeviceSpec } from './netboxCatalog';
import { rackmapApi } from './rackmap.api';
import {
  CABLE_COLORS,
  CABLE_COLOR_LIST,
  CABLE_TYPES,
  EXTERNAL_CATEGORIES,
  downloadSvgAsPng,
} from './rackmap.constants';
import { enqueueOfflineOp } from './rackmap.offline';
import type {
  RackDestinationType,
  RackDetailItem,
  RackDeviceItem,
  RackSummaryItem,
} from './rackmap.types';

interface ConnectionsDiagramTabProps {
  rack: RackDetailItem | null;
  allLocationRacks: RackSummaryItem[];
  selectedRackId: string;
  onSelectRack: (id: string) => void;
  onReloadRack: () => Promise<void>;
  onPendingOpsChange?: (count: number) => void;
}

export function ConnectionsDiagramTab({
  rack,
  allLocationRacks,
  selectedRackId,
  onSelectRack,
  onReloadRack,
  onPendingOpsChange,
}: ConnectionsDiagramTabProps) {
  const { showToast } = useToast();
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [diagramMode, setDiagramMode] = useState<'elevation' | 'topology'>('elevation');
  const [searchQuery, setSearchQuery] = useState('');
  const [saving, setSaving] = useState(false);

  // Form state
  const [srcDeviceId, setSrcDeviceId] = useState('');
  const [srcPortId, setSrcPortId] = useState('');
  const [dstType, setDstType] = useState<RackDestinationType>('INTRA_RACK');
  const [dstRackId, setDstRackId] = useState('');
  const [dstRackDevices, setDstRackDevices] = useState<RackDeviceItem[]>([]);
  const [dstDeviceId, setDstDeviceId] = useState('');
  const [dstPortId, setDstPortId] = useState('');
  const [dstExternalCategory, setDstExternalCategory] = useState('Cámara IP');
  const [dstLabel, setDstLabel] = useState('');
  const [dstPhysicalLocation, setDstPhysicalLocation] = useState('');
  const [patchColor, setPatchColor] = useState('cable-blue');
  const [cableType, setCableType] = useState('Cat6A UTP');
  const [vlan, setVlan] = useState('VLAN 10 · Datos');
  const [poe, setPoe] = useState(false);
  const [notes, setNotes] = useState('');

  // Inicializar dispositivo origen cuando cambia el rack
  useEffect(() => {
    if (!rack || rack.devices.length === 0) {
      setSrcDeviceId('');
      setSrcPortId('');
      setDstDeviceId('');
      setDstPortId('');
      return;
    }
    const first = rack.devices[0];
    setSrcDeviceId(first.id);
    const firstPort = resolveDeviceSpec(first).portGroups.flatMap((g) => g.ports)[0]?.id ?? '';
    setSrcPortId(firstPort);

    const second = rack.devices[1] ?? first;
    setDstDeviceId(second.id);
    const secondPort = resolveDeviceSpec(second).portGroups.flatMap((g) => g.ports)[0]?.id ?? '';
    setDstPortId(secondPort);
  }, [rack]);

  // Cargar equipos de otro rack si dstType === INTER_RACK
  useEffect(() => {
    if (dstType !== 'INTER_RACK') {
      setDstRackDevices([]);
      return;
    }
    const otherRack = allLocationRacks.find((r) => r.id !== rack?.id);
    const targetRackId = dstRackId || otherRack?.id || '';
    if (!targetRackId) return;
    if (!dstRackId) setDstRackId(targetRackId);
    rackmapApi
      .getRackDetail(targetRackId)
      .then((detail) => {
        setDstRackDevices(detail.devices);
        if (detail.devices[0]) {
          setDstDeviceId(detail.devices[0].id);
          const p0 =
            resolveDeviceSpec(detail.devices[0]).portGroups.flatMap((g) => g.ports)[0]?.id ?? '';
          setDstPortId(p0);
        }
      })
      .catch(() => setDstRackDevices([]));
  }, [dstType, dstRackId, allLocationRacks, rack?.id]);

  const srcPorts = useMemo(() => {
    if (!rack || !srcDeviceId) return [];
    const dev = rack.devices.find((d) => d.id === srcDeviceId);
    return dev ? resolveDeviceSpec(dev).portGroups.flatMap((g) => g.ports) : [];
  }, [rack, srcDeviceId]);

  const availableDstDevices = useMemo(() => {
    if (dstType === 'INTER_RACK') return dstRackDevices;
    return rack?.devices ?? [];
  }, [dstType, dstRackDevices, rack?.devices]);

  const dstPorts = useMemo(() => {
    if (!dstDeviceId) return [];
    const dev = availableDstDevices.find((d) => d.id === dstDeviceId);
    return dev ? resolveDeviceSpec(dev).portGroups.flatMap((g) => g.ports) : [];
  }, [availableDstDevices, dstDeviceId]);

  const filteredConnections = useMemo(() => {
    if (!rack) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rack.connections;
    return rack.connections.filter(
      (c) =>
        (c.srcDevice?.label ?? '').toLowerCase().includes(q) ||
        c.srcPortId.toLowerCase().includes(q) ||
        c.dstLabel.toLowerCase().includes(q) ||
        (c.vlan ?? '').toLowerCase().includes(q) ||
        (c.dstExternalCategory ?? '').toLowerCase().includes(q) ||
        (c.notes ?? '').toLowerCase().includes(q),
    );
  }, [rack, searchQuery]);

  if (!rack) {
    return (
      <section className="flex flex-col gap-4">
        <RackSelectorStrip
          racks={allLocationRacks}
          selectedRackId={selectedRackId}
          onSelectRack={onSelectRack}
        />
        <div
          className="rounded-lg border p-6 text-center text-sm"
          style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--muted)' }}
        >
          Selecciona un rack arriba para mapear sus conexiones y ver los diagramas SVG.
        </div>
      </section>
    );
  }

  const handleCreateConnection = async (e: FormEvent) => {
    e.preventDefault();
    if (!srcDeviceId || !srcPortId) {
      showToast('Selecciona un equipo y puerto de origen.');
      return;
    }

    const isDeviceTarget = dstType === 'INTRA_RACK' || dstType === 'INTER_RACK';
    const targetDev = availableDstDevices.find((d) => d.id === dstDeviceId);
    const computedLabel = isDeviceTarget
      ? `${targetDev?.label ?? 'EQUIPO'}:${dstPortId}`
      : dstLabel.trim();

    if (!computedLabel) {
      showToast('Ingresa la etiqueta del destino o equipo externo.');
      return;
    }

    const payload = {
      srcDeviceId,
      srcPortId,
      dstType,
      dstDeviceId: isDeviceTarget ? dstDeviceId : null,
      dstPortId: isDeviceTarget ? dstPortId : null,
      dstExternalCategory: isDeviceTarget ? null : dstExternalCategory,
      dstLabel: computedLabel,
      dstPhysicalLocation: isDeviceTarget ? null : dstPhysicalLocation.trim() || null,
      patchColor,
      cableType,
      vlan: vlan.trim() || null,
      poe,
      notes: notes.trim() || null,
    };

    setSaving(true);
    try {
      await rackmapApi.createConnection(payload);
      showToast(`Enlace guardado (${srcPortId} → ${computedLabel})`);
      setDstLabel('');
      setDstPhysicalLocation('');
      setNotes('');
      await onReloadRack();
    } catch (err) {
      if ((typeof navigator !== 'undefined' && !navigator.onLine) || err instanceof TypeError) {
        const count = await enqueueOfflineOp({ kind: 'CREATE_CONNECTION', payload });
        onPendingOpsChange?.(count);
        setDstLabel('');
        setDstPhysicalLocation('');
        setNotes('');
        showToast('Sin internet: enlace guardado en cola offline local');
      } else {
        showToast(err instanceof Error ? err.message : 'No se pudo crear la conexión');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConnection = async (connId: string) => {
    try {
      await rackmapApi.deleteConnection(connId);
      showToast('Conexión eliminada');
      await onReloadRack();
    } catch (err) {
      if ((typeof navigator !== 'undefined' && !navigator.onLine) || err instanceof TypeError) {
        const count = await enqueueOfflineOp({ kind: 'DELETE_CONNECTION', connectionId: connId });
        onPendingOpsChange?.(count);
        showToast('Sin internet: eliminación encolada offline');
      } else {
        showToast(err instanceof Error ? err.message : 'No se pudo eliminar la conexión');
      }
    }
  };

  // Layout datos para SVG Elevación + Carriles
  const sortedDevs = [...rack.devices].sort((a, b) => b.uStart - a.uStart);
  const devIndexMap = new Map(sortedDevs.map((d, i) => [d.id, i]));
  const elevHeight = Math.max(320, 70 + sortedDevs.length * 68);

  return (
    <section className="flex flex-col gap-4">
      <RackSelectorStrip
        racks={allLocationRacks}
        selectedRackId={selectedRackId}
        onSelectRack={onSelectRack}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Conexiones y Diagrama Vectorial</h1>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            {rack.code} · Mapeo bidireccional intra/inter-rack, puntos flotantes y salidas externas
            (cámaras, APs, ISP).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const ok = downloadSvgElement(svgRef.current, `${rack.code}_${diagramMode}.svg`);
              if (ok) showToast('Diagrama SVG descargado');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold"
            style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar SVG</span>
          </button>
          <button
            type="button"
            onClick={() =>
              void downloadSvgAsPng(svgRef.current, `${rack.code}_${diagramMode}.png`).then(
                (ok) => ok && showToast('Imagen PNG descargada'),
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Exportar PNG</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 min-[900px]:grid-cols-12 gap-4 items-start">
        {/* IZQUIERDA: Formulario + Buscador */}
        <div className="min-[900px]:col-span-5 flex flex-col gap-4">
          <form
            onSubmit={(e) => void handleCreateConnection(e)}
            className="rounded-lg border p-4 flex flex-col gap-3"
            style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
          >
            <h2 className="text-sm font-bold flex items-center gap-1.5">
              <Link2 className="w-4 h-4" style={{ color: 'var(--blue)' }} />
              <span>Registrar Enlace</span>
            </h2>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Equipo Origen</span>
                <select
                  value={srcDeviceId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSrcDeviceId(id);
                    const dev = rack.devices.find((d) => d.id === id);
                    if (dev) {
                      const p0 = resolveDeviceSpec(dev).portGroups.flatMap((g) => g.ports)[0]?.id ?? '';
                      setSrcPortId(p0);
                    }
                  }}
                  className="rounded border px-2 py-1.5 text-xs font-normal"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  {rack.devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Puerto Origen</span>
                <select
                  value={srcPortId}
                  onChange={(e) => setSrcPortId(e.target.value)}
                  className="rounded border px-2 py-1.5 text-xs font-mono font-normal"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  {srcPorts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs font-semibold">
              <span>Tipo de Destino</span>
              <select
                value={dstType}
                onChange={(e) => setDstType(e.target.value as RackDestinationType)}
                className="rounded border px-2 py-1.5 text-xs font-normal"
                style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
              >
                <option value="INTRA_RACK">Puerto Intra-Rack (mismo gabinete)</option>
                <option value="INTER_RACK">Puerto Inter-Rack (otro gabinete)</option>
                <option value="EXTERNAL_DEVICE">Equipo Externo (Cámara, AP, Toma, ISP)</option>
                <option value="FLOATING_POINT">Punto Flotante (cable saliente)</option>
              </select>
            </label>

            {dstType === 'INTER_RACK' && (
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Rack Destino</span>
                <select
                  value={dstRackId}
                  onChange={(e) => setDstRackId(e.target.value)}
                  className="rounded border px-2 py-1.5 text-xs font-normal"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  {allLocationRacks
                    .filter((r) => r.id !== rack.id)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.code} · {r.name}
                      </option>
                    ))}
                </select>
              </label>
            )}

            {dstType === 'INTRA_RACK' || dstType === 'INTER_RACK' ? (
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-xs font-semibold">
                  <span>Equipo Destino</span>
                  <select
                    value={dstDeviceId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setDstDeviceId(id);
                      const dev = availableDstDevices.find((d) => d.id === id);
                      if (dev) {
                        const p0 =
                          resolveDeviceSpec(dev).portGroups.flatMap((g) => g.ports)[0]?.id ?? '';
                        setDstPortId(p0);
                      }
                    }}
                    className="rounded border px-2 py-1.5 text-xs font-normal"
                    style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                  >
                    {availableDstDevices.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs font-semibold">
                  <span>Puerto Destino</span>
                  <select
                    value={dstPortId}
                    onChange={(e) => setDstPortId(e.target.value)}
                    className="rounded border px-2 py-1.5 text-xs font-mono font-normal"
                    style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                  >
                    {dstPorts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.id}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 text-xs font-semibold">
                    <span>Categoría</span>
                    <select
                      value={dstExternalCategory}
                      onChange={(e) => setDstExternalCategory(e.target.value)}
                      className="rounded border px-2 py-1.5 text-xs font-normal"
                      style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                    >
                      {EXTERNAL_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold">
                    <span>Etiqueta Destino *</span>
                    <input
                      required
                      value={dstLabel}
                      onChange={(e) => setDstLabel(e.target.value)}
                      placeholder="CAM-BODEGA-01"
                      className="rounded border px-2 py-1.5 text-xs font-mono font-normal"
                      style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                    />
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={dstPhysicalLocation}
                    onChange={(e) => setDstPhysicalLocation(e.target.value)}
                    placeholder="Ubicación física (ej. Pasillo Norte P2)"
                    className="flex-1 rounded border px-2 py-1.5 text-xs"
                    style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                  />
                  <label className="inline-flex items-center gap-1 text-xs font-semibold">
                    <input type="checkbox" checked={poe} onChange={(e) => setPoe(e.target.checked)} />
                    <span>PoE</span>
                  </label>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Color Patchcord</span>
                <select
                  value={patchColor}
                  onChange={(e) => setPatchColor(e.target.value)}
                  className="rounded border px-2 py-1.5 text-xs font-normal"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  {CABLE_COLOR_LIST.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Tipo de Cable</span>
                <select
                  value={cableType}
                  onChange={(e) => setCableType(e.target.value)}
                  className="rounded border px-2 py-1.5 text-xs font-normal"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  {CABLE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                value={vlan}
                onChange={(e) => setVlan(e.target.value)}
                placeholder="VLAN / Uso"
                className="rounded border px-2 py-1.5 text-xs"
                style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
              />
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Notas técnicas..."
                className="rounded border px-2 py-1.5 text-xs"
                style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
              />
            </div>

            <button
              type="submit"
              disabled={saving || rack.devices.length === 0}
              className="w-full py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              {saving ? 'Guardando...' : 'Guardar Conexión'}
            </button>
          </form>

          {/* Buscador de Enlaces */}
          <div
            className="rounded-lg border p-4 flex flex-col gap-2.5"
            style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Buscador de Enlaces</h2>
              <span className="font-mono text-xs" style={{ color: 'var(--muted)' }}>
                {filteredConnections.length} enlaces
              </span>
            </div>

            <div className="relative">
              <Search
                className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--muted)' }}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por puerto, equipo, VLAN o cámara..."
                className="w-full rounded border pl-8 pr-2.5 py-1.5 text-xs"
                style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
              />
            </div>

            <div className="flex flex-col gap-1.5 max-h-72 overflow-y-auto">
              {filteredConnections.length === 0 ? (
                <p className="text-xs py-4 text-center" style={{ color: 'var(--muted)' }}>
                  No hay enlaces registrados que coincidan.
                </p>
              ) : (
                filteredConnections.map((c) => {
                  const colorHex = CABLE_COLORS[c.patchColor]?.hex ?? '#2563EB';
                  return (
                    <div
                      key={c.id}
                      className="rounded border p-2 flex items-center justify-between gap-2 text-xs"
                      style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ background: colorHex }}
                        />
                        <div className="min-w-0">
                          <div className="font-mono font-semibold truncate">
                            {c.srcDevice?.label ?? ''}:{c.srcPortId} → {c.dstLabel}
                          </div>
                          <div className="truncate" style={{ color: 'var(--muted)' }}>
                            {c.cableType}
                            {c.vlan ? ` · ${c.vlan}` : ''}
                            {c.dstExternalCategory ? ` · ${c.dstExternalCategory}` : ''}
                            {c.poe ? ' · PoE' : ''}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteConnection(c.id)}
                        className="p-1 rounded hover:opacity-75 shrink-0"
                        style={{ color: 'var(--red)' }}
                        aria-label="Eliminar enlace"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* DERECHA: Diagrama Vectorial SVG */}
        <div
          className="min-[900px]:col-span-7 rounded-lg border p-4 flex flex-col gap-3"
          style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex p-1 rounded border gap-1"
              style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
            >
              <button
                type="button"
                onClick={() => setDiagramMode('elevation')}
                className="px-3 py-1 rounded text-xs font-semibold"
                style={
                  diagramMode === 'elevation'
                    ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                    : { color: 'var(--muted)' }
                }
              >
                Elevación + Carriles
              </button>
              <button
                type="button"
                onClick={() => setDiagramMode('topology')}
                className="px-3 py-1 rounded text-xs font-semibold"
                style={
                  diagramMode === 'topology'
                    ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                    : { color: 'var(--muted)' }
                }
              >
                Topología Lógica
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {CABLE_COLOR_LIST.map((c) => (
                <span key={c.key} className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: c.hex }} />
                  <span style={{ color: 'var(--muted)' }}>{c.name}</span>
                </span>
              ))}
            </div>
          </div>

          <div
            className="w-full overflow-x-auto rounded border p-3"
            style={{ background: '#0b1420', borderColor: 'var(--line)' }}
          >
            {diagramMode === 'elevation' ? (
              <svg
                ref={svgRef}
                viewBox={`0 0 640 ${elevHeight}`}
                className="w-full h-auto min-w-[500px]"
              >
                <rect
                  x="96"
                  y="16"
                  width="448"
                  height={elevHeight - 32}
                  rx="8"
                  fill="#10303B"
                  stroke="#2F6F8F"
                  strokeWidth="2"
                />
                <rect x="20" y="16" width="60" height={elevHeight - 32} rx="4" fill="#16303B" stroke="#223F4B" />
                <text x="50" y="34" textAnchor="middle" fill="#94ACB8" fontFamily="IBM Plex Sans" fontSize="9">
                  CARRIL IZQ
                </text>
                <rect x="560" y="16" width="60" height={elevHeight - 32} rx="4" fill="#16303B" stroke="#223F4B" />
                <text x="590" y="34" textAnchor="middle" fill="#94ACB8" fontFamily="IBM Plex Sans" fontSize="9">
                  CARRIL DER
                </text>

                {sortedDevs.map((d, idx) => {
                  const y = 46 + idx * 68;
                  return (
                    <g key={d.id}>
                      <rect
                        x="112"
                        y={y}
                        width="416"
                        height="48"
                        rx="4"
                        fill="#FFFFFF"
                        stroke="#D9E2E6"
                      />
                      <text
                        x="126"
                        y={y + 20}
                        fill="#10303B"
                        fontFamily="IBM Plex Mono"
                        fontSize="11"
                        fontWeight="700"
                      >
                        {`U${String(d.uStart).padStart(2, '0')} · ${d.label}`}
                      </text>
                      <text x="126" y={y + 36} fill="#5B7380" fontFamily="IBM Plex Sans" fontSize="10">
                        {`${d.brand} ${d.model}`}
                      </text>
                    </g>
                  );
                })}

                {rack.connections.slice(0, 14).map((c, idx) => {
                  const hex = CABLE_COLORS[c.patchColor]?.hex ?? '#2563EB';
                  const srcIdx = devIndexMap.get(c.srcDeviceId);
                  if (srcIdx === undefined) return null;
                  const y1 = 70 + srcIdx * 68;
                  const dstIdx = c.dstDeviceId ? devIndexMap.get(c.dstDeviceId) : undefined;
                  const isLeft = idx % 2 === 0;
                  const laneX = isLeft ? 30 + (idx % 6) * 8 : 570 + (idx % 6) * 8;
                  const edgeX = isLeft ? 112 : 528;

                  if (dstIdx !== undefined) {
                    const y2 = 70 + dstIdx * 68;
                    return (
                      <g key={c.id}>
                        <path
                          d={`M ${edgeX} ${y1} L ${laneX} ${y1} L ${laneX} ${y2} L ${edgeX} ${y2}`}
                          fill="none"
                          stroke={hex}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle cx={edgeX} cy={y1} r="3" fill={hex} />
                        <circle cx={edgeX} cy={y2} r="3" fill={hex} />
                      </g>
                    );
                  }

                  // Salida externa / flotante / inter-rack
                  const outX = isLeft ? 22 : 618;
                  return (
                    <g key={c.id}>
                      <line
                        x1={edgeX}
                        y1={y1}
                        x2={outX}
                        y2={y1}
                        stroke={hex}
                        strokeWidth="2.5"
                        strokeDasharray="4 2"
                      />
                      <circle cx={edgeX} cy={y1} r="3" fill={hex} />
                    </g>
                  );
                })}
              </svg>
            ) : (
              <svg ref={svgRef} viewBox="0 0 640 380" className="w-full h-auto min-w-[500px]">
                {(() => {
                  const nodes: Array<{ id: string; label: string; x: number; y: number; fill: string }> =
                    [];
                  sortedDevs.forEach((d, idx) => {
                    const col = idx % 2;
                    const row = Math.floor(idx / 2);
                    nodes.push({
                      id: d.id,
                      label: d.label,
                      x: 150 + col * 320,
                      y: 65 + row * 90,
                      fill: d.category === 'Firewall' ? '#10303B' : '#2F6F8F',
                    });
                  });

                  const extConns = rack.connections.filter(
                    (c) => c.dstType === 'EXTERNAL_DEVICE' || c.dstType === 'FLOATING_POINT' || c.dstType === 'INTER_RACK',
                  );
                  extConns.slice(0, 6).forEach((c, idx) => {
                    nodes.push({
                      id: `ext-${c.id}`,
                      label: c.dstLabel,
                      x: 90 + (idx % 4) * 150,
                      y: 315,
                      fill: c.dstType === 'FLOATING_POINT' ? '#EA580C' : '#2E9E6B',
                    });
                  });

                  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

                  return (
                    <>
                      {rack.connections.map((c) => {
                        const n1 = nodeMap.get(c.srcDeviceId);
                        const n2 = c.dstDeviceId
                          ? nodeMap.get(c.dstDeviceId)
                          : nodeMap.get(`ext-${c.id}`);
                        if (!n1 || !n2) return null;
                        const hex = CABLE_COLORS[c.patchColor]?.hex ?? '#2563EB';
                        return (
                          <line
                            key={c.id}
                            x1={n1.x}
                            y1={n1.y}
                            x2={n2.x}
                            y2={n2.y}
                            stroke={hex}
                            strokeWidth="2.5"
                          />
                        );
                      })}
                      {nodes.map((n) => (
                        <g key={n.id}>
                          <rect
                            x={n.x - 62}
                            y={n.y - 20}
                            width="124"
                            height="40"
                            rx="7"
                            fill={n.fill}
                            stroke="#FFFFFF"
                            strokeWidth="1.5"
                          />
                          <text
                            x={n.x}
                            y={n.y + 4}
                            textAnchor="middle"
                            fill="#FFFFFF"
                            fontFamily="IBM Plex Mono"
                            fontSize="10"
                            fontWeight="600"
                          >
                            {n.label.slice(0, 16)}
                          </text>
                        </g>
                      ))}
                    </>
                  );
                })()}
              </svg>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
