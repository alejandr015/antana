import { dataPort, storagePort } from './container';
import {
  DEFAULT_ADMIN_SESSION_TIMEOUT_MINUTES,
  normalizeSessionTimeoutMinutes,
  normalizeAdminRole
} from '../utils/orderUtils';

// Caché en memoria y deduplicación de promesas en vuelo (agnóstica del proveedor de BD)
let menuCache = null;
let menuCacheTimestamp = 0;
let menuInflight = null;
let neighborhoodCache = null;
let neighborhoodCacheTimestamp = 0;
let neighborhoodInflight = null;
let settingsCache = null;
let settingsCacheTimestamp = 0;
let settingsInflight = null;
const CACHE_DURATION = 1000 * 60 * 5; // 5 minutos de caché

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isTransientDbError = (error) => {
  if (!error) return false;
  const msg = String(error.message || error.details || '').toLowerCase();
  return (
    msg.includes('fetch') ||
    msg.includes('network') ||
    msg.includes('timeout') ||
    msg.includes('abort') ||
    msg.includes('load failed') ||
    (typeof error.status === 'number' && error.status >= 500)
  );
};

const queryWithRetry = async (operation, retries = 2, baseDelayMs = 900) => {
  let lastResult;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      lastResult = await operation();
      if (!lastResult?.error || !isTransientDbError(lastResult.error) || attempt === retries) {
        return lastResult;
      }
    } catch (err) {
      lastResult = { data: null, error: err };
      if (attempt === retries) return lastResult;
    }
    await wait(baseDelayMs * (attempt + 1));
  }
  return lastResult;
};

export const getMenuItems = async (forceRefresh = false) => {
  if (!forceRefresh && menuCache && (Date.now() - menuCacheTimestamp < CACHE_DURATION)) {
    return menuCache;
  }
  if (!forceRefresh && menuInflight) {
    return menuInflight;
  }

  menuInflight = (async () => {
    try {
      const { data, error } = await queryWithRetry(() => dataPort.fetchMenuItems());
      if (error || !data) {
        console.error('Error fetching menu items:', error);
        return menuCache || [];
      }
      const formattedData = data.map((item) => ({
        id: item.id,
        category: item.category,
        name: item.name,
        description: item.description,
        price: item.price,
        imageUrl: item.imageUrl ?? item.image_url,
        isOutofStock: item.isOutofStock ?? item.is_out_of_stock
      }));

      menuCache = formattedData;
      menuCacheTimestamp = Date.now();
      return formattedData;
    } finally {
      menuInflight = null;
    }
  })();

  return menuInflight;
};

export const saveMenuItem = async (item) => {
  const { error } = await dataPort.saveMenuItem(item);
  if (error) console.error('Error saving menu item:', error);

  menuCache = null; // Invalida caché
  return await getMenuItems();
};

export const deleteMenuItem = async (id) => {
  const { error } = await dataPort.deleteMenuItem(id);
  if (error) console.error('Error deleting menu item:', error);

  menuCache = null; // Invalida caché
  return await getMenuItems();
};

export const updateCategoryInAllItems = async (oldName, newName) => {
  const { error } = await dataPort.renameMenuCategory(oldName, newName);
  if (error) console.error('Error updating category in menu items:', error);

  menuCache = null;
  return await getMenuItems();
};

export const getNeighborhoods = async (forceRefresh = false) => {
  if (!forceRefresh && neighborhoodCache && (Date.now() - neighborhoodCacheTimestamp < CACHE_DURATION)) {
    return neighborhoodCache;
  }
  if (!forceRefresh && neighborhoodInflight) {
    return neighborhoodInflight;
  }

  neighborhoodInflight = (async () => {
    try {
      const { data, error } = await queryWithRetry(() => dataPort.fetchNeighborhoods());
      if (error || !data) {
        console.error('Error fetching neighborhoods:', error);
        return neighborhoodCache || [];
      }

      neighborhoodCache = data;
      neighborhoodCacheTimestamp = Date.now();
      return data;
    } finally {
      neighborhoodInflight = null;
    }
  })();

  return neighborhoodInflight;
};

