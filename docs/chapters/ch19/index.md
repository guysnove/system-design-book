---
title: "19. Security in system design"
description: "Chapter 19 of System Design: From Zero to Advanced."
chapter: 19
---

# 19. Security in system design

{{chapter_header}}

Every system we have designed handles something valuable: messages, money, personal data. And some people will try to steal it, change it, or break it. Security is not a feature added at the end. It is a property of the design, and in this chapter we learn how to build it in, from the first diagram.
{ .lead }

### One missing check { #s1 data-t=27 }

A messaging app has a simple API. When Ada, user 1001, opens her chats, her phone requests `/chats/1001/messages`. The server checks that she is logged in, and returns the messages. Everything works, and all the tests pass. One day, a curious user changes the number in the request to 1002. The server checks: logged in? Yes.

<figure markdown="span">![A curious user, logged in as user 1001, asks for the messages of a chat. The messages API checks only that the user is logged in. Then it reads the database, which holds every user’s chats. The check that this chat belongs to this user is missing.](../../assets/fig/19-01.webp){ width=1280 height=172 loading=lazy }</figure>

And it returns another person’s private messages. Then 1003. A simple script could download every conversation on the platform. No encryption was broken. No password was guessed. The system checked who you are, but never checked whether you are allowed to see this chat.

This exact mistake, called broken access control, is ranked the number one web application security risk by OWASP, the Open Worldwide Application Security Project. By the end of this chapter, you will know how to design [authentication](../../glossary.md#authentication){.term}, [authorization](../../glossary.md#authorization){.term}, and encryption for a system like this, and how to think like the people who will try to break it.

## By the end of this chapter you can

- Use the CIA triad and [threat modeling](../../glossary.md#threat-model){.term} to decide what to protect, and from whom.
- Design authentication: storing passwords safely, multi-factor authentication, sessions and tokens, and the OAuth and OpenID Connect standards.
- Design authorization: roles, ownership checks, and the principle of [least privilege](../../glossary.md#least-privilege){.term}.
- Protect data, with TLS, encryption at rest, and key management.
- Defend against the most common attacks: injection, cross-site scripting, cross-site request forgery, server-side request forgery, brute force, and denial of service.

The worked example secures the messaging app’s login and API, end to end.

### Words you will meet in this chapter { #s3 data-t=161 }

Some words first. A vulnerability is a weakness an attacker could use. An exploit is a way of actually using it. The attack surface is every place an attacker can interact with your system: every endpoint, form, file upload, and open port. A hash is a one-way fingerprint of data: you cannot turn it back into the original.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Vulnerability</td><td>A weakness an attacker could use</td></tr><tr><td>Exploit</td><td>A way of actually using that weakness</td></tr><tr><td>Attack surface</td><td>All the places an attacker can interact with your system</td></tr><tr><td>Hash</td><td>A one-way fingerprint of data</td></tr><tr><td>Encryption</td><td>Scrambling data so only key holders can read it (reversible)</td></tr><tr><td>Token</td><td>A string that proves who you are, for a limited time</td></tr></tbody></table></div>

Encryption scrambles data so only key holders can read it, and it is reversible with the key. And a token is a string that proves who you are, for a limited time.

{{lessons}}
