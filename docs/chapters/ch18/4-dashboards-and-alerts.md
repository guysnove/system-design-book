---
title: "Dashboards and alerts"
description: "Chapter 18, lesson 4 of System Design: From Zero to Advanced."
chapter: 18
lesson: 4
---

# Dashboards and alerts

{{where}}

## Dashboards

### Dashboards that help at 3 a.m. { #s27 data-t=1335 }

Dashboards should help a tired engineer at three in the morning. Put the user-facing indicators in the top row: success rate, p99 latency, and traffic. If those are fine, users are fine. Below, one row per dependency: RED for each service, and USE for each resource, like the database and its connection pool.

<div class="slide"><ol><li>Top row: user-facing SLIs — success rate, p99 latency, traffic</li><li>Then each dependency: RED per service, USE per resource</li><li>Show deploys and flag changes as vertical lines on every graph</li><li>Same layout for every service (RED template)</li><li>Fewer, clearer graphs — a dashboard nobody understands is noise</li></ol></div>

Draw deployments and feature flag changes as vertical lines on every graph. The most common cause of an incident is a recent change, and this makes it visible instantly. Use the same layout for every service, so engineers know where to look. And prefer fewer, clearer graphs. A dashboard with 80 unlabelled lines is not observability; it is noise.

### The error budget panel { #s28 data-t=1388 }

One panel deserves a special place on every main dashboard: the error budget. Our objective: 99% of sends under 300 milliseconds over 30 days, with about 300 million sends a month. The budget is 1%: 3 million slow sends. On day 18 of the month, 1.1 million are used: 37%. If we were spending evenly, we would expect 60% by day 18.

<div class="slide sums"><p class="soft">SLO: 99% of sends &lt; 300 ms over 30 days · traffic ≈ 300 million sends</p><p>Budget = 1% = 3 million slow sends</p><p>Used so far this month (day 18): 1.1 million → 37%</p><p class="key">Expected at day 18 if spending evenly: 60% → we are healthy</p></div>

So we are healthy, and the team can keep shipping, as the error budget policy from [Chapter 13](../ch13/index.md) says. One number, understood by engineers and product managers alike.

## Alerting

### Alert on symptoms, not causes { #s29 data-t=1434 }

