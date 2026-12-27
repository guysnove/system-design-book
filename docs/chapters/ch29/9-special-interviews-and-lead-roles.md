---
title: "Special interviews and lead roles"
description: "Chapter 29, lesson 9 of System Design: From Zero to Advanced."
chapter: 29
lesson: 9
---

# Special interviews and lead roles

{{where}}

### Low-level (object-oriented) design interviews { #s62 data-t=2814 }

Some interviews are low-level, or object-oriented, design: a parking lot, an elevator, or a vending machine, from [Chapter 27](../ch27/index.md). The opening is the same: clarify, and list use cases. Then classes and their responsibilities, with a quick class diagram. Isolate what changes, with strategy and state, and write the two or three most important methods in real code.

<div class="slide"><p class="intro">‘Design a parking lot / elevator / vending machine’ (Ch 27):</p><ol><li>Same opening: clarify, list use cases</li><li>Classes and responsibilities; a quick class diagram</li><li>Isolate what changes (strategy, state); write 2-3 key methods</li><li>Raise concurrency and edge cases yourself</li></ol></div>

And raise concurrency and edge cases yourself, like two cars racing for the last spot, or an elevator request during maintenance.

### For lead roles: the conversations around the design { #s63 data-t=2854 }

For lead roles, interviewers also listen for the conversations around the design. Phasing: “Version 1 in six weeks, a monolith with Postgres; version 2 splits out the gateways when connections exceed a million.” Risk: “The biggest unknown is this, so I’d investigate it in the first week.”

<div class="slide"><table><thead><tr><th scope="col">Topic</th><th scope="col">What they want to hear</th></tr></thead><tbody><tr><td>Phasing</td><td>“v1 in 6 weeks: monolith + Postgres; v2: split gateways when &gt; 1M connections”</td></tr><tr><td>Risk</td><td>‘Biggest unknown is X; I’d spike it in week 1’</td></tr><tr><td>Team</td><td>‘Two teams: realtime and messaging; contract between them is the event schema’</td></tr><tr><td>Cost</td><td>‘~$30k/month at launch; cost per user is the metric’</td></tr><tr><td>Decision-making</td><td>‘I’d write an ADR, review with staff engineers, revisit at 10× scale’</td></tr></tbody></table></div>

Team: two teams, real-time and messaging, with the event schema as the contract between them, Conway’s law from [Chapter 15](../ch15/index.md). Cost: about 30,000 dollars a month at launch, with cost per user as the metric. And decision-making: write an architecture decision record, review it with senior engineers, and revisit at ten times the scale. This is where your experience leading delivery becomes your strongest asset.

### Talking about cost (a lead-level signal) { #s64 data-t=2909 }

Talking about cost is a strong lead-level signal, from [Chapter 16](../ch16/index.md). For the chat app: about 150 gateways at an illustrative 40 cents an hour, roughly 45,000 dollars a month. Message storage of 300 terabytes a year, with 30 hot days on SSD and the rest on object storage. The biggest lever is connections per gateway, so load test before buying hardware.

<div class="slide sums"><p class="soft">‘Gateways: ~150 × $0.40/h ≈ $45k/month’</p><p>‘Message storage: 300 TB/year; hot 30 days on SSD, rest on object storage’</p><p>‘Biggest lever: connections per gateway — load test before buying hardware’</p><p class="key">‘Cost per DAU ≈ a fraction of a cent — I’d track it monthly’</p></div>

And track cost per daily user, perhaps a fraction of a cent, monthly. Few candidates mention cost; those who do sound like people who’ve run real systems.

### Mentioning security and privacy briefly { #s65 data-t=2954 }

Mention security and privacy briefly, unless asked for more. One minute is enough. All traffic uses TLS; tokens are verified at the gateway; authorization happens in the service, through membership checks. Rate limits on login and sending stop abuse. Personal data is minimized, encrypted at rest, and deletion requests propagate everywhere.

<div class="slide"><p class="intro">One minute is enough unless asked for more:</p><ol><li>‘All traffic TLS; tokens verified at the gateway; authorization in the service (membership) ’</li><li>‘Rate limits on login and sending to stop abuse’</li><li>‘Personal data minimized; encryption at rest; deletion requests propagate’</li></ol></div>

Three sentences show the interviewer you won’t build an insecure system, from [Chapter 19](../ch19/index.md), without derailing the design discussion.

### Telling a real design story (STAR) { #s66 data-t=2995 }

You’ll often be asked: “Tell me about a system you designed.” Use the STAR structure. Situation: the system and its constraints, like scale, team size, and deadline. Task: your responsibility, being specific about your own part, not just the team’s. Action: the options you considered, the trade-off you chose, and why.

<div class="slide"><p class="intro">‘Tell me about a system you designed’:</p><ol><li>Situation: the system and its constraints (scale, team, deadline)</li><li>Task: your responsibility — be specific about YOUR part</li><li>Action: options considered, the trade-off you chose, and why</li><li>Result: measured outcome (latency −60%, incidents ↓) + what you’d change now</li></ol></div>

Result: a measured outcome, like latency down 60%, or incidents halved, and honestly, what you’d do differently now. Prepare two or three such stories from your own work in advance, ideally including data pipelines or platforms you actually built.

### Take-home design documents { #s67 data-t=3040 }

Some companies ask for a written design document instead of, or before, a live interview. A clear structure: context, goals and non-goals, requirements, the design, alternatives considered, risks, rollout, and metrics. Always show the alternatives you rejected, and why: that’s where judgment is visible. Use diagrams with numbered flows, and put numbers next to the boxes.

<div class="slide"><p class="intro">Some companies ask for a written design instead:</p><ol><li>Structure: context, goals and non-goals, requirements, design, alternatives, risks, rollout, metrics</li><li>Show alternatives you rejected — and why</li><li>Diagrams with numbered flows; numbers next to boxes</li><li>Keep it short: 4-6 pages beats 20</li></ol></div>

And keep it short: four to six clear pages beat 20. It’s also excellent practice for real design reviews at work.

### Questions worth asking your interviewer { #s68 data-t=3080 }

At the end, you’ll be asked if you have questions. Good ones also tell you a lot about the job. “What does your architecture look like, and what’s the hardest part to change?” “How do teams make and record design decisions?” “What’s on-call like, and how many pages per week?” That answer reveals a lot about reliability culture, from [Chapter 18](../ch18/index.md).

<div class="slide"><ol><li>‘What does your architecture look like, and what’s the hardest part to change?’</li><li>‘How do teams make and record design decisions?’</li><li>‘What’s on-call like? How many pages per week?’</li><li>‘What would success look like in this role after 6 months?’</li></ol></div>

And “What would success look like in this role after six months?” Interviews go both ways.

### Quick check

{{ask 29/9}}
