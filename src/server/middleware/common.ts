import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import type { UserRole } from '../../shared/types';

export interface AuthenticatedContext {
  userId: string;
  email: string;
  name: string;
  roles: UserRole[];
  activeRole: UserRole;
  exp?: number;
}

export interface RequestWithAuth extends Request {
  requestId?: string;
  authUser?: AuthenticatedContext | null;
}

export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-XSS-Protection', '0');
  next();
}

export function createRateLimiter(options: { windowMs: number; maxRequests: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: RequestWithAuth, res: Response, next: NextFunction) => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const existing = hits.get(key);

    if (!existing || existing.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        message: 'Too many requests from this address. Please wait briefly and try again.',
        requestId: req.requestId,
      });
      return;
    }
    next();
  };
}

export function requestIdMiddleware(req: RequestWithAuth, res: Response, next: NextFunction) {
  const id = (req.headers['x-request-id'] as string) || `req-${crypto.randomUUID().slice(0, 8)}`;
  req.requestId = id;
  res.setHeader('x-request-id', id);
  next();
}

export function requestLoggerMiddleware(req: RequestWithAuth, res: Response, next: NextFunction) {
  const started = Date.now();
  res.on('finish', () => {
    if (req.path.startsWith('/api/')) {
      const durationMs = Date.now() - started;
      console.log(
        JSON.stringify({
          level: 'info',
          requestId: req.requestId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs,
        }),
      );
    }
  });
  next();
}

const DEFAULT_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export function signSessionToken(payload: AuthenticatedContext, secret: string, ttlMs = DEFAULT_TOKEN_TTL_MS): string {
  const withExpiry: AuthenticatedContext = {
    ...payload,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(withExpiry), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string, secret: string): AuthenticatedContext | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AuthenticatedContext;
    if (typeof parsed.exp === 'number' && parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const expected = Buffer.from(keyHex, 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function createAuthResolver(secret: string) {
  return (req: RequestWithAuth, _res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      req.authUser = verifySessionToken(token, secret);
    } else {
      req.authUser = null;
    }
    next();
  };
}

export function requireAuth(req: RequestWithAuth, res: Response, next: NextFunction) {
  if (!req.authUser) {
    res.status(401).json({
      success: false,
      code: 'UNAUTHORIZED',
      message: 'Authentication required. Please sign in to perform this action.',
      requestId: req.requestId,
    });
    return;
  }
  next();
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: RequestWithAuth, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      res.status(401).json({
        success: false,
        code: 'UNAUTHORIZED',
        message: 'Authentication required.',
        requestId: req.requestId,
      });
      return;
    }
    const hasPermission =
      req.authUser.roles.some((r) => allowedRoles.includes(r)) ||
      allowedRoles.includes(req.authUser.activeRole);
    if (!hasPermission) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN',
        message: `Access restricted. Requires one of: ${allowedRoles.join(', ')}.`,
        requestId: req.requestId,
      });
      return;
    }
    next();
  };
}

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: RequestWithAuth, res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Invalid request payload.',
        errors: parsed.error.issues.map((issue) => ({
          field: issue.path.join('.') || 'body',
          message: issue.message,
        })),
        requestId: req.requestId,
      });
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function errorHandlerMiddleware(
  err: unknown,
  req: RequestWithAuth,
  res: Response,
  _next: NextFunction,
) {
  console.error('Unhandled API Error:', { requestId: req.requestId, err });
  res.status(500).json({
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected server error occurred. Please try again.',
    requestId: req.requestId,
  });
}
