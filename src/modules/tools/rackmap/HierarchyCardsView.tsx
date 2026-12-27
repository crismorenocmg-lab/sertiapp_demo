import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Building2,
  ChevronRight,
  Link2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Server,
  Trash2,
  X,
} from 'lucide-react';
import type { SessionUser } from '../../../core/storage/offline-session';
import { useToast } from '../../../core/ui/toast.context';
import { rackmapApi } from './rackmap.api';
import type {
  RackCompanyItem,
  RackLocationItem,
  SertiAppClientOption,
} from './rackmap.types';

interface HierarchyCardsViewProps {
  user: SessionUser;
  clients: SertiAppClientOption[];
  companies: RackCompanyItem[];
  locations: RackLocationItem[];
  selectedCompanyId: string;
  onSelectCompany: (id: string) => void;
  onSelectLocation: (id: string) => void;
  onClearCompany: () => void;
  onRefreshHierarchy: (prefer?: {
    companyId?: string;
    locationId?: string;
    rackId?: string;
  }) => Promise<void>;
}

type ModalMode =
  | { type: 'create-company' }
  | { type: 'edit-company'; company: RackCompanyItem }
  | { type: 'create-location' }
  | { type: 'edit-location'; location: RackLocationItem }
  | null;

export function HierarchyCardsView({
  user,
  clients,
  companies,
  locations,
  selectedCompanyId,
  onSelectCompany,
  onSelectLocation,
  onClearCompany,
  onRefreshHierarchy,
}: HierarchyCardsViewProps) {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<ModalMode>(null);
  const [saving, setSaving] = useState(false);

  // Company form
  const [companyName, setCompanyName] = useState('');
  const [companyClientId, setCompanyClientId] = useState('');
  const [companyNotes, setCompanyNotes] = useState('');

  // Location form
  const [locName, setLocName] = useState('');
  const [locAddress, setLocAddress] = useState('');
  const [locFloor, setLocFloor] = useState('');

  const selectedCompany = useMemo(
    () => companies.find((c) => c.id === selectedCompanyId) || null,
    [companies, selectedCompanyId],
  );

  const filteredCompanies = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.client?.name ?? '').toLowerCase().includes(q) ||
        (c.notes ?? '').toLowerCase().includes(q),
    );
  }, [companies, search]);

  const companyLocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return locations.filter(
      (l) =>
        l.companyId === selectedCompanyId &&
        (!q ||
          l.name.toLowerCase().includes(q) ||
          (l.floorOrRoom ?? '').toLowerCase().includes(q) ||
          (l.address ?? '').toLowerCase().includes(q)),
    );
  }, [locations, selectedCompanyId, search]);

  const openCreateCompany = () => {
    setCompanyName('');
    setCompanyClientId('');
    setCompanyNotes('');
    setModal({ type: 'create-company' });
  };

  const openEditCompany = (company: RackCompanyItem) => {
    setCompanyName(company.name);
    setCompanyClientId(company.clientId ?? '');
    setCompanyNotes(company.notes ?? '');
    setModal({ type: 'edit-company', company });
  };

  const openCreateLocation = () => {
    setLocName('');
    setLocAddress('');
    setLocFloor('');
    setModal({ type: 'create-location' });
  };

  const openEditLocation = (location: RackLocationItem) => {
    setLocName(location.name);
    setLocAddress(location.address ?? '');
    setLocFloor(location.floorOrRoom ?? '');
    setModal({ type: 'edit-location', location });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setSaving(true);
    try {
      if (modal.type === 'create-company') {
        const created = await rackmapApi.createCompany({
          name: companyName.trim(),
          clientId: companyClientId || null,
          notes: companyNotes.trim() || null,
        });
        showToast(`Empresa "${created.name}" creada`);
        setModal(null);
        await onRefreshHierarchy();
      } else if (modal.type === 'edit-company') {
        const updated = await rackmapApi.updateCompany(modal.company.id, {
          name: companyName.trim(),
          clientId: companyClientId || null,
          notes: companyNotes.trim() || null,
        });
        showToast(`Empresa "${updated.name}" actualizada`);
        setModal(null);
        await onRefreshHierarchy(selectedCompanyId ? { companyId: selectedCompanyId } : undefined);
      } else if (modal.type === 'create-location') {
        const created = await rackmapApi.createLocation({
          companyId: selectedCompanyId,
          name: locName.trim(),
          address: locAddress.trim() || null,
          floorOrRoom: locFloor.trim() || null,
        });
        showToast(`Ubicación "${created.name}" creada`);
        setModal(null);
        await onRefreshHierarchy({ companyId: selectedCompanyId });
      } else if (modal.type === 'edit-location') {
        const updated = await rackmapApi.updateLocation(modal.location.id, {
          name: locName.trim(),
          address: locAddress.trim() || null,
          floorOrRoom: locFloor.trim() || null,
        });
        showToast(`Ubicación "${updated.name}" actualizada`);
        setModal(null);
        await onRefreshHierarchy({ companyId: selectedCompanyId });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar el registro');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCompany = async (company: RackCompanyItem) => {
    if (!window.confirm(`¿Eliminar la empresa "${company.name}" y todas sus ubicaciones/racks?`)) {
      return;
    }
    try {
      await rackmapApi.deleteCompany(company.id);
      showToast('Empresa eliminada');
      await onRefreshHierarchy();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar la empresa');
    }
  };

  const handleDeleteLocation = async (location: RackLocationItem) => {
    if (!window.confirm(`¿Eliminar la ubicación "${location.name}" y todos sus racks?`)) {
      return;
    }
    try {
      await rackmapApi.deleteLocation(location.id);
      showToast('Ubicación eliminada');
      await onRefreshHierarchy({ companyId: selectedCompanyId });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar la ubicación');
    }
  };

  return (
    <section className="flex flex-col gap-5">
      {/* NIVEL 1: TARJETAS DE EMPRESAS */}
      {!selectedCompany ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold flex items-center gap-2">
                <Building2 className="w-5 h-5" style={{ color: 'var(--blue)' }} />
                <span>Empresas</span>
              </h1>
              <p className="text-sm mt-0.5" style={{ color: 'var(--muted)' }}>
                Selecciona una empresa para ver sus ubicaciones y racks, o crea una nueva empresa en
                campo.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateCompany}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold hover:opacity-90"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Empresa</span>
            </button>
          </div>

          <div className="relative max-w-md">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--muted)' }}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar empresa..."
              className="w-full rounded-lg border pl-9 pr-3 py-2 text-sm"
              style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--ink)' }}
            />
          </div>

          {filteredCompanies.length === 0 ? (
            <div
              className="rounded-xl border border-dashed p-10 text-center text-sm"
              style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--muted)' }}
            >
              No hay empresas registradas todavía. Usa <strong>+ Nueva Empresa</strong> para comenzar.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCompanies.map((company) => {
                const canDelete = user.role === 'ADMIN' || company.createdById === user.id;
                return (
                  <article
                    key={company.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSearch('');
                      onSelectCompany(company.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        setSearch('');
                        onSelectCompany(company.id);
                      }
                    }}
                    className="rounded-xl border p-4 flex flex-col justify-between gap-3 cursor-pointer transition-all hover:opacity-95"
                    style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                            style={{ background: 'var(--side-bg)', color: 'var(--accent)' }}
                          >
                            <Building2 className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <h2 className="font-bold text-base truncate">{company.name}</h2>
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-semibold"
                              style={{ color: company.client ? 'var(--green)' : 'var(--muted)' }}
                            >
                              <Link2 className="w-3 h-3" />
                              {company.client ? 'Cliente SERTIAPP' : 'Provisional'}
                            </span>
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEditCompany(company)}
                            title="Editar / Vincular"
                            className="p-1.5 rounded border hover:opacity-80"
                            style={{ borderColor: 'var(--line)', color: 'var(--ink)' }}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteCompany(company)}
                              title="Eliminar empresa"
                              className="p-1.5 rounded border hover:opacity-80"
                              style={{ borderColor: 'var(--line)', color: 'var(--red)' }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {company.notes && (
                        <p className="text-xs line-clamp-2" style={{ color: 'var(--muted)' }}>
                          {company.notes}
                        </p>
                      )}
                    </div>

                    <div
                      className="pt-2.5 border-t flex items-center justify-between text-xs"
                      style={{ borderColor: 'var(--line)' }}
                    >
                      <span className="font-mono" style={{ color: 'var(--muted)' }}>
                        {company._count?.locations ??
                          locations.filter((l) => l.companyId === company.id).length}{' '}
                        ubicaciones
                      </span>
                      <span
                        className="inline-flex items-center gap-1 font-semibold"
                        style={{ color: 'var(--blue)' }}
                      >
                        <span>Ver ubicaciones</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* NIVEL 2: TARJETAS DE UBICACIONES DENTRO DE LA EMPRESA */
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    onClearCompany();
                  }}
                  className="inline-flex items-center gap-1 hover:underline"
                  style={{ color: 'var(--blue)' }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Empresas</span>
                </button>
                <ChevronRight className="w-3.5 h-3.5" style={{ color: 'var(--muted)' }} />
                <span>{selectedCompany.name}</span>
              </div>
              <h1 className="text-xl font-bold flex items-center gap-2">
                <MapPin className="w-5 h-5" style={{ color: 'var(--green)' }} />
                <span>Ubicaciones de {selectedCompany.name}</span>
              </h1>
            </div>

            <button
              type="button"
              onClick={openCreateLocation}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold hover:opacity-90"
              style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Ubicación</span>
            </button>
          </div>

          <div className="relative max-w-md">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--muted)' }}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar sede, piso o cuarto técnico..."
              className="w-full rounded-lg border pl-9 pr-3 py-2 text-sm"
              style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--ink)' }}
            />
          </div>

          {companyLocations.length === 0 ? (
            <div
              className="rounded-xl border border-dashed p-10 text-center text-sm"
              style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--muted)' }}
            >
              Esta empresa aún no tiene ubicaciones. Usa <strong>+ Nueva Ubicación</strong> para
              crear una sede o cuarto técnico.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {companyLocations.map((loc) => {
                const canDelete =
                  user.role === 'ADMIN' || selectedCompany.createdById === user.id;
                return (
                  <article
                    key={loc.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectLocation(loc.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') onSelectLocation(loc.id);
                    }}
                    className="rounded-xl border p-4 flex flex-col justify-between gap-3 cursor-pointer transition-all hover:opacity-95"
                    style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                            style={{ background: 'rgba(46, 158, 107, 0.14)', color: 'var(--green)' }}
                          >
                            <MapPin className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <h2 className="font-bold text-base truncate">{loc.name}</h2>
                            {loc.floorOrRoom && (
                              <span className="text-xs block truncate" style={{ color: 'var(--muted)' }}>
                                {loc.floorOrRoom}
                              </span>
                            )}
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEditLocation(loc)}
                            title="Editar ubicación"
                            className="p-1.5 rounded border hover:opacity-80"
                            style={{ borderColor: 'var(--line)', color: 'var(--ink)' }}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteLocation(loc)}
                              title="Eliminar ubicación"
                              className="p-1.5 rounded border hover:opacity-80"
                              style={{ borderColor: 'var(--line)', color: 'var(--red)' }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {loc.address && (
                        <p className="text-xs truncate" style={{ color: 'var(--muted)' }}>
                          {loc.address}
                        </p>
                      )}
                    </div>

                    <div
                      className="pt-2.5 border-t flex items-center justify-between text-xs"
                      style={{ borderColor: 'var(--line)' }}
                    >
                      <span className="inline-flex items-center gap-1 font-mono" style={{ color: 'var(--muted)' }}>
                        <Server className="w-3.5 h-3.5" />
                        {loc._count?.racks ?? 0} racks
                      </span>
                      <span
                        className="inline-flex items-center gap-1 font-semibold"
                        style={{ color: 'var(--blue)' }}
                      >
                        <span>Abrir racks</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* MODAL CRUD EMPRESA / UBICACIÓN */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(10, 20, 26, 0.72)' }}
        >
          <div
            className="w-full max-w-md rounded-xl border p-5 flex flex-col gap-4"
            style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--ink)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {modal.type === 'create-company' && 'Nueva Empresa'}
                {modal.type === 'edit-company' && 'Editar / Vincular Empresa'}
                {modal.type === 'create-location' && 'Nueva Ubicación'}
                {modal.type === 'edit-location' && 'Editar Ubicación'}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Cerrar"
                className="p-1 rounded hover:opacity-75"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3">
              {(modal.type === 'create-company' || modal.type === 'edit-company') && (
                <>
                  <label className="flex flex-col gap-1 text-xs font-semibold">
                    <span>Nombre de la empresa *</span>
                    <input
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Ej. SMI / Clínica Central"
                      className="rounded-md border px-3 py-2 text-sm font-normal"
                      style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold">
                    <span>Vincular a Cliente SERTIAPP (opcional)</span>
                    <select
                      value={companyClientId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCompanyClientId(val);
                        if (!companyName.trim() && val) {
                          const found = clients.find((cl) => cl.id === val);
                          if (found) setCompanyName(found.name);
                        }
                      }}
                      className="rounded-md border px-3 py-2 text-sm font-normal"
                      style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                    >
                      <option value="">— Dejar como empresa provisional —</option>
                      {clients.map((cl) => (
                        <option key={cl.id} value={cl.id}>
                          {cl.name}
                          {cl.taxId ? ` (${cl.taxId})` : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold">
                    <span>Notas</span>
                    <textarea
                      rows={2}
                      value={companyNotes}
                      onChange={(e) => setCompanyNotes(e.target.value)}
                      className="rounded-md border px-3 py-2 text-sm font-normal"
                      style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                    />
                  </label>
                </>
              )}

              {(modal.type === 'create-location' || modal.type === 'edit-location') && (
                <>
                  <label className="flex flex-col gap-1 text-xs font-semibold">
                    <span>Nombre de la sede / ubicación *</span>
                    <input
                      required
                      value={locName}
                      onChange={(e) => setLocName(e.target.value)}
                      placeholder="Ej. Apropet / Sede Principal"
                      className="rounded-md border px-3 py-2 text-sm font-normal"
                      style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold">
                    <span>Piso / Cuarto técnico</span>
                    <input
                      value={locFloor}
                      onChange={(e) => setLocFloor(e.target.value)}
                      placeholder="Ej. Fábrica · IDF Norte"
                      className="rounded-md border px-3 py-2 text-sm font-normal"
                      style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold">
                    <span>Dirección</span>
                    <input
                      value={locAddress}
                      onChange={(e) => setLocAddress(e.target.value)}
                      placeholder="Dirección física opcional"
                      className="rounded-md border px-3 py-2 text-sm font-normal"
                      style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                    />
                  </label>
                </>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModal(null)}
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
    </section>
  );
}
