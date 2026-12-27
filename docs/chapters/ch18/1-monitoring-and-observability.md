---
title: "Monitoring and observability"
description: "Chapter 18, lesson 1 of System Design: From Zero to Advanced."
chapter: 18
lesson: 1
---

# Monitoring and observability

{{where}}

### Monitoring vs observability { #s4 data-t=163 }

Two words, often mixed up. Monitoring means watching for problems you predicted in advance: alert if CPU goes above 90%, or if the disk is almost full. It answers known questions, like a car’s dashboard warning lights. Observability means being able to understand problems you did not predict.

<div class="slide sides"><div><b>Monitoring</b><small>Watching for problems you predicted</small><ul><li>‘Alert if CPU &gt; 90%’</li><li>Answers known questions</li><li>Like a car’s warning lights</li></ul></div><div><b>Observability</b><small>Understanding problems you did NOT predict</small><ul><li>‘Why are messages slow only for big group chats on Android?’</li><li>Lets you ask new questions without new code</li><li>Like a mechanic’s diagnostic computer</li></ul></div></div>

For example: “Why are messages slow, but only for large group chats, on Android, since six o’clock?” A system is observable if you can answer new questions like that from the data it already produces, without adding new code and redeploying. Like a mechanic’s diagnostic computer, which can examine anything in the engine. Monitoring is part of observability. In complex systems, most serious problems are ones nobody predicted.

### The three pillars { #s5 data-t=220 }

Observability rests on three kinds of data, often called the three pillars. Metrics are numbers measured over time: requests per second, error percentage, p99 latency. They are cheap to store and fast to query, perfect for dashboards and alerts. They tell you that something is wrong.

<div class="slide sides"><div><b>Metrics</b><ul><li>Numbers over time: requests/s, error %, p99 latency</li><li>Cheap, fast, great for dashboards and alerts — ‘something is wrong’</li></ul></div><div><b>Logs</b><ul><li>Timestamped records of events, with details</li><li>Rich context — ‘what exactly happened to this request’</li></ul></div><div><b>Traces</b><ul><li>The path of one request across services, with timings</li><li>‘Where did the time go?’</li></ul></div></div>

Logs are timestamped records of individual events, with details: this user’s request failed, with this error message. They give rich context about what exactly happened. Traces follow one request across all the services it touches, with the time spent in each. They answer: where did the time go? In an investigation, you typically use all three in order: metrics to notice and narrow down, traces to find where, and logs to find exactly why.

### An analogy: the doctor { #s6 data-t=277 }

An analogy: a doctor examining a patient. First, vital signs: temperature, pulse, blood pressure. Quick numbers that say whether something is wrong. Those are metrics. Then the history: ate shellfish at seven, rash at nine. Detailed events in time order. Those are logs. And if needed, a scan that follows the path through the body, showing exactly where a blockage is.

<div class="slide sides"><div><b>Vital signs = metrics</b><ul><li>Temperature, pulse, blood pressure</li><li>Quick numbers: is something wrong?</li></ul></div><div><b>Medical history = logs</b><ul><li>‘Ate shellfish at 7 pm, rash at 9 pm’</li><li>Detailed events in time order</li></ul></div><div><b>Scan = trace</b><ul><li>Follows the path through the body</li><li>Shows exactly where the blockage is</li></ul></div></div>

That is a trace. A good doctor uses all three, in that order. So does a good engineer.

### Quick check

{{ask 18/1}}
