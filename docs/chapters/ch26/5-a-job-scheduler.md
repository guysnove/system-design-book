---
title: "A job scheduler"
description: "Chapter 26, lesson 5 of System Design: From Zero to Advanced."
chapter: 26
lesson: 5
---

# A job scheduler

{{where}}

### Job scheduler: requirements { #s56 data-t=2542 }

Design five: a distributed job scheduler, which runs work at a future time, or on a repeating schedule, reliably. Requirements. The scheduler handles one-off jobs, like remind Ada at nine tomorrow, and recurring jobs, like every night at two. Scale: a hundred million scheduled reminders, with peaks of 50,000 due in the same second, because people love round times, like nine o’clock.

<div class="slide"><table><thead><tr><th scope="col">Requirement</th><th scope="col">Detail</th></tr></thead><tbody><tr><td>One-off and recurring jobs</td><td>‘Remind Ada at 09:00 tomorrow’ · ‘every night at 02:00’</td></tr><tr><td>Scale</td><td>100 M scheduled reminders; peaks of 50,000 due per second (on the hour)</td></tr><tr><td>Timeliness</td><td>Run within ~1s of due time</td></tr><tr><td>Reliability</td><td>Never lose a job; run each effectively once, even if workers crash</td></tr><tr><td>Visibility</td><td>Status, retries, history; cancel and edit</td></tr></tbody></table></div>

Jobs should run within about a second of their due time. A job must never be lost, and should run effectively once, even when workers crash. And operators need visibility: status, retries, history, and the ability to cancel or edit jobs.

### Job scheduler: architecture { #s57 data-t=2586 }

The architecture. The scheduler API stores jobs in a jobs table, with the due time, status, and payload, partitioned by due time, so finding what’s due now never scans a hundred million rows. Dispatchers repeatedly ask: which jobs are due now? They claim each job with a lease, an atomic conditional update, so two dispatchers never claim the same job, and put it on a ready queue.

<figure markdown="span">![Picture: Job scheduler: architecture. It shows: Leader election or partition ownership avoids duplicate dispatch (Ch 14); Dispatchers; find due jobs, claim with lease; due now?; Scheduler API; create / cancel; Jobs table; partitioned by due time; done; Executors; Ready queue; run, then mark done](../../assets/fig/26-57.webp){ width=1280 height=599 loading=lazy }</figure>

To spread load, each dispatcher can own a set of partitions, assigned through the coordination tools of [Chapter 14](../ch14/index.md). Executors take jobs from the queue, run them, and mark them done. Separating finding due jobs from running them lets each scale independently: dispatchers are light; executors do the real work.

### Job scheduler: finding due jobs quickly { #s58 data-t=2643 }

With a hundred million jobs, how do dispatchers find the due ones quickly? Group jobs into time buckets: every job due during the minute 9:00 goes in bucket 09:00, the next minute in bucket 09:01, and so on. In a database, that’s partitioning by due time; in Redis, a sorted set per bucket, scored by due time.

<figure markdown="span">![Picture: Job scheduler: finding due jobs quickly. It shows: Bucket 09:00; Bucket 09:01; Bucket 09:02; jobs due 09:00:00-09:00:59; now; Dispatcher; reads only the current bucket; Like a calendar: look at today’s page, not the whole book](../../assets/fig/26-58.webp){ width=1280 height=724 loading=lazy }</figure>

A dispatcher reads only the current bucket, like looking at today’s page of a calendar instead of the whole book. Buckets can be split across dispatchers for parallelism, and old, completed buckets can be dropped cheaply.

### Cancelling and editing scheduled jobs { #s59 data-t=2686 }

Users change their minds. Ada moves her reminder from nine to ten. Update the job row with a version check, the optimistic concurrency of [Chapter 14](../ch14/index.md), so an edit and a claim can’t silently conflict. If the job is already running, it may be too late, or a cancel flag can be set, which the executor checks.

<div class="slide"><p class="intro">Ada changes her reminder from 09:00 to 10:00:</p><ol><li>Update the job row with a version check (optimistic, Ch 14)</li><li>If already claimed (RUNNING): too late — or cancel via a flag the executor checks</li><li>Move it to the 10:00 bucket atomically</li><li>Executors re-check ‘still wanted?’ just before acting</li></ol></div>

The job moves to the ten o’clock bucket atomically. And as a final safety net, executors re-check that the job is still wanted just before acting. Users forgive a slightly late reminder; they don’t forgive one they cancelled.

