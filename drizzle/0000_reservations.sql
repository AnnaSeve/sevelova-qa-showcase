CREATE TABLE IF NOT EXISTS visitors (
  id TEXT PRIMARY KEY NOT NULL,
  signed_in INTEGER NOT NULL DEFAULT 0 CHECK (signed_in IN (0, 1))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY NOT NULL,
  visitor_id TEXT NOT NULL REFERENCES visitors(id),
  signed_in INTEGER NOT NULL CHECK (signed_in IN (0, 1)),
  trip_id TEXT NOT NULL,
  guest TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  total INTEGER NOT NULL CHECK (total >= 0),
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS reservations_by_hike ON reservations(trip_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS reservations_by_visitor ON reservations(visitor_id, signed_in, created_at);
