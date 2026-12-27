---
title: "Requirements"
description: "Chapter 30, lesson 1 of System Design: From Zero to Advanced."
chapter: 30
lesson: 1
---

# Requirements

{{where}}

### Relay: functional requirements { #s6 data-t=244 }

Step one: requirements, starting with functional ones, and a phase for each, the scoping skill from [Chapter 29](../ch29/index.md). Version 1 includes one-to-one and group messaging, up to a thousand members, with receipts and ordering per chat; offline delivery, and up to four devices per user; and photos and short videos up to two minutes.

<div class="slide"><table><thead><tr><th scope="col">Area</th><th scope="col">Requirement</th><th scope="col">Phase</th></tr></thead><tbody><tr><td>Messaging</td><td>1:1 and groups (≤ 1,000), text, receipts, ordering per chat</td><td>v1</td></tr><tr><td>Offline &amp; devices</td><td>Offline delivery; up to 4 devices per user</td><td>v1</td></tr><tr><td>Media</td><td>Photos and short videos (≤ 2 min)</td><td>v1</td></tr><tr><td>Presence &amp; typing</td><td>Best effort</td><td>v1</td></tr><tr><td>Search</td><td>Search your own messages</td><td>v2</td></tr><tr><td>Safety</td><td>Spam detection, reporting, blocking</td><td>v1</td></tr><tr><td>Calls</td><td>Voice/video</td><td>later</td></tr></tbody></table></div>

Also presence and typing, best effort; and safety: spam detection, reporting, and blocking, from day one, because spam arrives the day you launch. Searching your own messages comes in version 2. Voice and video calls come later. Writing phases down is how a lead keeps a team focused.

### The clarifying conversation with “the business” { #s7 data-t=290 }

Before writing requirements, the engineering lead talks with the product manager. Which markets first, and how many users in year one? Europe and Latin America, about 20 million daily users. That one answer shapes regions, data residency, and capacity. Must messages be end-to-end encrypted at launch? Planned, but not for launch: a phasing decision.

<figure markdown="span">![Three questions before the design. The engineering lead asks: which markets first, and how many users? Europe and Latin America, about 20 million daily users. Must messages be end-to-end encrypted at launch? Planned, but not for launch. What hurts most: a lost message, or a delay of 1 second? A lost message is never acceptable.](../../assets/fig/30-07.webp){ width=1280 height=444 loading=lazy }</figure>

And what hurts most, a lost message or a one-second delay? A lost message. It must never happen in everyday failures, and even a destroyed region may cost at most about a second. Now we know durability outranks latency. Three questions, and the design’s priorities are set.

### Who uses Relay? { #s8 data-t=331 }

Who actually uses Relay? Ada, 34, lives in family groups, shares lots of photos, and switches between her phone and laptop, so multi-device sync matters. Bruno, 19, has dozens of chats and sends voice notes, often on a weak mobile network, so reconnection and small payloads matter.

<div class="slide sides"><div><b>Ada, 34</b><ul><li>Family groups, many photos</li><li>Switches between her phone and laptop → multi-device sync</li></ul></div><div><b>Bruno, 19</b><ul><li>Dozens of chats, voice notes</li><li>Often on a weak mobile network → reconnection, small payloads</li></ul></div><div><b>Carla, 52</b><ul><li>Mostly one-to-one chats</li><li>An old phone → a light client that just works</li></ul></div><div><b>Support agent</b><ul><li>Reviews spam reports</li><li>Needs good tools, but no open access to messages</li></ul></div></div>

Carla, 52, mostly chats one-to-one on an old phone; Relay must just work, with a light client. And a support agent reviews spam reports, needing good tools, but not open access to people’s messages. Each persona turns into concrete requirements, and helps us decide what matters most.

### Relay: non-functional requirements { #s9 data-t=377 }

Non-functional requirements, each linked to its chapter. 20 million daily users in year one, with 8 million concurrent at peak. Delivery within 300 milliseconds at p99, in the same region, to online recipients. Never lose an acknowledged message when a server, a database node, or a whole zone fails. If an entire region is destroyed, we accept losing at most about one second of messages. 99.95% availability for sending, with a zone failure invisible to users. TLS everywhere, encryption at rest, and support for data protection deletion requests.

<div class="slide"><table><thead><tr><th scope="col">Quality</th><th scope="col">Target</th><th scope="col">Chapter</th></tr></thead><tbody><tr><td>Scale (year 1)</td><td>20 M daily users; 8 M concurrent at peak</td><td>4</td></tr><tr><td>Delivery latency</td><td>p99 &lt; 300 ms same region, online recipient</td><td>20</td></tr><tr><td>Durability</td><td>No acknowledged message lost if a server, database node or zone fails; at most ~1 s lost if a whole region is destroyed</td><td>10, 13</td></tr><tr><td>Availability</td><td>Send: 99.95%; zone failure invisible</td><td>13</td></tr><tr><td>Privacy &amp; security</td><td>TLS everywhere, encryption at rest, GDPR deletion</td><td>19</td></tr><tr><td>Cost</td><td>≤ $0.01 per daily user per month</td><td>16</td></tr></tbody></table></div>

And a cost target: at most one cent per daily user per month. Every later decision will point back to one of these lines.

### Assumptions, written down { #s10 data-t=421 }

Assumptions, written down explicitly, so they can be checked and revised later. Peak traffic is three times the average, with evening peaks in each region. The average message reaches two and a half recipients, and 1% of chats have more than a hundred members. 5% of messages carry media, averaging one and a half megabytes after processing.

<div class="slide"><p class="intro">Explicit, so they can be checked and revised:</p><ol><li>Peak = 3× average; evening peaks in each region</li><li>Average group size 2.5 recipients; 1% of chats have &gt; 100 members</li><li>5% of messages carry media; average 1.5 MB after processing</li><li>Users keep history ‘forever’ on server (until E2EE phase)</li><li>Data residency: EU users’ data stored in the EU</li></ol></div>

Users keep their history on the server, until the encryption phase. And European users’ data is stored in Europe. When an assumption turns out wrong, everyone knows exactly which parts of the design to revisit.

### In scope vs out of scope (v1) { #s11 data-t=462 }

Being explicit about scope protects the design. In scope for version 1: one-to-one and group chats up to a thousand members; text, photos, short videos, and voice notes; receipts, presence, and push; up to four devices; and spam reporting and blocking.

<div class="slide sides"><div><b>In scope</b><ul><li>1:1 and group chats (≤ 1,000)</li><li>Text, photos, short videos, voice notes</li><li>Receipts, presence, push</li><li>Up to 4 devices</li><li>Spam reporting and blocking</li></ul></div><div><b>Out of scope</b><ul><li>Voice and video calls</li><li>Channels with millions of followers</li><li>Payments</li><li>End-to-end encryption (phase 3)</li><li>Message search (phase 2)</li></ul></div></div>

Out of scope: voice and video calls, broadcast channels with millions of followers, payments, end-to-end encryption, which comes in phase three, and message search, in phase two. Saying no clearly is not laziness. It lets the team build the core well, and it tells reviewers exactly what this design does and doesn’t promise.

### Quick check

{{ask 30/1}}
