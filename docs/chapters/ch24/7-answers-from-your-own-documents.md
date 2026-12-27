---
title: "Answers from your own documents"
description: "Chapter 24, lesson 7 of System Design: From Zero to Advanced."
chapter: 24
lesson: 7
---

# Answers from your own documents

{{where}}

### RAG: retrieval-augmented generation { #s44 data-t=2183 }

Retrieval-augmented generation, or RAG, connects a model to your own knowledge. Offline, documents, for example the text of a book, are split into chunks, embedded as vectors, and stored in a vector and keyword index, exactly the semantic and hybrid search of [Chapter 22](../ch22/index.md).

<figure markdown="span">![Answers from your own documents. Before: documents are cut into chunks, turned into numbers, and put in an index for words and meaning. At question time: the learner’s question is used to find the best chunks in the index. These go with the question into the prompt of the language model, which answers and names its sources.](../../assets/fig/24-44.webp){ width=1280 height=549 loading=lazy }</figure>

When a learner asks a question, the system retrieves the most relevant chunks, puts them into the prompt with the rules we just saw, and the LLM writes an answer citing them, streamed back to the learner. Why not just ask the model? Because it doesn’t know your private or recent content, and grounding it in retrieved sources, with citations, makes answers checkable, and much less likely to be invented. And updating knowledge means re-indexing documents, not retraining a model.

### Prompting, RAG, or fine-tuning? { #s45 data-t=2239 }

How do you adapt a model to your product? Prompting changes the instructions, and is the place to start for behavior, tone, and format. RAG changes the knowledge in the prompt, best for private, large, or frequently changing facts, with citations.

<div class="slide"><table><thead><tr><th scope="col">Approach</th><th scope="col">Changes</th><th scope="col">Best for</th></tr></thead><tbody><tr><td>Prompting</td><td>The instructions</td><td>Behavior, tone, format — start here</td></tr><tr><td>RAG</td><td>The knowledge in the prompt</td><td>Private, large, or changing facts; citations</td></tr><tr><td>Fine-tuning</td><td>The model’s weights</td><td>Consistent style or specialized tasks at scale</td></tr><tr><td>Combine</td><td>All of the above</td><td>Mature products</td></tr></tbody></table></div>

Fine-tuning changes the model’s weights by training it further on your examples, best for a consistent style, or a specialized task performed at large scale, where a smaller fine-tuned model can replace a bigger general one. A common mistake is fine-tuning to teach facts; facts change, and RAG handles them better. Mature products combine all three.

### The retrieval step, on this book’s own text (runnable) { #s46 data-t=2285 }

Here is the retrieval step, run on this book’s own text from the first chapters. Each chapter’s text is split into chunks of 120 words, overlapping by 20, so an idea that crosses a boundary isn’t cut in half. For simplicity, this program uses TF-IDF vectors; a production system would use an embedding model and hybrid search. The real output: 298 chunks indexed.

```{ .python }
for f in course_scripts:                         # Chapter_0X_Script.md
    chunks += split(f, size=120, overlap=20)     # words
M = TfidfVectorizer(stop_words='english').fit_transform(chunks)
q = 'What is the difference between cache-aside and write-through caching?'

# Output:
# indexed 298 chunks from 6 chapters
#   Ch7 §20  score 0.40: Pattern 2: read-through Pattern two, read-through, moves…
#   Ch7 §21  score 0.25: writes. In write-through, every write goes to the cache…
#   Ch7 §18  score 0.22: database. Then the application writes the result into…
# prompt: 454 words (~590 tokens) -> sent to the LLM
```

For the question about cache-aside versus write-through, the top three chunks all come from [Chapter 7](../ch07/index.md), the caching chapter: sections 20, 21, and 18, which describe exactly these patterns. The final prompt is about 450 words, roughly 600 tokens, cheap and focused. The LLM then writes the answer, citing [Chapter 7](../ch07/index.md) section 21.

Retrieval quality decides answer quality: if the right chunk isn’t retrieved, no model can cite it.

{{simulation}}

### Making RAG good { #s47 data-t=2351 }

How do we make RAG good? Chunking: split along headings and sections, a few hundred tokens each, and include the document title in every chunk, so a chunk is understandable on its own. Retrieval: use hybrid search, then a re-ranker that reorders the top 50 and keeps the best five, the two-stage idea from [Chapter 22](../ch22/index.md).

<div class="slide"><table><thead><tr><th scope="col">Lever</th><th scope="col">Practice</th></tr></thead><tbody><tr><td>Chunking</td><td>Split on headings/sections; 200-500 tokens; keep titles in each chunk</td></tr><tr><td>Retrieval</td><td>Hybrid keyword + vector; re-rank top 50 → keep best 5</td></tr><tr><td>Metadata filters</td><td>Only the learner’s language, only published lessons, only content they may access</td></tr><tr><td>Grounding</td><td>Cite sources; refuse when sources are missing</td></tr><tr><td>Freshness</td><td>Re-index on change via CDC / events (Ch 22-23)</td></tr></tbody></table></div>

Metadata filters: retrieve only content in the learner’s language, only published lessons, and only content this user may access. Forgetting this leaks private documents through the assistant, the access control bug of [Chapter 19](../ch19/index.md) in a new form. Grounding: cite sources, and refuse when they’re missing. And freshness: re-index whenever content changes, through the event pipelines we’ve built.

### Reducing invented answers { #s48 data-t=2405 }

Invented answers, hallucinations, can’t be eliminated completely, but they can be reduced a lot. Ground the model: answer only from retrieved sources, and require citations. Verify: check that each claim is supported by the chunk it cites, using rules or a second model.

<div class="slide"><ol><li>Ground: answer only from retrieved sources; require citations</li><li>Verify: check each claim is supported by a cited chunk (another model or rules)</li><li>Abstain: ‘I couldn’t find this in the course’ is a good answer</li><li>Show sources to users so they can check</li></ol></div>

Make abstaining acceptable: “I couldn’t find this in the course” is a good answer, far better than a confident invention. And show the sources to users, so they can check for themselves. Trust comes from being checkable.

### Tool use and agents, briefly { #s49 data-t=2442 }

Models can also use tools. The app describes available tools, such as “get progress” for a user, and the model can respond with a request to call one. The application, not the model, performs the call. Crucially, the app calls our own API with the user’s own permissions, so the model can never see more than the user could.

<figure markdown="span">![A model uses a tool. The learner asks: which lessons did I not finish? The app sends the question to the language model, with a list of tools. The model asks for the tool get_progress. The app calls our API, with the permissions of this user, and gets 3 unfinished lessons. It gives the result to the model, which answers: you have 3 unfinished.](../../assets/fig/24-49.webp){ width=1280 height=496 loading=lazy }</figure>

The result goes back to the model, which writes the answer. When a model chains many such steps toward a goal, it’s often called an agent. Design rules: [least privilege](../../glossary.md#least-privilege){.term} for every tool, confirmation from the user before any action that changes things, and logs of every call.

### Quick check

{{ask 24/7}}
