---
title: "How to run a design exercise"
description: "Chapter 27, lesson 4 of System Design: From Zero to Advanced."
chapter: 27
lesson: 4
---

# How to run a design exercise

{{where}}

### How to run an object-oriented design exercise { #s35 data-t=1636 }

How do you run an object-oriented design exercise, at work or in an interview? One: clarify the scope, actors, and rules. Multiple floors? Payment at exit? Reservations? Two: list the use cases, what each actor does: park, pay, leave, and view free spots. Three: the nouns in the use cases suggest candidate classes: lot, floor, spot, vehicle, ticket, payment. Four: assign responsibilities.

<div class="slide"><table><thead><tr><th scope="col">Step</th><th scope="col">What you do</th></tr></thead><tbody><tr><td>1. Clarify</td><td>Scope, actors, rules: ‘Multiple floors? Payment? Reservations?’</td></tr><tr><td>2. Use cases</td><td>List what actors do: park, pay, leave, view free spots</td></tr><tr><td>3. Nouns → classes</td><td>Lot, Floor, Spot, Vehicle, Ticket, Payment</td></tr><tr><td>4. Responsibilities</td><td>Who knows what? Who does what? (one reason to change each)</td></tr><tr><td>5. Relationships</td><td>has-a, is-a, uses; draw a class diagram</td></tr><tr><td>6. Code + edge cases</td><td>Key methods; full lot, lost ticket, concurrency</td></tr></tbody></table></div>

Who knows which spots are free? Who computes the price? Each class should have one reason to change. Five: define relationships, “has a”, “is a”, and “uses”, and draw a class diagram.

And six: write the key methods, and walk through edge cases: the lot is full, a ticket is lost, and two cars arrive for the last spot at the same time. Let’s do exactly this.

### Example: the messaging app’s domain model { #s36 data-t=1697 }

Before the parking lot, a quick look at our messaging app’s domain model. A user has an ID, a name, and devices. A chat has members and policies, and a post method enforcing its rules. A message has an ID, a [sequence number](../../glossary.md#sequence-number){.term}, a sender, and a body: once sent, it’s effectively a value.

<figure markdown="span">![The objects of a chat app and their relations. A chat has many messages. A user has many devices. A membership joins one user and one chat, with a role, admin or member, and the date of joining. So a user can be in many chats, and a chat can have many users.](../../assets/fig/27-36.webp){ width=1280 height=498 loading=lazy }</figure>

Membership connects users and chats, and carries its own data: the role, admin or member, and when they joined. Modeling the relationship as its own class is a common, useful trick, because relationships often have rules of their own. Devices hold push tokens and encryption keys, from Chapters 19 and 20.

The class model and the database model of [Chapter 6](../ch06/index.md) usually look similar, but serve different purposes.

### Reading a class diagram (UML basics) { #s37 data-t=1753 }

Designs are often drawn as UML class diagrams, so here are the basics. A box is a class, with its name, its fields, and its methods. An arrow with a hollow triangle means inheritance: hourly pricing is a pricing strategy. A line with a filled diamond means composition: the parking lot owns its spots, which exist only as part of it.

<div class="slide"><table><thead><tr><th scope="col">Notation</th><th scope="col">Meaning</th><th scope="col">Example</th></tr></thead><tbody><tr><td>Box: Name / fields / methods</td><td>A class</td><td>Spot | id, size | fits(vehicle)</td></tr><tr><td>Arrow with hollow triangle</td><td>Inheritance: is a</td><td>HourlyPricing → PricingStrategy</td></tr><tr><td>Line with filled diamond</td><td>Composition: owns parts that live and die with it</td><td>ParkingLot ◆— Spot</td></tr><tr><td>Plain arrow</td><td>Association / uses</td><td>Ticket → Vehicle</td></tr><tr><td>1, 0..1, *</td><td>How many</td><td>One Lot has * Spots</td></tr></tbody></table></div>

A plain arrow means one class uses or refers to another: a ticket refers to a vehicle. And small numbers show how many: one lot has many spots, written as a star. You don’t need every UML rule; these five cover most design conversations.

### Names are design { #s38 data-t=1802 }

Names are part of design. Vague names, like `Manager`, `Helper`, `Util`, `Processor`, or a method called `doStuff()`, hide what the code really does, and invite unrelated code to pile in, because anything can be managed or processed.

<div class="slide sides"><div><b>Vague names</b><ul><li>Manager, Helper, Util, Processor, Data</li><li>doStuff(), handle(), process2()</li><li>Hide what the code really does</li></ul></div><div><b>Precise names</b><ul><li>SpotAssigner, FeeCalculator, TicketRepository</li><li>assign_smallest_free_spot(), refund()</li><li>The business’s own words (Ch 15 ubiquitous language)</li></ul></div></div>

Precise names, like `SpotAssigner`, `FeeCalculator`, and `TicketRepository`, with methods like `assign_smallest_free_spot()`, make responsibilities obvious, and push back against misuse. Use the business’s own words, the ubiquitous language from [Chapter 15](../ch15/index.md). If you can’t find a precise name for a class, it may be doing too many things.

### Quick check

{{ask 27/4}}
