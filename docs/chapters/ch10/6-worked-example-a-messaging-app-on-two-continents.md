---
title: "Worked example: a messaging app on two continents"
description: "Chapter 10, lesson 6 of System Design: From Zero to Advanced."
chapter: 10
lesson: 6
---

# Worked example: a messaging app on two continents

{{where}}

### The task: a messaging app on two continents: requirements { #s42 data-t=2411 }

This is the worked example of this chapter. The messaging app we began in [Chapter 1](../ch01/index.md) has grown, with millions of users in both Africa and Europe. We will design how its data is replicated across two regions. Requirements: sending and reading messages should feel instant, under 200 milliseconds, for everyone. The app must survive the loss of an entire region.

<div class="slide"><p class="intro">The messaging app now has users in Africa and Europe:</p><ol><li>Sending and reading messages should feel instant (&lt; 200 ms) for everyone</li><li>Survive the loss of a whole region</li><li>A user must always see their own changes</li><li>Usernames must be globally unique</li><li>Messages in a conversation appear in the same order for both people</li></ol></div>

A user must always see their own changes. Usernames must be unique worldwide. And both people in a conversation must see its messages in the same order. Notice that these requirements pull in different directions: instant for everyone suggests local copies and availability, while unique usernames and shared ordering suggest consistency. We will satisfy each with a different choice.

### Step 1: Three possible designs { #s43 data-t=2467 }

Step one: compare designs. Option one: a single leader in Europe for all data. Simple, and no conflicts, but every write from Africa crosses continents, adding around 150 to 200 milliseconds, and if Europe fails, nobody can write. Option two: a leader in each region, both accepting writes for all data.

<div class="slide wide"><table><thead><tr><th scope="col">Design</th><th scope="col">Writes from the far region</th><th scope="col">Region failure</th><th scope="col">Conflicts</th></tr></thead><tbody><tr><td>One leader for everything (in Europe)</td><td>Slow: ≈ 150-200 ms extra</td><td>Africa can’t write if Europe fails</td><td>None</td></tr><tr><td>Leader per region, all data everywhere</td><td>Fast</td><td>Survives</td><td>Frequent — same data, two leaders</td></tr><tr><td>Each conversation has a home region</td><td>Fast for most</td><td>Promote a follower</td><td>None for normal operation</td></tr></tbody></table></div>

Fast everywhere, but whenever two people change the same data in different regions, the leaders conflict, and merging conflicts in a chat history is messy. Option three: give each conversation a home region, usually where its creator lives. All writes for that conversation go to that region’s leader, while the other region keeps an asynchronous follower copy.

Most conversations are local, so most writes are fast, and since each conversation has exactly one leader, there are no conflicts in normal operation. We choose option three, a pattern often called home-region, or geo-partitioned, data.

### Step 2: The chosen architecture { #s44 data-t=2535 }

Step two: the architecture. Each region runs a full stack, and users connect to their nearest region, using the latency-based DNS from [Chapter 8](../ch08/index.md). Each region’s database is the leader for conversations whose home is that region.

<figure markdown="span">![Two regions. Ada in Lagos uses the Africa region, which leads the chats whose home is Africa. Bruno in Berlin uses the Europe region, which leads the chats whose home is Europe. Each region also keeps a copy of the other’s data. Both use one global username registry, where the regions must agree.](../../assets/fig/10-44.webp){ width=1280 height=563 loading=lazy }</figure>

Each region also holds an asynchronous follower copy of the other region’s conversations, so it can show them quickly, and take over if the other region fails. And one small, special component: a global username registry, replicated across regions with a consensus protocol, because usernames must be strongly consistent.

It handles only sign-ups and renames, a tiny fraction of traffic, so its slower, coordinated writes are acceptable.

### Step 3: Ada (Lagos) messages Bruno (Berlin) { #s45 data-t=2587 }

Step three: Ada in Lagos sends a message to Bruno in Berlin, in a conversation whose home is Africa. Her phone writes to the nearby African leader in about 20 milliseconds. The leader assigns the next sequence number in this conversation, 418, commits, and confirms: Ada sees her check mark.

<figure markdown="span">![A message from Ada to Bruno. Her phone sends it to the Africa region, about 20 ms. The leader gives it number 418, saves it, and confirms. The copy goes to the Europe region, about 90 ms, which pushes it to Bruno’s phone, about 20 ms. He sees number 418 in the right order.](../../assets/fig/10-45.webp){ width=1280 height=451 loading=lazy }</figure>

The message replicates to Europe asynchronously, taking roughly 90 milliseconds, and the European region pushes it to Bruno’s open connection. Bruno sees it about 130 milliseconds after Ada pressed Send. Because one leader assigns sequence numbers for the whole conversation, both see messages in exactly the same order, never relying on the phones’ clocks. That satisfies our ordering requirement.

