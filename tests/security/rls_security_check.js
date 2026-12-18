/**
 * Script de verificación de Base de Datos y Seguridad RLS (Casos SE-01 a SE-06 + Esquema)
 * Ejecución: node --env-file=.env tests/security/rls_security_check.js
 */
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY. Ejecuta con: node --env-file=.env tests/security/rls_security_check.js');
  process.exit(1);
}

const anonClient = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false }
});

async function runSecurityChecks() {
  console.log('=== 1. Verificación de Políticas RLS (QC-02 / SE-01..SE-05) ===\n');

  // Limpieza preventiva de cualquier registro de prueba anterior
  await anonClient.from('neighborhoods').delete().eq('name', 'TEST_RLS_BARRIO');
  await anonClient.from('menu_items').delete().eq('name', 'TEST_RLS_INTRUSION');

  // SE-01: Escritura anónima en menu_items
  const { data: se01Data, error: se01Error } = await anonClient
    .from('menu_items')
    .insert([{ name: 'TEST_RLS_INTRUSION', category: 'Hamburguesas', price: 100 }])
    .select();
  if (!se01Error && se01Data?.length) {
    await anonClient.from('menu_items').delete().eq('id', se01Data[0].id);
  }
  console.log(`[SE-01] Insert anónimo en menu_items bloqueado:`, Boolean(se01Error), se01Error?.message || '⚠️ PERMITIDO (Aplicar migración RLS)');

  // SE-02: Escritura anónima en neighborhoods y admin_users
  const { data: se02NbData, error: se02NbError } = await anonClient
    .from('neighborhoods')
    .insert([{ name: 'TEST_RLS_BARRIO', price: 1000 }])
    .select();
  if (!se02NbError && se02NbData?.length) {
    await anonClient.from('neighborhoods').delete().eq('id', se02NbData[0].id);
  }
  const { error: se02AdminError } = await anonClient
    .from('admin_users')
    .insert([{ email: 'intruder@test.com' }]);
  console.log(`[SE-02] Insert anónimo en neighborhoods bloqueado:`, Boolean(se02NbError), se02NbError?.message || '⚠️ PERMITIDO (Aplicar migración RLS)');
  console.log(`[SE-02] Insert anónimo en admin_users bloqueado:`, Boolean(se02AdminError), se02AdminError?.message || '⚠️ PERMITIDO');

  // SE-03: Lectura anónima de orders (datos personales de clientes)
  const { data: ordersData, error: se03Error } = await anonClient
    .from('orders')
    .select('id, customer_name, customer_phone')
    .limit(1);
  const se03Blocked = Boolean(se03Error) || !ordersData || ordersData.length === 0;
  console.log(
    `[SE-03] Select anónimo en orders bloqueado/vacío:`,
    se03Blocked,
    se03Blocked ? '0 filas expuestas (OK)' : `⚠️ Filas expuestas: ${ordersData?.length || 0}`
  );

  // SE-05: Subida sin sesión al bucket menu-images
  const testFileName = `rls_test_${Date.now()}.webp`;
  const dummyBlob = new Blob(['test'], { type: 'image/webp' });
  const { error: se05Error } = await anonClient.storage
    .from('menu-images')
    .upload(testFileName, dummyBlob);
  if (!se05Error) {
    await anonClient.storage.from('menu-images').remove([testFileName]);
  }
  console.log(`[SE-05] Upload anónimo a bucket menu-images bloqueado:`, Boolean(se05Error), se05Error?.message || '⚠️ PERMITIDO (Aplicar migración RLS de Storage)');

  // SE-10: Escritura anónima en tabla auxiliar order_items bloqueada por RLS (sin insertar filas reales)
  const { error: se10Error } = await anonClient
    .from('order_items')
    .insert([{
      order_id: '00000000-0000-0000-0000-000000000000',
      name_snapshot: 'TEST_RLS_CHECK',
      quantity: 1,
      unit_price: 1000
    }]);
  const se10RlsBlocked = Boolean(se10Error) && (se10Error.code === '42501' || String(se10Error.message || '').toLowerCase().includes('row-level security'));
  console.log(
    `[SE-10] Insert anónimo en order_items bloqueado por RLS:`,
    se10RlsBlocked,
    se10RlsBlocked
      ? se10Error.message
      : `⚠️ Aún llega a chequeo FK (${se10Error?.code || 'sin error'}) -> Ejecutar supabase/migrations/20261215_security_hardening_a_b1.sql en Supabase`
  );

  // SE-11: Manipulación de precios y totales inflados en orders bloqueados por RLS + Trigger Validador
  const { data: sampleMenu } = await anonClient
    .from('menu_items')
    .select('id, name, category, price')
    .not('category', 'like', 'Extras - %')
    .gt('price', 5000)
    .limit(1);

  if (sampleMenu && sampleMenu.length > 0) {
    const dish = sampleMenu[0];
    const { error: tamperedPriceErr } = await anonClient
      .from('orders')
      .insert([{
        customer_name: 'TEST_SECURITY_TAMPER',
        customer_phone: '3000000000',
        order_type: 'pickup',
        neighborhood: 'Recoger en el local',
        address: 'Prueba seguridad',
        payment_method: 'Efectivo',
        items: [{ id: dish.id, name: dish.name, category: dish.category, price: 100, quantity: 1, extras: [] }],
        subtotal: 100,
        delivery_fee: 0,
        total: 100,
        status: 'pendiente'
      }]);
    console.log(
      `[SE-11] Pedido con precio manipulado ($100 vs $${dish.price}) rechazado:`,
      Boolean(tamperedPriceErr),
      tamperedPriceErr?.message || '⚠️ PERMITIDO'
    );
  }

  const { error: inflatedOrderErr } = await anonClient
    .from('orders')
    .insert([{
      customer_name: 'TEST_SECURITY_INFLATED',
      customer_phone: '3000000001',
      order_type: 'pickup',
      neighborhood: 'Recoger en el local',
      address: 'Prueba seguridad',
      payment_method: 'Efectivo',
      items: [],
      subtotal: 999999999,
      delivery_fee: 0,
      total: 999999999,
      status: 'entregado'
    }]);
  console.log(
    `[SE-11] Pedido falso inflado ($999.999.999 / status entregado) rechazado:`,
    Boolean(inflatedOrderErr),
    inflatedOrderErr?.message || '⚠️ PERMITIDO'
  );

  // SE-12: Bitácora de auditoría admin_audit_logs invisible e inmutable para visitantes/no-owners
  const { data: auditSelectData, error: auditSelectErr } = await anonClient
    .from('admin_audit_logs')
    .select('id, actor_email, summary')
    .limit(1);
  const auditTableMissing =
    auditSelectErr?.code === '42P01' || auditSelectErr?.code === 'PGRST205';
  if (auditTableMissing) {
    console.log(
      `[SE-12] Tabla admin_audit_logs pendiente de crear en Supabase:`,
      '⚠️ Ejecutar supabase/migrations/20261215_roles_and_audit_logs.sql'
    );
  } else {
    const se12ReadBlocked = Boolean(auditSelectErr) || !auditSelectData || auditSelectData.length === 0;
    const { error: auditInsertErr } = await anonClient
      .from('admin_audit_logs')
      .insert([{
        actor_email: 'intruder@test.com',
        actor_role: 'staff',
        module: 'menu',
        action: 'DELETE',
        target_name: 'TEST',
        summary: 'Fake log'
      }]);
    console.log(`[SE-12] Lectura anónima en admin_audit_logs bloqueada:`, se12ReadBlocked, '0 filas expuestas');
    console.log(`[SE-12] Inserción externa en admin_audit_logs bloqueada:`, Boolean(auditInsertErr), auditInsertErr?.message || '⚠️ PERMITIDO');
  }

  console.log('\n=== 2. Verificación de Esquema y Tablas en Supabase ===\n');

  // Verificar columnas order_type y status en orders
  const { error: orderColsError } = await anonClient
    .from('orders')
    .select('id, order_type, status')
    .limit(1);
  console.log(`[SCHEMA] Columnas orders.order_type y orders.status existen:`, !orderColsError || orderColsError.code !== '42703', orderColsError?.message || 'OK');

  // Verificar tablas normalizadas y conteo de filas visibles
  const tablesToCheck = ['menu_items', 'neighborhoods', 'settings', 'orders', 'categories', 'extra_groups', 'extras', 'category_extra_groups', 'order_items', 'order_item_extras'];
  for (const tbl of tablesToCheck) {
    const { data: tblData, count, error: tblErr } = await anonClient.from(tbl).select('*', { count: 'exact', head: false }).limit(2);
    const exists = !tblErr || (tblErr.code !== '42P01' && !tblErr.message?.includes('does not exist'));
    console.log(`[SCHEMA] Tabla "${tbl}" -> Existe: ${exists} | Filas visibles (anon): ${count ?? tblData?.length ?? 0}`, tblErr ? `| Error: ${tblErr.code} - ${tblErr.message}` : '| OK');
  }
}

runSecurityChecks();
