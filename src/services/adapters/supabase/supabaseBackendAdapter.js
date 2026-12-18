import { supabase } from '../../supabaseClient';
import { normalizeAdminRole } from '../../../utils/orderUtils';

/**
 * Adaptador de Supabase para los puertos del Frontend (DataPort, AuthPort, StoragePort).
 * Es el ÚNICO módulo del frontend que importa y conoce la API de `@supabase/supabase-js`.
 */
export const createSupabaseBackendAdapter = (client = supabase) => {
  const dataPort = {
    async fetchMenuItems() {
      const { data, error } = await client
        .from('menu_items')
        .select('*')
        .order('created_at', { ascending: true });
      return { data, error };
    },

    async saveMenuItem(item) {
      const payload = {
        category: item.category,
        name: item.name,
        description: item.description,
        price: item.price,
        image_url: item.imageUrl,
        is_out_of_stock: item.isOutofStock || false
      };

      if (item.id && String(item.id).includes('-')) {
        const { error } = await client.from('menu_items').update(payload).eq('id', item.id);
        return { error };
      }
      const { error } = await client.from('menu_items').insert([payload]);
      return { error };
    },

    async deleteMenuItem(id) {
      const { error } = await client.from('menu_items').delete().eq('id', id);
      return { error };
    },

    async renameMenuCategory(oldName, newName) {
      const { error } = await client
        .from('menu_items')
        .update({ category: newName })
        .eq('category', oldName);
      return { error };
    },

    async fetchNeighborhoods() {
      const { data, error } = await client
        .from('neighborhoods')
        .select('*')
        .order('created_at', { ascending: true });
      return { data, error };
    },

    async saveNeighborhood(neighborhood) {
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
        return { error };
      }
      const { error } = await client.from('neighborhoods').insert([payload]);
      return { error };
    },

    async deleteNeighborhood(id) {
      const { error } = await client.from('neighborhoods').delete().eq('id', id);
      return { error };
    },

    async fetchSettings() {
      const { data, error } = await client
        .from('settings')
        .select('config')
        .eq('id', 1)
        .single();
      return { data: data?.config ?? null, error };
    },

    async saveSettings(settings) {
      const { error } = await client
        .from('settings')
        .update({ config: settings, updated_at: new Date() })
        .eq('id', 1);
      return { error };
    },

    async createOrder(orderPayload) {
      const { error } = await client.from('orders').insert([orderPayload]);
      if (error && error.code === '42703') {
        // Fallback seguro si la tabla aún no tiene columnas order_type o status
        const { order_type, status, ...fallbackOrderData } = orderPayload;
        const { error: retryError } = await client.from('orders').insert([fallbackOrderData]);
        return { error: retryError };
      }
      return { error };
    },

    async updateOrderStatus(orderId, status) {
      const { error } = await client.from('orders').update({ status }).eq('id', orderId);
      return { error };
    },

    async fetchOrders(startDate, endDate) {
      let query = client.from('orders').select('*');
      if (startDate) {
        query = query.gte('created_at', startDate.toISOString());
      }
      if (endDate) {
        query = query.lte('created_at', endDate.toISOString());
      }
      const { data, error } = await query.order('created_at', { ascending: false });
      return { data: data || [], error };
    },

    async fetchAdminUsers() {
      const { data, error } = await client
        .from('admin_users')
        .select('*')
        .order('created_at', { ascending: true });
      return { data: data || [], error };
    },

    async findAdminUserByEmail(email) {
      const normalizedEmail = String(email || '').toLowerCase().trim();
      let { data, error } = await client
        .from('admin_users')
        .select('id, role')
        .eq('email', normalizedEmail)
        .single();

      // Fallback seguro si la columna role aún no se ha aplicado (código PostgreSQL 42703)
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
        return { found: false, role: null, error: null };
      }
      if (error) {
        return { found: false, role: null, error };
      }
      return {
        found: Boolean(data),
        role: data ? normalizeAdminRole(data.role, 'owner') : null,
        error: null
      };
    },

    async addAdminUser(email, role = 'staff') {
      const cleanEmail = String(email || '').toLowerCase().trim();
      const safeRole = normalizeAdminRole(role, 'staff');

      const { error } = await client
        .from('admin_users')
        .insert([{ email: cleanEmail, role: safeRole }]);

      if (error && error.code === '42703') {
        const { error: retryError } = await client
          .from('admin_users')
          .insert([{ email: cleanEmail }]);
        return { error: retryError };
      }
      return { error };
    },

    async updateAdminUserRole(id, role) {
      const safeRole = normalizeAdminRole(role, 'staff');
      const { error } = await client
        .from('admin_users')
        .update({ role: safeRole })
        .eq('id', id);
      return { error };
    },

    async deleteAdminUser(id) {
      const { error } = await client.from('admin_users').delete().eq('id', id);
      return { error };
    },

    async fetchAdminAuditLogs(limit = 150) {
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
          return { logs: [], migrationPending: true, error: null };
        }
        return { logs: [], migrationPending: false, error };
      }

      return { logs: data || [], migrationPending: false, error: null };
    }
  };

  const authPort = {
    async getSession() {
      const { data, error } = await client.auth.getSession();
      return { session: data?.session ?? null, error };
    },

    onAuthStateChange(callback) {
      const { data } = client.auth.onAuthStateChange(callback);
      return {
        unsubscribe: () => data?.subscription?.unsubscribe?.()
      };
    },

    async signInWithPassword(email, password, captchaToken) {
      const payload = {
        email: String(email || '').toLowerCase().trim(),
        password,
        ...(captchaToken ? { options: { captchaToken } } : {})
      };
      const { data, error } = await client.auth.signInWithPassword(payload);
      return { data, error };
    },

    async signUp(email, password, captchaToken) {
      const payload = {
        email: String(email || '').toLowerCase().trim(),
        password,
        ...(captchaToken ? { options: { captchaToken } } : {})
      };
      const { data, error } = await client.auth.signUp(payload);
      return { data, error };
    },

    async signOut() {
      const { error } = await client.auth.signOut();
      return { error };
    },

    async resendConfirmation(email, captchaToken) {
      const { error } = await client.auth.resend({
        type: 'signup',
        email,
        ...(captchaToken ? { options: { captchaToken } } : {})
      });
      return { error };
    },

    async resetPasswordForEmail(email, captchaToken) {
      const { error } = await client.auth.resetPasswordForEmail(
        email,
        captchaToken ? { captchaToken } : undefined
      );
      return { error };
    },

    async updatePassword(newPassword) {
      const { error } = await client.auth.updateUser({ password: newPassword });
      return { error };
    }
  };

  const storagePort = {
    async uploadImage(fileBlob, fileName) {
      const safeName = String(fileName || 'image.webp').replace(/[^a-zA-Z0-9.\-_]/g, '_');
      const filePath = `public/${Date.now()}_${safeName}`;

      const { error } = await client.storage.from('menu-images').upload(filePath, fileBlob, {
        cacheControl: '3600',
        upsert: false,
        contentType: 'image/webp'
      });

      if (error) {
        throw error;
      }

      const {
        data: { publicUrl }
      } = client.storage.from('menu-images').getPublicUrl(filePath);

      return publicUrl;
    }
  };

  return { dataPort, authPort, storagePort };
};
