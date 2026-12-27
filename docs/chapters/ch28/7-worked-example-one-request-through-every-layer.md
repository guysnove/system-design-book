---
title: "Worked example: one request through every layer"
description: "Chapter 28, lesson 7 of System Design: From Zero to Advanced."
chapter: 28
lesson: 7
---

# Worked example: one request through every layer

{{where}}

### One request through every layer { #s48 data-t=2280 }

Let’s follow one request through every layer we built. The phone posts a message, with its token and idempotency key. The gateway verifies the token, passes Ada’s user ID inward, and starts a trace. The HTTP layer validates the body and calls the domain’s `send`.

<figure markdown="span">![One message through the files of the code. The phone sends it with a token and a key. The gateway checks who it is: Ada. The file api/http.py calls the ChatService in the domain. That checks the membership and saves the message through the Postgres adapter, with an outbox row, in one transaction. Number 1042 comes back, and the phone gets 201, while a log line, metrics and a trace are written.](../../assets/fig/28-48.webp){ width=1280 height=444 loading=lazy }</figure>

The domain checks membership and the rules, and asks the Postgres adapter to append, which writes the message and its outbox event in one transaction, returning sequence 1042. The API layer returns 201, while the middleware writes one log line, updates metrics, and closes the span.

Every arrow of the whiteboard diagram is now a concrete line of code, with a test.

### The error path, through every layer { #s49 data-t=2333 }

And the error path, which matters just as much. Eve, not a member, requests chat 7’s messages. The gateway verifies her token. The API calls `history`, and the domain raises `NotAMember`. The API layer returns 404, in the standard problem format, with a trace ID, and with no hint that the chat exists.

<figure markdown="span">![A request that is not allowed. Eve asks for the messages of chat c7. The gateway passes on that it is Eve. The domain finds that she is not a member and raises an error. The API answers 404, without a hint that the chat exists. The rejection is written to the log, the metrics and the trace.](../../assets/fig/28-49.webp){ width=1280 height=427 loading=lazy }</figure>

Meanwhile, telemetry records the rejection in logs, metrics, and the trace. If this rejection rate suddenly rose, an alert could reveal someone probing for chats. Errors are designed, tested, and observable, just like successes.

### How the structure pays off: three future changes { #s50 data-t=2378 }

How does the structure pay off? Three future change requests. Switching from Postgres to a managed NoSQL store means writing a new adapter, passing the shared adapter tests, and one line in `main.py`. The domain doesn’t change. Adding “edit message within 15 minutes” touches the domain, for the rule; the API, for the endpoint; and one migration, for an `edited_at` column.

<div class="slide"><table><thead><tr><th scope="col">Change request</th><th scope="col">Files touched</th><th scope="col">Why it’s easy</th></tr></thead><tbody><tr><td>Switch Postgres → a managed NoSQL store</td><td>New adapter + main.py</td><td>Port isolates storage</td></tr><tr><td>Add ‘edit message’ within 15 min</td><td>domain + api + 1 migration</td><td>Rule lives in one place</td></tr><tr><td>Raise max length to 8,000 in one region</td><td>Environment variable</td><td>Config, not code</td></tr></tbody></table></div>

And raising the maximum message length in one region is just an environment variable. When changes are cheap and local, the architecture is working.

### From diagram to production: a realistic first two weeks { #s51 data-t=2421 }

What does a realistic first two weeks look like? Day one: generate the service from the template, and draft and review the contract with the app teams. Days two and three: the domain, the in-memory adapter, and the fast API tests. Days four and five: the Postgres adapter, migrations, adapter contract tests, and the outbox relay.

<div class="slide"><table><thead><tr><th scope="col">Day</th><th scope="col">Milestone</th></tr></thead><tbody><tr><td>1</td><td>Template generated; contract drafted and reviewed with app teams</td></tr><tr><td>2-3</td><td>Domain + in-memory adapter + API tests (fast suite green)</td></tr><tr><td>4-5</td><td>Postgres adapter + migrations + adapter contract tests; outbox relay</td></tr><tr><td>6-7</td><td>Telemetry, probes, graceful shutdown; dashboards and SLO alerts</td></tr><tr><td>8-9</td><td>Load test at 2× peak; security review; runbooks</td></tr><tr><td>10</td><td>Canary to 5% behind a flag → 100%</td></tr></tbody></table></div>

Days six and seven: telemetry, health probes, graceful shutdown, dashboards, and alerts. Days eight and nine: a load test at twice the expected peak, a security review, and runbooks. Day ten: a canary to 5%, behind a flag, then everyone. Notice that operability takes about as long as features. That’s normal, and it’s why the service survives its first year.
