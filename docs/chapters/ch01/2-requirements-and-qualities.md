---
title: "Requirements and qualities"
description: "Chapter 1, lesson 2 of System Design: From Zero to Advanced."
chapter: 1
lesson: 2
---

# Requirements and qualities

{{where}}

### Two kinds of requirements { #s11 data-t=629 }

Every design starts from requirements. A requirement is something the system must do, or a quality it must have. There are two kinds, and telling them apart is one of the most useful skills in this book. Functional requirements describe what the system does: the features. For our messaging app: users can send a text message. Users can read a conversation.

<div class="slide sides"><div><b>Functional requirements</b><small>WHAT the system does</small><ul><li>Users can send a text message</li><li>Users can read a conversation</li><li>Users can sign in</li></ul></div><div><b>Non-functional requirements</b><small>HOW WELL it does it</small><ul><li>Message arrives within 1 second</li><li>Messages are never lost</li><li>Works for 1,000 → 1,000,000 users</li><li>Easy to update safely</li></ul></div></div>

Users can sign in. A simple test: if you can describe it as a button or an action a user takes, it is usually functional. Non-functional requirements describe how well the system does those things. Messages should arrive within one second. Messages should never be lost. The app should work for a thousand users today, and a million next year.

And engineers should be able to update it without breaking it. Here is the key insight. Two systems can have exactly the same features, and yet need completely different designs, because their non-functional requirements differ. A chat app for ten classmates and a chat app for a hundred million people do the same thing. They are not built the same way.

