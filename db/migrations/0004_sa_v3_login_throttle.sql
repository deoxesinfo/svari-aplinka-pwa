-- STAGED ONLY. Empty auth abuse counters, no historic data, no accounts.
CREATE TABLE IF NOT EXISTS sa_login_rate_limits (
 scope_key TEXT PRIMARY KEY NOT NULL CHECK(length(scope_key) BETWEEN 1 AND 80),
 window_start INTEGER NOT NULL CHECK(window_start>=0),
 attempts INTEGER NOT NULL CHECK(attempts BETWEEN 1 AND 10000)
);
CREATE INDEX IF NOT EXISTS sa_login_rate_limits_expiry ON sa_login_rate_limits(window_start);
INSERT OR IGNORE INTO sa_schema_versions(version) VALUES('0004');
