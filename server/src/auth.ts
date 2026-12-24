import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import type pg from 'pg';
import { config } from './config.js';
import { HttpError } from './errors.js';

export interface Account {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  passwordVersion: number;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      account?: Account;
    }
  }
}

export async function findAccount(pool: pg.Pool, id: string): Promise<Account | undefined> {
  const { rows } = await pool.query<Account>(
    `SELECT id, name, email, is_active AS "isActive", password_version AS "passwordVersion"
       FROM users WHERE id = $1`,
    [id],
  );
  return rows[0];
}

/** Vérifie le jeton puis l'état actuel du compte. */
export function requireAuth(pool: pg.Pool): RequestHandler {
  return async (req, _res, next) => {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    let payload: jwt.JwtPayload | undefined;
    try {
      const decoded = jwt.verify(token ?? '', config.jwtSecret(), { algorithms: ['HS256'] });
      payload = typeof decoded === 'string' ? undefined : decoded;
    } catch {
      payload = undefined;
    }
    const account = payload?.sub ? await findAccount(pool, payload.sub) : undefined;
    // Un jeton émis avant un changement de mot de passe n'est plus accepté.
    if (!account || payload?.pv !== account.passwordVersion) throw new HttpError(401, 'Veuillez vous connecter.');
    if (!account.isActive) throw new HttpError(403, 'Ce compte est désactivé.');
    req.account = account;
    next();
  };
}
