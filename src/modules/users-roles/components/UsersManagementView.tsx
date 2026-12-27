import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Building2,
  Edit3,
  Plus,
  Search,
  UserCheck,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import { ApiError } from '../../../core/api/http-client';
import { useToast } from '../../../core/ui/toast.context';
import { useAuth } from '../auth.context';
import { usersRolesApi } from '../auth.service';
import type { ClientOrganization, SessionUser, UserRole } from '../auth.types';

interface UserFormState {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  documentId: string;
  role: UserRole;
  clientId: string;
  isActive: boolean;
}

const EMPTY_USER_FORM: UserFormState = {
  email: '',
  password: '',
  fullName: '',
  phone: '',
  documentId: '',
  role: 'TECNICO',
  clientId: '',
  isActive: true,
};

interface ClientFormState {
  name: string;
  taxId: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
}

const EMPTY_CLIENT_FORM: ClientFormState = {
  name: '',
  taxId: '',
  contactEmail: '',
  contactPhone: '',
  address: '',
};

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrador',
  LIDER_OPERATIVO: 'Líder Operativo',
  TECNICO: 'Técnico',
  CLIENTE: 'Cliente',
};

export function UsersManagementView() {
  const { user: currentUser, isOnline } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState<SessionUser[]>([]);
  const [clients, setClients] = useState<ClientOrganization[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [activeTab, setActiveTab] = useState<'users' | 'clients'>('users');

  const [showUserForm, setShowUserForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userForm, setUserForm] = useState<UserFormState>(EMPTY_USER_FORM);
  const [savingUser, setSavingUser] = useState(false);

  const [showClientForm, setShowClientForm] = useState(false);
  const [clientForm, setClientForm] = useState<ClientFormState>(EMPTY_CLIENT_FORM);
  const [savingClient, setSavingClient] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [usersRes, clientsRes] = await Promise.all([
        usersRolesApi.listUsers({ role: roleFilter, search }),
        usersRolesApi.listClients(),
      ]);
      setUsers(usersRes.users);
      setClients(clientsRes.clients);
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError
          ? error.message
          : 'No se pudo cargar la lista de usuarios y clientes.',
      );
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search]);

  useEffect(() => {
    if (isOnline) {
      void loadData();
    } else {
      setLoading(false);
    }
  }, [isOnline, loadData]);

  const openCreateUser = () => {
    setEditingUserId(null);
    setUserForm(EMPTY_USER_FORM);
    setShowUserForm(true);
    setErrorMsg(null);
  };

  const openEditUser = (target: SessionUser) => {
    setEditingUserId(target.id);
    setUserForm({
      email: target.email,
      password: '',
      fullName: target.fullName,
      phone: target.phone || '',
      documentId: target.documentId || '',
      role: target.role,
      clientId: target.clientId || '',
      isActive: target.isActive,
    });
    setShowUserForm(true);
    setErrorMsg(null);
  };

  const handleSaveUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingUser(true);
    setErrorMsg(null);

    try {
      if (editingUserId) {
        await usersRolesApi.updateUser(editingUserId, {
          email: userForm.email,
          ...(userForm.password.trim() ? { password: userForm.password } : {}),
          fullName: userForm.fullName,
          phone: userForm.phone || null,
          documentId: userForm.documentId || null,
          role: userForm.role,
          clientId: userForm.role === 'CLIENTE' && userForm.clientId ? userForm.clientId : null,
          isActive: userForm.isActive,
        });
        showToast('Usuario actualizado');
      } else {
        await usersRolesApi.createUser({
          email: userForm.email,
          password: userForm.password,
          fullName: userForm.fullName,
          phone: userForm.phone || null,
          documentId: userForm.documentId || null,
          role: userForm.role,
          clientId: userForm.role === 'CLIENTE' && userForm.clientId ? userForm.clientId : null,
          isActive: userForm.isActive,
        });
        showToast('Usuario creado');
      }

      setShowUserForm(false);
      setEditingUserId(null);
      setUserForm(EMPTY_USER_FORM);
      await loadData();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'Error al guardar el usuario.',
      );
    } finally {
      setSavingUser(false);
    }
  };

  const handleRoleChange = async (targetUser: SessionUser, newRole: UserRole) => {
    setErrorMsg(null);
    try {
      await usersRolesApi.updateUserRole(targetUser.id, newRole);
      showToast(`Rol actualizado a ${newRole}`);
      await loadData();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'No se pudo cambiar el rol.',
      );
    }
  };

  const handleToggleActive = async (targetUser: SessionUser) => {
    setErrorMsg(null);
    try {
      if (targetUser.isActive) {
        await usersRolesApi.deactivateUser(targetUser.id);
        showToast('Usuario desactivado');
      } else {
        await usersRolesApi.updateUser(targetUser.id, { isActive: true });
        showToast('Usuario reactivado');
      }
      await loadData();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'Error al actualizar el estado.',
      );
    }
  };

  const handleCreateClient = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingClient(true);
    setErrorMsg(null);

    try {
      await usersRolesApi.createClient({
        name: clientForm.name,
        taxId: clientForm.taxId || null,
        contactEmail: clientForm.contactEmail,
        contactPhone: clientForm.contactPhone || null,
        address: clientForm.address || null,
      });
      setShowClientForm(false);
      setClientForm(EMPTY_CLIENT_FORM);
      showToast('Cliente registrado');
      await loadData();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError ? error.message : 'Error al registrar cliente.',
      );
    } finally {
      setSavingClient(false);
    }
  };

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Usuarios y clientes</h1>
          <p>Control de acceso RBAC (ADMIN, TECNICO, CLIENTE) y organizaciones vinculadas.</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {activeTab === 'users' ? (
            <button
              type="button"
              disabled={!isOnline}
              onClick={openCreateUser}
              className="btn"
            >
              <UserPlus className="w-4 h-4" />
              Nuevo usuario
            </button>
          ) : (
            <button
              type="button"
              disabled={!isOnline}
              onClick={() => setShowClientForm((prev) => !prev)}
              className="btn"
            >
              <Plus className="w-4 h-4" />
              Nuevo cliente
            </button>
          )}
        </div>
      </div>

      <div className="chips" role="tablist" aria-label="Gestión de acceso">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'users'}
          aria-pressed={activeTab === 'users'}
          onClick={() => setActiveTab('users')}
          className="inline-flex items-center gap-2"
        >
          <Users className="w-4 h-4" />
          Usuarios ({users.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'clients'}
          aria-pressed={activeTab === 'clients'}
          onClick={() => setActiveTab('clients')}
          className="inline-flex items-center gap-2"
        >
          <Building2 className="w-4 h-4" />
          Clientes ({clients.length})
        </button>
      </div>

      {!isOnline && (
        <div className="banner warn mb-4">
          Estás sin conexión. La administración de usuarios y roles requiere conectividad con el servidor.
        </div>
      )}

      {errorMsg && <div className="banner error mb-4">{errorMsg}</div>}

      {activeTab === 'users' ? (
        <div className="space-y-4">
          <div className="panel flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--muted)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre, correo o documento..."
                className="field-input text-sm"
                style={{ paddingLeft: '36px' }}
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as UserRole | '')}
              className="field-input text-sm sm:w-52"
            >
              <option value="">Todos los roles</option>
              <option value="ADMIN">ADMIN</option>
              <option value="LIDER_OPERATIVO">LIDER_OPERATIVO</option>
              <option value="TECNICO">TECNICO</option>
              <option value="CLIENTE">CLIENTE</option>
            </select>
          </div>

          {showUserForm && (
            <form onSubmit={handleSaveUser} className="panel form-grid">
              <div className="flex items-center justify-between pb-2 border-b border-[var(--line)]">
                <h2 className="text-base font-bold">
                  {editingUserId ? 'Editar usuario' : 'Crear nuevo usuario'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowUserForm(false)}
                  className="btn ghost sm"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <label className="field-label">
                  <span>Nombre completo *</span>
                  <input
                    type="text"
                    required
                    value={userForm.fullName}
                    onChange={(e) =>
                      setUserForm((prev) => ({ ...prev, fullName: e.target.value }))
                    }
                    className="field-input text-sm"
                  />
                </label>

                <label className="field-label">
                  <span>Correo electrónico *</span>
                  <input
                    type="email"
                    required
                    value={userForm.email}
                    onChange={(e) =>
                      setUserForm((prev) => ({ ...prev, email: e.target.value }))
                    }
                    className="field-input text-sm"
                  />
                </label>

                <label className="field-label">
                  <span>
                    {editingUserId ? 'Nueva contraseña (opcional)' : 'Contraseña *'}
                  </span>
                  <input
                    type="password"
                    required={!editingUserId}
                    minLength={8}
                    value={userForm.password}
                    onChange={(e) =>
                      setUserForm((prev) => ({ ...prev, password: e.target.value }))
                    }
                    placeholder="Mínimo 8 caracteres"
                    className="field-input text-sm"
                  />
                </label>

                <label className="field-label">
                  <span>Rol *</span>
                  <select
                    value={userForm.role}
                    onChange={(e) =>
                      setUserForm((prev) => ({ ...prev, role: e.target.value as UserRole }))
                    }
                    className="field-input text-sm"
                  >
                    <option value="ADMIN">ADMIN</option>
                    <option value="LIDER_OPERATIVO">LIDER_OPERATIVO</option>
                    <option value="TECNICO">TECNICO</option>
                    <option value="CLIENTE">CLIENTE</option>
                  </select>
                </label>

                <label className="field-label">
                  <span>Teléfono</span>
                  <input
                    type="text"
                    value={userForm.phone}
                    onChange={(e) =>
                      setUserForm((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    className="field-input text-sm"
                  />
                </label>

                <label className="field-label">
                  <span>Documento / ID</span>
                  <input
                    type="text"
                    value={userForm.documentId}
                    onChange={(e) =>
                      setUserForm((prev) => ({ ...prev, documentId: e.target.value }))
                    }
                    className="field-input text-sm"
                  />
                </label>

                {userForm.role === 'CLIENTE' && (
                  <label className="field-label sm:col-span-2">
                    <span>Empresa / Cliente asociado</span>
                    <select
                      value={userForm.clientId}
                      onChange={(e) =>
                        setUserForm((prev) => ({ ...prev, clientId: e.target.value }))
                      }
                      className="field-input text-sm"
                    >
                      <option value="">Sin empresa asignada</option>
                      {clients.map((client) => (
                        <option key={client.id} value={client.id}>
                          {client.name} ({client.contactEmail})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--line)]">
                <button type="submit" disabled={savingUser} className="btn sm">
                  {savingUser
                    ? 'Guardando...'
                    : editingUserId
                      ? 'Actualizar usuario'
                      : 'Crear usuario'}
                </button>
              </div>
            </form>
          )}

          <div className="panel overflow-hidden" style={{ padding: 0 }}>
            {loading ? (
              <div className="p-6 text-sm" style={{ color: 'var(--muted)' }}>
                Cargando usuarios...
              </div>
            ) : users.length === 0 ? (
              <div className="p-6 text-sm" style={{ color: 'var(--muted)' }}>
                No se encontraron usuarios con los filtros actuales.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead
                    className="border-b border-[var(--line)] text-xs font-semibold uppercase"
                    style={{ background: 'var(--bg)', color: 'var(--muted)' }}
                  >
                    <tr>
                      <th className="px-4 py-3">Usuario</th>
                      <th className="px-4 py-3">Rol</th>
                      <th className="px-4 py-3 hidden md:table-cell">Cliente / Documento</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)] text-sm">
                    {users.map((item) => {
                      const isSelf = item.id === currentUser?.id;
                      return (
                        <tr key={item.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold">{item.fullName}</p>
                            <p className="text-xs" style={{ color: 'var(--muted)' }}>
                              {item.email}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              aria-label={`Rol de ${item.fullName}`}
                              disabled={isSelf || !isOnline}
                              value={item.role}
                              onChange={(e) =>
                                void handleRoleChange(item, e.target.value as UserRole)
                              }
                              className="field-input text-xs"
                              style={{ padding: '6px 10px', width: 'auto' }}
                            >
                              <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>
                              <option value="LIDER_OPERATIVO">{ROLE_LABELS.LIDER_OPERATIVO}</option>
                              <option value="TECNICO">{ROLE_LABELS.TECNICO}</option>
                              <option value="CLIENTE">{ROLE_LABELS.CLIENTE}</option>
                            </select>
                          </td>
                          <td
                            className="px-4 py-3 hidden md:table-cell text-xs"
                            style={{ color: 'var(--muted)' }}
                          >
                            <p>{item.client?.name || 'Interno SERTIC'}</p>
                            {item.documentId && <p>ID: {item.documentId}</p>}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`tag ${item.isActive ? 'hecho' : ''}`}>
                              {item.isActive ? 'Activo' : 'Inactivo'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={!isOnline}
                                onClick={() => openEditUser(item)}
                                title="Editar usuario"
                                className="btn-icon"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                disabled={isSelf || !isOnline}
                                onClick={() => void handleToggleActive(item)}
                                title={
                                  item.isActive ? 'Desactivar usuario' : 'Reactivar usuario'
                                }
                                className="btn-icon"
                              >
                                {item.isActive ? (
                                  <UserX className="w-4 h-4" style={{ color: 'var(--red)' }} />
                                ) : (
                                  <UserCheck
                                    className="w-4 h-4"
                                    style={{ color: 'var(--green)' }}
                                  />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {showClientForm && (
            <form onSubmit={handleCreateClient} className="panel form-grid">
              <h2 className="text-base font-bold">Registrar cliente</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="field-label">
                  <span>Razón social / Nombre *</span>
                  <input
                    type="text"
                    required
                    value={clientForm.name}
                    onChange={(e) => setClientForm((p) => ({ ...p, name: e.target.value }))}
                    className="field-input text-sm"
                  />
                </label>
                <label className="field-label">
                  <span>NIT / ID Fiscal</span>
                  <input
                    type="text"
                    value={clientForm.taxId}
                    onChange={(e) => setClientForm((p) => ({ ...p, taxId: e.target.value }))}
                    className="field-input text-sm"
                  />
                </label>
                <label className="field-label">
                  <span>Correo de contacto *</span>
                  <input
                    type="email"
                    required
                    value={clientForm.contactEmail}
                    onChange={(e) =>
                      setClientForm((p) => ({ ...p, contactEmail: e.target.value }))
                    }
                    className="field-input text-sm"
                  />
                </label>
                <label className="field-label">
                  <span>Teléfono</span>
                  <input
                    type="text"
                    value={clientForm.contactPhone}
                    onChange={(e) =>
                      setClientForm((p) => ({ ...p, contactPhone: e.target.value }))
                    }
                    className="field-input text-sm"
                  />
                </label>
                <label className="field-label sm:col-span-2">
                  <span>Dirección</span>
                  <input
                    type="text"
                    value={clientForm.address}
                    onChange={(e) => setClientForm((p) => ({ ...p, address: e.target.value }))}
                    className="field-input text-sm"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowClientForm(false)}
                  className="btn ghost sm"
                >
                  Cancelar
                </button>
                <button type="submit" disabled={savingClient} className="btn sm">
                  {savingClient ? 'Guardando...' : 'Guardar cliente'}
                </button>
              </div>
            </form>
          )}

          <div className="card-list">
            {clients.map((client) => (
              <article key={client.id} className="svc-card prio-baja">
                <div className="svc-top">
                  <span className="tag blue">Cliente</span>
                  {client.taxId && <span className="tag">{client.taxId}</span>}
                </div>
                <h3>{client.name}</h3>
                <p className="svc-meta">{client.contactEmail}</p>
                {client.contactPhone && <p className="svc-meta">{client.contactPhone}</p>}
                {client.address && <p className="svc-meta">{client.address}</p>}
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
