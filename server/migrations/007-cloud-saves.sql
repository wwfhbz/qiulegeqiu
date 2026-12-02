-- Additive only: one cloud save per WeChat identity (game progress the mini game keeps on the phone).
-- No score, player, identity or session row is changed. Safe to re-run.
CREATE TABLE IF NOT EXISTS cloud_saves(
 identity_id TEXT PRIMARY KEY REFERENCES wechat_identities(id),
 revision INTEGER NOT NULL CHECK(revision>0),
 data TEXT NOT NULL,
 updated_at INTEGER NOT NULL
);
