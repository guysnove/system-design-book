---
title: "Ready for real life"
description: "Chapter 28, lesson 4 of System Design: From Zero to Advanced."
chapter: 28
lesson: 4
---

# Ready for real life

{{where}}

### Telemetry from the first commit { #s29 data-t=1379 }

Observability is built in from the first commit, not added after the first outage. A small middleware wraps every request: it measures the duration, and increments a request counter labeled by route template and status. Note: the route template, like `/chats/{chat_id}/messages`, never the actual chat ID, to avoid the cardinality problem of [Chapter 18](../ch18/index.md).

```{ .python }
@app.middleware("http")
async def telemetry(request, call_next):
    t0 = time.perf_counter()
    response = await call_next(request)
    ms = (time.perf_counter() - t0) * 1000
    REQUESTS.labels(route=request.scope.get('route').path, status=response.status_code).inc()
    LATENCY.labels(route=...).observe(ms)
    log.info("request", route=..., status=response.status_code, ms=round(ms, 1),
             version=settings.version, trace_id=current_trace_id())   # one wide line (Ch 18)
    return response
```

It records latency in a histogram, and writes one wide, structured log line per request, with route, status, duration, version, and trace ID. OpenTelemetry libraries can add tracing automatically. A dozen lines here make the golden signals of [Chapter 18](../ch18/index.md) available for every endpoint, forever.

### Logging in code: do and don’t { #s30 data-t=1433 }

Logging in code, do and don’t. Do write structured fields, one event per line. Do include IDs that connect things: the trace ID, the chat ID, a user pseudonym. And do log decisions, like “rejected: not a member”, which explain behavior later. Don’t log message text, tokens, passwords, or email addresses, as [Chapter 19](../ch19/index.md) insisted.

<div class="slide sides"><div><b>Do</b><ul><li>Structured fields, one event per line</li><li>IDs that connect: trace_id, chat_id, user pseudonym</li><li>Log decisions: ‘rejected: not a member’</li></ul></div><div><b>Don’t</b><ul><li>Message text, tokens, passwords, emails (Ch 19)</li><li>Logs inside tight loops (cost, Ch 18)</li><li>Catch-and-ignore: except: pass</li></ul></div></div>

Don’t log inside tight loops, which drives up the costs we calculated in [Chapter 18](../ch18/index.md). And never catch an error and ignore it silently: an empty `except` clause turns a visible failure into an invisible one.

### Adding a business-level span { #s31 data-t=1479 }

Automatic tracing covers HTTP and database calls. Add a few business-level spans yourself, with the attributes that matter. Here, the `chat.send` span records the chat’s size, the attribute that would have solved [Chapter 18](../ch18/index.md)’s slow messages mystery in minutes, and the message length. When a send is rejected, the span records why.

```{ .python }
def send(self, chat_id, sender, text, client_id):
    with tracer.start_as_current_span("chat.send") as span:
        span.set_attribute("chat.size", self.store.member_count(chat_id))   # Ch 18 lesson
        span.set_attribute("message.length", len(text))
        ...
        if not self.store.is_member(chat_id, sender):
            span.set_attribute("rejected", "not_member")
            raise NotAMember()
```

Now, when someone asks “Why are sends slow for big groups?”, or “Why are messages being rejected?”, the answer is a query, not a code investigation.

### Health endpoints: liveness vs readiness { #s32 data-t=1519 }

Every service exposes health endpoints, connecting to Chapters 13 and 16. Liveness, often `/healthz`, answers: “Is the process alive?” If it fails, the orchestrator restarts the process. So it must not check dependencies: a short database blip would otherwise restart every instance at once, turning a small problem into a big one. Readiness, often `/readyz`, answers: “Should I receive traffic right now?” It checks that configuration is loaded, the database pool is connected, and migrations are applied.

<div class="slide sides"><div><b>/healthz — liveness</b><small>‘Is the process alive?’</small><ul><li>Returns OK if the process can answer</li><li>Failing → orchestrator RESTARTS it</li><li>Never check dependencies here (a DB blip would restart everything)</li></ul></div><div><b>/readyz — readiness</b><small>‘Should I receive traffic now?’</small><ul><li>Checks: config loaded, DB pool connected, migrations applied</li><li>Failing → removed from the load balancer, not restarted</li><li>Also false while starting and while shutting down</li></ul></div></div>

If it fails, the instance is removed from the load balancer, but not restarted. It’s also false while the service is starting, and while it’s shutting down, which leads to graceful shutdown.

### Graceful shutdown during a deploy { #s33 data-t=1574 }

Every deployment from [Chapter 17](../ch17/index.md) stops old instances, so each one must stop gracefully. The orchestrator sends a polite stop signal, SIGTERM. The instance immediately reports not ready, and the load balancer stops sending it new requests. It finishes the requests already in progress, up to a limit, say 20 seconds.

<figure markdown="span">![Stopping politely. The orchestrator asks the chat instance to stop. The instance says that it is not ready any more, so the load balancer sends no new requests. It finishes the open requests, for at most 20 seconds, writes its last logs, closes its connections, and ends. Only if it is still running after that time, it is stopped by force.](../../assets/fig/28-33.webp){ width=1280 height=496 loading=lazy }</figure>

Then it flushes logs and metrics, closes database connections, and commits its queue consumer positions, so no message is processed twice or lost. Finally, it exits cleanly. Only if it’s still running after the grace period is it killed forcefully. Without this, every deployment drops a few requests, small errors that quietly burn the error budget.

### Quick check

{{ask 28/4}}
