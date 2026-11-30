-- A reset starts a new round. Pages compare the round with the one they voted in,
-- so a phone that voted before the reset can vote again.
CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value INTEGER NOT NULL
);
INSERT INTO meta (key, value) VALUES ('round', 1);
