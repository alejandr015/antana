// ============================================================================
// ANTANA — MOTOR INTERACTIVO 1:1 EN HTML/CSS/JS PURO (MODO SOLO LECTURA SEGURO)
// Carga el catálogo y fotos reales de Antana vía Vite sin modificar la BD real
// ============================================================================

const FALLBACK_ITEMS = [
  { id: 'f1', category: 'Hamburguesas', name: 'Antana Angus Especial', description: '180g de carne Angus certificada, queso cheddar fundido, tocineta ahumada artesanal y cebolla caramelizada en pan brioche.', price: 28000, imageUrl: '/hero-burger.webp', isOutofStock: false },
  { id: 'f2', category: 'Hamburguesas', name: 'Doble Smash Trufada', description: 'Doble medallón Angus costra crocante, queso doble crema, mayonesa de trufa negra y pepinillos de la casa.', price: 33000, imageUrl: '/hero-burger.webp', isOutofStock: false },
  { id: 'f3', category: 'Salchipapas', name: 'Salchipapa Angus Imperial', description: 'Papas rústicas crocantes, trozos de carne Angus a la parrilla, chorizo artesanal, maíz tierno y baño de queso.', price: 31000, imageUrl: '/hero-burger.webp', isOutofStock: false },
  { id: 'f4', category: 'Perros Calientes', name: 'Perro Brisket Ahumado', description: 'Salchicha tipo americana, tocineta crocante, queso mozzarella gratinado y cebollitas crispy.', price: 22000, imageUrl: '/hero-burger.webp', isOutofStock: false },
  { id: 'f5', category: 'Bebidas', name: 'Soda Artesanal Frutos Rojos', description: 'Reducción natural de frutos rojos, soda helada y toque cítrico refrescante.', price: 11000, imageUrl: '/planet-logo.jpg', isOutofStock: false },
  { id: 'f6', category: 'Postres', name: 'Brownie Tibio con Helado', description: 'Brownie melcochudo de chocolate 70% acompañado de helado artesanal de vainilla.', price: 14000, imageUrl: '/anim_planet.jpg', isOutofStock: true },
  { id: 'e1', category: 'Extras - Ingredientes Hamburguesas', name: 'Tocineta Ahumada Extra', description: '', price: 4500, imageUrl: '', isOutofStock: false },
  { id: 'e2', category: 'Extras - Ingredientes Hamburguesas', name: 'Queso Cheddar Fundido', description: '', price: 3500, imageUrl: '', isOutofStock: false },
  { id: 'e3', category: 'Extras - Ingredientes Perros', name: 'Tocineta Picada', description: '', price: 3500, imageUrl: '', isOutofStock: false },
  { id: 'e4', category: 'Extras - Ingredientes Salchipapas', name: 'Maíz Tierno Gratinado', description: '', price: 4000, imageUrl: '', isOutofStock: false },
  { id: 's1', category: 'Extras - Salsas', name: 'Salsa de la Casa Antana', description: '', price: 0, imageUrl: '', isOutofStock: false },
  { id: 's2', category: 'Extras - Salsas', name: 'Ajo Rostizado Artesanal', description: '', price: 0, imageUrl: '', isOutofStock: false },
  { id: 's3', category: 'Extras - Salsas', name: 'BBQ Ahumada Bourbon', description: '', price: 0, imageUrl: '', isOutofStock: false },
  { id: 'b1', category: 'Extras - Opciones Bebidas', name: 'Con hielo extra', description: '', price: 0, imageUrl: '', isOutofStock: false }
];

const FALLBACK_SETTINGS = {
  branding: {
    logoUrl: '/antana-logo-oficial.png',
    title: 'Sabor *Angus* Inigualable',
    description: 'Una mezcla perfecta entre lo industrial y lo retro. Disfruta de la mejor carne Angus certificada en el corazón de Neiva.'
  },
  customCategories: [
    'Hamburguesas', 'Salchipapas', 'Perros Calientes', 'Bebidas', 'Postres',
    'Adicionales', 'Extras - Salsas', 'Extras - Ingredientes Hamburguesas',
    'Extras - Ingredientes Perros', 'Extras - Ingredientes Salchipapas', 'Extras - Opciones Bebidas'
  ],
  sessionTimeoutMinutes: 300,
  preOrderAlert: { active: false, title: '', message: '', allowContinue: true },
  whatsappTemplate: 'Hola Antana! Quiero realizar este pedido:\n\n{pedido}\n\nCliente: {nombre} ({celular})\nBarrio: {barrio}\nDirección: {direccion}\nTotal: {total}',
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
    'Adicionales': { active: true, limit: 10 }
  }
};

const DEMO_ORDERS = [
  { id: 'ord-1048', created: 'Hoy · 8:42 PM', customer: 'Camila Vargas', phone: '320 444 9987', type: 'Domicilio · Altico', itemsSummary: '2x Antana Angus Especial, 1x Soda', total: 67000, status: 'confirmado' },
  { id: 'ord-1047', created: 'Hoy · 8:15 PM', customer: 'Andrés Perdomo', phone: '315 220 1189', type: 'Recoger en Local', itemsSummary: '1x Salchipapa Imperial', total: 31000, status: 'pendiente' },
  { id: 'ord-1046', created: 'Hoy · 7:50 PM', customer: 'Laura Rojas', phone: '310 887 4512', type: 'Domicilio · Quirinal', itemsSummary: '2x Perro Brisket, 2x Bebidas', total: 62000, status: 'entregado' },
  { id: 'ord-1045', created: 'Hoy · 7:12 PM', customer: 'Carlos Méndez', phone: '318 410 9920', type: 'Domicilio · El Vergel', itemsSummary: '1x Doble Smash Trufada', total: 33000, status: 'entregado' }
];

const DEMO_ADMINS = [
  { id: 1, email: 'gerencia@antana.com', date: '15/10/2026' },
  { id: 2, email: 'admin@antanahamburgueseria.com', date: '28/10/2026' }
];

const state = {
  view: 'store',
  theme: 'editorial',
  items: [...FALLBACK_ITEMS],
  settings: structuredClone(FALLBACK_SETTINGS),
  orders: [...DEMO_ORDERS],
  admins: [...DEMO_ADMINS],

  // Tienda
  storeCategory: 'Todos',
  storeSearch: '',
  cart: [],

  // Modal Producto
  modalProduct: null,
  modalStep: 'info', // 'info' | 'customize'
  modalActiveTab: 'ingredientes',
  modalQty: 1,
  modalExtras: [], // [{ id, name, price, category, quantity }]
  modalRecs: [],
  modalComment: '',
  editingCartId: null,
  confirmedLargeQty: false,

  // Checkout
  orderType: 'delivery',
  paymentMethod: 'Efectivo',

  // Admin
  adminTab: 'profile',
  adminCatalogOpen: true,
  adminSearch: '',
  adminCategoryFilter: 'Todos',
  adminRecCategory: 'Hamburguesas',
  adminAlertMode: 'normal',
  analyticsPeriod: 'month'
};

// ============================================================================
// UTILIDADES PURAS IDÉNTICAS A orderUtils.js & stringUtils.js
// ============================================================================
function normalizeText(str = '') {
  return String(str).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatHighlightedTitle(text = '') {
  const clean = String(text).replace(/<\/?span[^>]*>/gi, '*');
  const escaped = escapeHtml(clean);
  return escaped.replace(/\*(.+?)\*/g, '<span>$1</span>');
}

function formatCOP(val) {
  return '$' + Number(val || 0).toLocaleString('es-CO');
}

// Regla QC-03: primeras 2 salsas gratis ($0), luego +$1.000 por par adicional
function calculateExtrasTotal(extras = []) {
  return extras.reduce((sum, ext) => {
    const qty = ext.quantity || 1;
    if (ext.price === 0 && qty > 2) {
      return sum + Math.ceil((qty - 2) / 2) * 1000;
    }
    return sum + ext.price * qty;
  }, 0);
}

// Regla QC-05: Bebidas nunca muestra Salsas ni Ingredientes
function getCustomizerConfig(category) {
  if (category === 'Bebidas') {
    return {
      tabs: [{ id: 'opciones_bebidas', label: '+ Opciones' }],
      map: { opciones_bebidas: 'Extras - Opciones Bebidas' }
    };
  }
  const ingMap = {
    'Hamburguesas': 'Extras - Ingredientes Hamburguesas',
    'Perros Calientes': 'Extras - Ingredientes Perros',
    'Salchipapas': 'Extras - Ingredientes Salchipapas'
  };
  return {
    tabs: [
      { id: 'ingredientes', label: '+ Ingredientes' },
      { id: 'salsas', label: '+ Salsas' }
    ],
    map: {
      ingredientes: ingMap[category] || 'Extras - Ingredientes Hamburguesas',
      salsas: 'Extras - Salsas'
    }
  };
}

function getRecTitle(category = '') {
  const map = {
    'Hamburguesas': 'Recomendaciones para tu hamburguesa:',
    'Perros Calientes': 'Recomendaciones para tu perro caliente:',
    'Salchipapas': 'Recomendaciones para tu salchipapa:',
    'Postres': 'Recomendaciones para tu postre:'
  };
  return map[category] || `Recomendaciones para tu ${category.toLowerCase() || 'pedido'}:`;
}

// View Transitions + Top-Layer Dialog Fallbacks (Modern Web Guidance)
function withTransition(fn, focusEl) {
  if (!document.startViewTransition) {
    fn();
    focusEl?.focus({ preventScroll: true });
    return;
  }
  const vt = document.startViewTransition(() => fn());
  if (focusEl) vt.finished.finally(() => focusEl.focus({ preventScroll: true }));
}

let supportsDiscrete;
function canAnimateDisplay() {
  if (supportsDiscrete !== undefined) return supportsDiscrete;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) return false;
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDiscrete = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDiscrete;
}

