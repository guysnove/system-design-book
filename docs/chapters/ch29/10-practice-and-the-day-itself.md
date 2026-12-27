---
title: "Practice, and the day itself"
description: "Chapter 29, lesson 10 of System Design: From Zero to Advanced."
chapter: 29
lesson: 10
---

# Practice, and the day itself

{{where}}

### Day-of checklist { #s69 data-t=3114 }

A day-of checklist. Before: sleep well, and review the framework, not new topics. During: clarify first, and write down the requirements. After: note what was asked, and where you hesitated. Before an online interview, test your camera, microphone, and drawing tool. During, watch the clock at each step, narrate, check in, and adapt to hints. After, study the gaps you noticed.

<div class="slide"><table><thead><tr><th scope="col">Before</th><th scope="col">During</th><th scope="col">After</th></tr></thead><tbody><tr><td>Sleep; review the framework, not new topics</td><td>Clarify first; write requirements</td><td>Note what was asked and where you hesitated</td></tr><tr><td>Test camera, mic, drawing tool</td><td>Watch the clock at each step</td><td>Study those gaps</td></tr><tr><td>Water, paper, quiet room</td><td>Narrate; check in; adapt to hints</td><td>Send a short thank-you</td></tr></tbody></table></div>

And keep water and paper nearby, in a quiet room. Calm preparation shows up as clear thinking.

### Follow-up questions you should expect { #s70 data-t=3151 }

Expect follow-up questions like these. “What if traffic grows ten times?” Find the first bottleneck, then shard, cache, or add replicas. “What if this component fails?” Redundancy, failover, and graceful degradation. “How do you keep these in sync?” Change data capture, the outbox, events, and reconciliation. “How do you know it works?” Indicators, objectives, dashboards, and alerts.

<div class="slide"><table><thead><tr><th scope="col">Question</th><th scope="col">Where the answer lives</th></tr></thead><tbody><tr><td>‘What if traffic grows 10×?’</td><td>Find the first bottleneck; shard / cache / add replicas (Ch 8, 7, 11)</td></tr><tr><td>‘What if this component fails?’</td><td>Redundancy, failover, degradation (Ch 13)</td></tr><tr><td>‘How do you keep these in sync?’</td><td>CDC, outbox, events, reconciliation (Ch 9, 15, 23)</td></tr><tr><td>‘How do you know it works?’</td><td>SLIs/SLOs, dashboards, alerts (Ch 18)</td></tr><tr><td>‘How would you roll this out?’</td><td>Flags, canary, expand/contract (Ch 17)</td></tr><tr><td>"Is it secure?'</td><td>AuthN/Z, encryption, abuse limits (Ch 19)</td></tr></tbody></table></div>

“How would you roll it out?” Feature flags, canaries, and expand and contract. “Is it secure?” Authentication, authorization, encryption, and abuse limits. Notice: every answer is a chapter of this book. You’re more prepared than you think.

### Building blocks: when to reach for each { #s71 data-t=3201 }

A compact cheat sheet of building blocks. The same data read again and again: a cache. Slow or spiky work: a queue with workers. Big files to many users: object storage and a CDN. Searching text by relevance: a search index. Pushing updates to clients: WebSockets or [server-sent events](../../glossary.md#sse){.term}. Too much data for one database: partitioning and sharding.

<div class="slide"><table><thead><tr><th scope="col">Need</th><th scope="col">Reach for</th></tr></thead><tbody><tr><td>Same data read again and again</td><td>Cache (cache-aside, TTL)</td></tr><tr><td>Slow or spiky work</td><td>Queue + workers</td></tr><tr><td>Big files to many users</td><td>Object storage + CDN</td></tr><tr><td>Search text / relevance</td><td>Search index (inverted + vectors)</td></tr><tr><td>Push updates to clients</td><td>WebSockets / SSE</td></tr><tr><td>Too much data for one DB</td><td>Partitioning / sharding</td></tr><tr><td>Survive a machine or zone loss</td><td>Replication across zones + failover</td></tr></tbody></table></div>

And surviving a machine or zone loss: replication across zones, with failover. If you can say, for each box you draw, which row it came from, your design is justified.

### Red flags interviewers write down { #s72 data-t=3244 }

These are red flags that interviewers write down: “Didn’t ask any questions.” “Kept a single database for 300 terabytes a year, without even discussing it.” “Had no idea what happens when a component fails.” “Used a technology, but couldn’t explain how it works.” And “Ignored the interviewer’s hint.”

<div class="slide"><ol><li>‘Didn’t ask any questions’</li><li>‘Single database for 300 TB/year without discussing it’</li><li>‘No idea what happens when X fails’</li><li>‘Used a technology but couldn’t explain how it works’</li><li>‘Ignored the interviewer’s hint’</li></ol></div>

Every one of these is avoidable with the framework, and the habit of explaining mechanisms rather than naming products.

### A four-week practice plan { #s73 data-t=3276 }

A simple four-week practice plan. Week one: read the core chapters again, estimation, scaling, caching, queues, replication, and partitioning, and work two questions slowly with the framework. Week two: four questions, timed at 45 minutes, recording and reviewing each. Week three: mock interviews with peers, swapping roles, with extra focus on deep dives and failures.

<div class="slide"><table><thead><tr><th scope="col">Week</th><th scope="col">Focus</th></tr></thead><tbody><tr><td>1</td><td>Read again Ch 4, 7, 8, 9, 10, 11; do 2 questions slowly with the framework</td></tr><tr><td>2</td><td>4 questions timed (45 min); record and review each</td></tr><tr><td>3</td><td>Mock interviews with peers; swap roles; focus on deep dives and failures</td></tr><tr><td>4</td><td>Rapid drills: 10-minute versions; prepare 3 STAR stories; rest before the day</td></tr></tbody></table></div>

Week four: rapid ten-minute drills, prepare three STAR stories, and rest before the day. Consistent, deliberate practice beats cramming.

### Reviewing your own mock interview { #s74 data-t=3317 }

After each practice interview, review yourself honestly with six questions. Did I write requirements before drawing? Did every number lead to a decision? Could I explain how each component works inside? Did I compare at least two options for one hard choice? Did I cover failures and monitoring without being asked? And did I finish on time, with a wrap-up? Track your answers across mocks, and focus each week on the most common “no”.

<div class="slide"><table><thead><tr><th scope="col">Question to ask yourself</th><th scope="col">Yes / no</th></tr></thead><tbody><tr><td>Did I write requirements before drawing?</td><td></td></tr><tr><td>Did every number lead to a decision?</td><td></td></tr><tr><td>Could I explain how each component works inside?</td><td></td></tr><tr><td>Did I compare at least two options for one hard choice?</td><td></td></tr><tr><td>Did I cover failures and monitoring without being asked?</td><td></td></tr><tr><td>Did I finish on time with a wrap-up?</td><td>——]</td></tr></tbody></table></div>

### Mindset { #s75 data-t=3351 }

Finally, mindset. Interviews are noisy. A rejection is often about fit, the interviewer, or one difficult hour, not about your worth as an engineer. Treat every interview as practice, and write down what you learned. And remember that these are real engineering skills: scoping, estimating, reasoning about trade-offs, and planning for failure.

<div class="slide"><ol><li>Interviews are noisy: a ‘no’ is often about fit or one bad hour, not your worth</li><li>Treat each interview as practice; write down what you learned</li><li>The skills are real engineering skills — they make you better at the job either way</li></ol></div>

Practicing them makes you better at the job, whatever the outcome of any single interview.

### Quick check

{{ask 29/10}}