### Step 3b: How much data crosses between regions? { #s46 data-t=2640 }

How much data must cross between the regions? Using [Chapter 4](../ch04/index.md)’s estimate, 40 million messages per day at 200 bytes is 8 gigabytes per day, and each is replicated to the other region once. 8 gigabytes per day is under one megabit per second on average, about four at peak. For text, the bandwidth is trivial.

<div class="slide sums"><p class="soft">40 million messages/day × 200 bytes = 8 GB/day written</p><p>Every message is replicated to the other region once: 8 GB/day cross-region</p><p class="key">8 GB ÷ 86,400 s ≈ 93 KB/s ≈ 0.74 Mbit/s average (× 5 at peak ≈ 3.7 Mbit/s)</p><p class="soft">Small for text — but cloud providers charge per GB between regions</p><p class="soft">Photos (Chapter 4: 800 GB/day) would cost 100× more to replicate → replicate on demand</p></div>

But remember the fallacy “transport cost is zero”. Cloud providers charge for every gigabyte between regions. And if photos were added, 800 gigabytes per day, replicating everything everywhere would cost a hundred times more. So media is usually stored in its home region, and copied to another region only when someone there actually views it. Estimation once again shapes the design.

### Step 4: When Bruno replies { #s47 data-t=2694 }

Step four: Bruno replies. Here is the cost of our design. The conversation’s leader is in Africa, so Bruno’s write must cross the continent: about 90 milliseconds each way, so he sees his check mark after roughly 200 milliseconds, while Ada gets hers in 20.

<div class="slide sums"><p class="soft">Bruno’s reply must go to the chat’s leader — in Africa</p><p>Berlin → Africa leader: ≈ 90 ms one way · commit · ack back ≈ 90 ms</p><p class="key">Bruno sees his ✓ after ≈ 180–200 ms (vs ≈ 20 ms for Ada)</p><p class="soft">His reply appears instantly on his own screen (optimistic UI), ✓ follows</p><p class="soft">If most of a chat’s messages come from Europe → move its home region</p></div>

200 milliseconds is still within our requirement, and the app hides it: Bruno’s message appears on his screen immediately, marked as “sending”, and the check mark arrives a moment later. This is called an optimistic user interface. And if a conversation turns out to be mostly European, the system can move its home region to Europe, during a quiet moment.

Every design has someone who pays a little latency. The skill is choosing who, and keeping it within the requirement.

### Step 5: Profiles: eventual, but read-your-writes { #s48 data-t=2748 }

Step five: profiles. Ada’s profile lives in her home region. When she renames herself, the write goes to the African leader, and for the next minute, her own profile reads also go there, so she always sees her change: she can read her own writes. Bruno reads Ada’s profile from his local European copy, which may be a second behind.

<figure markdown="span">![Ada renames herself. She writes and reads her own profile in Africa, her home, so she sees the new name at once. The copy in Europe is about 1 second behind, so Bruno, who reads there, sees the new name a moment later.](../../assets/fig/10-48.webp){ width=1280 height=517 loading=lazy }</figure>

For a moment, he might see her old name. That is eventual consistency, and for a display name, it is perfectly acceptable. Notice we did not make everything strongly consistent. We gave each kind of data the weakest guarantee that still satisfies its requirement, because weaker guarantees are faster and more available.

### Step 6: The link between regions breaks { #s49 data-t=2795 }

Step six: a network partition cuts the link between the regions. Both regions are running. What happens? Conversations homed in Africa, between African users, keep working normally in Africa, and the same in Europe. Most traffic is unaffected.

<figure markdown="span">![The connection between Africa and Europe is broken. Chats that have their home in one region still work there. Messages between the regions wait and are shown as sending. New usernames are refused if the registry has no majority.](../../assets/fig/10-49.webp){ width=1057 height=590 loading=lazy }</figure>

For cross-region conversations, a user can still read everything their region has, which may be slightly old, and send messages, which are queued and marked as “sending” until the link returns. We chose availability for chatting, with a delay, rather than errors. But the username registry chooses consistency.

If a region cannot reach a majority of the registry’s nodes, it refuses new sign-ups with a clear message: “Please try again in a few minutes.” Two people must never get the same name. One application, two different answers to CAP, each chosen by its business consequence. And when the link returns, queued messages flow, followers catch up, and everything converges.

### Step 6b: What the operators watch { #s50 data-t=2865 }

Distributed designs need distributed monitoring. The operators of our messaging app watch replication lag in both directions: normally well under a second, with an alert if it stays above five seconds. They watch the queue of cross-region messages waiting to be delivered, which should be empty except during a partition.

