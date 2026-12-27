import { ArrowRight, Cable, Layers, Server, Wrench } from 'lucide-react';

export type ActiveToolId = 'rackmap';

interface ToolsHubViewProps {
  onOpenTool: (tool: ActiveToolId) => void;
}

export function ToolsHubView({ onOpenTool }: ToolsHubViewProps) {
  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Wrench className="w-4 h-4" strokeWidth={2.2} />
            </span>
            <h1 className="text-xl font-bold tracking-tight" style={{ color: 'var(--ink)' }}>
              Herramientas Técnicas
            </h1>
          </div>
          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
            Utilidades de ingeniería y levantamiento en campo integradas en SERTIAPP.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Tarjeta principal: RackMap */}
        <article
          className="rounded-xl p-5 flex flex-col justify-between gap-4 border"
          style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'var(--side-bg)', color: 'var(--accent)' }}
                >
                  <Server className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold leading-tight" style={{ color: 'var(--ink)' }}>
                    RackMap — Peinado e Inventario de Racks
                  </h2>
                  <span className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
                    Empresas › Ubicaciones › Racks › Puertos SVG
                  </span>
                </div>
              </div>
              <span
                className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                style={{ background: 'rgba(46, 158, 107, 0.14)', color: 'var(--green)' }}
              >
                Activo
              </span>
            </div>

            <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              Documenta gabinetes de telecomunicaciones por unidades U, mapea conexiones
              bidireccionales intra/inter-rack, registra puntos flotantes o equipos externos
              (cámaras, APs) y genera informes técnicos PDF.
            </p>

            <div className="flex flex-wrap gap-2">
              <span
                className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-md border"
                style={{ borderColor: 'var(--line)', color: 'var(--ink)' }}
              >
                <Layers className="w-3.5 h-3.5" style={{ color: 'var(--blue)' }} />
                Elevación 6U–42U
              </span>
              <span
                className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-md border"
                style={{ borderColor: 'var(--line)', color: 'var(--ink)' }}
              >
                <Cable className="w-3.5 h-3.5" style={{ color: 'var(--blue)' }} />
                Mapeo + Flotantes
              </span>
            </div>
          </div>

          <div className="pt-2 border-t flex items-center justify-between gap-2" style={{ borderColor: 'var(--line)' }}>
            <span className="text-xs" style={{ color: 'var(--muted)' }}>
              Acceso: Admin y Técnico
            </span>
            <button
              type="button"
              onClick={() => onOpenTool('rackmap')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <span>Abrir RackMap</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </article>

        {/* Tarjeta informativa extensible */}
        <article
          className="rounded-xl p-5 flex flex-col justify-between gap-4 border border-dashed"
          style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
        >
          <div className="flex flex-col gap-2">
            <span
              className="text-[11px] font-semibold uppercase tracking-wide"
              style={{ color: 'var(--muted)' }}
            >
              Hub Modular SERTIAPP
            </span>
            <h2 className="text-base font-bold" style={{ color: 'var(--ink)' }}>
              Próximas Utilidades Técnicas
            </h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--muted)' }}>
              Este espacio centralizará calculadoras de red, listas de chequeo de sitio,
              diagnóstico de enlaces y nuevas microapps operativas para el equipo de campo.
            </p>
          </div>
          <div className="text-xs" style={{ color: 'var(--muted)' }}>
            Módulo extensible · v1.0
          </div>
        </article>
      </div>
    </section>
  );
}
