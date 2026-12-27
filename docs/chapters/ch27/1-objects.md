---
title: "Objects"
description: "Chapter 27, lesson 1 of System Design: From Zero to Advanced."
chapter: 27
lesson: 1
---

# Objects

{{where}}

### Objects: data + behavior together { #s4 data-t=167 }

An object bundles data and the behavior that works on that data. A class is the blueprint. The class `Chat` says: every chat has members and messages, and can post a message, add a member, or be muted. Those actions are called methods.

<figure markdown="span">![A class is a blueprint, and objects are made from it. The class Chat has two objects: family, with 4 members and 1,203 messages, and work, with 12 members and 88 messages. Both can do the same things: post, add a member, and mute.](../../assets/fig/27-04.webp){ width=1158 height=673 loading=lazy }</figure>

Objects are the actual things built from the blueprint, called instances: the family chat, with four members, and the work chat, with 12. Each keeps its own data, but they share the same behavior. Object-oriented design is the art of choosing which classes exist, what each is responsible for, and how they work together.

### An analogy: a restaurant kitchen team { #s5 data-t=210 }

An analogy: a restaurant team. Everyone has a clear role: the chef cooks, the waiter serves, and the cashier takes payment. One job each. They interact through simple requests. The waiter says “table 4, one soup”, and never tells the chef how to cook it. That’s an interface, with encapsulation: how the soup is made is the chef’s business.

<div class="slide sides"><div><b>Clear roles</b><ul><li>Chef cooks, waiter serves, cashier takes payment</li><li>Each has one job (single responsibility)</li></ul></div><div><b>Simple requests between roles</b><ul><li>Waiter: ‘table 4, one soup’ — doesn’t tell the chef how to cook</li><li>Interfaces + encapsulation</li></ul></div><div><b>Replaceable people</b><ul><li>Any trained waiter can take the shift</li><li>Polymorphism: same role, different person</li></ul></div></div>

And people are replaceable: any trained waiter can take the evening shift, because the role defines what’s expected. That’s polymorphism. A well-designed program is a well-run kitchen.

### OO is one tool among several { #s6 data-t=252 }

Object-oriented design is one tool among several. It’s great for entities that have state and rules, like a chat, an order, or a parking spot, and for families of interchangeable behavior, using polymorphism. Languages like Java, C#, Python, Kotlin, and Swift support it well. Functional and procedural styles are built around functions that transform data.

<div class="slide sides"><div><b>Object-oriented</b><small>Data and behavior together</small><ul><li>Great for entities with state and rules (Chat, Order, Spot)</li><li>Polymorphism for families of behavior</li><li>Java, C#, Python, Kotlin, Swift</li></ul></div><div><b>Functional / procedural</b><small>Functions transform data</small><ul><li>Great for pipelines and calculations (pricing, data processing)</li><li>Easy to test: same input, same output</li><li>Most real code mixes both</li></ul></div></div>

They’re great for pipelines and calculations, like pricing or data processing, and very easy to test, because the same input always gives the same output. Most real code mixes both: objects for the domain, and pure functions for calculations.

### Four core ideas { #s7 data-t=301 }

Four core ideas. Encapsulation hides an object’s internal data, and exposes only safe methods. Instead of letting any code edit a chat’s member list directly, `chat.add_member()` checks the group size limit and permissions first. The rules live in one place. Abstraction shows what something does, and hides how. Code calling `notifier.send()` doesn’t need to know whether it’s push, email, or SMS.

<div class="slide"><table><thead><tr><th scope="col">Idea</th><th scope="col">Meaning</th><th scope="col">Messaging example</th></tr></thead><tbody><tr><td>Encapsulation</td><td>Hide internal data; expose safe methods</td><td>chat.add_member(u) checks limits; no direct list edits</td></tr><tr><td>Abstraction</td><td>Show what something does, hide how</td><td>Notifier.send() — caller doesn’t care if it’s push or email</td></tr><tr><td>Inheritance</td><td>A class reuses and extends another</td><td>AdminUser is a User with extra powers</td></tr><tr><td>Polymorphism</td><td>Same call, different behavior by type</td><td>notifier.send() runs Push, Email, or SMS code</td></tr></tbody></table></div>

