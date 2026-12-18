import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  calculateExtrasTotal,
  calculateItemTotal,
  getCustomizerConfigForCategory,
  sanitizeInputText,
  getRecommendationTitleForCategory,
  parseRecommendations,
  parseSaucePreference,
  buildFinalComment,
  sanitizePhoneInput,
  isValidColombianPhone,
  DELIVERY_QUICK_CHIPS,
  toggleDeliveryQuickChip,
  formatStructuredDeliveryAddress,
  validateCheckoutForm,
  DEFAULT_ADMIN_SESSION_TIMEOUT_MINUTES,
  ADMIN_SESSION_TIMEOUT_OPTIONS,
  normalizeSessionTimeoutMinutes,
  formatSessionTimeoutLabel,
  isAdminSessionExpired,
  buildSessionExpiredMessage,
  isSafeAssetUrl,
  ADMIN_ROLES,
  normalizeAdminRole,
  canAccessSecurityAndAudit,
  canRevokeAdminAccess,
  canChangeAdminRole,
  formatAuditFieldDiffs,
  buildMenuBackupPayload,
  isStaffRegistrationMode,
  buildStaffInviteUrl
} from '../../src/utils/orderUtils.js';
import { normalizeText, formatHighlightedHtml, stripHighlightMarkup } from '../../src/utils/stringUtils.js';