async function closeDialog(dialog) {
  if (!dialog?.open) return;
  if (!(window.CSS?.supports?.('overlay', 'auto') && canAnimateDisplay())) {
    dialog.setAttribute('data-closing', '');
    const anims = dialog.getAnimations({ subtree: true });
    if (anims.length) {
      await Promise.race([
        Promise.allSettled(anims.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 320))
      ]);
    }
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}

function wireDialog(dialog) {
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeDialog(dialog);
  });
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    dialog.addEventListener('click', (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      const inside = r.top <= e.clientY && e.clientY <= r.bottom && r.left <= e.clientX && e.clientX <= r.right;
      if (!inside) closeDialog(dialog);
    });
  }
}

let toastTimer;
function showToast(msg) {
  const t = document.getElementById('protoToast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2800);
}

// AlertModal genérico idéntico a AlertModal.jsx
let alertConfirmHandler = null;
function openAlert({ title = 'Información', message = '', confirmText = '', cancelText = 'Entendido', onConfirm = null }) {
  const modal = document.getElementById('alertModal');
  document.getElementById('alertModalTitle').textContent = title;
  document.getElementById('alertModalMessage').textContent = message;
  const cancelBtn = document.getElementById('alertCancelBtn');
  const confirmBtn = document.getElementById('alertConfirmBtn');

  cancelBtn.textContent = cancelText;
  alertConfirmHandler = onConfirm;
  if (onConfirm) {
    confirmBtn.hidden = false;
    confirmBtn.textContent = confirmText || 'Aceptar';
  } else {
    confirmBtn.hidden = true;
  }
  if (!modal.open) modal.showModal();
}

// ============================================================================
// CARGA EN SOLO LECTURA DEL CATÁLOGO REAL DE ANTANA (PRODUCCIÓN VERCEL + LOCAL VITE)
// ============================================================================
async function loadRealAntanaData() {
  const statusEl = document.getElementById('protoCatalogStatus');
  let loaded = false;

  // 1. Intentar primero el endpoint público de producción (/api/public-catalog)
  try {
    const res = await fetch('/api/public-catalog');
    const ctype = res.headers.get('content-type') || '';
    if (res.ok && ctype.includes('application/json')) {
      const payload = await res.json();
      if (payload?.ok && Array.isArray(payload.items) && payload.items.length > 0) {
        state.items = structuredClone(payload.items);
        if (payload.settings && typeof payload.settings === 'object') {
          state.settings = {
            ...structuredClone(FALLBACK_SETTINGS),
            ...structuredClone(payload.settings)
          };
        }
        loaded = true;
      }
    }
  } catch {
    // Continuar con carga local Vite si estamos en npm run dev
  }

  // 2. En entorno local Vite (npm run dev), cargar directamente desde db.js en solo-lectura
  if (!loaded) {
    try {
      const dbPath = '/src/services/' + 'db.js';
      const db = await import(/* @vite-ignore */ dbPath);
      const [realItems, realSettings] = await Promise.all([
        db.getMenuItems(),
        db.getSettings()
      ]);

      if (Array.isArray(realItems) && realItems.length > 0) {
        state.items = structuredClone(realItems);
        loaded = true;
      }
      if (realSettings && typeof realSettings === 'object') {
        state.settings = structuredClone(realSettings);
      }
    } catch {
      // Usar respaldo local si no hay red
    }
  }

  if (loaded) {
    const mainCount = state.items.filter((i) => !i.category?.startsWith('Extras - ')).length;
    const extraCount = state.items.length - mainCount;
    statusEl.textContent = `✓ ${mainCount} platos + ${extraCount} adicionales reales (solo lectura)`;
  } else {
    statusEl.textContent = 'Catálogo local de respaldo activo';
  }

  applyBrandingToStore();
  renderStoreCategories();
  renderStoreMenu();
  renderAdminCanvas();
}

function applyBrandingToStore() {
  const b = state.settings?.branding || FALLBACK_SETTINGS.branding;
  const logoSrc = b.logoUrl || '/antana-logo-oficial.png';
  document.getElementById('navLogoImg').src = logoSrc;
  document.getElementById('footerLogoImg').src = logoSrc;
  document.getElementById('heroTitle').innerHTML = formatHighlightedTitle(b.title || 'Sabor *Angus* Inigualable');
  const cleanDesc = String(b.description || '').replace(/<\/?span[^>]*>/gi, '');
  document.getElementById('heroDescription').textContent = cleanDesc;
  document.getElementById('footerDescription').textContent = cleanDesc;
}

// ============================================================================
// RENDERIZADO TIENDA CLIENTE 1:1 (Menu.jsx)
// ============================================================================
function getMainCategories() {
  const all = state.settings?.customCategories || FALLBACK_SETTINGS.customCategories;
  return all.filter((c) => !c.startsWith('Extras - '));
}

function renderStoreCategories() {
  const cats = ['Todos', ...getMainCategories()];
  const container = document.getElementById('storeCategoryButtons');
  container.innerHTML = cats.map((cat) => `
    <button type="button" class="sidebar-category-btn ${state.storeCategory === cat ? 'active' : ''}" data-store-cat="${escapeHtml(cat)}">
      ${escapeHtml(cat)}
    </button>
  `).join('');
}

function renderStoreMenu() {
  const wrap = document.getElementById('storeMenuSections');
  const mainCats = getMainCategories();
  const visibleCats = state.storeCategory === 'Todos' ? mainCats : [state.storeCategory];
  const q = normalizeText(state.storeSearch);

  let html = '';
  for (const cat of visibleCats) {
    const prods = state.items.filter(
      (i) => i.category === cat && (!q || normalizeText(i.name).includes(q) || normalizeText(i.description).includes(q))
    );
    if (prods.length === 0) continue;

    html += `
      <div class="menu-cat-block">
        <h3 class="menu-cat-heading">${escapeHtml(cat)}</h3>
        <div class="burger-grid">
          ${prods.map((item) => `
            <article class="burger-card ${item.isOutofStock ? 'is-out' : ''}" data-card-id="${escapeHtml(item.id)}">
              ${item.isOutofStock ? `<div class="badge-agotado">AGOTADO</div>` : ''}
              <img
                src="${escapeHtml(item.imageUrl || '/hero-burger.webp')}"
                alt="${escapeHtml(item.name)}"
                loading="lazy"
                decoding="async"
                class="burger-img"
                data-open-info="${escapeHtml(item.id)}"
              />
              <div class="burger-card-body">
                <div class="burger-price-top">${formatCOP(item.price)}</div>
                <h4 class="burger-name">${escapeHtml(item.name)}</h4>
                <p class="burger-description-truncated">${escapeHtml(item.description || '')}</p>
                <span class="burger-ver-mas" data-open-info="${escapeHtml(item.id)}">Ver más</span>
              </div>
              <div class="burger-card-footer">
                <span class="burger-price-bottom">${formatCOP(item.price)}</span>
                <button type="button" class="burger-add-btn-full" data-open-customize="${escapeHtml(item.id)}">
                  🛒 Agregar
                </button>
              </div>
            </article>
          `).join('')}
        </div>
      </div>
    `;
  }

  if (!html) {
    html = `
      <div class="admin-surface" style="text-align:center;padding:3rem 1rem;">
        <p style="color:var(--text-secondary);margin-bottom:1.2rem;">No encontramos productos que coincidan con "${escapeHtml(state.storeSearch)}"</p>
        <button type="button" class="cta-button" id="resetStoreSearchBtn">Ver todo el menú</button>
      </div>
    `;
  }

  wrap.innerHTML = html;
  document.getElementById('resetStoreSearchBtn')?.addEventListener('click', () => {
    state.storeSearch = '';
    document.getElementById('storeSearchInput').value = '';
    document.getElementById('storeSearchClearBtn').hidden = true;
    renderStoreMenu();
  });
}

// ============================================================================
// MODAL DE PRODUCTO EN 2 PASOS (ProductCustomizerModal.jsx)
// ============================================================================
function openProductDialog(product, initialStep = 'info', existingCartItem = null) {
  if (!product) return;
  if (product.isOutofStock) {
    openAlert({
      title: '¡Producto Agotado!',
      message: `Lo sentimos, en este momento "${product.name}" se encuentra agotado.`,
      cancelText: 'Seguir con tu pedido'
    });
    return;
  }

  const cfg = getCustomizerConfig(product.category);
  state.modalProduct = product;
  state.modalStep = initialStep;
  state.modalActiveTab = cfg.tabs[0].id;
  state.confirmedLargeQty = false;

  if (existingCartItem) {
    state.editingCartId = existingCartItem.cartId;
    state.modalQty = existingCartItem.quantity;
    state.modalExtras = structuredClone(existingCartItem.extras || []);
    state.modalRecs = [...(existingCartItem.recs || [])];
    state.modalComment = existingCartItem.rawComment || '';
  } else {
    state.editingCartId = null;
    state.modalQty = 1;
    state.modalExtras = [];
    state.modalRecs = [];
    state.modalComment = '';
  }

  renderProductDialogBody();
  const dlg = document.getElementById('productModal');
  if (!dlg.open) dlg.showModal();
}

function renderProductDialogBody() {
  const p = state.modalProduct;
  if (!p) return;
  const host = document.getElementById('productModalContent');

  if (state.modalStep === 'info') {
    host.innerHTML = `
      <div class="pmodal-info-wrap">
        <button type="button" class="plain-icon-btn pmodal-close-corner" data-pmodal-close="true" aria-label="Cerrar">✕</button>
        <img src="${escapeHtml(p.imageUrl || '/hero-burger.webp')}" alt="${escapeHtml(p.name)}" class="pmodal-hero-img" />
        <h2 class="pmodal-info-title">${escapeHtml(p.name)}</h2>
        <p class="pmodal-info-desc">${escapeHtml(p.description || '')}</p>
        <div class="pmodal-info-foot">
          <span class="pmodal-price-big">${formatCOP(p.price)}</span>
          <button type="button" class="cta-button" style="border-radius:30px;padding:0.68rem 1.3rem;" data-pmodal-to-customize="true">
            🛒 Personalizar y Agregar
          </button>
        </div>
      </div>
    `;
    return;
  }

  // PASO 2: PERSONALIZADOR COMPLETO
  const cfg = getCustomizerConfig(p.category);
  const currentExtraCat = cfg.map[state.modalActiveTab];
  let availableExtras = state.items.filter((i) => i.category === currentExtraCat && !i.isOutofStock);

  if (state.modalActiveTab === 'opciones_bebidas' && !availableExtras.some((e) => e.name.toLowerCase() === 'sin hielo')) {
    availableExtras = [{ id: 'default_sin_hielo', name: 'Sin hielo', price: 0, category: 'Extras - Opciones Bebidas' }, ...availableExtras];
  }

  const recsMap = state.settings?.productRecommendations || FALLBACK_SETTINGS.productRecommendations;
  const availableRecs = recsMap[p.category] ?? (p.category !== 'Bebidas' ? ['Salsas aparte', 'Sin salsas'] : []);
  const unitPrice = p.price + calculateExtrasTotal(state.modalExtras);
  const lineTotal = unitPrice * state.modalQty;

  host.innerHTML = `
    <div class="customizer-step-container">
      <div class="customizer-header">
        <button type="button" class="plain-icon-btn" data-pmodal-back="true" aria-label="Volver">←</button>
        <h3 style="font-size:1.15rem;margin:0;">Personaliza tu pedido</h3>
        <button type="button" class="plain-icon-btn" data-pmodal-close="true" aria-label="Cerrar">✕</button>
      </div>

      <div class="customizer-product-summary-slot">
        <div class="customizer-product-summary">
          <img src="${escapeHtml(p.imageUrl || '/hero-burger.webp')}" alt="${escapeHtml(p.name)}" class="customizer-small-img" />
          <div style="flex:1;">
            <h2 class="customizer-small-title">${escapeHtml(p.name)}</h2>
            <p class="customizer-small-desc">${escapeHtml(p.description || '')}</p>
          </div>
        </div>
      </div>

      <div class="customizer-tabs">
        ${cfg.tabs.map((t) => `
          <button type="button" class="customizer-tab-btn ${state.modalActiveTab === t.id ? 'active' : ''}" data-pmodal-tab="${t.id}">
            ${escapeHtml(t.label)}
          </button>
        `).join('')}
      </div>

      <div class="customizer-extras-list">
        ${
          availableExtras.length === 0
            ? `<p style="text-align:center;color:var(--text-secondary);padding:1rem;">No hay opciones disponibles en esta categoría.</p>`
            : availableExtras.map((ext) => {
                const sel = state.modalExtras.find((e) => e.id === ext.id);
                const dispPrice = sel ? calculateExtrasTotal([sel]) : ext.price;
                return `
                  <div class="extra-row-wrap">
                    <label class="customizer-extra-item ${sel ? 'selected' : ''}" data-toggle-extra="${escapeHtml(ext.id)}">
                      <span class="extra-left">
                        <input type="checkbox" ${sel ? 'checked' : ''} tabindex="-1" style="pointer-events:none;" />
                        <span>${escapeHtml(ext.name)}</span>
                      </span>
                      <span class="extra-price-lbl">+${formatCOP(dispPrice)}</span>
                    </label>
                    ${
                      sel
                        ? `
                          <div class="extra-qty-box">
                            <button type="button" data-ext-delta="-1" data-ext-id="${escapeHtml(ext.id)}">−</button>
                            <strong style="min-width:18px;text-align:center;font-size:0.9rem;">${sel.quantity}</strong>
                            <button type="button" class="plus" data-ext-delta="1" data-ext-id="${escapeHtml(ext.id)}">+</button>
                          </div>
                        `
                        : ''
                    }
                  </div>
                `;
              }).join('')
        }
      </div>

      ${
        availableRecs.length > 0
          ? `
            <div class="recs-block">
              <p class="recs-title">${escapeHtml(getRecTitle(p.category))}</p>
              <div class="recs-grid">
                ${availableRecs.map((opt) => {
                  const active = state.modalRecs.includes(opt);
                  return `
                    <button type="button" class="rec-chip-btn ${active ? 'active' : ''}" data-rec-opt="${escapeHtml(opt)}">
                      <span>${active ? '✓' : '☐'}</span>
                      <span>${escapeHtml(opt)}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
          `
          : ''
      }

      <textarea
        id="pmodalCommentInput"
        class="customizer-textarea"
        rows="1"
        maxlength="160"
        placeholder="Instrucciones especiales (Ej. Sin cebolla)..."
      >${escapeHtml(state.modalComment)}</textarea>

      <div class="customizer-footer">
        <div class="customizer-quantity">
          <button type="button" data-pmodal-qty="-1">−</button>
          <strong>${state.modalQty}</strong>
          <button type="button" data-pmodal-qty="1">+</button>
        </div>

        <button type="button" class="customizer-add-btn" data-pmodal-confirm="true">
          <span>${state.editingCartId ? 'Guardar cambios' : 'Agregar al pedido'}</span>
          <span class="customizer-total-pill">${formatCOP(lineTotal)}</span>
        </button>
      </div>
    </div>
  `;

  document.getElementById('pmodalCommentInput')?.addEventListener('input', (e) => {
    state.modalComment = e.target.value.replace(/[<>]/g, '').slice(0, 160);
  });
}

// ============================================================================
// CARRITO Y CHECKOUT 1:1
// ============================================================================
function getCartTotals() {
  let count = 0;
  let subTotal = 0;
  for (const item of state.cart) {
    count += item.quantity;
    const unit = item.price + calculateExtrasTotal(item.extras);
    subTotal += unit * item.quantity;
  }
  return { count, subTotal };
}

function triggerFlyingPlanet() {
  const planet = document.getElementById('flyingPlanet');
  const pill = document.getElementById('floatingCartPill');
  planet.hidden = false;
  planet.style.animation = 'none';
  planet.offsetHeight;
  planet.style.animation = '';
  setTimeout(() => {
    planet.hidden = true;
    pill.classList.add('bump');
    setTimeout(() => pill.classList.remove('bump'), 320);
  }, 1150);
}

function renderCartUI() {
  const { count, subTotal } = getCartTotals();
  const navBadge = document.getElementById('navCartBadge');
  const floatingPill = document.getElementById('floatingCartPill');

  navBadge.hidden = count === 0;
  navBadge.textContent = String(count);

  floatingPill.hidden = count === 0 || state.view !== 'store';
  document.getElementById('floatingCartText').textContent = `Mi pedido (${count})`;

  const listEl = document.getElementById('cartItemsContainer');
  const footerBox = document.getElementById('cartFooterBox');

  if (state.cart.length === 0) {
    listEl.innerHTML = `<p style="text-align:center;color:var(--text-secondary);margin-top:2.5rem;">Tu carrito está vacío 🍔</p>`;
    footerBox.hidden = true;
  } else {
    footerBox.hidden = false;
    listEl.innerHTML = state.cart.map((item) => {
      const unit = item.price + calculateExtrasTotal(item.extras);
      return `
        <div class="cart-line-card">
          <div class="cart-line-top">
            <img src="${escapeHtml(item.imageUrl || '/hero-burger.webp')}" alt="${escapeHtml(item.name)}" />
            <div style="flex:1;">
              <strong style="font-size:0.94rem;text-transform:uppercase;">${escapeHtml(item.name)}</strong>
              ${
                item.extras?.length
                  ? `<div style="margin:3px 0;">${item.extras.map((e) => `<div style="font-size:0.75rem;color:var(--text-secondary);">+ ${e.quantity > 1 ? e.quantity + 'x ' : ''}${escapeHtml(e.name)} (${formatCOP(calculateExtrasTotal([e]))})</div>`).join('')}</div>`
                  : ''
              }
              ${item.finalComment ? `<div style="font-size:0.75rem;color:var(--text-muted);font-style:italic;">"${escapeHtml(item.finalComment)}"</div>` : ''}
              <strong style="display:block;margin-top:4px;">${formatCOP(unit * item.quantity)}</strong>
            </div>
          </div>

          <div class="cart-line-actions">
            <div class="extra-qty-box">
              <button type="button" data-cart-delta="-1" data-cart-id="${item.cartId}">−</button>
              <strong style="min-width:20px;text-align:center;">${item.quantity}</strong>
              <button type="button" class="plus" data-cart-delta="1" data-cart-id="${item.cartId}">+</button>
            </div>
            <div style="display:flex;gap:0.45rem;">
              <button type="button" class="plain-icon-btn" title="Editar adicionales" data-cart-edit="${item.cartId}">✏️</button>
              <button type="button" class="plain-icon-btn" title="Eliminar producto" data-cart-del="${item.cartId}">🗑️</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  document.getElementById('cartSubtotalValue').textContent = formatCOP(subTotal);
  document.getElementById('chkSubtotal').textContent = formatCOP(subTotal);
  document.getElementById('chkTotalVal').textContent = formatCOP(subTotal);
}

// ============================================================================
// RENDERIZADO PANEL DE ADMIN 1:1 (LAS 7 SECCIONES REALES)
// ============================================================================
function renderAdminCanvas() {
  const host = document.getElementById('adminCanvasContent');
  const tab = state.adminTab;

  // 1. PERFIL Y MARCA
  if (tab === 'profile') {
    const b = state.settings?.branding || FALLBACK_SETTINGS.branding;
    host.innerHTML = `
      <div class="admin-tab-header-card">
        <div class="admin-header-left">
          <div class="admin-header-icon">👤</div>
          <div>
            <h2>Perfil y Marca</h2>
            <p style="color:var(--text-secondary);font-size:0.92rem;">Personaliza el logo y los textos principales que ven tus clientes (edítalos aquí para probar en vivo).</p>
          </div>
        </div>
        <button type="button" class="cta-button" id="saveBrandingDemoBtn">💾 Aplicar en Vista Tienda</button>
      </div>

      <div class="admin-surface" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:1.5rem;align-items:start;">
        <div style="text-align:center;padding:1.25rem;background:var(--bg-primary);border-radius:14px;border:var(--card-border);">
          <img src="${escapeHtml(b.logoUrl || '/antana-logo-oficial.png')}" alt="Logo actual" style="width:110px;height:110px;border-radius:50%;object-fit:cover;margin:0 auto 1rem;background:var(--logo-ring-bg);border:3px solid var(--logo-ring-border);padding:4px;" />
          <strong>Logo Oficial Activo</strong>
          <p style="font-size:0.8rem;color:var(--text-secondary);margin-top:0.3rem;">Sobre fondo blanco se enmarca en medallón de contraste limpio.</p>
        </div>

        <div style="display:flex;flex-direction:column;gap:1rem;">
          <div>
            <label class="field-lbl">Título Principal del Hero (usa *palabra* para resaltar)</label>
            <input type="text" id="admBrandTitle" class="search-input compact" value="${escapeHtml(b.title || '')}" />
          </div>
          <div>
            <label class="field-lbl">Descripción de Bienvenida y Footer</label>
            <textarea id="admBrandDesc" class="customizer-textarea" rows="3">${escapeHtml(b.description || '')}</textarea>
          </div>
        </div>
      </div>
    `;
    document.getElementById('saveBrandingDemoBtn')?.addEventListener('click', () => {
      state.settings.branding.title = document.getElementById('admBrandTitle').value;
      state.settings.branding.description = document.getElementById('admBrandDesc').value;
      applyBrandingToStore();
      showToast('Texto actualizado en vivo en la Tienda del prototipo.');
    });
    return;
  }

  // 2 y 3. MENÚ DIGITAL: PRODUCTOS PRINCIPALES O ADICIONALES
  if (tab === 'menu_main' || tab === 'menu_extras') {
    const isExtras = tab === 'menu_extras';
    const cats = (state.settings?.customCategories || FALLBACK_SETTINGS.customCategories).filter((c) =>
      isExtras ? c.startsWith('Extras - ') : !c.startsWith('Extras - ')
    );
    if (state.adminCategoryFilter !== 'Todos' && !cats.includes(state.adminCategoryFilter)) {
      state.adminCategoryFilter = 'Todos';
    }
    const q = normalizeText(state.adminSearch);
    const filtered = state.items.filter((item) => {
      const catOk = state.adminCategoryFilter === 'Todos' ? cats.includes(item.category) : item.category === state.adminCategoryFilter;
      const searchOk = !q || normalizeText(item.name).includes(q);
      return catOk && searchOk;
    });

    host.innerHTML = `
      <div class="admin-tab-header-card">
        <div class="admin-header-left">
          <div class="admin-header-icon">🍴</div>
          <div>
            <h2>${isExtras ? 'Gestión de Adicionales' : 'Gestión de Menú'}</h2>
            <p style="color:var(--text-secondary);font-size:0.92rem;">${filtered.length} ${isExtras ? 'adicionales' : 'productos'} en vista</p>
          </div>
        </div>
        <div style="display:flex;gap:0.65rem;flex-wrap:wrap;">
          <button type="button" class="cta-button secondary-btn" id="admGoRecsBtn">✨ Recomendaciones</button>
          <button type="button" class="cta-button" id="admNewDishDemoBtn">+ ${isExtras ? 'Añadir Nuevo Adicional' : 'Añadir Nuevo Plato'}</button>
        </div>
      </div>

      <div class="admin-surface">
        <div class="search-input-wrapper" style="margin-bottom:0;">
          <span class="search-icon">🔍</span>
          <input type="text" id="admSearchBox" class="search-input" placeholder="Buscar producto por nombre..." value="${escapeHtml(state.adminSearch)}" />
        </div>
        <div class="admin-filter-pills">
          ${['Todos', ...cats].map((c) => `
            <button type="button" class="admin-pill ${state.adminCategoryFilter === c ? 'active' : ''}" data-adm-cat="${escapeHtml(c)}">
              ${escapeHtml(c.replace('Extras - ', ''))}
            </button>
          `).join('')}
        </div>
      </div>

      ${
        isExtras
          ? `
            <div class="admin-extras-grid">
              ${filtered.map((item) => `
                <div class="admin-surface" style="margin-bottom:0;padding:1rem 1.15rem;display:flex;flex-direction:column;gap:0.75rem;opacity:${item.isOutofStock ? '0.68' : '1'};">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.6rem;">
                    <div>
                      <span style="font-size:0.7rem;text-transform:uppercase;color:var(--text-muted);font-weight:700;">${escapeHtml(item.category.replace('Extras - ', ''))}</span>
                      <h4 style="font-size:1rem;">${escapeHtml(item.name)}</h4>
                    </div>
                    <span class="admin-pill active" style="cursor:default;">${item.price === 0 ? 'Gratis ($0)' : '+' + formatCOP(item.price)}</span>
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:center;padding-top:0.6rem;border-top:var(--card-border);">
                    <div class="stock-switch-wrap">
                      <button type="button" class="stock-switch ${item.isOutofStock ? 'out' : ''}" data-adm-stock="${escapeHtml(item.id)}" aria-label="Cambiar disponibilidad"></button>
                      <span>${item.isOutofStock ? 'Agotado' : 'Disponible'}</span>
                    </div>
                    <div class="admin-mini-actions">
                      <button type="button" class="plain-icon-btn" data-adm-edit="${escapeHtml(item.name)}">✏️</button>
                      <button type="button" class="plain-icon-btn" data-adm-del="${escapeHtml(item.name)}">🗑️</button>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          `
          : `
            <div class="admin-products-grid">
              ${filtered.map((item) => `
                <article class="admin-product-card" style="opacity:${item.isOutofStock ? '0.68' : '1'};">
                  <div class="admin-card-media">
                    <img src="${escapeHtml(item.imageUrl || '/hero-burger.webp')}" alt="${escapeHtml(item.name)}" loading="lazy" decoding="async" />
                    <span class="admin-badge-category">${escapeHtml(item.category)}</span>
                    ${item.isOutofStock ? `<span class="badge-agotado">AGOTADO</span>` : ''}
                  </div>
                  <div class="admin-card-content">
                    <div class="admin-card-title-row">
                      <h4 style="font-size:1rem;">${escapeHtml(item.name)}</h4>
                      <strong style="font-family:'Outfit',sans-serif;">${formatCOP(item.price)}</strong>
                    </div>
                    <p class="admin-card-desc">${escapeHtml(item.description || '')}</p>
                  </div>
                  <div class="admin-card-footer">
                    <div class="stock-switch-wrap">
                      <button type="button" class="stock-switch ${item.isOutofStock ? 'out' : ''}" data-adm-stock="${escapeHtml(item.id)}" aria-label="Cambiar disponibilidad"></button>
                      <span>${item.isOutofStock ? 'Agotado' : 'Disponible'}</span>
                    </div>
                    <div class="admin-mini-actions">
                      <button type="button" class="plain-icon-btn" data-adm-edit="${escapeHtml(item.name)}">✏️</button>
                      <button type="button" class="plain-icon-btn" data-adm-del="${escapeHtml(item.name)}">🗑️</button>
                    </div>
                  </div>
                </article>
              `).join('')}
            </div>
          `
      }
    `;

    document.getElementById('admGoRecsBtn')?.addEventListener('click', () => switchAdminTab('menu_recommendations'));
    document.getElementById('admNewDishDemoBtn')?.addEventListener('click', () => showToast('Simulación segura: formulario de creación de producto.'));
    document.getElementById('admSearchBox')?.addEventListener('input', (e) => {
      state.adminSearch = e.target.value;
      renderAdminCanvas();
      const input = document.getElementById('admSearchBox');
      input?.focus();
      input?.setSelectionRange(state.adminSearch.length, state.adminSearch.length);
    });
    return;
  }

  // 4. RECOMENDACIONES POR CATEGORÍA
  if (tab === 'menu_recommendations') {
    const mainCats = getMainCategories().filter((c) => c !== 'Bebidas');
    const currentCat = mainCats.includes(state.adminRecCategory) ? state.adminRecCategory : mainCats[0];
    const recs = state.settings.productRecommendations?.[currentCat] || [];

    host.innerHTML = `
      <div class="admin-tab-header-card">
        <div class="admin-header-left">
          <div class="admin-header-icon">✨</div>
          <div>
            <h2>Recomendaciones Rápidas</h2>
            <p style="color:var(--text-secondary);font-size:0.92rem;">Opciones de 1 toque que aparecen en el personalizador del cliente (ej. Salsas aparte).</p>
          </div>
        </div>
      </div>

      <div class="admin-surface">
        <div class="admin-filter-pills" style="padding-top:0;margin-bottom:1.2rem;">
          ${mainCats.map((c) => `
            <button type="button" class="admin-pill ${c === currentCat ? 'active' : ''}" data-rec-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>
          `).join('')}
        </div>

        <div style="display:flex;gap:0.65rem;margin-bottom:1.2rem;">
          <input type="text" id="newRecInput" class="search-input compact" placeholder="Ej: Papas bien crocantes, Carne 3/4..." />
          <button type="button" class="cta-button" id="addRecDemoBtn">+ Agregar</button>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:0.6rem;">
          ${recs.map((r) => `
            <span class="admin-pill active" style="display:inline-flex;align-items:center;gap:0.5rem;">
              ${escapeHtml(r)}
              <button type="button" data-del-rec="${escapeHtml(r)}" style="border:none;background:transparent;color:inherit;cursor:pointer;font-weight:900;">✕</button>
            </span>
          `).join('')}
        </div>
      </div>
    `;

    document.getElementById('addRecDemoBtn')?.addEventListener('click', () => {
      const val = document.getElementById('newRecInput').value.trim();
      if (!val) return;
      state.settings.productRecommendations[currentCat] = [...recs, val];
      renderAdminCanvas();
      showToast(`Recomendación agregada en prototipo para ${currentCat}`);
    });
    return;
  }

  // 5. ESTADÍSTICAS DE VENTAS
  if (tab === 'analytics') {
    const valid = state.orders.filter((o) => o.status !== 'cancelado');
    const revenue = valid.reduce((acc, o) => acc + o.total, 0);

    host.innerHTML = `
      <div class="admin-tab-header-card">
        <div class="admin-header-left">
          <div class="admin-header-icon">📈</div>
          <div>
            <h2>Estadísticas de Ventas</h2>
            <p style="color:var(--text-secondary);font-size:0.92rem;">Control de ingresos, platos más vendidos y estado de pedidos en tiempo real.</p>
          </div>
        </div>
        <div class="admin-filter-pills" style="padding-top:0;">
          ${[
            ['today', 'Hoy'],
            ['week', '7 Días'],
            ['month', 'Este Mes'],
            ['all', 'Todo']
          ].map(([k, lbl]) => `<button type="button" class="admin-pill ${state.analyticsPeriod === k ? 'active' : ''}" data-period="${k}">${lbl}</button>`).join('')}
        </div>
      </div>

      <div class="admin-kpi-grid">
        <div class="admin-kpi-box">
          <span style="font-size:0.78rem;color:var(--text-muted);font-weight:700;text-transform:uppercase;">Ingresos Confirmados</span>
          <strong style="display:block;font-size:1.9rem;font-family:'Outfit',sans-serif;margin-top:0.2rem;">${formatCOP(revenue)}</strong>
          <span style="font-size:0.82rem;color:var(--accent-green);font-weight:700;">▲ Excluye pedidos cancelados</span>
        </div>
        <div class="admin-kpi-box">
          <span style="font-size:0.78rem;color:var(--text-muted);font-weight:700;text-transform:uppercase;">Pedidos Válidos</span>
          <strong style="display:block;font-size:1.9rem;font-family:'Outfit',sans-serif;margin-top:0.2rem;">${valid.length} pedidos</strong>
          <span style="font-size:0.82rem;color:var(--text-secondary);">Domicilios y punto físico</span>
        </div>
        <div class="admin-kpi-box">
          <span style="font-size:0.78rem;color:var(--text-muted);font-weight:700;text-transform:uppercase;">Producto Estrella</span>
          <strong style="display:block;font-size:1.35rem;font-family:'Outfit',sans-serif;margin-top:0.35rem;">Antana Angus Especial</strong>
          <span style="font-size:0.82rem;color:var(--text-secondary);">Líder en categoría Hamburguesas</span>
        </div>
      </div>

      <div class="admin-surface" style="overflow-x:auto;">
        <h3 style="margin-bottom:1rem;">Gestión de Estados de Pedido</h3>
        <table class="admin-table">
          <thead>
            <tr>
              <th>Hora</th>
              <th>Cliente</th>
              <th>Detalle</th>
              <th>Total</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            ${state.orders.map((o) => `
              <tr>
                <td>${escapeHtml(o.created)}</td>
                <td><strong>${escapeHtml(o.customer)}</strong><br/><small style="color:var(--text-muted);">${escapeHtml(o.type)}</small></td>
                <td>${escapeHtml(o.itemsSummary)}</td>
                <td><strong>${formatCOP(o.total)}</strong></td>
                <td>
                  <select class="search-input compact" style="width:auto;padding:0.4rem 0.7rem;font-weight:700;" data-order-status="${o.id}">
                    ${['pendiente', 'confirmado', 'entregado', 'cancelado'].map((st) => `
                      <option value="${st}" ${o.status === st ? 'selected' : ''}>${st.toUpperCase()}</option>
                    `).join('')}
                  </select>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    return;
  }

  // 6. ALERTAS Y MENSAJES WHATSAPP
  if (tab === 'settings_alerts') {
    host.innerHTML = `
      <div class="admin-tab-header-card">
        <div class="admin-header-left">
          <div class="admin-header-icon">💬</div>
          <div>
            <h2>Alertas &amp; Plantilla de WhatsApp</h2>
            <p style="color:var(--text-secondary);font-size:0.92rem;">Configura avisos previos al pedido y el formato del mensaje enviado al 320 444 9987.</p>
          </div>
        </div>
      </div>

      <div class="admin-kpi-grid">
        ${[
          ['normal', '🟢 Operación Normal', 'Los clientes ordenan directamente sin avisos de demora.'],
          ['delay', '🟡 Alta Demanda / Demora', 'Muestra aviso informativo pero permite continuar con el pedido.'],
          ['closed', '🔴 Restaurante Cerrado', 'Muestra aviso de cierre y pausa temporalmente el envío de pedidos.']
        ].map(([id, title, desc]) => `
          <div class="admin-kpi-box" data-alert-mode="${id}" style="cursor:pointer;border:${state.adminAlertMode === id ? 'var(--card-border-strong)' : 'var(--card-border)'};background:${state.adminAlertMode === id ? 'var(--selected-fill)' : 'var(--bg-secondary)'};">
            <strong>${title}</strong>
            <p style="font-size:0.83rem;color:var(--text-secondary);margin-top:0.35rem;">${desc}</p>
          </div>
        `).join('')}
      </div>

      <div class="admin-surface">
        <h3 style="margin-bottom:0.5rem;">Plantilla de Mensaje WhatsApp</h3>
        <div style="display:flex;flex-wrap:wrap;gap:0.45rem;margin-bottom:0.85rem;">
          ${['{pedido}', '{nombre}', '{celular}', '{barrio}', '{direccion}', '{metodo_pago}', '{total}'].map((v) => `
            <button type="button" class="admin-pill" data-insert-var="${v}">${v}</button>
          `).join('')}
        </div>
        <textarea id="admWaTemplate" class="customizer-textarea" rows="5">${escapeHtml(state.settings.whatsappTemplate || FALLBACK_SETTINGS.whatsappTemplate)}</textarea>
      </div>
    `;
    return;
  }

  // 7. LÍMITES DE PEDIDO
  if (tab === 'settings_limits') {
    const limits = state.settings?.categoryLimits || FALLBACK_SETTINGS.categoryLimits;
    host.innerHTML = `
      <div class="admin-tab-header-card">
        <div class="admin-header-left">
          <div class="admin-header-icon">🛡️</div>
          <div>
            <h2>Límites de Cantidad por Categoría</h2>
            <p style="color:var(--text-secondary);font-size:0.92rem;">Solicita confirmación cuando un cliente supera el número habitual de unidades.</p>
          </div>
        </div>
      </div>

      <div class="admin-extras-grid">
        ${Object.entries(limits).slice(0, 6).map(([cat, cfg]) => `
          <div class="admin-surface" style="margin-bottom:0;display:flex;justify-content:space-between;align-items:center;gap:1rem;">
            <div>
              <strong>${escapeHtml(cat)}</strong>
              <p style="font-size:0.8rem;color:var(--text-secondary);">Alerta a partir de ${cfg.limit} uds.</p>
            </div>
            <input type="number" class="search-input compact" value="${cfg.limit}" min="1" max="99" style="width:78px;text-align:center;font-weight:800;" />
          </div>
        `).join('')}
      </div>
    `;
    return;
  }

  // 8. SEGURIDAD Y ACCESOS VIP (+ TIEMPO DE SESIÓN)
  const activeMin = state.settings.sessionTimeoutMinutes || 300;
  const opts = [
    [30, '30 min'],
    [60, '1 hora'],
    [120, '2 horas'],
    [240, '4 horas'],
    [300, '5 horas'],
    [360, '6 horas']
  ];

  host.innerHTML = `
    <div class="admin-tab-header-card">
      <div class="admin-header-left">
        <div class="admin-header-icon">🔒</div>
        <div>
          <h2>Seguridad y Accesos VIP</h2>
          <p style="color:var(--text-secondary);font-size:0.92rem;">Control de cierre automático por inactividad y lista de correos autorizados.</p>
        </div>
      </div>
    </div>

    <div class="admin-surface">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;">
        <div>
          <h3>Tiempo de Cierre Automático de Sesión</h3>
          <p style="font-size:0.86rem;color:var(--text-secondary);">Cualquier cambio de pantalla, toque o desplazamiento antes del límite reinicia el contador.</p>
        </div>
        <span class="admin-pill active" style="cursor:default;">✓ Activo: ${opts.find((o) => o[0] === activeMin)?.[1] || '5 horas'}</span>
      </div>

      <div class="timeout-grid-6">
        ${opts.map(([min, lbl]) => `
          <button type="button" class="timeout-opt-btn ${activeMin === min ? 'active' : ''}" data-adm-timeout="${min}">
            <span>${lbl}</span>
            ${min === 300 ? '<small style="font-size:0.7rem;opacity:0.78;">Predeterminado</small>' : ''}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="admin-surface" style="overflow-x:auto;">
      <h3 style="margin-bottom:0.85rem;">Lista de Correos Autorizados (VIP)</h3>
      <table class="admin-table">
        <thead>
          <tr>
            <th>Correo Electrónico</th>
            <th>Fecha de Autorización</th>
            <th style="text-align:right;">Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${state.admins.map((a) => `
            <tr>
              <td><strong>${escapeHtml(a.email)}</strong></td>
              <td>${escapeHtml(a.date)}</td>
              <td style="text-align:right;">
                <button type="button" class="admin-pill" onclick="window.__protoToast('Simulación: enlace de recuperación enviado')">🔑 Recuperar</button>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function switchAdminTab(nextTab) {
  withTransition(() => {
    state.adminTab = nextTab;
    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-admin-tab') === nextTab);
    });
    document.getElementById('adminSidebar').classList.remove('mobile-open');
    document.getElementById('adminMobileOverlay').hidden = true;
    renderAdminCanvas();
  });
}

// ============================================================================
// REGISTRO DE EVENTOS GLOBALES
// ============================================================================
window.__protoToast = showToast;

document.addEventListener('DOMContentLoaded', () => {
  const productModal = document.getElementById('productModal');
  const cartModal = document.getElementById('cartSidebarModal');
  const checkoutModal = document.getElementById('checkoutModal');
  const alertModal = document.getElementById('alertModal');
  [productModal, cartModal, checkoutModal, alertModal].forEach(wireDialog);

  loadRealAntanaData();
  renderCartUI();

  // Controles del widget flotante Laboratorio Blanco & Negro
  const switcher = document.getElementById('protoSwitcher');
  document.getElementById('protoMinimizeBtn').addEventListener('click', () => switcher.classList.add('minimized'));
  document.getElementById('protoToggleFab').addEventListener('click', () => switcher.classList.remove('minimized'));

  function setMainView(target) {
    if (target === state.view) return;
    const storeRoot = document.getElementById('view-store');
    const adminRoot = document.getElementById('view-admin');
    withTransition(() => {
      state.view = target;
      storeRoot.hidden = target !== 'store';
      adminRoot.hidden = target !== 'admin';
      document.querySelectorAll('[data-switch-view]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-switch-view') === target);
      });
      renderCartUI();
      window.scrollTo({ top: 0 });
    }, target === 'admin' ? adminRoot : storeRoot);
  }

  document.querySelectorAll('[data-switch-view]').forEach((btn) => {
    btn.addEventListener('click', () => setMainView(btn.getAttribute('data-switch-view')));
  });
  document.querySelector('[data-open-admin]')?.addEventListener('click', (e) => {
    e.preventDefault();
    setMainView('admin');
  });
  document.querySelector('[data-back-to-store]')?.addEventListener('click', () => setMainView('store'));

  document.querySelectorAll('[data-switch-theme]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const next = chip.getAttribute('data-switch-theme');
      if (next === state.theme) return;
      withTransition(() => {
        state.theme = next;
        document.documentElement.setAttribute('data-theme', next);
        document.querySelectorAll('[data-switch-theme]').forEach((c) => c.classList.toggle('active', c === chip));
      });
      showToast(`Acabado activo: ${chip.textContent.trim()}`);
    });
  });

  document.querySelectorAll('[data-switch-surface]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const mode = chip.getAttribute('data-switch-surface');
      withTransition(() => {
        document.body.setAttribute('data-surface-mode', mode);
        document.querySelectorAll('[data-switch-surface]').forEach((c) => c.classList.toggle('active', c === chip));
      });
      showToast(`Textura aplicada: ${chip.textContent.trim()}`);
    });
  });

  document.querySelectorAll('[data-switch-grain]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const level = chip.getAttribute('data-switch-grain');
      withTransition(() => {
        document.body.setAttribute('data-grain-level', level);
        document.querySelectorAll('[data-switch-grain]').forEach((c) => c.classList.toggle('active', c === chip));
      });
      showToast(`Intensidad de fibra: ${chip.textContent.trim()}`);
    });
  });

  // Navbar scroll
  window.addEventListener('scroll', () => {
    document.getElementById('navbar')?.classList.toggle('scrolled', window.scrollY > 50);
  }, { passive: true });

  // Buscador Tienda
  const sInput = document.getElementById('storeSearchInput');
  const sClear = document.getElementById('storeSearchClearBtn');
  sInput.addEventListener('input', () => {
    state.storeSearch = sInput.value;
    sClear.hidden = !state.storeSearch;
    renderStoreMenu();
  });
  sClear.addEventListener('click', () => {
    state.storeSearch = '';
    sInput.value = '';
    sClear.hidden = true;
    renderStoreMenu();
  });

  // Categorías Tienda + Drawer móvil
  const catSidebar = document.getElementById('storeCategorySidebar');
  const catOverlay = document.getElementById('mobileCatsOverlay');
  const closeMobileCats = () => {
    catSidebar.classList.remove('open');
    catOverlay.classList.remove('open');
  };
  document.getElementById('mobileCatsOpenBtn').addEventListener('click', () => {
    catSidebar.classList.add('open');
    catOverlay.classList.add('open');
  });
  document.getElementById('mobileCatsCloseBtn').addEventListener('click', closeMobileCats);
  catOverlay.addEventListener('click', closeMobileCats);

  document.getElementById('storeCategoryButtons').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-store-cat]');
    if (!btn) return;
    state.storeCategory = btn.getAttribute('data-store-cat');
    closeMobileCats();
    renderStoreCategories();
    renderStoreMenu();
    document.getElementById('menu-title-header')?.scrollIntoView({ behavior: 'smooth' });
  });

  // Clic en tarjetas de producto (Imagen / Ver más -> Paso 1 Info | Agregar -> Paso 2 Customize)
  document.getElementById('storeMenuSections').addEventListener('click', (e) => {
    const infoTrigger = e.target.closest('[data-open-info]');
    const custTrigger = e.target.closest('[data-open-customize]');
    if (infoTrigger) {
      const item = state.items.find((i) => String(i.id) === infoTrigger.getAttribute('data-open-info'));
      openProductDialog(item, 'info');
    } else if (custTrigger) {
      const item = state.items.find((i) => String(i.id) === custTrigger.getAttribute('data-open-customize'));
      openProductDialog(item, 'customize');
    }
  });

  // Delegación dentro de ProductCustomizerModal
  document.getElementById('productModalContent').addEventListener('click', (e) => {
    if (e.target.closest('[data-pmodal-close]')) {
      closeDialog(productModal);
      return;
    }
    if (e.target.closest('[data-pmodal-to-customize]')) {
      state.modalStep = 'customize';
      renderProductDialogBody();
      return;
    }
    if (e.target.closest('[data-pmodal-back]')) {
      state.modalStep = 'info';
      renderProductDialogBody();
      return;
    }
    const tabBtn = e.target.closest('[data-pmodal-tab]');
    if (tabBtn) {
      state.modalActiveTab = tabBtn.getAttribute('data-pmodal-tab');
      renderProductDialogBody();
      return;
    }
    const extraToggle = e.target.closest('[data-toggle-extra]');
    if (extraToggle) {
      const id = extraToggle.getAttribute('data-toggle-extra');
      const exists = state.modalExtras.find((x) => x.id === id);
      if (exists) {
        state.modalExtras = state.modalExtras.filter((x) => x.id !== id);
      } else {
        const found =
          state.items.find((i) => String(i.id) === id) ||
          (id === 'default_sin_hielo' ? { id: 'default_sin_hielo', name: 'Sin hielo', price: 0, category: 'Extras - Opciones Bebidas' } : null);
        if (found) {
          if (found.category === 'Extras - Salsas') {
            state.modalRecs = state.modalRecs.filter((r) => r !== 'Sin salsas');
          }
          state.modalExtras.push({ ...found, quantity: 1 });
        }
      }
      renderProductDialogBody();
      return;
    }
    const extDeltaBtn = e.target.closest('[data-ext-delta]');
    if (extDeltaBtn) {
      const id = extDeltaBtn.getAttribute('data-ext-id');
      const delta = Number(extDeltaBtn.getAttribute('data-ext-delta'));
      const target = state.modalExtras.find((x) => x.id === id);
      if (target) {
        const nextQ = target.quantity + delta;
        if (nextQ <= 0) {
          state.modalExtras = state.modalExtras.filter((x) => x.id !== id);
        } else {
          target.quantity = nextQ;
        }
        renderProductDialogBody();
      }
      return;
    }
    const recBtn = e.target.closest('[data-rec-opt]');
    if (recBtn) {
      const opt = recBtn.getAttribute('data-rec-opt');
      if (state.modalRecs.includes(opt)) {
        state.modalRecs = state.modalRecs.filter((r) => r !== opt);
      } else {
        if (opt === 'Sin salsas') {
          state.modalRecs = state.modalRecs.filter((r) => r !== 'Salsas aparte');
          state.modalExtras = state.modalExtras.filter((x) => x.category !== 'Extras - Salsas');
        } else if (opt === 'Salsas aparte') {
          state.modalRecs = state.modalRecs.filter((r) => r !== 'Sin salsas');
        }
        state.modalRecs.push(opt);
      }
      renderProductDialogBody();
      return;
    }
    const qtyBtn = e.target.closest('[data-pmodal-qty]');
    if (qtyBtn) {
      const delta = Number(qtyBtn.getAttribute('data-pmodal-qty'));
      if (delta < 0) {
        state.modalQty = Math.max(1, state.modalQty - 1);
      } else {
        const limCfg = state.settings?.categoryLimits?.[state.modalProduct.category];
        const maxLim = limCfg?.active ? limCfg.limit : 10;
        if (state.modalQty >= maxLim && !state.confirmedLargeQty) {
          openAlert({
            title: 'Aviso de Cantidad',
            message: `¿Estás seguro que deseas ordenar más de ${maxLim} unidades de ${state.modalProduct.name}?`,
            confirmText: 'Aceptar',
            cancelText: 'Cancelar',
            onConfirm: () => {
              state.confirmedLargeQty = true;
              state.modalQty += 1;
              renderProductDialogBody();
            }
          });
          return;
        }
        state.modalQty += 1;
      }
      renderProductDialogBody();
      return;
    }
    if (e.target.closest('[data-pmodal-confirm]')) {
      const parts = [];
      if (state.modalRecs.length) parts.push(state.modalRecs.join(', '));
      if (state.modalComment.trim()) parts.push(state.modalComment.trim());
      const finalComment = parts.join(' | ');

      if (state.editingCartId) {
        const idx = state.cart.findIndex((c) => c.cartId === state.editingCartId);
        if (idx >= 0) {
          state.cart[idx] = {
            ...state.cart[idx],
            quantity: state.modalQty,
            extras: structuredClone(state.modalExtras),
            recs: [...state.modalRecs],
            rawComment: state.modalComment,
            finalComment
          };
        }
        showToast('Producto actualizado en tu pedido');
      } else {
        state.cart.push({
          cartId: 'ci-' + Date.now(),
          productId: state.modalProduct.id,
          name: state.modalProduct.name,
          price: state.modalProduct.price,
          imageUrl: state.modalProduct.imageUrl,
          category: state.modalProduct.category,
          quantity: state.modalQty,
          extras: structuredClone(state.modalExtras),
          recs: [...state.modalRecs],
          rawComment: state.modalComment,
          finalComment
        });
        triggerFlyingPlanet();
      }
      renderCartUI();
      closeDialog(productModal);
    }
  });

  // Abrir y manejar Carrito
  const openCart = () => { if (!cartModal.open) cartModal.showModal(); };
  document.getElementById('navCartBtn').addEventListener('click', openCart);
  document.getElementById('floatingCartPill').addEventListener('click', openCart);
  document.getElementById('closeCartSidebarBtn').addEventListener('click', () => closeDialog(cartModal));

  document.getElementById('cartItemsContainer').addEventListener('click', (e) => {
    const deltaBtn = e.target.closest('[data-cart-delta]');
    const editBtn = e.target.closest('[data-cart-edit]');
    const delBtn = e.target.closest('[data-cart-del]');
    if (deltaBtn) {
      const id = deltaBtn.getAttribute('data-cart-id');
      const d = Number(deltaBtn.getAttribute('data-cart-delta'));
      const line = state.cart.find((c) => c.cartId === id);
      if (line) {
        line.quantity += d;
        if (line.quantity <= 0) state.cart = state.cart.filter((c) => c.cartId !== id);
        renderCartUI();
      }
    } else if (editBtn) {
      const id = editBtn.getAttribute('data-cart-edit');
      const line = state.cart.find((c) => c.cartId === id);
      const prod = state.items.find((i) => String(i.id) === String(line?.productId));
      if (line && prod) {
        closeDialog(cartModal);
        openProductDialog(prod, 'customize', line);
      }
    } else if (delBtn) {
      const id = delBtn.getAttribute('data-cart-del');
      state.cart = state.cart.filter((c) => c.cartId !== id);
      renderCartUI();
    }
  });

  document.getElementById('clearCartBtn').addEventListener('click', () => {
    openAlert({
      title: 'Vaciar Carrito',
      message: '¿Estás seguro de que quieres eliminar todos los productos de tu pedido?',
      confirmText: 'Sí, vaciar',
      cancelText: 'Cancelar',
      onConfirm: () => {
        state.cart = [];
        renderCartUI();
      }
    });
  });

  // Checkout Modal 1:1
  document.getElementById('openCheckoutModalBtn').addEventListener('click', () => {
    closeDialog(cartModal);
    if (!checkoutModal.open) checkoutModal.showModal();
  });
  document.getElementById('closeCheckoutBtn').addEventListener('click', () => closeDialog(checkoutModal));

  document.getElementById('chkPhone').addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 10);
  });

  document.querySelectorAll('[data-otype]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.orderType = btn.getAttribute('data-otype');
      document.querySelectorAll('[data-otype]').forEach((b) => b.classList.toggle('active', b === btn));
      const isDel = state.orderType === 'delivery';
      document.getElementById('chkDeliveryFields').hidden = !isDel;
      document.getElementById('chkPickupCard').hidden = isDel;
      document.getElementById('chkAdvisorNote').hidden = !isDel;
      document.getElementById('chkDeliveryLabel').textContent = isDel ? 'Domicilio:' : 'Modalidad de entrega:';
      document.getElementById('chkDeliveryVal').textContent = isDel ? 'Por confirmar en WhatsApp' : 'Gratis (Recoger en local)';
      document.getElementById('chkTotalLabel').textContent = isDel ? 'Total productos:' : 'Total:';
    });
  });

  document.querySelectorAll('[data-pay]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.paymentMethod = btn.getAttribute('data-pay');
      document.querySelectorAll('[data-pay]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  document.getElementById('sendWhatsAppDemoBtn').addEventListener('click', () => {
    const name = document.getElementById('chkName').value.trim();
    const phone = document.getElementById('chkPhone').value.trim();
    const nb = document.getElementById('chkNeighborhood').value.trim();
    const addr = document.getElementById('chkAddress').value.trim();

    if (!name) return openAlert({ title: 'Datos incompletos', message: 'Por favor, ingresa el nombre de quien recibe el pedido.' });
    if (!/^\d{10}$/.test(phone)) return openAlert({ title: 'Celular inválido', message: 'El número de celular debe tener exactamente 10 dígitos, solo números.' });
    if (state.orderType === 'delivery' && (!nb || !addr)) {
      return openAlert({ title: 'Dirección incompleta', message: 'Por favor, completa el Barrio/Conjunto y la Dirección exacta.' });
    }

    const { subTotal } = getCartTotals();
    openAlert({
      title: 'Confirmación Anti-Pedidos Fantasma',
      message: `¡Flujo validado! En la app real aquí se abre WhatsApp (320 444 9987) por ${formatCOP(subTotal)} y solo se guarda el pedido tras confirmar el envío.`,
      confirmText: 'Finalizar Prueba',
      cancelText: 'Volver',
      onConfirm: () => {
        state.cart = [];
        renderCartUI();
        closeDialog(checkoutModal);
        showToast('Simulación de pedido completada con éxito');
      }
    });
  });

  // AlertModal botones
  document.getElementById('alertCancelBtn').addEventListener('click', () => closeDialog(alertModal));
  document.getElementById('alertConfirmBtn').addEventListener('click', () => {
    const fn = alertConfirmHandler;
    closeDialog(alertModal);
    if (typeof fn === 'function') fn();
  });

  // Eventos Panel Admin
  document.getElementById('adminCollapseBtn').addEventListener('click', () => {
    if (window.innerWidth <= 900) {
      document.getElementById('adminSidebar').classList.remove('mobile-open');
      document.getElementById('adminMobileOverlay').hidden = true;
    } else {
      document.getElementById('adminAppLayout').classList.toggle('sidebar-collapsed');
    }
  });

  document.getElementById('adminMobileOpenBtn').addEventListener('click', () => {
    document.getElementById('adminSidebar').classList.add('mobile-open');
    document.getElementById('adminMobileOverlay').hidden = false;
  });
  document.getElementById('adminMobileOverlay').addEventListener('click', () => {
    document.getElementById('adminSidebar').classList.remove('mobile-open');
    document.getElementById('adminMobileOverlay').hidden = true;
  });

  document.getElementById('adminCatalogGroupBtn').addEventListener('click', () => {
    state.adminCatalogOpen = !state.adminCatalogOpen;
    document.getElementById('adminCatalogSubnav').hidden = !state.adminCatalogOpen;
    document.getElementById('adminCatalogChevron').textContent = state.adminCatalogOpen ? '▾' : '▸';
  });

  document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchAdminTab(btn.getAttribute('data-admin-tab')));
  });

  document.getElementById('adminCanvasContent').addEventListener('click', (e) => {
    const catPill = e.target.closest('[data-adm-cat]');
    if (catPill) {
      state.adminCategoryFilter = catPill.getAttribute('data-adm-cat');
      renderAdminCanvas();
      return;
    }
    const stockBtn = e.target.closest('[data-adm-stock]');
    if (stockBtn) {
      const id = stockBtn.getAttribute('data-adm-stock');
      const prod = state.items.find((i) => String(i.id) === id);
      if (prod) {
        prod.isOutofStock = !prod.isOutofStock;
        renderAdminCanvas();
        renderStoreMenu();
        showToast(`${prod.name}: ${prod.isOutofStock ? 'Marcado Agotado' : 'Disponible'} (solo en prototipo)`);
      }
      return;
    }
    const editBtn = e.target.closest('[data-adm-edit]');
    if (editBtn) {
      showToast(`Simulación: editar "${editBtn.getAttribute('data-adm-edit')}"`);
      return;
    }
    const delBtn = e.target.closest('[data-adm-del]');
    if (delBtn) {
      openAlert({
        title: 'Eliminar Producto (Simulación)',
        message: `Así luce el modal de confirmación en blanco al eliminar "${delBtn.getAttribute('data-adm-del')}".`,
        confirmText: 'Simular Eliminación',
        cancelText: 'Cancelar',
        onConfirm: () => showToast('Simulación: la base de datos real no se modifica.')
      });
      return;
    }
    const recCat = e.target.closest('[data-rec-cat]');
    if (recCat) {
      state.adminRecCategory = recCat.getAttribute('data-rec-cat');
      renderAdminCanvas();
      return;
    }
    const delRec = e.target.closest('[data-del-rec]');
    if (delRec) {
      const val = delRec.getAttribute('data-del-rec');
      const cur = state.settings.productRecommendations[state.adminRecCategory] || [];
      state.settings.productRecommendations[state.adminRecCategory] = cur.filter((x) => x !== val);
      renderAdminCanvas();
      return;
    }
    const periodBtn = e.target.closest('[data-period]');
    if (periodBtn) {
      state.analyticsPeriod = periodBtn.getAttribute('data-period');
      renderAdminCanvas();
      return;
    }
    const alertCard = e.target.closest('[data-alert-mode]');
    if (alertCard) {
      state.adminAlertMode = alertCard.getAttribute('data-alert-mode');
      renderAdminCanvas();
      showToast('Modo de alerta cambiado en vista previa');
      return;
    }
    const varChip = e.target.closest('[data-insert-var]');
    if (varChip) {
      const ta = document.getElementById('admWaTemplate');
      if (ta) {
        ta.value += ' ' + varChip.getAttribute('data-insert-var');
        state.settings.whatsappTemplate = ta.value;
      }
      return;
    }
    const timeoutBtn = e.target.closest('[data-adm-timeout]');
    if (timeoutBtn) {
      state.settings.sessionTimeoutMinutes = Number(timeoutBtn.getAttribute('data-adm-timeout'));
      renderAdminCanvas();
      showToast('Tiempo de cierre actualizado en la maqueta');
    }
  });

  document.getElementById('adminCanvasContent').addEventListener('change', (e) => {
    const sel = e.target.closest('[data-order-status]');
    if (sel) {
      const id = sel.getAttribute('data-order-status');
      const ord = state.orders.find((o) => o.id === id);
      if (ord) {
        ord.status = sel.value;
        renderAdminCanvas();
        showToast(`Estado del pedido cambiado a ${sel.value.toUpperCase()}`);
      }
    }
  });

  // Botón Cerrar Sesión con la pantalla blanca optimizada
  document.getElementById('adminLogoutDemoBtn').addEventListener('click', () => {
    const overlay = document.getElementById('protoLogoutOverlay');
    overlay.hidden = false;
    setTimeout(() => {
      overlay.hidden = true;
      setMainView('store');
      showToast('Sesión cerrada de forma segura (simulación)');
    }, 900);
  });
});
