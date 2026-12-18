/**
 * Puertos (Interfaces) del Backend Hexagonal de Antana.
 * Los Casos de Uso (`application/`) dependen exclusivamente de estos contratos,
 * nunca de Supabase, MySQL, PostgreSQL ni de un proveedor de Storage concreto.
 */

export const DATA_REPOSITORY_METHODS = Object.freeze([
  'getMenuItems',
  'saveMenuItem',
  'deleteMenuItem',
  'renameMenuCategory',
  'getNeighborhoods',
  'saveNeighborhood',
  'deleteNeighborhood',
  'getSettings',
  'saveSettings',
  'createOrder',
  'updateOrderStatus',
  'getOrders',
  'getAdminUsers',
  'findAdminUserByEmail',
  'addAdminUser',
  'updateAdminUserRole',
  'deleteAdminUser',
  'getAdminAuditLogs'
]);

export const AUTH_PORT_METHODS = Object.freeze([
  'getSessionFromToken',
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

export const assertServerPort = (portName, implementation, requiredMethods) => {
  if (!implementation || typeof implementation !== 'object') {
    throw new Error(`[Antana Server] El adaptador para ${portName} no es válido.`);
  }
  const missing = requiredMethods.filter((method) => typeof implementation[method] !== 'function');
  if (missing.length > 0) {
    throw new Error(
      `[Antana Server] El adaptador para ${portName} no implementa: ${missing.join(', ')}`
    );
  }
  return implementation;
};
