---
title: "Monoliths and deployment"
description: "Chapter 3, lesson 4 of System Design: From Zero to Advanced."
chapter: 3
lesson: 4
---

# Monoliths and deployment

{{where}}

## Monoliths

### The monolith { #s19 data-t=1097 }

Finally, how is the application code itself packaged? The most common answer, especially at the start, is a [monolith](../../glossary.md#monolith){.term}. A monolith is one application, built from one codebase, deployed as one unit. Inside it, the catalog, cart, orders, payments, and user accounts are separate modules, but they all run in the same program. Monoliths have real advantages.

<figure markdown="span">![A monolith. Clients send to one shop application, which uses one database. Catalog, cart, orders, payments and users are all inside that one application. It is simple to build, test and deploy, but one bug can crash everything, and it must grow as one unit.](../../assets/fig/03-19.webp){ width=1280 height=346 loading=lazy }</figure>

They are simple to build, to test, and to run. A function call between modules is fast and cannot be lost on the network. Debugging means reading one program’s logs. For a small team, this is usually the right choice. The disadvantages appear with scale. A bug in one module can crash the whole application. Every small change requires redeploying everything.

And if only the search feature is busy, you must still copy the entire application to scale it. Later, in [Chapter 12](../ch12/index.md), we will see how some organizations split monoliths into microservices, and why many should not. A well-organized monolith is not a failure. It is often the wisest starting point.

### Inside a well-organized monolith { #s20 data-t=1175 }

A monolith does not have to be a tangled mess. Inside a well-organized one, code is arranged in layers. Routes, sometimes called controllers, only deal with HTTP: reading the request and writing the response. Services hold the business rules, like “you cannot check out an empty cart”. Repositories are the only code that talks to the database.

<figure markdown="span">![Layers inside one application, from top to bottom: routes and controllers receive HTTP, services hold the business rules, repositories do all database access, and under them is the database. Each layer calls only the one below it.](../../assets/fig/03-20.webp){ width=1185 height=779 loading=lazy }</figure>

And across these layers, the code is split by business area: catalog, cart, orders. Each area only uses the others through clear functions. This is called a modular monolith. It gives you most of the organization of separate services, with the simplicity of one deployment. And if one day you need to split out a service, clean boundaries make it far easier. Chapters 15 and 27 return to these patterns.

## Deployment

### A basic deployment { #s21 data-t=1234 }

How does such an application reach real users? Here is a basic deployment. We rent a virtual machine from a cloud provider. On it, we run Nginx as the web server, and our application. Next to it, we use a managed database, where the provider handles backups and updates. Developers push code to a repository.

<figure markdown="span">![A developer pushes code to a Git repository, which deploys it to a virtual machine at a cloud provider. The machine runs Nginx, the app and the TLS certificate, and uses a managed database with automatic backups. Users first ask DNS for the address, then connect to the machine over HTTPS.](../../assets/fig/03-21.webp){ width=1280 height=451 loading=lazy }</figure>

A deployment step copies the new version to the machine and restarts the application. [Chapter 17](../ch17/index.md) will automate this with continuous delivery pipelines. We register a domain name, point its DNS record to the machine’s public [IP address](../../glossary.md#ip-address){.term}, and install a TLS certificate, often free from a service like Let’s Encrypt, so users get HTTPS.

Secrets, like the database password, are passed as configuration, never written into the code. This single-machine setup can serve a surprising number of users. Its weakness is obvious: one machine is a single point of failure. Fixing that is where the next chapters take us.

### What runs on the server machine? { #s22 data-t=1308 }

Running an application in production needs more than the code itself. Four supporting pieces appear in almost every deployment. A process manager, such as systemd, or a container platform, starts the application when the machine boots, and restarts it automatically if it crashes. A health check is a tiny endpoint, often `/health`, that answers “I am OK”.

<div class="slide"><p class="intro">Beyond your code, a production machine needs:</p><ol><li>A process manager — starts the app, restarts it if it crashes</li><li>A health check — an endpoint like /health that says ‘I am OK’</li><li>Logs — a record of every request and error, kept somewhere safe</li><li>Configuration from the environment — secrets never in the code</li></ol></div>

Load balancers and monitoring tools call it every few seconds to decide whether this server should receive traffic. Logs record every request and every error. When something goes wrong at three in the morning, logs are how engineers find out what happened. [Chapter 18](../ch18/index.md) covers this.

And configuration, such as the database address and passwords, comes from environment variables or a secrets manager, never from the code. That way, the exact same code can run on a developer’s laptop, in testing, and in production, with different settings. Small details like these are what separate a demo from a dependable service.

### Network zones: protecting the tiers { #s23 data-t=1382 }

Real deployments also use the network itself to protect the tiers. Only the web server, or later the load balancer, is placed in a public zone. A firewall allows the internet to reach it only on port 443. The application servers and the database live in a private zone, with no direct route from the internet.

<figure markdown="span">![Two network zones. Internet users reach the web server in the public zone, on port 443 only. The web server reaches the app servers in the private zone, on port 8080 only. The app servers reach the database, on port 5432 only. The internet cannot reach the private zone.](../../assets/fig/03-23.webp){ width=1280 height=217 loading=lazy }</figure>

The firewall rules say: only the web server may reach the application servers, on their port, and only the application servers may reach the database, on its port. So even if an attacker discovers the database’s address, they cannot connect to it.

This layering of protections is called defense in depth, and it is the network version of the three-tier rule: each tier talks only to its neighbor.

### Quick check

{{ask 3/4}}