Now alerts, which decide when to wake a human. Cause-based alerts fire when something internal looks unusual: CPU above 80% on server 14, or one replica restarted. Very often, nothing is wrong for users at all, because [redundancy](../../glossary.md#redundancy){.term} absorbed it. People get woken up for nothing, and learn to ignore alerts.

<div class="slide sides"><div><b>Cause-based alerts</b><small>‘Something internal looks unusual’</small><ul><li>CPU &gt; 80% on server 14</li><li>One replica restarted</li><li>Often nothing is wrong for users → people learn to ignore</li></ul></div><div><b>Symptom-based alerts</b><small>‘Users are being hurt’</small><ul><li>Send success rate &lt; 99.9% for 10 min</li><li>p99 latency &gt; 800 ms</li><li>Every page means real user pain</li></ul></div></div>

Symptom-based alerts fire when users are being hurt: the success rate of sending messages dropped below 99.9% for ten minutes, or p99 latency exceeded 800 milliseconds. Every page means real pain. Causes like high CPU still belong on dashboards, and in tickets for working hours, but should rarely wake anyone.

### SLO burn-rate alerts (runnable) { #s30 data-t=1490 }

The best symptom alerts are based on the error budget from [Chapter 13](../ch13/index.md). Burn rate means how fast you are spending the budget. A burn rate of one spends exactly the whole budget in 30 days. This small program computes it: with an objective of 99.9%, the budget is 0.1% of requests.

```{ .python }
budget = 0.001                        # SLO 99.9% → 0.1% of requests may fail
for window, errors, total in [("last 1 h", 1440, 100_000), ("last 5 min", 140, 8_300)]:
    rate = errors / total
    print(f"{window} error rate {rate:.2%}  burn rate {rate / budget:.1f}x")

# Output:
# last 1 h   error rate 1.44%  burn rate 14.4x
# last 5 min error rate 1.69%  burn rate 16.9x

# Page if burn > 14.4x over 1 h AND over 5 min:
#   14.4x for 1 hour spends 2% of a 30-day budget; the 5-min window
#   confirms it is still happening (so the alert also clears quickly).
```

In the last hour, 1.44% of requests failed: a burn rate of 14.4. In the last five minutes, 16.9. A widely used rule, from Google’s Site Reliability Workbook: page someone if the burn rate is above 14.4, over both one hour and five minutes. 14.4 for one hour spends 2% of the monthly budget, which is serious.

The five-minute window confirms it is still happening, so the alert also stops soon after the problem is fixed. Slower burns, like a burn rate of one over three days, open a ticket instead of waking anyone.

### A complete burn-rate alert policy { #s31 data-t=1561 }

A complete policy usually has several burn rate rules. 14.4 times, over one hour and five minutes, spends 2% of the monthly budget in an hour: page immediately. Six times, over six hours and 30 minutes, spends 5% in six hours: also a page.

<div class="slide wide"><table><thead><tr><th scope="col">Burn rate</th><th scope="col">Long window</th><th scope="col">Short window</th><th scope="col">Budget spent</th><th scope="col">Action</th></tr></thead><tbody><tr><td>14.4×</td><td>1 hour</td><td>5 min</td><td>2% in an hour</td><td>Page now</td></tr><tr><td>6×</td><td>6 hours</td><td>30 min</td><td>5% in 6 hours</td><td>Page</td></tr><tr><td>1×</td><td>3 days</td><td>6 hours</td><td>10% in 3 days</td><td>Ticket for working hours</td></tr></tbody></table></div>

And a burn rate of one, over three days, spends 10%, slowly: open a ticket to fix during working hours. Fast, severe problems wake people; slow leaks get scheduled. This approach replaces dozens of fragile threshold alerts with a few rules tied directly to users.

### Alert fatigue, in numbers { #s32 data-t=1606 }

Bad alerts have a human cost, called alert fatigue. Imagine an on-call week with 70 pages, of which 63 needed no action at all: 90% noise. Each night-time page costs about 45 minutes of sleep and focus. After a few weeks, people start silencing alerts, or ignoring them, and one day, the real alert is missed.

<div class="slide sums"><p class="soft">On-call week: 70 pages; 63 needed no action (90% noise)</p><p>Each page at night costs ~45 min of sleep and focus</p><p>After a few weeks, people silence or ignore alerts → the real one is missed</p><p class="key">Rule: every page must be urgent, actionable, and about user impact</p><p class="key">Review alerts weekly: delete or fix any that fired without action</p></div>

Several famous incidents happened exactly this way. The rule: every page must be urgent, actionable, and about user impact. And review alerts every week: any alert that fired without needing action should be deleted, or fixed. Fewer, better alerts protect both users and engineers.

### Healthy on-call { #s33 data-t=1656 }

On-call should be sustainable. A rotation should have at least six to eight people, with a primary and a backup, so nobody is on call too often. Each shift ends with a clear handover: open issues, recent changes, and known quirks. Track pages per shift.

<div class="slide"><ol><li>Rotation of at least 6-8 people, primary + backup</li><li>Clear handover: open issues, recent changes, quirks</li><li>Pages per shift tracked; &gt; 2 per night is a reliability bug</li><li>Compensate on-call time; protect sleep after night pages</li></ol></div>

More than about two pages a night means the system, or its alerts, have a reliability bug to fix. And treat people well: compensate on-call time, and let someone who was woken at night start late. Burned-out engineers make more mistakes, which causes more incidents.

### Every alert links to a runbook { #s34 data-t=1697 }

Every alert should link to a runbook: a short guide written in calm times. It names the alert, explains the user impact, and links the right dashboard. Then first steps, in order. One: check for a deployment or flag change in the last 30 minutes, and roll it back if there is one, because that fixes most incidents fastest.

```{ .text }
ALERT  ChatSendSLOBurnFast   (burn 14.4x / 1 h and 5 min)
Impact:   users fail to send messages; error budget burning fast
Dashboard: https://grafana.example.com/d/chat-send
First steps:
  1. Check the deploy/flag markers — anything in the last 30 min? → roll back
  2. Errors by region/zone/version → isolated? drain that zone or version
  3. Check dependencies row: Members p99, DB connections, Redis
  4. Still unclear after 15 min → escalate to #chat-incident, page backup
Owner: chat team · Last reviewed: 2026-10-12
```

Two: break errors down by region, zone, and version, to see if the problem is isolated. Three: check the dependencies. Four: if it’s still unclear after 15 minutes, escalate. It names an owner, and the date it was last reviewed. A good runbook turns a three a.m. panic into a checklist.

### Quick check

{{ask 18/4}}
