---
title: "Design patterns"
description: "Chapter 27, lesson 3 of System Design: From Zero to Advanced."
chapter: 27
lesson: 3
---

# Design patterns

{{where}}

### Design patterns: named solutions to recurring problems { #s24 data-t=1118 }

Design patterns are named solutions to recurring problems in code, cataloged in the 1994 book by four authors, often called the Gang of Four. Strategy lets you swap an algorithm, like pricing rules. Observer lets many parts react to one event: a new message triggers push, the unread badge, and the spam check.

<div class="slide"><table><thead><tr><th scope="col">Pattern</th><th scope="col">Problem it solves</th><th scope="col">Messaging / parking example</th></tr></thead><tbody><tr><td>Strategy</td><td>Swap an algorithm</td><td>Pricing rules; retry policies</td></tr><tr><td>Observer</td><td>Many parts react to one event</td><td>New message → push, badge, spam check</td></tr><tr><td>Factory</td><td>Create the right object without if/else everywhere</td><td>notifier_for(‘sms’) → SmsNotifier</td></tr><tr><td>Adapter</td><td>Make an incompatible interface fit</td><td>Wrap a provider’s SDK as our Notifier</td></tr><tr><td>Decorator</td><td>Add behavior by wrapping</td><td>Retry(Logging(EmailNotifier))</td></tr><tr><td>State</td><td>Behavior depends on a lifecycle stage</td><td>Trip: requested → matched → … (Ch 25)</td></tr></tbody></table></div>

Factory creates the right object, without `if`/`else` chains scattered everywhere. Adapter makes an incompatible interface fit, like wrapping a provider’s SDK so it looks like our notifier. Decorator adds behavior by wrapping an object: retrying, around logging, around an email notifier. And state changes an object’s behavior as it moves through a lifecycle, like the trip state machine of [Chapter 25](../ch25/index.md). Let’s see the two most useful ones in running code.

### Strategy in practice: retry policies { #s25 data-t=1180 }

Strategy in practice: retry policies, connecting to [Chapter 13](../ch13/index.md). A retry policy produces a list of delays. No retry produces none. Fixed waits one second three times. Exponential with jitter produces random delays that grow: up to a tenth of a second, then two tenths, then four, and so on.

```{ .python }
class RetryPolicy(ABC):
    def delays(self) -> list[float]: ...
class NoRetry(RetryPolicy):          delays = lambda self: []
class Fixed(RetryPolicy):            delays = lambda self: [1, 1, 1]
class ExpJitter(RetryPolicy):        # Ch 13
    def delays(self): return [random.uniform(0, 0.1 * 2**i) for i in range(5)]

client = HttpClient(retry=ExpJitter())     # payments
client = HttpClient(retry=NoRetry())       # non-idempotent call, don't retry blindly
```

The HTTP client receives a policy: the payments client uses exponential backoff with jitter; a client making a non-idempotent call uses no retry, rather than risking duplicates. The retry logic is written and tested once per policy, and each caller chooses what it needs.

### Observer (runnable) { #s26 data-t=1228 }

