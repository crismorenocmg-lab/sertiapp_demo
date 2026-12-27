import { useMemo } from 'react';
import { ArrowDown, ArrowUp, FlipHorizontal2, Plus, Zap } from 'lucide-react';
import { DeviceSvgRenderer, type DeviceSvgView } from './DeviceSvgRenderer';
import { resolveDeviceSpec } from './netboxCatalog';
import { CABLE_COLORS } from './rackmap.constants';
import type {
  PortStatesMap,
  RackDetailItem,
  RackDeviceItem,
} from './rackmap.types';

export type CabinetDisplayMode = 'svg-rear' | 'svg-front' | 'compact';

interface UnifiedRackCabinetSvgProps {
  rack: RackDetailItem;
  connectionByPortKey: Map<string, { label: string; color: string; vlan?: string | null }>;
  displayMode: CabinetDisplayMode;
  uOrder?: 'top-down' | 'bottom-up';
  compactEmpty?: boolean;
  quickConnect?: boolean;
  qcFirstPort?: { deviceId: string; deviceLabel: string; portId: string } | null;
  deviceViewOverride?: Record<string, DeviceSvgView>;
  readOnly?: boolean;
  onToggleDeviceView?: (deviceId: string, nextView: DeviceSvgView) => void;
  onMoveDeviceU?: (device: RackDeviceItem, delta: number) => void;
  onPortClick?: (device: RackDeviceItem, portId: string) => void;
  onAddDevice?: () => void;
}

