---
title: "Organizing one service"
description: "Chapter 15, lesson 2 of System Design: From Zero to Advanced."
chapter: 15
lesson: 2
---

# Organizing one service

{{where}}

### Layered (n-tier) architecture { #s9 data-t=418 }

The most common way to organize a service is layered architecture, also called n-tier. The code is divided into horizontal layers, like floors of a building. At the top, the presentation layer handles HTTP requests, the user interface, and JSON. In the middle, the business layer contains the rules, such as “messages may have at most 4,096 characters”.

<figure markdown="span">![Three layers, one above the other. The presentation layer, with HTTP, user interface and JSON, calls the business layer. The business layer has the rules, for example: messages have at most 4,096 characters. It calls the data access layer, with the SQL, which uses the database.](../../assets/fig/15-09.webp){ width=323 height=779 loading=lazy }</figure>

At the bottom, the data access layer talks to the database. The rule: each layer only calls the layer directly below it. The presentation layer never writes SQL, and the data layer never formats a web page. This separation means a developer knows where every kind of code belongs. Layered architecture is simple, familiar, and a good default for many applications. Most web frameworks, like Django, Rails, and Spring, encourage it.

### A request traveling through the layers { #s10 data-t=481 }

Let’s follow a request through the layers. The client posts a new message as JSON. The presentation layer parses it, and calls the business layer: in chat 7, send the text “hi” from Ada. The business layer checks the rules: Is the text a valid length? Is Ada a member of chat 7? Then it asks the data access layer to save the message, which runs the SQL, and returns the new ID, 9912.

<figure markdown="span">![One request through the layers. The client posts the message hi. The presentation layer calls the business layer: send to chat 7, from Ada. The business layer checks the length and the membership, and asks the data access layer to save. The ID 9912 comes back through all layers, and the client gets: 201 Created.](../../assets/fig/15-10.webp){ width=1280 height=496 loading=lazy }</figure>

The answer travels back up, and the presentation layer turns it into an HTTP `201 Created` response. Each layer did one kind of job, and only spoke to its neighbor.

### Layered architecture: strengths and weaknesses { #s11 data-t=529 }

Layered architecture’s strengths: it is easy to understand and teach, it gives each kind of code a clear home, and every framework supports it. Its main weakness is subtle. The business layer, the most important code, depends on the data layer below it. So business rules are tied to the database.

<div class="slide sides"><div><b>Strengths</b><ul><li>Easy to understand and teach</li><li>Clear place for each kind of code</li><li>Supported by every framework</li></ul></div><div><b>Weaknesses</b><ul><li>Business layer depends on the database layer</li><li>Hard to test rules without a real database</li><li>Changing the database ripples upward</li><li>Can grow into a ‘big ball of mud’</li></ul></div></div>

Testing a rule often needs a real database, and switching from one database to another ripples upward into business code. Over time, without discipline, layers leak into each other, and the code becomes what engineers call a big ball of mud. Hexagonal architecture fixes the dependency problem.

### MVC: a pattern for user interfaces { #s12 data-t=574 }

A close relative of layering, for user interfaces, is model view controller, or MVC, invented in the 1970s. The view is what the user sees. The controller handles user input, like a click on “Send”. The model holds the data and the rules. When the user clicks, the controller updates the model, and when the model changes, the view redraws.

<figure markdown="span">![Model, view and controller. The view is what the user sees. A click goes from the view to the controller, which handles the input and updates the model, with the data and rules. When the model changes, the view draws itself again.](../../assets/fig/15-12.webp){ width=1280 height=394 loading=lazy }</figure>

Web frameworks like Rails and Django, and mobile apps, use MVC or its cousins, such as MVVM. The principle is the same as layering: keep what things look like separate from what they mean, so you can redesign the screen without rewriting the rules.

### Hexagonal architecture: ports and adapters { #s13 data-t=623 }

Hexagonal architecture, invented by Alistair Cockburn, and also called ports and adapters, puts the business logic in the center. The core knows nothing about HTTP, databases, or any technology. It contains only the rules of the business. The core talks to the outside world only through ports. A port is an interface, a promise of what can be done, without saying how.

