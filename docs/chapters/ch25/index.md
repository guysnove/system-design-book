---
title: "25. Real-world case studies"
description: "Chapter 25 of System Design: From Zero to Advanced."
chapter: 25
---

# 25. Real-world case studies

{{chapter_header}}

For 24 chapters, we built a toolbox: caching, queues, replication, partitioning, real-time delivery, [CDNs](../../glossary.md#cdn){.term}, search, data pipelines, and machine learning. In this chapter, we see how some of the world’s best-known systems use that toolbox: WhatsApp, Netflix, Uber, YouTube, and Amazon. Studying real systems is how engineers develop judgment: not just knowing the tools, but knowing which ones matter, and why.
{ .lead }

### Two ways to tell the same story { #s1 data-t=36 }

Before we begin, a warning. The internet is full of system design case studies that sound confident: “Netflix uses a thousand microservices, so we should too.” They often mix real facts with guesses, give numbers without dates or sources, and copy each other’s mistakes. We’ll do it the engineer’s way.

<div class="slide sides"><div><b>✗ The internet version</b><ul><li>‘Netflix uses 1,000 microservices, so should we’</li><li>Numbers with no date or source</li><li>Guesses presented as facts</li></ul></div><div><b>✓ The engineer’s version</b><ul><li>‘Netflix wrote in 2016 that it completed its move to AWS’</li><li>Dated, sourced, and limited to what was published</li><li>Our own design ideas clearly labeled as hypotheses</li></ul></div></div>

When we state a fact, it comes from something the company itself published, such as an engineering blog, a paper, or a conference talk, and we say roughly when. Companies change constantly, so a 2014 fact may not be true today.

And when we sketch how a part might work, we label it clearly as our [hypothesis](../../glossary.md#documented-fact){.term}: a reasonable design, not a claim about their actual code. By the end of this chapter, you’ll be able to analyze any famous system this way, and learn the right lessons from it.

## By the end of this chapter you can

- Separate documented facts from design hypotheses.
- Explain the key design ideas behind five famous systems.
- Connect each idea back to the chapter where you learned it.
- Recognize the patterns that keep recurring across very different products.
- Avoid copying solutions that only make sense at another company’s scale.

Each case study has its own page, so you can read them in any order.

### How we’ll study each system { #s3 data-t=128 }

We’ll study each system in five steps. First, the product: what must it do, for whom, and at what scale? Second, documented facts, things the company itself published, labeled “documented”. Third, a hypothesis: how the core flow might work, using our toolbox, labeled hypothesis. Fourth, a deep dive into the one hard problem that shaped the design.

<div class="slide"><table><thead><tr><th scope="col">Step</th><th scope="col">Question</th></tr></thead><tbody><tr><td>1. The product</td><td>What must it do, for whom, at what scale?</td></tr><tr><td>2. Documented</td><td>What has the company itself published? (labeled DOCUMENTED)</td></tr><tr><td>3. Hypothesis</td><td>How might the core flow work? (labeled HYPOTHESIS)</td></tr><tr><td>4+ Deep dive</td><td>The one hard problem that shaped the design</td></tr><tr><td>5. Lessons</td><td>What should — and shouldn’t — we copy?</td></tr></tbody></table></div>

And fifth, the lessons: what we should copy, and what we shouldn’t. This is also a great structure for the interviews of [Chapter 29](../ch29/index.md).

{{simulation}}

### Words you will meet in this chapter { #s4 data-t=165 }

A few words for this chapter. A case study is a close look at one real system, and the reasons behind it. “Documented” means published by the company itself, in a blog, paper, or talk, with a date. “Hypothesis” means our own reasonable design, not a claim about their actual code.

<div class="slide"><table><thead><tr><th scope="col">Word</th><th scope="col">Plain meaning</th></tr></thead><tbody><tr><td>Case study</td><td>A close look at one real system and the reasons behind it</td></tr><tr><td>DOCUMENTED</td><td>Published by the company itself (blog, paper, talk) — with a date</td></tr><tr><td>HYPOTHESIS</td><td>Our own reasonable design, not a claim about their code</td></tr><tr><td>Control plane / data plane</td><td>Small smart requests / the bulk bytes</td></tr><tr><td>Blast radius</td><td>How much breaks when one part fails</td></tr></tbody></table></div>

The control plane handles small, smart requests, like logins and decisions; the data plane carries the bulk bytes, like video. And blast radius means how much breaks when one part fails. All of these appear in every case study.

{{lessons}}
