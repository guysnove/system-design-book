---
title: "What a distributed system is"
description: "Chapter 10, lesson 1 of System Design: From Zero to Advanced."
chapter: 10
lesson: 1
---

# What a distributed system is

{{where}}

### What is a distributed system? { #s3 data-t=128 }

A distributed system is a collection of independent computers that communicate only by sending messages over a network, and cooperate so that, to their users, they appear as a single coherent system. Three words in that definition matter. Independent: each computer has its own memory and its own clock, and can fail on its own.

<figure markdown="span">![Four computers work together over a network: two servers, a database and a cache. In the middle, the user sees only one service.](../../assets/fig/10-03.webp){ width=1280 height=664 loading=lazy }</figure>

Messages: they share nothing except what they send each other, and the network can delay or lose those messages. Single coherent system: the user should not notice the machinery.

Leslie Lamport, a pioneer of the field, described it with a famous joke: a distributed system is one in which the failure of a computer you did not even know existed can render your own computer unusable.

### Distributed systems you use every day { #s4 data-t=181 }

You already use distributed systems constantly. [DNS](../../glossary.md#dns){.term}, from [Chapter 2](../ch02/index.md), is a planet-wide distributed database of names. Email is a distributed system of independent providers relaying messages. A web search touches thousands of machines that each hold a piece of the index, and combine their answers in milliseconds. Online banking relies on replicated databases that must never lose a transaction.

<div class="slide"><table><thead><tr><th scope="col">System</th><th scope="col">Many machines doing…</th></tr></thead><tbody><tr><td>DNS</td><td>Millions of servers answering name lookups, with caching everywhere</td></tr><tr><td>Email</td><td>Servers worldwide relaying messages between providers</td></tr><tr><td>Web search</td><td>Thousands of machines holding pieces of an index, answering in milliseconds</td></tr><tr><td>Online banking</td><td>Replicated databases that must never lose a transaction</td></tr><tr><td>Multiplayer games</td><td>Servers keeping many players’ views of one world in sync</td></tr></tbody></table></div>

And multiplayer games keep many players’ views of one shared world in sync. Each of these makes different [trade-offs](../../glossary.md#tradeoff){.term} between speed, availability, and consistency, which is exactly what we will learn to analyze.

### Distributed vs parallel computing { #s5 data-t=228 }

Distributed computing is sometimes confused with parallel computing. Parallel computing usually means many processor cores inside one machine, sharing memory, communicating very quickly, and failing together. Its goal is mostly to finish one job faster. Distributed computing means many machines, connected only by a network, with no shared memory, failing independently. Its goals include scale, availability, and being close to users.

<div class="slide sides"><div><b>Parallel computing</b><small>Many cores, one machine (usually)</small><ul><li>Shared memory, very fast communication</li><li>Fails as a whole</li><li>Goal: finish one job faster</li></ul></div><div><b>Distributed computing</b><small>Many machines, a network between them</small><ul><li>No shared memory: only messages</li><li>Parts fail independently</li><li>Goals: scale, availability, locality</li></ul></div></div>

The two overlap, for example in big data processing across a cluster, as in [Chapter 23](../ch23/index.md). But the defining feature of distributed systems is that unreliable network in the middle.

### Why use many computers? { #s6 data-t=275 }

Why build distributed systems at all, if they are so hard? Four reasons. Scale: the data and traffic exceed what one machine can handle, as [Chapter 4](../ch04/index.md)’s estimates showed for our messaging app by year three. Availability: a single machine eventually fails, and so does a single data center building. To keep working, we need copies elsewhere.

<div class="slide"><p class="intro">We accept the difficulty because we need:</p><ol><li>Scale — more data and requests than any single machine can handle</li><li>Availability — keep working when a machine, or a building, fails</li><li>Latency — put data and computation close to users around the world</li><li>Isolation and organization — separate teams, services, and failure domains</li></ol></div>

[Latency](../../glossary.md#latency){.term}: the speed of light from [Chapter 2](../ch02/index.md) means users far from our servers wait. Placing data near them requires several locations. And organization: large companies split systems into services owned by separate teams, which run on separate machines.

Every one of these benefits comes with the same cost: the network now sits between parts of our program, and the network is not reliable.

### Where machines live: racks, zones, regions { #s7 data-t=331 }

It helps to picture where machines physically live, because failures follow geography. Servers sit in racks, maybe 40 per rack, sharing power and a network switch. A failed switch takes out a whole rack at once. Racks fill a data center building. Cloud providers call an independent building, or group of buildings, with its own power and networking, an availability zone.

<figure markdown="span">![From small to large. Racks of about 40 servers with shared power are inside a zone, which is a data center building. Zones with separate power and network are inside a region, for example Frankfurt, with three or more zones some kilometers apart.](../../assets/fig/10-07.webp){ width=1280 height=531 loading=lazy }</figure>

A fire or flood affects one zone. Several zones, a few kilometers apart, form a region, such as Frankfurt. Zones in a region are connected by fast links, round trips of a millisecond or two, so synchronous replication between zones is practical. Regions are hundreds or thousands of kilometers apart, so replication between them is usually asynchronous. This geography directly shapes the choices in this chapter.

### The fallacies of distributed computing { #s8 data-t=389 }

In the 1990s, engineers at Sun Microsystems, notably Peter Deutsch, listed the false assumptions that programmers new to distributed systems tend to make. They are known as the fallacies of distributed computing. The network is reliable. Latency is zero. [Bandwidth](../../glossary.md#bandwidth){.term} is infinite. The network is secure.

<div class="slide"><table><thead><tr><th scope="col">Programmers often assume…</th><th scope="col">Reality</th></tr></thead><tbody><tr><td>The network is reliable</td><td>Messages are lost, duplicated, delayed</td></tr><tr><td>Latency is zero</td><td>Every call costs milliseconds, sometimes seconds</td></tr><tr><td>Bandwidth is infinite</td><td>Big transfers take real time</td></tr><tr><td>The network is secure</td><td>Assume someone is listening (Chapter 19)</td></tr><tr><td>Topology doesn’t change</td><td>Servers come and go constantly</td></tr><tr><td>There is one administrator</td><td>Many teams, many providers</td></tr><tr><td>Transport cost is zero</td><td>Data transfer costs money, especially between regions</td></tr><tr><td>The network is homogeneous</td><td>Mixed hardware, software, and versions</td></tr></tbody></table></div>

Every one of these is false, and we have already met each reality in this book. “The topology does not change”, but servers come and go every minute with [autoscaling](../../glossary.md#autoscaling){.term}. “There is one administrator”, but there are many teams and providers. “Transport cost is zero”, but cloud providers charge for data crossing regions.

And “the network is homogeneous”, but it is a mix of hardware and versions. A good habit: whenever you draw an arrow between two machines, run through this list and ask which fallacy could hurt you.

### Quick check

{{ask 10/1}}
