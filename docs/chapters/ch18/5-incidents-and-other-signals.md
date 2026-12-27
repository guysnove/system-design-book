---
title: "Incidents and other signals"
description: "Chapter 18, lesson 5 of System Design: From Zero to Advanced."
chapter: 18
lesson: 5
---

# Incidents and other signals

{{where}}

## Incidents

### The life of an incident { #s35 data-t=1746 }

Observability serves the whole life of an incident. Detect: notice user impact quickly, using alerts and synthetic tests. Triage: how bad is it, and who is affected? Declare a severity, and assign an incident commander to coordinate. Mitigate: stop the pain first, before understanding it fully. Roll back, shift traffic away from a bad zone, or shed load.

<div class="slide"><table><thead><tr><th scope="col">Phase</th><th scope="col">Goal</th><th scope="col">Key metric</th></tr></thead><tbody><tr><td>Detect</td><td>Notice user impact quickly (alerts, synthetic tests)</td><td>Time to detect</td></tr><tr><td>Triage</td><td>How bad? Who’s affected? Declare severity, assign a commander</td><td>Time to engage</td></tr><tr><td>Mitigate</td><td>Stop the pain first: roll back, shift traffic, shed load</td><td>Time to mitigate</td></tr><tr><td>Resolve</td><td>Fix the underlying cause properly</td><td>Time to resolve</td></tr><tr><td>Learn</td><td>Blameless postmortem, action items (Ch 13)</td><td>Repeat incidents ↓</td></tr></tbody></table></div>

Mitigation is not the same as fixing; it buys time. Resolve: fix the underlying cause properly. And learn, with a blameless postmortem, as in [Chapter 13](../ch13/index.md). Each phase has a time you can measure and improve. The DORA metric time to restore is mostly detect plus triage plus mitigate.

### Severity levels { #s36 data-t=1797 }

Teams agree on severity levels in advance, so nobody debates during the incident. Severity one: messages fail for most users, or data could be lost. Everyone needed joins, an incident commander coordinates, a public status page is updated, and executives are informed. Severity two: a major feature is broken or very slow for many users.

<div class="slide"><table><thead><tr><th scope="col">Severity</th><th scope="col">Example</th><th scope="col">Response</th></tr></thead><tbody><tr><td>SEV-1</td><td>Messages fail for most users; data loss risk</td><td>All hands, commander, status page, exec updates</td></tr><tr><td>SEV-2</td><td>A major feature broken or very slow for many users</td><td>On-call + team, status page</td></tr><tr><td>SEV-3</td><td>Minor feature degraded; workaround exists</td><td>On-call, working hours</td></tr><tr><td>SEV-4</td><td>Cosmetic or internal-only issue</td><td>Ticket</td></tr></tbody></table></div>

Severity three: a minor feature is degraded, and a workaround exists, so it can wait for working hours. Severity four: a cosmetic or internal issue, just a ticket. Our slow messages incident was a severity two.

### Incident roles and communication { #s37 data-t=1844 }

In larger incidents, people take roles, borrowed from emergency services. The incident commander coordinates, makes decisions, and keeps a timeline. Importantly, the commander does not debug; they keep the big picture. Fixers investigate and apply mitigations, announcing what they are about to do, so two people don’t roll back and deploy at the same moment.

<div class="slide sides"><div><b>Incident commander</b><ul><li>Coordinates, decides, keeps the timeline</li><li>Does NOT debug — keeps the big picture</li></ul></div><div><b>Operations / fixers</b><ul><li>Investigate and apply mitigations</li><li>Say what they’re doing before doing it</li></ul></div><div><b>Communications</b><ul><li>Status page + support team every 30 min</li><li>‘We’re investigating slow message sending’</li></ul></div></div>

And a communications lead updates the status page and the support team regularly, perhaps every 30 minutes, in plain language: “We are investigating slow message sending.” Users forgive outages more easily than silence.

### A good status page update { #s38 data-t=1889 }

Here is a good status page update. The first entry, at 21:10, says that the team is investigating, that some users may see slow message sending, especially in large group chats, and that messages are not lost. That last sentence matters: it answers users’ biggest fear. The second, at 21:20, says that the cause is found, the fix is applied, and the team is monitoring.

```{ .text }
21:10  Investigating — Some users may see slow message sending,
       especially in large group chats. Messages are not lost.
21:20  Identified — We found the cause and applied a fix. Sending
       speed is back to normal. We are monitoring.
22:05  Resolved — Message sending was slow between 20:41 and 21:15
       for users in groups with more than 500 members. No messages
       were lost. We've added safeguards to prevent this happening again.
```

And the last, at 22:05, says that the problem is resolved, with the exact time range, who was affected, reassurance that no messages were lost, and a promise of safeguards. Plain language, no blame, no jargon.

