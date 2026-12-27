---
title: "Quiz and practice"
description: "Chapter 2 of System Design: From Zero to Advanced: what to remember, a quiz and a task."
chapter: 2
lesson: quiz
---

# Quiz and practice

{{where}}

## What to remember

!!! warning "People often say"

    **“A faster internet plan makes every app faster.”**

    Not true. A faster plan means more bandwidth, which helps big downloads. But a chat message or an API call is limited by latency: distance and round trips. Doubling your bandwidth will not make a message to the other side of the world arrive noticeably sooner.

## Think it through

Try to answer in your own words before you open each answer.

??? question "Why would a live video call use UDP instead of TCP?"

    Because late audio or video is useless. UDP does not stop to resend lost packets, so the call keeps flowing. TCP would hold up everything behind a lost packet.

??? question "What does DNS do, and why can a long TTL cause problems?"

    DNS translates names into IP addresses. A long TTL means answers are cached longer, which is fast, but if the address changes, some users keep going to the old one until their copy expires.

??? question "A server is 100 milliseconds away, round trip. Roughly how long until the first response arrives on a brand new HTTPS connection, using TCP and TLS 1.3?"

    One round trip for TCP, one for TLS, and one for the request and response. Three times 100 milliseconds: about 300 milliseconds.

## Check yourself

{{quiz}}

## Practice

Trace what happens when you type a website’s name into a browser and press enter. Write each step, label the protocol used, count the round trips, and estimate the total time for a server 80 milliseconds away. As a bonus, try the commands `nslookup` and `ping` on your own computer, and see real DNS answers and real round trip times.
