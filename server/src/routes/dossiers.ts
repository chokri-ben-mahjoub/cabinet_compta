import { Router } from 'express';
import type pg from 'pg';
import { z } from 'zod';
import { requireAuth } from '../auth.js';
import { now } from '../clock.js';
import { HttpError } from '../errors.js';
import { amount, isoDate, uuid } from '../validation.js';

/** Missions et texte sur lequel porte la recherche. */
export const MISSIONS = {
  declaration_mensuelle: 'Déclaration mensuelle',
  tva: 'TVA',
  cnss: 'CNSS',
  bilan_annuel: 'Bilan annuel',
  paie: 'Paie',
} as const;
type Mission = keyof typeof MISSIONS;

const dossierSchema = z.object({
  client: z.string('Nom du client requis.').trim().min(2, 'Nom du client trop court.').max(120, 'Nom du client trop long.'),
  mission: z.enum(Object.keys(MISSIONS) as [Mission, ...Mission[]], 'Mission invalide.'),
  dueDate: isoDate,
  fee: amount,
});

const LATE = 'done_on IS NULL AND due_date < $1::date';
// « Sous 7 jours » : d'aujourd'hui à aujourd'hui + 7 inclus.
const SOON = 'done_on IS NULL AND due_date BETWEEN $1::date AND $1::date + 7';
const OPEN = '(done_on IS NULL OR paid_on IS NULL)';

/** Chaque vue de l'échéancier. */
const VIEWS = {
  en_cours: OPEN,
  retard: LATE,
  semaine: SOON,
  a_percevoir: 'paid_on IS NULL',
  encaisses: 'paid_on IS NOT NULL',
  termines: `NOT ${OPEN}`,
  tous: 'true',
} as const;
type View = keyof typeof VIEWS;

const listSchema = z.object({
  view: z.enum(Object.keys(VIEWS) as [View, ...View[]], 'Vue invalide.').default('en_cours'),
  search: z.string().trim().max(200).default(''),
  limit: z.coerce.number().int().min(1).max(5000).default(200),
});

const COLUMNS = `id, client, mission, due_date AS "dueDate", fee::float8 AS fee, done_on AS "doneOn", paid_on AS "paidOn",
                 due_date - $1::date AS "daysLeft"`;

export function dossiersRouter(pool: pg.Pool): Router {
  const router = Router();
  router.use(requireAuth(pool));

  /** Échéancier trié par date. Chaque mot cherché doit se trouver dans le client ou la mission. */
  router.get('/', async (req, res) => {
    const { view, search, limit } = listSchema.parse(req.query);
    const label = `CASE mission ${Object.entries(MISSIONS).map(([key, text]) => `WHEN '${key}' THEN '${text}'`).join(' ')} END`;
    // position() compare le texte tel quel : « % » et « _ » ne sont pas des jokers.
    const where = `${VIEWS[view]} AND $1::date IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM unnest($2::text[]) word
       WHERE position(unaccent(lower(word)) IN unaccent(lower(client || ' ' || ${label}))) = 0)`;
    const params = [now().day, search.split(/\s+/).filter(Boolean)];
    const [list, count] = await Promise.all([
      pool.query(`SELECT ${COLUMNS} FROM dossiers WHERE ${where} ORDER BY due_date, lower(client), id LIMIT $3`, [...params, limit]),
      pool.query(`SELECT count(*)::int AS total FROM dossiers WHERE ${where}`, params),
    ]);
    res.json({ total: count.rows[0].total, dossiers: list.rows });
  });

  /** Totaux du cabinet, indépendants de la recherche. */
  router.get('/summary', async (_req, res) => {
    const { rows } = await pool.query(
      `SELECT count(*) FILTER (WHERE ${LATE})::int AS late,
              count(*) FILTER (WHERE ${SOON})::int AS soon,
              coalesce(sum(fee) FILTER (WHERE paid_on IS NULL), 0)::float8 AS due,
              coalesce(sum(fee) FILTER (WHERE paid_on IS NULL AND done_on IS NOT NULL), 0)::float8 AS "dueDone",
              coalesce(sum(fee) FILTER (WHERE paid_on IS NOT NULL), 0)::float8 AS paid
         FROM dossiers`,
      [now().day],
    );
    res.json(rows[0]);
  });

  router.post('/', async (req, res) => {
    const d = dossierSchema.parse(req.body);
    const { rows } = await pool.query(
      'INSERT INTO dossiers (client, mission, due_date, fee, created_by) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [d.client, d.mission, d.dueDate, d.fee, req.account!.id],
    );
    res.status(201).json(rows[0]);
  });

  const update = async (id: unknown, set: string, values: unknown[]) => {
    const { rowCount } = await pool.query(`UPDATE dossiers SET ${set} WHERE id = $1`, [uuid.parse(id), ...values]);
    if (!rowCount) throw new HttpError(404, 'Dossier introuvable.');
  };

  router.put('/:id', async (req, res) => {
    const d = dossierSchema.parse(req.body);
    await update(req.params.id, 'client = $2, mission = $3, due_date = $4, fee = $5', [d.client, d.mission, d.dueDate, d.fee]);
    res.status(204).end();
  });

  /** Marque le travail comme fait, ou rouvre le dossier. La première date est gardée. */
  router.put('/:id/done', async (req, res) => {
    const { done } = z.object({ done: z.boolean('Valeur invalide.') }).parse(req.body);
    await update(req.params.id, 'done_on = CASE WHEN $2 THEN coalesce(done_on, $3::date) END', [done, now().day]);
    res.status(204).end();
  });

  /** Note l'encaissement des honoraires, ou l'annule. */
  router.put('/:id/paid', async (req, res) => {
    const { paid } = z.object({ paid: z.boolean('Valeur invalide.') }).parse(req.body);
    await update(req.params.id, 'paid_on = CASE WHEN $2 THEN coalesce(paid_on, $3::date) END', [paid, now().day]);
    res.status(204).end();
  });

  router.delete('/:id', async (req, res) => {
    const { rowCount } = await pool.query('DELETE FROM dossiers WHERE id = $1', [uuid.parse(req.params.id)]);
    if (!rowCount) throw new HttpError(404, 'Dossier introuvable.');
    res.status(204).end();
  });

  return router;
}
