---
title: "What interviewers look for"
description: "Chapter 29, lesson 1 of System Design: From Zero to Advanced."
chapter: 29
lesson: 1
---

# What interviewers look for

{{where}}

### What interviewers actually evaluate { #s5 data-t=209 }

What do interviewers actually evaluate? There’s rarely one right answer, so they look for signals. Problem scoping: do you ask the right questions, and turn a vague prompt into clear requirements? A structured approach: do you move step by step, and manage time? Technical depth: can you explain how a component works, not just name it? Saying “use a cache” is weak; explaining cache-aside, the invalidation, and the expected hit ratio is strong.

<div class="slide"><table><thead><tr><th scope="col">Signal</th><th scope="col">What it looks like</th></tr></thead><tbody><tr><td>Problem scoping</td><td>Asks the right questions; turns a vague prompt into clear requirements</td></tr><tr><td>Structured approach</td><td>Moves step by step; manages time; doesn’t jump around</td></tr><tr><td>Technical depth</td><td>Explains HOW a component works, not just its name</td></tr><tr><td>Trade-off reasoning</td><td>Compares options; justifies choices with requirements and numbers</td></tr><tr><td>Communication</td><td>Thinks aloud; checks in; responds well to hints</td></tr><tr><td>Seniority signals</td><td>Operability, failure modes, cost, evolution, team impact</td></tr></tbody></table></div>

Trade-off reasoning: do you compare options, and justify choices with requirements and numbers? Communication: do you think aloud, check in, and use the interviewer’s hints well? And for senior and lead roles, extra signals: operability, failure modes, cost, how the system evolves, and how you’d guide a team. Notice: none of these is “memorize the perfect architecture”.

### Two flavors of system design question { #s6 data-t=271 }

Questions come in two flavors. Product design questions, like “Design Instagram” or “Design a ticketing site”, focus on user journeys, APIs, the data model, and scaling the main flows. They’re common at product companies. Infrastructure design questions, like “Design a key-value store” or “Design a metrics system”, focus on internals: replication, partitioning, storage engines, guarantees, and failure semantics.

<div class="slide sides"><div><b>Product design</b><small>‘Design Instagram / a ticketing site’</small><ul><li>User journeys, APIs, data model</li><li>Scale the main flows</li><li>Common at product companies</li></ul></div><div><b>Infrastructure design</b><small>‘Design a key-value store / a metrics system’</small><ul><li>Internals: replication, partitioning, storage engines</li><li>Guarantees and failure semantics</li><li>Common for platform and data roles</li></ul></div></div>

They’re common for platform, data, and infrastructure roles. Ask the recruiter which flavor to expect, and practice both.

### How expectations grow with seniority { #s7 data-t=313 }

Expectations grow with seniority. At mid level, interviewers want a working, sensible design, knowledge of the main building blocks, and one or two deep dives, with some guidance. At senior and lead levels, you’re expected to drive the conversation yourself, and prioritize the hard parts. You quantify: capacity, latency budgets, and cost. You raise failure modes, rollout, and observability without being asked.

<div class="slide sides"><div><b>Mid-level</b><ul><li>A working, sensible design</li><li>Knows the main building blocks</li><li>Handles 1-2 deep dives with guidance</li></ul></div><div><b>Senior / Lead</b><ul><li>Drives the conversation; prioritizes the hard parts</li><li>Quantifies: capacity, latency budgets, cost</li><li>Failure modes, rollout, observability, team and evolution</li><li>Says what NOT to build yet</li></ul></div></div>

And you say what not to build yet, which is a strong signal of judgment: a lead protects the team from unnecessary complexity.

### What a scoring sheet often looks like { #s8 data-t=357 }

Many companies use a scoring sheet like this one. Requirements: weak candidates assume everything; strong ones clarify scope, scale, and quality bars. Design: weak means unjustified boxes; strong means a simple core flow where each box earns its place. Depth: weak names technologies; strong explains mechanisms, numbers, and limits. Trade-offs: weak offers one option; strong compares options and ties them to requirements.

<div class="slide"><table><thead><tr><th scope="col">Area</th><th scope="col">Weak</th><th scope="col">Strong</th></tr></thead><tbody><tr><td>Requirements</td><td>Assumes everything</td><td>Clarifies scope, scale, quality bars</td></tr><tr><td>Design</td><td>Unjustified boxes</td><td>Simple core flow; each box earns its place</td></tr><tr><td>Depth</td><td>Names technologies</td><td>Explains mechanisms, numbers, limits</td></tr><tr><td>Trade-offs</td><td>One option only</td><td>Compares options; ties to requirements</td></tr><tr><td>Operations</td><td>Never mentioned</td><td>Failures, monitoring, rollout, cost</td></tr><tr><td>Collaboration</td><td>Defensive, silent</td><td>Thinks aloud; adapts to hints</td></tr></tbody></table></div>

Operations: weak never mentions it; strong covers failures, monitoring, rollout, and cost. Collaboration: weak is defensive or silent; strong thinks aloud and adapts. Prepare for each row deliberately.

### Quick check

{{ask 29/1}}
