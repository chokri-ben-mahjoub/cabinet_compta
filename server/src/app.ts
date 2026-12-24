import cookieParser from 'cookie-parser';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import type pg from 'pg';
import { ZodError } from 'zod';
import { config } from './config.js';
import { HttpError } from './errors.js';
import { authRouter } from './routes/auth.js';
import { dossiersRouter } from './routes/dossiers.js';

export function createApp(pool: pg.Pool) {
  const app = express();
  app.set('trust proxy', config.trustProxy);
  app.use(helmet());
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use('/api', (_req, res, next) => {
    // Données des clients : jamais mises en cache par un intermédiaire.
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'base indisponible' });
    }
  });

  app.use('/api/auth', authRouter(pool));
  app.use('/api/dossiers', dossiersRouter(pool));

  app.use('/api', (_req, res) => {
    res.status(404).json({ message: 'Ressource introuvable' });
  });

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof ZodError) {
      res.status(400).json({ message: error.issues[0]?.message ?? 'Données invalides.' });
    } else if (error instanceof HttpError) {
      res.status(error.status).json({ message: error.message, code: error.code });
    } else if (error?.status >= 400 && error?.status < 500) {
      res.status(error.status).json({ message: 'Requête invalide.' });
    } else {
      console.error(error);
      res.status(500).json({ message: 'Une erreur est survenue.' });
    }
  };
  app.use(onError);

  return app;
}
