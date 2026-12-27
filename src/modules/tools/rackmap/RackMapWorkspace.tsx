import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Cable,
  FileText,
  Moon,
  RefreshCw,
  Router,
  Server,
  ShieldAlert,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { SessionUser } from '../../../core/storage/offline-session';
import { useTheme } from '../../../core/theme/theme.context';
import { useToast } from '../../../core/ui/toast.context';
import { ConnectionsDiagramTab } from './ConnectionsDiagramTab';
import { EmergencyBackupModal } from './EmergencyBackupModal';
import { EquipmentInventoryTab } from './EquipmentInventoryTab';
import { HierarchyBar } from './HierarchyBar';
import { HierarchyCardsView } from './HierarchyCardsView';
import { RackElevationTab } from './RackElevationTab';
import { ReportTab } from './ReportTab';
import { rackmapApi, type SertiAppActivityOption } from './rackmap.api';
import {
  countPendingOps,
  flushPendingOps,
  loadHierarchySnapshot,
  loadRackDetailSnapshot,
  saveHierarchySnapshot,
  saveRackDetailSnapshot,
} from './rackmap.offline';
import type {
  DeviceTemplateItem,
  RackCompanyItem,
  RackDetailItem,
  RackLocationItem,
  RackMapTab,
  RackSummaryItem,
  SertiAppClientOption,
} from './rackmap.types';

interface RackMapWorkspaceProps {
  user: SessionUser;
  isOnline: boolean;
  onBack: () => void;
}

