---
title: "The SOLID principles"
description: "Chapter 27, lesson 2 of System Design: From Zero to Advanced."
chapter: 27
lesson: 2
---

# The SOLID principles

{{where}}

### The SOLID principles { #s15 data-t=681 }

The five SOLID principles, collected by Robert Martin, are a checklist for good class design. S, [single responsibility](../../glossary.md#single-responsibility){.term}: a class should have one reason to change. O, open/closed: classes should be open for extension, but closed for modification, which is what our notifier classes achieved. L, Liskov substitution, named after Barbara Liskov: a subclass must work anywhere its parent works.

<div class="slide"><table><thead><tr><th scope="col">Letter</th><th scope="col">Principle</th><th scope="col">In one sentence</th></tr></thead><tbody><tr><td>S</td><td>Single responsibility</td><td>A class should have one reason to change</td></tr><tr><td>O</td><td>Open/closed</td><td>Open for extension, closed for modification</td></tr><tr><td>L</td><td>Liskov substitution</td><td>Subclasses must work wherever the parent works</td></tr><tr><td>I</td><td>Interface segregation</td><td>Many small interfaces beat one huge one</td></tr><tr><td>D</td><td>Dependency inversion</td><td>Depend on abstractions, not concrete details (Ch 15)</td></tr></tbody></table></div>

I, interface segregation: many small, focused interfaces are better than one huge one. And D, dependency inversion, which we met with hexagonal architecture in [Chapter 15](../ch15/index.md): depend on abstractions, not concrete details. Let’s see each with an example.

### The goal behind SOLID: low coupling, high cohesion { #s16 data-t=734 }

Behind all five SOLID principles is one goal, the same one we met for services in Chapters 12 and 15: low coupling, and high cohesion. High coupling means classes depend on each other’s details, like billing code reading the chat’s private fields. Change the chat, and billing breaks. Changes ripple everywhere.

<div class="slide sides"><div><b>High coupling (bad)</b><ul><li>Billing reads Chat’s private fields directly</li><li>Changing Chat breaks Billing</li><li>Ripple effects everywhere</li></ul></div><div><b>High cohesion (good)</b><ul><li>Everything about membership lives in Chat</li><li>Everything about pricing lives in PricingStrategy</li><li>Changes stay in one place</li></ul></div></div>

High cohesion means everything about one concern lives together: all membership rules in the chat class, and all pricing in the pricing strategy. Changes then stay in one place. Good design at every scale, from functions to microservices, is the same idea repeated.

### The Law of Demeter: talk to your neighbors { #s17 data-t=781 }

The Law of Demeter, a guideline from the 1980s, says: talk only to your immediate neighbors. This line reaches through a ticket, to its spot, to its floor, to the lot, to its pricing, to get a price. It depends on the internal structure of four other objects, so any reorganization breaks it.

```{ .python }
# ✗ A chain of strangers: reaches through 4 objects' internals
fee = ticket.spot.floor.lot.pricing.price(minutes)

# ✓ Ask your direct collaborator
fee = lot.fee_for(ticket, now)

# Rule of thumb: a method should call methods on itself, its parameters,
# objects it creates, and its own fields — not on their fields' fields
```

Instead, ask your direct collaborator, the lot, for the fee of this ticket. The rule of thumb: a method calls methods on itself, its parameters, objects it creates, and its own fields, but not on their fields’ fields. Long chains of dots are a warning sign of high coupling.

### S: single responsibility { #s18 data-t=825 }

Single responsibility. A `MessageManager` class that validates messages, saves them to the database, renders them as HTML, sends push notifications, and records metrics has five reasons to change: the database, the user interface, the push provider, and so on. Testing any one part means setting up all the others.

<div class="slide sides"><div><b>✗ One class, many reasons to change</b><small>class MessageManager</small><ul><li>validate() · save_to_db() · render_html() · send_push() · log_metrics()</li><li>Changes when DB, UI, push provider, or metrics change</li><li>Hard to test any part alone</li></ul></div><div><b>✓ One responsibility each</b><ul><li>MessageValidator · MessageRepository · MessageRenderer</li><li>Notifier · Metrics</li><li>Each changes for one reason; each tested alone</li></ul></div></div>

Split it: a validator, a repository for storage, a renderer, a notifier, and metrics. Each changes for one reason, and each can be tested alone. A useful test: try describing the class in one sentence without using the word “and”. If you can’t, it probably has more than one responsibility.

### Don’t abstract too early: the rule of three { #s19 data-t=874 }

A balancing rule. Avoiding duplication is good, but the wrong abstraction is worse than duplication, as the programmer Sandi Metz famously argued. A shared function that’s really two different things, glued together with flags, becomes our 900-line monster.

<div class="slide"><ol><li>Duplication is bad — but the WRONG abstraction is worse</li><li>First time: just write it. Second time: notice. Third time: abstract</li><li>Two things that look alike may change for different reasons</li><li>Prefer simple duplication over a flag-filled ‘shared’ function</li></ol></div>

A practical habit is the rule of three: the first time, just write it; the second time, notice the similarity; the third time, extract an abstraction, because now you understand what actually varies. Two pieces of code that look alike today may change for different reasons tomorrow.

### O and L: extend safely { #s20 data-t=917 }

Open/closed: the parking lot uses a pricing strategy abstraction. When the business invents weekend flat pricing, we add one new class, and the parking lot code isn’t modified at all. Closed for modification means the tested code stays untouched; open for extension means new behavior plugs in. Liskov substitution, with a classic violation.

```{ .python }
# O: open/closed — new pricing without editing ParkingLot
class PricingStrategy(ABC):
    def price(self, minutes): ...
class HourlyPricing(PricingStrategy): ...
class WeekendFlatPricing(PricingStrategy): ...      # added later, nothing else touched

# L: Liskov — a classic violation
class Rectangle:
    def set_width(self, w): ...
class Square(Rectangle):
    def set_width(self, w): self.w = self.h = w      # surprise! height changed too
# code written for Rectangle now behaves wrongly with a Square
```

A square is a rectangle, mathematically, so it’s tempting to make `Square` a subclass of `Rectangle`. But setting a square’s width must also change its height. Code written for rectangles, which sets the width and expects the height to stay the same, now silently computes wrong areas. If a subclass can’t honor its parent’s promises, it shouldn’t be a subclass. “Is a” in everyday language doesn’t always mean “is a” in code.

### I and D: small interfaces, inverted dependencies { #s21 data-t=976 }

Interface segregation: a huge storage interface, with read, write, delete, backup, restore, and migrate, forces a simple read-only cache to implement `migrate`, which makes no sense. Split it into small interfaces, reader, writer, and backup, and each class implements only what it actually uses. Dependency inversion: if the chat service creates a Postgres store inside itself, it’s welded to Postgres.

<div class="slide sides"><div><b>I: interface segregation</b><ul><li>✗ interface Storage: read, write, delete, backup, restore, migrate</li><li>A read-only cache must implement ‘migrate’?!</li><li>✓ Reader, Writer, Backup — implement only what you use</li></ul></div><div><b>D: dependency inversion</b><ul><li>✗ ChatService creates PostgresStore() inside</li><li>✓ ChatService(store: MessageStore) — passed in</li><li>Tests pass an in-memory store (Ch 15)</li></ul></div></div>

Instead, it receives a message store abstraction through its constructor. Production passes Postgres; tests pass an in-memory store, exactly the hexagonal architecture of [Chapter 15](../ch15/index.md). Passing dependencies in like this is called dependency injection.

### Dependency injection: wiring it together { #s22 data-t=1028 }

With dependencies passed in, where do the concrete classes get created? In one place, often called the composition root, run at startup. It creates the Postgres store, the decorated push notifier, and the system clock, and hands them to the chat service. Notice that even the clock is injected.

```{ .python }
# composition root: the ONE place that knows concrete classes
def build_app(config):
    store    = PostgresStore(config.db_url)
    notifier = Retry(Logging(PushNotifier(config.apns_key)))
    clock    = SystemClock()
    return ChatService(store=store, notifier=notifier, clock=clock)

# in tests:
svc = ChatService(store=InMemoryStore(), notifier=FakeNotifier(), clock=FixedClock(T0))
```

In tests, the same chat service receives an in-memory store, a fake notifier that just records what it would have sent, and a fixed clock, so time-based rules, like “first hour free”, can be tested exactly. Injecting time is one of the most useful testing tricks there is.

### Test doubles: fakes, stubs, and mocks { #s23 data-t=1072 }

Injected dependencies can be replaced in tests by test doubles. A fake is a working, simplified implementation, like an in-memory store instead of Postgres. A stub returns canned answers, like a fixed clock that always says 09:00. A mock records how it was called, so the test can check that, for example, exactly one notification was sent to Ada.

<div class="slide"><table><thead><tr><th scope="col">Kind</th><th scope="col">What it does</th><th scope="col">Example</th></tr></thead><tbody><tr><td>Fake</td><td>A working, simplified implementation</td><td>InMemoryStore instead of Postgres</td></tr><tr><td>Stub</td><td>Returns canned answers</td><td>FixedClock always says 09:00</td></tr><tr><td>Mock</td><td>Records calls so the test can check them</td><td>assert notifier.sent == [('ada', 'Hi')]</td></tr><tr><td>Prefer</td><td>Fakes and real objects where cheap; mocks at boundaries</td><td>Over-mocking tests the wiring, not behavior</td></tr></tbody></table></div>

Prefer fakes and real objects where they’re cheap, and use mocks at the boundaries, like external providers. Tests that mock everything end up testing how the code is wired, and break on every refactoring, instead of testing behavior.

### Quick check

{{ask 27/2}}
