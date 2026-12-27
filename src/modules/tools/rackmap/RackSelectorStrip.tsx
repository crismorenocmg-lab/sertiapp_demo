import { Server } from 'lucide-react';
import type { RackStatus, RackSummaryItem } from './rackmap.types';

interface RackSelectorStripProps {
  racks: RackSummaryItem[];
  selectedRackId: string;
  onSelectRack: (id: string) => void;
}

function getBadgeColor(status: RackStatus): string {
  if (status === 'COMPLETADO') return 'var(--green)';
  if (status === 'EN_PROCESO') return 'var(--blue)';
  return 'var(--red)';
}

export function RackSelectorStrip({
  racks,
  selectedRackId,
  onSelectRack,
}: RackSelectorStripProps) {
  if (racks.length === 0) return null;

  return (
    <div
      className="no-print rounded-lg border p-2.5 flex flex-col gap-2"
      style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
    >
      <div className="flex items-center justify-between px-1">
        <span
          className="text-[11px] font-bold uppercase tracking-wide flex items-center gap-1.5"
          style={{ color: 'var(--muted)' }}
        >
          <Server className="w-3.5 h-3.5" />
          <span>Cambiar Rack de la Ubicación ({racks.length})</span>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {racks.map((r) => {
          const isSelected = r.id === selectedRackId;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => onSelectRack(r.id)}
              className="rounded-lg border px-3 py-2 text-left flex items-center justify-between gap-2 transition-all"
              style={{
                background: isSelected ? 'rgba(255, 201, 60, 0.12)' : 'var(--bg)',
                borderColor: isSelected ? 'var(--accent)' : 'var(--line)',
                boxShadow: isSelected ? '0 0 0 1px var(--accent)' : undefined,
              }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded"
                    style={{ background: 'var(--side-bg)', color: 'var(--side-ink)' }}
                  >
                    {r.code}
                  </span>
                  <span className="font-bold text-xs truncate">{r.name}</span>
                </div>
                <div className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--muted)' }}>
                  {r.totalU}U · {r._count?.devices ?? 0} equipos
                </div>
              </div>

              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                title={r.status}
                style={{ background: getBadgeColor(r.status) }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