### Claiming jobs with leases (runnable) { #s60 data-t=2730 }

Here’s the heart of it, as a runnable SQLite program. A worker claims a job with one conditional update: set it running, with this owner, a lease 30 seconds long, and one more attempt, but only if it’s pending, or its previous lease expired. Exactly the leases from [Chapter 14](../ch14/index.md). The real output.

```{ .sql }
UPDATE jobs SET status='RUNNING', owner=?, lease_until=now+30, attempts=attempts+1
WHERE id=? AND (status='PENDING' OR lease_until < now)      -- atomic claim

# Output:
# t=100  A claims 1          t=100  B claims 2
# t=105  B finished job 2;   A crashes while running job 1 ...
# t=120  C claims None (job 1 lease still valid until 130 -> nothing)
# t=131  C claims 1 (lease expired -> retried)
# t=140  C finished job 1    t=200  B claims 3
#   job (1, 'DONE', 'C', 2)  job (2, 'DONE', 'B', 1)  job (3, 'RUNNING', 'B', 1)
```

At time 100, worker A claims job one, and B claims job two. B finishes. A crashes while running job one. At 120, worker C finds nothing to claim, because A’s lease is still valid until 130. At 131, the lease has expired, so C claims job one: an automatic retry, on its second attempt.

C finishes, and at 200, B claims job three when it becomes due. No job was lost, despite a crash. But notice: if A had been slow rather than dead, job one might run twice. So jobs must be idempotent, or use fencing tokens.

### Job scheduler: “exactly once” in practice { #s61 data-t=2799 }

Can a scheduler run a job exactly once? As we learned in [Chapter 20](../ch20/index.md), the network only offers at least once. So we combine at-least-once execution with idempotent jobs. Every run gets an ID, like job one at nine o’clock on November third.

<div class="slide"><p class="intro">At-least-once execution + idempotent jobs = effectively once (Ch 20):</p><ol><li>Give every run an ID: job 1 @ 2026-11-03T09:00</li><li>The job’s effect uses it as an idempotency key (e.g. ‘send reminder r-981@09:00’)</li><li>Fencing token = lease version: stale workers’ writes rejected (Ch 14)</li><li>Record completion and side effects in one transaction (outbox, Ch 9)</li></ol></div>

The job’s effect uses it as an idempotency key, so sending reminder 981 at nine o’clock twice still sends one message. The lease’s version number acts as a fencing token, so a slow, stale worker’s writes are rejected, from [Chapter 14](../ch14/index.md).

And recording completion together with its side effects, in one transaction, using the outbox of [Chapter 9](../ch09/index.md), prevents a job from completing without its events. Exactly once is something we build, not something we’re given.

### Monitoring the scheduler { #s62 data-t=2857 }

Monitoring the scheduler. The key metric is schedule lag: how late jobs actually start compared with their due time, at p50 and p99, alerting above five seconds at p99. Due but unclaimed jobs show a backlog building in the current bucket. A spike in retries and expired leases reveals crashing or slow executors.

<div class="slide"><table><thead><tr><th scope="col">Metric</th><th scope="col">Meaning</th><th scope="col">Alert</th></tr></thead><tbody><tr><td>Schedule lag</td><td>Actual start − due time (p50, p99)</td><td>p99 &gt; 5 s</td></tr><tr><td>Due-but-unclaimed jobs</td><td>Backlog in the current bucket</td><td>Growing for 2 min</td></tr><tr><td>Retries and expired leases</td><td>Crashing or slow executors</td><td>Spike</td></tr><tr><td>Dead-lettered jobs</td><td>Jobs that kept failing</td><td>Any, for critical types</td></tr></tbody></table></div>

And dead-lettered jobs, jobs that kept failing, alert immediately for critical types like billing. A scheduler fails quietly: nothing errors, things just happen late, so lag must be measured explicitly.

### Job scheduler: deep dive: the 9:00 thundering herd { #s63 data-t=2901 }

A deep dive: the nine o’clock thundering herd. Suppose 5 million reminders are set for exactly nine. At 50,000 per second, the last one runs a minute and 40 seconds late. Three remedies. First, prepare early: dispatchers load jobs due in the next minute into the ready queue in advance, so executors start immediately at nine.

