---
title: About
hide: [navigation]
---

# About this book

This book goes with the 30-chapter video course "System Design: From Zero to Advanced" by Guysnove. The text is based on the lessons of that course, and was changed so that it reads as a book. The diagrams come from the slides of the course. Slides with words or code are shown as real text, so you can search them and copy them. Each diagram has a description in words for people who use a screen reader. AI (Claude) wrote these descriptions. The simulations, questions, learning graph and glossary were made for the book.

The course and this book were made with the help of AI (Claude). If you find a mistake, please report it on the book's GitHub page.

## What is real and what is an example

- The messaging app, its people and its numbers are invented for teaching.
- Prices and workloads are examples. Check your cloud provider's current prices.
- Chapter 25 is about real companies. It separates facts that the companies have published from guesses, and says which is which.
- The simulations are simplified. They show how an idea behaves, not how fast a real system is.

This book is independent. It is not connected with or approved by any company it mentions.

## Main references of the course

- **Networking and the web:** MDN Web Docs, Cloudflare Learning Center
- **Data:** PostgreSQL documentation, Redis documentation, Apache Kafka documentation, *Designing Data-Intensive Applications* by Martin Kleppmann
- **Distributed systems:** MIT 6.5840 course materials
- **Reliability and monitoring:** Google's Site Reliability Engineering books, OpenTelemetry documentation
- **Architecture:** AWS Well-Architected Framework, Azure Architecture Center, articles by Martin Fowler
- **Security:** OWASP Cheat Sheet Series
- **Data platforms and AI:** Apache Spark documentation, Google Cloud's MLOps guides
- **Design interviews:** The System Design Primer

## Thanks to Dan McCreary

The [learning graph](learning-graph.md) follows the method and the file format of [Dan McCreary](https://github.com/dmccreary), from his work [Building Intelligent Textbooks With AI](https://dmccreary.github.io/intelligent-textbooks/) and his [Agent Skills for Intelligent Textbooks](https://github.com/dmccreary/ibook-skills). His books also gave the idea for the page of [common questions](questions.md). His work has the license [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), and the learning graph of this book has the same license. The other text, pictures and code were made for this book.

## Where the numbers come from

- **Results from small programs** come from programs that were really run while the lessons were made. Six of them were run again in December 2026, and you can [run them yourself](https://github.com/guysnove/system-design-book/tree/main/experiments).
- **Prices, user numbers and capacities** of the example apps are made up for teaching. Always check current prices, and measure your own system.
- **Facts about real companies** in chapter 25 come from what those companies and their investors have published.

These sources were used to check key facts:

- [RFC 9110: HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110) (chapter 5)
- [Apache Cassandra: Dynamo architecture](https://cassandra.apache.org/doc/stable/cassandra/architecture/dynamo.html) (chapter 10)
- [RFC 9562: Universally Unique IDentifiers](https://www.rfc-editor.org/rfc/rfc9562) (chapter 11)
- [Microsoft: Saga pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/saga) (chapter 12)
- [DORA: software delivery performance metrics](https://dora.dev/guides/dora-metrics/) (chapter 17)
- [OWASP Top 10: 2025](https://owasp.org/Top10/2025/0x00_2025-Introduction/) (chapter 19)
- [Sequoia Capital: four numbers about WhatsApp](https://sequoiacap.com/article/four-numbers-that-explain) (chapter 25)

The fonts are Atkinson Hyperlegible and Bricolage Grotesque, both under the SIL Open Font License.

## About the author

Guysnove is a software engineer. He created this course to teach system design to complete beginners.
