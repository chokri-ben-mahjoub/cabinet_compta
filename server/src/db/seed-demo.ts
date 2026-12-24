// Données de démonstration, pour le développement uniquement. Mot de passe : DEMO_PASSWORD.
import bcrypt from 'bcryptjs';
import { now } from '../clock.js';
import '../config.js';
import { newPassword } from '../validation.js';
import { migrate } from './migrate.js';
import { createPool, transaction } from './pool.js';

const day = (offset: number) => new Date(Date.parse(now().day) + offset * 86_400_000).toISOString().slice(0, 10);

/** [client, mission, échéance, honoraires, fait, payé], en jours par rapport à aujourd'hui. */
const dossiers: [string, string, number, string, number | null, number | null][] = [
  ['Société Démo Textile', 'declaration_mensuelle', -26, '180.000', -28, -20],
  ['Pharmacie Exemple', 'tva', -12, '120.500', -13, null],
  ['Café Modèle', 'cnss', -9, '95.000', null, null],
  ['Société Démo Textile', 'paie', -3, '240.750', null, null],
  ['Garage Spécimen', 'declaration_mensuelle', 0, '150.000', null, null],
  ['Clinique Fictive', 'paie', 4, '420.000', null, 0],
  ['Pharmacie Exemple', 'declaration_mensuelle', 6, '150.000', null, null],
  ['Café Modèle', 'tva', 21, '110.000', null, null],
  ['Garage Spécimen', 'cnss', 24, '95.250', null, null],
  ['Clinique Fictive', 'bilan_annuel', 92, '2800.000', null, null],
];

const hash = await bcrypt.hash(newPassword.parse(process.env.DEMO_PASSWORD), 12);
await migrate();
const pool = createPool();
try {
  await transaction(pool, async (client) => {
    if ((await client.query('SELECT 1 FROM users UNION ALL SELECT 1 FROM dossiers LIMIT 1')).rowCount) {
      throw new Error('La base contient déjà des données : démonstration non ajoutée.');
    }
    const { rows } = await client.query(
      `INSERT INTO users (name, email, password_hash) VALUES ('Compte de démonstration', 'demo@cabinet.test', $1) RETURNING id`, [hash],
    );
    for (const [name, mission, due, fee, done, paid] of dossiers) {
      await client.query(
        'INSERT INTO dossiers (client, mission, due_date, fee, done_on, paid_on, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [name, mission, day(due), fee, done === null ? null : day(done), paid === null ? null : day(paid), rows[0].id],
      );
    }
  });
  console.log(`Démonstration ajoutée : ${dossiers.length} dossiers, compte demo@cabinet.test.`);
} finally {
  await pool.end();
}
