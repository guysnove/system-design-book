---
title: "Quiz and practice"
description: "Chapter 18 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 18
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Observability means being able to answer new questions about your system from the data it already emits.
2. Metrics tell you what is wrong and when, traces tell you where, and logs tell you why. Link them all with trace IDs.
3. Measure the golden signals, RED, and USE; alert on user-facing symptoms, using error budget burn rates; and make every page actionable.

!!! warning "People often say"

    **“More dashboards and more alerts mean better observability.”**

    Too many alerts cause fatigue, and too many graphs hide the signal. What helps is fewer alerts based on user symptoms, consistent dashboards, and metrics, traces, and logs linked together so you can move from symptom to cause in minutes.

## Think it through

Try to answer in your own words before you open each answer.

??? question "Average latency is 140 milliseconds, but users still complain. Which number should you look at, and why?"

    The high percentiles, p95 and p99. The average hides a slow tail, and users who make many requests hit that tail regularly.

??? question "Why shouldn’t you put the user ID as a label on a metric?"

    Cardinality. Every user becomes a separate time series, creating millions of series and a huge cost. Per-user detail belongs in logs and traces.

??? question "Your objective is 99.9%. Over the last hour, 1.5% of requests failed. What is the burn rate, and should you page someone?"

    1.5% divided by the 0.1% budget gives a burn rate of 15, above 14.4. Yes, page someone, if the five-minute window confirms it is still happening.

## Check yourself

{{quiz}}

## Practice

Design observability for an online food ordering service. Define three indicators and objectives, for customers and for restaurants. Sketch the top row and one dependency row of the main dashboard. Write one burn rate alert, with the first three steps of its runbook. And decide which fields every structured log line should contain.
