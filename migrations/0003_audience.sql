-- The second poll: which agent people would run in Arakun first.
CREATE TABLE agent_votes (
  voter TEXT PRIMARY KEY,
  agent TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Reactions float across the slides. Only recent ones matter.
CREATE TABLE reactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  voter TEXT NOT NULL,
  kind TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX reactions_voter ON reactions (voter, created_at);

-- Questions for the presenter. Only the presenter window reads them (with the reset token).
CREATE TABLE questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  voter TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX questions_voter ON questions (voter);
