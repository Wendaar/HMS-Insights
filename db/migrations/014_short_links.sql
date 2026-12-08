-- One shared namespace and one stable fixture record across domains/languages.
CREATE TABLE IF NOT EXISTS hms_short_links (
 code varchar(12) PRIMARY KEY CHECK (code ~ '^[A-Za-z0-9_-]{12}$'),
 organization uuid NOT NULL,
 game_id uuid NOT NULL,
 scope jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (organization, game_id)
);
