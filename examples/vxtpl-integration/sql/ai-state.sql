-- Candidate product DDL. Move to the next available product increment only after review.
-- Never auto-run from application startup. Product service role has no DDL permission.
CREATE SCHEMA vxtpl_ai;
CREATE TABLE vxtpl_ai.scope_state (
 scope_key text PRIMARY KEY CHECK (scope_key ~ '^ai:[a-f0-9]{64}$'),
 version bigint NOT NULL CHECK (version > 0),
 value text NOT NULL CHECK (octet_length(value) <= 16777216),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT USAGE ON SCHEMA vxtpl_ai TO vxtpl_svc;
GRANT SELECT, INSERT, UPDATE ON vxtpl_ai.scope_state TO vxtpl_svc;
