import {
  DATA_REPOSITORY_METHODS,
  AUTH_PORT_METHODS,
  STORAGE_PORT_METHODS,
  assertServerPort
} from '../ports/ports.js';
import { MemoryCacheService } from '../application/cacheService.js';
import { createAntanaUseCases } from '../application/antanaUseCases.js';
import { createSupabaseServerAdapter } from './adapters/supabase/supabaseServerAdapter.js';
import { createSqlServerAdapter } from './adapters/sql/sqlServerAdapter.js';

/**
 * Contenedor de Inyección de Dependencias del Backend Hexagonal.
 * Permite cambiar el motor de persistencia/auth/storage con `DB_PROVIDER` en `.env`.
 */
export const createServerContainer = ({
  providerName = (process.env.DB_PROVIDER || 'supabase').trim().toLowerCase(),
  adapters = null,
  cacheTtlMs = 1000 * 60 * 5
} = {}) => {
  const resolvedAdapters =
    adapters ||
    (providerName === 'sql' ? createSqlServerAdapter() : createSupabaseServerAdapter());

  const dataRepo = assertServerPort(
    'DataRepositoryPort',
    resolvedAdapters.dataRepo,
    DATA_REPOSITORY_METHODS
  );
  const authPort = assertServerPort('AuthPort', resolvedAdapters.authPort, AUTH_PORT_METHODS);
  const storagePort = assertServerPort(
    'StoragePort',
    resolvedAdapters.storagePort,
    STORAGE_PORT_METHODS
  );

  const cache = new MemoryCacheService(cacheTtlMs);
  const useCases = createAntanaUseCases({ dataRepo, authPort, storagePort, cache });

  return { providerName, dataRepo, authPort, storagePort, cache, useCases };
};