<div class="slide"><table><thead><tr><th scope="col">Signal</th><th scope="col">Normal</th><th scope="col">Alert when</th></tr></thead><tbody><tr><td>Replication lag Africa → Europe</td><td>≈ 0.1–0.5 s</td><td>&gt; 5 s for 2 minutes</td></tr><tr><td>Replication lag Europe → Africa</td><td>≈ 0.1–0.5 s</td><td>&gt; 5 s for 2 minutes</td></tr><tr><td>Queued cross-region messages</td><td>0</td><td>&gt; 0 for 1 minute</td></tr><tr><td>Username registry: nodes in majority</td><td>3 of 3</td><td>&lt; 3 (degraded), &lt; 2 (sign-ups down)</td></tr><tr><td>Leader term changes</td><td>rare</td><td>any unplanned change</td></tr></tbody></table></div>

They watch how many username registry nodes are healthy: with two of three, it still works, but is one failure away from refusing sign-ups. And any unplanned change of leader term deserves a look, because failovers should be rare. Each of these signals corresponds to a concept from this chapter: lag is eventual consistency made visible, and terms are leadership made visible.

### Step 7: A whole region fails { #s51 data-t=2915 }

Step seven: the African region fails entirely. The health monitor sees no heartbeats for 60 seconds, confirms the failure from several independent locations, to avoid reacting to a mere partition, and then promotes Europe’s follower copy of African conversations to be their leader. DNS starts sending African users to Europe. They experience higher latency, but the service works. Two hard truths.

<figure markdown="span">![A whole region fails. The health monitor gets no heartbeat from Africa for 60 seconds, and checks from several places. It makes Europe the leader for the African data, and DNS sends African users to Europe. The last second of writes may be missing. When Africa is back, it joins again as a follower.](../../assets/fig/10-51.webp){ width=1280 height=444 loading=lazy }</figure>

Because replication was asynchronous, the last second or so of messages that Africa accepted but had not yet replicated may be missing. That is the price of fast writes, measured as a recovery point objective in [Chapter 13](../ch13/index.md). And when Africa comes back, it must not act as a leader again, or two leaders would accept conflicting writes: split brain.

So it is fenced off, and rejoins as a follower until a deliberate switch back. Failover is where distributed systems are most dangerous, which is why it is automated carefully and practiced regularly.

### Step 7b: Bringing Africa back { #s52 data-t=2986 }

When the African region recovers, we do not simply switch back. First, it rejoins as a follower, and catches up on everything that happened in Europe while it was down. Then the team examines the second or so of messages Africa accepted but never replicated before it failed.

<div class="slide"><p class="intro">Failback is a planned operation, not an emergency:</p><ol><li>Africa rejoins as a follower and catches up on everything it missed</li><li>Reconcile the ≈ 1 s of writes it accepted but never replicated (repair or notify)</li><li>During a quiet hour: switch leadership back, with a new, higher term</li><li>Shift African users back gradually via DNS weights</li></ol></div>

Depending on the business, they are re-inserted carefully, or the affected users are told a message may not have been delivered. During a quiet hour, leadership of African conversations is switched back, with a new, higher term, so no outdated leader can interfere. And African users are shifted back gradually, by adjusting DNS weights.

Failback is treated as a planned operation, rehearsed in advance, because rushing it is how a recovered outage becomes a second one.

### Step 8: Each requirement, and the guarantee we chose { #s53 data-t=3041 }

Step eight: let’s review each requirement and the guarantee we chose. Instant messaging: home-region leaders, with ordering per conversation. Your own changes: read your own writes. Other people’s profiles: eventual consistency, about a second behind. Usernames: strong consistency through consensus. And surviving region loss: asynchronous followers promoted on failure, accepting that about a second of writes might be lost.

<div class="slide"><table><thead><tr><th scope="col">Requirement</th><th scope="col">Choice</th><th scope="col">Consistency</th></tr></thead><tbody><tr><td>Instant messaging for everyone</td><td>Home-region leaders + local reads</td><td>Ordered per chat</td></tr><tr><td>See your own changes</td><td>Route own reads to home leader</td><td>Read-your-writes</td></tr><tr><td>Others’ profiles</td><td>Local follower copy</td><td>Eventual (≈ 1 s)</td></tr><tr><td>Unique usernames</td><td>Consensus registry</td><td>Strong (CP)</td></tr><tr><td>Survive region loss</td><td>Async follower → promote</td><td>May lose ≈ 1 s of writes</td></tr></tbody></table></div>

A different guarantee for each kind of data, each justified by a requirement. That is the central lesson of distributed systems design: there is no single best consistency level, only the right one for each piece of data.