Inheritance lets a class reuse and extend another: an admin user is a user with extra powers. And polymorphism means the same call behaves differently depending on the object’s type: `notifier.send()` runs push code for a push notifier, and email code for an email notifier. Polymorphism is what will rescue our 900-line function.

### Encapsulation in code { #s8 data-t=361 }

Encapsulation in code. The chat keeps its members in an internal set; the underscore tells other programmers “internal, don’t touch”. The only way to add a member is the `add_member` method, which checks that the person adding is an admin, and that the group isn’t full, before adding, and records an event.

```{ .python }
class Chat:
    MAX_MEMBERS = 1024
    def __init__(self): self._members = set()        # '_' = internal, don't touch

    def add_member(self, user, added_by):
        if added_by not in self._admins: raise PermissionError("admins only")
        if len(self._members) >= self.MAX_MEMBERS: raise ValueError("group full")
        self._members.add(user)
        self._events.append(MemberAdded(user, added_by))   # every change is recorded

    def members(self): return frozenset(self._members)    # read-only view
```

Reading members returns a frozen, read-only view, so no caller can sneak in an extra member. All the rules about membership live in one place, so they can’t be forgotten in some other part of the code.

### Value objects and immutability { #s9 data-t=400 }

Some objects aren’t things with identity; they’re values: an amount of money, an email address, a duration. They’re defined by their value: two objects representing €12.50 are interchangeable. Make them immutable: operations return new objects, and never change existing ones, so a value shared across the program can’t be changed unexpectedly.

<div class="slide"><p class="intro">Some objects are just values: Money(12.50, 'EUR'), Email('ada@x.com'), Duration(90 min)</p><ol><li>Defined by their value, not identity: two €12.50 are interchangeable</li><li>Immutable: operations return new objects, never change the old one</li><li>Validate on creation: Email(‘not-an-email’) fails immediately</li><li>Prevents bugs like adding euros to dollars</li></ol></div>

Validate on creation, so an invalid email address fails immediately, not deep in the system. And a money object can refuse to add euros to dollars, preventing a whole family of bugs. Small value objects make code safer and clearer.

### Tell, don’t ask { #s10 data-t=447 }

A helpful rule of thumb: tell, don’t ask. The asking style queries an object’s data, then makes the decision outside it: if the member count is below the limit, and the user is an admin, then add the new member directly. Now the membership rules are copied into every caller, and eventually one copy is forgotten.

<div class="slide sides"><div><b>✗ Ask, then decide outside</b><ul><li>if chat.member_count() &lt; 1024 and user in chat.admins():</li><li>chat.members.add(new_user)</li><li>Rules leak into every caller</li></ul></div><div><b>✓ Tell the object</b><ul><li>chat.add_member(new_user, added_by=user)</li><li>The object applies its own rules</li><li>One place to change them</li></ul></div></div>

The telling style asks the object to do the job: `chat.add_member()`. The chat applies its own rules, in one place. When the limit changes, there’s one line to edit. Objects should be told what to do, not interrogated about their insides.

### Polymorphism replaces the giant if/elif { #s11 data-t=490 }

Here’s how polymorphism fixes the growing function. Before: one function with an `if` for every channel. Every new channel means editing this function, and risking all the others. After: an abstract class, `Notifier`, declares one method, `send`. Each channel is its own small class implementing it: `PushNotifier`, `EmailNotifier`.

