---
title: "WhatsApp"
description: "Chapter 25, lesson 1 of System Design: From Zero to Advanced."
chapter: 25
lesson: 1
---

# WhatsApp

{{where}}

### WhatsApp: the product and its demands { #s6 data-t=214 }

Our running example throughout this book has been a messaging app, so this is a fitting place to start. The product: one-to-one and group messages, photos and videos, and voice and video calls. Used by billions of people, mostly on phones, many on slow or expensive mobile networks, where every byte matters.

<div class="slide"><ol><li>One-to-one and group messages, media, voice and video calls</li><li>Billions of users, mostly on mobile, many on slow or expensive networks</li><li>Messages must arrive, in order, exactly once — even after days offline</li><li>Privacy: end-to-end encryption by default</li></ol></div>

Messages must arrive, in order, and appear exactly once, even if a phone was offline for days. And privacy is a core promise: end-to-end encryption by default. Every requirement here maps to chapters we’ve studied: real-time delivery, reliability, and security.

### WhatsApp: hypothetical back-of-envelope { #s7 data-t=251 }

Before looking at facts, let’s estimate with the method of [Chapter 4](../ch04/index.md), using hypothetical round numbers, not WhatsApp’s real figures. Assume 2 billion users, each sending about 40 messages a day. That’s 80 billion messages a day, about 930,000 per second on average, and perhaps nearly 3 million per second at peak. Group chats multiply deliveries further.

<div class="slide sums"><p class="soft">Assume 2 billion users, each sends ~40 messages/day</p><p>80 billion messages/day ÷ 86,400 s ≈ 930,000 messages/s on average</p><p>Peak ~3× → ~2.8 M messages/s; group fan-out multiplies deliveries</p><p class="key">If ~500 M phones connected at peak and 1-2 M connections per server → a few hundred connection servers</p></div>

If around 500 million phones are connected at peak, and each server holds 1 to 2 million connections, as WhatsApp’s 2012 post suggests is possible, only a few hundred connection servers are needed. That’s how efficient connection handling turns into a small team and a modest fleet.

### WhatsApp: documented { #s8 data-t=302 }

What has WhatsApp documented? Its early engineers described building the server in Erlang, a language created at Ericsson for telephone switches, which handles huge numbers of lightweight concurrent processes. In a 2012 blog post, they reported more than 2 million simultaneous connections on a single server, the connection-per-server lever we discussed in [Chapter 20](../ch20/index.md).

<div class="slide sides"><div><b>Erlang on FreeBSD (WhatsApp engineering, 2012–2014)</b><ul><li>Server built in Erlang, a language designed for telecom switches</li><li>Blog (2012): over 2 million connections on a single server</li></ul></div><div><b>A small team (Sequoia Capital, investor, 2014)</b><ul><li>32 engineers when acquired by Facebook in 2014</li><li>More than 450 million monthly users at the time</li></ul></div><div><b>End-to-end encryption (WhatsApp white paper, 2016)</b><ul><li>Signal protocol for all messages and calls</li><li>Servers relay ciphertext they cannot read</li></ul></div></div>

When Facebook acquired WhatsApp in 2014, it had 32 engineers for more than 450 million monthly users, according to its investor Sequoia Capital. Simplicity was a deliberate strategy. And in 2016, WhatsApp published a white paper describing end-to-end encryption for all messages and calls, using the Signal protocol.

Its servers relay encrypted messages they cannot read, the design choice we weighed in [Chapter 19](../ch19/index.md).

### WhatsApp: hypothesis: delivering one message { #s9 data-t=364 }

Here’s our hypothesis for delivering one message, built from [Chapter 20](../ch20/index.md)’s tools, not from WhatsApp’s code. Ada’s phone encrypts the message for Bruno, and sends ciphertext over its persistent connection. The server acknowledges: one tick. It routes the message to the server holding Bruno’s connection. Bruno’s phone receives it and acknowledges, and Ada sees two ticks.

