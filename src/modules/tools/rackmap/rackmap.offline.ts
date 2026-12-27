import Dexie, { type Table } from 'dexie';
import type { SertiAppActivityOption, rackmapApi } from './rackmap.api';
import type {
  DeviceTemplateItem,
  PortSurveyStatus,
  RackCompanyItem,
  RackDestinationType,
  RackDetailItem,
  RackLocationItem,
  RackSummaryItem,
  SertiAppClientOption,
} from './rackmap.types';

export interface HierarchySnapshotData {
  clients: SertiAppClientOption[];
  companies: RackCompanyItem[];
  locations: RackLocationItem[];
  racks: RackSummaryItem[];
  templates: DeviceTemplateItem[];
  activities: SertiAppActivityOption[];
}

export type OfflinePendingOp =
  | {
      seq?: number;
      createdAt: string;
      kind: 'UPDATE_PORT_STATE';
      deviceId: string;
      portId: string;
      payload: {
        status: PortSurveyStatus;
        destination?: string;
        cableLabel?: string;
        patchColor?: string;
        vlan?: string;
        notes?: string;
      };
    }
  | {
      seq?: number;
      createdAt: string;
      kind: 'CREATE_CONNECTION';
      payload: {
        srcDeviceId: string;
        srcPortId: string;
        dstType: RackDestinationType;
        dstDeviceId?: string | null;
        dstPortId?: string | null;
        dstExternalCategory?: string | null;
        dstLabel: string;
        dstPhysicalLocation?: string | null;
        patchColor: string;
        cableType: string;
        vlan?: string | null;
        poe?: boolean;
        notes?: string | null;
      };
    }
  | {
      seq?: number;
      createdAt: string;
      kind: 'DELETE_CONNECTION';
      connectionId: string;
    }
  | {
      seq?: number;
      createdAt: string;
      kind: 'CREATE_FLOATING';
      rackId: string;
      payload: {
        label: string;
        category?: string;
        physicalLocation?: string | null;
        cableColor?: string | null;
        notes?: string | null;
      };
    }
  | {
      seq?: number;
      createdAt: string;
      kind: 'PATCH_FLOATING';
      floatingPointId: string;
      payload: {
        srcDeviceId: string;
        srcPortId: string;
        dstType?: 'FLOATING_POINT' | 'EXTERNAL_DEVICE';
        patchColor?: string;
      };
    };

interface StoredSnapshot {
  id: string;
  updatedAt: string;
  payload: unknown;
}

class RackMapOfflineDatabase extends Dexie {
  snapshots!: Table<StoredSnapshot, string>;
  pendingOps!: Table<OfflinePendingOp, number>;

  constructor() {
    super('sertiapp_rackmap_cache_v1');
    this.version(1).stores({
      snapshots: 'id',
    });
    this.version(2).stores({
      snapshots: 'id',
      pendingOps: '++seq, createdAt',
    });
  }
}

const rackmapOfflineDb = new RackMapOfflineDatabase();
const HIERARCHY_KEY = 'hierarchy:all';

export async function saveHierarchySnapshot(data: HierarchySnapshotData): Promise<void> {
  try {
    await rackmapOfflineDb.snapshots.put({
      id: HIERARCHY_KEY,
      updatedAt: new Date().toISOString(),
      payload: data,
    });
  } catch {
    // Ignorar errores de cuota IndexedDB
  }
}

export async function loadHierarchySnapshot(): Promise<HierarchySnapshotData | null> {
  try {
    const row = await rackmapOfflineDb.snapshots.get(HIERARCHY_KEY);
    return row ? (row.payload as HierarchySnapshotData) : null;
  } catch {
    return null;
  }
}

export async function saveRackDetailSnapshot(
  rackId: string,
  detail: RackDetailItem,
): Promise<void> {
  try {
    await rackmapOfflineDb.snapshots.put({
      id: `rack:${rackId}`,
      updatedAt: new Date().toISOString(),
      payload: detail,
    });
  } catch {
    // Ignorar errores de cuota IndexedDB
  }
}

