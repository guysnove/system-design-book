---
title: "12. Microservices architecture"
description: "Chapter 12 of System Design: From Zero to Advanced."
chapter: 12
---

# 12. Microservices architecture

{{chapter_header}}

Few words in software generate as much excitement, and as much regret, as [microservices](../../glossary.md#microservices){.term}. In this chapter, we will understand what they are, the real problems they solve, the new problems they create, and how to decide honestly whether your system should use them.
{ .lead }

### When one codebase holds 200 engineers { #s1 data-t=24 }

The online shop from [Chapter 3](../ch03/index.md) has been a success. Its [monolith](../../glossary.md#monolith){.term} has grown to 2 million lines of code, and 200 engineers work on it. Now every release bundles changes from 20 teams. If the search team’s change has a bug, the whole release is rolled back, including the payments team’s urgent fix. A full test run takes three hours.

<figure markdown="span">![Picture: When one codebase holds 200 engineers. It shows: Search team; atalog team; The shop monolith; 2 million lines - 200 engineers; Mobile team; Payments team](../../assets/fig/12-01.webp){ width=1280 height=628 loading=lazy }</figure>

Deploying happens once a week, nervously, on Tuesday night. A memory leak in the image resizer crashes checkout. The teams spend more time coordinating than building. This is the situation microservices were created for. By the end of this chapter, you will know how to split such a system, and also why this shop, at ten engineers, should not have done so.

## By the end of this chapter you can

- Compare monolithic and microservices architectures honestly, with their real strengths and weaknesses.
- Draw service boundaries around business capabilities, which is the hardest and most important skill.
- Explain independent deployment, the database per service rule, and how services communicate.
- Apply the supporting patterns: gateways, discovery, [sagas](../../glossary.md#saga){.term}, [circuit breakers](../../glossary.md#circuit-breaker){.term}, and distributed tracing.
- Judge the operational cost, and recognize when microservices are the wrong choice.

Our demonstration converts the monolithic shop into independently deployable services, step by step.

{{lessons}}
