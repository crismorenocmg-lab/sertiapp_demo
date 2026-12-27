import { useState, type FormEvent } from 'react';
import { Edit3, Plus, UserCheck, UserX, X } from 'lucide-react';
import { ApiError } from '../../../core/api/http-client';
import { useToast } from '../../../core/ui/toast.context';
import { calendarApi } from '../calendar.service';
import type { TemporaryTechnicianItem } from '../calendar.types';

interface TemporaryTechniciansModalProps {
  technicians: TemporaryTechnicianItem[];
  onClose: () => void;
  onChanged: () => Promise<void>;
}

interface FormState {
  fullName: string;
  phone: string;
  documentId: string;
  contractorCompany: string;
  specialty: string;
  notes: string;
}

const EMPTY_FORM: FormState = {
  fullName: '',
  phone: '',
  documentId: '',
  contractorCompany: '',
  specialty: '',
  notes: '',
};

export function TemporaryTechniciansModal({
  technicians,
  onClose,
  onChanged,
}: TemporaryTechniciansModalProps) {
  const { showToast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const startEdit = (tech: TemporaryTechnicianItem) => {
    setEditingId(tech.id);
    setForm({
      fullName: tech.fullName,
      phone: tech.phone || '',
      documentId: tech.documentId || '',
      contractorCompany: tech.contractorCompany || '',
      specialty: tech.specialty || '',
      notes: tech.notes || '',
    });
    setErrorMsg(null);
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      setErrorMsg('El nombre completo es obligatorio.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim() || null,
        documentId: form.documentId.trim() || null,
        contractorCompany: form.contractorCompany.trim() || null,
        specialty: form.specialty.trim() || null,
        notes: form.notes.trim() || null,
      };

      if (editingId) {
        await calendarApi.updateTemporaryTechnician(editingId, payload);
        showToast('Técnico temporal actualizado');
      } else {
        await calendarApi.createTemporaryTechnician(payload);
        showToast('Técnico temporal registrado');
      }

      resetForm();
      await onChanged();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError
          ? error.message
          : 'No se pudo guardar el técnico temporal.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (tech: TemporaryTechnicianItem) => {
    try {
      await calendarApi.updateTemporaryTechnician(tech.id, {
        isActive: !tech.isActive,
      });
      showToast(tech.isActive ? 'Técnico temporal desactivado' : 'Técnico temporal reactivado');
      await onChanged();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError
          ? error.message
          : 'No se pudo cambiar el estado del técnico temporal.',
      );
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Gestionar técnicos temporales"
    >
      <div className="modal-box" style={{ maxWidth: '680px' }}>
        <div className="modal-head">
          <div>
            <h2 className="text-lg font-bold">Técnicos temporales</h2>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Registra contratistas o apoyos sin cuenta de acceso para llevar control de sus horas y actividades.
            </p>
          </div>
          <button type="button" onClick={onClose} className="btn-icon" aria-label="Cerrar">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="modal-body space-y-5">
          {errorMsg && <div className="banner error text-sm">{errorMsg}</div>}

          <form onSubmit={(e) => void handleSubmit(e)} className="panel form-grid" style={{ background: 'var(--bg)' }}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {editingId ? 'Editar técnico temporal' : 'Nuevo técnico temporal'}
              </h3>
              {editingId && (
                <button type="button" onClick={resetForm} className="btn ghost sm">
                  Cancelar edición
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="field-label">
                <span>Nombre completo *</span>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="Ej: Carlos Méndez"
                  className="field-input"
                />
              </label>
              <label className="field-label">
                <span>Empresa / Contratista</span>
                <input
                  type="text"
                  value={form.contractorCompany}
                  onChange={(e) => setForm((p) => ({ ...p, contractorCompany: e.target.value }))}
                  placeholder="Ej: Redes Andino SAS"
                  className="field-input"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="field-label">
                <span>Teléfono</span>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+57 300..."
                  className="field-input"
                />
              </label>
              <label className="field-label">
                <span>Documento</span>
                <input
                  type="text"
                  value={form.documentId}
                  onChange={(e) => setForm((p) => ({ ...p, documentId: e.target.value }))}
                  placeholder="Cédula / NIT"
                  className="field-input"
                />
              </label>
              <label className="field-label">
                <span>Especialidad</span>
                <input
                  type="text"
                  value={form.specialty}
                  onChange={(e) => setForm((p) => ({ ...p, specialty: e.target.value }))}
                  placeholder="Ej: Cableado / Fibra"
                  className="field-input"
                />
              </label>
            </div>

            <label className="field-label">
              <span>Notas</span>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Disponibilidad, tarifa u observaciones..."
                className="field-input"
              />
            </label>

            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="btn sm">
                <Plus className="w-4 h-4" />
                {saving
                  ? 'Guardando...'
                  : editingId
                    ? 'Guardar cambios'
                    : 'Agregar técnico temporal'}
              </button>
            </div>
          </form>

          <div className="space-y-2">
            <h3 className="text-sm font-bold">
              Registrados ({technicians.length})
            </h3>

            {technicians.length === 0 ? (
              <p className="empty-msg">Aún no hay técnicos temporales registrados.</p>
            ) : (
              <div className="space-y-2">
                {technicians.map((tech) => (
                  <div
                    key={tech.id}
                    className="panel flex flex-wrap items-center justify-between gap-2"
                    style={{
                      padding: '10px 12px',
                      opacity: tech.isActive ? 1 : 0.65,
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm">{tech.fullName}</span>
                        <span className={`tag ${tech.isActive ? 'hecho' : ''}`} style={{ fontSize: '11px' }}>
                          {tech.isActive ? 'Activo' : 'Inactivo'}
                        </span>
                        {tech.contractorCompany && (
                          <span className="tag blue" style={{ fontSize: '11px' }}>
                            {tech.contractorCompany}
                          </span>
                        )}
                      </div>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                        {[tech.specialty, tech.phone, tech.documentId].filter(Boolean).join(' · ') ||
                          'Sin datos adicionales'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(tech)}
                        className="btn ghost sm"
                        title="Editar"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(tech)}
                        className="btn ghost sm"
                        title={tech.isActive ? 'Desactivar' : 'Reactivar'}
                      >
                        {tech.isActive ? (
                          <UserX className="w-3.5 h-3.5" />
                        ) : (
                          <UserCheck className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
