import { createServerContainer } from '../../server/src/infrastructure/container.js';
import { createApp } from '../../server/src/infrastructure/http/createApp.js';

let cachedApp = null;

const getApp = () => {
  if (!cachedApp) {
    const container = createServerContainer();
    cachedApp = createApp({
      useCases: container.useCases,
      providerName: container.providerName,
      corsOrigins: process.env.CORS_ORIGIN || '*'
    });
  }
  return cachedApp;
};

/**
 * Puente Serverless de Vercel para el Backend Hexagonal (`server/`).
 * Permite ejecutar toda la API REST `/api/v1/*` en el mismo dominio de Vercel
 * sin pagar un servidor Node.js aparte. Al migrar a Hostinger/VPS se usa `server/src/index.js`.
 */
export default function handler(req, res) {
  if (req.url && !req.url.startsWith('/api/v1')) {
    req.url = `/api/v1${req.url.startsWith('/') ? '' : '/'}${req.url}`;
  }
  const app = getApp();
  return app(req, res);
}