<figure markdown="span">![Ports and adapters. In the middle is the core, with the business logic, without SQL or HTTP. An HTTP adapter and a test adapter both use the input port SendMessage to reach it. The core uses two output ports: MessageStore, with a Postgres adapter behind it, and Notifier, with a push adapter behind it.](../../assets/fig/15-13.webp){ width=1280 height=448 loading=lazy }</figure>

An input port, like `SendMessage`, says what the application offers. Output ports, like `MessageStore` and `Notifier`, say what the core needs from the outside. Adapters plug into ports, like devices into sockets. An HTTP adapter turns web requests into calls to the `SendMessage` port. A Postgres adapter implements the `MessageStore` port with SQL.

A push adapter implements the `Notifier`. And crucially, a test adapter can drive the core directly, with an in-memory store, no database, no network. Now the dependencies point inward: technology depends on the business, never the other way round.

### The trick behind it: dependency inversion { #s14 data-t=700 }

The trick that makes hexagonal architecture work is called dependency inversion. Before, the `ChatService` class directly uses a `PostgresStore` class. The core imports the database library. Changing the database means editing business code, and tests need a real database. After, the core defines an interface, `MessageStore`, describing what it needs. The Postgres adapter implements that interface.

<div class="slide sides"><div><b>Before: core depends on technology</b><small>ChatService → PostgresStore</small><ul><li>Core imports the database library</li><li>Changing database = editing business code</li><li>Tests need a real database</li></ul></div><div><b>After: both depend on an interface</b><small>ChatService → MessageStore ← PostgresStore</small><ul><li>Core owns the MessageStore interface</li><li>Postgres adapter implements it</li><li>Tests plug in an in-memory version</li></ul></div></div>

The arrow from the adapter now points toward the core. The dependency has been inverted. Now the core depends only on its own interface, and any implementation, Postgres, MongoDB, or an in-memory list for tests, can be plugged in.

### Ports and adapters in Python (runnable) { #s15 data-t=750 }

Here it is in a small runnable Python program. `MessageStore` is the port: it just declares a `save` method. `InMemoryStore` is an adapter for tests, keeping messages in a list. `ChatService` is the core. It receives a store through its constructor, and only knows the port, not which adapter is plugged in.

```{ .python }
class MessageStore:                     # PORT: what the core needs
    def save(self, msg): ...
class InMemoryStore(MessageStore):      # ADAPTER for tests
    def __init__(self): self.rows = []
    def save(self, msg): self.rows.append(msg)
class ChatService:                      # CORE: rules only, no SQL, no HTTP
    def __init__(self, store: MessageStore): self.store = store
    def send(self, chat, sender, text):
        if not text.strip(): raise ValueError("empty message")
        if len(text) > 4096: raise ValueError("too long")
        self.store.save(dict(chat=chat, sender=sender, text=text.strip()))

svc = ChatService(InMemoryStore())      # production: ChatService(PostgresStore())
# Output:  rejected: empty message
#          [{'chat': 'c1', 'sender': 'ada', 'text': 'hello!'}]
```

Its `send` method contains pure business rules: reject empty messages, reject messages over 4,096 characters, and trim spaces. In the test, we plug in the in-memory store. Sending “hello” with extra spaces is saved trimmed, and sending only spaces is rejected with “empty message”, as the real output shows.

In production, we would plug in a Postgres store instead, without changing one line of the core. Tests of business rules now run in milliseconds, with no database at all.

### The payoff: fast, focused tests { #s16 data-t=812 }

Let’s put numbers on the payoff. Imagine 2,000 tests of business rules. If every test goes through a real database, each takes about 150 milliseconds, so a full run takes five minutes. With in-memory adapters, each takes about 1 millisecond: two seconds per run.

<div class="slide sums"><p class="soft">2,000 business-rule tests</p><p>Through a real database: ~150 ms each → 300 s = 5 minutes per run</p><p>Through in-memory adapters: ~1 ms each → 2 s per run</p><p class="key">Developers run tests 30× a day → 2.5 hours vs 1 minute of waiting</p><p class="soft">Plus a few integration tests per adapter with the real database</p></div>