describe('1. Pruebas Unitarias – Precios, Filtros y Validaciones (CL-02..CL-15, QC-03, QC-05)', () => {
  it('CL-01b: formatHighlightedHtml y stripHighlightMarkup evitan etiquetas crudas (<span...>) y XSS en el título inicial', () => {
    assert.equal(formatHighlightedHtml('Sabor *Angus* Inigualable'), 'Sabor <span>Angus</span> Inigualable');
    assert.equal(formatHighlightedHtml('ANT<span>ANA</span>'), 'ANT<span>ANA</span>');
    assert.equal(formatHighlightedHtml('<script>alert(1)</script> *Burger*'), '&lt;script&gt;alert(1)&lt;/script&gt; <span>Burger</span>');
    assert.equal(stripHighlightMarkup('Sabor <span>Angus</span> *Inigualable*'), 'Sabor Angus Inigualable');
  });
  it('CL-02: normalizeText normaliza tildes y mayúsculas para búsqueda', () => {
    assert.equal(normalizeText('  Clásica Súper  '), 'clasica super');
    assert.equal(normalizeText(''), '');
  });

  it('CL-04 & CL-05 (QC-05): Bebidas nunca renderiza pestañas de Salsas ni Ingredientes', () => {
    const bebidasCfg = getCustomizerConfigForCategory('Bebidas');
    assert.equal(bebidasCfg.tabs.length, 1);
    assert.equal(bebidasCfg.tabs[0].id, 'opciones_bebidas');
    assert.equal(bebidasCfg.tabs.some(t => t.id === 'salsas' || t.id === 'ingredientes'), false);

    const burgerCfg = getCustomizerConfigForCategory('Hamburguesas');
    assert.deepEqual(burgerCfg.tabs.map(t => t.id), ['ingredientes', 'salsas']);

    const perroCfg = getCustomizerConfigForCategory('Perros Calientes');
    assert.equal(perroCfg.extrasCategories.ingredientes, 'Extras - Ingredientes Perros');
    assert.equal(perroCfg.extrasCategories.salsas, 'Extras - Salsas');

    const salchipapaCfg = getCustomizerConfigForCategory('Salchipapas');
    assert.equal(salchipapaCfg.extrasCategories.ingredientes, 'Extras - Ingredientes Salchipapas');
    assert.equal(salchipapaCfg.extrasCategories.salsas, 'Extras - Salsas');

    const otherCfg = getCustomizerConfigForCategory('Adicionales');
    assert.equal(otherCfg.extrasCategories.ingredientes, 'Extras - Ingredientes');
    assert.equal(otherCfg.extrasCategories.salsas, 'Extras - Salsas');
  });

  it('CL-06 (QC-03): Calcula correctamente (base + extras) * cantidad', () => {
    const extras = [
      { id: '1', name: 'Tocineta', price: 3000, quantity: 1 },
      { id: '2', name: 'Salsa BBQ', price: 0, quantity: 2 } // 2 salsas gratis = $0
    ];
    const { unitPrice, lineTotal } = calculateItemTotal(20000, 3, extras);
    assert.equal(unitPrice, 23000);
    assert.equal(lineTotal, 69000);
  });

  it('QC-03: Cobra $1.000 por cada par adicional de salsas gratuitas después de 2 unidades', () => {
    const extras = [{ id: 's1', name: 'Salsa de Ajo', price: 0, quantity: 3 }];
    assert.equal(calculateExtrasTotal(extras), 1000);
  });

  it('CL-10 & CL-11: Sanitiza y valida celular colombiano de 10 dígitos', () => {
    assert.equal(sanitizePhoneInput('320-444-9987abc99'), '3204449987');
    assert.equal(isValidColombianPhone('3204449987'), true);
    assert.equal(isValidColombianPhone('320444998'), false);
    assert.equal(isValidColombianPhone('320444998a'), false);
  });

  it('CL-12, CL-13, CL-14, CL-15: Valida campos obligatorios en domicilio y recoger en local', () => {
    // Domicilio sin dirección -> falla (CL-13)
    const missingAddress = validateCheckoutForm({
      customerName: 'Juan Pérez',
      customerPhone: '3204449987',
      orderType: 'delivery',
      neighborhoodName: 'Conjunto Ipanema',
      address: ''
    });
    assert.equal(missingAddress.valid, false);

    // Domicilio completo (Opción A: solo Barrio/Conjunto + Dirección exacta/Torre y Apto) -> aprueba
    const validDelivery = validateCheckoutForm({
      customerName: 'Juan Pérez',
      customerPhone: '3204449987',
      orderType: 'delivery',
      neighborhoodName: 'Conjunto Ipanema',
      address: 'Cra 16 #34a-10, Torre 3 Apto 402'
    });
    assert.equal(validDelivery.valid, true);

    // Recoger en local -> no exige barrio ni dirección (CL-15)
    const validPickup = validateCheckoutForm({
      customerName: 'Juan Pérez',
      customerPhone: '3204449987',
      orderType: 'pickup'
    });
    assert.equal(validPickup.valid, true);

    // Ramas de error obligatorias (CL-11, CL-12)
    assert.equal(validateCheckoutForm({ customerName: '', customerPhone: '3204449987' }).valid, false);
    assert.equal(validateCheckoutForm({ customerName: 'Juan', customerPhone: '' }).valid, false);
    assert.equal(validateCheckoutForm({ customerName: 'Juan', customerPhone: '320123' }).valid, false);
    assert.equal(
      validateCheckoutForm({
        customerName: 'Juan',
        customerPhone: '3204449987',
        orderType: 'delivery',
        selectedNeighborhood: null
      }).valid,
      false
    );
    assert.equal(
      validateCheckoutForm({
        customerName: 'Juan',
        customerPhone: '3204449987',
        orderType: 'delivery',
        selectedNeighborhood: { id: '1', name: 'Centro', price: 5000, isRestricted: false },
        address: ''
      }).valid,
      false
    );

    // Opción A: chips rápidos de indicación y formato unificado de dirección
    assert.equal(DELIVERY_QUICK_CHIPS.includes('Dejar en portería'), true);
    const addedOne = toggleDeliveryQuickChip('', 'Dejar en portería');
    assert.equal(addedOne, 'Dejar en portería');
    const addedTwo = toggleDeliveryQuickChip(addedOne, 'Llamar al llegar');
    assert.equal(addedTwo, 'Dejar en portería, Llamar al llegar');
    const removedOne = toggleDeliveryQuickChip(addedTwo, 'Dejar en portería');
    assert.equal(removedOne, 'Llamar al llegar');

    const formattedA = formatStructuredDeliveryAddress({
      locationType: 'unificado',
      neighborhoodName: 'Conjunto Ipanema',
      address: 'Cra 16 #34a-10, Torre 3 Apto 402',
      housingDetails: 'Dejar en portería'
    });
    assert.equal(formattedA.formattedNeighborhood, 'Conjunto Ipanema');
    assert.equal(formattedA.fullAddress, 'Cra 16 #34a-10, Torre 3 Apto 402 | Indicación: Dejar en portería');
  });
});

