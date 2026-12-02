-- Additive only: an optional WeChat avatar (https URL) per player, shown next to the name on the global board.
-- The players table and every score stay unchanged. Safe to re-run.
CREATE TABLE IF NOT EXISTS player_avatars(
 player_id TEXT PRIMARY KEY REFERENCES players(id),
 avatar_url TEXT NOT NULL,
 updated_at INTEGER NOT NULL
);
