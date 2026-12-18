import { createClient } from '@supabase/supabase-js';
import { normalizeAdminRole } from '../../../domain/orderRules.js';
import { DomainError } from '../../../domain/errors.js';

/**
 * Adaptador de Supabase para el Backend Hexagonal (`server/`).
 * Permite correr hoy sobre tu proyecto Supabase actual (respetando RLS y JWT),
 * mientras la lógica de negocio y caché viven desacopladas en el servidor Node.js.
 */
export const createSupabaseServerAdapter = ({
  supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
  supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
} = {}) => {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      '[Antana Server] Faltan SUPABASE_URL o SUPABASE_ANON_KEY para el adaptador supabase.'
    );
  }

  const publicClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const clientForToken = (accessToken) => {
    if (!accessToken) return publicClient;
    return createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } }
    });
  };

  const throwIfError = (error, fallbackMessage) => {
    if (!error) return;
    throw new DomainError(
      error.message || fallbackMessage,
      typeof error.status === 'number' ? error.status : 400,
      error.code || 'SUPABASE_ERROR'
    );
  };

  const dataRepo = {
    async getMenuItems() {
      const { data, error } = await publicClient
        .from('menu_items')
        .select('*')
        .order('created_at', { ascending: true });
      throwIfError(error, 'Error consultando menú en Supabase');
      return (data || []).map((item) => ({
        id: item.id,
        category: item.category,
        name: item.name,
        description: item.description,
        price: item.price,
        imageUrl: item.image_url,
        isOutofStock: item.is_out_of_stock
      }));
    },

    async saveMenuItem(item, accessToken) {
      const client = clientForToken(accessToken);
      const payload = {
        category: item.category,
        name: item.name,
        description: item.description,
        price: item.price,
        image_url: item.imageUrl ?? item.image_url,
        is_out_of_stock: item.isOutofStock ?? item.is_out_of_stock ?? false
      };

      if (item.id && String(item.id).includes('-')) {
        const { error } = await client.from('menu_items').update(payload).eq('id', item.id);
        throwIfError(error, 'Error actualizando producto');
        return;
      }
      const { error } = await client.from('menu_items').insert([payload]);
      throwIfError(error, 'Error creando producto');
    },

    async deleteMenuItem(id, accessToken) {
      const client = clientForToken(accessToken);
      const { error } = await client.from('menu_items').delete().eq('id', id);
      throwIfError(error, 'Error eliminando producto');
    },

    async renameMenuCategory(oldName, newName, accessToken) {
      const client = clientForToken(accessToken);
      const { error } = await client
        .from('menu_items')
        .update({ category: newName })
        .eq('category', oldName);
      throwIfError(error, 'Error renombrando categoría');
    },

    async getNeighborhoods() {
      const { data, error } = await publicClient
        .from('neighborhoods')
        .select('*')
        .order('created_at', { ascending: true });
      throwIfError(error, 'Error consultando barrios');
      return data || [];
    },

    async saveNeighborhood(neighborhood, accessToken) {
      const client = clientForToken(accessToken);
      const payload = {
        name: neighborhood.name,
        price: neighborhood.price,
        isRestricted: neighborhood.isRestricted || false,
        meetingPointName: neighborhood.meetingPointName || '',
        meetingPointAddress: neighborhood.meetingPointAddress || '',
        customAlertMessage: neighborhood.customAlertMessage || ''
      };

      if (neighborhood.id && String(neighborhood.id).includes('-')) {
        const { error } = await client
          .from('neighborhoods')
          .update(payload)
          .eq('id', neighborhood.id);
        throwIfError(error, 'Error actualizando barrio');
        return;
      }
      const { error } = await client.from('neighborhoods').insert([payload]);
      throwIfError(error, 'Error creando barrio');
    },

    async deleteNeighborhood(id, accessToken) {
      const client = clientForToken(accessToken);
      const { error } = await client.from('neighborhoods').delete().eq('id', id);
      throwIfError(error, 'Error eliminando barrio');
    },

    async getSettings() {
      const { data, error } = await publicClient
        .from('settings')
        .select('config')
        .eq('id', 1)
        .single();
      throwIfError(error, 'Error consultando configuración');
      return data?.config ?? null;
    },

    async saveSettings(config, accessToken) {
      const client = clientForToken(accessToken);
      const { error } = await client
        .from('settings')
        .update({ config, updated_at: new Date() })
        .eq('id', 1);
      throwIfError(error, 'Error guardando configuración');
      return config;
    },

    async createOrder(orderPayload) {
      const { error } = await publicClient.from('orders').insert([orderPayload]);
      if (error && error.code === '42703') {
        const { order_type, status, ...fallbackOrderData } = orderPayload;
        const { error: retryError } = await publicClient
          .from('orders')
          .insert([fallbackOrderData]);
        throwIfError(retryError, 'Error guardando pedido (fallback)');
        return { ok: true };
      }
      throwIfError(error, 'Error guardando pedido');
      return { ok: true };
    },

    async updateOrderStatus(orderId, status, accessToken) {
      const client = clientForToken(accessToken);
      const { error } = await client.from('orders').update({ status }).eq('id', orderId);
      throwIfError(error, 'Error actualizando estado de pedido');
      return { ok: true };
    },

    async getOrders(startDate, endDate, accessToken) {
      const client = clientForToken(accessToken);
      let query = client.from('orders').select('*');
      if (startDate) query = query.gte('created_at', new Date(startDate).toISOString());
      if (endDate) query = query.lte('created_at', new Date(endDate).toISOString());
      const { data, error } = await query.order('created_at', { ascending: false });
      throwIfError(error, 'Error consultando pedidos');
      return data || [];
    },

    async getAdminUsers(accessToken) {
      const client = clientForToken(accessToken);
      const { data, error } = await client
        .from('admin_users')
        .select('*')
        .order('created_at', { ascending: true });
      throwIfError(error, 'Error consultando administradores');
      return data || [];
    },

    async findAdminUserByEmail(email, accessToken) {
      const client = clientForToken(accessToken);
      const normalizedEmail = String(email || '').toLowerCase().trim();
      let { data, error } = await client
        .from('admin_users')
        .select('id, role')
        .eq('email', normalizedEmail)
        .single();

      if (error && (error.code === '42703' || String(error.message || '').includes('role'))) {
        const fallbackRes = await client
          .from('admin_users')
          .select('id')
          .eq('email', normalizedEmail)
          .single();
        data = fallbackRes.data ? { ...fallbackRes.data, role: 'owner' } : null;
        error = fallbackRes.error;
      }

      if (error?.code === 'PGRST116') {
        return { found: false, role: null };
      }
      throwIfError(error, 'Error verificando permisos de administrador');
      return {
        found: Boolean(data),
        role: data ? normalizeAdminRole(data.role, 'owner') : null
      };
    },

    async addAdminUser(email, role, accessToken) {
      const client = clientForToken(accessToken);
      const { error } = await client.from('admin_users').insert([{ email, role }]);
      if (error && error.code === '42703') {
        const { error: retryError } = await client.from('admin_users').insert([{ email }]);
        throwIfError(retryError, 'Error agregando administrador (fallback)');
        return { ok: true };
      }
      throwIfError(error, 'Error agregando administrador');
      return { ok: true };
    },

    async updateAdminUserRole(id, role, accessToken) {
      const client = clientForToken(accessToken);
      const { error } = await client.from('admin_users').update({ role }).eq('id', id);
      throwIfError(error, 'Error actualizando rol');
      return { ok: true };
    },

    async deleteAdminUser(id, accessToken) {
      const client = clientForToken(accessToken);
      const { error } = await client.from('admin_users').delete().eq('id', id);
      throwIfError(error, 'Error eliminando administrador');
      return { ok: true };
    },

    async getAdminAuditLogs(limit, accessToken) {
      const client = clientForToken(accessToken);
      const { data, error } = await client
        .from('admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) {
        if (
          error.code === '42P01' ||
          error.code === 'PGRST205' ||
          String(error.message || '').includes('admin_audit_logs')
        ) {
          return { logs: [], migrationPending: true };
        }
        throwIfError(error, 'Error consultando bitácora de auditoría');
      }

      return { logs: data || [], migrationPending: false };
    }
  };

  const authPort = {
    async getSessionFromToken(accessToken) {
      if (!accessToken) return null;
      const client = clientForToken(accessToken);
      const { data, error } = await client.auth.getUser(accessToken);
      if (error || !data?.user) return null;
      return {
        access_token: accessToken,
        user: data.user
      };
    },

    async signInWithPassword(email, password, captchaToken) {
      const { data, error } = await publicClient.auth.signInWithPassword({
        email: String(email || '').toLowerCase().trim(),
        password,
        ...(captchaToken ? { options: { captchaToken } } : {})
      });
      throwIfError(error, 'Credenciales inválidas');
      return data;
    },

    async signUp(email, password, captchaToken) {
      const { data, error } = await publicClient.auth.signUp({
        email: String(email || '').toLowerCase().trim(),
        password,
        ...(captchaToken ? { options: { captchaToken } } : {})
      });
      throwIfError(error, 'Error al registrar cuenta');
      return data;
    },

    async signOut(accessToken) {
      const client = clientForToken(accessToken);
      await client.auth.signOut();
      return { ok: true };
    },

    async resendConfirmation(email, captchaToken) {
      const { error } = await publicClient.auth.resend({
        type: 'signup',
        email,
        ...(captchaToken ? { options: { captchaToken } } : {})
      });
      throwIfError(error, 'Error reenviando confirmación');
      return { ok: true };
    },

    async resetPasswordForEmail(email, captchaToken) {
      const { error } = await publicClient.auth.resetPasswordForEmail(
        email,
        captchaToken ? { captchaToken } : undefined
      );
      throwIfError(error, 'Error enviando recuperación de contraseña');
      return { ok: true };
    },

    async updatePassword(newPassword, accessToken) {
      const client = clientForToken(accessToken);
      const { error } = await client.auth.updateUser({ password: newPassword });
      throwIfError(error, 'Error actualizando contraseña');
      return { ok: true };
    }
  };

  const storagePort = {
    async uploadImage(buffer, fileName, mimeType, accessToken) {
      const client = clientForToken(accessToken);
      const safeName = String(fileName || 'image.webp').replace(/[^a-zA-Z0-9.\-_]/g, '_');
      const filePath = `public/${Date.now()}_${safeName}`;

      const { error } = await client.storage.from('menu-images').upload(filePath, buffer, {
        cacheControl: '3600',
        upsert: false,
        contentType: mimeType || 'image/webp'
      });
      throwIfError(error, 'Error subiendo imagen a Storage');

      const {
        data: { publicUrl }
      } = client.storage.from('menu-images').getPublicUrl(filePath);
      return publicUrl;
    }
  };

  return { dataRepo, authPort, storagePort };
};
