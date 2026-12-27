---
title: "2. Computer networking fundamentals"
description: "Chapter 2 of System Design: From Zero to Advanced."
chapter: 2
---

# 2. Computer networking fundamentals

{{chapter_header}}

In [Chapter 1](../ch01/index.md), we designed a small messaging app. We drew an arrow from Alice’s phone to our server, and we said, “the request goes there.” In this chapter, we open up that arrow.
{ .lead }

### What is inside the arrow? { #s1 data-t=20 }

Alice is in Lagos. The chat server she talks to might be in a data center thousands of kilometers away. Her phone has never met that machine. It does not know where it is. There is no single cable between them.

<figure markdown="span">![An arrow goes from Alice’s phone into a box with a question mark, and on to a chat server on another continent.](../../assets/fig/02-01.webp){ width=1280 height=172 loading=lazy }</figure>

And yet, when she taps Send, her message arrives in a fraction of a second, unchanged, and unreadable to anyone along the way. How does her phone find the right computer among billions? How does the message cross dozens of other people’s machines safely? And why does a video call feel different from loading a web page? By the end of this chapter, you will be able to answer all three.

## By the end of this chapter you can

{{lessons}}
