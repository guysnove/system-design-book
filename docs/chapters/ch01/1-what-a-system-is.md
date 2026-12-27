---
title: "What a system is"
description: "Chapter 1, lesson 1 of System Design: From Zero to Advanced."
chapter: 1
lesson: 1
---

# What a system is

{{where}}

### What is a system? Start with a restaurant { #s4 data-t=161 }

So, what is a system? Before we talk about computers at all, let’s look at something you already understand: a restaurant. Customers come in and tell a waiter what they want. The waiter’s job is to take orders and bring food back. The waiter does not cook. The waiter passes the order to the kitchen. The kitchen’s job is to cook.

<figure markdown="span">![A restaurant as a chain of parts. Customers give an order to the waiter, the waiter gives a ticket to the kitchen, and the kitchen fetches ingredients from the pantry. Each part has one job, and they work together toward one goal.](../../assets/fig/01-04.webp){ width=1280 height=512 loading=lazy }</figure>

The cooks never talk to customers directly. And the kitchen gets ingredients from the pantry, where food is stored. Notice what is going on. Each part has one clear job. The parts pass requests to each other in a fixed order. And together, they achieve one goal that no single part could achieve alone: a customer gets a meal.

That is the idea of a system. A system is a set of separate parts, each with its own job, that work together toward a shared goal. Keep this restaurant in mind. We are about to translate it into software.

### From restaurant to software { #s5 data-t=224 }

