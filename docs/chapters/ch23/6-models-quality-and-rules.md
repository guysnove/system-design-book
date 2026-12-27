---
title: "Models, quality and rules"
description: "Chapter 23, lesson 6 of System Design: From Zero to Advanced."
chapter: 23
lesson: 6
---

# Models, quality and rules

{{where}}

### Modelling for analysis: the star schema { #s43 data-t=2157 }

How should analytical tables be designed? A classic, still widely used approach is the star schema, from Ralph Kimball’s work on data warehousing. At the center, a fact table records events: one row per message, with keys and numeric measures, like size or delivery time.

<figure markdown="span">![Picture: Modelling for analysis: the star schema. It shows: dim\_user; dim\_date; age band, plan, signup date; day, week, holiday?; fact\_messages; one row per message: keys + measures; dim\_device; dim\_country; name, region; OS, app version](../../assets/fig/23-43.webp){ width=1280 height=706 loading=lazy }</figure>

Around it, dimension tables describe the context: users, with their plan and signup date; dates, with weeks and holidays; countries, with regions; and devices, with operating system and app version. Analysts can ask: messages per region, per week, by app version, with simple joins. Unlike OLTP design in [Chapter 6](../ch06/index.md), analytics favors some duplication, denormalization, for easy, fast queries.

### When dimensions change: slowly changing dimensions { #s44 data-t=2212 }

Dimensions change. User 981 lived in Brazil, then moved to Portugal on November second. If we simply overwrite the country, last year’s Brazilian messages suddenly count as Portuguese, and history changes. The usual fix, called a type two slowly changing dimension, keeps both versions, each valid for a period. Facts point to the version that was valid when they happened.

<div class="slide wide"><table><thead><tr><th scope="col">user_key</th><th scope="col">user_id</th><th scope="col">country</th><th scope="col">valid_from</th><th scope="col">valid_to</th></tr></thead><tbody><tr><td>1</td><td>u_981</td><td>BR</td><td>2025-01-10</td><td>2026-11-01</td></tr><tr><td>2</td><td>u_981</td><td>PT</td><td>2026-11-02</td><td>co (current)</td></tr></tbody></table></div>

Old reports stay stable, and new ones are correct. The CDC changelog we saw earlier provides exactly the change history this needs.

### One definition per metric { #s45 data-t=2255 }

Many data arguments are really definition arguments. Daily active users: does that mean opened the app, or sent a message? Are test accounts excluded? Which time zone defines a day? Two dashboards with different answers destroy trust.

<div class="slide"><p class="intro">‘Daily active users’ — but which?</p><ol><li>Opened the app? Sent a message? Excluding test accounts? Which time zone?</li><li>Define each metric once, in code, in a metrics (semantic) layer</li><li>Dashboards, notebooks, and APIs all use that definition</li><li>Changes are versioned and announced, like any API</li></ol></div>

So mature teams define each metric once, in code, in a metrics layer, sometimes called a semantic layer, and every dashboard, notebook, and API uses that definition. Changing a definition is versioned and announced, like changing an API.

### Data quality checks { #s46 data-t=2296 }

Data quality checks catch problems before they reach decision makers. Freshness: yesterday’s data should exist by six in the morning, or the data on-call is alerted. Volume: the row count should be within 30% of the same weekday last week; a sudden drop usually means a broken source, not a sudden drop in users. Uniqueness: every message ID appears once in silver.

<div class="slide"><table><thead><tr><th scope="col">Check</th><th scope="col">Example rule</th><th scope="col">On failure</th></tr></thead><tbody><tr><td>Freshness</td><td>Yesterday’s partition exists by 06:00</td><td>Alert data on-call</td></tr><tr><td>Volume</td><td>Row count within ± 30% of the same weekday last week</td><td>Block publish</td></tr><tr><td>Uniqueness</td><td>message_id is unique in silver</td><td>Block publish</td></tr><tr><td>Validity</td><td>country is a valid ISO code; time not in the future</td><td>Quarantine rows</td></tr><tr><td>Consistency</td><td>Gold total = silver total</td><td>Block publish</td></tr></tbody></table></div>

Validity: countries are valid codes, and times aren’t in the future, otherwise quarantine those rows. Consistency: totals in gold match totals in silver. Tools like dbt tests and Great Expectations express these rules as code. A wrong number on a dashboard is worse than a missing one, because people act on it.

### Data observability: a broken source, caught { #s47 data-t=2351 }

Data observability applies [Chapter 18](../ch18/index.md) to pipelines. On Monday, app opened events total 41 million; usual Mondays are about 120 million. The volume check blocks publishing, and pages the data on-call. Slicing by app version shows that the missing events all come from Android version 8.3, released on Sunday. The cause: the event was renamed to app open, without a contract change.

