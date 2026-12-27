---
title: "29. System design interviews"
description: "Chapter 29 of System Design: From Zero to Advanced."
chapter: 29
---

# 29. System design interviews

{{chapter_header}}

Many engineering jobs, especially senior and lead roles, include a system design interview: 45 to 60 minutes to design something like a chat app or a news feed, while explaining your thinking. You already know the material. In this chapter, we learn how to use it under time pressure: a [framework](../../glossary.md#interview-framework){.term}, the language of trade-offs, two complete worked examples, and the mistakes to avoid.
{ .lead }

### Two candidates, same question: “Design a chat app” { #s1 data-t=35 }

Two candidates get the same question: “Design a chat app.” Candidate A starts drawing within ten seconds: Kafka, Cassandra, Kubernetes, microservices. They never ask how many users there are, or what features matter. They run out of time before discussing a single trade-off. The interviewer’s note: “Knows buzzwords.” Candidate B asks four questions first, such as “One-to-one and groups?”, “How many users?” and “Must messages survive while a phone is offline?” They draw a simple design, then scale only the parts that need it, and keep saying “I’d choose this, because…”

<div class="slide sides"><div><b>Candidate A</b><small>Starts drawing in 10 seconds</small><ul><li>‘Kafka, Cassandra, Kubernetes, microservices…’</li><li>Never asks how many users</li><li>Runs out of time before any trade-off</li><li>Interviewer: ‘knows buzzwords’</li></ul></div><div><b>Candidate B</b><small>Asks 4 questions first</small><ul><li>‘1:1 and groups? How many users? Must messages survive offline?’</li><li>Simple design first, then scales the hot spots</li><li>Names trade-offs: ‘I’d choose X because…’</li><li>Interviewer: ‘I’d trust them with our system’</li></ul></div></div>

The interviewer’s note: “I’d trust them with our system.” Same knowledge, different process. By the end of this chapter, you’ll have candidate B’s process, practiced on two complete examples.

## By the end of this chapter you can

- Explain what interviewers actually evaluate, which is not what most candidates think.
- Run a time-boxed framework for a 45 to 60-minute interview.
- Communicate trade-offs clearly, and handle “what if” questions calmly.
- Work through two classic questions end to end: design a chat app, and design a news feed.
- Prepare effectively, and avoid the most common mistakes.

### Words you will meet in this chapter { #s3 data-t=130 }

A few words first. The prompt is the interview question, often deliberately vague. Functional requirements say what the system does; non-functional requirements say how well: speed, scale, and reliability. A back-of-envelope estimate is a quick, rounded calculation that guides decisions. A [deep dive](../../glossary.md#deep-dive){.term} is a detailed discussion of one hard part.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Prompt</td><td>The interview question, often deliberately vague</td></tr><tr><td>Functional / non-functional</td><td>What it does / how well (speed, scale, reliability)</td></tr><tr><td>Back-of-envelope</td><td>Quick, rounded estimates to guide decisions</td></tr><tr><td>Deep dive</td><td>Detailed discussion of one hard part</td></tr><tr><td>Signal</td><td>Evidence the interviewer records about a skill</td></tr><tr><td>Fan-out</td><td>Delivering one item to many recipients</td></tr></tbody></table></div>

A signal is evidence the interviewer records about one of your skills. And [fan-out](../../glossary.md#fan-out){.term} means delivering one item to many recipients, the heart of this chapter’s second example.

### An analogy: an architect meeting a client { #s4 data-t=171 }

An analogy: an architect meeting a client to design a house. A good architect listens first: “How many people live here? Does anyone work from home?” A bad one starts drawing their favorite house. Then they sketch a rough plan the client can react to, and add detail where the client cares most.

<div class="slide sides"><div><b>Listen first</b><ul><li>‘How many people live here? Do you work from home?’</li><li>Not ‘let me draw my favorite house’</li></ul></div><div><b>Sketch, then refine</b><ul><li>A rough floor plan the client can react to</li><li>Details where the client cares most</li></ul></div><div><b>Explain the trade-offs</b><ul><li>‘An open kitchen is bright, but noisier’</li><li>The client decides with you</li></ul></div></div>

And they explain trade-offs: an open kitchen is bright, but noisier. The client decides with them. A system design interview is exactly this meeting, with the interviewer as your client.

{{lessons}}
