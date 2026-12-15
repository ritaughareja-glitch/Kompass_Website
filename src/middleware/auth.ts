import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/queries.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: {
    id: number;
    uid: string;
    email: string;
    name: string;
    role: string;
  };
}

const DEFAULT_ADMIN_EMAILS = ['rita.ughareja@gmail.com'];

export function isConfiguredAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const envEmails = (process.env['ADMIN_EMAILS'] ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const allowed = new Set([...DEFAULT_ADMIN_EMAILS, ...envEmails]);
  return allowed.has(email.toLowerCase());
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Please sign in to continue.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    const isAdmin = Boolean(decoded.email_verified) && isConfiguredAdminEmail(decoded.email);
    const dbUser = await getOrCreateUser(
      decoded.uid,
      decoded.email ?? '',
      decoded.name ?? '',
      isAdmin ? 'admin' : 'customer',
    );
    req.dbUser = {
      id: dbUser.id,
      uid: dbUser.uid,
      email: dbUser.email,
      name: dbUser.name,
      role: isAdmin ? 'admin' : dbUser.role,
    };
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired session.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        const decoded = await adminAuth.verifyIdToken(token);
        req.user = decoded;
        const isAdmin = Boolean(decoded.email_verified) && isConfiguredAdminEmail(decoded.email);
        const dbUser = await getOrCreateUser(
          decoded.uid,
          decoded.email ?? '',
          decoded.name ?? '',
          isAdmin ? 'admin' : 'customer',
        );
        req.dbUser = {
          id: dbUser.id,
          uid: dbUser.uid,
          email: dbUser.email,
          name: dbUser.name,
          role: isAdmin ? 'admin' : dbUser.role,
        };
      } catch {
        // Proceed unauthenticated for optional routes
      }
    }
  }
  next();
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  await requireAuth(req, res, () => {
    if (!req.dbUser || req.dbUser.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: Administrator access required.' });
      return;
    }
    next();
  });
};