export const saveNeighborhood = async (neighborhood) => {
  const { error } = await dataPort.saveNeighborhood(neighborhood);
  if (error) console.error('Error saving neighborhood:', error);

  neighborhoodCache = null;
  return await getNeighborhoods();
};

export const deleteNeighborhood = async (id) => {
  const { error } = await dataPort.deleteNeighborhood(id);
  if (error) console.error('Error deleting neighborhood:', error);

  neighborhoodCache = null;
  return await getNeighborhoods();
};

export const getSettings = async (forceRefresh = false) => {
  if (!forceRefresh && settingsCache && (Date.now() - settingsCacheTimestamp < CACHE_DURATION)) {
    return settingsCache;
  }
  if (!forceRefresh && settingsInflight) {
    return settingsInflight;
  }

  settingsInflight = (async () => {
    try {
      const { data: configData, error } = await queryWithRetry(() => dataPort.fetchSettings());

      const defaultSettings = {
        branding: {
          logoUrl: '/antana-logo-oficial.png',
          logoGallery: [], // Almacena hasta 5 logos para festividades
          title: 'Sabor *Angus* Inigualable',
          description:
            'Una mezcla perfecta entre lo industrial y lo retro. Disfruta de la mejor carne Angus certificada en el corazón de Neiva.'
        },
        customCategories: [
          'Hamburguesas', 'Salchipapas', 'Perros Calientes', 'Bebidas', 'Postres',
          'Adicionales', 'Extras - Salsas', 'Extras - Ingredientes Hamburguesas',
          'Extras - Ingredientes Perros', 'Extras - Ingredientes Salchipapas', 'Extras - Opciones Bebidas'
        ],
        preOrderAlert: { active: false, title: '', message: '', allowContinue: true },
        normalAlert: {
          title: 'Confirmación de Pedido',
          message: 'El tiempo que tardará tu pedido te lo informaremos por WhatsApp una vez se haya realizado el pago.'
        },
        whatsappTemplate: '',
        sessionTimeoutMinutes: DEFAULT_ADMIN_SESSION_TIMEOUT_MINUTES,
        productRecommendations: {
          'Hamburguesas': ['Salsas aparte', 'Sin salsas'],
          'Salchipapas': ['Salsas aparte', 'Sin salsas'],
          'Perros Calientes': ['Salsas aparte', 'Sin salsas'],
          'Bebidas': []
        },
        categoryLimits: {
          'Hamburguesas': { active: true, limit: 10 },
          'Salchipapas': { active: true, limit: 5 },
          'Perros Calientes': { active: true, limit: 10 },
          'Bebidas': { active: true, limit: 20 },
          'Postres': { active: true, limit: 10 },
          'Adicionales': { active: true, limit: 10 },
          'Extras - Salsas': { active: true, limit: 5 },
          'Extras - Ingredientes Hamburguesas': { active: true, limit: 5 },
          'Extras - Ingredientes Perros': { active: true, limit: 5 },
          'Extras - Ingredientes Salchipapas': { active: true, limit: 5 },
          'Extras - Opciones Bebidas': { active: true, limit: 5 }
        }
      };

      if (error || !configData) {
        if (error) console.error('Error fetching settings:', error);
        return settingsCache || defaultSettings;
      }

      let mergedCategories = configData.customCategories || [];

      const requiredCats = [
        'Hamburguesas', 'Salchipapas', 'Perros Calientes', 'Bebidas', 'Postres',
        'Adicionales', 'Extras - Salsas', 'Extras - Ingredientes Hamburguesas',
        'Extras - Ingredientes Perros', 'Extras - Ingredientes Salchipapas', 'Extras - Opciones Bebidas'
      ];

      const missingCats = requiredCats.filter((cat) => !mergedCategories.includes(cat));
      if (missingCats.length > 0) {
        mergedCategories = [...mergedCategories, ...missingCats];
      }

      const finalConfig = {
        ...defaultSettings,
        ...configData,
        sessionTimeoutMinutes: normalizeSessionTimeoutMinutes(configData?.sessionTimeoutMinutes),
        customCategories: mergedCategories,
        productRecommendations: {
          ...defaultSettings.productRecommendations,
          ...(configData.productRecommendations || {})
        },
        categoryLimits: {
          ...defaultSettings.categoryLimits,
          ...(configData.categoryLimits || {})
        }
      };

      settingsCache = finalConfig;
      settingsCacheTimestamp = Date.now();
      return finalConfig;
    } finally {
      settingsInflight = null;
    }
  })();

  return settingsInflight;
};

