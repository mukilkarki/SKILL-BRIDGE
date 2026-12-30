import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { NexoraDatabase } from './db.ts';
import type { AuthUser } from '../types/nexora.ts';

const SCRYPT_KEYLEN = 64;
const SESSION_TTL_DAYS = 14;

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  sessionTokenHash?: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(db: NexoraDatabase, userId: string): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();

  db.prepare(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)`).run(
    tokenHash,
    userId,
    expiresAt
  );

  return { token, expiresAt };
}

export function revokeSession(db: NexoraDatabase, tokenHash: string): void {
  db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
}

export function getUserBySessionToken(
  db: NexoraDatabase,
  rawToken: string
): { user: AuthUser; tokenHash: string } | null {
  const tokenHash = hashSessionToken(rawToken);
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.role, u.created_at, s.expires_at
       FROM sessions s
       INNER JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash) as
    | { id: string; email: string; role: 'student' | 'admin'; created_at: string; expires_at: string }
    | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
    return null;
  }

  return {
    tokenHash,
    user: {
      id: row.id,
      email: row.email,
      role: row.role,
      createdAt: row.created_at,
    },
  };
}

export function createAuthMiddleware(db: NexoraDatabase) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }

    const rawToken = authHeader.slice('Bearer '.length).trim();
    if (!rawToken) {
      res.status(401).json({ error: 'Invalid authorization header.' });
      return;
    }

    const session = getUserBySessionToken(db, rawToken);
    if (!session) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }

    req.user = session.user;
    req.sessionTokenHash = session.tokenHash;
    next();
  };
}

// Sliding-window in-memory rate limiter for expensive AI & RAG ingestion endpoints
export function createRateLimiter(options: { windowMs: number; maxRequests: number }) {
  const buckets = new Map<string, number[]>();

  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    const key = req.user?.id ?? req.ip ?? 'anonymous';
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const timestamps = (buckets.get(key) ?? []).filter((t) => t > cutoff);

    if (timestamps.length >= options.maxRequests) {
      const retryAfterSec = Math.ceil((timestamps[0] + options.windowMs - now) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retryAfterSec)));
      res.status(429).json({
        error: `Rate limit reached for AI/RAG requests. Please retry in ${Math.max(1, retryAfterSec)} seconds.`,
      });
      return;
    }

    timestamps.push(now);
    buckets.set(key, timestamps);
    next();
  };
}
