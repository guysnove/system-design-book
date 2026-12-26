---
title: "What all five teach us"
description: "Chapter 25, lesson 6 of System Design: From Zero to Advanced."
chapter: 25
lesson: 6
---

# What all five teach us

{{where}}

### The patterns that keep coming back { #s71 data-t=3141 }

Step back, and the same patterns keep returning. Put data close to users: Netflix’s Open Connect and YouTube’s edges. Partition by the natural key: Uber by geography, YouTube’s databases by shard. Choose consistency by business cost: Amazon’s cart, WhatsApp’s ordering guarantees. Design for failure, and test it: Netflix’s chaos engineering and Amazon’s cells. Two-stage ranking: YouTube and Amazon.

<div class="slide"><table><thead><tr><th scope="col">Pattern</th><th scope="col">Where we saw it today</th><th scope="col">Chapter</th></tr></thead><tbody><tr><td>Put data close to users</td><td>Netflix Open Connect, YouTube edges</td><td>8, 21</td></tr><tr><td>Partition by the natural key</td><td>Uber by geography, YouTube by shard (Vitess)</td><td>11</td></tr><tr><td>Choose consistency by business cost</td><td>Amazon cart; WhatsApp ordering</td><td>10, 13</td></tr><tr><td>Design for failure, test it</td><td>Netflix chaos, Amazon cells</td><td>13</td></tr><tr><td>Two-stage ranking</td><td>YouTube, Amazon recommendations</td><td>22</td></tr><tr><td>Fit tools to the hardest problem</td><td>WhatsApp Erlang, YouTube chips</td><td>16, 20</td></tr></tbody></table></div>

And fit tools to the hardest problem: WhatsApp’s Erlang, YouTube’s custom chips. Five very different products, built from the same toolbox you now have.

### Five systems, side by side { #s72 data-t=3184 }

Here are all five side by side. WhatsApp’s hardest problem was billions of connections with privacy, answered by efficient connection servers and end-to-end encrypted relay. Netflix’s was moving video bytes worldwide, answered by Open Connect and chaos engineering. Uber’s was fast-moving locations, answered by hexagonal cells and geographic partitioning.

<div class="slide"><table><thead><tr><th scope="col"></th><th scope="col">Hardest problem</th><th scope="col">Signature idea</th></tr></thead><tbody><tr><td>WhatsApp</td><td>Billions of connections, privacy</td><td>Efficient connection servers; E2EE relay</td></tr><tr><td>Netflix</td><td>Video bytes worldwide</td><td>Open Connect + chaos engineering</td></tr><tr><td>Uber</td><td>Fast-moving locations</td><td>H3 cells; partition by geography</td></tr><tr><td>YouTube</td><td>Unlimited uploads, long tail</td><td>Parallel transcoding; Vitess</td></tr><tr><td>Amazon</td><td>Availability under peaks</td><td>Dynamo cart; cells; team ownership</td></tr></tbody></table></div>

YouTube’s was unlimited uploads and a long tail, answered by parallel transcoding and Vitess. And Amazon’s was availability under huge peaks, answered by the Dynamo cart, cells, and team ownership. Notice: each signature idea targets its own hardest problem. That’s the habit to build.

### None of them started this way { #s73 data-t=3234 }

One more lesson matters most. None of these systems started this way. Early versions were simple: a monolith, one database, rented servers. Each big design change answered a real, measured pain. Netflix moved to the cloud after a database corruption stopped its business for days. Uber introduced domains after microservices multiplied beyond what teams could manage.

<div class="slide"><ol><li>Early versions were simple: a monolith, one database, rented servers</li><li>Each design change answered a real, measured pain</li><li>Netflix: a database corruption → cloud and microservices</li><li>Uber: too many services → domains</li><li>Copy their reasoning, at your stage — not their current diagram</li></ol></div>

So copy their reasoning, at your stage, not their current diagram. A diagram from a company with thousands of engineers, applied to a team of five, is a recipe for slow, fragile software.

### How to evaluate what you read { #s74 data-t=3277 }

Finally, how should you judge what you read about real systems? Company engineering blogs, papers, and talks are the best sources, but only for their date, and they naturally show successes more than failures. Open source code and documentation from the company are also strong evidence, though internal versions may differ. Interviews in reputable press are useful, but numbers are often simplified.

<div class="slide"><table><thead><tr><th scope="col">Source</th><th scope="col">Trust level</th><th scope="col">Watch for</th></tr></thead><tbody><tr><td>Company engineering blog, paper, talk</td><td>High (for its date)</td><td>Things change; it shows successes more than failures</td></tr><tr><td>Open-source code and docs from the company</td><td>High</td><td>May differ from internal versions</td></tr><tr><td>Reputable press interviews</td><td>Medium</td><td>Simplified numbers</td></tr><tr><td>Anonymous “how X works” articles</td><td>Low</td><td>Guesses stated as facts; copied errors</td></tr></tbody></table></div>

And anonymous how X works articles are the weakest: many present guesses as facts, and copy each other’s errors. When you write about systems yourself, label your hypotheses, as we did in this chapter.

### Your toolbox, as used by the five { #s75 data-t=3321 }

Here is your toolbox, mapped to the systems of this chapter. Real-time connections: WhatsApp. CDNs and video pipelines: Netflix and YouTube. Partitioning and sharding: Uber’s H3 and YouTube’s Vitess. Replication and consistency choices: Amazon’s Dynamo. Reliability and chaos engineering: Netflix and Amazon. Data platforms and machine learning: Netflix’s Iceberg, Uber’s Hudi and DeepETA. And security and privacy: WhatsApp’s end-to-end encryption. Every chapter of this book appears in real systems serving billions of people.

<div class="slide"><table><thead><tr><th scope="col">Course topic</th><th scope="col">Seen today in</th></tr></thead><tbody><tr><td>Real-time connections (Ch 20)</td><td>WhatsApp</td></tr><tr><td>CDN, video pipeline (Ch 21)</td><td>Netflix, YouTube</td></tr><tr><td>Partitioning, sharding (Ch 11)</td><td>Uber (H3), YouTube (Vitess)</td></tr><tr><td>Replication, consistency (Ch 10)</td><td>Amazon (Dynamo)</td></tr><tr><td>Reliability, chaos (Ch 13)</td><td>Netflix, Amazon</td></tr><tr><td>Data platforms, ML (Ch 23-24)</td><td>Netflix (Iceberg), Uber (Hudi, DeepETA)</td></tr><tr><td>Security, privacy (Ch 19)</td><td>WhatsApp (E2EE)</td></tr></tbody></table></div>

### Using case studies in interviews (preview of chapter 29) { #s76 data-t=3364 }

Case studies are also valuable in interviews, our topic for [Chapter 29](../ch29/index.md). Mention a real system to support a choice: at very large scale, like Netflix’s Open Connect, I’d place caches inside internet providers. And be precise about what’s documented, and what’s your own design. Then adapt to the question’s actual scale, rather than reciting a famous architecture.

<div class="slide"><ol><li>Mention a real system to support a choice: ‘like Netflix’s Open Connect, I’d cache video inside ISPs at scale’</li><li>Be precise about what’s documented vs your design</li><li>Then adapt to the question’s scale — don’t recite an architecture</li><li>Interviewers value reasoning and trade-offs over memorized diagrams</li></ol></div>

Interviewers value reasoning and trade-offs far more than memorized diagrams. You now have five real examples of exactly that reasoning.

### Quick check

{{ask 25/6}}
