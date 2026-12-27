import Dexie, { type Table } from 'dexie';

export type UserRole = 'ADMIN' | 'LIDER_OPERATIVO' | 'TECNICO' | 'CLIENTE';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  documentId: string | null;
  role: UserRole;
  isActive: boolean;
  clientId: string | null;
  client: {
    id: string;
    name: string;
    contactEmail: string;
  } | null;
  lastLoginAt: string | null;
}

export interface OfflineSessionPayload {
  accessToken: string;
  expiresAt: string;
  user: SessionUser;
  lastVerifiedAt: string;
}

interface StoredOfflineSession extends OfflineSessionPayload {
  id: 'current';
  integrityHash: string;
}

const LOCAL_STORAGE_KEY = 'sertiapp.offline_session.v1';

class AuthDexieDatabase extends Dexie {
  sessions!: Table<StoredOfflineSession, string>;

  constructor() {
    super('sertiapp_auth_db');
    this.version(1).stores({
      sessions: 'id',
    });
  }
}

const authDb = new AuthDexieDatabase();

function fallbackDigest(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + ((i << 5) ^ (h1 >>> 3));
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

async function computeIntegrityHash(payload: OfflineSessionPayload): Promise<string> {
  const canonical = JSON.stringify({
    accessToken: payload.accessToken,
    expiresAt: payload.expiresAt,
    userId: payload.user.id,
    role: payload.user.role,
    email: payload.user.email,
  });

  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(canonical);
    const buffer = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buffer))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }

  return `lan-${fallbackDigest(canonical)}`;
}

function isSessionExpired(expiresAt: string): boolean {
  const timestamp = Date.parse(expiresAt);
  if (Number.isNaN(timestamp)) {
    return true;
  }
  return Date.now() >= timestamp;
}

export async function saveOfflineSession(payload: OfflineSessionPayload): Promise<void> {
  const integrityHash = await computeIntegrityHash(payload);
  const record: StoredOfflineSession = {
    id: 'current',
    ...payload,
    integrityHash,
  };

  try {
    await authDb.sessions.put(record);
  } catch {
    // IndexedDB puede estar restringido en modo privado estricto
  }

  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignorar error de cuota
  }
}

export async function loadOfflineSession(): Promise<OfflineSessionPayload | null> {
  let candidate: StoredOfflineSession | undefined;

  try {
    candidate = await authDb.sessions.get('current');
  } catch {
    candidate = undefined;
  }

  if (!candidate) {
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        candidate = JSON.parse(raw) as StoredOfflineSession;
      }
    } catch {
      candidate = undefined;
    }
  }

  if (!candidate) {
    return null;
  }

  if (isSessionExpired(candidate.expiresAt)) {
    await clearOfflineSession();
    return null;
  }

  const payload: OfflineSessionPayload = {
    accessToken: candidate.accessToken,
    expiresAt: candidate.expiresAt,
    user: candidate.user,
    lastVerifiedAt: candidate.lastVerifiedAt,
  };

  const expectedHash = await computeIntegrityHash(payload);
  if (expectedHash !== candidate.integrityHash) {
    await clearOfflineSession();
    return null;
  }

  return payload;
}

export async function clearOfflineSession(): Promise<void> {
  try {
    await authDb.sessions.delete('current');
  } catch {
    // Ignorar si IndexedDB no está disponible
  }

  try {
    window.localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch {
    // Ignorar errores de almacenamiento
  }
}
