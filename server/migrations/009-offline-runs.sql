-- Additive only (2.39): challenges created to upload a run that was played without a connection. The run is
-- verified by the same deterministic replay, without the live server clock. Existing tables are unchanged.
CREATE TABLE IF NOT EXISTS offline_challenges(
 challenge_id TEXT PRIMARY KEY REFERENCES challenges(id),
 player_id TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS offline_challenges_player ON offline_challenges(player_id,created_at);
