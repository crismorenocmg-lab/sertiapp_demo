import { useEffect, useState } from 'react';
import { Clock, RotateCcw, Trash2, X } from 'lucide-react';
import { useToast } from '../../../core/ui/toast.context';
import { rackmapApi } from './rackmap.api';
import type { RackMapTrashResponse } from './rackmap.types';

interface TrashRecoveryModalProps {
  locationId?: string;
  onClose: () => void;
  onRestored: () => Promise<void>;
}

function formatRemainingHours(deletedAtIso: string): string {
  const deletedMs = new Date(deletedAtIso).getTime();
  const expiresMs = deletedMs + 24 * 60 * 60 * 1000;
  const diffMs = Math.max(0, expiresMs - Date.now());
  const hours = Math.floor(diffMs / (60 * 60 * 1000));
  const mins = Math.floor((diffMs % (60 * 60 * 1000)) / (60 * 1000));
  return `${hours}h ${mins}m restantes`;
}

export function TrashRecoveryModal({
  locationId,
  onClose,
  onRestored,
}: TrashRecoveryModalProps) {
  const { showToast } = useToast();
  const [trash, setTrash] = useState<RackMapTrashResponse>({ racks: [], devices: [] });
  const [loading, setLoading] = useState(true);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const loadTrash = async () => {
    setLoading(true);
    try {
      const data = await rackmapApi.listTrash(locationId);
      setTrash(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo cargar la papelera');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTrash();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationId]);

  const handleRestoreRack = async (id: string, code: string) => {
    setRestoringId(id);
    try {
      await rackmapApi.restoreRack(id);
      showToast(`Rack ${code} restaurado correctamente`);
      await loadTrash();
      await onRestored();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo restaurar el rack');
    } finally {
      setRestoringId(null);
    }
  };

  const handleRestoreDevice = async (id: string, label: string) => {
    setRestoringId(id);
    try {
      await rackmapApi.restoreDevice(id);
      showToast(`Equipo ${label} restaurado correctamente`);
      await loadTrash();
      await onRestored();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo restaurar el equipo');
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(10, 20, 26, 0.78)' }}
    >
      <div
        className="w-full max-w-2xl rounded-xl border p-5 flex flex-col gap-4 max-h-[88vh] overflow-y-auto"
        style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--ink)' }}
      >
        <div
          className="flex items-center justify-between gap-2 pb-3 border-b"
          style={{ borderColor: 'var(--line)' }}
        >
          <div className="flex items-center gap-2">
            <Trash2 className="w-4 h-4" style={{ color: 'var(--blue)' }} />
            <div>
              <h3 className="text-base font-bold">Papelera de Recuperación (24 horas)</h3>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Racks y equipos eliminados recientemente que aún pueden restaurarse.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar papelera"
            className="p-1 rounded hover:opacity-75"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="py-8 text-center text-sm" style={{ color: 'var(--muted)' }}>
            Consultando papelera...
          </div>
        ) : trash.racks.length === 0 && trash.devices.length === 0 ? (
          <div className="py-8 text-center text-sm" style={{ color: 'var(--muted)' }}>
            No hay racks ni equipos eliminados en las últimas 24 horas.
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {trash.racks.length > 0 && (
              <div className="flex flex-col gap-2">
                <h4 className="text-xs font-bold uppercase" style={{ color: 'var(--muted)' }}>
                  Racks Eliminados ({trash.racks.length})
                </h4>
                {trash.racks.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-lg border p-3 flex flex-wrap items-center justify-between gap-2"
                    style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                  >
                    <div>
                      <div className="font-bold text-sm">
                        <span className="font-mono">{r.code}</span> · {r.name} ({r.totalU}U)
                      </div>
                      <div
                        className="text-xs flex items-center gap-1.5 mt-0.5"
                        style={{ color: 'var(--muted)' }}
                      >
                        <Clock className="w-3 h-3" />
                        <span>{formatRemainingHours(r.deletedAt)}</span>
                        <span>· {r._count?.devices ?? 0} equipos</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={restoringId === r.id}
                      onClick={() => void handleRestoreRack(r.id, r.code)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50"
                      style={{ background: 'var(--green)', color: '#FFFFFF' }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{restoringId === r.id ? 'Restaurando...' : 'Restaurar Rack'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {trash.devices.length > 0 && (
              <div className="flex flex-col gap-2">
                <h4 className="text-xs font-bold uppercase" style={{ color: 'var(--muted)' }}>
                  Equipos Eliminados ({trash.devices.length})
                </h4>
                {trash.devices.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-lg border p-3 flex flex-wrap items-center justify-between gap-2"
                    style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                  >
                    <div>
                      <div className="font-bold text-sm">
                        <span className="font-mono">{d.label}</span> · {d.brand} {d.model} (U
                        {String(d.uStart).padStart(2, '0')})
                      </div>
                      <div
                        className="text-xs flex items-center gap-1.5 mt-0.5"
                        style={{ color: 'var(--muted)' }}
                      >
                        <Clock className="w-3 h-3" />
                        <span>{formatRemainingHours(d.deletedAt)}</span>
                        {d.rack && <span>· Rack {d.rack.code}</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={restoringId === d.id}
                      onClick={() => void handleRestoreDevice(d.id, d.label)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-50"
                      style={{ background: 'var(--green)', color: '#FFFFFF' }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{restoringId === d.id ? 'Restaurando...' : 'Restaurar Equipo'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