export const saveSettings = async (settings) => {
  const { error } = await dataPort.saveSettings(settings);
  if (error) console.error('Error updating settings:', error);

  settingsCache = settings; // Update cache immediately
  settingsCacheTimestamp = Date.now();

  // Despachar evento para que componentes como Navbar se actualicen automáticamente
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('settingsUpdated', { detail: settings }));
  }

  return settings;
};

// ---------------------- PEDIDOS / ESTADÍSTICAS ----------------------
export const saveOrder = async (orderData) => {
  const safeOrderPayload = {
    ...orderData,
    status: 'pendiente',
    delivery_fee: 0
  };
  const { error } = await dataPort.createOrder(safeOrderPayload);
  if (error) {
    console.error('Error inserting order:', error);
    throw error;
  }
};

export const updateOrderStatus = async (orderId, status) => {
  const { error } = await dataPort.updateOrderStatus(orderId, status);
  if (error) {
    console.error('Error updating order status:', error);
    throw error;
  }
};

export const getOrders = async (startDate, endDate) => {
  const { data, error } = await dataPort.fetchOrders(startDate, endDate);
  if (error) {
    console.error('Error fetching orders:', error);
    return [];
  }
  return data;
};

// ---------------------- STORAGE (IMAGENES) ----------------------
export const uploadImage = async (fileBlob, fileName) => {
  try {
    return await storagePort.uploadImage(fileBlob, fileName);
  } catch (error) {
    console.error('Error uploading image:', error);
    throw error;
  }
};

// ---------------------- ADMINISTRADORES Y AUDITORÍA (Seguridad) ----------------------
export const getAdminUsers = async () => {
  const { data, error } = await dataPort.fetchAdminUsers();
  if (error) {
    console.error('Error fetching admin users:', error);
    return [];
  }
  return (data || []).map((row) => ({
    ...row,
    // Si la migración SQL de roles aún no se ha aplicado, tratar cuentas existentes como 'owner'
    role: normalizeAdminRole(row.role, 'owner')
  }));
};

export const addAdminUser = async (email, role = 'staff') => {
  const { error } = await dataPort.addAdminUser(email, role);
  if (error) {
    console.error('Error adding admin user:', error);
    throw error;
  }
};

export const updateAdminUserRole = async (id, role) => {
  const { error } = await dataPort.updateAdminUserRole(id, role);
  if (error) {
    console.error('Error updating admin user role:', error);
    throw error;
  }
};

export const deleteAdminUser = async (id) => {
  const { error } = await dataPort.deleteAdminUser(id);
  if (error) {
    console.error('Error deleting admin user:', error);
    throw error;
  }
};

export const getAdminAuditLogs = async (limit = 150) => {
  const { logs, migrationPending, error } = await dataPort.fetchAdminAuditLogs(limit);
  if (error) {
    console.error('Error fetching admin audit logs:', error);
    return { logs: [], migrationPending: false, error };
  }
  return { logs: logs || [], migrationPending: Boolean(migrationPending) };
};