<figure markdown="span">![A WhatsApp message, as we imagine it. Ada’s phone sends an encrypted message to a connection server, which confirms with one check mark. It goes to the server that has Bruno’s connection, and to his phone, which confirms: two check marks for Ada. If Bruno is offline, the message is kept until it is delivered, and then deleted.](../../assets/fig/25-09.webp){ width=1280 height=496 loading=lazy }</figure>

If Bruno is offline, the message waits in an offline store until he reconnects. WhatsApp’s own help pages describe undelivered messages being kept on its servers for a limited time, and removed once delivered. So, unlike our earlier designs, the server is a relay, not a long-term archive: chat history lives on users’ devices, and in backups users control.

### WhatsApp: deep dive: what end-to-end encryption changes { #s10 data-t=419 }

The deep dive: what does end-to-end encryption change in the system design? Some things get easier: a server breach reveals no message content, there’s little message data to store on servers, and users trust the product. Other things get much harder.

<div class="slide sides"><div><b>Easier</b><ul><li>Server breach reveals no message content</li><li>Little message data to store on servers</li><li>Strong user trust</li></ul></div><div><b>Harder</b><ul><li>Multi-device: each device needs its own keys</li><li>Spam and abuse: work from metadata and user reports</li><li>Backups and search: on-device, or user-held keys</li></ul></div></div>

Supporting several devices means each device needs its own keys, and every message must be encrypted for each of them; WhatsApp added multi-device support years after launch. Fighting spam must rely on metadata, like sending patterns, and user reports, the feedback loop from [Chapter 24](../ch24/index.md). And backups and search move to the device, or use keys only the user holds. A security promise reshaped the whole architecture.

### WhatsApp: groups and media with encryption (documented in the white paper, simplified) { #s11 data-t=469 }

How do groups and media work with end-to-end encryption? WhatsApp’s security white paper describes both, and here is a simplified view. For groups, it uses sender keys: each sender shares a group key with every member once, through the pairwise encrypted channels.

<div class="slide sides"><div><b>Group messages: ‘sender keys’</b><ul><li>Sender shares a group key with each member once (encrypted pairwise)</li><li>Each message encrypted ONCE with that key</li><li>Server fans out one ciphertext to all members</li></ul></div><div><b>Media: encrypted blobs</b><ul><li>Phone encrypts the photo with a random key</li><li>Uploads the encrypted blob to storage</li><li>Message carries the key + pointer; storage never sees the photo</li></ul></div></div>

After that, each message is encrypted only once, and the server fans out the same ciphertext to all members, avoiding encrypting every message hundreds of times. For media, the phone encrypts the photo with a fresh random key, and uploads the encrypted file to storage. The message itself carries the key and a pointer to the file.

The storage service holds only unreadable data, while the CDN and pre-signed upload ideas of Chapters 16 and 21 still apply.

### WhatsApp: multi-device (documented: engineering blog, 2021) { #s12 data-t=524 }

In 2021, WhatsApp’s engineering blog described how it added multi-device support without breaking end-to-end encryption. Each device, phone, laptop, or tablet, has its own identity key, and can work even when the phone is offline.

<figure markdown="span">![One message, many devices. Ada’s phone encrypts the message separately for each device. The WhatsApp servers only pass the copies on: to Bruno’s phone, to Bruno’s tablet, and to Ada’s own laptop. Each device has its own key.](../../assets/fig/25-12.webp){ width=1280 height=507 loading=lazy }</figure>

When Ada sends a message, her phone encrypts it separately for each of Bruno’s devices, and for her own other devices, so her laptop shows the conversation too. The servers still only relay ciphertext. It’s a clear example of how a strong privacy promise turns a simple feature into a careful distributed design, and why it took years.

### WhatsApp: hypothesis: failure handling { #s13 data-t=569 }

