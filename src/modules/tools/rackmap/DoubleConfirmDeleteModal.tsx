import { useState, type FormEvent } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

interface DoubleConfirmDeleteModalProps {
  entityType: 'Rack' | 'Equipo';
  itemName: string;
  confirmCode: string;
  impactSummary: string;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function DoubleConfirmDeleteModal({
  entityType,
  itemName,
  confirmCode,
  impactSummary,
  onCancel,
  onConfirm,
}: DoubleConfirmDeleteModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [typedCode, setTypedCode] = useState('');
  const [deleting, setDeleting] = useState(false);

  const normalizedExpected = confirmCode.trim().toUpperCase();
  const isCodeMatch = typedCode.trim().toUpperCase() === normalizedExpected;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isCodeMatch) return;
    setDeleting(true);
    try {
      await onConfirm();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(10, 20, 26, 0.78)' }}
    >
      <div
        className="w-full max-w-md rounded-xl border p-5 flex flex-col gap-4"
        style={{ background: 'var(--surface)', borderColor: 'var(--red)', color: 'var(--ink)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ background: 'rgba(214, 69, 69, 0.16)', color: 'var(--red)' }}
            >
              <AlertTriangle className="w-4 h-4" />
            </span>
            <h3 className="text-base font-bold">
              Eliminar {entityType} · Paso {step} de 2
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancelar eliminación"
            className="p-1 rounded hover:opacity-75"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {step === 1 ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm">
              Estás a punto de eliminar el {entityType.toLowerCase()}{' '}
              <strong className="font-mono">{itemName}</strong>.
            </p>
            <div
              className="rounded-lg border p-3 text-xs"
              style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--muted)' }}
            >
              <div>{impactSummary}</div>
              <div className="mt-1.5 font-semibold" style={{ color: 'var(--green)' }}>
                Podrás recuperarlo desde la Papelera durante las próximas 24 horas si fue un error.
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-lg border text-xs font-semibold"
                style={{ borderColor: 'var(--line)' }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2 rounded-lg text-xs font-semibold"
                style={{ background: 'var(--red)', color: '#FFFFFF' }}
              >
                Continuar (Confirmación 2/2)
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3">
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Para confirmar, escribe exactamente{' '}
              <strong className="font-mono" style={{ color: 'var(--ink)' }}>
                {confirmCode}
              </strong>
              :
            </p>
            <input
              autoFocus
              required
              value={typedCode}
              onChange={(e) => setTypedCode(e.target.value)}
              placeholder={confirmCode}
              className="w-full rounded-md border px-3 py-2 text-sm font-mono"
              style={{ background: 'var(--bg)', borderColor: 'var(--line)', color: 'var(--ink)' }}
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-3 py-2 rounded-lg border text-xs font-semibold"
                style={{ borderColor: 'var(--line)' }}
              >
                Atrás
              </button>
              <button
                type="submit"
                disabled={!isCodeMatch || deleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-40"
                style={{ background: 'var(--red)', color: '#FFFFFF' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deleting ? 'Eliminando...' : 'Confirmar Eliminación'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
