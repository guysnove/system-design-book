---
title: "18. Observability"
description: "Chapter 18 of System Design: From Zero to Advanced."
chapter: 18
---

# 18. Observability

{{chapter_header}}

A system with 20 services, three databases, and a million users is far too large to understand by reading its code. When something goes wrong, we need the system to tell us what is happening inside it. That ability is called [observability](../../glossary.md#observability){.term}, and in this chapter we learn how to build it in.
{ .lead }

### “The app is slow”: but where? { #s1 data-t=26 }

At nine in the evening, complaints arrive: “Sending a message takes forever.” The on-call engineer looks at the system. A request passes through a gateway, the chat service, the members service, a database, and the push service. Every server is up. No errors in the obvious places. So where is the time going? Is it the network, the database, a slow deployment, one unlucky server, or one unlucky group of users? Without the right information, the engineer can only guess, restart things, and hope.

<figure markdown="span">![Users say that messages take forever. Their requests go to the gateway, then to chat, which calls push and members, and members calls Postgres. Which part is slow? There is a question mark.](../../assets/fig/18-01.webp){ width=1280 height=525 loading=lazy }</figure>

By the end of this chapter, you will be able to find the cause of this problem in minutes, using [metrics](../../glossary.md#metric){.term}, [logs](../../glossary.md#log){.term}, and [traces](../../glossary.md#trace){.term}, and you will know how to design alerts that wake people only when users are really affected.

## By the end of this chapter you can

- Explain the difference between monitoring and observability.
- Use the three pillars: metrics, logs, and traces, and know what each one is good for.
- Choose what to measure, using three proven checklists: the four [golden signals](../../glossary.md#golden-signals){.term}, RED, and USE.
- Design dashboards and alerts that matter, including alerts based on [error budget](../../glossary.md#error-budget){.term} [burn rate](../../glossary.md#burn-rate){.term}.
- Investigate an incident from the first symptom to the root cause.

The worked example solves the slow messages mystery, step by step.

### Words you will meet in this chapter { #s3 data-t=123 }

A few words first. Telemetry is the data a system sends about itself: metrics, logs, and traces. Instrumentation is the code that produces it. A time series is a sequence of numbers over time, like requests per second, measured every few seconds. A span is one timed step, and a trace is all the steps of one request.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Telemetry</td><td>Data a system sends about itself: metrics, logs, traces</td></tr><tr><td>Instrumentation</td><td>Code that produces telemetry</td></tr><tr><td>Time series</td><td>A sequence of numbers over time, e.g. requests per second</td></tr><tr><td>Span / trace</td><td>One timed step / all steps of one request</td></tr><tr><td>Page</td><td>An alert that wakes a person up</td></tr><tr><td>On-call</td><td>The person responsible for responding right now</td></tr></tbody></table></div>

A page is an alert that wakes a person up, named after old pagers. And on-call is the person responsible for responding right now. You’ll meet all of these in this chapter.

{{lessons}}
