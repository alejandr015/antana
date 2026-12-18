import {
  normalizeAdminRole,
  validateOrderPayload,
  validateOrderStatus
} from '../domain/orderRules.js';
import { ForbiddenError, ValidationError } from '../domain/errors.js';

/**
 * Casos de Uso del Backend Hexagonal de Antana.
 * Orquestan reglas de dominio, permisos (Owner vs Staff) y caché compartida,
 * delegando la persistencia únicamente en los Puertos inyectados.
 */
export const createAntanaUseCases = ({ dataRepo, authPort, storagePort, cache }) => {
  return {
    // ---------------------- MENÚ ----------------------
    async listMenuItems(forceRefresh = false) {
      return cache.getOrLoad('menu_items', () => dataRepo.getMenuItems(), forceRefresh);
    },

    async saveMenuItem(item, accessToken) {
      if (!item?.name || !item?.category) {
        throw new ValidationError('El producto requiere nombre y categoría.');
      }
      await dataRepo.saveMenuItem(item, accessToken);
      cache.invalidate('menu_items');
      return cache.getOrLoad('menu_items', () => dataRepo.getMenuItems(), true);
    },

    async deleteMenuItem(id, accessToken) {
      if (!id) throw new ValidationError('El ID del producto es obligatorio.');
      await dataRepo.deleteMenuItem(id, accessToken);
      cache.invalidate('menu_items');
      return cache.getOrLoad('menu_items', () => dataRepo.getMenuItems(), true);
    },

    async renameMenuCategory(oldName, newName, accessToken) {
      if (!oldName || !newName) {
        throw new ValidationError('Se requieren el nombre anterior y el nuevo nombre de categoría.');
      }
      await dataRepo.renameMenuCategory(oldName, newName, accessToken);
      cache.invalidate('menu_items');
      return cache.getOrLoad('menu_items', () => dataRepo.getMenuItems(), true);
    },

    // ---------------------- BARRIOS ----------------------
    async listNeighborhoods(forceRefresh = false) {
      return cache.getOrLoad('neighborhoods', () => dataRepo.getNeighborhoods(), forceRefresh);
    },

    async saveNeighborhood(neighborhood, accessToken) {
      if (!neighborhood?.name) {
        throw new ValidationError('El nombre del barrio es obligatorio.');
      }
      await dataRepo.saveNeighborhood(neighborhood, accessToken);
      cache.invalidate('neighborhoods');
      return cache.getOrLoad('neighborhoods', () => dataRepo.getNeighborhoods(), true);
    },

    async deleteNeighborhood(id, accessToken) {
      if (!id) throw new ValidationError('El ID del barrio es obligatorio.');
      await dataRepo.deleteNeighborhood(id, accessToken);
      cache.invalidate('neighborhoods');
      return cache.getOrLoad('neighborhoods', () => dataRepo.getNeighborhoods(), true);
    },

    // ---------------------- SETTINGS ----------------------
    async getSettings(forceRefresh = false) {
      return cache.getOrLoad('settings', () => dataRepo.getSettings(), forceRefresh);
    },

    async saveSettings(config, accessToken) {
      if (!config || typeof config !== 'object') {
        throw new ValidationError('La configuración debe ser un objeto válido.');
      }
      await dataRepo.saveSettings(config, accessToken);
      cache.set('settings', config);
      return config;
    },

    // ---------------------- PEDIDOS ----------------------
    async createOrder(rawOrderPayload) {
      const validated = validateOrderPayload(rawOrderPayload);
      return dataRepo.createOrder(validated);
    },

    async updateOrderStatus(orderId, status, accessToken) {
      if (!orderId) throw new ValidationError('El ID del pedido es obligatorio.');
      const validStatus = validateOrderStatus(status);
      return dataRepo.updateOrderStatus(orderId, validStatus, accessToken);
    },

    async listOrders(startDate, endDate, accessToken) {
      return dataRepo.getOrders(startDate, endDate, accessToken);
    },

    // ---------------------- ADMIN Y AUDITORÍA ----------------------
    async checkAdminByEmail(email, accessToken) {
      return dataRepo.findAdminUserByEmail(email, accessToken);
    },

    async listAdminUsers(actorRole, accessToken) {
      if (actorRole !== 'owner') {
        throw new ForbiddenError('Solo los usuarios Owner pueden consultar la lista de administradores.');
      }
      const rows = await dataRepo.getAdminUsers(accessToken);
      return rows.map((row) => ({
        ...row,
        role: normalizeAdminRole(row.role, 'owner')
      }));
    },

    async addAdminUser(email, role, actorRole, accessToken) {
      if (actorRole !== 'owner') {
        throw new ForbiddenError('Solo los usuarios Owner pueden agregar administradores.');
      }
      const cleanEmail = String(email || '').toLowerCase().trim();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new ValidationError('Correo electrónico inválido.');
      }
      return dataRepo.addAdminUser(cleanEmail, normalizeAdminRole(role, 'staff'), accessToken);
    },

    async updateAdminUserRole(id, role, actorRole, accessToken) {
      if (actorRole !== 'owner') {
        throw new ForbiddenError('Solo los usuarios Owner pueden cambiar roles.');
      }
      return dataRepo.updateAdminUserRole(id, normalizeAdminRole(role, 'staff'), accessToken);
    },

    async deleteAdminUser(id, actorRole, accessToken) {
      if (actorRole !== 'owner') {
        throw new ForbiddenError('Solo los usuarios Owner pueden revocar administradores.');
      }
      return dataRepo.deleteAdminUser(id, accessToken);
    },

    async listAuditLogs(limit, actorRole, accessToken) {
      if (actorRole !== 'owner') {
        throw new ForbiddenError('Solo los usuarios Owner pueden consultar la bitácora de auditoría.');
      }
      const safeLimit = Math.min(Math.max(Number(limit) || 150, 1), 500);
      return dataRepo.getAdminAuditLogs(safeLimit, accessToken);
    },

    // ---------------------- AUTH ----------------------
    getSessionFromToken: (token) => authPort.getSessionFromToken(token),
    signInWithPassword: (email, password, captchaToken) =>
      authPort.signInWithPassword(email, password, captchaToken),
    signUp: (email, password, captchaToken) => authPort.signUp(email, password, captchaToken),
    signOut: (token) => authPort.signOut(token),
    resendConfirmation: (email, captchaToken) => authPort.resendConfirmation(email, captchaToken),
    resetPasswordForEmail: (email, captchaToken) =>
      authPort.resetPasswordForEmail(email, captchaToken),
    updatePassword: (newPassword, token) => authPort.updatePassword(newPassword, token),

    // ---------------------- STORAGE ----------------------
    async uploadImage(buffer, fileName, mimeType, accessToken) {
      if (!buffer || !buffer.length) {
        throw new ValidationError('El archivo de imagen es obligatorio.');
      }
      return storagePort.uploadImage(buffer, fileName, mimeType || 'image/webp', accessToken);
    }
  };
};
