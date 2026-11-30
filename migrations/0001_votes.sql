-- One row per voter (a random id the page keeps in localStorage).
-- Voting again changes the row, so nobody counts twice.
CREATE TABLE votes (
  voter TEXT PRIMARY KEY,
  option INTEGER NOT NULL CHECK (option BETWEEN 1 AND 4),
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX votes_ip_hash ON votes (ip_hash);
