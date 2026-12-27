import { apiRequest } from '../../core/api/http-client';
import type { SessionUser, UserRole } from '../../core/storage/offline-session';
import type {
  ClientOrganization,
  CreateClientPayload,
  CreateUserPayload,
  LoginResponse,
  UpdateUserPayload,
} from './auth.types';

export const usersRolesApi = {
  login(email: string, password: string): Promise<LoginResponse> {
    return apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
      token: null,
    });
  },

  getProfile(): Promise<{ user: SessionUser; expiresAt: string | null }> {
    return apiRequest<{ user: SessionUser; expiresAt: string | null }>('/auth/me');
  },

  verifyOfflineSession(): Promise<{
    valid: boolean;
    verifiedAt: string;
    expiresAt: string | null;
    user: SessionUser;
  }> {
    return apiRequest('/auth/verify-offline', { method: 'POST' });
  },

  listUsers(params?: {
    role?: UserRole | '';
    isActive?: string;
    search?: string;
  }): Promise<{ users: SessionUser[] }> {
    const query = new URLSearchParams();
    if (params?.role) query.set('role', params.role);
    if (params?.isActive === 'true' || params?.isActive === 'false') {
      query.set('isActive', params.isActive);
    }
    if (params?.search?.trim()) query.set('search', params.search.trim());
    const qs = query.toString();
    return apiRequest<{ users: SessionUser[] }>(`/users${qs ? `?${qs}` : ''}`);
  },

  createUser(payload: CreateUserPayload): Promise<{ user: SessionUser }> {
    return apiRequest<{ user: SessionUser }>('/users', {
      method: 'POST',
      body: payload,
    });
  },

  updateUser(id: string, payload: UpdateUserPayload): Promise<{ user: SessionUser }> {
    return apiRequest<{ user: SessionUser }>(`/users/${id}`, {
      method: 'PUT',
      body: payload,
    });
  },

  updateUserRole(id: string, role: UserRole): Promise<{ user: SessionUser }> {
    return apiRequest<{ user: SessionUser }>(`/users/${id}/role`, {
      method: 'PATCH',
      body: { role },
    });
  },

  deactivateUser(id: string): Promise<{ user: SessionUser }> {
    return apiRequest<{ user: SessionUser }>(`/users/${id}`, {
      method: 'DELETE',
    });
  },

  listClients(): Promise<{ clients: ClientOrganization[] }> {
    return apiRequest<{ clients: ClientOrganization[] }>('/clients');
  },

  createClient(payload: CreateClientPayload): Promise<{ client: ClientOrganization }> {
    return apiRequest<{ client: ClientOrganization }>('/clients', {
      method: 'POST',
      body: payload,
    });
  },
};
