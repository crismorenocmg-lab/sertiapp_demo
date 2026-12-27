import type {
  DevicePortGroupSpec,
  DevicePortSpec,
  DeviceTemplateSpec,
  RackDeviceItem,
  RackPortType,
} from './rackmap.types';

export interface NetBoxDeviceInput {
  slug: string;
  manufacturer: string;
  model: string;
  category?: string;
  u_height?: number;
  'console-ports'?: Array<{ name: string }>;
  interfaces?: Array<{ name: string; type: string }>;
}

export interface NetBoxCatalogEntry {
  slug: string;
  manufacturer: string;
  model: string;
  category: string;
  uHeight: number;
  isDesktop: boolean;
  rj45Count: number;
  sfpCount: number;
  hasConsole: boolean;
  hasUsbPower?: boolean;
}

export interface ManualBlockInput {
  id: string;
  label: string;
  type: RackPortType;
  count: number;
  rows: 1 | 2;
  prefix: string;
  hasFrontLed: boolean;
}

export function makeSequentialPorts(
  prefix: string,
  count: number,
  type: RackPortType,
  description: string,
  hasFrontLed = true,
  pad = 2,
): DevicePortSpec[] {
  return Array.from({ length: Math.max(1, count) }, (_, idx) => {
    const num = idx + 1;
    const id = `${prefix}${pad > 1 ? String(num).padStart(pad, '0') : String(num)}`;
    return {
      id,
      label: pad > 1 ? String(num) : id,
      type,
      description,
      hasFrontLed,
    };
  });
}

export function netboxToSvgTemplate(nbDevice: NetBoxDeviceInput): DeviceTemplateSpec {
  const mapType = (nbType = ''): RackPortType => {
    const lower = nbType.toLowerCase();
    if (lower.includes('sfp')) return 'SFP';
    if (lower.includes('base-t')) return 'RJ45_GE';
    return 'OTHER';
  };

  const portGroups: DevicePortGroupSpec[] = [];

  if (nbDevice['console-ports']?.length) {
    portGroups.push({
      id: 'console',
      label: 'CONSOLE',
      rows: 1,
      ports: nbDevice['console-ports'].map((p) => ({
        id: p.name,
        label: p.name,
        type: 'RJ45_CONSOLE',
        description: 'Console Port',
        hasFrontLed: false,
      })),
    });
  }

  let currentGroup: (DevicePortGroupSpec & { _type: RackPortType }) | null = null;
  (nbDevice.interfaces || []).forEach((iface, idx) => {
    const type = mapType(iface.type);
    if (!currentGroup || currentGroup._type !== type) {
      currentGroup = {
        id: `group-${idx}`,
        label: type === 'SFP' ? 'UPLINKS SFP' : 'ETHERNET',
        rows: 2,
        ports: [],
        _type: type,
      };
      portGroups.push(currentGroup);
    }
    currentGroup.ports.push({
      id: iface.name,
      label: iface.name,
      type,
      description: iface.type,
      hasFrontLed: true,
    });
  });

  const cleanGroups: DevicePortGroupSpec[] = portGroups.map(({ id, label, rows, ports }) => ({
    id,
    label,
    rows,
    ports,
  }));

  const isDesktop = (nbDevice.u_height ?? 1) === 0;
  return {
    id: nbDevice.slug,
    manufacturer: nbDevice.manufacturer,
    model: nbDevice.model,
    category: nbDevice.category || 'Switch',
    uHeight: Math.max(1, Math.ceil(nbDevice.u_height || 1)),
    isDesktop,
    rackMountTray: isDesktop,
    dimensions: {
      chassisWidth: isDesktop ? 580 : 780,
      chassisHeight: 108,
      rackWidth: 780,
      rackHeight: 124,
    },
    frontSystemLeds: [
      { id: 'SYS_PWR', label: 'PWR', color: '#22c55e' },
      { id: 'SYS_STA', label: 'STA', color: '#22c55e' },
    ],
    portGroups: cleanGroups.length
      ? cleanGroups
      : [
          {
            id: 'default',
            label: 'PORTS',
            rows: 1,
            ports: makeSequentialPorts('P', 8, 'RJ45_GE', '1000BASE-T', true),
          },
        ],
  };
}