```{ .python }
# ✗ Before: every new channel edits this function
def send(channel, user, text):
    if channel == 'push':   ...   # APNs/FCM code
    elif channel == 'email': ...   # SMTP code
    elif channel == 'sms':   ...   # SMS provider code

# ✓ After: each channel is its own class with the same interface
class Notifier(ABC):
    @abstractmethod
    def send(self, user, text): ...
class PushNotifier(Notifier):
    def send(self, user, text): ...
class EmailNotifier(Notifier):
    def send(self, user, text): ...
for n in user.notifiers: n.send(user, text)     # adding WhatsApp = one new class
```

The calling code simply loops over the user’s notifiers and calls `send`, without knowing which kinds they are. Adding a WhatsApp channel means writing one new class, and touching nothing else. Small classes, each easy to test, instead of one fragile function.

{{simulation}}

### Interfaces in different languages { #s12 data-t=535 }

Languages express interfaces differently. In Java, C#, and Kotlin, a class explicitly declares that it implements an interface, and the compiler checks every method exists. Explicit, and a bit verbose.

<div class="slide sides"><div><b>Declared interfaces</b><small>Java, C#, Kotlin</small><ul><li>class SmsNotifier implements Notifier</li><li>Compiler checks every method exists</li><li>Explicit, verbose</li></ul></div><div><b>Structural / duck typing</b><small>Go, Python (Protocol), TypeScript</small><ul><li>Anything with send(user, text) IS a Notifier</li><li>‘If it walks like a duck…’</li><li>Flexible; type checkers still help</li></ul></div></div>

In Go, TypeScript, and Python with protocols, typing is structural, often called duck typing: anything that has a `send` method with the right shape is a notifier, whether or not it says so. If it walks like a duck and quacks like a duck, it’s a duck. The design ideas in this chapter work in every one of these languages.

### Composition over inheritance { #s13 data-t=577 }

An important lesson: prefer composition over inheritance. With inheritance, every new variation becomes a subclass: `EncryptedGroupChat` extends `GroupChat`, which extends `Chat`. The tree grows deep, a change at the top breaks classes at the bottom, and features can’t be mixed: do we need an `EncryptedMutedArchivedChat`? With composition, a chat has parts: an encryption policy, a retention policy, a notification policy.

<div class="slide sides"><div><b>Inheritance: ‘is a’</b><ul><li>EncryptedGroupChat extends GroupChat extends Chat…</li><li>Deep trees: a change at the top breaks the bottom</li><li>Can’t mix features: EncryptedMutedArchivedChat?</li></ul></div><div><b>Composition: ‘has a’</b><ul><li>Chat HAS an Encryption policy, a Retention policy</li><li>Swap parts at runtime</li><li>Combine features freely</li></ul></div></div>

Parts can be swapped, even while the program runs, and combined freely. Inheritance says “is a”; composition says “has a”. Use inheritance for genuine, stable “is a” relationships, and composition for everything else. The famous Design Patterns book, from 1994, put it simply: favor object composition over class inheritance.

### Composition in code { #s14 data-t=637 }

Composition in code. A chat receives three parts: an encryption policy, a retention policy, and a notification policy. The family chat is end-to-end encrypted, kept forever, and notifies on everything. The work chat uses server-side encryption, deletes after 90 days, and notifies only on mentions. And muting the work chat until tomorrow morning just swaps one part, while the program runs.

```{ .python }
class Chat:
    def __init__(self, encryption: EncryptionPolicy, retention: RetentionPolicy,
                 notify: NotificationPolicy):
        self.encryption, self.retention, self.notify = encryption, retention, notify

family = Chat(EndToEnd(), KeepForever(), NotifyAll())
work   = Chat(ServerSide(), DeleteAfter(days=90), MentionsOnly())
work.notify = Muted(until='2026-11-04T08:00')     # swap one part at runtime

# 3 policies × 3 options each = 27 combinations, with 9 small classes
# Inheritance would need up to 27 subclasses
```

Three policies with three options each give 27 combinations from nine small classes. With inheritance, you’d need up to 27 subclasses.

### Quick check

{{ask 27/1}}