<div class="slide sums"><p class="soft">Monday’s app_opened events: 41 M (usual Mondays: 118-125 M)</p><p>Volume check: -66% vs same weekday → block publish, page data on-call</p><p>Lineage: all from Android 8.3.0, released Sunday</p><p class="key">Cause: event renamed to ‘app_open’ without a contract change</p><p class="key">Without the check: dashboards would show a 66% collapse in usage</p></div>

Without the check, every dashboard would have shown a 66% collapse in usage, and perhaps triggered panicked decisions. Instead, the mapping is fixed, the day is backfilled, and the contract process is tightened.

### Data contracts, lineage, and catalogs { #s48 data-t=2400 }

As more teams depend on data, three practices keep it trustworthy. A data contract is a promise from a producing team about the schema and meaning of its events, with breaking changes released as new versions, exactly like API versioning in [Chapter 5](../ch05/index.md). Many pipeline breakages come from a renamed field nobody announced.

<div class="slide sides"><div><b>Data contract</b><ul><li>Producer team promises a schema and meaning for its events</li><li>Breaking change → new version, like an API (Ch 5)</li></ul></div><div><b>Lineage</b><ul><li>Which tables and jobs feed this dashboard?</li><li>Impact analysis before changing a column</li></ul></div><div><b>Catalog</b><ul><li>Searchable list of datasets, owners, descriptions</li><li>‘Where is the official DAU number?’</li></ul></div></div>

Lineage tracks which tables and jobs feed each dashboard, so before changing a column, you can see everything that would break. And a catalog is a searchable list of datasets, with owners and descriptions, answering questions like: where is the official daily active users number? Without these, a company ends up with five different answers to the same question.

### Who owns the data? Central team vs data mesh { #s49 data-t=2454 }

Who owns all this? Traditionally, a central data team builds every pipeline. Tools and standards are consistent, but the team becomes a bottleneck as the company grows, and sits far from the people who understand what each source really means.

<div class="slide sides"><div><b>Central data team</b><small>One team builds all pipelines</small><ul><li>Consistent tools and standards</li><li>Becomes a bottleneck as the company grows</li><li>Far from the source’s meaning</li></ul></div><div><b>Data mesh</b><small>Domain teams own their data as products</small><ul><li>Chat team publishes a ‘messages’ data product</li><li>Platform team provides paved-road tools</li><li>Needs strong standards, contracts, catalog</li></ul></div></div>

Data mesh, an idea popularized by Zhamak Dehghani, gives ownership to domain teams: the chat team publishes a messages data product, with a contract, documentation, and quality checks, just like it publishes an API. A platform team provides the paved road of tools, as in [Chapter 17](../ch17/index.md). It works only with strong standards, contracts, and a good catalog.

### Closing the loop: data back into products { #s50 data-t=2503 }

Data platforms don’t only feed dashboards. Insights flow back into products. Suppose a gold table identifies users at risk of leaving. Reverse ETL tools, and feature pipelines, copy such results out of the warehouse. Into customer relationship and support tools, so the support team can reach out, and into product services, for recommendations, or abuse limits.

<figure markdown="span">![Picture: Closing the loop: data back into products. It shows: EXTERNAL; CRM, support tools; Reverse ETL / feature pipelines; Gold tables; users at risk of; Product services; recommendations, limits](../../assets/fig/23-50.webp){ width=1280 height=561 loading=lazy }</figure>

Now the data platform is part of the product, so its freshness and quality need the same reliability standards as any production service. Machine learning, our next chapter, is the biggest example of this loop.

### Privacy in the data platform { #s51 data-t=2549 }

The data platform copies data from everywhere, so privacy needs special care. Minimize: analytics rarely needs names, email addresses, or message text. Count messages; don’t copy their content. Replace user IDs with pseudonyms in most tables, and keep raw personal data in a few tables with strict access. Deletion requests must reach every layer, bronze, silver, gold, and backups.

<div class="slide"><p class="intro">Analytics copies personal data widely — design for it (Ch 19):</p><ol><li>Minimize: analytics rarely needs names, emails, message text</li><li>Pseudonymize user IDs; restrict raw PII to a few tables with strict access</li><li>Deletion requests must reach bronze, silver, gold, and backups (or use crypto-shredding)</li><li>Aggregate with minimum group sizes (no ‘count = 1’ rows that identify a person)</li></ol></div>

Crypto-shredding, deleting a user’s encryption key, from [Chapter 15](../ch15/index.md), helps with append-only data. And published aggregates should have minimum group sizes, so a table showing one user in one small town on one day doesn’t identify a person.

### Quick check

{{ask 23/6}}