export const NETBOX_CATALOG_INDEX: NetBoxCatalogEntry[] = [
  {
    slug: 'fortinet-fortigate-40f',
    manufacturer: 'Fortinet',
    model: 'FortiGate 40F',
    category: 'Firewall',
    uHeight: 1,
    isDesktop: true,
    rj45Count: 5,
    sfpCount: 0,
    hasConsole: true,
    hasUsbPower: true,
  },
  {
    slug: 'fortinet-fortigate-60f',
    manufacturer: 'Fortinet',
    model: 'FortiGate 60F',
    category: 'Firewall',
    uHeight: 1,
    isDesktop: true,
    rj45Count: 10,
    sfpCount: 0,
    hasConsole: true,
    hasUsbPower: true,
  },
  {
    slug: 'fortinet-fortigate-80f',
    manufacturer: 'Fortinet',
    model: 'FortiGate 80F',
    category: 'Firewall',
    uHeight: 1,
    isDesktop: true,
    rj45Count: 8,
    sfpCount: 2,
    hasConsole: true,
    hasUsbPower: true,
  },
  {
    slug: 'fortinet-fortigate-100f',
    manufacturer: 'Fortinet',
    model: 'FortiGate 100F',
    category: 'Firewall',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 18,
    sfpCount: 4,
    hasConsole: true,
  },
  {
    slug: 'cisco-c2960x-24ps-l',
    manufacturer: 'Cisco',
    model: 'Catalyst 2960X-24PS-L',
    category: 'Switch',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 24,
    sfpCount: 4,
    hasConsole: true,
  },
  {
    slug: 'cisco-c9200l-24p-4g',
    manufacturer: 'Cisco',
    model: 'Catalyst 9200L-24P-4G',
    category: 'Switch',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 24,
    sfpCount: 4,
    hasConsole: true,
  },
  {
    slug: 'cisco-c9300-48p',
    manufacturer: 'Cisco',
    model: 'Catalyst 9300-48P',
    category: 'Switch',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 48,
    sfpCount: 4,
    hasConsole: true,
  },
  {
    slug: 'aruba-2530-24g-poep',
    manufacturer: 'Aruba',
    model: '2530-24G-PoE+ (J9773A)',
    category: 'Switch',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 24,
    sfpCount: 4,
    hasConsole: true,
  },
  {
    slug: 'aruba-cx-6200f-24g',
    manufacturer: 'Aruba',
    model: 'CX 6200F 24G 4SFP+',
    category: 'Switch',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 24,
    sfpCount: 4,
    hasConsole: true,
  },
  {
    slug: 'ubiquiti-usw-24-poe',
    manufacturer: 'Ubiquiti',
    model: 'UniFi USW-24-PoE',
    category: 'Switch',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 24,
    sfpCount: 2,
    hasConsole: false,
  },
  {
    slug: 'ubiquiti-usw-pro-48-poe',
    manufacturer: 'Ubiquiti',
    model: 'UniFi USW-Pro-48-PoE',
    category: 'Switch',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 48,
    sfpCount: 4,
    hasConsole: false,
  },
  {
    slug: 'mikrotik-rb4011igs-rm',
    manufacturer: 'MikroTik',
    model: 'RB4011iGS+RM',
    category: 'Router',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 10,
    sfpCount: 1,
    hasConsole: true,
  },
  {
    slug: 'mikrotik-crs326-24g-2s-rm',
    manufacturer: 'MikroTik',
    model: 'CRS326-24G-2S+RM',
    category: 'Switch',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 24,
    sfpCount: 2,
    hasConsole: true,
  },
  {
    slug: 'tplink-tl-sg2428p',
    manufacturer: 'TP-Link',
    model: 'Omada TL-SG2428P',
    category: 'Switch',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 24,
    sfpCount: 4,
    hasConsole: false,
  },
  {
    slug: 'panduit-patch-panel-24p',
    manufacturer: 'Panduit',
    model: 'Patch Panel 24P Cat6A',
    category: 'Patch Panel',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 24,
    sfpCount: 0,
    hasConsole: false,
  },
  {
    slug: 'furukawa-odf-24f',
    manufacturer: 'Furukawa',
    model: 'ODF 24F LC Duplex',
    category: 'ODF Fibra',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 0,
    sfpCount: 12,
    hasConsole: false,
  },
  // Módems / ONTs
  {
    slug: 'huawei-hg8245h',
    manufacturer: 'Huawei',
    model: 'EchoLife HG8245H (ONT)',
    category: 'Módem / ONT',
    uHeight: 1,
    isDesktop: true,
    rj45Count: 4,
    sfpCount: 1,
    hasConsole: false,
    hasUsbPower: true,
  },
  {
    slug: 'huawei-hg8145v5',
    manufacturer: 'Huawei',
    model: 'EchoLife HG8145V5 (ONT Wi-Fi)',
    category: 'Módem / ONT',
    uHeight: 1,
    isDesktop: true,
    rj45Count: 4,
    sfpCount: 1,
    hasConsole: false,
    hasUsbPower: true,
  },
  {
    slug: 'zte-f670l',
    manufacturer: 'ZTE',
    model: 'ZXHN F670L (ONT)',
    category: 'Módem / ONT',
    uHeight: 1,
    isDesktop: true,
    rj45Count: 4,
    sfpCount: 1,
    hasConsole: false,
    hasUsbPower: true,
  },
  {
    slug: 'arris-tg2482',
    manufacturer: 'Arris',
    model: 'Touchstone TG2482 (Módem Coax)',
    category: 'Módem / ONT',
    uHeight: 1,
    isDesktop: true,
    rj45Count: 4,
    sfpCount: 0,
    hasConsole: false,
    hasUsbPower: true,
  },
  // Routers
  {
    slug: 'cisco-isr-4331',
    manufacturer: 'Cisco',
    model: 'ISR 4331 Router',
    category: 'Router',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 3,
    sfpCount: 2,
    hasConsole: true,
  },
  {
    slug: 'cisco-rv340',
    manufacturer: 'Cisco',
    model: 'RV340 Dual WAN Router',
    category: 'Router',
    uHeight: 1,
    isDesktop: true,
    rj45Count: 6,
    sfpCount: 0,
    hasConsole: false,
    hasUsbPower: true,
  },
  {
    slug: 'mikrotik-hex-s',
    manufacturer: 'MikroTik',
    model: 'hEX S (RB760iGS)',
    category: 'Router',
    uHeight: 1,
    isDesktop: true,
    rj45Count: 5,
    sfpCount: 1,
    hasConsole: false,
    hasUsbPower: true,
  },
  {
    slug: 'mikrotik-ccr2004',
    manufacturer: 'MikroTik',
    model: 'CCR2004-16G-2S+',
    category: 'Router',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 16,
    sfpCount: 2,
    hasConsole: true,
  },
  {
    slug: 'ubiquiti-udm-pro',
    manufacturer: 'Ubiquiti',
    model: 'UniFi Dream Machine Pro',
    category: 'Router',
    uHeight: 1,
    isDesktop: false,
    rj45Count: 9,
    sfpCount: 2,
    hasConsole: false,
  },
  {
    slug: 'ubiquiti-edgerouter-4',
    manufacturer: 'Ubiquiti',
    model: 'EdgeRouter 4 (ER-4)',
    category: 'Router',
    uHeight: 1,
    isDesktop: true,
    rj45Count: 3,
    sfpCount: 1,
    hasConsole: true,
  },
  {
    slug: 'tplink-er605',
    manufacturer: 'TP-Link',
    model: 'Omada ER605 (VPN Router)',
    category: 'Router',
    uHeight: 1,
    isDesktop: true,
    rj45Count: 5,
    sfpCount: 0,
    hasConsole: false,
  },
  {
    slug: 'tplink-er7206',
    manufacturer: 'TP-Link',
    model: 'Omada ER7206 (Multi-WAN)',
    category: 'Router',
    uHeight: 1,
    isDesktop: true,
    rj45Count: 5,
    sfpCount: 1,
    hasConsole: false,
  },
];