In the next few minutes, we will look at four of the most important non-functional qualities: scalability, reliability, [availability](../../glossary.md#availability){.term}, and maintainability.

### Scalability { #s12 data-t=716 }

First, scalability. Scalability is a system’s ability to handle more work, more users, more data, more requests, by adding resources, without being redesigned from scratch. Imagine our single server starts to struggle. We have two basic options. Option one: replace it with a bigger, more powerful machine. More processor cores, more memory. This is called vertical scaling, or scaling up.

<figure markdown="span">![Two ways to grow from one small server. Vertical scaling: use one bigger server. Horizontal scaling: use three servers next to each other.](../../assets/fig/01-12.webp){ width=1280 height=706 loading=lazy }</figure>

It is simple, because nothing else changes. But there is always a biggest machine you can buy, it gets expensive, and it is still just one machine. Option two: add more machines of the same size, and share the work between them. This is called horizontal scaling, or scaling out. In principle, you can keep adding machines.

But now you need something to split the traffic, and the machines must coordinate. [Chapter 8](../ch08/index.md) is all about this. For now, remember the two words: scale up means bigger, scale out means more.

### Reliability { #s13 data-t=785 }

Second, reliability. Amazon’s Well-Architected Framework describes reliability as a workload’s ability to perform its intended function correctly and consistently, whenever it is expected to. For a messaging app, being reliable means: the right message reaches the right person, messages appear in the order they were sent, and each message is delivered once. It is not lost, and it is not shown twice.

<figure markdown="span">![A message goes from Alice through the server to Bob. A reliable system delivers the right message, to the right person, in the right order, once, and does not lose it.](../../assets/fig/01-13.webp){ width=1280 height=338 loading=lazy }</figure>

One important idea: in large systems, hardware failure is normal, not rare. Disks die. Networks drop. So reliable systems are not built from parts that never fail. They are built to keep working correctly even when parts fail. We call that fault tolerance, and [Chapter 13](../ch13/index.md) covers it in depth.

### Availability: counting the nines { #s14 data-t=839 }

Third, availability. Availability is the fraction of time a system is up and able to answer requests. It is usually written as a percentage, and engineers describe it by counting nines. Let’s actually calculate what these numbers mean. A year has 365 days, times 24 hours, which is 8,760 hours. The allowed downtime is one minus the availability, multiplied by 8,760 hours.

<div class="slide"><table><thead><tr><th scope="col">Availability</th><th scope="col">Nickname</th><th scope="col">Max downtime per year</th></tr></thead><tbody><tr><td>99%</td><td>two nines</td><td>≈ 3.65 days (87.6 hours)</td></tr><tr><td>99.9%</td><td>three nines</td><td>≈ 8.76 hours</td></tr><tr><td>99.99%</td><td>four nines</td><td>≈ 52.6 minutes</td></tr><tr><td>99.999%</td><td>five nines</td><td>≈ 5.3 minutes</td></tr></tbody></table><p class="after">Downtime = (1 − availability) × 8,760 hours in a year. 365 days × 24 hours = 8,760 hours.</p></div>

At 99%, 1% of the year can be downtime. 1% of 8,760 is 87.6 hours. That is more than three and a half days. 99% sounds great, but for a messaging app, that is a lot of angry users. Three nines, 99.9%, allows a tenth of that: about 8.76 hours per year.

Four nines allows about 52 and a half minutes per year. Multiply 8.76 hours by 60 to get minutes, 525.6, then divide by ten. 52.56 minutes. And five nines allows only about five minutes per year. Notice the pattern. Each extra nine cuts the allowed downtime by ten.

And in practice, each extra nine costs a lot more money and effort, because you need spare machines, spare data centers, and very careful operations. That is our first real trade-off: more availability costs more.

### Available is not the same as reliable { #s15 data-t=946 }

Students often confuse availability and reliability, so let’s separate them with two broken examples. On the left: a system that is available but not reliable. It is always up. It answers every request instantly. But one message in a thousand silently disappears. It is there, but you cannot trust it. On the right: a system that is reliable but not very available.

<div class="slide sides"><div><b>Available, but not reliable</b><small>It answers… with the wrong result</small><ul><li>App opens instantly</li><li>But some messages silently vanish</li><li>Users stop trusting it</li></ul></div><div><b>Reliable, but not available</b><small>Always correct… when it is up</small><ul><li>Every message is correct</li><li>But the service is down for hours</li><li>Users cannot use it at all</li></ul></div></div>

Every message it handles is perfect. But it goes down for hours every week. You can trust it, when you can reach it. A good messaging app needs both. Available means: can I reach it right now? Reliable means: does it do the right thing? Keep those two questions separate in your head.

### Maintainability { #s16 data-t=996 }

Fourth, maintainability. Most of the cost of software comes after the first version ships: fixing bugs, adding features, and keeping it running. Maintainability asks: can people keep this system healthy for years? It has three parts. First, it is understandable: a new engineer joining the team can learn how it works without months of confusion.

<div class="slide"><p class="intro">Can people keep this system healthy for years?</p><ol><li>Understandable — a new engineer can learn how it works</li><li>Changeable — new features without breaking old ones</li><li>Operable — easy to monitor, deploy, and fix at 3 a.m.</li></ol></div>

Second, it is changeable: you can add a feature, like photo messages, without breaking text messages. And third, it is operable: it is easy to watch, easy to deploy, and easy to fix when something goes wrong in the middle of the night. Think of the wiring in a house.

If every cable is labeled and neatly organized, an electrician fixes a problem in ten minutes. If it is a tangle, a small fix takes days and risks a fire. Simple, clearly organized designs are easier to maintain.

### The language of architecture diagrams { #s17 data-t=1058 }

Now that we have the vocabulary, let’s learn to draw. Architecture diagrams are the main way engineers communicate designs. Throughout this book, every diagram uses the same shapes and colors, so you can read them at a glance. A blue rounded box is a client: anything the user touches, like a phone app or a browser.

<figure markdown="span">![The shapes used in this book. Boxes with a colored edge: client is blue, server is green, cache is red, load balancer is teal, message queue is purple. A cylinder is a database. A solid arrow is a call that waits for the answer. A dashed arrow is a message that does not wait. An orange dot is a request that is travelling.](../../assets/fig/01-17.webp){ width=1280 height=569 loading=lazy }</figure>

A green box is a server, running our application code. And an orange cylinder is a database. In later chapters, you will meet more shapes. A red box for a cache, which is fast temporary storage. A teal box for a load balancer, which shares traffic between servers.

And a purple box for a message queue, which holds work to be done later. Arrows show who talks to whom. A solid arrow is a synchronous call: the sender waits for an answer, like a phone call. A dashed arrow is asynchronous: the sender drops off a message and moves on, like leaving a voicemail.

And a moving dot shows a request travelling right now. Three rules for good diagrams. Label every box with what it does. Make arrows show the direction of the request. And never draw everything at once. Start simple and add detail as you explain it, exactly as we do in this book.

### Every decision is a trade-off { #s18 data-t=1146 }

The last core idea of this chapter is the most important one in the whole book. In system design, there is almost never a perfect answer. Every decision is a trade-off: you gain something, and you pay for it with something else. Simplicity versus scalability. One server is easy to build and understand.

<figure markdown="span">![Four scales, each with two sides that pull against each other: simplicity or scalability, lower cost or higher availability, speed or up-to-date data, shipping fast or building for the future.](../../assets/fig/01-18.webp){ width=1280 height=539 loading=lazy }</figure>

Many servers handle more users, but add coordination, complexity, and new ways to fail. Lower cost versus higher availability. We just saw that every extra nine requires spare machines and more operations work. Speed versus up-to-date data. Keeping copies of data close to users makes the app faster, but a copy can be slightly out of date.

We will study this carefully when we reach caching, and again with distributed databases. And shipping fast versus building for the future. A startup that spends a year designing for a hundred million users may run out of money before it gets its first thousand.

So when someone asks, what is the best database, or what is the best architecture, the honest answer is: it depends. But it depends is only the start of an answer. A good engineer always continues: it depends on these requirements, and here is the trade-off I would choose, and why.

### Quick check

{{ask 1/2}}
