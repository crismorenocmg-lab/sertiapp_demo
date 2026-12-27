import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Download, Plus, Save, Trash2, X } from 'lucide-react';
import { useToast } from '../../../core/ui/toast.context';
import { DeviceCatalogModal } from './DeviceCatalogModal';
import {
  DeviceSvgRenderer,
  PORT_STATUS_TOKENS,
  downloadSvgElement,
  type DeviceSvgView,
  type PortFilterMode,
} from './DeviceSvgRenderer';
import { DoubleConfirmDeleteModal } from './DoubleConfirmDeleteModal';
import { RackSelectorStrip } from './RackSelectorStrip';
import { TrashRecoveryModal } from './TrashRecoveryModal';
import { resolveDeviceSpec } from './netboxCatalog';
import { rackmapApi } from './rackmap.api';
import { enqueueOfflineOp } from './rackmap.offline';
import type {
  DevicePortSpec,
  DeviceTemplateItem,
  PortSurveyStatus,
  RackDetailItem,
  RackDeviceItem,
  RackSummaryItem,
} from './rackmap.types';

interface EquipmentInventoryTabProps {
  rack: RackDetailItem | null;
  visibleRacks: RackSummaryItem[];
  selectedRackId: string;
  onSelectRack: (id: string) => void;
  templates: DeviceTemplateItem[];
  onReloadRack: () => Promise<void>;
  onRefreshHierarchy: () => Promise<void>;
  onPendingOpsChange?: (count: number) => void;
}

interface SelectedPortState {
  device: RackDeviceItem;
  port: DevicePortSpec;
}