export function buildNetboxSpec(entry: NetBoxCatalogEntry): DeviceTemplateSpec {
  const interfaces: Array<{ name: string; type: string }> = [];
  for (let i = 1; i <= entry.rj45Count; i++) {
    interfaces.push({
      name: `P${String(i).padStart(2, '0')}`,
      type: '1000base-t',
    });
  }
  for (let s = 1; s <= entry.sfpCount; s++) {
    interfaces.push({
      name: `SFP${s}`,
      type: '10gbase-x-sfpp',
    });
  }

  const base = netboxToSvgTemplate({
    slug: entry.slug,
    manufacturer: entry.manufacturer,
    model: entry.model,
    category: entry.category,
    u_height: entry.isDesktop ? 0 : entry.uHeight,
    'console-ports': entry.hasConsole ? [{ name: 'CON' }] : [],
    interfaces,
  });

  if (entry.hasUsbPower) {
    base.portGroups.unshift(
      {
        id: 'power',
        label: 'DC 12V',
        rows: 1,
        ports: [{ id: 'DC12V', label: '12V', type: 'DC_BARREL', hasFrontLed: false }],
      },
      {
        id: 'usb',
        label: 'USB',
        rows: 1,
        ports: [{ id: 'USB', label: 'USB', type: 'USB_A', hasFrontLed: false }],
      },
    );
  }

  return base;
}

