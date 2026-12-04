CREATE TABLE IF NOT EXISTS portfolio_contact_quota (
  window_start INTEGER NOT NULL,
  client_key TEXT NOT NULL,
  attempts INTEGER NOT NULL CHECK (attempts >= 0),
  PRIMARY KEY (window_start, client_key)
);
