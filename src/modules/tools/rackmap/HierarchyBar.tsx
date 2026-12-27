import { useState, type FormEvent } from 'react';
import { Building2, ChevronRight, MapPin, Server, X } from 'lucide-react';
import { useToast } from '../../../core/ui/toast.context';
import { rackmapApi } from './rackmap.api';
import type { RackCompanyItem, RackLocationItem, RackStatus } from './rackmap.types';

interface HierarchyBarProps {
  company: RackCompanyItem;
  location: RackLocationItem;
  onGoCompanies: () => void;
  onGoLocations: () => void;
  onRackCreated: (rackId: string) => Promise<void>;
}

export function HierarchyBar({
  company,
  location,
  onGoCompanies,
  onGoLocations,
  onRackCreated,
}: HierarchyBarProps) {
  const { showToast } = useToast();
  const [showCreateRack, setShowCreateRack] = useState(false);
  const [saving, setSaving] = useState(false);

  const [rackCode, setRackCode] = useState('');
  const [rackName, setRackName] = useState('');
  const [rackTotalU, setRackTotalU] = useState(42);
  const [rackStatus, setRackStatus] = useState<RackStatus>('PENDIENTE');

  const handleCreateRack = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await rackmapApi.createRack({
        locationId: location.id,
        code: rackCode.trim().toUpperCase(),
        name: rackName.trim(),
        totalU: Number(rackTotalU),
        status: rackStatus,
      });
      showToast(`Rack ${created.code} creado`);
      setShowCreateRack(false);
      setRackCode('');
      setRackName('');
      await onRackCreated(created.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo crear el rack');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div
        className="rounded-lg border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3"
        style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
      >
        <nav aria-label="Ruta de ubicación" className="flex flex-wrap items-center gap-1.5 text-sm">
          <button
            type="button"
            onClick={onGoCompanies}
            className="inline-flex items-center gap-1 font-semibold hover:underline"
            style={{ color: 'var(--blue)' }}
          >
            <Building2 className="w-4 h-4" />
            <span>Empresas</span>
          </button>
          <ChevronRight className="w-4 h-4" style={{ color: 'var(--muted)' }} />
          <button
            type="button"
            onClick={onGoLocations}
            className="font-semibold hover:underline"
            style={{ color: 'var(--blue)' }}
          >
            {company.name}
          </button>
          <ChevronRight className="w-4 h-4" style={{ color: 'var(--muted)' }} />
          <span className="inline-flex items-center gap-1 font-bold" style={{ color: 'var(--ink)' }}>
            <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--green)' }} />
            <span>
              {location.name}
              {location.floorOrRoom ? ` · ${location.floorOrRoom}` : ''}
            </span>
          </span>
        </nav>

        <button
          type="button"
          onClick={() => setShowCreateRack(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold hover:opacity-90"
          style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
        >
          <Server className="w-3.5 h-3.5" />
          <span>Nuevo Rack</span>
        </button>
      </div>

      {showCreateRack && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(10, 20, 26, 0.72)' }}
        >
          <div
            className="w-full max-w-md rounded-xl border p-5 flex flex-col gap-4"
            style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--ink)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Nuevo Rack en {location.name}</h3>
              <button
                type="button"
                onClick={() => setShowCreateRack(false)}
                aria-label="Cerrar"
                className="p-1 rounded hover:opacity-75"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateRack(e)} className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold">
                  <span>Código *</span>
                  <input
                    required
                    value={rackCode}
                    onChange={(e) => setRackCode(e.target.value)}
                    placeholder="RK-01"
                    className="rounded-md border px-3 py-2 text-sm font-mono font-normal"
                    style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold">
                  <span>Unidades U *</span>
                  <select
                    value={rackTotalU}
                    onChange={(e) => setRackTotalU(Number(e.target.value))}
                    className="rounded-md border px-3 py-2 text-sm font-normal"
                    style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                  >
                    <option value={6}>6U (Mural)</option>
                    <option value={12}>12U</option>
                    <option value={18}>18U</option>
                    <option value={24}>24U</option>
                    <option value={42}>42U (Piso)</option>
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Nombre del gabinete *</span>
                <input
                  required
                  value={rackName}
                  onChange={(e) => setRackName(e.target.value)}
                  placeholder="Ej. MDF Principal"
                  className="rounded-md border px-3 py-2 text-sm font-normal"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Estado inicial</span>
                <select
                  value={rackStatus}
                  onChange={(e) => setRackStatus(e.target.value as RackStatus)}
                  className="rounded-md border px-3 py-2 text-sm font-normal"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  <option value="PENDIENTE">Pendiente</option>
                  <option value="EN_PROCESO">En Proceso</option>
                  <option value="COMPLETADO">Completado</option>
                </select>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateRack(false)}
                  className="px-4 py-2 rounded-lg border text-sm font-medium"
                  style={{ borderColor: 'var(--line)' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {saving ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
