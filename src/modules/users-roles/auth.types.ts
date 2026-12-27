import type { SessionUser, UserRole } from '../../core/storage/offline-session';

export type { SessionUser, UserRole };

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresAt: string;
  user: SessionUser;
}

export interface ClientOrganization {
  id: string;
  name: string;
  taxId: string | null;
  contactEmail: string;
  contactPhone: string | null;
  address: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserPayload {
  email: string;
  password: string;
  fullName: string;
  phone?: string | null;
  documentId?: string | null;
  role: UserRole;
  clientId?: string | null;
  isActive?: boolean;
}

export interface UpdateUserPayload {
  email?: string;
  password?: string;
  fullName?: string;
  phone?: string | null;
  documentId?: string | null;
  role?: UserRole;
  clientId?: string | null;
  isActive?: boolean;
}

export interface CreateClientPayload {
  name: string;
  taxId?: string | null;
  contactEmail: string;
  contactPhone?: string | null;
  address?: string | null;
}
