CREATE TABLE IF NOT EXISTS listings (
  id TEXT PRIMARY KEY,
  position INT NOT NULL,
  data JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS memos (
  listing_id TEXT PRIMARY KEY REFERENCES listings(id) ON DELETE CASCADE,
  concern TEXT NOT NULL,
  question TEXT NOT NULL,
  model TEXT NOT NULL
);

-- One workspace per visitor. The random id lives in an httpOnly cookie, so no login is needed.
CREATE TABLE IF NOT EXISTS workspaces (
  id UUID PRIMARY KEY,
  assumptions JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS shortlist (
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  -- 1, 2 or 3 when this is one of the final picks. The constraint makes a fourth pick impossible.
  pick_slot SMALLINT CHECK (pick_slot BETWEEN 1 AND 3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, listing_id),
  UNIQUE (workspace_id, pick_slot)
);