Here is the restaurant again, on the top row. Now let’s draw the software version underneath. The customer becomes the user: a person. The waiter becomes the [client](../../glossary.md#client){.term}. A client is the program the user touches directly, like an app on a phone, or a website in a browser. Its job is to collect what the user wants and show the results.

<figure markdown="span">![Two chains, one above the other. Above: customer, waiter, kitchen, pantry. Below, the same shape in software: a user uses a client app, the app sends a request to the server, and the server sends a query to the database.](../../assets/fig/01-05.webp){ width=1280 height=512 loading=lazy }</figure>

The kitchen becomes the server. A server is simply a computer, usually in a data center, that runs a program which waits for requests and does the real work. The client sends it a request. The server sends back a response. And the pantry becomes the database. A database is a program designed to store information safely and find it again quickly.

We will spend all of [Chapter 6](../ch06/index.md) on databases. One honest warning about this analogy. A real kitchen can only cook a few meals at once, and a restaurant has walls. A server, on the other hand, can answer thousands of requests per second, and its users can be anywhere on Earth.

Those differences are exactly why system design is its own discipline. The analogy gives us the shape. The details are different.

### A software system { #s6 data-t=306 }

Let’s state it carefully, now for software. A software system is a set of components. Components can be programs, like your app or the server program. They can be machines, the computers those programs run on. And they can be data stores, such as databases.

<div class="slide sums"><p>A software system is a set of components</p><p class="soft">— programs, computers, and data stores —</p><p>that communicate with each other</p><p>to deliver a useful service to its users.</p></div>

These components communicate with each other, usually over a network, to deliver a useful service to the people using it. Sending messages, streaming movies, ordering food, paying for a coffee. Every one of those services is a software system.

### What is system design? { #s7 data-t=344 }

So now, what is system design? System design is the process of making the big decisions about a system before, and while, you build it. It means deciding five things. One: which components the system needs. Do we need one server, or ten? Do we need a database? Which kind? Two: what job each component is responsible for.

<div class="slide"><p class="intro">System design is the process of deciding:</p><ol><li>Which components the system needs</li><li>What job each component is responsible for</li><li>How the components talk to each other</li><li>Where the data lives, and how it is organized</li><li>How the system behaves under heavy load — and when parts fail</li></ol></div>

Just like the waiter takes orders and the kitchen cooks. Three: how the components talk to each other. Which messages they send, in which order, and in which format. Four: where the data lives, and how it is organized. For a messaging app, where are the messages kept, and for how long? And five: how the system behaves when things get hard.

When traffic suddenly grows a hundred times. Or when a computer breaks in the middle of the night. A helpful picture is a building. An architect does not lay bricks. The architect decides how many floors there are, where the stairs go, and how the building survives an earthquake. Builders then follow the plan. In software, system design is that plan.

Software can be redesigned later, but redesigning a running system with real users is slow and expensive.

### Why does system design matter? { #s8 data-t=429 }

Why does this matter? Here is a very common story. A student builds a chat app for their friends. A hundred people use it. One server handles everything. It works perfectly. Then the app becomes popular. Now a million people use exactly the same design. The single server receives far more requests than it can handle. Responses slow down.

<figure markdown="span">![The same design with two amounts of users. 100 users send requests to one server, and it works fine. 1,000,000 users send requests to one server, and it is overloaded. The results: slow responses, errors and timeouts, lost data, and unhappy users who leave.](../../assets/fig/01-08.webp){ width=1280 height=530 loading=lazy }</figure>

Then requests start to fail. If the server crashes while writing data, messages can be lost. Nothing in the code was wrong. The design was wrong for the new situation. System design is how engineers think ahead, so that growth and failure are planned for, instead of being emergencies.

### Architecture, system design and software design { #s9 data-t=478 }

Next, three terms that people use loosely, and sometimes interchangeably. Let’s separate them using the idea of zoom levels, like a map. Software architecture is the most zoomed-out view. It covers the most important decisions, the ones that are hardest to change later, and the principles everyone follows. For example: will we build one large application, or many small services? That decision affects every team for years.

<div class="slide sides"><div><b>Software architecture</b><small>Zoom level: the whole landscape</small><ul><li>The most important, hardest-to-change decisions</li><li>Overall structure and guiding principles</li><li>Example: one app or many small services?</li></ul></div><div><b>System design</b><small>Zoom level: the system’s parts</small><ul><li>Components, data, and how they connect</li><li>Built to meet stated requirements</li><li>Example: phone → server → database</li></ul></div><div><b>Software design</b><small>Zoom level: inside one component</small><ul><li>Classes, functions, and modules</li><li>Clean, testable, changeable code</li><li>Example: a MessageService class</li></ul></div></div>

System design zooms in one level. It defines the specific components, the data, and the connections between them, so that the system meets its requirements. For example: a phone app talks to a server, which stores messages in a database. Software design zooms all the way in, to the inside of one component. It is about classes, functions, and modules.

For example, how should the code that saves a message be organized so it is easy to test and to change? In practice, these levels overlap, and different companies draw the lines differently. What matters is that you know which zoom level a conversation is happening at.

### High-Level Design vs Low-Level Design { #s10 data-t=555 }

Inside system design itself, there are two common levels of detail. They are called high-level design, often shortened to HLD, and low-level design, or LLD. High-level design is the big picture. The left side of the diagram shows boxes and arrows: the client, the server, the database, and how requests flow between them.

<figure markdown="span">![High-level design on the left: a client sends to a server, and the server sends to a database. A dotted line leads from the server to low-level design on the right: the data fields and the functions inside that one server.](../../assets/fig/01-10.webp){ width=1280 height=562 loading=lazy }</figure>

```{ .text title="Inside the server: a message, and two functions" }
Message
  id            integer
  sender_id     integer
  recipient_id  integer
  body          text (≤ 2000)
  created_at    timestamp

send_message(sender, to, text)
    → message_id
get_messages(user, since)
    → list of Message
```

A high-level design answers the question: what are the major parts, and how do they fit together? You could explain it on a whiteboard in five minutes. Low-level design zooms into one of those boxes. The right side shows the details of the server: the exact shape of a message record, the functions the server provides, and their inputs and outputs.

A low-level design answers the question: how exactly will this part be built? Usually, teams agree on the high-level design first, and then write low-level designs for each part. This book moves mostly at the high level, and Chapters 27 and 28 bring us down to the low level and to real code.

### Quick check

{{ask 1/1}}