The [observer pattern](../../glossary.md#observer){.term}, runnable. A chat keeps a list of listeners. When a message is posted, it calls `on_message` on each listener, without knowing who they are. We subscribe three: a push notifier, an unread counter, and a spam filter. The real output: mum’s message triggers a push notification and increments the badge to one.

```{ .python }
class Chat:
    def subscribe(self, listener): self.listeners.append(listener)
    def post(self, sender, text):
        for l in self.listeners: l.on_message(self.name, sender, text)  # Chat doesn't know WHO
c = Chat('family'); c.subscribe(PushNotifier()); c.subscribe(UnreadCounter())
c.subscribe(SpamFilter())

# Output:
# [push]   mum in family: Dinner at 8?
# [badge]  unread = 1
# [push]   unknown in family: FREE CRYPTO for you!
# [badge]  unread = 2
# [spam]   flagged message from unknown
```

The second message triggers push and the badge, and the spam filter flags it. Adding a new reaction, say message analytics, means one new listener class, and the chat class never changes. This is publish-subscribe from [Chapter 15](../ch15/index.md), inside a single program.

### Factory and adapter { #s27 data-t=1273 }

Factory and adapter, together. A provider’s SMS library has its own shape: `create_message`, with `to`, `from_`, and `body`. Our code expects a notifier with `send`. The adapter, `SmsNotifier`, wraps the library and translates our call into theirs. If we switch providers, only the adapter changes, the same idea as the ports and adapters of [Chapter 15](../ch15/index.md).

```{ .python }
class TwilioLikeSdk:                               # a provider's library: different shape
    def create_message(self, to, from_, body): ...

class SmsNotifier(Notifier):                       # ADAPTER: makes it look like our Notifier
    def __init__(self, sdk): self.sdk = sdk
    def send(self, user, text): self.sdk.create_message(to=user.phone, from_=SENDER, body=text)

def notifier_for(channel: str) -> Notifier:        # FACTORY: one place decides the class
    return {"push": PushNotifier, "email": EmailNotifier,
            "sms": lambda: SmsNotifier(TwilioLikeSdk())}[channel]()
```

The factory function, `notifier_for`, is the one place that knows which class to create for each channel name. The rest of the code just asks for a notifier for SMS, and receives something with a `send` method. No `if`/`else` chains spread across the codebase.

### Two more you’ll meet: template method and iterator { #s28 data-t=1322 }

Two more patterns you’ll meet often. Template method: a base class fixes the order of steps, and subclasses fill in one step. An import job always reads, validates, transforms, and saves; a CSV import overrides only `read`. Use it sparingly, since it relies on inheritance. Iterator lets code walk through a collection without knowing how it’s stored.

<div class="slide"><ol><li>Template method: a base class fixes the steps; subclasses fill in one step</li><li>e.g. ImportJob.run(): read() → validate() → transform() → save(); CsvImport overrides read()</li><li>Iterator: walk a collection without knowing its structure</li><li>e.g. for msg in chat.history(): fetches pages lazily (Ch 5 pagination)</li></ol></div>

A loop like `for msg in chat.history()` can fetch pages from the server lazily, using the cursor pagination of [Chapter 5](../ch05/index.md), while the caller simply sees a sequence of messages. Python generators make this almost effortless.

### Decorator and state { #s29 data-t=1368 }

Decorator wraps an object to add behavior, keeping the same interface: retry, around rate limited, around logging, around an email notifier. Each wrapper does one thing, the single responsibility principle, and behaviors can be added or removed without creating a subclass for every combination. This chapter’s parking lot uses one for pricing. State gives each lifecycle stage its own class.

<div class="slide sides"><div><b>Decorator: wrap to add behavior</b><ul><li>Retry (RateLimited(Logging(EmailNotifier())))</li><li>Each wrapper has the same send() interface</li><li>Add/remove behaviors without subclasses</li></ul></div><div><b>State: behavior by lifecycle stage</b><ul><li>Order: Pending → Paid → Shipped → Delivered</li><li>Each state is a class: cancel() allowed in Pending, refused in Shipped</li><li>Illegal transitions become impossible</li></ul></div></div>

An order moves from pending, to paid, to shipped, to delivered. Cancel is allowed in the pending state, triggers a refund in the paid state, and is refused once shipped. Each state class knows what’s allowed, so illegal transitions become impossible, instead of being guarded by scattered `if` statements, like the payment and trip state machines of earlier chapters.

### State pattern in code { #s30 data-t=1424 }

The state pattern in code. Each state is a class. By default, `cancel` raises an `IllegalTransition` error. The pending state allows paying, and allows canceling directly. The paid state allows shipping, and canceling with a refund. The shipped state doesn’t override `cancel`, so canceling a shipped order raises an error automatically. Calling code just says `order.state.cancel()`, and the right behavior happens.

```{ .python }
class OrderState(ABC):
    def cancel(self, order): raise IllegalTransition(type(self).__name__)
class Pending(OrderState):
    def pay(self, order):    order.state = Paid()
    def cancel(self, order): order.state = Cancelled()
class Paid(OrderState):
    def ship(self, order):   order.state = Shipped()
    def cancel(self, order): refund(order); order.state = Cancelled()
class Shipped(OrderState): pass                 # cancel() → IllegalTransition

order.state.cancel(order)   # behavior depends on the current state object
```

Adding a new state, like returned, means adding a class, and the rules for every state are visible in one place.

### Another classic: the vending machine’s states { #s31 data-t=1465 }

Another classic interview question uses the same pattern: a vending machine. In the idle state, inserting a coin moves it to “has money”. Selecting an item with enough money moves it to “dispensing”, which gives change and returns to idle. If the selected item is empty, it moves to “out of stock”, which refunds every coin, and returns to idle.

<figure markdown="span">![The states of a vending machine. Idle waits for a coin. A coin leads to HasMoney. If the buyer selects an item and has enough money, it goes to Dispensing, gives the item and the change, and returns to Idle. If the item is empty, it goes from HasMoney to OutOfStock, gives all coins back, and returns to Idle.](../../assets/fig/27-31.webp){ width=1280 height=659 loading=lazy }</figure>

Pressing select in the idle state simply does nothing, because that state doesn’t allow it. Drawing the states and transitions first, then making each state a class, turns a tangled machine into a clear one.

### Patterns to be careful with { #s32 data-t=1507 }

Some patterns need care. A singleton guarantees a single global instance, like one global database connection. It sounds convenient, but creates hidden dependencies, and makes tests hard to isolate. Usually it’s better to create one instance at startup, and pass it in. The god object, one class that knows and does everything, is our 900-line function in class form.

<div class="slide"><ol><li>Singleton: one global instance → hidden dependencies, hard tests; prefer passing objects in</li><li>God object: one class that knows and does everything</li><li>Pattern fever: patterns where a plain function would do</li><li>Deep inheritance trees (see composition)</li></ol></div>

Pattern fever is using patterns where a plain function would do: three classes and a factory to add two numbers. And deep inheritance trees, as we saw. Patterns are tools to reach for when a problem appears, not decorations.

### Rescuing the 900-line function, step by step { #s33 data-t=1554 }

How would we rescue our opening 900-line function, without a risky rewrite? Step one: write tests around its current behavior, called characterization tests, so we’ll know if we break anything. Step two: extract each channel’s code into its own function, keeping the tests green. Step three: turn those functions into classes sharing one `Notifier` interface.

<div class="slide"><table><thead><tr><th scope="col">Step</th><th scope="col">Action</th><th scope="col">Safety net</th></tr></thead><tbody><tr><td>1</td><td>Write tests around current behavior (characterization tests)</td><td>Know if you break it</td></tr><tr><td>2</td><td>Extract each channel’s code into its own function</td><td>Tests stay green</td></tr><tr><td>3</td><td>Turn those into classes with one Notifier interface</td><td>Tests stay green</td></tr><tr><td>4</td><td>Replace if/elif with a factory + loop</td><td>Tests stay green</td></tr><tr><td>5</td><td>Move preferences / quiet hours into their own classes</td><td>Small commits, each deployable</td></tr></tbody></table></div>

Step four: replace the `if`/`elif` chain with a factory and a loop. Step five: move preferences and quiet hours into their own classes. Every step is small, tested, and deployable on its own, the small batches of [Chapter 17](../ch17/index.md), applied to code structure.

### A design checklist for code reviews { #s34 data-t=1601 }

A short design checklist for code reviews. Can I describe each class in one sentence without the word “and”? Will the next likely change touch one place, or ten? Are dependencies passed in, so the code is testable, or created inside? Are invalid states impossible, thanks to value objects and state classes? And finally, is there a simpler version that works? That last question prevents more problems than all the patterns combined.

<div class="slide"><ol><li>Can I describe each class in one sentence without ‘and’?</li><li>Will the next likely change touch one place, or ten?</li><li>Are dependencies passed in (testable), or created inside?</li><li>Are invalid states impossible (value objects, state classes)?</li><li>Is there a simpler version that works?</li></ol></div>

### Quick check

{{ask 27/3}}