## Beyond the three pillars

### More signals: profiles, real users, events { #s39 data-t=1930 }

Beyond the three pillars, three more signals are valuable. Continuous profiling records which functions use the CPU and memory, all the time, in production, at low cost. It answers questions like: why did CPU rise 20% after this release? Perhaps JSON encoding now uses 30% of it.

<div class="slide sides"><div><b>Continuous profiling</b><ul><li>Which functions use the CPU and memory, all the time, in production</li><li>‘JSON encoding uses 30% of CPU’</li></ul></div><div><b>Real user monitoring</b><ul><li>Timings measured in users’ browsers and phones</li><li>The latency users actually feel, including the network</li></ul></div><div><b>Change events</b><ul><li>Deploys, flag flips, config and infra changes</li><li>The first suspects in most incidents</li></ul></div></div>

Real user monitoring measures timings inside users’ browsers and phones: the latency users actually feel, including their mobile network, which server metrics never see. And change events: every deployment, feature flag flip, configuration change, and infrastructure change, recorded with a timestamp and an author. They are the first suspects in most incidents.

### Real user monitoring vs synthetic tests { #s40 data-t=1985 }

Two ways to see what users experience. Real user monitoring measures on real devices, with slow phones and bad networks: the true experience. But it only produces data when users are active, and it is noisy.

<div class="slide sides"><div><b>Real user monitoring (RUM)</b><small>Measured on real devices</small><ul><li>True experience: slow phones, bad networks</li><li>Only when users are active</li><li>Huge variety, noisy</li></ul></div><div><b>Synthetic tests</b><small>A robot repeats a script (Ch 17)</small><ul><li>Constant signal, even at 4 a.m.</li><li>Same steps every time → easy to compare</li><li>Doesn’t capture real variety</li></ul></div></div>

Synthetic tests, which we met in [Chapter 17](../ch17/index.md), run a robot through the same script every minute: a constant signal, even at four in the morning, easy to compare over time. But they don’t capture the real variety of users. Use both: synthetic tests to detect problems quickly, and real user data to understand their true impact.

### The tool landscape { #s41 data-t=2029 }

A quick tour of tools. For instrumentation, OpenTelemetry is the open standard: your code emits metrics, logs, and traces once, and you can send them to any backend. That protects you from lock-in. For metrics, Prometheus is the most common open source system, with managed options like Datadog and Grafana Cloud. For logs, Elasticsearch, OpenSearch, or Loki.

<div class="slide"><table><thead><tr><th scope="col">Need</th><th scope="col">Open source</th><th scope="col">Managed / commercial</th></tr></thead><tbody><tr><td>Instrumentation standard</td><td>OpenTelemetry (SDKs + collector)</td><td>— (all vendors accept it)</td></tr><tr><td>Metrics</td><td>Prometheus, Grafana Mimir</td><td>Datadog, Grafana Cloud, CloudWatch</td></tr><tr><td>Logs</td><td>Elasticsearch / OpenSearch, Grafana Loki</td><td>Datadog, Splunk, Cloud Logging</td></tr><tr><td>Traces</td><td>Jaeger, Grafana Tempo</td><td>Datadog, Honeycomb, Lightstep</td></tr><tr><td>Dashboards / alerts</td><td>Grafana, Alertmanager</td><td>PagerDuty, Opsgenie (paging)</td></tr></tbody></table></div>

For traces, Jaeger or Tempo, or commercial tools like Honeycomb. Grafana draws dashboards, and paging services like PagerDuty wake the right person. The tools change; the concepts in this chapter don’t.

### How long to keep what { #s42 data-t=2075 }

Retention is a design decision. Metrics are cheap: keep 15 days at full detail, then downsample to five-minute points and keep 13 months, enough to compare this year’s peak with last year’s. Logs: 7 to 30 days searchable, and archived longer. Traces are mostly useful for recent debugging, so 7 to 14 days.

<div class="slide wide"><table><thead><tr><th scope="col">Data</th><th scope="col">High detail</th><th scope="col">Downsampled / archived</th><th scope="col">Why</th></tr></thead><tbody><tr><td>Metrics</td><td>15 days at 15 s</td><td>13 months at 5 min</td><td>Capacity planning, year-on-year</td></tr><tr><td>Logs</td><td>7-30 days searchable</td><td>1 year+ in archive</td><td>Debugging; audits</td></tr><tr><td>Traces</td><td>7–14 days (sampled)</td><td></td><td>Recent debugging only</td></tr><tr><td>Audit / security logs</td><td>1 year searchable</td><td>Years (as law requires)</td><td>Compliance, investigations</td></tr></tbody></table></div>

And audit and security logs follow legal requirements, often years. Writing this table down early prevents both nasty surprises in the bill, and missing data during an investigation.

### Quick check

{{ask 18/5}}
