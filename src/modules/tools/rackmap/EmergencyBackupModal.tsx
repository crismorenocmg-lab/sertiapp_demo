import { useState, type ChangeEvent } from 'react';
import { CloudOff, Download, RefreshCw, ShieldAlert, Upload, X } from 'lucide-react';
import { useToast } from '../../../core/ui/toast.context';
import {
  buildEmergencyBackupBundle,
  importEmergencyBackupBundle,
} from './rackmap.offline';

interface EmergencyBackupModalProps {
  pendingOpsCount: number;
  isOnline: boolean;
  onSyncNow: () => Promise<void>;
  onImported: () => Promise<void>;
  onClose: () => void;
}

export function EmergencyBackupModal({
  pendingOpsCount,
  isOnline,
  onSyncNow,
  onImported,
  onClose,
}: EmergencyBackupModalProps) {
  const { showToast } = useToast();
  const [syncing, setSyncing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onSyncNow();
    } finally {
      setSyncing(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const bundle = await buildEmergencyBackupBundle();
      const text = JSON.stringify(bundle, null, 2);
      const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateTag = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      a.href = url;
      a.download = `rackmap_emergencia_${dateTag}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Respaldo de emergencia descargado en el dispositivo');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo exportar el respaldo');
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      await importEmergencyBackupBundle(text);
      showToast('Respaldo importado en caché local');
      await onImported();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al importar el archivo JSON');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(10, 20, 26, 0.78)' }}
    >
      <div
        className="w-full max-w-lg rounded-xl border p-5 flex flex-col gap-4"
        style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--ink)' }}
      >
        <div
          className="flex items-center justify-between gap-2 pb-3 border-b"
          style={{ borderColor: 'var(--line)' }}
        >
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5" style={{ color: 'var(--accent)' }} />
            <div>
              <h3 className="text-base font-bold">Respaldo de Emergencia y Sincronización</h3>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                Protección ante fallas de internet o datos móviles en cuartos técnicos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar respaldo"
            className="p-1 rounded hover:opacity-75"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Estado de Cola Offline */}
        <div
          className="rounded-lg border p-3.5 flex flex-wrap items-center justify-between gap-3"
          style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
        >
          <div className="flex items-center gap-2.5">
            <CloudOff
              className="w-4 h-4 shrink-0"
              style={{ color: pendingOpsCount > 0 ? 'var(--accent)' : 'var(--green)' }}
            />
            <div>
              <div className="text-sm font-bold">
                {pendingOpsCount > 0
                  ? `${pendingOpsCount} cambio(s) pendientes por sincronizar`
                  : 'Todo sincronizado con el servidor'}
              </div>
              <div className="text-xs" style={{ color: 'var(--muted)' }}>
                Estado de red: {isOnline ? 'En línea' : 'Sin conexión (guardando en IndexedDB)'}
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={syncing || pendingOpsCount === 0}
            onClick={() => void handleSync()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold disabled:opacity-40"
            style={{ background: 'var(--blue)', color: '#FFFFFF' }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Sincronizando...' : 'Sincronizar ahora'}</span>
          </button>
        </div>

        {/* Exportar / Importar JSON */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="rounded-lg border p-4 text-left flex flex-col gap-1.5 hover:opacity-90"
            style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
          >
            <span className="inline-flex items-center gap-1.5 text-sm font-bold">
              <Download className="w-4 h-4" style={{ color: 'var(--green)' }} />
              <span>{exporting ? 'Exportando...' : 'Exportar Respaldo (.json)'}</span>
            </span>
            <span className="text-xs" style={{ color: 'var(--muted)' }}>
              Descarga todas las empresas, racks, equipos y cambios pendientes a tu celular o PC.
            </span>
          </button>

          <label
            className="rounded-lg border p-4 text-left flex flex-col gap-1.5 cursor-pointer hover:opacity-90"
            style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
          >
            <span className="inline-flex items-center gap-1.5 text-sm font-bold">
              <Upload className="w-4 h-4" style={{ color: 'var(--blue)' }} />
              <span>{importing ? 'Importando...' : 'Restaurar desde (.json)'}</span>
            </span>
            <span className="text-xs" style={{ color: 'var(--muted)' }}>
              Carga un archivo de emergencia guardado previamente para verlo de inmediato offline.
            </span>
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void handleImport(e)}
            />
          </label>
        </div>
      </div>
    </div>
  );
}
