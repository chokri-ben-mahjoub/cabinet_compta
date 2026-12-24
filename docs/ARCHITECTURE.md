# Architecture — gestion du cabinet

Même organisation que `gestion_humain`.

```
React (Vite, Tailwind) ──HTTPS/JSON──▶ API Express ──SQL──▶ PostgreSQL
        Vercel                            Render               Neon
```

| Dossier | Contenu |
|---|---|
| `client/src` | `pages/` (écrans), `components/`, `api.ts` (appels), `auth.tsx` (session), `format.ts` (dates, montants) |
| `server/src` | `routes/` (API), `db/` (migrations, comptes, démonstration), `auth.ts`, `validation.ts` |
| `db/migrations` | schéma SQL, appliqué dans l'ordre des noms |
| `server/tests` | tests de l'API sur une vraie base PostgreSQL |

## Base de données

| Table | Contenu |
|---|---|
| `users` | comptes du cabinet, mot de passe haché |
| `refresh_tokens` | empreintes des sessions |
| `dossiers` | client, mission, échéance, honoraires (`numeric(12,3)`), date de réalisation, date de paiement |

## API

Toutes les routes demandent une connexion, sauf `/api/health`, `login`, `refresh` et `logout`.

| Route | Rôle |
|---|---|
| `GET /api/dossiers?view=&search=&limit=` | échéancier trié par date |
| `GET /api/dossiers/summary` | les quatre totaux |
| `POST /api/dossiers`, `PUT` et `DELETE /api/dossiers/:id` | ajouter, modifier, supprimer |
| `PUT /api/dossiers/:id/done` et `/paid` | marquer fait ou payé, ou revenir en arrière |
| `/api/auth/login`, `refresh`, `logout`, `password` | session et mot de passe |

## Règles

- « Fait » et « payé » sont indépendants : un client peut régler avant ou après le travail.
- En retard : travail non fait et échéance passée. Un dossier payé mais non fait reste en retard.
- Sous 7 jours : travail non fait, échéance d'aujourd'hui à aujourd'hui + 7. Les retards n'y sont pas comptés.
- Honoraires à percevoir : tous les dossiers non payés, que le travail soit fait ou non. Encaissés : tous les dossiers payés.
- « Aujourd'hui » est celui du serveur, dans le fuseau `APP_TZ`.
- La recherche ignore accents et majuscules ; chaque mot doit se trouver dans le client ou la mission.
- Tous les comptes ont les mêmes droits.
