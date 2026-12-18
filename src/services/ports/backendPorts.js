/**
 * Puertos (Interfaces) de la frontera de infraestructura del Frontend de Antana.
 *
 * Cualquier adaptador de backend (Supabase, API REST Node.js/Express, PHP, FastAPI, etc.)
 * debe implementar exactamente estos contratos para que ninguna vista, contexto o regla
 * de negocio de React conozca el proveedor subyacente.
 */

export const DATA_PORT_METHODS = Object.freeze([
  'fetchMenuItems',
  'saveMenuItem',
  'deleteMenuItem',
  'renameMenuCategory',
  'fetchNeighborhoods',
  'saveNeighborhood',
  'deleteNeighborhood',
  'fetchSettings',
  'saveSettings',
  'createOrder',
  'updateOrderStatus',
  'fetchOrders',
  'fetchAdminUsers',
  'findAdminUserByEmail',
  'addAdminUser',
  'updateAdminUserRole',
  'deleteAdminUser',
  'fetchAdminAuditLogs'
]);

export const AUTH_PORT_METHODS = Object.freeze([
  'getSession',
  'onAuthStateChange',
  'signInWithPassword',
  'signUp',
  'signOut',
  'resendConfirmation',
  'resetPasswordForEmail',
  'updatePassword'
]);

export const STORAGE_PORT_METHODS = Object.freeze([
  'uploadImage'
]);

/**
 * Valida en tiempo de arranque/pruebas que un adaptador implemente todos los métodos del puerto.
 * @param {string} portName
 * @param {Record<string, unknown>} implementation
 * @param {readonly string[]} requiredMethods
 */
export const assertPortContract = (portName, implementation, requiredMethods) => {
  if (!implementation || typeof implementation !== 'object') {
    throw new Error(`[Antana Architecture] El adaptador para ${portName} no es un objeto válido.`);
  }
  const missing = requiredMethods.filter((method) => typeof implementation[method] !== 'function');
  if (missing.length > 0) {
    throw new Error(
      `[Antana Architecture] El adaptador para ${portName} no implementa: ${missing.join(', ')}`
    );
  }
  return implementation;
};
