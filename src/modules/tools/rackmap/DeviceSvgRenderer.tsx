import { useId } from 'react';
import type {
  DevicePortGroupSpec,
  DevicePortSpec,
  DeviceTemplateSpec,
  PortStatesMap,
  PortSurveyStatus,
  RackPortType,
} from './rackmap.types';

export type DeviceSvgView = 'rear' | 'front';
export type PortFilterMode = 'all' | 'busy' | 'free' | 'issues';

export const PORT_STATUS_TOKENS: Record<
  PortSurveyStatus,
  { bg: string; border: string; led: string; label: string }
> = {
  libre: { bg: '#1e293b', border: '#475569', led: '#334155', label: 'Libre' },
  conectado: { bg: '#065f46', border: '#10b981', led: '#22c55e', label: 'Conectado' },
  revisar: { bg: '#78350f', border: '#f59e0b', led: '#f59e0b', label: 'Revisar' },
  danado: { bg: '#881337', border: '#f43f5e', led: '#f43f5e', label: 'Dañado' },
};

interface DeviceSvgRendererProps {
  spec: DeviceTemplateSpec;
  portStates: PortStatesMap;
  view: DeviceSvgView;
  rackMount: boolean;
  selectedPortId?: string | null;
  serial?: string | null;
  portFilter?: PortFilterMode;
  onSelectPort?: (port: DevicePortSpec) => void;
  onSvgRef?: (el: SVGSVGElement | null) => void;
}

function getPortSlotWidth(type: RackPortType): number {
  if (type === 'SFP') return 30;
  if (type === 'USB_A') return 18;
  if (type === 'DC_BARREL') return 26;
  return 26;
}

function computeGroupWidth(group: DevicePortGroupSpec): number {
  const cols = group.rows === 2 ? Math.ceil(group.ports.length / 2) : group.ports.length;
  const maxSlotW = group.ports.reduce((m, p) => Math.max(m, getPortSlotWidth(p.type)), 26);
  const gap = 5;
  const contentW = cols * maxSlotW + Math.max(0, cols - 1) * gap;
  const minLabelW = Math.max(54, group.label.length * 6.2);
  return Math.max(contentW, minLabelW);
}

function getBrandTheme(manufacturer: string): {
  bezelTop: string;
  bezelBottom: string;
  bezelBorder: string;
  titleColor: string;
  subColor: string;
  accentColor: string;
  style: 'fortinet' | 'cisco' | 'ubiquiti' | 'generic';
} {
  const m = manufacturer.toLowerCase();
  if (m.includes('fortinet')) {
    return {
      bezelTop: '#f8fafc',
      bezelBottom: '#e2e8f0',
      bezelBorder: '#cbd5e1',
      titleColor: '#0f172a',
      subColor: '#475569',
      accentColor: '#dc2626',
      style: 'fortinet',
    };
  }
  if (m.includes('cisco')) {
    return {
      bezelTop: '#1e293b',
      bezelBottom: '#0f172a',
      bezelBorder: '#334155',
      titleColor: '#f8fafc',
      subColor: '#94a3b8',
      accentColor: '#0284c7',
      style: 'cisco',
    };
  }
  if (m.includes('ubiquiti') || m.includes('unifi')) {
    return {
      bezelTop: '#e2e8f0',
      bezelBottom: '#cbd5e1',
      bezelBorder: '#94a3b8',
      titleColor: '#0f172a',
      subColor: '#475569',
      accentColor: '#38bdf8',
      style: 'ubiquiti',
    };
  }
  return {
    bezelTop: '#1e293b',
    bezelBottom: '#111827',
    bezelBorder: '#334155',
    titleColor: '#f1f5f9',
    subColor: '#94a3b8',
    accentColor: '#FFC93C',
    style: 'generic',
  };
}

