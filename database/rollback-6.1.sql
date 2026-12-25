-- Optional logical rollback for Phase 3. Export D1 before running.
-- Legacy settings and AI usage are retained by default to avoid data loss.
DROP TABLE IF EXISTS ai_cache;
DROP TABLE IF EXISTS ai_cost_usage;
DROP TABLE IF EXISTS ai_cost_budget;
DROP TABLE IF EXISTS ai_requests;
DROP TABLE IF EXISTS ai_usage;
DROP TABLE IF EXISTS ai_budget;
DROP TABLE IF EXISTS ai_providers;
DROP TABLE IF EXISTS ai_config;
DROP TABLE IF EXISTS learner_settings_user;
