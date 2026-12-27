---
title: "Changing databases, and going back"
description: "Chapter 17, lesson 4 of System Design: From Zero to Advanced."
chapter: 17
lesson: 4
---

# Changing databases, and going back

{{where}}

### Changing the database safely: expand and contract { #s31 data-t=1510 }

One part of deployment is especially dangerous: changing the database. During a rolling or blue green deployment, old and new code run at the same time, against the same database. So every database change must work with both versions. The technique is called [expand and contract](../../glossary.md#expand-contract){.term}. Suppose we want to rename the column name to display name.

<div class="slide wide"><table><thead><tr><th scope="col">Step</th><th scope="col">Change</th><th scope="col">Old code v1.42</th><th scope="col">New code</th></tr></thead><tbody><tr><td>1. Expand</td><td>Add new column display_name (nullable)</td><td>works (ignores it)</td><td></td></tr><tr><td>2. Migrate</td><td>Deploy v1.43: writes both columns; backfill old rows</td><td>still works</td><td>works</td></tr><tr><td>3. Switch</td><td>Deploy v1.44: reads only display_name</td><td>retired</td><td>works</td></tr><tr><td>4. Contract</td><td>Drop old column ‘name’ (weeks later)</td><td></td><td>works</td></tr></tbody></table></div>

Step one, expand: add the new column. Old code simply ignores it. Step two: deploy a version that writes both columns, and backfill old rows in the background. Step three: deploy a version that reads only the new column. Step four, contract: weeks later, when nothing uses the old column, drop it.

Four small, safe steps, instead of one risky rename that would break whichever version is running. Every step can be rolled back.

### Migrations as versioned code { #s32 data-t=1569 }

Database changes are also code, in numbered migration files, applied by the pipeline exactly once, with tools like Flyway, Liquibase, or Alembic. Migration 42 adds the new column: fast and safe. Migration 43 backfills old rows in small batches of a thousand, pausing between batches, so the database is never overloaded by one giant update.

```{ .sql }
# migrations/0042_add_display_name.sql   (applied by the pipeline, once)
ALTER TABLE users ADD COLUMN display_name TEXT;      -- expand: safe, fast

# migrations/0043_backfill_display_name.py           (runs in small batches)
for batch in users_without_display_name(size=1000):
    set_display_name(batch, from_column="name"); sleep(0.1)

# migrations/0051_drop_name.sql                      (weeks later: contract)
ALTER TABLE users DROP COLUMN name;
```

And weeks later, migration 51 drops the old column, the contract step. Each file is reviewed like any other change, and the database records which migrations it has already applied, so every environment ends up with the same schema.

### Rollback and roll forward { #s33 data-t=1618 }

When a release goes wrong, there are two options. Rollback means returning to the previous version. Because the previous artifact still exists in the registry, unchanged, this is fast, if you have kept it ready and practiced it. Roll forward means shipping a quick fix instead. It is fine for tiny, obvious issues, but under pressure, quick fixes often add new bugs.

<div class="slide"><ol><li>Rollback: return to the previous artifact — keep it ready, practice it</li><li>Roll forward: ship a quick fix instead — fine for tiny, obvious issues</li><li>Make rollback boring: one command, or automatic (canary)</li><li>Database changes must be backward compatible, or rollback is impossible</li></ol></div>

The goal is to make rollback boring: one command, or fully automatic, as with our canary. And remember: if a database change is not backward compatible, rolling back the code may be impossible. Safe database migrations are what make rollback safe.

### Checking production continuously: synthetic tests { #s34 data-t=1667 }

After a deployment, how do you know the most important user journeys still work, even at quiet times with few real users? Synthetic tests: a robot user logs in, sends a message, and reads it back, every minute, from several regions. If send message fails twice in a row, an alert fires, often before any real user notices.

<figure markdown="span">![Picture: Checking production continuously: synthetic tests. It shows: log send - read; Production; Alerts; Synthetic user; every minute, from 3 regions; send failed twice](../../assets/fig/17-34.webp){ width=1280 height=151 loading=lazy }</figure>

Synthetic tests are like a smoke detector for production, and they also give the canary judge a steady signal even when traffic is low. We return to them in [Chapter 18](../ch18/index.md).

### Mobile apps are different { #s35 data-t=1707 }

Mobile apps are different. Releasing an app goes through app store review, which takes hours or days, and you cannot roll back an app already installed on millions of phones. Users update slowly, so many app versions are in use at the same time.

<div class="slide"><p class="intro">You can’t roll back an app on millions of phones:</p><ol><li>App store review: hours to days per release</li><li>Users update slowly — many versions in use at once</li><li>So: server-side feature flags and remote config for anything risky</li><li>Staged rollout in the stores (1% → 100%); backend APIs stay compatible with old app versions</li></ol></div>

So mobile teams put anything risky behind server-side feature flags and remote configuration, which can be switched off instantly. App stores offer staged rollouts, from 1% of users up to everyone. And the backend API must stay compatible with old app versions, sometimes for years, which is why API versioning, from [Chapter 5](../ch05/index.md), matters so much.

### When to deploy { #s36 data-t=1756 }

When should you deploy? During working hours, when the team is awake, alert, and available. The old habit of deploying at two in the morning to avoid users actually maximizes risk, because tired people make mistakes. Many teams avoid deploying on Friday evenings. Not because deployments are scary, but because weekends are short-staffed if something goes wrong.

<div class="slide"><ol><li>During working hours, when the team is awake and alert</li><li>Avoid Friday evening — not because deploys are scary, but because weekends are short-staffed</li><li>Freeze risky changes before huge events (Black Friday) — or prove you don’t need to</li><li>Watch dashboards for 15 minutes after each production step</li></ol></div>

Before huge events, like Black Friday for a shop, many companies freeze risky changes. The most mature teams aim to be so confident that no freeze is needed. And after each production step, watch the dashboards for about 15 minutes.

### Quick check

{{ask 17/4}}
