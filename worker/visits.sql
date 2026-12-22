-- Apply once to the Logbook D1 binding. Consumed tickets are deleted,
-- but AUTOINCREMENT keeps the visit number from being reissued.
CREATE TABLE IF NOT EXISTS visits(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket TEXT UNIQUE NOT NULL,
  created INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS visit_age ON visits(created);
CREATE UNIQUE INDEX IF NOT EXISTS entry_visitor ON entries(visitor);
