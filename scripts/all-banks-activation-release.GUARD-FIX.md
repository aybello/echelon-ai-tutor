# Importer guard fix — diagnosis, change, guarantees, residual risk

**Branch:** `claude/import-guard-fix` (off PR #336 head `62996f4d23c320bd3cb6b3f97e71c4c19b281e0d`)
**Scope of this document:** review material only. **No import was run, no production
permission was changed, no production object was created, nothing was merged,
checkpointed or deployed.** The banks are **not** live. This is a proposed patch plus
test and empirical evidence for father and Manus to verify before any authorized import.

---

## 1. The blocker

`publish()` cannot run on DigitalOcean Managed MySQL (8.4.11). Before authenticating the
writer, `acquireGrantStability()` opens a guard connection and runs:

```sql
LOCK TABLES mysql.user READ;
```

DO's managed admin (`doadmin@%`) is denied `LOCK TABLES` on the `mysql` system schema
(`ER_DBACCESS_DENIED_ERROR`), DO refuses a temporary grant for it, forbids new admin
users, and forbids modifying system-schema privileges. So the lock can never be taken on
this platform, and the release is hard-blocked.

## 2. What that lock was actually defending — and why it is the right thing to challenge

The importer's safety against a **hidden trigger** rests on this scan inside
`verifyTransactionalTables()`:

```sql
SELECT ... FROM information_schema.TRIGGERS
WHERE TRIGGER_SCHEMA = DATABASE() AND EVENT_OBJECT_TABLE IN (<destinations>);
-- asserts zero rows
```

`information_schema.TRIGGERS` is **privilege-filtered**: a session without effective
`TRIGGER` privilege sees **zero rows even when a trigger exists** — and that trigger still
fires on our INSERTs. That is a "false zero." The `mysql.user` READ lock was an attempt to
freeze `doadmin`'s global grants across the writer's login so the scan could be trusted.

Two independent facts (both reproduced on MySQL 8.4.13 — §4) make this defense both
**impossible on DO** and **not sound as written**:

1. **A session's GLOBAL static privileges are frozen at login.** A concurrent `REVOKE`
   does not reach a live session; it only takes effect on reconnect. So `SHOW GRANTS`
   (which reads the *account's current* grants) can report `TRIGGER` **absent** while the
   open session still has it **effective**, and vice-versa. Therefore a `SHOW GRANTS`
   result and a `TRIGGERS`-scan result being mutually consistent does **not** prove the
   scan was unfiltered across a concurrent revoke/regrant window. *Two matching reads do
   not eliminate the race* — consistent with the local disproof already on record.
2. On DO the race the lock defends **cannot be instantiated at all**: `doadmin`'s global
   privileges are **provider-immutable** — no principal (not even `doadmin`) can
   transiently revoke and regrant `doadmin`'s global `TRIGGER` to open the filtering
   window. The one actor who could create the hazard is removed by the platform.

So: the lock is unachievable on DO, and the property it chased (a SQL-enforced grant
freeze) is neither necessary on DO nor, by itself, sufficient off it. Removing it and
naming the real guarantee is the correct move — not papering over the failed check.

## 3. The change (small, read-only additions; nothing relaxed silently)

Production: `scripts/all-banks-activation-release.mjs`

- **Removed** `acquireGrantStability()` and all guard-connection plumbing in
  `databaseOperation()` (the second connection, the account/server-match assertion, the
  `CONNECTION_ID()` continuity checks, the guard `UNLOCK TABLES`/close path) and the
  `beforeInsert` continuity callback in `transact()`. These existed only to support the
  impossible lock.
- **Kept** every other defense unchanged: single writer over verified TLS; `GET_LOCK`
  release-key interlock; UTC + `REPEATABLE READ`; `FOR UPDATE` empty-target checks under
  transaction-duration MDL; destinations must be InnoDB `BASE TABLE`s; the `SHOW GRANTS`
  gate requiring a **direct global** `TRIGGER`/`ALL PRIVILEGES` with no targeting partial
  revoke; the zero-trigger scan on destinations; full readback/crosswalk verification;
  `O_EXCL`+fsync commit-intent receipt; strict rollback/commit-outcome accounting.
- **Added** a read-only, full-schema **engine inventory** backstop at the end of
  `verifyTransactionalTables()`:

  ```sql
  SELECT TABLE_SCHEMA, TABLE_NAME, ENGINE FROM information_schema.TABLES
  WHERE TABLE_TYPE = 'BASE TABLE'
    AND TABLE_SCHEMA NOT IN ('mysql','information_schema','performance_schema','sys')
    AND (ENGINE IS NULL OR ENGINE <> 'InnoDB');
  -- asserts zero rows
  ```

Rationale: the *only* way an unseen trigger firing on our INSERTs could leave a
**non-rollbackable** effect by writing a table is if that table is **non-transactional**.
If every application base table is InnoDB, any trigger table-write is inside our
transaction and rolls back with it (proven in §4). This converts the hidden-trigger
concern from "must prove the scan was unfiltered" (impossible to prove read-only) into
"any hidden trigger's table writes are undone on abort" (SQL-enforced, platform-agnostic).

Tests: `scripts/all-banks-activation-release.test.mjs` — removed the four lock-specific
tests and the guard-continuity outer paths; rewrote `outerPublication` for the
single-writer shape; **added** engine-inventory tests (MyISAM/MEMORY/NULL engine refuse
before any INSERT; inventory runs after the trigger check, excludes system schemas).
**`node --test` → 75 pass, 0 fail.**

## 4. Empirical evidence (MySQL 8.4.13 in Docker; prod is 8.4.11, same series)

Reproducible scripts committed under `scripts/evidence/`.

**(a) The false zero is real — `exp1-priv-cache.sh`:** with a real trigger on the
destination, a session lacking `TRIGGER` saw `COUNT(*) = 0` from the importer's exact scan
while the privileged view saw `1`; that session's INSERT **fired the invisible trigger**
(side table gained a row). Also: a session that logged in *with* global `TRIGGER` could
still `CREATE TRIGGER` after a mid-session `REVOKE` (frozen-at-login), while `SHOW GRANTS`
in that same session already reported `TRIGGER` gone (fresh account read). This is the
concrete disproof that matching reads close the window.

**(b) Engine inventory is load-bearing — `exp2-rollback.sh`:** one transaction INSERTs
into an InnoDB destination carrying two AFTER-INSERT triggers, then `ROLLBACK`:

| table | engine | rows after ROLLBACK |
|---|---|---|
| `dest` (our write) | InnoDB | 0 |
| `side_inno` (trigger write) | InnoDB | 0 |
| `side_myisam` (trigger write) | MyISAM | **1 — survived** |

The MyISAM trigger write is the exact escape the inventory now forecloses.

## 5. Guarantee, stated honestly (what changed)

- **Before (as written):** destination writes are transactional **and** the trigger-zero
  scan is trusted because `mysql.user` is READ-locked across login — a *SQL-enforced grant
  freeze*. (Unachievable on DO; and, per §2.1, a grant freeze proven by matching reads is
  not actually sound.)
- **After (this branch):** the guarantee is the conjunction of
  1. **SQL-enforced, platform-agnostic:** destinations are InnoDB with no *visible*
     triggers under transaction-duration MDL, **and** no application base table in any
     non-system schema is non-transactional — so any trigger side effect that writes a
     table is rolled back on abort; plus all existing transactional/verification defenses; **and**
  2. **operational (named, not hidden):** on DO, `doadmin`'s global privileges are
     provider-immutable, so the privilege-filtering window that would hide a destination
     trigger from the writer's scan cannot be opened.

## 6. Residual risk (for father + Manus to weigh)

A hidden destination trigger would have to (i) exist despite the direct-global-`TRIGGER`
`SHOW GRANTS` gate and the zero-row scan, which on DO requires the provider-immutable
privilege state to be violated, **and** (ii) cause damage through a **non-table** side
effect that the engine inventory does not cover — e.g. `SELECT ... INTO OUTFILE/DUMPFILE`,
`GET_LOCK`, a UDF, or a stored-function external call. On DO Managed MySQL,
`SELECT ... INTO OUTFILE` is unavailable (no `FILE` privilege / `secure_file_priv`) and
UDFs cannot be installed, which closes the practical instances — but this is an
**operational** statement about the platform, not a SQL proof, and should be confirmed
read-only (§7). This is a strictly smaller surface than the original design, which did not
address non-table side effects at all.

## 7. Read-only capability checks to run next (no mutations), before any import

On the real DO target, as the writer account, confirm:
1. `SHOW GRANTS FOR CURRENT_USER();` includes a **direct global** `TRIGGER` (or
   `ALL PRIVILEGES`) `ON *.*` with no targeting partial revoke — i.e. the kept gate passes.
2. The engine inventory query (§3) returns **zero rows** against the live schema.
3. The destination trigger scan returns zero rows **and** `SELECT @@secure_file_priv`,
   `SHOW GRANTS` confirm no `FILE` privilege and no `SELECT ... INTO OUTFILE` capability,
   so the §6 non-table surface is closed on this instance.
4. `preflight` (already read-only) reports an empty target.

## 8. Decisions that are father's, not mine

- Whether the §5.2 operational guarantee (DO admin immutability) is acceptable as the
  basis for the trigger-visibility assurance, given there is no read-only SQL proof of a
  session's effective privilege.
- Whether to require the §7 checks to pass as a gate before authorizing the import.
- Whether this branch should become its own PR or fold into #336.

Nothing here should be merged or run against production until father and Manus have
verified the diff and the evidence.