<div class="slide sums"><p class="soft">5 M reminders set for exactly 09:00</p><p>At 50,000/s, the last one runs at 09:01:40</p><p>Option 1: pre-load jobs due in the next minute into the ready queue early</p><p>Option 2: add jitter where users don’t care (09:00 ± 2 min for ‘morning digest’)</p><p class="key">Option 3: scale executors on a schedule before known peaks (Ch 16)</p></div>

Second, add jitter where users won’t care: a morning digest can go anywhere between 8:58 and 9:02. Third, scale executors on a schedule, ahead of known peaks, rather than waiting for autoscaling to notice, as [Chapter 16](../ch16/index.md) showed. And jobs that must be on time, like medication reminders, get priority over digests.

### Job scheduler: failure modes { #s64 data-t=2956 }

Failure modes. An executor crashing mid-job leaves it stuck running, until the lease expires and it’s retried. An executor that’s slow, not dead, may cause a job to run twice: defended by idempotency and fencing. If a dispatcher goes down, nothing is dispatched, so several dispatchers own partitions, with failover.

<div class="slide"><table><thead><tr><th scope="col">Failure</th><th scope="col">Effect</th><th scope="col">Defense</th></tr></thead><tbody><tr><td>Executor crashes mid-job</td><td>Job stuck RUNNING</td><td>Lease expiry → retry</td></tr><tr><td>Executor slow, not dead</td><td>Job runs twice</td><td>Idempotency + fencing</td></tr><tr><td>Dispatcher down</td><td>Nothing dispatched</td><td>Several dispatchers own partitions; failover</td></tr><tr><td>Clock skew between machines</td><td>Jobs early or late</td><td>Use DB/coordinator time, not each worker’s</td></tr><tr><td>Poison job crashes every executor</td><td>Retry storm</td><td>Max attempts → dead letter</td></tr></tbody></table></div>

Clock skew between machines makes jobs early or late, so use the database’s or coordinator’s time, not each worker’s clock, as [Chapter 14](../ch14/index.md) warned. And a poison job that crashes every executor would cause a retry storm, so cap attempts and dead-letter it.

### Recurring jobs and time zones { #s65 data-t=3004 }

Recurring jobs bring their own traps. Store the rule, a cron expression plus a time zone, not hundreds of future rows. After each run, compute and insert only the next occurrence. Time zones and daylight saving time: in spring, 2:30 in the morning may not exist on the day clocks jump forward; in autumn, it happens twice.

<div class="slide"><p class="intro">‘Every day at 09:00 Ada’s time’</p><ol><li>Store the rule (cron + time zone), not 365 future rows</li><li>After each run, compute and insert the NEXT occurrence</li><li>Daylight saving: 02:30 may not exist (spring) or happen twice (autumn) — define the behavior</li><li>Missed runs during an outage: run once now, run all, or skip? Make it a per-job policy</li></ol></div>

Define what the scheduler does in both cases, and test it. And if the scheduler was down during an outage, what about missed runs? Run once now, run every missed occurrence, or skip? It depends on the job: a nightly report runs once; a billing job may need every run; a reminder from yesterday is useless.

Make it a per-job policy, like the catch up setting of Airflow in [Chapter 23](../ch23/index.md).

### Job scheduler: build or use? { #s66 data-t=3061 }

Should you build a scheduler? Cron on one server is fine for tiny internal scripts, but it’s a single point of failure, with no history. Kubernetes cron jobs handle recurring batch work well. Cloud schedulers, combined with queues, provide managed, reliable recurring triggers. Workflow engines, like Temporal and Airflow, handle long, multi-step workflows with retries and history, at some operational weight.

<div class="slide"><table><thead><tr><th scope="col">Tool</th><th scope="col">Good for</th><th scope="col">Limits</th></tr></thead><tbody><tr><td>Cron on one server</td><td>Tiny internal scripts</td><td>Single point of failure; no history</td></tr><tr><td>Kubernetes CronJobs</td><td>Recurring batch jobs</td><td>Not for millions of user reminders</td></tr><tr><td>Cloud schedulers + queues</td><td>Managed, reliable recurring triggers</td><td>Per-job pricing; limits</td></tr><tr><td>Workflow engines (Temporal, Airflow)</td><td>Long multi-step workflows, retries</td><td>Operational weight</td></tr><tr><td>Custom (this design)</td><td>100 M user-facing reminders</td><td>You own all edge cases</td></tr></tbody></table></div>

And a custom design, like ours, is justified when you have a hundred million user-facing reminders, with tight timing. As always: use the simplest tool that meets the requirements.

### Quick check

{{ask 26/5}}
