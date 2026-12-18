import { ForbiddenError, UnauthorizedError } from '../../domain/errors.js';

export const securityHeadersMiddleware = (_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
};

/**
 * Rate limiter ligero en memoria por IP (protección anti-spam / anti-fuerza bruta en servidor).
 */
export const createRateLimiter = ({ windowMs = 60_000, max = 30 } = {}) => {
  const hits = new Map();
  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const record = hits.get(ip);

    if (!record || now - record.start > windowMs) {
      hits.set(ip, { count: 1, start: now });
      return next();
    }

    record.count += 1;
    if (record.count > max) {
      return res.status(429).json({
        error: 'Demasiadas solicitudes. Por favor espera un momento e intenta nuevamente.',
        code: 'RATE_LIMITED'
      });
    }
    return next();
  };
};

export const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim() || null;
};

export const createAuthGuards = (useCases) => {
  const requireAdmin = async (req, _res, next) => {
    try {
      const token = extractBearerToken(req);
      if (!token) throw new UnauthorizedError();

      const session = await useCases.getSessionFromToken(token);
      if (!session?.user?.email) throw new UnauthorizedError('Sesión inválida o expirada.');

      const check = await useCases.checkAdminByEmail(session.user.email, token);
      if (!check?.found) {
        throw new ForbiddenError('Tu cuenta no tiene permisos de administrador.');
      }

      req.auth = { token, user: session.user, role: check.role || 'staff' };
      return next();
    } catch (err) {
      return next(err);
    }
  };

  const requireOwner = async (req, res, next) => {
    return requireAdmin(req, res, (err) => {
      if (err) return next(err);
      if (req.auth.role !== 'owner') {
        return next(new ForbiddenError('Acción restringida exclusivamente a usuarios Owner.'));
      }
      return next();
    });
  };

  return { requireAdmin, requireOwner };
};
