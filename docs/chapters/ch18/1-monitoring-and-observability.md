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

Why are messages slow, but only for large group chats, on Android, since six o’clock? A system is observable if you can answer new questions like that from the data it already produces, without adding new code and redeploying. Like a mechanic’s diagnostic computer, which can examine anything in the engine. Monitoring is part of observability. In complex systems, most serious problems are ones nobody predicted.

### The three pillars { #s5 data-t=220 }

Observability rests on three kinds of data, often called the three pillars. Metrics are numbers measured over time: requests per second, error percentage, p99 latency. They are cheap to store and fast to query, perfect for dashboards and alerts. They tell you that something is wrong.

<figure markdown="span">![Code: The three pillars](../../assets/fig/18-05.webp){ width=1280 height=459 loading=lazy }</figure>

Logs are timestamped records of individual events, with details: this user’s request failed, with this error message. They give rich context about what exactly happened. Traces follow one request across all the services it touches, with the time spent in each. They answer: where did the time go? In an investigation, you typically use all three in order: metrics to notice and narrow down, traces to find where, and logs to find exactly why.

### An analogy: the doctor { #s6 data-t=277 }

An analogy: a doctor examining a patient. First, vital signs: temperature, pulse, blood pressure. Quick numbers that say whether something is wrong. Those are metrics. Then the history: ate shellfish at seven, rash at nine. Detailed events in time order. Those are logs. And if needed, a scan that follows the path through the body, showing exactly where a blockage is.

<figure markdown="span">![Code: An analogy: the doctor](../../assets/fig/18-06.webp){ width=1280 height=459 loading=lazy }</figure>

That is a trace. A good doctor uses all three, in that order. So does a good engineer.

### Quick check

{{ask 18/1}}
