import { normalizeAdminRole } from '../../../utils/orderUtils';

const HTTP_SESSION_STORAGE_KEY = 'antana_http_auth_session';

const readStoredSession = () => {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(HTTP_SESSION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeStoredSession = (session) => {
  if (typeof localStorage === 'undefined') return;
  if (!session) {
    localStorage.removeItem(HTTP_SESSION_STORAGE_KEY);
    return;
  }
  localStorage.setItem(HTTP_SESSION_STORAGE_KEY, JSON.stringify(session));
};

/**
 * Adaptador HTTP REST para conectar el Frontend de Antana con el Backend Hexagonal
 * en Node.js + Express (`server/`) o cualquier API REST compatible (Hostinger, VPS, etc.).
 */
export const createHttpBackendAdapter = (baseUrl = '/api/v1') => {
  const cleanBaseUrl = String(baseUrl || '/api/v1').replace(/\/+$/, '');
  const authListeners = new Set();

  const emitAuthChange = (event, session) => {
    authListeners.forEach((cb) => {
      try {
        cb(event, session);
      } catch {
        // Evitar que un listener rompa a los demás
      }
    });
  };

  const request = async (path, options = {}) => {
    const session = readStoredSession();
    const headers = new Headers(options.headers || {});
    if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }
    if (session?.access_token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${session.access_token}`);
    }

    try {
      const response = await fetch(`${cleanBaseUrl}${path}`, {
        ...options,
        headers
      });
      const contentType = response.headers.get('content-type') || '';
      const payload = contentType.includes('application/json')
        ? await response.json()
        : await response.text();

      if (!response.ok) {
        const message =
          (typeof payload === 'object' && (payload?.error || payload?.message)) ||
          `HTTP ${response.status}`;
        return {
          data: null,
          error: { message, status: response.status, code: payload?.code }
        };
      }

      return { data: payload?.data ?? payload, error: null };
    } catch (err) {
      return {
        data: null,
        error: { message: err?.message || 'Network request failed' }
      };
    }
  };

  const dataPort = {
    fetchMenuItems: () => request('/menu'),

    saveMenuItem: (item) =>
      item.id && String(item.id).includes('-')
        ? request(`/menu/${encodeURIComponent(item.id)}`, {
            method: 'PUT',
            body: JSON.stringify(item)
          })
        : request('/menu', {
            method: 'POST',
            body: JSON.stringify(item)
          }),

    deleteMenuItem: (id) =>
      request(`/menu/${encodeURIComponent(id)}`, { method: 'DELETE' }),

    renameMenuCategory: (oldName, newName) =>
      request('/menu/categories/rename', {
        method: 'PATCH',
        body: JSON.stringify({ oldName, newName })
      }),

    fetchNeighborhoods: () => request('/neighborhoods'),

    saveNeighborhood: (neighborhood) =>
      neighborhood.id && String(neighborhood.id).includes('-')
        ? request(`/neighborhoods/${encodeURIComponent(neighborhood.id)}`, {
            method: 'PUT',
            body: JSON.stringify(neighborhood)
          })
        : request('/neighborhoods', {
            method: 'POST',
            body: JSON.stringify(neighborhood)
          }),

    deleteNeighborhood: (id) =>
      request(`/neighborhoods/${encodeURIComponent(id)}`, { method: 'DELETE' }),

    fetchSettings: () => request('/settings'),

    saveSettings: (settings) =>
      request('/settings', {
        method: 'PUT',
        body: JSON.stringify({ config: settings })
      }),

    createOrder: (orderPayload) =>
      request('/orders', {
        method: 'POST',
        body: JSON.stringify(orderPayload)
      }),

    updateOrderStatus: (orderId, status) =>
      request(`/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      }),

    fetchOrders: (startDate, endDate) => {
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate.toISOString());
      if (endDate) params.set('endDate', endDate.toISOString());
      const qs = params.toString();
      return request(`/orders${qs ? `?${qs}` : ''}`);
    },

    fetchAdminUsers: () => request('/admin/users'),

    async findAdminUserByEmail(email) {
      const { data, error } = await request(
        `/admin/users/check?email=${encodeURIComponent(String(email || '').toLowerCase().trim())}`
      );
      if (error) {
        return { found: false, role: null, error };
      }
      return {
        found: Boolean(data?.found),
        role: data?.found ? normalizeAdminRole(data.role, 'owner') : null,
        error: null
      };
    },

    addAdminUser: (email, role = 'staff') =>
      request('/admin/users', {
        method: 'POST',
        body: JSON.stringify({ email, role })
      }),

    updateAdminUserRole: (id, role) =>
      request(`/admin/users/${encodeURIComponent(id)}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role })
      }),

    deleteAdminUser: (id) =>
      request(`/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' }),

    async fetchAdminAuditLogs(limit = 150) {
      const { data, error } = await request(`/admin/audit-logs?limit=${encodeURIComponent(limit)}`);
      if (error) {
        return { logs: [], migrationPending: false, error };
      }
      return {
        logs: data?.logs ?? (Array.isArray(data) ? data : []),
        migrationPending: Boolean(data?.migrationPending),
        error: null
      };
    }
  };

  const authPort = {
    async getSession() {
      const stored = readStoredSession();
      if (!stored?.access_token) {
        return { session: null, error: null };
      }
      const { data, error } = await request('/auth/session');
      if (error || !data?.session) {
        writeStoredSession(null);
        return { session: null, error };
      }
      writeStoredSession(data.session);
      return { session: data.session, error: null };
    },

    onAuthStateChange(callback) {
      authListeners.add(callback);
      return {
        unsubscribe: () => authListeners.delete(callback)
      };
    },

    async signInWithPassword(email, password, captchaToken) {
      const { data, error } = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, captchaToken })
      });
      if (!error && data?.session) {
        writeStoredSession(data.session);
        emitAuthChange('SIGNED_IN', data.session);
      }
      return { data, error };
    },

    async signUp(email, password, captchaToken) {
      return request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, captchaToken })
      });
    },

    async signOut() {
      const res = await request('/auth/logout', { method: 'POST' });
      writeStoredSession(null);
      emitAuthChange('SIGNED_OUT', null);
      return { error: res.error };
    },

    async resendConfirmation(email, captchaToken) {
      const { error } = await request('/auth/resend', {
        method: 'POST',
        body: JSON.stringify({ email, captchaToken })
      });
      return { error };
    },

    async resetPasswordForEmail(email, captchaToken) {
      const { error } = await request('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email, captchaToken })
      });
      return { error };
    },

    async updatePassword(newPassword) {
      const { error } = await request('/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ password: newPassword })
      });
      return { error };
    }
  };

  const storagePort = {
    async uploadImage(fileBlob, fileName) {
      const formData = new FormData();
      formData.append('file', fileBlob, fileName || 'image.webp');
      const { data, error } = await request('/storage/images', {
        method: 'POST',
        body: formData
      });
      if (error || !data?.publicUrl) {
        throw error || new Error('No se recibió publicUrl al subir la imagen.');
      }
      return data.publicUrl;
    }
  };

  return { dataPort, authPort, storagePort };
};
