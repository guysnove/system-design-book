---
title: "Requirements"
description: "Chapter 4, lesson 1 of System Design: From Zero to Advanced."
chapter: 4
lesson: 1
---

# Requirements

{{where}}

### Why estimate at all? { #s3 data-t=122 }

Why estimate at all? Because the numbers decide the design, not just the budget. If the system needs one server, a simple [monolith](../../glossary.md#monolith){.term} on one machine is perfect. If it needs hundreds, we need load balancing and [stateless](../../glossary.md#stateless){.term} services. If the data is a few gigabytes, almost any database works. If it is petabytes, very few do.

<div class="slide"><p class="intro">Estimates decide the design, not just the budget:</p><ol><li>One server or hundreds? → architecture shape</li><li>Gigabytes or petabytes? → which database and storage</li><li>Megabits or gigabits? → whether we need a CDN</li><li>Which part will break first? → where to spend effort</li></ol></div>

If the traffic is megabits per second, our servers can send it directly. If it is hundreds of gigabits, we need a content delivery network. And estimates reveal which part will break first, so we know where to spend our limited time. The goal is not precision.

The goal is the right order of magnitude: is it ten, a thousand, or a million? That is usually enough to choose a design.

### Requirements, made measurable { #s4 data-t=176 }

In [Chapter 1](../ch01/index.md), we separated [functional requirements](../../glossary.md#functional-req){.term}, what the system does, from [non-functional requirements](../../glossary.md#nonfunctional-req){.term}, how well it does it. Now we add a rule: non-functional requirements must be measurable. Look at the vague versions on the left. It should be fast. It must always be up. You cannot design for these, and you cannot test them. On the right are measurable versions.

<div class="slide sides"><div><b>Vague</b><small>Can’t design or test against these</small><ul><li>“It should be fast”</li><li>“It must always be up”</li><li>“It should handle lots of users”</li><li>“Data must be safe”</li></ul></div><div><b>Measurable</b><small>Numbers you can design and test against</small><ul><li>95% of messages delivered within 500 ms</li><li>99.95% monthly availability</li><li>1M daily users, 5× peak, 2× growth per year</li><li>No accepted message lost; 3 copies; backups kept 30 days</li></ul></div></div>

95% of messages delivered within 500 milliseconds. 99.95% [availability](../../glossary.md#availability){.term} per month. 1 million daily users, with a peak five times the average, and doubling every year. No accepted message ever lost, with three copies of data. Each of these is a number we can calculate with, and later, check. Turning vague wishes into numbers is the first skill of requirements gathering.

### Writing functional requirements: user stories { #s5 data-t=236 }

How do teams write functional requirements in practice? A popular format is the user story. It has three parts: as a certain kind of user, I want some capability, so that I get some benefit. As a user, I want to send a text message to a contact, so that I can talk to them without calling. The so that part matters.

<div class="slide sides"><div><b>User story</b><ul><li>As a user, I want to send a text message to a contact, so that I can talk to them without calling.</li></ul></div><div><b>Acceptance criteria — how we know it is done</b><ul><li>The message appears in the recipient’s chat within 1 s if they are online</li><li>If they are offline, it is delivered when they reconnect</li><li>The sender sees ✓ when stored, ✓✓ when delivered</li><li>Messages longer than 4,096 characters are rejected with a clear error</li></ul></div></div>

It tells engineers the purpose, which helps them make good decisions when details are unclear. A story on its own is still vague, so we add acceptance criteria: specific, testable conditions. The message appears within one second if the recipient is online. Offline recipients get it when they reconnect. The sender sees check marks.

Very long messages are rejected with a clear error. Notice how acceptance criteria quietly contain non-functional requirements, like that one second. Good requirements gathering pulls those numbers out into the open, where we can design for them.

### A checklist of non-functional requirements { #s6 data-t=304 }

Here is a checklist of non-functional qualities to walk through for any system. Performance: how fast? Scalability: how much load, now and in the future? Availability: how often must it be usable? Durability is often forgotten. It asks whether data that the system has accepted can ever be lost.

<div class="slide"><table><thead><tr><th scope="col">Quality</th><th scope="col">Question it answers</th><th scope="col">Example target</th></tr></thead><tbody><tr><td>Performance</td><td>How fast?</td><td>p95 send latency &lt; 500 ms</td></tr><tr><td>Scalability</td><td>How much load, now and later?</td><td>1M DAU, growing 2× per year</td></tr><tr><td>Availability</td><td>How often is it usable?</td><td>99.95% per month</td></tr><tr><td>Durability</td><td>Can accepted data be lost?</td><td>No accepted message ever lost</td></tr><tr><td>Consistency</td><td>Do all users see the same data?</td><td>Messages appear in send order</td></tr><tr><td>Security &amp; privacy</td><td>Who may see what?</td><td>Only sender and recipient read content</td></tr><tr><td>Cost</td><td>What may it cost to run?</td><td>≤ $20,000 per month</td></tr></tbody></table></div>

Availability and durability are different: a system can be down for an hour, and still never lose a single message. Consistency asks whether all users see the same data, in the same order. Security and privacy: who may see and change what? And cost: what may it cost to run? You will not always get answers to every line, but asking prevents nasty surprises, like discovering after launch that the business assumed messages were kept for seven years.

### Turning an availability target into minutes { #s7 data-t=363 }

Let’s practice turning a target into something concrete, as we did with the nines in [Chapter 1](../ch01/index.md), but per month, which is how many services measure it. Target: 99.95%. A 30-day month has 30 times 24 times 60, 43,200 minutes. The allowed downtime is one minus 0.9995, which is 0.0005, times 43,200. About 21 and a half minutes per month.

<div class="slide sums"><p class="soft">Target: 99.95% availability per month</p><p>Minutes in a 30-day month = 30 × 24 × 60 = 43,200</p><p>Allowed downtime = (1 − 0.9995) × 43,200 = 0.0005 × 43,200</p><p class="key">≈ 21.6 minutes per month</p><p class="soft">One careless 30-minute database upgrade breaks the target</p></div>

That is a powerful number to put in front of a team. It means a single careless 30-minute database upgrade, done during business hours, breaks the target for the whole month. So this one requirement forces design decisions: upgrades without downtime, automatic failover, and careful operations.

### Asking the right questions { #s8 data-t=423 }

Requirements rarely arrive complete. You gather them by asking questions. Here is a practical checklist. Who are the users, and what are the three most important things they do? Focus on the core actions. A messaging app’s core action is sending and receiving a message, not changing a profile picture. How many users today, and in one to three years? Where are they in the world? Location affects [latency](../../glossary.md#latency){.term}, and sometimes law.

<div class="slide"><p class="intro">Before drawing anything, ask:</p><ol><li>Who are the users, and what are the 3 most important things they do?</li><li>How many users — today, and in 1-3 years? Where are they?</li><li>How much data does each action create? How long do we keep it?</li><li>How fast must it feel? How bad is downtime? How bad is data loss?</li><li>What is out of scope? What must we integrate with?</li></ol></div>

How much data does each action create, and how long must we keep it? Seven days, seven years, or forever? How fast must it feel? How bad is downtime: annoying, or does a hospital stop working? How bad is losing data: a lost like, or a lost payment? And finally, what is out of scope, and what existing systems must we connect to? Asking these questions out loud, and writing down the answers as assumptions, is exactly what senior engineers do, and it is what interviewers look for in [Chapter 29](../ch29/index.md).

### A requirements conversation, in practice { #s9 data-t=495 }

Here is what this sounds like in a real conversation. The engineer starts with users and the single most important action. The product manager answers: friends and family chatting, and sending and receiving text messages is everything. Then numbers and geography. About a million daily users at launch, maybe 5 million in two years, mostly in Nigeria and Kenya.

<div class="slide sides"><div><b>Engineer</b><ul><li>Who uses this, and what is the one thing they must be able to do?</li></ul></div><div><b>Product manager</b><ul><li>Friends and family chatting. Sending and receiving text messages is everything.</li></ul></div><div><b>Engineer</b><ul><li>How many people at launch, and in two years? Mostly which countries?</li></ul></div><div><b>Product manager</b><ul><li>About a million daily users, maybe five million in two years. Mostly Nigeria and Kenya.</li></ul></div><div><b>Engineer</b><ul><li>Do users need their full history on a new phone? Photos at launch?</li></ul></div><div><b>Product manager</b><ul><li>Full history, yes. Photos in version two.</li></ul></div></div>

That last answer matters: it suggests placing servers in or near Africa for low latency, and checking local data laws. Then the questions that hide big costs. Do users need full history on a new phone? Yes, which means we must store every message on our servers, not only on phones. Photos at launch? No, version 2.

That one answer, as we will see, changes storage needs by about a hundred times. Notice the engineer never proposed a technology. Requirements first, design second.

### Business requirements: the why behind the what { #s10 data-t=562 }

Behind the technical requirements sit business requirements: the reasons the system exists. The business goal might be: grow to 5 million users in two years. That tells us to design for growth, but not to build for 5 million on day one. The budget limits what we can run. 20,000 dollars a month rules out some designs immediately. The deadline matters too.

<figure markdown="span">![Picture: Business requirements: the why behind the what. It shows: Business goal; Deadline; grow to 5M users in 2 years; launch in 4 months; Design decisions; shaped by all four; Budget; Compliance; 20k / month infrastructure; EU data stays in the EU](../../assets/fig/04-10.webp){ width=1280 height=406 loading=lazy }</figure>

Launching in four months with three engineers means choosing familiar, managed tools over building everything ourselves. And compliance, meaning laws and regulations, can force design choices. For example, European privacy rules may require that European users’ data is stored in Europe. Healthcare and payment data have their own strict rules.

A design that is technically brilliant but breaks the budget, the deadline, or the law, is a bad design.

### Architectural constraints { #s11 data-t=625 }

Constraints are limits we must design within, whether we like them or not. Technical constraints come from what already exists: the company’s chosen cloud, an old billing system we must connect to, or mobile apps already installed on phones that cannot be updated instantly. Organizational constraints come from the people.

<div class="slide sides"><div><b>Technical</b><small>What already exists</small><ul><li>Must use the company’s cloud provider</li><li>Must connect to an old billing system</li><li>Mobile apps already shipped (old versions in use)</li></ul></div><div><b>Organizational</b><small>Who builds and runs it</small><ul><li>Team of 4, all Know Python + PostgreSQL</li><li>No one on call at night (yet)</li><li>Security team must approve new tools</li></ul></div><div><b>External</b><small>What the world imposes</small><ul><li>Data residency and privacy laws</li><li>Partner API limits: 100 calls/s</li><li>App store rules, payment industry rules</li></ul></div></div>

A team of four Python developers should probably not build the system in a language none of them know. If nobody is on call at night, the design must recover from failures automatically. External constraints come from the outside world: laws, a partner’s API that only allows 100 calls per second, or industry rules. Write constraints down next to the requirements.

They often eliminate options before you even start comparing them, which saves a lot of time.

### Quick check

{{ask 4/1}}
