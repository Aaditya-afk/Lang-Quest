# LangQuest E-R Diagram (Text)

Entities:
- app_user (id PK, username, email, created_at)
- profile (user_id PK/FK->app_user.id, xp, streak_days, best_combo, last_updated)
- arena_attempt (id PK, user_id FK->app_user.id, started_at, duration_seconds, final_score, max_combo, meta)
- attempt_sentence (id PK, attempt_id FK->arena_attempt.id, seq, text, acceptance, score_delta)
- sentence_suggestion (id PK, attempt_sentence_id FK->attempt_sentence.id, suggestion_text, reason, confidence)
- attempt_powerup (id PK, attempt_id FK->arena_attempt.id, kind, used_at, payload)

Relationships:
- app_user 1 — 1 profile
- app_user 1 — N arena_attempt
- arena_attempt 1 — N attempt_sentence
- attempt_sentence 1 — N sentence_suggestion
- arena_attempt 1 — N attempt_powerup

Notes:
- acceptance in attempt_sentence: enum('exact','near','wrong') enforced by CHECK.
- kind in attempt_powerup: enum('hint','slow','cleanse') via CHECK.
- leaderboard view aggregates best_score, attempts, best_combo by username.
