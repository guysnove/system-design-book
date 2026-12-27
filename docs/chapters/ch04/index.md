---
title: "4. Requirements and capacity estimation"
description: "Chapter 4 of System Design: From Zero to Advanced."
chapter: 4
---

# 4. Requirements and capacity estimation

{{chapter_header}}

So far, we have designed systems by shape: clients, servers, databases, and arrows. In this chapter, we add numbers. How many requests? How much storage? How many servers? By the end of this chapter, you will be able to answer those questions in a few minutes, with a pen and paper.
{ .lead }

### Two ways to get it wrong { #s1 data-t=29 }

Here are two true-to-life stories. Startup A launches a ticket-selling app on one small server. A famous band announces a tour, 50 times more people arrive than anyone expected, and the site goes down for the whole sale. The tickets, and the customers, go to a competitor. Startup B is afraid of that, so it rents 200 servers before launch.

<figure markdown="span">![Two startups that did not estimate. Startup A had one small server. On launch day 50 times more users came than expected, and the site went down. Startup B bought 200 servers. In the first year it used 3% of them, and the money was gone.](../../assets/fig/04-01.webp){ width=1280 height=290 loading=lazy }</figure>

A year later, it is using 3% of them, and it has spent its money on idle machines. Both teams made the same mistake: they never estimated. [Capacity estimation](../../glossary.md#capacity-estimate){.term} is how engineers avoid both disasters. Not with perfect predictions, but with reasonable numbers, stated assumptions, and a safety margin.

## By the end of this chapter you can

- Gather requirements by asking the right questions, including the business requirements behind them.
- Identify the constraints that limit what we may build.
- Use the standard traffic measures: daily active users, monthly active users, [requests per second](../../glossary.md#rps){.term}, and [peak traffic](../../glossary.md#peak){.term}.
- Estimate storage, [bandwidth](../../glossary.md#bandwidth){.term}, [throughput](../../glossary.md#throughput){.term}, and growth.
- Put it all together in a complete back-of-the-envelope estimate for a messaging app with 1 million users, showing every assumption, formula, and unit conversion.

{{lessons}}
