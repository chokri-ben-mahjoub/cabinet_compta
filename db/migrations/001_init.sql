CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE TYPE mission AS ENUM ('declaration_mensuelle', 'tva', 'cnss', 'bilan_annuel', 'paie');

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  password_hash text NOT NULL,
  password_version integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email ON users (lower(email));

CREATE TABLE refresh_tokens (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

-- « Fait » et « payé » sont indépendants : un client peut régler avant ou après le travail.
CREATE TABLE dossiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client text NOT NULL CHECK (client <> ''),
  mission mission NOT NULL,
  due_date date NOT NULL,
  fee numeric(12, 3) NOT NULL CHECK (fee >= 0),
  done_on date,
  paid_on date,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX dossiers_due ON dossiers (due_date);