function matchesPortFilter(status: PortSurveyStatus, filter: PortFilterMode): boolean {
  if (filter === 'all') return true;
  if (filter === 'busy') return status === 'conectado';
  if (filter === 'free') return status === 'libre';
  return status === 'revisar' || status === 'danado';
}

export function downloadSvgElement(svgEl: SVGSVGElement | null, filename: string): boolean {
  if (!svgEl) return false;
  const serializer = new XMLSerializer();
  const source = serializer.serializeToString(svgEl);
  const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.svg') ? filename : `${filename}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}

export function DeviceSvgRenderer({
  spec,
  portStates,
  view,
  rackMount,
  selectedPortId,
  serial,
  portFilter = 'all',
  onSelectPort,
  onSvgRef,
}: DeviceSvgRendererProps) {
  const rawUid = useId().replace(/:/g, '');
  const trayGradId = `tray-${rawUid}`;
  const chassisGradId = `chassis-${rawUid}`;
  const frontGradId = `front-${rawUid}`;
  const ledGlowId = `glow-${rawUid}`;

  const groupWidths = spec.portGroups.map(computeGroupWidth);
  const groupGap = 18;
  const groupsTotalW =
    groupWidths.reduce((a, b) => a + b, 0) +
    Math.max(0, spec.portGroups.length - 1) * groupGap;

  const hasTwoRowGroup = spec.portGroups.some((g) => g.rows === 2);
  const chassisW = Math.max(560, groupsTotalW + 56);
  const chassisH = hasTwoRowGroup ? 132 : 108;

  const earW = rackMount ? 76 : 0;
  const trayPadY = rackMount ? 8 : 10;
  const totalW = chassisW + earW * 2;
  const totalH = chassisH + trayPadY * 2 + (rackMount ? 0 : 6);
  const chassisX = earW;
  const chassisY = trayPadY;

  const brandTheme = getBrandTheme(spec.manufacturer);

  // Posicionar grupos centrados horizontalmente dentro del chasis
  const startGroupX = chassisX + (chassisW - groupsTotalW) / 2;
  let cursorX = startGroupX;
  const groupLayouts = spec.portGroups.map((group, idx) => {
    const width = groupWidths[idx];
    const x = cursorX;
    cursorX += width + groupGap;
    return { group, x, width };
  });

  // LEDs frontales (todos los puertos con hasFrontLed)
  const frontLedPorts = spec.portGroups.flatMap((g) =>
    g.ports.filter((p) => p.hasFrontLed),
  );

  return (
    <svg
      ref={onSvgRef}
      viewBox={`0 0 ${totalW} ${totalH}`}
      className="w-full h-auto block select-none"
      role="img"
      aria-label={`${spec.manufacturer} ${spec.model} - ${view === 'rear' ? 'Vista Trasera' : 'Vista Frontal'}`}
    >
      <defs>
        <linearGradient id={trayGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
        <linearGradient id={chassisGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#273244" />
          <stop offset="100%" stopColor="#161e2e" />
        </linearGradient>
        <linearGradient id={frontGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={brandTheme.bezelTop} />
          <stop offset="100%" stopColor={brandTheme.bezelBottom} />
        </linearGradient>
        <filter id={ledGlowId} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.8" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* MONTAJE: BANDEJA RACK 1U (19") vs PATAS DESKTOP */}
      {rackMount ? (
        <g>
          {/* Bandeja trasera completa */}
          <rect
            x="2"
            y="2"
            width={totalW - 4}
            height={totalH - 4}
            rx="5"
            fill={`url(#${trayGradId})`}
            stroke="#334155"
            strokeWidth="1.5"
          />
          {/* Oreja izquierda + tornillos + ventilación */}
          <rect x="6" y="8" width={earW - 10} height={totalH - 16} rx="3" fill="#0f172a" stroke="#334155" strokeWidth="1" />
          <rect x="14" y="18" width="14" height="7" rx="3.5" fill="#020617" stroke="#64748b" strokeWidth="1" />
          <circle cx="21" cy="21.5" r="2.2" fill="#94a3b8" />
          <rect x="14" y={totalH - 25} width="14" height="7" rx="3.5" fill="#020617" stroke="#64748b" strokeWidth="1" />
          <circle cx="21" cy={totalH - 21.5} r="2.2" fill="#94a3b8" />
          {[0, 1, 2, 3].map((v) => (
            <rect
              key={`vl-${v}`}
              x="40"
              y={26 + v * 14}
              width="22"
              height="4"
              rx="2"
              fill="#020617"
            />
          ))}
          <text
            x="12"
            y={totalH - 10}
            fill="#64748b"
            fontFamily="IBM Plex Mono, monospace"
            fontSize="7"
          >
            1U RACKMOUNT
          </text>

          {/* Oreja derecha + tornillos + ventilación */}
          <rect
            x={totalW - earW + 4}
            y="8"
            width={earW - 10}
            height={totalH - 16}
            rx="3"
            fill="#0f172a"
            stroke="#334155"
            strokeWidth="1"
          />
          <rect
            x={totalW - 28}
            y="18"
            width="14"
            height="7"
            rx="3.5"
            fill="#020617"
            stroke="#64748b"
            strokeWidth="1"
          />
          <circle cx={totalW - 21} cy="21.5" r="2.2" fill="#94a3b8" />
          <rect
            x={totalW - 28}
            y={totalH - 25}
            width="14"
            height="7"
            rx="3.5"
            fill="#020617"
            stroke="#64748b"
            strokeWidth="1"
          />
          <circle cx={totalW - 21} cy={totalH - 21.5} r="2.2" fill="#94a3b8" />
          {[0, 1, 2, 3].map((v) => (
            <rect
              key={`vr-${v}`}
              x={totalW - 62}
              y={26 + v * 14}
              width="22"
              height="4"
              rx="2"
              fill="#020617"
            />
          ))}
        </g>
      ) : (
        <g>
          {/* Patas de goma discretas Desktop */}
          <rect x={chassisX + 26} y={chassisY + chassisH - 1} width="32" height="6" rx="2" fill="#0f172a" />
          <rect
            x={chassisX + chassisW - 58}
            y={chassisY + chassisH - 1}
            width="32"
            height="6"
            rx="2"
            fill="#0f172a"
          />
        </g>
      )}

      {/* VISTA TRASERA (PUERTOS INTERACTIVOS) */}
      {view === 'rear' && (
        <g>
          <rect
            x={chassisX}
            y={chassisY}
            width={chassisW}
            height={chassisH}
            rx="6"
            fill={`url(#${chassisGradId})`}
            stroke="#475569"
            strokeWidth="1.5"
          />
          <rect
            x={chassisX + 6}
            y={chassisY + 6}
            width={chassisW - 12}
            height={chassisH - 12}
            rx="4"
            fill="none"
            stroke="#334155"
            strokeWidth="1"
          />

          {/* Grupos de puertos */}
          {groupLayouts.map(({ group, x, width }) => {
            const cols = group.rows === 2 ? Math.ceil(group.ports.length / 2) : group.ports.length;
            const slotW = group.ports.reduce((m, p) => Math.max(m, getPortSlotWidth(p.type)), 26);
            const gap = 5;
            const actualRowW = cols * slotW + Math.max(0, cols - 1) * gap;
            const offsetX = x + (width - actualRowW) / 2;
            const topY = chassisY + 28;

            return (
              <g key={group.id}>
                <line
                  x1={x}
                  y1={chassisY + 18}
                  x2={x + width}
                  y2={chassisY + 18}
                  stroke="#475569"
                  strokeWidth="1"
                />
                <text
                  x={x + width / 2}
                  y={chassisY + 15}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontFamily="IBM Plex Sans, sans-serif"
                  fontSize="7.5"
                  fontWeight="600"
                >
                  {group.label}
                </text>

                {group.ports.map((port, idx) => {
                  const row = group.rows === 2 ? idx % 2 : 0;
                  const col = group.rows === 2 ? Math.floor(idx / 2) : idx;
                  const px = offsetX + col * (slotW + gap);
                  const py = topY + row * 38 + (group.rows === 1 ? 10 : 0);

                  const state = portStates[port.id];
                  const status: PortSurveyStatus = state?.status ?? 'libre';
                  const tokens = PORT_STATUS_TOKENS[status];
                  const isSelected = selectedPortId === port.id;
                  const isConsole = port.type === 'RJ45_CONSOLE';
                  const opacity = matchesPortFilter(status, portFilter) ? 1 : 0.22;

                  const frameFill =
                    isConsole && status === 'libre' ? '#0c4a6e' : tokens.bg;
                  const frameStroke = isSelected
                    ? '#38bdf8'
                    : isConsole && status === 'libre'
                      ? '#38bdf8'
                      : tokens.border;

                  return (
                    <g
                      key={port.id}
                      data-port-id={port.id}
                      opacity={opacity}
                      style={{ cursor: onSelectPort ? 'pointer' : 'default' }}
                      onClick={() => onSelectPort?.(port)}
                    >
                      <title>
                        {`${port.id} · ${tokens.label}${state?.destination ? ` → ${state.destination}` : ''}`}
                      </title>

                      <text
                        x={px + slotW / 2}
                        y={py - 3}
                        textAnchor="middle"
                        fill={isSelected ? '#38bdf8' : '#cbd5e1'}
                        fontFamily="IBM Plex Mono, monospace"
                        fontSize="7"
                        fontWeight="600"
                      >
                        {port.label}
                      </text>

                      {/* RJ45_GE / RJ45_CONSOLE */}
                      {(port.type === 'RJ45_GE' || port.type === 'RJ45_CONSOLE' || port.type === 'OTHER') && (
                        <g>
                          <rect
                            x={px}
                            y={py}
                            width={slotW}
                            height="22"
                            rx="3"
                            fill={frameFill}
                            stroke={frameStroke}
                            strokeWidth={isSelected ? 2 : 1.2}
                          />
                          {/* Micro-LEDs superiores */}
                          <rect x={px + 2} y={py + 2} width="4" height="3" rx="0.5" fill={tokens.led} />
                          <rect x={px + slotW - 6} y={py + 2} width="4" height="3" rx="0.5" fill={status === 'conectado' ? '#fbbf24' : '#334155'} />
                          {/* Cavidad RJ45 */}
                          <path
                            d={`M ${px + 4} ${py + 6} h ${slotW - 8} v 9 h -4 v 3 h -${slotW - 16} v -3 h -4 z`}
                            fill="#020617"
                          />
                          {/* 6 pines dorados */}
                          {[0, 1, 2, 3, 4, 5].map((pin) => (
                            <line
                              key={pin}
                              x1={px + 7 + pin * 2.4}
                              y1={py + 7}
                              x2={px + 7 + pin * 2.4}
                              y2={py + 12}
                              stroke="#eab308"
                              strokeWidth="1"
                            />
                          ))}
                        </g>
                      )}

                      {/* SFP / SFP+ */}
                      {port.type === 'SFP' && (
                        <g>
                          <rect
                            x={px}
                            y={py}
                            width={slotW}
                            height="22"
                            rx="2.5"
                            fill={frameFill}
                            stroke={isSelected ? '#38bdf8' : status === 'libre' ? '#94a3b8' : tokens.border}
                            strokeWidth={isSelected ? 2 : 1.3}
                          />
                          <rect
                            x={px + 4}
                            y={py + 4}
                            width={slotW - 8}
                            height="14"
                            rx="1.5"
                            fill="#020617"
                            stroke="#475569"
                            strokeWidth="0.8"
                          />
                          <rect x={px + 6} y={py + 7} width={slotW - 12} height="3" fill="#334155" />
                        </g>
                      )}

                      {/* USB_A */}
                      {port.type === 'USB_A' && (
                        <g>
                          <rect
                            x={px + 1}
                            y={py}
                            width={slotW - 2}
                            height="22"
                            rx="2"
                            fill={frameFill}
                            stroke={frameStroke}
                            strokeWidth={isSelected ? 2 : 1.2}
                          />
                          <rect x={px + 4} y={py + 3} width={slotW - 8} height="16" fill="#020617" />
                          <rect x={px + 6} y={py + 4} width="4" height="14" fill="#3b82f6" />
                        </g>
                      )}

                      {/* DC_BARREL */}
                      {port.type === 'DC_BARREL' && (
                        <g>
                          <rect
                            x={px}
                            y={py}
                            width={slotW}
                            height="22"
                            rx="3"
                            fill={frameFill}
                            stroke={frameStroke}
                            strokeWidth={isSelected ? 2 : 1.2}
                          />
                          <circle cx={px + slotW / 2} cy={py + 11} r="7.5" fill="#020617" stroke="#94a3b8" strokeWidth="1.2" />
                          <circle cx={px + slotW / 2} cy={py + 11} r="2.2" fill="#cbd5e1" />
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Pie de chasis */}
          <text
            x={chassisX + 14}
            y={chassisY + chassisH - 9}
            fill="#64748b"
            fontFamily="IBM Plex Mono, monospace"
            fontSize="8"
          >
            {`${spec.manufacturer.toUpperCase()} ${spec.model.toUpperCase()} — REAR PANEL`}
          </text>
          {serial && (
            <text
              x={chassisX + chassisW - 14}
              y={chassisY + chassisH - 9}
              textAnchor="end"
              fill="#64748b"
              fontFamily="IBM Plex Mono, monospace"
              fontSize="8"
            >
              {`S/N: ${serial}`}
            </text>
          )}
        </g>
      )}

      {/* VISTA FRONTAL (PANEL DE MARCA + LEDS SINCRONIZADOS) */}
      {view === 'front' && (
        <g>
          <rect
            x={chassisX}
            y={chassisY}
            width={chassisW}
            height={chassisH}
            rx="6"
            fill={`url(#${frontGradId})`}
            stroke={brandTheme.bezelBorder}
            strokeWidth="1.5"
          />

          {/* Acento de marca */}
          {brandTheme.style === 'fortinet' && (
            <rect
              x={chassisX + 16}
              y={chassisY + 20}
              width="4"
              height={chassisH - 44}
              rx="2"
              fill={brandTheme.accentColor}
            />
          )}
          {brandTheme.style === 'cisco' && (
            <rect
              x={chassisX + 14}
              y={chassisY + 18}
              width="5"
              height={chassisH - 36}
              rx="2"
              fill={brandTheme.accentColor}
            />
          )}
          {brandTheme.style === 'ubiquiti' && (
            <g>
              <rect
                x={chassisX + 16}
                y={chassisY + 22}
                width="36"
                height="36"
                rx="4"
                fill="#0f172a"
                stroke="#38bdf8"
                strokeWidth="1.2"
              />
              <text
                x={chassisX + 34}
                y={chassisY + 43}
                textAnchor="middle"
                fill="#38bdf8"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="8"
                fontWeight="700"
              >
                LCM
              </text>
            </g>
          )}

          {/* Nombre del fabricante y modelo */}
          <text
            x={chassisX + (brandTheme.style === 'ubiquiti' ? 64 : 28)}
            y={chassisY + 40}
            fill={brandTheme.titleColor}
            fontFamily="Bricolage Grotesque, IBM Plex Sans, sans-serif"
            fontSize="14"
            fontWeight="700"
          >
            {spec.manufacturer.toUpperCase()}
          </text>
          <text
            x={chassisX + (brandTheme.style === 'ubiquiti' ? 64 : 28)}
            y={chassisY + 56}
            fill={brandTheme.subColor}
            fontFamily="IBM Plex Sans, sans-serif"
            fontSize="10"
            fontWeight="500"
          >
            {spec.model}
          </text>

          {/* Panel rebajado de LEDs */}
          <rect
            x={chassisX + 180}
            y={chassisY + 16}
            width={chassisW - 196}
            height={chassisH - 34}
            rx="5"
            fill={brandTheme.style === 'fortinet' || brandTheme.style === 'ubiquiti' ? 'rgba(15,23,42,0.06)' : 'rgba(2,6,23,0.35)'}
            stroke={brandTheme.bezelBorder}
            strokeWidth="1"
          />

          {/* LEDs de sistema + LEDs sincronizados por data-port-id */}
          {(() => {
            const ledPanelX = chassisX + 196;
            const ledPanelW = chassisW - 228;
            const allLeds: Array<{
              id: string;
              label: string;
              color: string;
              glow: boolean;
              port?: DevicePortSpec;
            }> = [
              ...spec.frontSystemLeds.map((l) => ({
                id: l.id,
                label: l.label,
                color: l.color,
                glow: l.color !== '#475569' && l.color !== '#334155',
              })),
              ...frontLedPorts.map((p) => {
                const st: PortSurveyStatus = portStates[p.id]?.status ?? 'libre';
                return {
                  id: p.id,
                  label: p.label,
                  color: PORT_STATUS_TOKENS[st].led,
                  glow: st !== 'libre',
                  port: p,
                };
              }),
            ];

            const maxPerRow = Math.max(1, Math.floor(ledPanelW / 20));
            const rows = allLeds.length > maxPerRow ? 2 : 1;
            const perRow = Math.ceil(allLeds.length / rows);
            const stepX = Math.min(24, ledPanelW / Math.max(1, perRow));

            return allLeds.map((led, idx) => {
              const row = Math.floor(idx / perRow);
              const col = idx % perRow;
              const lx = ledPanelX + col * stepX + 8;
              const ly = chassisY + (rows === 2 ? 34 + row * 30 : 48);
              const isSelected = Boolean(led.port && selectedPortId === led.port.id);

              return (
                <g
                  key={led.id}
                  data-port-id={led.port ? led.port.id : undefined}
                  style={{ cursor: led.port && onSelectPort ? 'pointer' : 'default' }}
                  onClick={() => {
                    if (led.port && onSelectPort) onSelectPort(led.port);
                  }}
                >
                  {led.port && (
                    <title>
                      {`${led.port.id} · ${PORT_STATUS_TOKENS[portStates[led.port.id]?.status ?? 'libre'].label}`}
                    </title>
                  )}
                  {isSelected && (
                    <rect
                      x={lx - 8}
                      y={ly - 9}
                      width="16"
                      height="24"
                      rx="3"
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="1.5"
                    />
                  )}
                  <circle
                    cx={lx}
                    cy={ly}
                    r="4.2"
                    fill={led.color}
                    filter={led.glow ? `url(#${ledGlowId})` : undefined}
                  />
                  <text
                    x={lx}
                    y={ly + 12}
                    textAnchor="middle"
                    fill={brandTheme.subColor}
                    fontFamily="IBM Plex Mono, monospace"
                    fontSize="6.5"
                    fontWeight="600"
                  >
                    {led.label}
                  </text>
                </g>
              );
            });
          })()}

          <text
            x={chassisX + chassisW - 16}
            y={chassisY + chassisH - 8}
            textAnchor="end"
            fill={brandTheme.subColor}
            fontFamily="IBM Plex Mono, monospace"
            fontSize="7.5"
          >
            {spec.category.toUpperCase()}
          </text>
        </g>
      )}
    </svg>
  );
}
