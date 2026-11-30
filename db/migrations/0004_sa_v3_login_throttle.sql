-- STAGED ONLY. Empty fixed-size counters, no historic data, no accounts.
CREATE TABLE IF NOT EXISTS sa_login_rate_limits (
 scope_key TEXT PRIMARY KEY NOT NULL CHECK(scope_key='global' OR
  (length(scope_key)=7 AND substr(scope_key,1,3)='ip:' AND substr(scope_key,4) GLOB '[0-9a-f][0-9a-f][0-9a-f][0-9a-f]' AND substr(scope_key,4,1) IN ('0','1')) OR
  (length(scope_key)=10 AND substr(scope_key,1,6)='email:' AND substr(scope_key,7) GLOB '[0-9a-f][0-9a-f][0-9a-f][0-9a-f]' AND substr(scope_key,7,1) IN ('0','1'))),
 window_start INTEGER NOT NULL CHECK(window_start>=0),
 attempts INTEGER NOT NULL CHECK(attempts BETWEEN 1 AND 100)
) WITHOUT ROWID;
INSERT OR IGNORE INTO sa_schema_versions(version) VALUES('0004');
