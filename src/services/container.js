import {
  DATA_PORT_METHODS,
  AUTH_PORT_METHODS,
  STORAGE_PORT_METHODS,
  assertPortContract
} from './ports/backendPorts';
import { createSupabaseBackendAdapter } from './adapters/supabase/supabaseBackendAdapter';
import { createHttpBackendAdapter } from './adapters/http/httpBackendAdapter';

const resolveBackendProvider = () => {
  const raw =
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_BACKEND_PROVIDER) ||
    'supabase';
  return String(raw).trim().toLowerCase();
};

const resolveApiBaseUrl = () => {
  return (
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
    '/api/v1'
  );
};

/**
 * Contenedor de Inyección de Dependencias del Frontend.
 * Permite cambiar entre Supabase directo y el Backend Hexagonal HTTP (`server/`)
 * únicamente cambiando `VITE_BACKEND_PROVIDER` en `.env`.
 */
export const createServiceContainer = (overrides = {}) => {
  const providerName = overrides.providerName || resolveBackendProvider();
  const apiBaseUrl = overrides.apiBaseUrl || resolveApiBaseUrl();

  const adapter =
    providerName === 'http'
      ? createHttpBackendAdapter(apiBaseUrl)
      : createSupabaseBackendAdapter();

  return {
    providerName,
    dataPort: assertPortContract('DataPort', adapter.dataPort, DATA_PORT_METHODS),
    authPort: assertPortContract('AuthPort', adapter.authPort, AUTH_PORT_METHODS),
    storagePort: assertPortContract('StoragePort', adapter.storagePort, STORAGE_PORT_METHODS)
  };
};

export const serviceContainer = createServiceContainer();
export const { dataPort, authPort, storagePort } = serviceContainer;
