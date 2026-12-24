# Registre — gestion du cabinet d’expertise comptable

Dossiers clients, échéancier et honoraires en dinars tunisiens (3 décimales). Sur ordinateur et sur téléphone, en mode clair ou sombre.

Base de données, routes et règles : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Démarrage local

Prérequis : Node.js 22 ou plus, Docker Desktop.

1. Copier `.env.example` vers `.env` et remplir les valeurs.
2. `docker compose up -d --wait`
3. `cd server`, puis `npm install`, `npm run create-user`, `npm run dev`
4. Dans un second terminal : `cd client`, puis `npm install`, `npm run dev`
5. Ouvrir http://localhost:5185

`npm run create-user` crée un compte par collaborateur. Relancé avec la même adresse, il remplace le mot de passe.

Données de démonstration (base vide, en local seulement) : `npm run seed-demo` dans `server`. Compte `demo@cabinet.test`, mot de passe `DEMO_PASSWORD` du fichier `.env`.

Repartir d'une base vide (efface tout) : `docker compose down -v`, puis reprendre à l'étape 2.

## Tests

`cd server` puis `npm test`. La base `cabinet_test` est recréée à chaque exécution.

## Production

| Partie | Hébergeur | Réglages |
|---|---|---|
| Base | Neon | chaîne de connexion |
| API | Render (`render.yaml`) | `DATABASE_URL`, `JWT_SECRET` |
| Interface | Vercel (dossier `client`) | adresse de l'API dans `client/vercel.json`, à adapter |

Les migrations s'appliquent au démarrage de l'API. Premier compte : définir `DATABASE_URL` vers la base hébergée dans le terminal, puis `npm run create-user` dans `server`.
