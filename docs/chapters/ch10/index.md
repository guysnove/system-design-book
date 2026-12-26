---
title: "10. Introduction to distributed systems"
description: "Chapter 10 of System Design: From Zero to Advanced."
chapter: 10
---

# 10. Introduction to distributed systems

{{chapter_header}}

This begins Part Three of the book. In the last chapters, we added more servers, [caches](../../glossary.md#cache){.term}, queues, and regions. Each step quietly turned our application into a distributed system. In this chapter, we face, directly, the strange new problems that appear when one program becomes many computers cooperating over a network.
{ .lead }

### Did the other side get my message? { #s1 data-t=27 }

A server in Lagos sends an update to a server in Frankfurt: Ada’s balance is now 70 dollars. It waits for a reply. Two seconds pass. Nothing. What happened? Maybe the message was lost on the way. Maybe Frankfurt received it, applied it, and the reply was lost. Maybe Frankfurt is just slow today. Maybe Frankfurt crashed.

<figure markdown="span">![Picture: Did the other side get my message?. It shows: No reply after 2 seconds…; update balance; Server in Frankfurt; Server in Lagos](../../assets/fig/10-01.webp){ width=1280 height=314 loading=lazy }</figure>

From Lagos, all four situations look exactly the same: silence. Should Lagos retry? Should it tell the user the update failed? Should other users still see the old balance? This single, uncomfortable question, did the other side get my message, is the heart of distributed systems. By the end of this chapter, you will know how engineers reason about it.

## By the end of this chapter you can

- Define a distributed system, and explain why we build them despite the difficulty.
- Describe network failures and [partial failures](../../glossary.md#partial-failure){.term}, and why they make everything harder.
- Explain [replication](../../glossary.md#replication){.term}, consistency, [availability](../../glossary.md#availability){.term}, and fault tolerance, the vocabulary every later chapter uses.
- State the famous [CAP theorem](../../glossary.md#cap){.term} correctly, which many people do not, and its extension called PACELC.
- Explain how services find each other, and the basics of getting many machines to agree.

Our demonstration designs a messaging app whose data is replicated across two continents.

{{lessons}}
