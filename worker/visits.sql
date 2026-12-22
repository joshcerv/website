-- Apply once to the Logbook D1 binding. Consumed tickets are deleted,
-- but AUTOINCREMENT keeps the visit number from being reissued.
CREATE TABLE IF NOT EXISTS visits(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket TEXT UNIQUE NOT NULL,
  created INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS visit_age ON visits(created);
CREATE UNIQUE INDEX IF NOT EXISTS entry_visitor ON entries(visitor);
-- Keep the number for one hour even after its signing ticket is consumed.
CREATE TABLE IF NOT EXISTS hourly_visits(
  identity TEXT PRIMARY KEY,
  visitor INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS hourly_expiry ON hourly_visits(expires);