export function buildDeviceSpecFromBlocks(params: {
  id: string;
  manufacturer: string;
  model: string;
  category: string;
  uHeight: number;
  isDesktop: boolean;
  rackMountTray: boolean;
  blocks: ManualBlockInput[];
}): DeviceTemplateSpec {
  const portGroups: DevicePortGroupSpec[] = params.blocks
    .filter((b) => b.count > 0)
    .map((block) => ({
      id: block.id,
      label: block.label.trim() || 'PUERTOS',
      rows: block.rows,
      ports: makeSequentialPorts(
        block.prefix.trim() || 'P',
        block.count,
        block.type,
        block.label,
        block.hasFrontLed,
        block.count >= 10 ? 2 : 1,
      ),
    }));

  return {
    id: params.id,
    manufacturer: params.manufacturer.trim() || 'Genérico',
    model: params.model.trim() || 'Equipo Personalizado',
    category: params.category.trim() || 'Switch',
    uHeight: Math.max(1, params.uHeight),
    isDesktop: params.isDesktop,
    rackMountTray: params.rackMountTray,
    dimensions: {
      chassisWidth: params.isDesktop ? 580 : 780,
      chassisHeight: 108,
      rackWidth: 780,
      rackHeight: 124,
    },
    frontSystemLeds: [
      { id: 'SYS_PWR', label: 'PWR', color: '#22c55e' },
      { id: 'SYS_STA', label: 'STA', color: '#22c55e' },
    ],
    portGroups: portGroups.length
      ? portGroups
      : [
          {
            id: 'default',
            label: 'PUERTOS',
            rows: 1,
            ports: makeSequentialPorts('P', 8, 'RJ45_GE', 'Puerto RJ45', true),
          },
        ],
  };
}

export function resolveDeviceSpec(device: RackDeviceItem): DeviceTemplateSpec {
  if (device.customSpecJson && Array.isArray(device.customSpecJson.portGroups)) {
    return device.customSpecJson;
  }
  if (device.template?.specJson && Array.isArray(device.template.specJson.portGroups)) {
    return device.template.specJson;
  }
  return buildDeviceSpecFromBlocks({
    id: device.id,
    manufacturer: device.brand,
    model: device.model,
    category: device.category,
    uHeight: device.uHeight,
    isDesktop: device.rackMountTray,
    rackMountTray: device.rackMountTray,
    blocks: [
      {
        id: 'eth',
        label: 'PUERTOS',
        type: 'RJ45_GE',
        count: 24,
        rows: 2,
        prefix: 'P',
        hasFrontLed: device.category !== 'Patch Panel',
      },
    ],
  });
}

export function findNextAvailableU(
  devices: RackDeviceItem[],
  totalU: number,
  uHeight = 1,
): number {
  const occupied = new Set<number>();
  for (const d of devices) {
    for (let u = d.uStart; u < d.uStart + d.uHeight; u++) {
      occupied.add(u);
    }
  }
  for (let u = totalU - uHeight + 1; u >= 1; u--) {
    let free = true;
    for (let k = 0; k < uHeight; k++) {
      if (occupied.has(u + k)) {
        free = false;
        break;
      }
    }
    if (free) return u;
  }
  return 1;
}