A developer who runs the tests 30 times a day waits two and a half hours in one case, and one minute in the other. We still write a few integration tests for each adapter, against the real database, to make sure the adapter itself works. But the bulk of testing becomes fast, so developers run tests constantly, and catch bugs early.

### Clean architecture: the dependency rule { #s17 data-t=860 }

Clean architecture, popularized by Robert Martin, is a close cousin of hexagonal architecture, drawn as circles inside circles. At the center are entities, the core business rules. Around them, use cases: the actions the application performs, like “send message” or “transfer money”. Then interface adapters, like controllers and database gateways.

<figure markdown="span">![Clean architecture. In the center are the entities, with the core business rules. Around them are the use cases, then the interface adapters, then frameworks such as web and database. The code may depend only on things further inside, never on things further outside.](../../assets/fig/15-17.webp){ width=1280 height=497 loading=lazy }</figure>

And on the outside, frameworks and drivers: the web framework, the database, and devices. Its single most important rule is the dependency rule: source code dependencies point inward only. Inner circles never mention anything in outer circles. The business rules don’t know which web framework you use.

Hexagonal, clean, and a third variant called onion architecture differ in details and drawings, but share this one idea: protect the business logic from technology. It costs more files and more interfaces, so it pays off for complex, long-lived business logic, not for a simple form that saves data.

### Which internal structure fits? { #s18 data-t=934 }

So which structure fits? For a simple create, read, update, delete app, built by a small team for an early product, layered architecture has the least ceremony. For rich business rules, like banking, insurance, or logistics, hexagonal or clean architecture keeps those valuable rules testable, and protected from technology changes.

<div class="slide"><table><thead><tr><th scope="col">Situation</th><th scope="col">Good fit</th><th scope="col">Why</th></tr></thead><tbody><tr><td>Simple CRUD app, small team, early product</td><td>Layered</td><td>Least ceremony, fastest to build</td></tr><tr><td>Rich business rules (banking, insurance, logistics)</td><td>Hexagonal / clean</td><td>Rules testable and protected from tech changes</td></tr><tr><td>Many input channels (web, mobile, CLI, queue)</td><td>Hexagonal</td><td>One core, many adapters</td></tr><tr><td>Prototype that may be thrown away</td><td>Whatever is fastest</td><td>Don’t over-engineer</td></tr></tbody></table></div>

When the same logic is reached through many channels, web, mobile, command line, and a [message queue](../../glossary.md#queue){.term}, hexagonal architecture shines: one core, many adapters. And for a prototype that may be thrown away, use whatever is fastest. A common beginner mistake is building a cathedral for a weekend experiment.

### Domain-driven design in one picture { #s19 data-t=984 }

These architectures often go together with domain-driven design, or DDD, from Eric Evans’ 2003 book. Three of its ideas are especially useful. First, ubiquitous language: the code uses the same words as the business experts. If the bank says “ledger entry”, the class is called `LedgerEntry`, not `Record2`. Second, bounded contexts.

<div class="slide sides"><div><b>Ubiquitous language</b><ul><li>Code uses the same words as the business experts</li><li>If the bank says ‘ledger entry’, the class is LedgerEntry</li></ul></div><div><b>Bounded contexts</b><ul><li>‘Customer’ means different things in Billing and in Support</li><li>Each context has its own model — and often its own service</li></ul></div><div><b>Aggregates</b><ul><li>A cluster of objects changed together, with rules enforced inside</li><li>An Account and its balance rule: one consistency boundary</li></ul></div></div>

The word “customer” means different things in billing, where it is someone who pays, and in support, where it is someone with a problem. Each context gets its own model, and often its own service. This is one of the best ways to find microservice boundaries. Third, aggregates: a cluster of objects that are always changed together, with their rules enforced inside.

An account and its no-overdraft rule form one aggregate, one consistency boundary. This chapter’s wallet uses exactly this.

### Quick check

{{ask 15/2}}
