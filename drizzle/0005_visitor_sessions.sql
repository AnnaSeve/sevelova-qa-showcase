CREATE TABLE IF NOT EXISTS visitor_sessions (
  token TEXT PRIMARY KEY NOT NULL,
  owner TEXT NOT NULL UNIQUE,
  signed_in INTEGER NOT NULL CHECK (signed_in IN (0, 1)),
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_by_expiry ON visitor_sessions(expires_at);
