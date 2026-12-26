-- One-time repair for previews that already executed the earlier Phase 3
-- upgrade-6.1.sql (the version with input_neurons_per_m/output_neurons_per_m).
-- Do not run this after a fresh database/init.sql or after the current
-- upgrade-6.1.sql has already added these columns; SQLite would report
-- duplicate column names. Standard Phase 2 -> Phase 3 upgrades do not need it.

ALTER TABLE ai_providers ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD';
ALTER TABLE ai_providers ADD COLUMN input_price_per_m REAL;
ALTER TABLE ai_providers ADD COLUMN output_price_per_m REAL;
ALTER TABLE ai_providers ADD COLUMN cached_input_price_per_m REAL;
ALTER TABLE ai_providers ADD COLUMN daily_cost_limit REAL NOT NULL DEFAULT 0;
ALTER TABLE ai_providers ADD COLUMN free_confirmed INTEGER NOT NULL DEFAULT 0;
