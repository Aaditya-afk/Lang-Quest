-- LangQuest SQL schema (Postgres)

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT UNIQUE NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  target_sentence TEXT NOT NULL,
  transcript TEXT,
  corrected_text TEXT,
  pronunciation_score INT CHECK (pronunciation_score BETWEEN 0 AND 100),
  final_score INT CHECK (final_score BETWEEN 0 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_created ON sessions(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  value INT NOT NULL CHECK (value BETWEEN 0 AND 100),
  combo INT NOT NULL DEFAULT 0,
  badges JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_scores_user_created ON scores(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS badges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Leaderboard helper view (daily)
CREATE OR REPLACE VIEW leaderboard_daily AS
SELECT user_id, date_trunc('day', created_at) AS day, AVG(value) AS avg_score, COUNT(*) AS plays
FROM scores
WHERE created_at >= now() - interval '1 day'
GROUP BY user_id, day
ORDER BY avg_score DESC;

-- LangQuest Postgres schema
-- Safe re-runnable: create types/tables if not exists

-- Users
create table if not exists app_user (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  email text unique,
  created_at timestamptz not null default now()
);

-- Profiles
create table if not exists profile (
  user_id uuid primary key references app_user(id) on delete cascade,
  xp integer not null default 0,
  streak_days integer not null default 0,
  best_combo integer not null default 1,
  last_updated timestamptz not null default now()
);

-- Arena attempts (a run/round)
create table if not exists arena_attempt (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references app_user(id) on delete set null,
  started_at timestamptz not null default now(),
  duration_seconds integer not null,
  final_score integer not null,
  max_combo integer not null,
  meta jsonb not null default '{}'
);
create index if not exists idx_arena_attempt_user on arena_attempt(user_id);
create index if not exists idx_arena_attempt_score on arena_attempt(final_score desc);

-- Sentences evaluated in an attempt
create table if not exists attempt_sentence (
  id bigserial primary key,
  attempt_id uuid not null references arena_attempt(id) on delete cascade,
  seq integer not null,
  text text not null,
  acceptance text not null check (acceptance in ('exact','near','wrong')),
  score_delta integer not null default 0
);
create index if not exists idx_attempt_sentence_attempt on attempt_sentence(attempt_id);

-- Suggestions for a sentence
create table if not exists sentence_suggestion (
  id bigserial primary key,
  attempt_sentence_id bigint not null references attempt_sentence(id) on delete cascade,
  suggestion_text text not null,
  reason text,
  confidence real not null default 0.6
);
create index if not exists idx_suggestion_sentence on sentence_suggestion(attempt_sentence_id);

-- Power-ups used during an attempt (optional)
create table if not exists attempt_powerup (
  id bigserial primary key,
  attempt_id uuid not null references arena_attempt(id) on delete cascade,
  kind text not null check (kind in ('hint','slow','cleanse')),
  used_at timestamptz not null default now(),
  payload jsonb not null default '{}'
);
create index if not exists idx_powerup_attempt on attempt_powerup(attempt_id);

-- Materialized leaderboard (optional); or create a simple view
create or replace view leaderboard as
select
  au.username,
  max(a.final_score) as best_score,
  count(*) as attempts,
  max(a.max_combo) as best_combo
from arena_attempt a
left join app_user au on au.id = a.user_id
group by 1
order by best_score desc nulls last;

-- Helper function to upsert profile XP/streak
create or replace function upsert_profile_for_user(p_user_id uuid, p_xp_delta int, p_combo int)
returns void language plpgsql as $$
begin
  insert into profile(user_id, xp, streak_days, best_combo, last_updated)
  values (p_user_id, greatest(0, p_xp_delta), 0, greatest(1, p_combo), now())
  on conflict (user_id) do update set
    xp = profile.xp + greatest(0, p_xp_delta),
    best_combo = greatest(profile.best_combo, greatest(1, p_combo)),
    last_updated = now();
end;
$$;