How might such a system handle failures? Again, our hypothesis, using this book’s patterns. A phone offline for three days receives its waiting messages in order when it returns. A crashed connection server causes phones to reconnect, with jitter, to another server, resending anything unacknowledged. A duplicate caused by a retry is removed using the client’s message ID.

<div class="slide"><table><thead><tr><th scope="col">Failure</th><th scope="col">What the design does</th><th scope="col">Chapter</th></tr></thead><tbody><tr><td>Phone offline for 3 days</td><td>Messages wait server-side for a limited time, then delivered in order</td><td>20</td></tr><tr><td>Connection server crashes</td><td>Phones reconnect (with jitter) to another server; resend unacked</td><td>13,20</td></tr><tr><td>Duplicate send after retry</td><td>Client message ID deduplicated</td><td>13</td></tr><tr><td>Regional network problem</td><td>Phones connect to another region’s servers</td><td>16</td></tr></tbody></table></div>

And a regional network problem sends phones to another region’s servers. None of this is exotic: it’s acknowledgments, idempotency, and jittered reconnection, done very well, at enormous scale.

### WhatsApp: what it chose not to build (early years) { #s14 data-t=612 }

Part of WhatsApp’s efficiency came from what it chose not to build. Its founders were widely quoted, in the early years, describing a “no ads, no games, no gimmicks” philosophy: just messaging. Using the phone number as identity removed usernames and passwords to manage. And treating the server as a relay, not an archive, removed huge storage systems.

<div class="slide"><p class="intro">Widely reported product philosophy, early 2010s:</p><ol><li>No ads, no games, no gimmicks — ‘just messaging’</li><li>Phone number as identity: no usernames or passwords to manage</li><li>Server as relay, not archive</li><li>Every ‘no’ removed whole systems: ad serving, feeds, profile search</li></ol></div>

Every “no” removed whole subsystems: ad serving, news feeds, and profile search. In system design, the cheapest, most reliable component is the one you don’t build.

### WhatsApp: privacy shapes presence (settings documented; mechanics hypothesis) { #s15 data-t=652 }

WhatsApp’s app settings let users control who sees their “last seen” and online status: everyone, contacts, or nobody. That changes the presence system from [Chapter 20](../ch20/index.md): every presence update must be filtered per viewer, not simply broadcast. Read receipts can be turned off, so read events aren’t sent back.

<div class="slide"><table><thead><tr><th scope="col">Feature</th><th scope="col">User control</th><th scope="col">System consequence</th></tr></thead><tbody><tr><td>Last seen / online</td><td>Everyone, contacts, nobody (and exceptions)</td><td>Presence fan-out filtered per viewer</td></tr><tr><td>Read receipts</td><td>Can be turned off</td><td>Read events not sent back</td></tr><tr><td>Profile photo</td><td>Visibility settings</td><td>Access check on every fetch</td></tr></tbody></table></div>

And profile photo visibility means an access check on every fetch, the [authorization](../../glossary.md#authorization){.term} of [Chapter 19](../ch19/index.md). Privacy settings that look like simple toggles become rules applied on every message path.

### WhatsApp: lessons { #s16 data-t=690 }

Lessons from WhatsApp. Choose technology that fits the core problem: for WhatsApp, holding enormous numbers of mostly idle connections. And simplicity scales teams: a small set of features, done extremely well, allowed a tiny team to serve a huge audience. Storing less, relaying and deleting, reduces both cost and risk. And what not to copy: the lesson isn’t “use Erlang”.

<div class="slide"><ol><li>Pick technology that fits the core problem (huge numbers of connections) — Ch 20</li><li>Simplicity scales teams: few features, done extremely well</li><li>Store less: relay and delete reduces cost and risk — Ch 19</li><li>Don’t copy blindly: Erlang isn’t required; the fit is the lesson</li></ol></div>

It’s “choose tools that fit your hardest problem, and say no to complexity”. A different team, with different strengths, might succeed with Go or Java.

### Quick check

{{ask 25/1}}
