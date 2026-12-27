---
title: "1. Introduction to system design"
description: "Chapter 1 of System Design: From Zero to Advanced."
chapter: 1
---

# 1. Introduction to system design

{{chapter_header}}

Welcome to [System](../../glossary.md#system){.term} Design, from Zero to Advanced. This is Chapter 1: Introduction to System Design. You do not need any experience with servers, networks, or databases to follow this book. If you have written a few small programs, with variables, functions, and loops, you are ready. We will build everything else together, one idea at a time.
{ .lead }

### A question to start with { #s1 data-t=26 }

Let’s begin with a question. Imagine Alice opens a messaging app on her phone. She types “hi Bob, are you free tonight?” and taps Send. Less than a second later, Bob’s phone buzzes, on the other side of the city. Or maybe on the other side of the world. So what happened in between? Where did the message go? Who stored it? And how did Bob’s phone know it had arrived? Now let’s make the question harder.

<figure markdown="span">![Alice’s phone sends a message into a box with a question mark, and the message comes out at Bob’s phone.](../../assets/fig/01-01.webp){ width=1280 height=203 loading=lazy }</figure>

What if it is not one Alice, but 1 million people, all sending messages at the same moment? Designing what goes inside that box is called system design.

## By the end of this chapter you can

- Explain what a system is, and what it means to design one.
- Tell apart three terms that people often mix up: system design, software design, and software architecture.
- Describe the difference between high-level design and low-level design.
- Separate [functional requirements](../../glossary.md#functional-req){.term} from [non-functional requirements](../../glossary.md#nonfunctional-req){.term}. Those are the two kinds of goals every system must meet.
- Draw a simple architecture diagram for a messaging app, and talk about its [trade-offs](../../glossary.md#tradeoff){.term}, meaning what we gain and what we give up with each decision.

### The thread through this book { #s3 data-t=116 }

Before we start, here is how the book fits together. Throughout these 30 chapters, we will keep coming back to one example: a messaging app. In this chapter, we will design its simplest possible version: a phone, a [server](../../glossary.md#server){.term}, and a [database](../../glossary.md#database){.term}. In later chapters, we will improve it step by step.

<div class="slide"><p class="intro">One app, growing chapter by chapter:</p><ol><li>Chapter 1 — a basic messaging app: phone, server, database</li><li>Chapters 2-9 — networking, APIs, storage, caching, load balancing, queues</li><li>Chapters 10-19 — distributed systems, reliability, cloud, security</li><li>Chapter 20 — real-time messaging</li><li>Chapter 30 — the complete, production-style design</li></ol></div>

We will learn how messages travel, how to store billions of them, and how to keep the app fast and running when computers fail. Real-time delivery comes in [Chapter 20](../ch20/index.md). And in the final chapter, we will put every piece together into one complete design. So the small app in this chapter is the seed. You will see it grow.

{{lessons}}