export function UnifiedRackCabinetSvg({
  rack,
  connectionByPortKey,
  displayMode,
  uOrder = 'top-down',
  compactEmpty = true,
  quickConnect = false,
  qcFirstPort = null,
  deviceViewOverride = {},
  readOnly = false,
  onToggleDeviceView,
  onMoveDeviceU,
  onPortClick,
  onAddDevice,
}: UnifiedRackCabinetSvgProps) {
  const buildMergedPortStates = (dev: RackDeviceItem): PortStatesMap => {
    const merged: PortStatesMap = { ...(dev.portStatesJson ?? {}) };
    const spec = resolveDeviceSpec(dev);
    for (const g of spec.portGroups) {
      for (const p of g.ports) {
        const conn = connectionByPortKey.get(`${dev.id}:${p.id}`);
        if (conn) {
          merged[p.id] = {
            ...merged[p.id],
            status: 'conectado',
            destination: conn.label,
            patchColor: conn.color,
            vlan: conn.vlan ?? undefined,
          };
        }
      }
    }
    return merged;
  };

  const elevationSlots = useMemo(() => {
    const byU = new Map<number, RackDeviceItem>();
    const covered = new Set<number>();
    for (const d of rack.devices) {
      byU.set(d.uStart, d);
      for (let u = d.uStart; u < d.uStart + d.uHeight; u++) covered.add(u);
    }

    const indices: number[] = [];
    if (compactEmpty && rack.devices.length > 0) {
      const minU = Math.max(1, Math.min(...rack.devices.map((d) => d.uStart)) - 1);
      const maxU = Math.min(
        rack.totalU,
        Math.max(...rack.devices.map((d) => d.uStart + d.uHeight - 1)) + 1,
      );
      for (let u = minU; u <= maxU; u++) indices.push(u);
    } else {
      for (let u = 1; u <= rack.totalU; u++) indices.push(u);
    }

    if (uOrder === 'top-down') indices.reverse();

    return indices
      .map((u) => {
        const dev = byU.get(u);
        if (dev) return { type: 'device' as const, u, dev };
        if (covered.has(u)) return null;
        return { type: 'empty' as const, u };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [rack.devices, rack.totalU, uOrder, compactEmpty]);

  const qcActive = !readOnly && quickConnect;

  return (
    <div
      className="rounded-xl border-2 overflow-hidden transition-colors"
      style={{
        background: '#0b1420',
        borderColor: qcActive ? '#FFC93C' : '#1e3342',
        boxShadow: qcActive ? '0 0 0 3px rgba(255, 201, 60, 0.28)' : undefined,
      }}
    >
      {/* Cabecera superior del gabinete metálico */}
      <div
        className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 border-b text-xs"
        style={{
          background: qcActive ? 'rgba(255, 201, 60, 0.14)' : '#10222e',
          borderColor: qcActive ? '#FFC93C' : '#1e3342',
          color: '#EAF2F5',
        }}
      >
        <div className="flex items-center gap-2">
          <span className="font-mono font-bold text-[#FFC93C]">{rack.code}</span>
          <span className="text-[#94ACB8]">{rack.totalU}U · Gabinete Unificado</span>
        </div>

        {qcActive && (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold animate-pulse"
            style={{ background: '#FFC93C', color: '#10303B' }}
          >
            <Zap className="w-3 h-3" />
            <span>MODO CONECTAR RÁPIDO ACTIVO</span>
          </span>
        )}
      </div>

      {/* Cuerpo del gabinete con rieles laterales izquierdo y derecho */}
      <div className="flex items-stretch">
        {/* Riel izquierdo */}
        <div
          className="w-2.5 sm:w-3.5 shrink-0 border-r"
          style={{
            background: 'repeating-linear-gradient(to bottom, #162a38 0 12px, #0d1a24 12px 16px)',
            borderColor: '#1e3342',
          }}
        />

        {/* Contenido apilado 100% ajustado al ancho */}
        <div className="flex-1 min-w-0 divide-y" style={{ borderColor: '#1a2f3d' }}>
          {rack.devices.length === 0 && (
            <div className="py-8 px-4 text-center text-xs text-[#8FA6B1]">
              {onAddDevice && !readOnly ? (
                <>
                  Gabinete vacío — usa el botón <strong>Agregar Dispositivo</strong> en la parte
                  inferior.
                </>
              ) : (
                <>
                  Gabinete vacío — agrega equipos desde la pestaña <strong>Equipos</strong>.
                </>
              )}
            </div>
          )}

          {elevationSlots.map((slot) => {
            const uLabel = `U${String(slot.u).padStart(2, '0')}`;
            if (slot.type === 'empty') {
              return (
                <div
                  key={`empty-${slot.u}`}
                  className="flex items-center gap-2 px-2.5 py-1 text-[11px] text-[#64748b]"
                  style={{ borderColor: '#1a2f3d' }}
                >
                  <span className="font-mono w-8 shrink-0">{uLabel}</span>
                  <span className="border-b border-dashed border-[#1e3342] flex-1" />
                  <span className="text-[10px]">Libre</span>
                </div>
              );
            }

            const dev = slot.dev;
            const spec = resolveDeviceSpec(dev);
            const allPorts = spec.portGroups.flatMap((g) => g.ports);
            const effectiveSvgView: DeviceSvgView =
              deviceViewOverride[dev.id] ?? (displayMode === 'svg-front' ? 'front' : 'rear');

            return (
              <div
                key={dev.id}
                className="px-2 py-1.5 flex flex-col gap-1"
                style={{ borderColor: '#1a2f3d' }}
              >
                {/* Franja de identificación U + controles */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#16303B] text-[#EAF2F5]">
                      {uLabel}
                      {dev.uHeight > 1
                        ? `–U${String(dev.uStart + dev.uHeight - 1).padStart(2, '0')}`
                        : ''}
                    </span>
                    <span className="font-bold text-[#EAF2F5] truncate">{dev.label}</span>
                    <span className="text-[11px] text-[#8FA6B1] truncate hidden sm:inline">
                      {dev.brand} {dev.model}
                    </span>
                  </div>

                  {!readOnly && (
                    <div className="flex items-center gap-1">
                      {displayMode !== 'compact' && onToggleDeviceView && (
                        <button
                          type="button"
                          onClick={() =>
                            onToggleDeviceView(
                              dev.id,
                              effectiveSvgView === 'rear' ? 'front' : 'rear',
                            )
                          }
                          title="Alternar vista frontal / trasera de este equipo"
                          className="inline-flex items-center gap-1 px-1.5 h-5 rounded border border-[#243A44] text-[10px] font-semibold text-[#94ACB8] hover:text-white"
                        >
                          <FlipHorizontal2 className="w-3 h-3" />
                          <span>{effectiveSvgView === 'rear' ? 'Frontal' : 'Trasera'}</span>
                        </button>
                      )}
                      {onMoveDeviceU && (
                        <>
                          <button
                            type="button"
                            onClick={() => onMoveDeviceU(dev, 1)}
                            aria-label={`Subir ${dev.label}`}
                            className="w-5 h-5 rounded border border-[#243A44] text-[#94ACB8] hover:text-white flex items-center justify-center"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveDeviceU(dev, -1)}
                            aria-label={`Bajar ${dev.label}`}
                            className="w-5 h-5 rounded border border-[#243A44] text-[#94ACB8] hover:text-white flex items-center justify-center"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Faceplate SVG ajustado 100% al ancho o vista compacta */}
                {displayMode !== 'compact' ? (
                  <div className="w-full overflow-hidden">
                    <DeviceSvgRenderer
                      spec={spec}
                      portStates={buildMergedPortStates(dev)}
                      view={effectiveSvgView}
                      rackMount={dev.rackMountTray}
                      serial={dev.serial}
                      selectedPortId={
                        !readOnly && qcFirstPort?.deviceId === dev.id ? qcFirstPort.portId : null
                      }
                      onSelectPort={
                        !readOnly && onPortClick
                          ? (port) => onPortClick(dev, port.id)
                          : undefined
                      }
                    />
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-1 py-0.5">
                    {allPorts.map((p) => {
                      const conn = connectionByPortKey.get(`${dev.id}:${p.id}`);
                      const portSt = dev.portStatesJson?.[p.id]?.status ?? 'libre';
                      const isFirst =
                        !readOnly && qcFirstPort?.deviceId === dev.id && qcFirstPort?.portId === p.id;
                      const borderColor = isFirst
                        ? '#38bdf8'
                        : conn
                          ? (CABLE_COLORS[conn.color]?.hex ?? '#10b981')
                          : portSt === 'revisar'
                            ? '#f59e0b'
                            : portSt === 'danado'
                              ? '#f43f5e'
                              : '#334155';

                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={readOnly}
                          onClick={() => onPortClick?.(dev, p.id)}
                          title={`${dev.label}:${p.id}${conn ? ` → ${conn.label}` : ` (${portSt})`}`}
                          className="px-1.5 h-5 rounded-sm font-mono text-[10px] font-semibold flex items-center justify-center border-2"
                          style={{
                            borderColor,
                            background: isFirst ? '#FFC93C' : conn ? '#15262E' : '#0E1B21',
                            color: isFirst ? '#10303B' : '#EAF2F5',
                          }}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Riel derecho */}
        <div
          className="w-2.5 sm:w-3.5 shrink-0 border-l"
          style={{
            background: 'repeating-linear-gradient(to bottom, #162a38 0 12px, #0d1a24 12px 16px)',
            borderColor: '#1e3342',
          }}
        />
      </div>

      {/* Pie del gabinete con botón para agregar dispositivos directamente */}
      {!readOnly && onAddDevice && (
        <div
          className="px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 border-t text-xs"
          style={{
            background: '#10222e',
            borderColor: '#1e3342',
            color: '#94ACB8',
          }}
        >
          <span>
            {rack.devices.length}{' '}
            {rack.devices.length === 1 ? 'dispositivo instalado' : 'dispositivos instalados'}
          </span>
          <button
            type="button"
            onClick={onAddDevice}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-opacity hover:opacity-90"
            style={{ background: '#FFC93C', color: '#10303B' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar Dispositivo</span>
          </button>
        </div>
      )}
    </div>
  );
}
