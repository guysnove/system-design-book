---
title: Common questions
hide: [navigation]
---

# Common questions

Short answers to the questions that beginners ask most. Most answers name the lesson that explains more.
{ .lead }

## Before you start

### Do I need to know how to program?

No. You need to know what an app and a website are. Some lessons show a few lines of code. You can skip them and still follow the idea.

### Do I have to install something?

No. The simulations run in your browser. If you know some Python, you can also run the [experiments](https://github.com/guysnove/system-design-book/tree/main/experiments) on your own computer.

### In which order should I read the chapters?

From the first to the last, if you are new. If you need one subject, open the [learning graph](learning-graph.md), choose the idea, and read only the steps in front of it.

### Must I remember all the numbers?

No. A few are useful, such as “memory is much faster than a disk” and “a trip around the world takes a good part of a second”. [Requirements and capacity estimation](chapters/ch04/index.md) shows how to work with rough numbers.

### Is my progress saved?

Yes, but only in this browser. Nothing is sent anywhere.

## The big ideas

### What is system design?

Choosing the parts of a system and deciding how they work together. Writing the code of one part comes later. Read [What a system is](chapters/ch01/1-what-a-system-is.md).

### Is there one best design?

No. Every design gives up something to get something else. A good design fits **its** requirements. That is why you ask for the requirements first. Read [Requirements and qualities](chapters/ch01/2-requirements-and-qualities.md).

### My app has 200 users. Do I need all of this?

No. One server and one database are enough for a long time. Add a part when you have measured a problem that it solves. Read [Overload, and the load balancer](chapters/ch08/1-overload-and-the-load-balancer.md).

### What is the difference between latency and throughput?

Latency is how long **one** request takes. Throughput is how **many** requests are finished each second. A bus is slower than a car, but it carries more people per hour. Read [Performance](chapters/ch04/3-performance.md).

### What is the difference between a server, a service and an app?

A server is a program that answers requests, or the computer it runs on. A service is one part of a system with its own job, such as “payments”. The app is what people see and use.

## Choosing the parts

### When do I need a cache?

When the same data is read again and again, and reading it is slow. First check that the database has the right index, because that is often the simpler repair. Read [What caching is](chapters/ch07/1-what-caching-is.md) and [Indexes](chapters/ch06/3-indexes.md).

### SQL or NoSQL?

Start with a relational (SQL) database, unless you know why it does not fit. It can do many jobs well. Choose another kind for a special need, such as very many writes. Read [NoSQL, and how to choose](chapters/ch06/6-nosql-and-how-to-choose.md).

### When do I need a message queue?

When the user does not have to wait for the work, such as sending an email. Also when work sometimes arrives faster than you can do it. Read [Queues](chapters/ch09/1-queues.md).

### Should I begin with microservices?

Usually not. Begin with one program that has clear parts inside. Split it later, when teams are in each other’s way or one part needs to grow alone. Read [The daily work, and when not to use them](chapters/ch12/5-the-daily-work-and-when-not-to-use-them.md).

### Is a load balancer the same as an API gateway?

No, but one product can do both jobs. A load balancer spreads requests over equal copies of a server. A gateway is the front door for many different services: it checks who is calling and applies limits. Read [Protecting and changing APIs](chapters/ch05/5-protecting-and-changing-apis.md).

### What is the difference between replication and sharding?

Replication keeps **the same** data on several machines. That helps with reading, and when a machine fails. Sharding puts **different** data on each machine. That helps when the data, or the writing, is too much for one. Read [Splitting the data](chapters/ch11/2-splitting-the-data.md).

### Do I need Kubernetes?

Only if you run many containers and have people who can look after it. For a small app, a simple container service is easier. Read [Running your code](chapters/ch16/3-running-your-code.md).

## Things that often confuse

### What does the CAP theorem really say?

When the network between your copies is broken, you must choose: refuse some requests, or give answers that may be old. It says nothing about normal days. Read [The CAP theorem and coordination](chapters/ch10/5-the-cap-theorem-and-coordination.md).

### Does “eventual consistency” mean that data gets lost?

No. It means that the copies need a moment until they are all the same. If you change your photo, a friend may see the old one for a few seconds. Read [Consistency](chapters/ch10/4-consistency.md).

### Why can a message arrive twice?

The receiver did the work, but its “I have it” got lost. So the sender sends the message again. That is normal. Build the receiver so that the second time does no harm. Read [Reliability and order](chapters/ch09/4-reliability-and-order.md).

### Why not simply try again when something fails?

Trying again helps with a short problem. But if a thousand clients try again at once, they keep a weak system down. Wait a little longer each time, add some chance, and stop after a few tries. Read [Resilience patterns](chapters/ch13/4-resilience-patterns.md).

### What is the difference between authentication and authorization?

Authentication: who are you? Authorization: what may you do? Logging in is the first. “Only the owner may delete this photo” is the second. Read [Logging in](chapters/ch19/2-logging-in.md).

### Do language models such as ChatGPT know my company’s documents?

Not by themselves. You search your documents first and give the best pieces to the model together with the question. This is called RAG. Read [Answers from your own documents](chapters/ch24/7-answers-from-your-own-documents.md).

## Interviews and practice

### How do I prepare for a system design interview?

Learn one method, then practice it aloud with small designs: clarify, estimate, draw, go deeper, and talk about what can fail. Read [A method for 45 minutes](chapters/ch29/2-a-method-for-45-minutes.md) and [Practice, and the day itself](chapters/ch29/10-practice-and-the-day-itself.md).

### How can I practice alone?

Take an app that you use every day. Write three things that it must do, estimate its traffic, and draw the parts. Then ask of every box: “What happens if this one stops?” Every chapter also ends with a task.

### How does WhatsApp, or Netflix, really work?

Only their engineers know everything. Chapter 25 keeps two things apart: what the companies have published, and what is a guess. Read [WhatsApp](chapters/ch25/1-whatsapp.md).

### I found a mistake. Where can I report it?

Please [open an issue on GitHub](https://github.com/guysnove/system-design-book/issues), and say which lesson it is in.

This page follows an idea from [Dan McCreary](https://github.com/dmccreary)’s intelligent textbooks, which often have a page of common questions. The questions and answers were written for this book.
{ .small }
