---
title: "Language models"
description: "Chapter 24, lesson 5 of System Design: From Zero to Advanced."
chapter: 24
lesson: 5
---

# Language models

{{where}}

### Large language models, from a system designer’s view { #s31 data-t=1545 }

Now, systems built on large language models, or LLMs, the technology behind today’s chat assistants. From a system designer’s view, an LLM predicts the next token, a small piece of text, again and again, to produce an answer. Trained on huge collections of text, modern models follow instructions remarkably well.

<div class="slide sides"><div><b>What it does</b><ul><li>Predicts the next token, again and again</li><li>Trained on huge text collections; follows instructions</li></ul></div><div><b>What it needs</b><ul><li>Large GPUs / accelerators, or a provider’s API</li><li>Text in (prompt) → text out (completion)</li></ul></div><div><b>What to expect</b><ul><li>Powerful but probabilistic: can be wrong, confidently</li><li>Slow and costly compared with normal APIs</li></ul></div></div>

It needs large GPUs or other accelerators, or you call a provider’s API. Text goes in, called the prompt, and text comes out, called the completion. And what to expect: it is powerful, but probabilistic, and can be wrong while sounding confident, which is often called hallucination. It is also much slower and more expensive per request than a normal API. Good LLM systems are designed around these three facts.

### Embeddings: meaning as numbers { #s32 data-t=1603 }

One building block appears everywhere in modern AI systems: embeddings, which we met in [Chapter 22](../ch22/index.md). An embedding model maps a piece of text to a list of numbers, perhaps 768 of them. “Reset my password” and “I forgot my login” share almost no words, yet their vectors are very close, with a cosine similarity around 0.9. “Pizza recipe” lands far away.

<div class="slide sums"><p class="soft">An embedding model maps text → e.g. 768 numbers</p><p>‘reset my password’ ≈ [0.12, -0.40, 0.88, …]</p><p>‘I forgot my login’ ≈ [0.10, -0.37, 0.91, …] → very close (cosine 0.92)</p><p>‘pizza recipe’ ≈ [-0.65, 0.20, 0.05, …] → far (cosine 0.08)</p><p class="key">Used for semantic search, RAG retrieval, clustering, recommendations, dedup</p></div>

The numbers here are illustrative, but the behavior is real. That single idea powers semantic search, retrieval for RAG, clustering similar support tickets, recommendations, and finding near-duplicate spam messages. Embedding models are small and cheap compared with chat models, so they can be applied to millions of items.

### Tokens, context, and latency { #s33 data-t=1658 }

Three numbers govern LLM design. Tokens: roughly three quarters of an English word each, so a thousand words is about 1,300 tokens; prices and limits are counted in tokens. The context window: the maximum number of tokens, prompt plus answer, the model can consider at once. Everything the model should know about this request must fit there.

<div class="slide sums"><p class="soft">1 token ≈ ¾ of an English word; 1,000 words ≈ 1,300 tokens</p><p class="soft">Context window: the max tokens of prompt + answer the model can see at once</p><p>Latency = time to first token (e.g. 0.3-1 s) + output tokens ÷ speed (e.g. 50-100 tokens/s)</p><p class="key">A 300-token answer at 60 tokens/s ≈ 5 s → stream it as it’s generated (SSE, Ch 20)</p></div>

And latency: time to first token, often a fraction of a second to a second, plus the output length divided by the generation speed, often 50 to a hundred tokens per second; these vary a lot by model and provider. A 300-token answer at 60 tokens per second takes about five seconds.

That’s why chat assistants stream the answer as it’s generated, using [server-sent events](../../glossary.md#sse){.term} from [Chapter 20](../ch20/index.md): the user starts reading after half a second, instead of waiting five.

### Managing long conversations { #s34 data-t=1721 }

Long conversations fill the context window, and every token in it costs money and time on every turn. Common strategies: keep the last few turns word for word, and summarize older turns into a short running summary that’s updated as the conversation grows. When an old detail becomes relevant again, retrieve it, applying RAG to the conversation itself.

<div class="slide"><p class="intro">The context window fills up — and every token costs:</p><ol><li>Keep the last few turns verbatim</li><li>Summarize older turns into a short running summary</li><li>Retrieve relevant past turns when needed (RAG over the conversation)</li><li>Never stuff everything ‘just in case’ — relevance beats volume</li></ol></div>

And resist stuffing everything into the prompt just in case: irrelevant text costs more, and can actually make answers worse, by distracting the model. Relevance beats volume.

### What LLM features cost { #s35 data-t=1761 }

LLM features have a real per-request cost. Imagine an assistant answering 200,000 questions a day. Each prompt contains about 2,000 input tokens, instructions plus retrieved text, and each answer about 300 output tokens.

<div class="slide sums"><p class="soft">Assistant: 200,000 questions/day</p><p class="soft">Each: 2,000 input tokens (instructions + retrieved text) + 300 output tokens</p><p>Illustrative price: $3 per million input tokens, $15 per million output</p><p>Input: 400 M tokens × $3/M = $1,200/day · Output: 60 M × $15/M = $900/day</p><p class="key">≈ $2,100/day ≈ $63,000/month → caching, smaller models, shorter prompts matter</p></div>

With illustrative prices of three dollars per million input tokens and 15 per million output tokens, prices vary widely by model and change often, input costs about 1,200 dollars a day, and output 900. About 63,000 dollars a month.

So the levers matter: cache repeated answers and repeated prompt prefixes, route easy questions to smaller, cheaper models, and keep prompts short and focused. Cost per question becomes a key metric, like the unit economics of [Chapter 16](../ch16/index.md).

### Caching for LLM applications { #s36 data-t=1820 }

Caching takes two forms for LLMs. Prompt-prefix caching: every prompt begins with the same long instructions, so many providers and servers reuse the processed prefix, cutting cost and time to first token. Design tip: put stable parts first, and variable parts, like the user’s question, last.

<div class="slide sides"><div><b>Prompt-prefix caching</b><small>Same instructions at the start of every prompt</small><ul><li>Provider or server reuses the processed prefix</li><li>Lower cost and time-to-first-token</li><li>Put stable parts first, variable parts last</li></ul></div><div><b>Answer caching</b><small>Same (or very similar) question</small><ul><li>Exact match, or semantic match by embedding</li><li>Huge savings for FAQs</li><li>Careful: personal or changing answers must not be shared</li></ul></div></div>

Answer caching returns a stored answer for the same question, matched exactly, or semantically, using embeddings to find near-duplicates. For frequently asked questions, the savings are huge. But be careful: answers that are personal, or that depend on changing data, must never be served to other users. The cache privacy lesson from [Chapter 21](../ch21/index.md), again.

### Quick check

{{ask 24/5}}
