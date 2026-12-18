import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServerContainer } from '../src/infrastructure/container.js';
import { createSqlServerAdapter } from '../src/infrastructure/adapters/sql/sqlServerAdapter.js';
import { calculateExtrasTotal } from '../src/domain/orderRules.js';
import {
  ForbiddenError,
  NotImplementedAdapterError,
  ValidationError
} from '../src/domain/errors.js';

const createInMemoryAdapters = () => {
  let menuReads = 0;
  let menuItems = [
    { id: '1-a', name: 'Clásica Angus', category: 'Hamburguesas', price: 20000 }
  ];
  const orders = [];

  const dataRepo = {
    getMenuItems: async () => {
      menuReads += 1;
      return [...menuItems];
    },
    saveMenuItem: async (item) => {
      menuItems.push({ ...item, id: item.id || '2-b' });
    },
    deleteMenuItem: async (id) => {
      menuItems = menuItems.filter((m) => m.id !== id);
    },
    renameMenuCategory: async (oldName, newName) => {
      menuItems = menuItems.map((m) => (m.category === oldName ? { ...m, category: newName } : m));
    },
    getNeighborhoods: async () => [{ id: 'n-1', name: 'Sevilla', price: 5000 }],
    saveNeighborhood: async () => {},
    deleteNeighborhood: async () => {},
    getSettings: async () => ({ branding: { title: 'Antana' } }),
    saveSettings: async (cfg) => cfg,
    createOrder: async (order) => {
      orders.push(order);
      return { ok: true };
    },
    updateOrderStatus: async () => ({ ok: true }),
    getOrders: async () => [...orders],
    getAdminUsers: async () => [{ id: 'a-1', email: 'owner@antana.co', role: 'owner' }],
    findAdminUserByEmail: async (email) => ({
      found: email === 'owner@antana.co',
      role: email === 'owner@antana.co' ? 'owner' : null
    }),
    addAdminUser: async () => ({ ok: true }),
    updateAdminUserRole: async () => ({ ok: true }),
    deleteAdminUser: async () => ({ ok: true }),
    getAdminAuditLogs: async () => ({ logs: [], migrationPending: false })
  };

  const authPort = {
    getSessionFromToken: async (t) => (t === 'ok' ? { user: { email: 'owner@antana.co' } } : null),
    signInWithPassword: async () => ({ session: { access_token: 'ok' } }),
    signUp: async () => ({ user: null }),
    signOut: async () => ({ ok: true }),
    resendConfirmation: async () => ({ ok: true }),
    resetPasswordForEmail: async () => ({ ok: true }),
    updatePassword: async () => ({ ok: true })
  };

  const storagePort = {
    uploadImage: async (_buf, name) => `https://cdn.antana.local/${name}`
  };

  return {
    adapters: { dataRepo, authPort, storagePort },
    getMenuReads: () => menuReads,
    getOrders: () => orders
  };
};

describe('Backend Hexagonal Antana (Puertos, Casos de Uso, Caché y Dominio)', () => {
  it('Alivia la BD con caché compartida en servidor e invalida al mutar menú', async () => {
    const mock = createInMemoryAdapters();
    const { useCases } = createServerContainer({
      providerName: 'memory',
      adapters: mock.adapters
    });

    const first = await useCases.listMenuItems();
    const second = await useCases.listMenuItems();
    assert.equal(first.length, 1);
    assert.equal(second.length, 1);
    assert.equal(mock.getMenuReads(), 1, 'La segunda lectura debe servirse desde caché en RAM');

    await useCases.saveMenuItem({ name: 'Doble Angus', category: 'Hamburguesas', price: 28000 });
    assert.equal(mock.getMenuReads(), 2, 'Una escritura debe invalidar caché y recargar');
  });

  it('Valida reglas de dominio (celular 10 dígitos, sanitización XSS y salsas gratis)', async () => {
    const mock = createInMemoryAdapters();
    const { useCases } = createServerContainer({
      providerName: 'memory',
      adapters: mock.adapters
    });

    assert.equal(calculateExtrasTotal([{ price: 0, quantity: 2 }]), 0);
    assert.equal(calculateExtrasTotal([{ price: 0, quantity: 3 }]), 1000);

    await assert.rejects(
      () =>
        useCases.createOrder({
          customer_name: 'Juan',
          customer_phone: '320123',
          total: 20000
        }),
      ValidationError
    );

    await useCases.createOrder({
      customer_name: '<b>Carlos</b>',
      customer_phone: '320 444 9987',
      order_type: 'delivery',
      total: 25000
    });
    assert.equal(mock.getOrders()[0].customer_name, 'bCarlos/b');
    assert.equal(mock.getOrders()[0].customer_phone, '3204449987');
  });

  it('Aplica separación de roles Owner vs Staff en casos de uso administrativos', async () => {
    const mock = createInMemoryAdapters();
    const { useCases } = createServerContainer({
      providerName: 'memory',
      adapters: mock.adapters
    });

    await assert.rejects(() => useCases.listAdminUsers('staff', 'ok'), ForbiddenError);
    const admins = await useCases.listAdminUsers('owner', 'ok');
    assert.equal(admins.length, 1);
    assert.equal(admins[0].role, 'owner');
  });

  it('Valida que el adaptador SQL plantilla cumple los 3 contratos de puertos', async () => {
    const sqlAdapters = createSqlServerAdapter();
    const { useCases } = createServerContainer({
      providerName: 'sql',
      adapters: sqlAdapters
    });

    await assert.rejects(() => useCases.listMenuItems(), NotImplementedAdapterError);
  });
});
