---
title: "Settings and data"
description: "Chapter 28, lesson 3 of System Design: From Zero to Advanced."
chapter: 28
lesson: 3
---

# Settings and data

{{where}}

### Configuration from the environment { #s21 data-t=1018 }

Configuration comes from the environment, the twelve-factor principle from [Chapter 17](../ch17/index.md). A frozen settings object reads the maximum message length, which store to use, and the version, each with a safe default. Frozen means nothing can change settings while the program runs, avoiding confusing behavior. The same container image runs everywhere. In development, the store is in memory.

```{ .python }
@dataclass(frozen=True)
class Settings:
    max_message_len: int = int(os.getenv("MAX_MESSAGE_LEN", "4096"))
    store: str = os.getenv("STORE", "memory")     # memory | postgres
    version: str = os.getenv("APP_VERSION", "dev")

# Same image everywhere (Ch 17); only the environment differs:
#   dev:   STORE=memory
#   prod:  STORE=postgres  DATABASE_URL=<from secrets manager>  APP_VERSION=1.42
```

In production, it’s Postgres, with the database address coming from the secrets manager of [Chapter 16](../ch16/index.md), and the version set by the pipeline. One more rule: validate configuration at startup, and refuse to start if something required is missing. Crashing at startup is far better than failing on the first real request.

### Fail fast on bad configuration { #s22 data-t=1072 }

Fail fast on bad configuration. At startup, check every setting: if the store is Postgres, the database address must exist; the maximum message length must be in a sensible range. If anything is wrong, refuse to start, with a clear list of problems.

```{ .python }
def load_settings() -> Settings:
    s = Settings()
    problems = []
    if s.store == "postgres" and not os.getenv("DATABASE_URL"): problems.append("DATABASE_URL missing")
    if not 1 <= s.max_message_len <= 65_536: problems.append("MAX_MESSAGE_LEN out of range")
    if problems:
        raise SystemExit("refusing to start: " + "; ".join(problems))   # crash at deploy, not at 3 a.m.
    log.info("config", store=s.store, max_len=s.max_message_len, version=s.version)  # never log secrets
    return s
```

A deployment with a broken configuration then fails immediately, during the canary, with an obvious message, instead of at three in the morning on the first unusual request. And log the effective configuration at startup, except secrets, so debugging starts from facts.

### Feature flags in code { #s23 data-t=1115 }

Feature flags, from [Chapter 17](../ch17/index.md), appear in code as simple checks: if the `show_edits` flag is enabled for this user, return messages with their edit history; otherwise, the old behavior. Three rules keep flags healthy. Default to off, and stay safe if the flag service is unreachable.

```{ .python }
def history(self, chat_id, user, after_seq=0, limit=50):
    ...
    if self.flags.enabled("show_edits", user=user):          # Ch 17
        return [m.with_edits() for m in msgs]
    return msgs

# Rules for flags in code:
#  - default OFF, safe if the flag service is unreachable
#  - each flag has an owner and a removal date
#  - test both branches
```

Give each flag an owner and a removal date, because old flags turn into permanent, confusing branches. And test both branches, since both run in production during a rollout.

### Time in code { #s24 data-t=1153 }

Time deserves special care in code. Store and compute in UTC, and convert to local time only when displaying, avoiding daylight saving bugs, as in [Chapter 26](../ch26/index.md). Inject a clock, from [Chapter 27](../ch27/index.md), rather than calling `now()` deep inside business rules.

<div class="slide"><ol><li>Store and compute in UTC; convert to local time only for display</li><li>Inject a Clock (Ch 27) — never call now() deep inside rules</li><li>Edit window rule: now − sent_at ≤ 15 min, tested with a FixedClock</li><li>Use the database’s time for ordering, not each server’s (Ch 14)</li></ol></div>

Then the new rule, “messages can be edited within 15 minutes”, is tested precisely with a fixed clock: at 14:59 (14 minutes and 59 seconds), allowed; at 15:01, refused. And for ordering, rely on the database’s sequence or time, not each server’s clock, as [Chapter 14](../ch14/index.md) warned.

### Secrets in code: the rules { #s25 data-t=1199 }

Secrets deserve their own rules in code. Never put them in the repository, the container image, or logs. Inject them at runtime from a secrets manager, or as a mounted file. Prefer short-lived credentials, like cloud roles, or database [authentication](../../glossary.md#authentication){.term} through identity, so there’s no long-lived password at all. Pre-commit hooks and pipeline scanners catch accidental commits.

<div class="slide"><ol><li>Never in the repository, image, or logs (Ch 16, 19)</li><li>Injected at runtime from a secrets manager or mounted file</li><li>Prefer short-lived credentials (cloud roles, DB IAM auth)</li><li>Pre-commit hooks and CI scanning catch accidents</li><li>Rotate without redeploying: re-read, or restart gracefully</li></ol></div>

And design the service to pick up rotated secrets, by re-reading them, or by restarting gracefully, without a code change.

### A local environment in one command { #s26 data-t=1240 }

New team members should be productive in minutes. A compose file describes a local environment: Postgres, Kafka, and the chat service itself, configured to use them. The password here is a throwaway development value, never a real secret. One command, `docker compose up`, runs the whole service with real dependencies on a laptop.

```{ .yaml }
# compose.yaml
services:
  postgres: { image: postgres:16, environment: { POSTGRES_PASSWORD: dev } }
  kafka:    { image: apache/kafka:3.8 }
  chat:
    build: .
    environment: { STORE: postgres, DATABASE_URL: postgres://postgres:dev@postgres/chat }
    depends_on: [postgres, kafka]

# $ docker compose up   → the whole service, with real dependencies, on a laptop
```

Combined with the in-memory adapter for fast tests, developers can choose: instant unit tests most of the time, and the full stack when they need it.

### Migrations live with the code { #s27 data-t=1279 }

The database schema lives with the code, as numbered migrations, applied by the pipeline, as in [Chapter 17](../ch17/index.md). The first migration creates the messages table: chat, sequence, sender, body, client ID, and creation time, stored with a time zone. Two lines carry the design.

```{ .sql }
-- migrations/0001_create_messages.sql
CREATE TABLE messages (
  chat_id    TEXT   NOT NULL,
  seq        BIGINT NOT NULL,
  sender     TEXT   NOT NULL,
  body       TEXT   NOT NULL,
  client_id  TEXT   NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (chat_id, seq),                  -- history by chat, in order
  UNIQUE (chat_id, client_id)                  -- idempotent sends
);
```

The primary key on chat and sequence keeps each chat’s history in order, and makes fetching messages after a sequence number efficient, exactly our history query. The unique constraint on chat and client ID makes sends idempotent, in the database itself. Every important rule from the diagram appears somewhere concrete.

Future changes follow expand and contract, so old and new code can run together.

### Running migrations safely { #s28 data-t=1334 }

How are migrations run safely? As a separate pipeline step, before the new code is deployed, so the expand step of [Chapter 17](../ch17/index.md) always comes first. Only one migration runner at a time, protected by a lock, from [Chapter 14](../ch14/index.md), so two pipelines can’t migrate simultaneously. Long operations run online: creating indexes concurrently, and backfilling in batches, so the table stays usable.

<div class="slide"><ol><li>Run as a separate pipeline step BEFORE the new code (expand first, Ch 17)</li><li>Only one runner at a time (a lock / leader, Ch 14)</li><li>Long operations online: CREATE INDEX CONCURRENTLY, batched backfills</li><li>Readiness checks the expected schema version</li></ol></div>

And the readiness probe checks that the database has the schema version the code expects, so new code never receives traffic against an old schema.

### Quick check

{{ask 28/3}}