export function EquipmentInventoryTab({
  rack,
  visibleRacks,
  selectedRackId,
  onSelectRack,
  templates,
  onReloadRack,
  onRefreshHierarchy,
  onPendingOpsChange,
}: EquipmentInventoryTabProps) {
  const { showToast } = useToast();
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [portFilter, setPortFilter] = useState<PortFilterMode>('all');
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [deviceToDelete, setDeviceToDelete] = useState<RackDeviceItem | null>(null);
  const [showTrashModal, setShowTrashModal] = useState(false);

  // Estado por dispositivo (vista frontal/trasera) y refs SVG para exportar
  const [viewByDevice, setViewByDevice] = useState<Record<string, DeviceSvgView>>({});
  const svgRefs = useRef<Record<string, SVGSVGElement | null>>({});

  // Inspector de puerto seleccionado
  const [selectedPort, setSelectedPort] = useState<SelectedPortState | null>(null);
  const [portStatus, setPortStatus] = useState<PortSurveyStatus>('libre');
  const [portDest, setPortDest] = useState('');
  const [portCableLabel, setPortCableLabel] = useState('');
  const [portVlan, setPortVlan] = useState('');
  const [portNotes, setPortNotes] = useState('');
  const [savingPort, setSavingPort] = useState(false);

  const sortedDevices = useMemo(() => {
    if (!rack) return [];
    return [...rack.devices]
      .filter((d) => categoryFilter === 'ALL' || d.category === categoryFilter)
      .sort((a, b) => b.uStart - a.uStart);
  }, [rack, categoryFilter]);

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
          Selecciona o crea un rack arriba para gestionar sus equipos.
        </div>
      </section>
    );
  }

  const openPortInspector = (device: RackDeviceItem, port: DevicePortSpec) => {
    const existing = device.portStatesJson?.[port.id];
    setSelectedPort({ device, port });
    setPortStatus(existing?.status ?? 'libre');
    setPortDest(existing?.destination ?? '');
    setPortCableLabel(existing?.cableLabel ?? '');
    setPortVlan(existing?.vlan ?? '');
    setPortNotes(existing?.notes ?? '');
  };

  const handleSavePortState = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPort) return;
    setSavingPort(true);
    const payload = {
      status: portStatus,
      destination: portDest.trim() || undefined,
      cableLabel: portCableLabel.trim() || undefined,
      vlan: portVlan.trim() || undefined,
      notes: portNotes.trim() || undefined,
    };
    try {
      await rackmapApi.updatePortState(selectedPort.device.id, selectedPort.port.id, payload);
      showToast(`Puerto ${selectedPort.device.label}:${selectedPort.port.id} actualizado`);
      setSelectedPort(null);
      await onReloadRack();
    } catch (err) {
      if ((typeof navigator !== 'undefined' && !navigator.onLine) || err instanceof TypeError) {
        const count = await enqueueOfflineOp({
          kind: 'UPDATE_PORT_STATE',
          deviceId: selectedPort.device.id,
          portId: selectedPort.port.id,
          payload,
        });
        onPendingOpsChange?.(count);
        setSelectedPort(null);
        showToast('Sin internet: cambio de puerto guardado en cola offline local');
      } else {
        showToast(err instanceof Error ? err.message : 'No se pudo actualizar el puerto');
      }
    } finally {
      setSavingPort(false);
    }
  };

  const handleToggleTray = async (device: RackDeviceItem) => {
    try {
      await rackmapApi.updateDevice(device.id, { rackMountTray: !device.rackMountTray });
      showToast(
        !device.rackMountTray
          ? `${device.label}: Bandeja Rack 1U activada`
          : `${device.label}: Modo Desktop activado`,
      );
      await onReloadRack();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo actualizar el montaje');
    }
  };

  const handleConfirmDeleteDevice = async () => {
    if (!deviceToDelete) return;
    try {
      await rackmapApi.deleteDevice(deviceToDelete.id);
      if (selectedPort?.device.id === deviceToDelete.id) setSelectedPort(null);
      showToast(`Equipo ${deviceToDelete.label} enviado a la Papelera (recuperable 24h)`);
      setDeviceToDelete(null);
      await Promise.all([onReloadRack(), onRefreshHierarchy()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar el equipo');
    }
  };

  return (
    <section className="flex flex-col gap-4">
      <RackSelectorStrip
        racks={visibleRacks}
        selectedRackId={selectedRackId}
        onSelectRack={onSelectRack}
      />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Inventario de Equipos y Faceplates SVG</h1>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            {rack.code} · {rack.name} · Orden descendente por unidad U. Haz clic en cualquier
            puerto o LED para editar su estado.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTrashModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold"
            style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
          >
            <Trash2 className="w-3.5 h-3.5" style={{ color: 'var(--muted)' }} />
            <span>Papelera (24h)</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCatalogModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold hover:opacity-90"
            style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            <Plus className="w-4 h-4" />
            <span>Agregar Equipo</span>
          </button>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Filtro de puertos"
          className="inline-flex items-center p-1 rounded-lg border gap-1"
          style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
        >
          {(
            [
              ['all', 'Todos'],
              ['busy', 'Ocupados'],
              ['free', 'Libres'],
              ['issues', 'Revisar / Dañados'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPortFilter(key)}
              className="px-3 py-1 rounded text-xs font-semibold transition-colors"
              style={
                portFilter === key
                  ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { color: 'var(--muted)' }
              }
            >
              {label}
            </button>
          ))}
        </div>

        <select
          aria-label="Filtrar por categoría"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-md border px-3 py-1.5 text-xs font-semibold"
          style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--ink)' }}
        >
          <option value="ALL">Todas las Categorías</option>
          <option value="Switch">Switch</option>
          <option value="Firewall">Firewall</option>
          <option value="Router">Router</option>
          <option value="Módem / ONT">Módem / ONT</option>
          <option value="Patch Panel">Patch Panel</option>
          <option value="ODF Fibra">ODF Fibra</option>
          <option value="Otro">Otro</option>
        </select>
      </div>

      {/* Inspector inline del puerto/LED seleccionado */}
      {selectedPort && (
        <form
          onSubmit={(e) => void handleSavePortState(e)}
          className="rounded-lg border p-4 flex flex-col gap-3"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--blue)',
            boxShadow: '0 0 0 1px var(--blue)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="font-mono text-xs font-bold px-2 py-0.5 rounded"
                style={{ background: 'var(--side-bg)', color: 'var(--side-ink)' }}
              >
                {selectedPort.device.label}:{selectedPort.port.id}
              </span>
              <span className="text-sm font-bold">
                Inspector de Puerto ({selectedPort.port.type})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedPort(null)}
              className="p-1 rounded hover:opacity-75"
              aria-label="Cerrar inspector"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold">
              <span>Estado</span>
              <select
                value={portStatus}
                onChange={(e) => setPortStatus(e.target.value as PortSurveyStatus)}
                className="rounded-md border px-2.5 py-1.5 text-sm font-normal"
                style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
              >
                <option value="libre">Libre</option>
                <option value="conectado">Conectado</option>
                <option value="revisar">Revisar</option>
                <option value="danado">Dañado</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold">
              <span>Destino / Equipo</span>
              <input
                value={portDest}
                onChange={(e) => setPortDest(e.target.value)}
                placeholder="Ej. PP-01:P12 o CAM-01"
                className="rounded-md border px-2.5 py-1.5 text-sm font-mono font-normal"
                style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold">
              <span>Etiqueta Cable</span>
              <input
                value={portCableLabel}
                onChange={(e) => setPortCableLabel(e.target.value)}
                placeholder="WAN-01"
                className="rounded-md border px-2.5 py-1.5 text-sm font-mono font-normal"
                style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold">
              <span>VLAN / Uso</span>
              <input
                value={portVlan}
                onChange={(e) => setPortVlan(e.target.value)}
                placeholder="VLAN 10 · Datos"
                className="rounded-md border px-2.5 py-1.5 text-sm font-normal"
                style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              value={portNotes}
              onChange={(e) => setPortNotes(e.target.value)}
              placeholder="Notas técnicas del puerto..."
              className="flex-1 min-w-[220px] rounded-md border px-2.5 py-1.5 text-sm"
              style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
            />
            <button
              type="submit"
              disabled={savingPort}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-semibold disabled:opacity-50"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Save className="w-4 h-4" />
              <span>{savingPort ? 'Guardando...' : 'Guardar Puerto'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Lista de equipos */}
      {sortedDevices.length === 0 ? (
        <div
          className="rounded-lg border border-dashed p-8 text-center text-sm"
          style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--muted)' }}
        >
          No hay equipos registrados en este rack todavía. Usa <strong>+ Agregar Equipo</strong> para
          buscar en el catálogo o armar uno a mano.
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {sortedDevices.map((dev) => {
            const spec = resolveDeviceSpec(dev);
            const activeView = viewByDevice[dev.id] ?? 'rear';
            return (
              <article
                key={dev.id}
                className="rounded-xl border p-4 flex flex-col gap-3"
                style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="font-mono text-xs font-bold px-2 py-0.5 rounded"
                      style={{ background: 'var(--side-bg)', color: 'var(--side-ink)' }}
                    >
                      U{String(dev.uStart).padStart(2, '0')}
                      {dev.uHeight > 1 ? `-U${String(dev.uStart + dev.uHeight - 1).padStart(2, '0')}` : ''}
                    </span>
                    <h2 className="text-base font-bold">{dev.label}</h2>
                    <span
                      className="text-xs px-2 py-0.5 rounded-full"
                      style={{ background: 'var(--bg)', color: 'var(--muted)' }}
                    >
                      {dev.category}
                    </span>
                    <span className="text-xs font-mono" style={{ color: 'var(--muted)' }}>
                      {dev.brand} {dev.model}
                      {dev.serial ? ` · S/N: ${dev.serial}` : ''}
                      {dev.mgmtIp ? ` · IP: ${dev.mgmtIp}` : ''}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Toggle Trasera / Frontal */}
                    <div
                      className="inline-flex rounded-md border p-0.5 gap-0.5"
                      style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setViewByDevice((prev) => ({ ...prev, [dev.id]: 'rear' }))
                        }
                        className="px-2.5 py-1 rounded text-[11px] font-semibold"
                        style={
                          activeView === 'rear'
                            ? { background: 'var(--side-bg)', color: 'var(--side-ink)' }
                            : { color: 'var(--muted)' }
                        }
                      >
                        Trasera
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setViewByDevice((prev) => ({ ...prev, [dev.id]: 'front' }))
                        }
                        className="px-2.5 py-1 rounded text-[11px] font-semibold"
                        style={
                          activeView === 'front'
                            ? { background: 'var(--side-bg)', color: 'var(--side-ink)' }
                            : { color: 'var(--muted)' }
                        }
                      >
                        Frontal (LEDs)
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleToggleTray(dev)}
                      className="px-2.5 py-1 rounded-md border text-[11px] font-semibold"
                      style={{
                        borderColor: dev.rackMountTray ? 'var(--green)' : 'var(--line)',
                        color: dev.rackMountTray ? 'var(--green)' : 'var(--muted)',
                      }}
                    >
                      Bandeja 1U: {dev.rackMountTray ? 'ON' : 'OFF'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const ok = downloadSvgElement(
                          svgRefs.current[dev.id] ?? null,
                          `${rack.code}_${dev.label}_${activeView}.svg`,
                        );
                        if (ok) showToast(`SVG exportado (${dev.label})`);
                      }}
                      title="Exportar SVG"
                      className="p-1.5 rounded-md border hover:opacity-80"
                      style={{ borderColor: 'var(--line)', color: 'var(--ink)' }}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeviceToDelete(dev)}
                      title="Eliminar equipo"
                      className="p-1.5 rounded-md border hover:opacity-80"
                      style={{ borderColor: 'var(--line)', color: 'var(--red)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Canvas SVG */}
                <div
                  className="rounded-lg border p-3 overflow-x-auto"
                  style={{ background: '#0b1420', borderColor: 'var(--line)' }}
                >
                  <DeviceSvgRenderer
                    spec={spec}
                    portStates={dev.portStatesJson ?? {}}
                    view={activeView}
                    rackMount={dev.rackMountTray}
                    serial={dev.serial}
                    portFilter={portFilter}
                    selectedPortId={
                      selectedPort?.device.id === dev.id ? selectedPort.port.id : null
                    }
                    onSelectPort={(port) => openPortInspector(dev, port)}
                    onSvgRef={(el) => {
                      svgRefs.current[dev.id] = el;
                    }}
                  />
                </div>

                {/* Leyenda de estados */}
                <div className="flex flex-wrap items-center gap-4 text-[11px]" style={{ color: 'var(--muted)' }}>
                  {(['libre', 'conectado', 'revisar', 'danado'] as const).map((st) => (
                    <span key={st} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ background: PORT_STATUS_TOKENS[st].led }}
                      />
                      <span>{PORT_STATUS_TOKENS[st].label}</span>
                    </span>
                  ))}
                  <span>· Haz clic en cualquier puerto o LED para editar</span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showCatalogModal && (
        <DeviceCatalogModal
          rack={rack}
          templates={templates}
          onClose={() => setShowCatalogModal(false)}
          onDeviceAdded={onReloadRack}
        />
      )}

      {deviceToDelete && (
        <DoubleConfirmDeleteModal
          entityType="Equipo"
          itemName={`${deviceToDelete.label} (${deviceToDelete.brand} ${deviceToDelete.model})`}
          confirmCode={deviceToDelete.label}
          impactSummary={`Se ocultará de la unidad U${String(deviceToDelete.uStart).padStart(2, '0')} del rack ${rack.code}.`}
          onCancel={() => setDeviceToDelete(null)}
          onConfirm={handleConfirmDeleteDevice}
        />
      )}

      {showTrashModal && (
        <TrashRecoveryModal
          locationId={rack.locationId}
          onClose={() => setShowTrashModal(false)}
          onRestored={async () => {
            await onReloadRack();
            await onRefreshHierarchy();
          }}
        />
      )}
    </section>
  );
}
