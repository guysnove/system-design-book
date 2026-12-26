---
title: "What microservices are"
description: "Chapter 12, lesson 1 of System Design: From Zero to Advanced."
chapter: 12
lesson: 1
---

# What microservices are

{{where}}

### The monolith, revisited { #s3 data-t=127 }

Let’s start with what we know. From [Chapter 3](../ch03/index.md), a monolith is one application, built from one codebase, and deployed as one unit. Inside, modules for catalog, cart, orders, and payments call each other as ordinary function calls: fast, and they can never be lost on a network. One database makes joins and transactions easy.

<figure markdown="span">![Picture: The monolith, revisited. It shows: One codebase, one build, one; deployment; Modules call each other in; memory: fast, reliable; One database: joins and; transactions are easy; Shop application; One database; Scales by copying the whole; Cart - orders - payments; app](../../assets/fig/12-03.webp){ width=1280 height=346 loading=lazy }</figure>

To scale, we run many identical copies behind a [load balancer](../../glossary.md#load-balancer){.term}, as in [Chapter 8](../ch08/index.md). This is a perfectly good architecture, and many very large businesses run on well-structured monoliths. Its problems are not mainly technical.

They are about people and change: many teams sharing one codebase, one test suite, one release train, and one runtime where any module’s bug can crash everything.

### Microservices { #s4 data-t=182 }

A microservices architecture builds the application as a set of small services. Each service implements one business capability, such as the catalog, the cart, orders, or payments. Each is owned by a single team, and can be built, tested, and deployed on its own schedule, without coordinating with other teams.

<figure markdown="span">![Picture: Microservices. It shows: Each service: one business; capability; Catalog; own DB; Owned by one team,; deployed independently; Owns its data; others use its; Cart; API or events; API GATEWAY; API gateway; Communicates over the; Events; network; Orders; Payments](../../assets/fig/12-04.webp){ width=1280 height=521 loading=lazy }</figure>

Each service owns its data, in its own database, and other services can only access that data through its API or its events. And services communicate over the network, synchronously through APIs, and asynchronously through events, using everything from Chapters 5 and 9. The word micro is misleading: the point is not small code size. The point is independence: of deployment, of data, and of teams.

### Where microservices came from { #s5 data-t=238 }

Microservices did not appear from nowhere. In the 2000s, many companies practiced service-oriented architecture, or SOA: splitting systems into services. But SOA often relied on heavy, centrally controlled middleware, and services still shared databases. Large web companies, growing quickly, found their monoliths slowing down hundreds of engineers, and began splitting them into services owned by small, independent teams.

<div class="slide"><p class="intro">A short history:</p><ol><li>2000s: ‘service-oriented architecture’ (SOA) — services, but often heavy, shared middleware</li><li>Large web companies split their monoliths to let many teams move fast</li><li>2010s: cloud, containers, and automation made running many services practical</li><li>2014: the term ‘microservices’ popularized (Lewis &amp; Fowler)</li></ol></div>

In the 2010s, cloud computing, containers, and deployment automation made running hundreds of small services practical. In 2014, James Lewis and Martin Fowler published an influential article describing the style, and the name microservices spread. Notice the order: the organizational need came first, and the tooling made it affordable. Without that tooling, microservices are far more painful.

### Monolith vs microservices { #s6 data-t=303 }

Here is an honest comparison. A monolith deploys everything at once, while microservices deploy each service independently. Calls between parts become network calls, slower and able to fail, which brings all of [Chapter 10](../ch10/index.md)’s problems inside our own application. Data moves from one database, with easy joins and transactions, to a database per service, with sagas and events.

<div class="slide"><table><thead><tr><th scope="col"></th><th scope="col">Monolith</th><th scope="col">Microservices</th></tr></thead><tbody><tr><td>Deployment</td><td>All at once</td><td>Each service independently</td></tr><tr><td>Calls between parts</td><td>In-memory functions</td><td>Network calls: slower, can fail</td></tr><tr><td>Data</td><td>One database; easy joins + transactions</td><td>Database per service; sagas, events</td></tr><tr><td>Scaling</td><td>Copy everything</td><td>Scale each service separately</td></tr><tr><td>Failure isolation</td><td>One bug can crash all</td><td>Failures contained (if designed well)</td></tr><tr><td>Operational cost</td><td>Low</td><td>High: many deployments, monitoring, tracing</td></tr><tr><td>Best for</td><td>Small-medium teams, early products</td><td>Many teams, mature operations</td></tr></tbody></table></div>

Each service can scale separately, and a failure can be contained, if, and only if, the system is designed for it. The operational cost rises sharply: many deployments, pipelines, dashboards, and the need for distributed tracing. So monoliths suit small and medium teams and early products, while microservices suit organizations with many teams and mature operational skills. Notice that the deciding factors are mostly about people.

### The real benefits, when done well { #s7 data-t=366 }

Let’s state the real benefits clearly, when microservices are done well. Team autonomy: a team can build, deploy, and operate its service without waiting for anyone. For large organizations, this is by far the most important benefit. Independent scaling: the search service can run 20 copies while checkout runs four.

<div class="slide"><p class="intro">What organizations actually gain:</p><ol><li>Team autonomy: build, deploy, and operate without waiting on others</li><li>Independent scaling: scale search ×20 without scaling checkout</li><li>Fault isolation: a broken feature degrades, the rest keeps working</li><li>Right tool per job: a different database or language where it truly helps</li><li>Smaller codebases: easier to understand, test, and replace</li></ol></div>

And fault isolation: a broken recommendations feature degrades the page, while the rest of the shop keeps working. The right tool for each job: a service can use a different database or language where it genuinely helps. And smaller codebases, which are easier to understand, test, and even replace entirely.

Every one of these benefits depends on the practices in this chapter: clean boundaries, owned data, resilience patterns, and automation. Without them, you get the costs and none of the benefits.

### Independent scaling, in numbers { #s8 data-t=427 }

Let’s put a number on independent scaling, with illustrative figures. A monolith copy needs 4 gigabytes of memory. Search traffic alone requires 20 copies, while everything else would need only four. Scaling the monolith means 20 full copies: 80 gigabytes, mostly running code that is not under load.

<div class="slide sums"><p class="soft">Monolith: 4 GB memory per copy · search traffic needs 20 copies</p><p>20 copies × 4 GB = 80 GB of memory — mostly unused code</p><p>Split: search service 0.5 GB × 20 = 10 GB · rest 4 GB × 4 copies = 16 GB</p><p class="key">Total 26 GB instead of 80 GB → ≈ 68% less memory</p><p class="soft">Worth it only if search really differs from the rest</p></div>

Splitting out search, at half a gigabyte per copy, gives 10 gigabytes for 20 search copies, plus 16 for four copies of the rest. 26 in total. About two thirds less memory. But notice the condition: this only pays off when one part’s load really differs from the rest.

If everything grows together, copying the whole monolith is just as efficient, and much simpler.

### Different languages and databases per service? { #s9 data-t=479 }

Microservices allow each service to choose its own language and database. Sometimes that helps: a search service built on a search engine, a data-heavy service in a language suited to data work, or trying a new tool in one service without rewriting everything.

<div class="slide sides"><div><b>Possible benefits</b><ul><li>A search service on a search engine (Ch 22)</li><li>A data-heavy service in a language suited to it</li><li>Adopt new tools gradually, one service at a time</li></ul></div><div><b>Real costs</b><ul><li>Fewer people can help across teams</li><li>Libraries for logging, tracing, auth × N</li><li>On-call engineers must understand many stacks</li></ul></div></div>

But variety has costs: fewer engineers can help other teams, shared libraries for logging, tracing, and authentication must exist for every language, and on-call engineers must understand many stacks. Most successful organizations allow variety, but steer teams toward a small set of paved, well-supported choices, unless there is a strong reason to differ.

### Conway’s law: systems mirror organizations { #s10 data-t=527 }

In a paper published in 1968, Melvin Conway observed that organizations design systems that copy their own communication structure. This is known as Conway’s law, and it explains a lot about microservices. If two teams own two services, the API between those services becomes the agreement between the teams. Teams that must talk constantly to make changes will produce services that are tightly coupled.

<figure markdown="span">![Picture: Conway’s law: systems mirror organizations. It shows: owns; Service A; Team A; API = team agreement; Organizations design systems that their communication structure; Service B; Team B](../../assets/fig/12-10.webp){ width=1280 height=659 loading=lazy }</figure>

Many organizations now use this deliberately, in what is sometimes called the inverse Conway maneuver: design team boundaries to match the system boundaries you want. The lesson for system design: service boundaries are also team boundaries. Draw them where teams can work independently.

### Quick check

{{ask 12/1}}
