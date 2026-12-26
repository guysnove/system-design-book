---
title: "Quiz and practice"
description: "Chapter 20 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 20
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

1. Push, don’t poll. Use server-sent events for one-way streams, WebSockets for two-way communication, and long polling as a fallback.
2. Use thin, stateful gateways, route messages with a registry or publish-subscribe, keep business logic in stateless services, and always store before delivering.
3. Acknowledgements, per-chat sequence numbers, resync on reconnect, backpressure, and drained deployments are what make real-time systems reliable, not just fast.

!!! warning "People often say"

    **“With WebSockets, messages are delivered reliably.”**

    A WebSocket is only a fast pipe, and on mobile networks it breaks constantly. Reliability comes from storing messages first, acknowledgements, sequence numbers, and resynchronizing after every reconnect.

## Think it through

Try to answer in your own words before you open each answer.

??? question "A live football score page only needs updates from the server to the browser. Which technique fits best, and why?"

    Server-sent events. They are one-way, use plain HTTP, and reconnect automatically with the last event ID, which is simpler than WebSockets for this case.

??? question "Ada and Bruno are connected to different gateway servers. How does Ada’s message reach Bruno?"

    The chat service stores the message, finds Bruno’s gateway through the session registry, or publishes to Bruno’s channel, and that gateway pushes it down Bruno’s open connection.

??? question "Restarting a gateway with 200,000 connections overloads the other servers. What should you do?"

    Drain it instead. Stop accepting new connections, and ask clients to reconnect gradually, over about 60 seconds, with random jitter. Clients should also use exponential backoff with jitter.

## Check yourself

{{quiz}}

## Practice

Design live location tracking for a food delivery app. Couriers send their GPS position every four seconds, and customers watch one courier on a map. Choose the transport for couriers and for customers, and explain why. Estimate updates per second for 200,000 active couriers. And decide what happens when a courier’s phone goes through a tunnel.
