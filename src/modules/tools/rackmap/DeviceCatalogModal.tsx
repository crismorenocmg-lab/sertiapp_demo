import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, Layers, Plus, Search, Sliders, Trash2, Wrench, X } from 'lucide-react';
import { useToast } from '../../../core/ui/toast.context';
import { DeviceSvgRenderer, type DeviceSvgView } from './DeviceSvgRenderer';
import {
  NETBOX_CATALOG_INDEX,
  buildDeviceSpecFromBlocks,
  buildNetboxSpec,
  findNextAvailableU,
  type ManualBlockInput,
} from './netboxCatalog';
import { rackmapApi } from './rackmap.api';
import type {
  DeviceTemplateItem,
  DeviceTemplateSpec,
  RackDetailItem,
  RackPortType,
} from './rackmap.types';

interface DeviceCatalogModalProps {
  rack: RackDetailItem;
  templates: DeviceTemplateItem[];
  onClose: () => void;
  onDeviceAdded: () => Promise<void>;
}

type CatalogLayer = 'search' | 'preview' | 'builder';

interface SelectedCandidate {
  templateId: string | null;
  sourceLabel: string;
  spec: DeviceTemplateSpec;
}

export function DeviceCatalogModal({
  rack,
  templates,
  onClose,
  onDeviceAdded,
}: DeviceCatalogModalProps) {
  const { showToast } = useToast();

  const [layer, setLayer] = useState<CatalogLayer>('search');
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [saving, setSaving] = useState(false);

  // Capa 2: Vista previa + datos de instancia
  const [candidate, setCandidate] = useState<SelectedCandidate | null>(null);
  const [previewView, setPreviewView] = useState<DeviceSvgView>('rear');
  const [previewRackMount, setPreviewRackMount] = useState(false);
  const [instanceLabel, setInstanceLabel] = useState('');
  const [instanceUStart, setInstanceUStart] = useState(() =>
    findNextAvailableU(rack.devices, rack.totalU, 1),
  );
  const [instanceSerial, setInstanceSerial] = useState('');
  const [instanceIp, setInstanceIp] = useState('');

  // Capa 3: Constructor manual por bloques
  const [builderMfg, setBuilderMfg] = useState('Genérico');
  const [builderModel, setBuilderModel] = useState('Switch Personalizado');
  const [builderCat, setBuilderCat] = useState('Switch');
  const [builderUHeight, setBuilderUHeight] = useState(1);
  const [builderDesktop, setBuilderDesktop] = useState(false);
  const [builderTray, setBuilderTray] = useState(false);
  const [saveToCatalog, setSaveToCatalog] = useState(true);
  const [blocks, setBlocks] = useState<ManualBlockInput[]>([
    {
      id: 'grp-1',
      label: 'ETHERNET',
      type: 'RJ45_GE',
      count: 24,
      rows: 2,
      prefix: 'P',
      hasFrontLed: true,
    },
    {
      id: 'grp-2',
      label: 'UPLINKS SFP+',
      type: 'SFP',
      count: 4,
      rows: 2,
      prefix: 'SFP',
      hasFrontLed: true,
    },
  ]);

  const builderSpec = useMemo(
    () =>
      buildDeviceSpecFromBlocks({
        id: `${builderMfg}-${builderModel}`
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, ''),
        manufacturer: builderMfg,
        model: builderModel,
        category: builderCat,
        uHeight: builderUHeight,
        isDesktop: builderDesktop,
        rackMountTray: builderTray,
        blocks,
      }),
    [builderMfg, builderModel, builderCat, builderUHeight, builderDesktop, builderTray, blocks],
  );

  // Capa 1: Combinar plantillas BD + índice NetBox sin duplicar slugs obvios
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    const dbMatches = templates
      .filter(
        (t) =>
          (catFilter === 'ALL' || t.category === catFilter) &&
          (!q ||
            t.manufacturer.toLowerCase().includes(q) ||
            t.model.toLowerCase().includes(q) ||
            t.category.toLowerCase().includes(q)),
      )
      .map((t) => ({
        key: `db-${t.id}`,
        templateId: t.id as string | null,
        manufacturer: t.manufacturer,
        model: t.model,
        category: t.category,
        uHeight: t.uHeight,
        badge: t.status === 'APROBADA' ? 'Aprobada' : 'Pendiente',
        spec: t.specJson,
      }));

    const seenModels = new Set(dbMatches.map((m) => `${m.manufacturer}:${m.model}`.toLowerCase()));

    const nbMatches = NETBOX_CATALOG_INDEX.filter((n) => {
      if (catFilter !== 'ALL' && n.category !== catFilter) return false;
      if (seenModels.has(`${n.manufacturer}:${n.model}`.toLowerCase())) return false;
      if (!q) return true;
      return (
        n.manufacturer.toLowerCase().includes(q) ||
        n.model.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
      );
    }).map((n) => ({
      key: `nb-${n.slug}`,
      templateId: null as string | null,
      manufacturer: n.manufacturer,
      model: n.model,
      category: n.category,
      uHeight: n.uHeight,
      badge: 'NetBox',
      netboxEntry: n,
    }));

    return { dbMatches, nbMatches };
  }, [query, catFilter, templates]);

  const openPreview = (item: {
    templateId: string | null;
    badge: string;
    spec: DeviceTemplateSpec;
  }) => {
    setCandidate({
      templateId: item.templateId,
      sourceLabel: item.badge,
      spec: item.spec,
    });
    setPreviewView('rear');
    setPreviewRackMount(item.spec.rackMountTray);
    const prefix =
      item.spec.category === 'Firewall'
        ? 'FW'
        : item.spec.category === 'Módem / ONT'
          ? 'MDM'
          : item.spec.category === 'Router'
            ? 'RTR'
            : item.spec.category === 'Patch Panel'
              ? 'PP'
              : item.spec.category === 'ODF Fibra'
                ? 'ODF'
                : 'SW';
    setInstanceLabel(`${prefix}-${String(rack.devices.length + 1).padStart(2, '0')}`);
    setInstanceUStart(findNextAvailableU(rack.devices, rack.totalU, item.spec.uHeight));
    setInstanceSerial('');
    setInstanceIp('');
    setLayer('preview');
  };

  const openBuilderFromSpec = (spec?: DeviceTemplateSpec) => {
    if (spec) {
      setBuilderMfg(spec.manufacturer);
      setBuilderModel(spec.model);
      setBuilderCat(spec.category);
      setBuilderUHeight(spec.uHeight);
      setBuilderDesktop(spec.isDesktop);
      setBuilderTray(spec.rackMountTray);
      setBlocks(
        spec.portGroups.map((g, i) => ({
          id: g.id || `grp-${i + 1}`,
          label: g.label,
          type: g.ports[0]?.type ?? 'RJ45_GE',
          count: g.ports.length,
          rows: g.rows,
          prefix: g.ports[0]?.id.replace(/\d+$/, '') || 'P',
          hasFrontLed: g.ports.some((p) => p.hasFrontLed),
        })),
      );
    }
    setLayer('builder');
  };

  const handleApproveAndAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!candidate) return;
    setSaving(true);
    try {
      await rackmapApi.createDevice(rack.id, {
        templateId: candidate.templateId,
        label: instanceLabel.trim(),
        brand: candidate.spec.manufacturer,
        model: candidate.spec.model,
        category: candidate.spec.category,
        serial: instanceSerial.trim() || null,
        mgmtIp: instanceIp.trim() || null,
        uStart: Number(instanceUStart),
        uHeight: candidate.spec.uHeight,
        rackMountTray: previewRackMount,
        customSpecJson: candidate.templateId ? null : candidate.spec,
      });
      showToast(`Equipo ${instanceLabel.trim()} agregado en U${instanceUStart}`);
      await onDeviceAdded();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo agregar el equipo');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFromBuilder = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let createdTemplateId: string | null = null;
      if (saveToCatalog) {
        const slug = `${builderSpec.id}-${Date.now().toString(36)}`;
        const createdTpl = await rackmapApi.createTemplate({
          slug,
          manufacturer: builderSpec.manufacturer,
          model: builderSpec.model,
          category: builderSpec.category,
          uHeight: builderSpec.uHeight,
          isDesktop: builderSpec.isDesktop,
          rackMountTray: builderSpec.rackMountTray,
          source: 'CUSTOM',
          status: 'PENDIENTE',
          specJson: { ...builderSpec, id: slug },
        });
        createdTemplateId = createdTpl.id;
      }

      const defaultLabel = `${builderSpec.category.slice(0, 2).toUpperCase()}-${String(
        rack.devices.length + 1,
      ).padStart(2, '0')}`;
      await rackmapApi.createDevice(rack.id, {
        templateId: createdTemplateId,
        label: instanceLabel.trim() || defaultLabel,
        brand: builderSpec.manufacturer,
        model: builderSpec.model,
        category: builderSpec.category,
        serial: instanceSerial.trim() || null,
        mgmtIp: instanceIp.trim() || null,
        uStart: Number(instanceUStart),
        uHeight: builderSpec.uHeight,
        rackMountTray: builderTray,
        customSpecJson: createdTemplateId ? null : builderSpec,
      });
      showToast(`Equipo personalizado agregado al rack ${rack.code}`);
      await onDeviceAdded();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al guardar equipo personalizado');
    } finally {
      setSaving(false);
    }
  };

  const addBlock = () => {
    setBlocks((prev) => [
      ...prev,
      {
        id: `grp-${Date.now()}`,
        label: 'NUEVO GRUPO',
        type: 'RJ45_GE',
        count: 8,
        rows: 1,
        prefix: 'G',
        hasFrontLed: true,
      },
    ]);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      style={{ background: 'rgba(10, 20, 26, 0.78)' }}
    >
      <div
        className="w-full max-w-4xl rounded-xl border p-4 sm:p-5 flex flex-col gap-4 max-h-[92vh] overflow-y-auto"
        style={{ background: 'var(--surface)', borderColor: 'var(--line)', color: 'var(--ink)' }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-3 pb-3 border-b"
          style={{ borderColor: 'var(--line)' }}
        >
          <div className="flex items-center gap-2">
            {layer !== 'search' && (
              <button
                type="button"
                onClick={() => setLayer('search')}
                className="p-1.5 rounded-md border hover:opacity-80"
                style={{ borderColor: 'var(--line)' }}
                title="Volver al buscador"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div>
              <h2 className="text-base font-bold">
                {layer === 'search' && `Agregar Equipo a ${rack.code} · Catálogo Híbrido`}
                {layer === 'preview' && 'Vista Previa SVG y Aprobación'}
                {layer === 'builder' && 'Constructor Manual por Bloques'}
              </h2>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                {layer === 'search' && 'Capa 1: Plantillas propias aprobadas + índice NetBox offline'}
                {layer === 'preview' && 'Capa 2: Verifica puertos, vista frontal/trasera y bandeja 1U'}
                {layer === 'builder' && 'Capa 3: Arma cualquier dispositivo por bloques con SVG en vivo'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar catálogo"
            className="p-1.5 rounded-md hover:opacity-75"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* CAPA 1: BUSCADOR HÍBRIDO */}
        {layer === 'search' && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--muted)' }}
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar por marca, modelo o tipo (ej. FortiGate 60F, Cisco 9300, Patch Panel)..."
                  className="w-full rounded-lg border pl-9 pr-3 py-2 text-sm"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                />
              </div>
              <button
                type="button"
                onClick={() => openBuilderFromSpec()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Wrench className="w-4 h-4" />
                <span>Armar equipo a mano</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', 'Firewall', 'Switch', 'Router', 'Módem / ONT', 'Patch Panel', 'ODF Fibra'] as const).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCatFilter(cat)}
                    className="px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors"
                    style={
                      catFilter === cat
                        ? {
                            background: 'var(--accent)',
                            color: 'var(--accent-ink)',
                            borderColor: 'var(--accent)',
                          }
                        : {
                            background: 'var(--bg)',
                            color: 'var(--muted)',
                            borderColor: 'var(--line)',
                          }
                    }
                  >
                    {cat === 'ALL' ? 'Todos' : cat}
                  </button>
                ),
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[50vh] overflow-y-auto pr-1">
              {searchResults.dbMatches.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    openPreview({
                      templateId: item.templateId,
                      badge: item.badge,
                      spec: item.spec,
                    })
                  }
                  className="rounded-lg border p-3 text-left flex items-center justify-between gap-2 hover:opacity-90 transition-opacity"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">
                      {item.manufacturer} {item.model}
                    </div>
                    <div className="text-xs font-mono mt-0.5" style={{ color: 'var(--muted)' }}>
                      {item.category} · {item.uHeight}U
                    </div>
                  </div>
                  <span
                    className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                    style={{
                      background:
                        item.badge === 'Aprobada'
                          ? 'rgba(46, 158, 107, 0.16)'
                          : 'rgba(255, 201, 60, 0.2)',
                      color: item.badge === 'Aprobada' ? 'var(--green)' : 'var(--ink)',
                    }}
                  >
                    {item.badge}
                  </span>
                </button>
              ))}

              {searchResults.nbMatches.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    openPreview({
                      templateId: null,
                      badge: 'NetBox',
                      spec: buildNetboxSpec(item.netboxEntry),
                    })
                  }
                  className="rounded-lg border p-3 text-left flex items-center justify-between gap-2 hover:opacity-90 transition-opacity"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">
                      {item.manufacturer} {item.model}
                    </div>
                    <div className="text-xs font-mono mt-0.5" style={{ color: 'var(--muted)' }}>
                      {item.category} · {item.netboxEntry.rj45Count} RJ45 · {item.netboxEntry.sfpCount} SFP
                    </div>
                  </div>
                  <span
                    className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                    style={{ background: 'rgba(47, 111, 143, 0.16)', color: 'var(--blue)' }}
                  >
                    NetBox
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* CAPA 2: VISTA PREVIA Y APROBACIÓN */}
        {layer === 'preview' && candidate && (
          <form onSubmit={(e) => void handleApproveAndAdd(e)} className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border p-1 gap-1" style={{ borderColor: 'var(--line)', background: 'var(--bg)' }}>
                <button
                  type="button"
                  onClick={() => setPreviewView('rear')}
                  className="px-3 py-1 rounded text-xs font-semibold"
                  style={
                    previewView === 'rear'
                      ? { background: 'var(--side-bg)', color: 'var(--side-ink)' }
                      : { color: 'var(--muted)' }
                  }
                >
                  Vista Trasera (Puertos)
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewView('front')}
                  className="px-3 py-1 rounded text-xs font-semibold"
                  style={
                    previewView === 'front'
                      ? { background: 'var(--side-bg)', color: 'var(--side-ink)' }
                      : { color: 'var(--muted)' }
                  }
                >
                  Vista Frontal (LEDs)
                </button>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={previewRackMount}
                  onChange={(e) => setPreviewRackMount(e.target.checked)}
                />
                <span>Bandeja Rack 1U (19&quot;)</span>
              </label>
            </div>

            <div
              className="rounded-lg border p-3 overflow-x-auto"
              style={{ background: '#0b1420', borderColor: 'var(--line)' }}
            >
              <DeviceSvgRenderer
                spec={candidate.spec}
                portStates={{}}
                view={previewView}
                rackMount={previewRackMount}
                serial={instanceSerial || 'PREVIEW-SN'}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Etiqueta en Rack *</span>
                <input
                  required
                  value={instanceLabel}
                  onChange={(e) => setInstanceLabel(e.target.value)}
                  className="rounded-md border px-2.5 py-1.5 text-sm font-mono font-normal"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Unidad U inicio *</span>
                <input
                  type="number"
                  required
                  min={1}
                  max={rack.totalU}
                  value={instanceUStart}
                  onChange={(e) => setInstanceUStart(Number(e.target.value))}
                  className="rounded-md border px-2.5 py-1.5 text-sm font-mono font-normal"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Serial</span>
                <input
                  value={instanceSerial}
                  onChange={(e) => setInstanceSerial(e.target.value)}
                  placeholder="Opcional"
                  className="rounded-md border px-2.5 py-1.5 text-sm font-mono font-normal"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>IP Gestión</span>
                <input
                  value={instanceIp}
                  onChange={(e) => setInstanceIp(e.target.value)}
                  placeholder="10.20.1.x"
                  className="rounded-md border px-2.5 py-1.5 text-sm font-mono font-normal"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--line)' }}>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLayer('search')}
                  className="px-3 py-2 rounded-lg border text-xs font-semibold"
                  style={{ borderColor: 'var(--line)' }}
                >
                  Buscar otra opción
                </button>
                <button
                  type="button"
                  onClick={() => openBuilderFromSpec(candidate.spec)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border text-xs font-semibold"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Editar plantilla</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Check className="w-4 h-4" />
                <span>{saving ? 'Agregando...' : 'Aprobar y agregar al rack'}</span>
              </button>
            </div>
          </form>
        )}

        {/* CAPA 3: CONSTRUCTOR MANUAL POR BLOQUES */}
        {layer === 'builder' && (
          <form onSubmit={(e) => void handleSaveFromBuilder(e)} className="flex flex-col gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Fabricante *</span>
                <input
                  required
                  value={builderMfg}
                  onChange={(e) => setBuilderMfg(e.target.value)}
                  className="rounded-md border px-2.5 py-1.5 text-sm font-normal"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Modelo *</span>
                <input
                  required
                  value={builderModel}
                  onChange={(e) => setBuilderModel(e.target.value)}
                  className="rounded-md border px-2.5 py-1.5 text-sm font-normal"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Categoría</span>
                <select
                  value={builderCat}
                  onChange={(e) => setBuilderCat(e.target.value)}
                  className="rounded-md border px-2.5 py-1.5 text-sm font-normal"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  <option value="Switch">Switch</option>
                  <option value="Firewall">Firewall</option>
                  <option value="Router">Router</option>
                  <option value="Módem / ONT">Módem / ONT</option>
                  <option value="Patch Panel">Patch Panel</option>
                  <option value="ODF Fibra">ODF Fibra</option>
                  <option value="Otro">Otro</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                <span>Altura U / Etiqueta</span>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={builderUHeight}
                    onChange={(e) => setBuilderUHeight(Number(e.target.value))}
                    className="w-16 rounded-md border px-2 py-1.5 text-sm font-mono font-normal"
                    style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                  />
                  <input
                    value={instanceLabel}
                    onChange={(e) => setInstanceLabel(e.target.value)}
                    placeholder="SW-01"
                    className="flex-1 min-w-0 rounded-md border px-2 py-1.5 text-sm font-mono font-normal"
                    style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                  />
                </div>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={builderDesktop}
                  onChange={(e) => setBuilderDesktop(e.target.checked)}
                />
                <span>Equipo Desktop</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={builderTray}
                  onChange={(e) => setBuilderTray(e.target.checked)}
                />
                <span>Bandeja Rack 1U (19&quot;)</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveToCatalog}
                  onChange={(e) => setSaveToCatalog(e.target.checked)}
                />
                <span>Guardar plantilla en catálogo (Pendiente de aprobación)</span>
              </label>
            </div>

            {/* Bloques de puertos */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase" style={{ color: 'var(--muted)' }}>
                  Grupos de Puertos
                </span>
                <button
                  type="button"
                  onClick={addBlock}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-semibold"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar grupo</span>
                </button>
              </div>

              {blocks.map((blk, idx) => (
                <div
                  key={blk.id}
                  className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center p-2 rounded-lg border"
                  style={{ background: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  <input
                    value={blk.label}
                    onChange={(e) =>
                      setBlocks((prev) =>
                        prev.map((b, i) => (i === idx ? { ...b, label: e.target.value } : b)),
                      )
                    }
                    placeholder="Etiqueta"
                    className="rounded border px-2 py-1 text-xs"
                    style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
                  />
                  <select
                    value={blk.type}
                    onChange={(e) =>
                      setBlocks((prev) =>
                        prev.map((b, i) =>
                          i === idx ? { ...b, type: e.target.value as RackPortType } : b,
                        ),
                      )
                    }
                    className="rounded border px-2 py-1 text-xs"
                    style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
                  >
                    <option value="RJ45_GE">RJ45 GE</option>
                    <option value="RJ45_CONSOLE">RJ45 Console</option>
                    <option value="SFP">SFP / SFP+</option>
                    <option value="USB_A">USB-A</option>
                    <option value="DC_BARREL">DC 12V</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={48}
                    value={blk.count}
                    onChange={(e) =>
                      setBlocks((prev) =>
                        prev.map((b, i) => (i === idx ? { ...b, count: Number(e.target.value) } : b)),
                      )
                    }
                    className="rounded border px-2 py-1 text-xs font-mono"
                    style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
                  />
                  <select
                    value={blk.rows}
                    onChange={(e) =>
                      setBlocks((prev) =>
                        prev.map((b, i) =>
                          i === idx ? { ...b, rows: Number(e.target.value) as 1 | 2 } : b,
                        ),
                      )
                    }
                    className="rounded border px-2 py-1 text-xs"
                    style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
                  >
                    <option value={1}>1 Fila</option>
                    <option value={2}>2 Filas</option>
                  </select>
                  <input
                    value={blk.prefix}
                    onChange={(e) =>
                      setBlocks((prev) =>
                        prev.map((b, i) => (i === idx ? { ...b, prefix: e.target.value } : b)),
                      )
                    }
                    placeholder="Prefijo (P, SFP)"
                    className="rounded border px-2 py-1 text-xs font-mono"
                    style={{ background: 'var(--surface)', borderColor: 'var(--line)' }}
                  />
                  <div className="flex items-center justify-between gap-1">
                    <label className="inline-flex items-center gap-1 text-[11px]">
                      <input
                        type="checkbox"
                        checked={blk.hasFrontLed}
                        onChange={(e) =>
                          setBlocks((prev) =>
                            prev.map((b, i) =>
                              i === idx ? { ...b, hasFrontLed: e.target.checked } : b,
                            ),
                          )
                        }
                      />
                      <span>LED</span>
                    </label>
                    {blocks.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setBlocks((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 rounded"
                        style={{ color: 'var(--red)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Vista previa en vivo */}
            <div
              className="rounded-lg border p-3 overflow-x-auto"
              style={{ background: '#0b1420', borderColor: 'var(--line)' }}
            >
              <DeviceSvgRenderer
                spec={builderSpec}
                portStates={{}}
                view="rear"
                rackMount={builderTray}
                serial="CUSTOM-PREVIEW"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--line)' }}>
              <button
                type="button"
                onClick={() => setLayer('search')}
                className="px-4 py-2 rounded-lg border text-xs font-semibold"
                style={{ borderColor: 'var(--line)' }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
                style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <Layers className="w-4 h-4" />
                <span>{saving ? 'Guardando...' : 'Guardar y agregar al rack'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