const MODULES: Array<{
  id: RackMapTab;
  label: string;
  shortLabel: string;
  icon: typeof Server;
}> = [
  { id: 'racks', label: 'Racks / Elevación', shortLabel: 'Racks', icon: Server },
  { id: 'equipos', label: 'Equipos / Inventario', shortLabel: 'Equipos', icon: Router },
  { id: 'conexiones', label: 'Conexiones / Diagrama', shortLabel: 'Enlaces', icon: Cable },
  { id: 'informe', label: 'Informe / PDF', shortLabel: 'Informe', icon: FileText },
];

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function RackMapWorkspace({ user, isOnline, onBack }: RackMapWorkspaceProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<RackMapTab>('racks');
  const [clients, setClients] = useState<SertiAppClientOption[]>([]);
  const [companies, setCompanies] = useState<RackCompanyItem[]>([]);
  const [locations, setLocations] = useState<RackLocationItem[]>([]);
  const [racks, setRacks] = useState<RackSummaryItem[]>([]);
  const [templates, setTemplates] = useState<DeviceTemplateItem[]>([]);
  const [activities, setActivities] = useState<SertiAppActivityOption[]>([]);

  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [selectedLocationId, setSelectedLocationId] = useState<string>('');
  const [selectedRackId, setSelectedRackId] = useState<string>('');
  const [rackDetail, setRackDetail] = useState<RackDetailItem | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isUsingOfflineCache, setIsUsingOfflineCache] = useState(false);
  const [pendingOpsCount, setPendingOpsCount] = useState(0);
  const [showBackupModal, setShowBackupModal] = useState(false);

  const loadHierarchy = useCallback(
    async (prefer?: { companyId?: string; locationId?: string; rackId?: string }) => {
      setLoading(true);
      setLoadError(null);
      try {
        const [clientsRes, companiesRes, locationsRes, racksRes, templatesRes, activitiesRes] =
          await Promise.all([
            rackmapApi.listSertiAppClients().catch(() => [] as SertiAppClientOption[]),
            rackmapApi.listCompanies(),
            rackmapApi.listLocations(),
            rackmapApi.listRacks(),
            rackmapApi.listTemplates().catch(() => [] as DeviceTemplateItem[]),
            rackmapApi.listActivities().catch(() => [] as SertiAppActivityOption[]),
          ]);

        setClients(clientsRes);
        setCompanies(companiesRes);
        setLocations(locationsRes);
        setRacks(racksRes);
        setTemplates(templatesRes);
        setActivities(activitiesRes);
        setIsUsingOfflineCache(false);

        void saveHierarchySnapshot({
          clients: clientsRes,
          companies: companiesRes,
          locations: locationsRes,
          racks: racksRes,
          templates: templatesRes,
          activities: activitiesRes,
        });

        const nextCompanyId =
          prefer?.companyId !== undefined
            ? companiesRes.some((c) => c.id === prefer.companyId)
              ? prefer.companyId
              : ''
            : selectedCompanyId && companiesRes.some((c) => c.id === selectedCompanyId)
              ? selectedCompanyId
              : '';

        setSelectedCompanyId(nextCompanyId);

        const companyLocs = locationsRes.filter((l) => l.companyId === nextCompanyId);
        const nextLocationId =
          prefer?.locationId !== undefined
            ? companyLocs.some((l) => l.id === prefer.locationId)
              ? prefer.locationId
              : ''
            : selectedLocationId && companyLocs.some((l) => l.id === selectedLocationId)
              ? selectedLocationId
              : '';

        setSelectedLocationId(nextLocationId);

        const locRacks = racksRes.filter((r) => r.locationId === nextLocationId);
        const nextRackId = !nextLocationId
          ? ''
          : prefer?.rackId && locRacks.some((r) => r.id === prefer.rackId)
            ? prefer.rackId
            : selectedRackId && locRacks.some((r) => r.id === selectedRackId)
              ? selectedRackId
              : (locRacks[0]?.id ?? '');

        setSelectedRackId(nextRackId);
      } catch (err) {
        const cached = await loadHierarchySnapshot();
        if (cached) {
          setClients(cached.clients);
          setCompanies(cached.companies);
          setLocations(cached.locations);
          setRacks(cached.racks);
          setTemplates(cached.templates);
          setActivities(cached.activities);
          setIsUsingOfflineCache(true);
        } else {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'No se pudo conectar con /api/rackmap. Verifica que el backend esté activo.',
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [selectedCompanyId, selectedLocationId, selectedRackId],
  );

  useEffect(() => {
    void loadHierarchy();
    void countPendingOps().then(setPendingOpsCount);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Navegación escalonada por tarjetas: Empresas -> Ubicaciones -> Racks
  const handleSelectCompany = (companyId: string) => {
    setSelectedCompanyId(companyId);
    setSelectedLocationId('');
    setSelectedRackId('');
    setRackDetail(null);
  };

  const handleSelectLocation = (locationId: string) => {
    setSelectedLocationId(locationId);
    const locRacks = racks.filter((r) => r.locationId === locationId);
    setSelectedRackId(locRacks[0]?.id ?? '');
    setActiveTab('racks');
  };

  const handleGoCompanies = () => {
    setSelectedCompanyId('');
    setSelectedLocationId('');
    setSelectedRackId('');
    setRackDetail(null);
  };

  const handleGoLocations = () => {
    setSelectedLocationId('');
    setSelectedRackId('');
    setRackDetail(null);
  };

  const selectedCompany = useMemo(
    () => companies.find((c) => c.id === selectedCompanyId) || null,
    [companies, selectedCompanyId],
  );
  const selectedLocation = useMemo(
    () => locations.find((l) => l.id === selectedLocationId) || null,
    [locations, selectedLocationId],
  );

  const reloadSelectedRack = useCallback(async () => {
    if (!selectedRackId) return;
    try {
      const detail = await rackmapApi.getRackDetail(selectedRackId);
      setRackDetail(detail);
      void saveRackDetailSnapshot(selectedRackId, detail);
    } catch {
      const cached = await loadRackDetailSnapshot(selectedRackId);
      if (cached) {
        setRackDetail(cached);
        setIsUsingOfflineCache(true);
      }
    }
  }, [selectedRackId]);

  const handleSyncPendingOps = useCallback(async () => {
    const res = await flushPendingOps(rackmapApi);
    setPendingOpsCount(res.remaining);
    if (res.synced > 0) {
      showToast(`Sincronizados ${res.synced} cambio(s) offline con el servidor`);
      await loadHierarchy();
      await reloadSelectedRack();
    }
  }, [showToast, loadHierarchy, reloadSelectedRack]);

  useEffect(() => {
    const onOnline = () => {
      void handleSyncPendingOps();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [handleSyncPendingOps]);

  // Cargar detalle del rack seleccionado
  useEffect(() => {
    if (!selectedRackId) {
      setRackDetail(null);
      return;
    }
    let cancelled = false;
    rackmapApi
      .getRackDetail(selectedRackId)
      .then((detail) => {
        if (!cancelled) {
          setRackDetail(detail);
          void saveRackDetailSnapshot(selectedRackId, detail);
        }
      })
      .catch(async () => {
        const cached = await loadRackDetailSnapshot(selectedRackId);
        if (!cancelled) {
          setRackDetail(cached);
          if (cached) setIsUsingOfflineCache(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedRackId]);

  const visibleRacks = useMemo(
    () => racks.filter((r) => !selectedLocationId || r.locationId === selectedLocationId),
    [racks, selectedLocationId],
  );

  const liveStats = useMemo(() => {
    const rackCount = visibleRacks.length;
    const deviceCount = rackDetail ? rackDetail.devices.length : 0;
    const linkCount = rackDetail ? rackDetail.connections.length : 0;
    const floatingCount = rackDetail ? rackDetail.floatingPoints.length : 0;
    return { rackCount, deviceCount, linkCount, floatingCount };
  }, [visibleRacks.length, rackDetail]);

  return (
    <div
      className="min-h-screen flex flex-col min-[900px]:flex-row"
      style={{ background: 'var(--bg)', color: 'var(--ink)' }}
    >
      {/* MOBILE TOP BAR (< 900px) */}
      <header
        className="no-print min-[900px]:hidden sticky top-0 z-30 px-4 py-2.5 flex items-center justify-between gap-2 border-b"
        style={{
          background: 'var(--side-bg)',
          color: 'var(--side-ink)',
          borderColor: 'rgba(255,255,255,0.1)',
        }}
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold"
            style={{ background: 'rgba(255,255,255,0.1)', color: 'var(--side-ink)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Herramientas</span>
          </button>
          <div className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-sm"
              style={{ background: 'var(--accent)' }}
              aria-hidden="true"
            />
            <span className="font-bold text-sm tracking-tight">RackMap</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBackupModal(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold"
            style={{
              background: pendingOpsCount > 0 ? 'var(--accent)' : 'rgba(255,255,255,0.1)',
              color: pendingOpsCount > 0 ? 'var(--accent-ink)' : 'var(--side-ink)',
            }}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>{pendingOpsCount > 0 ? `${pendingOpsCount} pend.` : 'Respaldo'}</span>
          </button>
          <span
            className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full"
            style={{ background: 'rgba(255,255,255,0.08)', color: 'var(--side-muted)' }}
          >
            {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Cambiar tema claro/oscuro"
            className="inline-flex items-center justify-center w-8 h-8 rounded"
            style={{ background: 'rgba(255,255,255,0.1)', color: 'var(--side-ink)' }}
          >
            {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* DESKTOP SIDEBAR (>= 900px) */}
      <aside
        className="no-print hidden min-[900px]:flex min-[900px]:w-[240px] min-[900px]:shrink-0 min-h-screen flex-col justify-between p-4 border-r sticky top-0 h-screen"
        style={{
          background: 'var(--side-bg)',
          color: 'var(--side-ink)',
          borderColor: 'rgba(255,255,255,0.1)',
        }}
      >
        <div className="flex flex-col gap-5">
          {/* Volver + Marca */}
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs transition-opacity hover:opacity-80 text-left"
              style={{ color: 'var(--side-muted)' }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Volver a Herramientas</span>
            </button>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded flex items-center justify-center font-bold text-sm"
                  style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  R
                </div>
                <div>
                  <div className="font-bold text-base leading-none">RackMap</div>
                  <div className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--side-muted)' }}>
                    SERTIAPP TOOLS
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Cambiar tema"
                className="inline-flex items-center justify-center w-8 h-8 rounded"
                style={{ background: 'rgba(255,255,255,0.08)', color: 'var(--side-ink)' }}
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* 4 Módulos */}
          <nav aria-label="Módulos de RackMap" className="flex flex-col gap-1">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              const isActive = activeTab === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveTab(mod.id)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded text-sm font-semibold text-left transition-colors"
                  style={
                    isActive
                      ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                      : { color: 'var(--side-ink)' }
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{mod.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Resumen en Vivo */}
          <div
            className="rounded-lg p-3 flex flex-col gap-2.5 border"
            style={{
              background: 'rgba(255,255,255,0.05)',
              borderColor: 'rgba(255,255,255,0.1)',
            }}
          >
            <div
              className="text-[11px] font-semibold uppercase tracking-wide"
              style={{ color: 'var(--side-muted)' }}
            >
              Resumen en Vivo
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded p-2" style={{ background: 'rgba(0,0,0,0.2)' }}>
                <div className="text-[11px]" style={{ color: 'var(--side-muted)' }}>
                  Racks sede
                </div>
                <div className="font-mono text-lg font-bold">{liveStats.rackCount}</div>
              </div>
              <div className="rounded p-2" style={{ background: 'rgba(0,0,0,0.2)' }}>
                <div className="text-[11px]" style={{ color: 'var(--side-muted)' }}>
                  Equipos
                </div>
                <div className="font-mono text-lg font-bold">{liveStats.deviceCount}</div>
              </div>
              <div className="rounded p-2" style={{ background: 'rgba(0,0,0,0.2)' }}>
                <div className="text-[11px]" style={{ color: 'var(--side-muted)' }}>
                  Enlaces
                </div>
                <div className="font-mono text-lg font-bold" style={{ color: 'var(--accent)' }}>
                  {liveStats.linkCount}
                </div>
              </div>
              <div className="rounded p-2" style={{ background: 'rgba(0,0,0,0.2)' }}>
                <div className="text-[11px]" style={{ color: 'var(--side-muted)' }}>
                  Flotantes
                </div>
                <div className="font-mono text-lg font-bold">{liveStats.floatingCount}</div>
              </div>
            </div>
          </div>
          {/* Bloque técnico activo + Respaldo de Emergencia */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setShowBackupModal(true)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90"
              style={
                pendingOpsCount > 0
                  ? { background: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { background: 'rgba(255,255,255,0.08)', color: 'var(--side-ink)' }
              }
            >
              <span className="inline-flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Respaldo Emergencia</span>
              </span>
              {pendingOpsCount > 0 && (
                <span className="font-mono font-bold">{pendingOpsCount}</span>
              )}
            </button>
          </div>
        </div>

        {/* Bloque técnico activo */}
        <div
          className="pt-3 border-t flex items-center gap-2.5"
          style={{ borderColor: 'rgba(255,255,255,0.1)' }}
        >
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0"
            style={{ background: 'var(--blue)', color: '#FFFFFF' }}
          >
            {getInitials(user.fullName)}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{user.fullName}</div>
            <div className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--side-muted)' }}>
              <span
                className="w-2 h-2 rounded-full"
                style={{ background: isOnline ? 'var(--green)' : 'var(--red)' }}
              />
              <span>
                {user.role} · {isOnline ? 'En línea' : 'Offline'}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 min-w-0 p-4 min-[900px]:p-6 pb-24 min-[900px]:pb-6 flex flex-col gap-4">
        {isUsingOfflineCache && (
          <div
            className="no-print rounded-lg border px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
            style={{
              background: 'rgba(255, 201, 60, 0.14)',
              borderColor: 'var(--accent)',
              color: 'var(--ink)',
            }}
          >
            <span>
              <strong>Modo caché offline local:</strong> mostrando datos guardados en IndexedDB. Los
              cambios remotos requieren conexión con el servidor.
            </span>
            <button
              type="button"
              onClick={() => void loadHierarchy()}
              className="px-2.5 py-1 rounded border font-semibold shrink-0"
              style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}
            >
              Reconectar
            </button>
          </div>
        )}

        {loadError && (
          <div
            className="rounded-lg border p-3.5 flex items-start justify-between gap-3"
            style={{
              background: 'rgba(214, 69, 69, 0.1)',
              borderColor: 'var(--red)',
              color: 'var(--ink)',
            }}
          >
            <div className="flex items-start gap-2.5 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--red)' }} />
              <div>
                <strong>Error de sincronización con /api/rackmap:</strong> {loadError}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadHierarchy()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border text-xs font-semibold shrink-0"
              style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reintentar</span>
            </button>
          </div>
        )}

        {/* NIVEL 1 y 2: TARJETAS DE EMPRESAS -> UBICACIONES */}
        {!selectedCompany || !selectedLocation ? (
          <HierarchyCardsView
            user={user}
            clients={clients}
            companies={companies}
            locations={locations}
            selectedCompanyId={selectedCompanyId}
            onSelectCompany={handleSelectCompany}
            onSelectLocation={handleSelectLocation}
            onClearCompany={handleGoCompanies}
            onRefreshHierarchy={loadHierarchy}
          />
        ) : (
          <>
            {/* NIVEL 3: BREADCRUMB + WORKSPACE DE RACKS */}
            <div className="no-print">
              <HierarchyBar
                company={selectedCompany}
                location={selectedLocation}
                onGoCompanies={handleGoCompanies}
                onGoLocations={handleGoLocations}
                onRackCreated={async (rackId) => {
                  await loadHierarchy({
                    companyId: selectedCompany.id,
                    locationId: selectedLocation.id,
                    rackId,
                  });
                }}
              />
            </div>

            {/* MÓDULO 1: RACKS / ELEVACIÓN */}
            {activeTab === 'racks' && (
              <RackElevationTab
                user={user}
                visibleRacks={visibleRacks}
                selectedRackId={selectedRackId}
                selectedLocationId={selectedLocationId}
                rackDetail={rackDetail}
                templates={templates}
                loading={loading}
                onSelectRack={setSelectedRackId}
                onRefreshHierarchy={loadHierarchy}
                onReloadRack={reloadSelectedRack}
                onPendingOpsChange={setPendingOpsCount}
              />
            )}

            {/* MÓDULO 2: EQUIPOS / INVENTARIO + MOTOR SVG */}
            {activeTab === 'equipos' && (
              <EquipmentInventoryTab
                rack={rackDetail}
                visibleRacks={visibleRacks}
                selectedRackId={selectedRackId}
                onSelectRack={setSelectedRackId}
                templates={templates}
                onReloadRack={reloadSelectedRack}
                onRefreshHierarchy={loadHierarchy}
                onPendingOpsChange={setPendingOpsCount}
              />
            )}

            {/* MÓDULO 3: CONEXIONES, FLOTANTES Y DIAGRAMA VECTORIAL */}
            {activeTab === 'conexiones' && (
              <ConnectionsDiagramTab
                rack={rackDetail}
                allLocationRacks={visibleRacks}
                selectedRackId={selectedRackId}
                onSelectRack={setSelectedRackId}
                onReloadRack={reloadSelectedRack}
                onPendingOpsChange={setPendingOpsCount}
              />
            )}

            {/* MÓDULO 4: INFORME TÉCNICO / PDF */}
            {activeTab === 'informe' && (
              <ReportTab
                user={user}
                rack={rackDetail}
                visibleRacks={visibleRacks}
                selectedRackId={selectedRackId}
                onSelectRack={setSelectedRackId}
                activities={activities}
                onReloadRack={reloadSelectedRack}
                onRefreshHierarchy={loadHierarchy}
              />
            )}
          </>
        )}
      </main>

      {showBackupModal && (
        <EmergencyBackupModal
          pendingOpsCount={pendingOpsCount}
          isOnline={isOnline}
          onSyncNow={handleSyncPendingOps}
          onImported={async () => {
            await loadHierarchy();
            await reloadSelectedRack();
          }}
          onClose={() => setShowBackupModal(false)}
        />
      )}

      {/* MOBILE BOTTOM NAV (< 900px) */}
      <nav
        aria-label="Navegación móvil de RackMap"
        className="no-print min-[900px]:hidden fixed bottom-0 inset-x-0 z-30 border-t grid grid-cols-4"
        style={{
          background: 'var(--side-bg)',
          color: 'var(--side-ink)',
          borderColor: 'rgba(255,255,255,0.1)',
        }}
      >
        {MODULES.map((mod) => {
          const Icon = mod.icon;
          const isActive = activeTab === mod.id;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => setActiveTab(mod.id)}
              className="flex flex-col items-center justify-center py-2 gap-0.5 text-[11px] font-semibold"
              style={{ color: isActive ? 'var(--accent)' : 'var(--side-ink)' }}
            >
              <Icon className="w-5 h-5" />
              <span>{mod.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
