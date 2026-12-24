import bcrypt from 'bcryptjs';
import pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { now } from '../src/clock.js';
import { config } from '../src/config.js';
import { migrate } from '../src/db/migrate.js';
import { createPool } from '../src/db/pool.js';

const url = new URL(config.databaseUrl());
url.pathname = '/cabinet_test';
const PASSWORD = 'motdepasse-de-test';
let pool: pg.Pool;
let app: ReturnType<typeof createApp>;
let token = '';

const call = (method: 'get' | 'post' | 'put' | 'delete', path: string, body?: object) =>
  request(app)[method](`/api${path}`).set('Authorization', `Bearer ${token}`).send(body);
const login = (password = PASSWORD) => request(app).post('/api/auth/login').send({ email: 'Test@cabinet.test', password });
const day = (offset: number) => new Date(Date.parse(now().day) + offset * 86_400_000).toISOString().slice(0, 10);
const dossier = (extra: object = {}) => ({ client: 'Client Test', mission: 'tva', dueDate: day(3), fee: '100.500', ...extra });
async function add(extra: object = {}): Promise<string> {
  const res = await call('post', '/dossiers', dossier(extra));
  expect(res.status).toBe(201);
  return res.body.id;
}
const clients = async (query: string) =>
  (await call('get', `/dossiers?${query}`)).body.dossiers.map((d: { client: string }) => d.client);

beforeAll(async () => {
  const admin = new pg.Client({ connectionString: config.databaseUrl() });
  await admin.connect();
  await admin.query('DROP DATABASE IF EXISTS cabinet_test WITH (FORCE)');
  await admin.query('CREATE DATABASE cabinet_test');
  await admin.end();
  await migrate(url.href);
  pool = createPool(url.href);
  app = createApp(pool);
  await pool.query(`INSERT INTO users (name, email, password_hash) VALUES ('Test', 'test@cabinet.test', $1)`,
    [await bcrypt.hash(PASSWORD, 4)]);
  token = (await login()).body.accessToken;
});
beforeEach(() => pool.query('DELETE FROM dossiers'));
afterAll(() => pool?.end());

describe('accès', () => {
  it('refuse sans connexion ou avec un mauvais mot de passe', async () => {
    for (const path of ['/dossiers', '/dossiers/summary']) {
      expect((await request(app).get(`/api${path}`)).status).toBe(401);
    }
    expect((await login('mauvais-mot-de-passe')).status).toBe(401);
  });
  it('renouvelle la session une seule fois par jeton', async () => {
    const cookie = (await login()).headers['set-cookie']![0]!.split(';')[0]!;
    const refresh = () => request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect((await refresh()).status).toBe(200);
    expect((await refresh()).status).toBe(401);
  });
  it('change le mot de passe et ferme les anciennes sessions', async () => {
    const next = 'nouveau-mot-de-passe';
    const res = await call('post', '/auth/password', { currentPassword: PASSWORD, newPassword: next });
    expect(res.status).toBe(200);
    expect((await call('get', '/dossiers')).status).toBe(401);
    token = res.body.accessToken;
    expect((await call('get', '/dossiers')).status).toBe(200);
    expect((await login()).status).toBe(401);
    expect((await login(next)).status).toBe(200);
  });
});

describe('dossiers', () => {
  it('garde les millimes exacts', async () => {
    await add({ fee: '0.001' });
    await add({ fee: '999999999.999' });
    const { body } = await call('get', '/dossiers');
    expect(body.dossiers.map((d: { fee: number }) => d.fee).sort()).toEqual([0.001, 999999999.999]);
    expect((await call('get', '/dossiers/summary')).body.due).toBe(1000000000);
  });
  it('refuse les saisies invalides', async () => {
    for (const bad of [{ client: ' ' }, { mission: 'audit' }, { dueDate: '2026-02-30' }, { fee: '1.2345' }, { fee: '-1' }, { fee: '' }]) {
      expect((await call('post', '/dossiers', dossier(bad))).status).toBe(400);
    }
  });
  it('trie par date', async () => {
    await add({ client: 'Trois', dueDate: day(30) });
    await add({ client: 'Un', dueDate: day(-5) });
    await add({ client: 'Deux', dueDate: day(1) });
    expect(await clients('')).toEqual(['Un', 'Deux', 'Trois']);
  });
  it('compte les retards et les sept jours, bornes comprises', async () => {
    for (const offset of [-1, 0, 7, 8]) await add({ client: `J${offset}`, dueDate: day(offset) });
    expect((await call('get', '/dossiers/summary')).body).toMatchObject({ late: 1, soon: 2 });
    expect(await clients('view=retard')).toEqual(['J-1']);
    expect(await clients('view=semaine')).toEqual(['J0', 'J7']);
  });
  it('marque fait, payé, puis rouvre', async () => {
    const id = await add({ dueDate: day(-2), fee: '250.125' });
    expect((await call('put', `/dossiers/${id}/done`, { done: true })).status).toBe(204);
    expect((await call('get', '/dossiers/summary')).body).toEqual({ late: 0, soon: 0, due: 250.125, dueDone: 250.125, paid: 0 });
    await call('put', `/dossiers/${id}/paid`, { paid: true });
    expect((await call('get', '/dossiers/summary')).body).toMatchObject({ due: 0, paid: 250.125 });
    expect(await clients('')).toEqual([]);
    expect(await clients('view=termines')).toHaveLength(1);
    // Rouvrir le travail ne touche pas au règlement reçu.
    await call('put', `/dossiers/${id}/done`, { done: false });
    expect((await call('get', '/dossiers/summary')).body).toMatchObject({ late: 1, paid: 250.125 });
    await call('put', `/dossiers/${id}/paid`, { paid: false });
    expect((await call('get', '/dossiers/summary')).body).toMatchObject({ late: 1, due: 250.125, paid: 0 });
  });
  it('modifie et supprime', async () => {
    const id = await add();
    expect((await call('put', `/dossiers/${id}`, dossier({ client: 'Corrigé' }))).status).toBe(204);
    expect(await clients('')).toEqual(['Corrigé']);
    expect((await call('delete', `/dossiers/${id}`)).status).toBe(204);
    expect((await call('delete', `/dossiers/${id}`)).status).toBe(404);
    expect((await call('put', `/dossiers/${id}/done`, { done: true })).status).toBe(404);
  });
  it('recherche par client et mission, sans accents ni jokers', async () => {
    await add({ client: 'Société Éloïse', mission: 'declaration_mensuelle' });
    await add({ client: 'Garage', mission: 'cnss' });
    const search = (text: string) => clients(new URLSearchParams({ search: text }).toString());
    expect(await search('eloise')).toEqual(['Société Éloïse']);
    expect(await search('DÉCLARATION')).toEqual(['Société Éloïse']);
    expect(await search('garage cnss')).toEqual(['Garage']);
    expect(await search('garage tva')).toEqual([]);
    expect(await search('%')).toEqual([]);
  });
  it('annonce le total quand la liste est coupée', async () => {
    await add();
    await add();
    const { body } = await call('get', '/dossiers?limit=1');
    expect([body.total, body.dossiers.length]).toEqual([2, 1]);
  });
});
