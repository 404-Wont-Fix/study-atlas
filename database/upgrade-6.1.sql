-- Phase 3: per-user learning settings and a single application-level AI budget.
-- Subscription/plan changes are intentionally not part of this migration.

CREATE TABLE IF NOT EXISTS learner_settings_user(
 user_key TEXT PRIMARY KEY,
 json TEXT NOT NULL CHECK(json_valid(json)),
 updated TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_config(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 json TEXT NOT NULL CHECK(json_valid(json)),
 updated TEXT DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO ai_config(singleton,json) VALUES(1,'{"enabled":false,"model":"@cf/google/gemma-4-26b-a4b-it","allowedModels":["@cf/google/gemma-4-26b-a4b-it","@cf/ibm-granite/granite-4.0-h-micro","@cf/meta/llama-3.3-70b-instruct-fp8-fast","@cf/qwen/qwen3.8-27b","@cf/openai/gpt-oss-20b","@cf/mistralai/mistral-small-3.1-24b-instruct"],"appDailyNeurons":7000,"userDailyNeurons":1500,"concurrency":2,"maxOutputTokens":600,"maxInputChars":4000,"timeoutMs":12000,"cacheTtlDays":14,"cacheMaxEntries":200,"maxCallsPerUser":30,"maxCallsPerApp":200,"tasks":["example","translation","context","hint","report"]}');

CREATE TABLE IF NOT EXISTS ai_budget(
 scope TEXT NOT NULL CHECK(scope IN('app','user')),
 user_key TEXT NOT NULL DEFAULT '',
 period TEXT NOT NULL,
 reserved INTEGER NOT NULL DEFAULT 0,
 spent INTEGER NOT NULL DEFAULT 0,
 calls INTEGER NOT NULL DEFAULT 0,
 in_flight INTEGER NOT NULL DEFAULT 0,
 limit_neurons INTEGER NOT NULL,
 concurrency INTEGER NOT NULL DEFAULT 1,
 call_limit INTEGER NOT NULL DEFAULT 0,
 updated TEXT DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(scope,user_key,period)
);
CREATE INDEX IF NOT EXISTS ai_budget_period ON ai_budget(period,scope);

CREATE TABLE IF NOT EXISTS ai_requests(
 request_key TEXT PRIMARY KEY,
 user_key TEXT NOT NULL,
 task TEXT NOT NULL,
 status TEXT NOT NULL,
 result_json TEXT,
 error TEXT,
 reserved INTEGER NOT NULL DEFAULT 0,
 spent INTEGER NOT NULL DEFAULT 0,
 model TEXT NOT NULL,
 created TEXT DEFAULT CURRENT_TIMESTAMP,
 updated TEXT DEFAULT CURRENT_TIMESTAMP,
 expires INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ai_requests_user ON ai_requests(user_key,created);
CREATE INDEX IF NOT EXISTS ai_requests_pending ON ai_requests(status,created);

CREATE TABLE IF NOT EXISTS ai_cache(
 cache_key TEXT PRIMARY KEY,
 task TEXT NOT NULL,
 model TEXT NOT NULL,
 prompt_version TEXT NOT NULL,
 result_json TEXT NOT NULL,
 expires INTEGER NOT NULL,
 hits INTEGER NOT NULL DEFAULT 0,
 created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ai_cache_expiry ON ai_cache(expires);

CREATE TABLE IF NOT EXISTS ai_usage(
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 request_key TEXT,
 user_key TEXT,
 task TEXT,
 model TEXT,
 period TEXT NOT NULL,
 input_tokens INTEGER NOT NULL DEFAULT 0,
 output_tokens INTEGER NOT NULL DEFAULT 0,
 neurons INTEGER NOT NULL DEFAULT 0,
 status TEXT NOT NULL,
 created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS ai_usage_period ON ai_usage(period,user_key);
