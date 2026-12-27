---
title: "What “real-time” means"
description: "Chapter 20, lesson 1 of System Design: From Zero to Advanced."
chapter: 20
lesson: 1
---

# What “real-time” means

{{where}}

### What “real-time” means { #s4 data-t=174 }

First, what does real-time mean? In engineering, hard real-time means deadlines that must never be missed, measured in microseconds or milliseconds, like a car’s braking system. Missing one is a catastrophe. That is a different field, using special operating systems.

<div class="slide wide"><table><thead><tr><th scope="col">Kind</th><th scope="col">Deadline</th><th scope="col">Example</th><th scope="col">If late…</th></tr></thead><tbody><tr><td>Hard real-time</td><td>Microseconds–ms, guaranteed</td><td>Car brakes, pacemakers</td><td>Catastrophe</td></tr><tr><td>Soft real-time (this chapter)</td><td>~100 ms – 1 s, usually</td><td>Chat, live scores, ride maps, games</td><td>Worse experience</td></tr><tr><td>Near real-time</td><td>Seconds – minutes</td><td>Analytics dashboards, feeds</td><td>Stale numbers</td></tr></tbody></table></div>

This chapter is about soft real-time: updates that should arrive within about a hundred milliseconds to a second, most of the time, like chat messages, live scores, the car moving on a ride-sharing map, or a multiplayer game. If an update is late, the experience is worse, but nothing explodes. And near real-time means seconds to minutes, like analytics dashboards. Knowing which one you need shapes the whole design.

### An analogy: letters, phone calls, and radio { #s5 data-t=226 }

An analogy. Polling is like walking to your mailbox every hour: usually it’s empty, and when news does arrive, it waits until you look. A WebSocket is like a phone call: the line stays open, and either side can speak at any moment. But keeping the line open costs something, even in silence.

<div class="slide sides"><div><b>Checking the mailbox</b><ul><li>Walk to the mailbox every hour: polling</li><li>Usually empty; news waits until you look</li></ul></div><div><b>A phone call</b><ul><li>The line stays open; either side speaks any time: WebSocket</li><li>Costs something just to keep the line open</li></ul></div><div><b>A radio station</b><ul><li>One broadcaster, many listeners: SSE / pub-sub</li><li>Listeners don’t talk back on the same channel</li></ul></div></div>

And server-sent events, or publish-subscribe, are like a radio station: one broadcaster, many listeners, who don’t talk back on the same channel. Each fits different needs, and real systems use all three.

### How fast is “instant”? { #s6 data-t=265 }

How fast is “instant” for a human? Usability research, popularized by Jakob Nielsen, gives three rough limits. About 100 milliseconds feels instant, like a button reacting to your tap. About one second still feels connected: a message arriving, or a map updating, doesn’t break your flow. Around ten seconds, attention drifts, and people wonder if something is broken.

<div class="slide sums"><p class="soft">~100 ms: feels instant (typing, button feedback)</p><p class="soft">~1 s: still feels connected (message arrives, map updates)</p><p class="soft">~10 s: attention drifts; users wonder if it’s broken</p><p class="key">Budget for a chat message: network up 40 ms + server 20 ms + network down 40 ms ≈ 100 ms</p></div>

So for a chat message between two people in the same region, a good target is about 100 milliseconds end to end: perhaps 40 milliseconds of network to the server, 20 inside the server, and 40 back down. That budget is impossible with polling every two seconds, so let’s look at better techniques.

### When you don’t need real-time push { #s7 data-t=317 }

Before adding real-time features everywhere, remember they cost money and complexity. You don’t need push when data changes rarely, like a profile page or settings. Or when users don’t watch it live, like a monthly report; when refreshing on screen open is enough, like order history; or when polling every 30 to 60 seconds is perfectly acceptable, like checking the status of a long job. Use real-time where waiting would genuinely hurt the experience.

<div class="slide"><p class="intro">Persistent connections add cost and complexity. Skip them when:</p><ol><li>Data changes rarely (profile pages, settings)</li><li>Users don’t watch it live (monthly reports)</li><li>A refresh on screen-open is enough (order history)</li><li>Polling every 30-60 s is acceptable (job status)</li></ol></div>

### Quick check

{{ask 20/1}}