export async function loadRackDetailSnapshot(rackId: string): Promise<RackDetailItem | null> {
  try {
    const row = await rackmapOfflineDb.snapshots.get(`rack:${rackId}`);
    return row ? (row.payload as RackDetailItem) : null;
  } catch {
    return null;
  }
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export type NewOfflinePendingOp = DistributiveOmit<OfflinePendingOp, 'seq' | 'createdAt'>;

export async function enqueueOfflineOp(op: NewOfflinePendingOp): Promise<number> {
  const entry = {
    ...op,
    createdAt: new Date().toISOString(),
  } as OfflinePendingOp;
  await rackmapOfflineDb.pendingOps.add(entry);
  return rackmapOfflineDb.pendingOps.count();
}

export async function listPendingOps(): Promise<OfflinePendingOp[]> {
  return rackmapOfflineDb.pendingOps.orderBy('seq').toArray();
}

export async function countPendingOps(): Promise<number> {
  try {
    return await rackmapOfflineDb.pendingOps.count();
  } catch {
    return 0;
  }
}

export async function flushPendingOps(
  api: typeof rackmapApi,
): Promise<{ synced: number; remaining: number }> {
  const ops = await listPendingOps();
  let synced = 0;

  for (const op of ops) {
    try {
      if (op.kind === 'UPDATE_PORT_STATE') {
        await api.updatePortState(op.deviceId, op.portId, op.payload);
      } else if (op.kind === 'CREATE_CONNECTION') {
        await api.createConnection(op.payload);
      } else if (op.kind === 'DELETE_CONNECTION') {
        await api.deleteConnection(op.connectionId);
      } else if (op.kind === 'CREATE_FLOATING') {
        await api.createFloatingPoint(op.rackId, {
          ...op.payload,
          status: 'SIN_CONECTAR',
        });
      } else if (op.kind === 'PATCH_FLOATING') {
        await api.patchFloatingPoint(op.floatingPointId, op.payload);
      }

      if (op.seq !== undefined) {
        await rackmapOfflineDb.pendingOps.delete(op.seq);
      }
      synced += 1;
    } catch {
      // Detener en primer fallo de red para preservar orden FIFO
      break;
    }
  }

  const remaining = await countPendingOps();
  return { synced, remaining };
}

export interface EmergencyBackupBundle {
  format: 'sertiapp-rackmap-emergency-v1';
  exportedAt: string;
  hierarchy: HierarchySnapshotData | null;
  rackDetails: Record<string, RackDetailItem>;
  pendingOps: OfflinePendingOp[];
}

export async function buildEmergencyBackupBundle(): Promise<EmergencyBackupBundle> {
  const hierarchy = await loadHierarchySnapshot();
  const allSnapshots = await rackmapOfflineDb.snapshots.toArray();
  const rackDetails: Record<string, RackDetailItem> = {};
  for (const snap of allSnapshots) {
    if (snap.id.startsWith('rack:')) {
      const rackId = snap.id.slice('rack:'.length);
      rackDetails[rackId] = snap.payload as RackDetailItem;
    }
  }
  const pendingOps = await listPendingOps();

  return {
    format: 'sertiapp-rackmap-emergency-v1',
    exportedAt: new Date().toISOString(),
    hierarchy,
    rackDetails,
    pendingOps,
  };
}

export async function importEmergencyBackupBundle(rawText: string): Promise<EmergencyBackupBundle> {
  const parsed = JSON.parse(rawText) as Partial<EmergencyBackupBundle>;
  if (parsed.format !== 'sertiapp-rackmap-emergency-v1') {
    throw new Error('Archivo de respaldo inválido (formato no reconocido).');
  }
  if (parsed.hierarchy) {
    await saveHierarchySnapshot(parsed.hierarchy);
  }
  if (parsed.rackDetails) {
    for (const [rackId, detail] of Object.entries(parsed.rackDetails)) {
      await saveRackDetailSnapshot(rackId, detail);
    }
  }
  return parsed as EmergencyBackupBundle;
}
