---
title: "The whole book, looking back"
description: "Chapter 30, lesson 11 of System Design: From Zero to Advanced."
chapter: 30
lesson: 11
---

# The whole book, looking back

{{where}}

### The whole book on one page (1/2) { #s68 data-t=3154 }

Let’s look back at the whole book. Chapters one to four: thinking in systems, network basics, clients and servers, and estimating scale. Chapters five to nine: designing APIs, choosing databases, caching, load balancing, and queues and events. Chapters 10 to 12: replication and consistency, partitioning, and microservices. Chapters 13 to 15: reliability engineering, concurrency and coordination, and architectural patterns. Every one of them appeared in this chapter’s design.

<div class="slide"><table><thead><tr><th scope="col">Chapters</th><th scope="col">You learned to…</th></tr></thead><tbody><tr><td>1-4</td><td>Think in systems; network basics; clients and servers; estimate scale</td></tr><tr><td>5-9</td><td>Design APIs; choose databases; cache; load-balance; use queues and events</td></tr><tr><td>10-12</td><td>Replicate and reach consistency; partition data; split into services</td></tr><tr><td>13-15</td><td>Engineer reliability; coordinate concurrency; apply architecture patterns</td></tr></tbody></table></div>

### The whole book on one page (2/2) { #s69 data-t=3192 }

Chapters 16 to 19: the cloud, continuous delivery, observability, and security. Chapters 20 to 24: real-time systems, media delivery, search and recommendations, data-intensive systems, and machine learning and language model systems. Chapters 25 and 26: real-world case studies, and common infrastructure services. And 27 to 30: object-oriented design, from architecture to code, interviews, and this capstone. From one server, to a platform for 20 million people.

<div class="slide"><table><thead><tr><th scope="col">Chapters</th><th scope="col">You learned to…</th></tr></thead><tbody><tr><td>16-19</td><td>Run in the cloud; ship with CI/CD; observe; secure</td></tr><tr><td>20-24</td><td>Build real-time, media, search, data platforms, and ML/LLM systems</td></tr><tr><td>25-26</td><td>Learn from real systems; design common infrastructure services</td></tr><tr><td>27-30</td><td>Design code; turn architecture into services; interview; build a capstone</td></tr></tbody></table></div>

### Every chapter, inside Relay { #s70 data-t=3232 }

And here’s every chapter, inside Relay. The gateways, presence, and receipts came from Chapters 2, 8, 14, and 20. The chat service and messages store from Chapters 5, 6, 10, 11, 13, 15, 27, and 28. Events, push, and notifications from 9, 15, and 26. The media pipeline and CDN from 16 and 21. Safety, spam, and analytics from 22 to 24.

<div class="slide"><table><thead><tr><th scope="col">Relay component</th><th scope="col">Chapters it came from</th></tr></thead><tbody><tr><td>Gateways, presence, receipts</td><td>2, 8, 14, 20</td></tr><tr><td>Chat service + messages store</td><td>5, 6, 10, 11, 13, 15, 27, 28</td></tr><tr><td>Events, push, notifications</td><td>9, 15, 26</td></tr><tr><td>Media pipeline + CDN</td><td>16, 21</td></tr><tr><td>Safety, spam, analytics</td><td>22, 23, 24</td></tr><tr><td>Operations: SLOs, CI/CD, telemetry, security, cost</td><td>1, 3, 4, 7, 12, 13, 16, 17, 18, 19</td></tr></tbody></table></div>

And operations, objectives, delivery, telemetry, security, and cost, from almost every remaining chapter. Nothing in this book was decoration; all of it ended up in one real design.

### Common capstone mistakes { #s71 data-t=3278 }

Some common capstone mistakes, so you can avoid them. Drawing boxes before writing requirements: always start with requirements and numbers. Making every box a microservice: split only where scale or team boundaries really demand it. And having no failure story: give every dependency a line in the failure matrix. Buzzwords without numbers: each choice should be justified by an estimate.

<div class="slide"><table><thead><tr><th scope="col">Mistake</th><th scope="col">Better</th></tr></thead><tbody><tr><td>Drawing boxes before requirements</td><td>Requirements and numbers first</td></tr><tr><td>Every box is a microservice</td><td>Split only where scale or teams demand it</td></tr><tr><td>No failure story</td><td>A failure matrix for each dependency</td></tr><tr><td>Buzzwords without numbers</td><td>Estimates that justify each choice</td></tr><tr><td>Pretending it’s finished</td><td>A roadmap, risks, and open questions</td></tr></tbody></table></div>

And pretending the design is finished: real designs end with a roadmap, a list of risks, and open questions. Good design is honest about what it doesn’t know yet.

### Ten principles to keep { #s72 data-t=3320 }

If you remember only ten principles, remember these. Start from requirements and numbers. Build the simple version first, and add complexity only for a measured need. Every choice is a trade-off, so say it out loud. Design for failure, and test it on purpose. Idempotency, ordering, and clear ownership make distributed systems sane. Put data close to its users.

<div class="slide"><ol><li>Start from requirements and numbers</li><li>Simple first; add complexity only for a measured need</li><li>Every choice is a trade-off — say it out loud</li><li>Design for failure; test it on purpose</li><li>Idempotency, ordering, and ownership make distributed systems sane</li><li>Put data close to its users</li><li>Measure: SLOs, telemetry, load tests</li><li>Small, safe, frequent changes</li></ol></div>

Measure everything: objectives, telemetry, and load tests. Ship small, safe, frequent changes. Build in security and privacy from the first diagram. And write things down: contracts, decision records, and runbooks.

### Where to go next { #s73 data-t=3364 }

Where to go next. Build: implement two or three designs from this book for real, as in Chapters 26 to 28. Read: company engineering blogs, and classic papers like Dynamo, Bigtable, Raft, and MapReduce, which you can now understand. For deeper theory, Martin Kleppmann’s book *Designing Data-Intensive Applications* is an excellent next step. Practice with mock interviews and design reviews at work.

<div class="slide"><ol><li>Build: implement 2-3 designs from this book for real (Ch 26-28)</li><li>Read: company engineering blogs and classic papers (Dynamo, Bigtable, Raft, MapReduce)</li><li>Book: ‘Designing Data-Intensive Applications’ (Kleppmann) for deeper theory</li><li>Practice: mock interviews; design reviews at work</li><li>Teach: explaining a design is the best test of understanding</li></ol></div>

And teach: explaining a design to someone else is the best test of whether you truly understand it.

### Quick check

{{ask 30/11}}
