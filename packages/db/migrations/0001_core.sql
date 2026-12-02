-- Write model: what the write API changes. Every change also lands in the outbox, same transaction.
CREATE TABLE customers (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  region text NOT NULL CHECK (region IN ('EU', 'US', 'APAC', 'LATAM')),
  status text NOT NULL CHECK (status IN ('active', 'trial', 'paused', 'churned')),
  plan text NOT NULL CHECK (plan IN ('Free', 'Pro', 'Business', 'Enterprise')),
  orders integer NOT NULL DEFAULT 0 CHECK (orders >= 0),
  total_spend bigint NOT NULL DEFAULT 0 CHECK (total_spend >= 0),
  created_at timestamptz NOT NULL DEFAULT date_trunc('milliseconds', now()),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1,
  deleted_at timestamptz
);

CREATE INDEX customers_created_at ON customers (created_at DESC);

-- Numbers for new customer ids; the seed moves it past the seeded rows.
CREATE SEQUENCE customer_number_seq;

CREATE TABLE outbox (
  id bigserial PRIMARY KEY,
  customer_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('insert', 'update', 'delete')),
  payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  projected_at timestamptz
);

CREATE INDEX outbox_pending ON outbox (id) WHERE projected_at IS NULL;

-- Read model the grid pages through. `inserted_rev` / `deleted_rev` make every session a snapshot.
CREATE TABLE customer_projection (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  region text NOT NULL,
  status text NOT NULL,
  plan text NOT NULL,
  orders integer NOT NULL,
  total_spend bigint NOT NULL,
  created_at timestamptz NOT NULL,
  version integer NOT NULL,
  inserted_rev bigint NOT NULL DEFAULT 0,
  deleted_rev bigint
);

CREATE INDEX customer_projection_keyset ON customer_projection (created_at DESC, id DESC);

CREATE TABLE projection_state (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  revision bigint NOT NULL DEFAULT 0,
  row_count bigint NOT NULL DEFAULT 0
);

INSERT INTO projection_state DEFAULT VALUES;

-- Every projected change, so a client that missed some can replay from its last revision.
CREATE TABLE changes (
  revision bigint PRIMARY KEY,
  kind text NOT NULL,
  customer_id text NOT NULL,
  row jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE grid_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  revision bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
