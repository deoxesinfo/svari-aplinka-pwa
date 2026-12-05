# V4.5.28 inventory extension – work in progress
This is an isolated review candidate, not an installed migration. Existing 0014 core schema, worker bridge and job/person media remain unchanged.
- Admin-only initial inventory access; do not modify existing permission enums or grant staff new rights without reviewed design.
- All entities and relations use organization-scoped keys. Stock is integer thousandths, money cents. Stock movement insert and balance update are atomic via a trigger; no negative balance.
- Separate inventory R2 key prefix; use current WebP codec and pair verification. Purge needs durable pending state and verified absence before metadata removal.
- Date reminders use Lithuanian calendar days, separate owner/channel, immutable delivery claim; low-stock reminders need a resettable threshold-crossing cycle, not polling duplicates. Email remains disabled until verified existing sender configuration. 
- Keep core sa_schema_versions at 0014 for rollback compatibility; candidate extension marker must be reviewed by DC migration controller and old build smoke-tested against extended schema. Do not bypass guarded D1 migrations. No provider writes.
- TODO: complete API, mobile/desktop UI, assignment validation, photo upload/read/cover/trash/restore/purge and document safety, scheduler/notification integration, data migration validator, tests and backup/restore verification before final LIVE approval.
