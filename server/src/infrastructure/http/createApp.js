import express from 'express';
import cors from 'cors';
import multer from 'multer';
import {
  securityHeadersMiddleware,
  createRateLimiter,
  createAuthGuards,
  extractBearerToken
} from './middleware.js';
import { DomainError } from '../../domain/errors.js';

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/**
 * Adaptador de Entrada HTTP (Express) del Backend Hexagonal de Antana.
 * Expone los endpoints `/api/v1/*` consumidos por `httpBackendAdapter.js` en el Frontend.
 */
export const createApp = ({ useCases, providerName = 'supabase', corsOrigins = '*' }) => {
  const app = express();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 } // 5 MB máx
  });

  const allowedOrigins =
    corsOrigins === '*'
      ? true
      : String(corsOrigins)
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean);

  app.use(securityHeadersMiddleware);
  app.use(cors({ origin: allowedOrigins, credentials: true }));
  app.use(express.json({ limit: '1mb' }));

  const { requireAdmin, requireOwner } = createAuthGuards(useCases);
  const authRateLimit = createRateLimiter({ windowMs: 60_000, max: 20 });
  const orderRateLimit = createRateLimiter({ windowMs: 60_000, max: 15 });

  // ---------------------- HEALTH ----------------------
  app.get('/api/v1/health', (_req, res) => {
    res.json({ ok: true, service: 'antana-server', provider: providerName });
  });

  // ---------------------- MENÚ ----------------------
  app.get(
    '/api/v1/menu',
    asyncHandler(async (req, res) => {
      const force = req.query.refresh === 'true';
      const data = await useCases.listMenuItems(force);
      res.json({ data });
    })
  );

  app.post(
    '/api/v1/menu',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = await useCases.saveMenuItem(req.body, req.auth.token);
      res.status(201).json({ data });
    })
  );

  app.put(
    '/api/v1/menu/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = await useCases.saveMenuItem({ ...req.body, id: req.params.id }, req.auth.token);
      res.json({ data });
    })
  );

  app.delete(
    '/api/v1/menu/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = await useCases.deleteMenuItem(req.params.id, req.auth.token);
      res.json({ data });
    })
  );

  app.patch(
    '/api/v1/menu/categories/rename',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const { oldName, newName } = req.body || {};
      const data = await useCases.renameMenuCategory(oldName, newName, req.auth.token);
      res.json({ data });
    })
  );

  // ---------------------- BARRIOS ----------------------
  app.get(
    '/api/v1/neighborhoods',
    asyncHandler(async (req, res) => {
      const force = req.query.refresh === 'true';
      const data = await useCases.listNeighborhoods(force);
      res.json({ data });
    })
  );

  app.post(
    '/api/v1/neighborhoods',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = await useCases.saveNeighborhood(req.body, req.auth.token);
      res.status(201).json({ data });
    })
  );

  app.put(
    '/api/v1/neighborhoods/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = await useCases.saveNeighborhood(
        { ...req.body, id: req.params.id },
        req.auth.token
      );
      res.json({ data });
    })
  );

  app.delete(
    '/api/v1/neighborhoods/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = await useCases.deleteNeighborhood(req.params.id, req.auth.token);
      res.json({ data });
    })
  );

  // ---------------------- SETTINGS ----------------------
  app.get(
    '/api/v1/settings',
    asyncHandler(async (req, res) => {
      const force = req.query.refresh === 'true';
      const data = await useCases.getSettings(force);
      res.json({ data });
    })
  );

  app.put(
    '/api/v1/settings',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const config = req.body?.config ?? req.body;
      const data = await useCases.saveSettings(config, req.auth.token);
      res.json({ data });
    })
  );

  // ---------------------- PEDIDOS ----------------------
  app.post(
    '/api/v1/orders',
    orderRateLimit,
    asyncHandler(async (req, res) => {
      const data = await useCases.createOrder(req.body);
      res.status(201).json({ data });
    })
  );

  app.get(
    '/api/v1/orders',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = await useCases.listOrders(
        req.query.startDate,
        req.query.endDate,
        req.auth.token
      );
      res.json({ data });
    })
  );

  app.patch(
    '/api/v1/orders/:id/status',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = await useCases.updateOrderStatus(
        req.params.id,
        req.body?.status,
        req.auth.token
      );
      res.json({ data });
    })
  );

  // ---------------------- AUTH ----------------------
  app.get(
    '/api/v1/auth/session',
    asyncHandler(async (req, res) => {
      const token = extractBearerToken(req);
      const session = await useCases.getSessionFromToken(token);
      res.json({ data: { session } });
    })
  );

  app.post(
    '/api/v1/auth/login',
    authRateLimit,
    asyncHandler(async (req, res) => {
      const { email, password, captchaToken } = req.body || {};
      const data = await useCases.signInWithPassword(email, password, captchaToken);
      res.json({ data });
    })
  );

  app.post(
    '/api/v1/auth/register',
    authRateLimit,
    asyncHandler(async (req, res) => {
      const { email, password, captchaToken } = req.body || {};
      const data = await useCases.signUp(email, password, captchaToken);
      res.status(201).json({ data });
    })
  );

  app.post(
    '/api/v1/auth/logout',
    asyncHandler(async (req, res) => {
      const token = extractBearerToken(req);
      const data = await useCases.signOut(token);
      res.json({ data });
    })
  );

  app.post(
    '/api/v1/auth/resend',
    authRateLimit,
    asyncHandler(async (req, res) => {
      const { email, captchaToken } = req.body || {};
      const data = await useCases.resendConfirmation(email, captchaToken);
      res.json({ data });
    })
  );

  app.post(
    '/api/v1/auth/forgot-password',
    authRateLimit,
    asyncHandler(async (req, res) => {
      const { email, captchaToken } = req.body || {};
      const data = await useCases.resetPasswordForEmail(email, captchaToken);
      res.json({ data });
    })
  );

  app.put(
    '/api/v1/auth/password',
    asyncHandler(async (req, res) => {
      const token = extractBearerToken(req);
      const data = await useCases.updatePassword(req.body?.password, token);
      res.json({ data });
    })
  );

  // ---------------------- ADMIN & AUDITORÍA ----------------------
  app.get(
    '/api/v1/admin/users/check',
    asyncHandler(async (req, res) => {
      const token = extractBearerToken(req);
      const data = await useCases.checkAdminByEmail(req.query.email, token);
      res.json({ data });
    })
  );

  app.get(
    '/api/v1/admin/users',
    requireOwner,
    asyncHandler(async (req, res) => {
      const data = await useCases.listAdminUsers(req.auth.role, req.auth.token);
      res.json({ data });
    })
  );

  app.post(
    '/api/v1/admin/users',
    requireOwner,
    asyncHandler(async (req, res) => {
      const { email, role } = req.body || {};
      const data = await useCases.addAdminUser(email, role, req.auth.role, req.auth.token);
      res.status(201).json({ data });
    })
  );

  app.patch(
    '/api/v1/admin/users/:id/role',
    requireOwner,
    asyncHandler(async (req, res) => {
      const data = await useCases.updateAdminUserRole(
        req.params.id,
        req.body?.role,
        req.auth.role,
        req.auth.token
      );
      res.json({ data });
    })
  );

  app.delete(
    '/api/v1/admin/users/:id',
    requireOwner,
    asyncHandler(async (req, res) => {
      const data = await useCases.deleteAdminUser(req.params.id, req.auth.role, req.auth.token);
      res.json({ data });
    })
  );

  app.get(
    '/api/v1/admin/audit-logs',
    requireOwner,
    asyncHandler(async (req, res) => {
      const data = await useCases.listAuditLogs(req.query.limit, req.auth.role, req.auth.token);
      res.json({ data });
    })
  );

  // ---------------------- STORAGE ----------------------
  app.post(
    '/api/v1/storage/images',
    requireAdmin,
    upload.single('file'),
    asyncHandler(async (req, res) => {
      const publicUrl = await useCases.uploadImage(
        req.file?.buffer,
        req.file?.originalname || 'image.webp',
        req.file?.mimetype,
        req.auth.token
      );
      res.status(201).json({ data: { publicUrl } });
    })
  );

  // ---------------------- MANEJO CENTRALIZADO DE ERRORES ----------------------
  app.use((err, _req, res, _next) => {
    const status = err instanceof DomainError ? err.status : err?.status || 500;
    const code = err?.code || 'INTERNAL_SERVER_ERROR';
    const message = status >= 500 ? 'Error interno del servidor.' : err.message;
    res.status(status).json({ error: message, code });
  });

  return app;
};