describe('2. Pruebas de Integración de Componentes, Seguridad de Código y No Funcionales', () => {
  const rootDir = process.cwd();

  it('CL-19: CheckoutModal abre WhatsApp antes de guardar el pedido (evita pedidos fantasma)', () => {
    const checkoutCode = fs.readFileSync(path.join(rootDir, 'src/components/CheckoutModal.jsx'), 'utf8');
    const windowOpenPos = checkoutCode.indexOf("window.open(url, '_blank')");
    const saveOrderPos = checkoutCode.indexOf('await saveOrder(orderData)');
    assert.ok(windowOpenPos > 0 && saveOrderPos > windowOpenPos, 'window.open debe ejecutarse antes de saveOrder');
  });

  it('CL-24 & NF-05: Footer no contiene enlaces rotos href="#" y mantiene el contacto 320 444 9987', () => {
    const footerCode = fs.readFileSync(path.join(rootDir, 'src/components/Footer.jsx'), 'utf8');
    assert.equal(footerCode.includes('href="#"'), false);
    assert.equal(footerCode.includes('320 444 9987'), true);
  });

  it('QC-01: db.js implementa caché en memoria de 5 minutos para menú, barrios y settings', () => {
    const dbCode = fs.readFileSync(path.join(rootDir, 'src/services/db.js'), 'utf8');
    assert.equal(dbCode.includes('CACHE_DURATION = 1000 * 60 * 5'), true);
    assert.equal(dbCode.includes('menuCache'), true);
  });

  it('QC-04 (AD-07): El módulo Admin usa AlertModal y Sonner en lugar de window.confirm', () => {
    const adminMenuCode = fs.readFileSync(path.join(rootDir, 'src/components/admin/AdminMenuTab.jsx'), 'utf8');
    assert.equal(adminMenuCode.includes('window.confirm'), false);
    assert.equal(adminMenuCode.includes('AlertModal'), true);
  });

  it('SE-06: test_orders.js no expone tokens JWT ni llaves hardcodeadas', () => {
    const testOrdersCode = fs.readFileSync(path.join(rootDir, 'test_orders.js'), 'utf8');
    assert.equal(testOrdersCode.includes('eyJhbGci'), false);
    assert.equal(testOrdersCode.includes('process.env.VITE_SUPABASE_ANON_KEY'), true);
  });

  it('ISO/IEC 27002 A.8.28: sanitizeInputText elimina etiquetas HTML/XSS y respeta longitud máxima', () => {
    const dirty = '<script>alert(1)</script>Juan Pérez\u0000';
    assert.equal(sanitizeInputText(dirty, 80), 'scriptalert(1)/scriptJuan Pérez');
    assert.equal(sanitizeInputText('A'.repeat(200), 50).length, 50);
  });

  it('ISO/IEC 27002 A.8.20 / A.8.26: vercel.json incluye cabeceras de seguridad HTTP (HSTS, X-Frame-Options, nosniff) y cron keep-alive seguro', () => {
    const vercelCfg = JSON.parse(fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf8'));
    const headerKeys = vercelCfg.headers[0].headers.map(h => h.key);
    assert.ok(headerKeys.includes('X-Content-Type-Options'));
    assert.ok(headerKeys.includes('X-Frame-Options'));
    assert.ok(headerKeys.includes('Strict-Transport-Security'));
    assert.equal(vercelCfg.crons?.[0]?.path, '/api/keepalive');
    assert.equal(vercelCfg.rewrites?.[0]?.source.includes('api/'), true);
  });

  it('SE-07 & Fiabilidad: api/keepalive.js exige CRON_SECRET con timingSafeEqual sin credenciales hardcodeadas y db.js reintenta errores de red', async () => {
    const keepaliveCode = fs.readFileSync(path.join(rootDir, 'api/keepalive.js'), 'utf8');
    assert.equal(keepaliveCode.includes('eyJhbGci'), false);
    assert.equal(keepaliveCode.includes('supabase.co'), false);
    assert.equal(keepaliveCode.includes('timingSafeEqual'), true);

    const { default: handler } = await import('../../api/keepalive.js');
    const makeRes = () => {
      const r = {
        statusCode: 200,
        headers: {},
        body: null,
        setHeader(k, v) { this.headers[k] = v; },
        status(code) { this.statusCode = code; return this; },
        json(payload) { this.body = payload; return this; }
      };
      return r;
    };

    const res405 = makeRes();
    await handler({ method: 'POST', headers: {} }, res405);
    assert.equal(res405.statusCode, 405);

    process.env.CRON_SECRET = 'test_secret_123456';
    const res401 = makeRes();
    await handler({ method: 'GET', headers: { authorization: 'Bearer wrong' } }, res401);
    assert.equal(res401.statusCode, 401);
    delete process.env.CRON_SECRET;

    const dbCode = fs.readFileSync(path.join(rootDir, 'src/services/db.js'), 'utf8');
    assert.equal(dbCode.includes('queryWithRetry'), true);
  });

  it('ISO/IEC 25010 Fiabilidad: App.jsx integra ErrorBoundary para tolerancia a fallos', () => {
    const appCode = fs.readFileSync(path.join(rootDir, 'src/App.jsx'), 'utf8');
    assert.equal(appCode.includes('ErrorBoundary'), true);
  });

  it('CL-07: Preferencias "Salsas aparte" y "Sin salsas" se combinan y se recuperan correctamente para Carrito y WhatsApp', () => {
    assert.equal(buildFinalComment('Salsas aparte', ''), 'Salsas aparte');
    assert.equal(buildFinalComment('Sin salsas', 'Sin cebolla'), 'Sin salsas | Sin cebolla');
    assert.deepEqual(parseSaucePreference('Salsas aparte | Sin cebolla'), {
      saucePreference: 'Salsas aparte',
      customComment: 'Sin cebolla'
    });
    assert.deepEqual(parseSaucePreference('Sin salsas'), {
      saucePreference: 'Sin salsas',
      customComment: ''
    });

    // Títulos dinámicos por categoría y múltiples recomendaciones del CRUD Admin
    assert.equal(getRecommendationTitleForCategory('Hamburguesas'), 'Recomendaciones para tu hamburguesa:');
    assert.equal(getRecommendationTitleForCategory('Perros Calientes'), 'Recomendaciones para tu perro caliente:');
    assert.equal(getRecommendationTitleForCategory('Salchipapas'), 'Recomendaciones para tu salchipapa:');
    assert.equal(getRecommendationTitleForCategory('Bebidas'), 'Recomendaciones para tu bebida:');
    assert.equal(getRecommendationTitleForCategory('Postres'), 'Recomendaciones para tu postre:');
    assert.equal(getRecommendationTitleForCategory('Adicionales'), 'Recomendaciones para tu adicional:');
    assert.equal(getRecommendationTitleForCategory('Combos'), 'Recomendaciones para tu combos:');
    assert.equal(getRecommendationTitleForCategory(''), 'Recomendaciones para tu pedido:');

    const customRecs = ['Salsas aparte', 'Sin salsas', 'Papas bien crocantes'];
    const combined = buildFinalComment(['Salsas aparte', 'Papas bien crocantes'], 'Partir a la mitad');
    assert.equal(combined, 'Salsas aparte, Papas bien crocantes | Partir a la mitad');
    assert.deepEqual(parseRecommendations(combined, customRecs), {
      selectedRecommendations: ['Salsas aparte', 'Papas bien crocantes'],
      customComment: 'Partir a la mitad'
    });
    assert.deepEqual(parseRecommendations('Bien asada sin sal', customRecs), {
      selectedRecommendations: [],
      customComment: 'Bien asada sin sal'
    });
    assert.deepEqual(parseRecommendations('', customRecs), {
      selectedRecommendations: [],
      customComment: ''
    });
    assert.equal(buildFinalComment([], ''), '');
  });
});

describe('3. Verificación de Flujos E2E Cliente, Admin y No Funcionales (CL-01..CL-24, AD-01..AD-18, NF-01..NF-05)', () => {
  const rootDir = process.cwd();

  it('AD-01..AD-04: App.jsx protege /admin con ProtectedRoute y Login.jsx persiste bloqueo anti-fuerza bruta', () => {
    const appCode = fs.readFileSync(path.join(rootDir, 'src/App.jsx'), 'utf8');
    const loginCode = fs.readFileSync(path.join(rootDir, 'src/pages/Login.jsx'), 'utf8');
    assert.equal(appCode.includes('ProtectedRoute'), true);
    assert.equal(appCode.includes('<Navigate to="/login" replace />'), true);
    assert.equal(loginCode.includes('antana_login_lockout'), true);
  });

  it('AD-12..AD-15: AdminAnalyticsTab y db.js gestionan estados de pedido (pendiente, confirmado, entregado, cancelado)', () => {
    const analyticsCode = fs.readFileSync(path.join(rootDir, 'src/components/admin/AdminAnalyticsTab.jsx'), 'utf8');
    const dbCode = fs.readFileSync(path.join(rootDir, 'src/services/db.js'), 'utf8');
    for (const status of ['pendiente', 'confirmado', 'entregado', 'cancelado']) {
      assert.equal(analyticsCode.includes(`'${status}'`), true, `Falta estado ${status}`);
    }
    assert.equal(analyticsCode.includes('updateOrderStatus'), true);
    assert.equal(dbCode.includes('export const updateOrderStatus'), true);
  });

  it('NF-02 & CL-22: El build de producción genera Service Worker PWA y chunk separado para Admin', () => {
    assert.equal(fs.existsSync(path.join(rootDir, 'dist/sw.js')), true);
    assert.equal(fs.existsSync(path.join(rootDir, 'dist/manifest.webmanifest')), true);
    const assetFiles = fs.readdirSync(path.join(rootDir, 'dist/assets'));
    assert.equal(assetFiles.some(f => f.startsWith('Admin-') && f.endsWith('.js')), true);
    assert.equal(assetFiles.some(f => f.startsWith('Menu-') && f.endsWith('.js')), true);
    assert.equal(assetFiles.some(f => f.startsWith('Home-') && f.endsWith('.js')), true);
  });

  it('NF-03 & NF-04: Accesibilidad (aria-label, role="alert") y estilos responsivos móviles presentes', () => {
    const navbarCode = fs.readFileSync(path.join(rootDir, 'src/components/Navbar.jsx'), 'utf8');
    const ebCode = fs.readFileSync(path.join(rootDir, 'src/components/ErrorBoundary.jsx'), 'utf8');
    const styleCode = fs.readFileSync(path.join(rootDir, 'src/style.css'), 'utf8');
    const adminCssCode = fs.readFileSync(path.join(rootDir, 'src/admin.css'), 'utf8');
    const cartContextCode = fs.readFileSync(path.join(rootDir, 'src/context/CartContext.jsx'), 'utf8');
    assert.equal(navbarCode.includes('aria-label='), true);
    assert.equal(ebCode.includes('role="alert"'), true);
    assert.equal(styleCode.includes('@media (max-width: 768px)'), true);
    assert.equal(styleCode.includes('@media (max-width: 580px)'), true);
    assert.equal(adminCssCode.includes('grid-template-columns: repeat(2, 1fr)'), true);
    assert.equal(cartContextCode.includes('calculateExtrasTotal'), true);
  });

  it('AD-19: Expiración configurable de sesión Admin (30m, 1h, 2h, 4h, 5h, 6h), simulador DEV, reinicio por presencia y modal de reconexión', () => {
    assert.equal(DEFAULT_ADMIN_SESSION_TIMEOUT_MINUTES, 300);
    assert.deepEqual(
      ADMIN_SESSION_TIMEOUT_OPTIONS.map((o) => o.minutes),
      [30, 60, 120, 240, 300, 360]
    );
    assert.equal(normalizeSessionTimeoutMinutes(30), 30);
    assert.equal(normalizeSessionTimeoutMinutes(60), 60);
    assert.equal(normalizeSessionTimeoutMinutes('120'), 120);
    assert.equal(normalizeSessionTimeoutMinutes('240'), 240);
    assert.equal(normalizeSessionTimeoutMinutes(300), 300);
    assert.equal(normalizeSessionTimeoutMinutes(360), 360);
    // El modo de prueba 0.25 (15s) nunca debe guardarse como setting permanente de producción
    assert.equal(normalizeSessionTimeoutMinutes(0.25), 300);
    assert.equal(normalizeSessionTimeoutMinutes(999), 300);
    assert.equal(normalizeSessionTimeoutMinutes(null), 300);

    assert.equal(formatSessionTimeoutLabel(0.25), '15 segundos (modo prueba)');
    assert.equal(formatSessionTimeoutLabel(30), '30 minutos');
    assert.equal(formatSessionTimeoutLabel(60), '1 hora');
    assert.equal(formatSessionTimeoutLabel(120), '2 horas');
    assert.equal(formatSessionTimeoutLabel(240), '4 horas');
    assert.equal(formatSessionTimeoutLabel(300), '5 horas');
    assert.equal(formatSessionTimeoutLabel(360), '6 horas');

    const baseNow = 1_700_000_000_000;
    // 50 min de inactividad con límite de 1 hora -> aún activa (permite reinicio por presencia)
    assert.equal(isAdminSessionExpired(baseNow - 50 * 60 * 1000, 60, baseNow), false);
    // 60 min exactos o más con límite de 1 hora -> expirada
    assert.equal(isAdminSessionExpired(baseNow - 60 * 60 * 1000, 60, baseNow), true);
    assert.equal(isAdminSessionExpired(baseNow - 301 * 60 * 1000, 300, baseNow), true);
    // Modo simulador de 15 segundos (0.25 min = 15000 ms)
    assert.equal(isAdminSessionExpired(baseNow - 14_900, 0.25, baseNow), false);
    assert.equal(isAdminSessionExpired(baseNow - 15_000, 0.25, baseNow), true);
    assert.equal(isAdminSessionExpired(null, 60, baseNow), false);

    const msg1h = buildSessionExpiredMessage(60);
    assert.equal(msg1h.includes('1 hora'), true);
    const msg5h = buildSessionExpiredMessage(300);
    assert.equal(msg5h.includes('5 horas'), true);
    const msgDev = buildSessionExpiredMessage(0.25);
    assert.equal(msgDev.includes('15 segundos (modo prueba)'), true);

    const authCode = fs.readFileSync(path.join(rootDir, 'src/context/AuthContext.jsx'), 'utf8');
    const securityTabCode = fs.readFileSync(path.join(rootDir, 'src/components/admin/AdminSecurityTab.jsx'), 'utf8');
    const appCode = fs.readFileSync(path.join(rootDir, 'src/App.jsx'), 'utf8');
    const adminCode = fs.readFileSync(path.join(rootDir, 'src/pages/Admin.jsx'), 'utf8');

    assert.equal(authCode.includes('recordPresence'), true);
    assert.equal(authCode.includes('isAdminSessionExpired'), true);
    assert.equal(authCode.includes('simulateSessionExpiration'), true);
    assert.equal(securityTabCode.includes('ADMIN_SESSION_TIMEOUT_OPTIONS'), true);
    assert.equal(securityTabCode.includes('import.meta.env.DEV'), true);
    assert.equal(appCode.includes('Ir al Login'), true);
    assert.equal(adminCode.includes('Cerrando sesión segura...'), true);
  });

  it('SE-08..SE-11: Blindaje A + B1 (CSP, URLs seguras, anti-autobloqueo Admin, enlace privado Staff y migración SQL validadora de precios)', () => {
    // 1. Validación estricta de URLs de recursos visuales (anti javascript: / protocol-relative)
    assert.equal(isSafeAssetUrl('/antana-logo-oficial.png'), '/antana-logo-oficial.png');
    assert.equal(isSafeAssetUrl('https://abc.supabase.co/storage/v1/object/public/menu-images/logo.webp'), 'https://abc.supabase.co/storage/v1/object/public/menu-images/logo.webp');
    assert.equal(isSafeAssetUrl('javascript:alert(1)'), '/antana-logo-oficial.png');
    assert.equal(isSafeAssetUrl('data:text/html,<script>alert(1)</script>'), '/antana-logo-oficial.png');
    assert.equal(isSafeAssetUrl('//evil.example.com/logo.png'), '/antana-logo-oficial.png');
    assert.equal(isSafeAssetUrl('http://insecure.example.com/logo.png'), '/antana-logo-oficial.png');

    // 2. Anti-autobloqueo de administradores (no borrar último admin ni propia sesión activa)
    assert.equal(
      canRevokeAdminAccess({ targetEmail: 'jefe@antana.com', currentAdminEmail: 'otro@antana.com', totalAdmins: 1 }).allowed,
      false
    );
    assert.equal(
      canRevokeAdminAccess({ targetEmail: 'Jefe@Antana.com ', currentAdminEmail: 'jefe@antana.com', totalAdmins: 3 }).allowed,
      false
    );
    assert.equal(
      canRevokeAdminAccess({ targetEmail: 'empleado@antana.com', currentAdminEmail: 'jefe@antana.com', totalAdmins: 2 }).allowed,
      true
    );

    // 3. Enlace privado de registro para nuevo staff autorizado por la jefe
    assert.equal(isStaffRegistrationMode(''), false);
    assert.equal(isStaffRegistrationMode('?modo=login'), false);
    assert.equal(isStaffRegistrationMode('?modo=registro'), true);
    assert.equal(isStaffRegistrationMode('?staff=1'), true);
    assert.equal(buildStaffInviteUrl('https://antana.vercel.app/'), 'https://antana.vercel.app/login?modo=registro');

    // 4. Cabecera Content-Security-Policy activa en vercel.json sin unsafe-inline en scripts
    const vercelCfg = JSON.parse(fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf8'));
    const headersList = vercelCfg.headers[0].headers;
    const cspHeader = headersList.find((h) => h.key === 'Content-Security-Policy');
    assert.ok(cspHeader, 'Falta cabecera Content-Security-Policy en vercel.json');
    assert.equal(cspHeader.value.includes("script-src 'self'"), true);
    assert.equal(cspHeader.value.includes("object-src 'none'"), true);

    // 5. db.js no dispara updates anónimos en getSettings y fuerza status='pendiente' en saveOrder
    const dbCode = fs.readFileSync(path.join(rootDir, 'src/services/db.js'), 'utf8');
    const getSettingsBlock = dbCode.slice(dbCode.indexOf('export const getSettings'), dbCode.indexOf('export const saveSettings'));
    assert.equal(getSettingsBlock.includes(".from('settings').update"), false);
    assert.equal(dbCode.includes("status: 'pendiente'"), true);

    // 6. Migración SQL A+B1 presente con políticas cerradas y recálculo oficial de precios QC-03
    const sqlHardening = fs.readFileSync(
      path.join(rootDir, 'supabase/migrations/20261215_security_hardening_a_b1.sql'),
      'utf8'
    );
    assert.equal(sqlHardening.includes('CREATE POLICY "Lectura segura de admin_users"'), true);
    assert.equal(sqlHardening.includes('prevent_admin_lockout'), true);
    assert.equal(sqlHardening.includes('validate_and_price_order'), true);
    assert.equal(sqlHardening.includes("default_sin_hielo"), true);
  });

  it('SE-12..SE-14: Separación de Roles (Owner vs Staff), Bitácora Inborrable de Auditoría, Respaldo JSON y Escudo Turnstile', () => {
    // 1. Roles normalizados y acceso exclusivo de Owner a Seguridad y Auditoría
    assert.equal(ADMIN_ROLES.length, 2);
    assert.equal(normalizeAdminRole('owner'), 'owner');
    assert.equal(normalizeAdminRole('OWNER '), 'owner');
    assert.equal(normalizeAdminRole('staff'), 'staff');
    assert.equal(normalizeAdminRole(undefined, 'owner'), 'owner');
    assert.equal(normalizeAdminRole(undefined, 'staff'), 'staff');
    assert.equal(canAccessSecurityAndAudit('owner'), true);
    assert.equal(canAccessSecurityAndAudit('staff'), false);

    // 2. Protección del último Owner al eliminar o degradar rol
    assert.equal(
      canRevokeAdminAccess({
        targetEmail: 'jefe@antana.com',
        currentAdminEmail: 'otro-owner@antana.com',
        totalAdmins: 4,
        targetRole: 'owner',
        ownerCount: 1
      }).allowed,
      false
    );
    assert.equal(
      canChangeAdminRole({
        targetEmail: 'jefe@antana.com',
        currentAdminEmail: 'jefe@antana.com',
        currentTargetRole: 'owner',
        nextRole: 'staff',
        ownerCount: 2
      }).allowed,
      false
    );
    assert.equal(
      canChangeAdminRole({
        targetEmail: 'otro@antana.com',
        currentAdminEmail: 'jefe@antana.com',
        currentTargetRole: 'owner',
        nextRole: 'staff',
        ownerCount: 1
      }).allowed,
      false
    );
    assert.equal(
      canChangeAdminRole({
        targetEmail: 'empleado@antana.com',
        currentAdminEmail: 'jefe@antana.com',
        currentTargetRole: 'staff',
        nextRole: 'owner',
        ownerCount: 1
      }).allowed,
      true
    );

    // 3. Comparador legible "Antes -> Después" para la bitácora de la Jefe
    const diffs = formatAuditFieldDiffs(
      { name: 'Antana Angus', price: 28000, is_out_of_stock: false },
      { name: 'Antana Angus', price: 30000, is_out_of_stock: true }
    );
    assert.equal(diffs.length, 2);
    assert.equal(diffs[0].label, 'Precio');
    assert.equal(diffs[0].before, '$28.000');
    assert.equal(diffs[0].after, '$30.000');
    assert.equal(diffs[1].before, 'Disponible');
    assert.equal(diffs[1].after, 'Agotado');

    // 4. Generador de respaldo JSON completo del menú y configuración
    const backup = buildMenuBackupPayload({
      items: [
        { id: '1', name: 'Burger', category: 'Hamburguesas', price: 28000 },
        { id: '2', name: 'Tocineta', category: 'Extras - Ingredientes Hamburguesas', price: 4000 }
      ],
      settings: { branding: { title: 'Antana' } },
      exportedBy: 'Jefe@Antana.com'
    });
    assert.equal(backup.summary.totalItems, 2);
    assert.equal(backup.summary.mainDishes, 1);
    assert.equal(backup.summary.extras, 1);
    assert.equal(backup.exportedBy, 'jefe@antana.com');

    // 5. Verificación de integración en Admin.jsx, Login.jsx, TurnstileWidget y migración SQL
    const adminCode = fs.readFileSync(path.join(rootDir, 'src/pages/Admin.jsx'), 'utf8');
    const loginCode = fs.readFileSync(path.join(rootDir, 'src/pages/Login.jsx'), 'utf8');
    const auditUiCode = fs.readFileSync(path.join(rootDir, 'src/components/admin/AdminAuditLogSection.jsx'), 'utf8');
    const vercelCfg = JSON.parse(fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf8'));
    const cspValue = vercelCfg.headers[0].headers.find((h) => h.key === 'Content-Security-Policy').value;
    const sqlRolesAudit = fs.readFileSync(
      path.join(rootDir, 'supabase/migrations/20261215_roles_and_audit_logs.sql'),
      'utf8'
    );

    assert.equal(adminCode.includes('{isOwner && ('), true);
    assert.equal(auditUiCode.includes('Descargar Respaldo del Menú'), true);
    assert.equal(loginCode.includes('TurnstileWidget'), true);
    assert.equal(cspValue.includes('https://challenges.cloudflare.com'), true);
    assert.equal(sqlRolesAudit.includes('CREATE TABLE IF NOT EXISTS public.admin_audit_logs'), true);
    assert.equal(sqlRolesAudit.includes('CREATE OR REPLACE FUNCTION public.is_owner()'), true);
    assert.equal(sqlRolesAudit.includes('CREATE OR REPLACE FUNCTION public.record_admin_audit()'), true);
  });
});
