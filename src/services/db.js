import { supabase } from './supabaseClient';
import { DEFAULT_ADMIN_SESSION_TIMEOUT_MINUTES, normalizeSessionTimeoutMinutes } from '../utils/orderUtils';

// Caché en memoria y deduplicación de promesas en vuelo para evitar peticiones repetitivas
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
      const { data, error } = await queryWithRetry(() =>
        supabase.from('menu_items').select('*').order('created_at', { ascending: true })
      );
      if (error || !data) {
        console.error("Error fetching menu items:", error);
        return menuCache || [];
      }
      const formattedData = data.map(item => ({
        id: item.id,
        category: item.category,
        name: item.name,
        description: item.description,
        price: item.price,
        imageUrl: item.image_url,
        isOutofStock: item.is_out_of_stock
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
  const payload = {
    category: item.category,
    name: item.name,
    description: item.description,
    price: item.price,
    image_url: item.imageUrl,
    is_out_of_stock: item.isOutofStock || false
  };

  if (item.id && item.id.includes('-')) {
    const { error } = await supabase.from('menu_items').update(payload).eq('id', item.id);
    if (error) console.error("Error updating menu item:", error);
  } else {
    const { error } = await supabase.from('menu_items').insert([payload]);
    if (error) console.error("Error inserting menu item:", error);
  }
  
  menuCache = null; // Invalida caché
  return await getMenuItems();
};

export const deleteMenuItem = async (id) => {
  const { error } = await supabase.from('menu_items').delete().eq('id', id);
  if (error) console.error("Error deleting menu item:", error);
  
  menuCache = null; // Invalida caché
  return await getMenuItems();
};

export const updateCategoryInAllItems = async (oldName, newName) => {
  const { error } = await supabase.from('menu_items').update({ category: newName }).eq('category', oldName);
  if (error) console.error("Error updating category in menu items:", error);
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
      const { data, error } = await queryWithRetry(() =>
        supabase.from('neighborhoods').select('*').order('created_at', { ascending: true })
      );
      if (error || !data) {
        console.error("Error fetching neighborhoods:", error);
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
  const payload = { 
    name: neighborhood.name, 
    price: neighborhood.price,
    isRestricted: neighborhood.isRestricted || false,
    meetingPointName: neighborhood.meetingPointName || '',
    meetingPointAddress: neighborhood.meetingPointAddress || '',
    customAlertMessage: neighborhood.customAlertMessage || ''
  };
  if (neighborhood.id && neighborhood.id.includes('-')) {
    await supabase.from('neighborhoods').update(payload).eq('id', neighborhood.id);
  } else {
    await supabase.from('neighborhoods').insert([payload]);
  }
  
  neighborhoodCache = null;
  return await getNeighborhoods();
};

export const deleteNeighborhood = async (id) => {
  await supabase.from('neighborhoods').delete().eq('id', id);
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
      const { data, error } = await queryWithRetry(() =>
        supabase.from('settings').select('config').eq('id', 1).single()
      );

      const defaultSettings = {
        branding: {
          logoUrl: '/antana-logo-oficial.png',
          logoGallery: [], // Almacena hasta 5 logos para festividades
          title: 'Sabor *Angus* Inigualable',
          description: 'Una mezcla perfecta entre lo industrial y lo retro. Disfruta de la mejor carne Angus certificada en el corazón de Neiva.'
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

      if (error) {
        console.error("Error fetching settings:", error);
        return settingsCache || defaultSettings;
      }

      let mergedCategories = data.config.customCategories || [];

      const requiredCats = [
        'Hamburguesas', 'Salchipapas', 'Perros Calientes', 'Bebidas', 'Postres', 
        'Adicionales', 'Extras - Salsas', 'Extras - Ingredientes Hamburguesas', 
        'Extras - Ingredientes Perros', 'Extras - Ingredientes Salchipapas', 'Extras - Opciones Bebidas'
      ];

      const missingCats = requiredCats.filter(cat => !mergedCategories.includes(cat));

      if (missingCats.length > 0) {
        mergedCategories = [...mergedCategories, ...missingCats];
        supabase.from('settings').update({ 
          config: { ...data.config, customCategories: mergedCategories } 
        }).eq('id', 1);
      }

      const finalConfig = {
        ...defaultSettings,
        ...data.config,
        sessionTimeoutMinutes: normalizeSessionTimeoutMinutes(data.config?.sessionTimeoutMinutes),
        customCategories: mergedCategories,
        productRecommendations: {
          ...defaultSettings.productRecommendations,
          ...(data.config.productRecommendations || {})
        },
        categoryLimits: {
          ...defaultSettings.categoryLimits,
          ...(data.config.categoryLimits || {})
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
  const { error } = await supabase.from('settings').update({ config: settings, updated_at: new Date() }).eq('id', 1);
  if (error) console.error("Error updating settings:", error);
  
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
  const { error } = await supabase.from('orders').insert([orderData]);
  if (error) {
    // Si la tabla en Supabase aún no tiene las columnas order_type o status (código PostgreSQL 42703),
    // reintentamos con las columnas base para no perder el pedido.
    if (error.code === '42703') {
      const { order_type, status, ...fallbackOrderData } = orderData;
      const { error: retryError } = await supabase.from('orders').insert([fallbackOrderData]);
      if (retryError) {
        console.error("Error inserting order (fallback):", retryError);
        throw retryError;
      }
      return;
    }
    console.error("Error inserting order:", error);
    throw error;
  }
};

export const updateOrderStatus = async (orderId, status) => {
  const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
  if (error) {
    console.error("Error updating order status:", error);
    throw error;
  }
};

export const getOrders = async (startDate, endDate) => {
  let query = supabase.from('orders').select('*');
  
  if (startDate) {
    query = query.gte('created_at', startDate.toISOString());
  }
  if (endDate) {
    query = query.lte('created_at', endDate.toISOString());
  }
  
  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) {
    console.error("Error fetching orders:", error);
    return [];
  }
  return data;
};

// ---------------------- STORAGE (IMAGENES) ----------------------
export const uploadImage = async (fileBlob, fileName) => {
  // Limpiamos el nombre del archivo para evitar problemas en URLs
  const safeName = fileName.replace(/[^a-zA-Z0-9.\-_]/g, '_');
  const filePath = `public/${Date.now()}_${safeName}`;

  const { data, error } = await supabase
    .storage
    .from('menu-images')
    .upload(filePath, fileBlob, {
      cacheControl: '3600',
      upsert: false,
      contentType: 'image/webp'
    });

  if (error) {
    console.error('Error uploading image:', error);
    throw error;
  }

  const { data: { publicUrl } } = supabase
    .storage
    .from('menu-images')
    .getPublicUrl(filePath);

  return publicUrl;
};

// ---------------------- ADMINISTRADORES (Seguridad) ----------------------
export const getAdminUsers = async () => {
  const { data, error } = await supabase.from('admin_users').select('*').order('created_at', { ascending: false });
  if (error) {
    console.error("Error fetching admin users:", error);
    return [];
  }
  return data;
};

export const addAdminUser = async (email) => {
  const { error } = await supabase.from('admin_users').insert([{ email: email.toLowerCase().trim() }]);
  if (error) {
    console.error("Error adding admin user:", error);
    throw error;
  }
};

export const deleteAdminUser = async (id) => {
  const { error } = await supabase.from('admin_users').delete().eq('id', id);
  if (error) {
    console.error("Error deleting admin user:", error);
    throw error;
  }
};

