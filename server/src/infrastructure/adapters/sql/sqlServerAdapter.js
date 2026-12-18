import { NotImplementedAdapterError } from '../../../domain/errors.js';
import {
  DATA_REPOSITORY_METHODS,
  AUTH_PORT_METHODS,
  STORAGE_PORT_METHODS
} from '../../../ports/ports.js';

const createStubPort = (providerLabel, methods) => {
  return Object.fromEntries(
    methods.map((method) => [
      method,
      async () => {
        throw new NotImplementedAdapterError(providerLabel, method);
      }
    ])
  );
};

/**
 * Adaptador SQL base (MySQL / MariaDB / PostgreSQL propio para Hostinger u otro hosting).
 *
 * Cuando el cliente decida migrar fuera de Supabase:
 * 1. Instala el driver elegido (`mysql2`, `pg`, `knex` o `prisma`) en `server/`.
 * 2. Implementa estos 3 puertos usando las mismas tablas (menu_items, neighborhoods,
 *    settings, orders, admin_users, admin_audit_logs).
 * 3. Cambia `DB_PROVIDER=sql` en `server/.env`.
 * Ningún caso de uso en `server/src/application/` ni ningún componente React cambiará.
 */
export const createSqlServerAdapter = () => {
  const providerLabel = `sql:${process.env.SQL_DIALECT || 'mysql'}`;
  return {
    dataRepo: createStubPort(providerLabel, DATA_REPOSITORY_METHODS),
    authPort: createStubPort(providerLabel, AUTH_PORT_METHODS),
    storagePort: createStubPort(providerLabel, STORAGE_PORT_METHODS)
  };
};
