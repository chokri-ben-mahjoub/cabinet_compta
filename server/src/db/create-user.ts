// Crée un compte du cabinet, ou remplace son mot de passe. Usage : npm run create-user
import { Writable } from 'node:stream';
import { createInterface } from 'node:readline/promises';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { email, newPassword, personName } from '../validation.js';
import { migrate } from './migrate.js';
import { createPool, transaction } from './pool.js';

// Sortie que l'on peut rendre muette pendant la saisie du mot de passe.
let muted = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!muted) process.stdout.write(chunk);
    done();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: true });
const answers = {
  name: await rl.question('Nom et prénom : '),
  email: (await rl.question('Adresse e-mail : ')).trim(),
  password: '',
};
process.stdout.write('Mot de passe (10 caractères minimum, rien ne s’affiche) : ');
muted = true;
answers.password = await rl.question('');
rl.close();
process.stdout.write('\n');

const parsed = z.object({ name: personName, email, password: newPassword }).safeParse(answers);
if (!parsed.success) {
  console.error(parsed.error.issues[0]?.message);
  process.exit(1);
}
const user = parsed.data;
await migrate();
const pool = createPool();
try {
  const hash = await bcrypt.hash(user.password, 12);
  const created = await transaction(pool, async (client) => {
    const { rows } = await client.query<{ id: string; created: boolean }>(
      `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (lower(email)) DO UPDATE
         SET name = excluded.name, password_hash = excluded.password_hash, password_version = users.password_version + 1
       RETURNING id, password_version = 0 AS created`,
      [user.name, user.email, hash],
    );
    await client.query('DELETE FROM refresh_tokens WHERE user_id = $1', [rows[0]!.id]);
    return rows[0]!.created;
  });
  console.log(created ? 'Compte créé.' : 'Mot de passe remplacé.');
} finally {
  await pool.end();
}
