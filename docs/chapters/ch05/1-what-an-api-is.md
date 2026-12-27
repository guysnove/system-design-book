---
title: "What an API is"
description: "Chapter 5, lesson 1 of System Design: From Zero to Advanced."
chapter: 5
lesson: 1
---

# What an API is

{{where}}

### What is an API? { #s3 data-t=122 }

API stands for application programming interface. An interface is the surface where two things meet. Think of a restaurant menu again. The menu lists what you can ask for, and how: choose a dish by name or number, maybe pick a size. You do not need to know the recipe, the kitchen layout, or which cook is working today.

<figure markdown="span">![You order dish number 12 through the menu and the waiter, which are the interface. The kitchen behind them has the hidden details. You don’t need to know the recipe, only how to order.](../../assets/fig/05-03.webp){ width=1280 height=429 loading=lazy }</figure>

And the kitchen can change its equipment or its cooks, and as long as the menu stays the same, customers do not notice. An API is exactly this for software: a published list of operations a program offers, with the exact format of each request and response. It hides the inside, and promises the outside.

### Why do systems need APIs? { #s4 data-t=173 }

Why do systems need APIs? Because an API is a contract between two programs, and contracts make cooperation possible. One backend can serve the website, the mobile apps, and partners, all through the same API. Teams can work independently. The mobile team builds against the agreed contract, while the backend team is still writing the code behind it.

<div class="slide"><p class="intro">An API is a contract. It lets us:</p><ol><li>Serve many clients (web, iOS, Android, partners) from one backend</li><li>Let teams work independently, behind a stable boundary</li><li>Change internals freely without breaking callers</li><li>Reuse services others have built: payments, maps, email, AI</li><li>Control and protect access in one place</li></ol></div>

The backend can change its database, or rewrite a service in a different language, and as long as the contract holds, no caller notices. We can use services other companies have built: payments, maps, sending email, or AI models. Each is just an API call away.

And because every request passes through the API, it is the natural place to check identity, enforce limits, and record what happened. In system design, good APIs are the seams that let a large system be built and changed by many people.

### APIs you already use every day { #s5 data-t=244 }

You use APIs many times a day without noticing. A weather app usually does not own weather stations. It calls a weather data provider’s API. A food delivery app shows a map by calling a maps provider’s API. “Log in with Google” calls Google’s identity API. Paying in a shop calls a payment provider.

<div class="slide"><table><thead><tr><th scope="col">You do this…</th><th scope="col">Behind the scenes, an API call to…</th></tr></thead><tbody><tr><td>Check the weather in an app</td><td>A weather data provider’s forecast API</td></tr><tr><td>See a map inside a delivery app</td><td>A maps provider’s API</td></tr><tr><td>Tap ‘Log in with Google’</td><td>Google’s OAuth / identity API</td></tr><tr><td>Pay in an online shop</td><td>A payment provider’s charge API</td></tr><tr><td>Ask an AI assistant inside an app</td><td>An AI model provider’s API</td></tr></tbody></table></div>

And an app with an AI assistant calls an AI model provider. Each of those companies offers a service through a published contract, and thousands of other apps build on it. This is why modern software can be built so quickly: instead of building everything, teams assemble capabilities through APIs.

The flip side is dependency: if one of those APIs is slow or down, your app is affected, so your design must plan for it.

### An API contract has four parts { #s6 data-t=304 }

Every API operation is described by four things. First, the operation: what can be done. Create an order. Second, the request: what exactly the caller must send. Here, a `POST` to `/v1/orders`, with a JSON body containing the product ID and quantity. Third, the response: what comes back on success. Status 201, “created”, with the new order’s ID and status.

```{ .text title="1. Operation — what can be done" }
Create an order
```

```{ .text title="2. Request — what the caller must send" }
POST /v1/orders
{ "product_id": 42, "quantity": 1 }
```

```{ .text title="3. Response — what comes back" }
201 Created
{ "order_id": 7731, "status": "CREATED" }
```

```{ .text title="4. Errors — what can go wrong, and how it is reported" }
400 Bad Request  { "error": "quantity must be at least 1" }
409 Conflict     { "error": "out of stock" }
```

And fourth, the one beginners forget: errors. What can go wrong, and exactly how is it reported? A quantity of zero gives 400, “bad request”. No stock gives 409, “conflict”. Callers write code for the error cases too, so errors are part of the contract.

Teams usually write these contracts down in a standard format, such as the OpenAPI specification, which can generate documentation and test tools automatically.

### Writing the contract down: OpenAPI { #s7 data-t=371 }

Contracts should be written down precisely, not just described in a chat message. The most widely used format for REST APIs is the OpenAPI specification, written in a simple text format called YAML. This excerpt says: there is a path `/v1/orders`. It accepts `POST`, with a summary.

```{ .yaml title="openapi.yaml (excerpt)" }
paths:
  /v1/orders:
    post:
      summary: Create an order from the current cart
      requestBody:
        content:
          application/json:
            schema: { $ref: '#/components/schemas/NewOrder' }
      responses:
        '201': { description: Order created }
        '409': { description: Out of stock }
```

The request body is JSON, matching a schema called `NewOrder`, defined elsewhere in the file. And it may respond 201, “order created”, or 409, “out of stock”. Why bother? Because tools can read this file. They generate interactive documentation, where developers try calls in a browser. They generate client code for mobile apps.

They check, automatically, that the server’s real responses match the contract. Some teams write this file first, review it with the mobile and partner teams, and only then write the server. That approach is called design first, or contract first, and it catches mistakes when they are cheapest to fix.

### JSON: the common data format { #s8 data-t=444 }

Most web APIs send data as JSON, which stands for JavaScript Object Notation. Despite the name, every programming language can read and write it. JSON has only a few building blocks. Numbers, like the order ID. Strings, in double quotes, like `"PAID"`. `true` and `false`. `null`, meaning no value.

```{ .text title="A JSON document" }
{
  "order_id": 7731,                 ← number
  "status": "PAID",                  ← string
  "gift": false,                     ← true / false
  "items": [                         ← list
    { "product_id": 42, "quantity": 1 }   ← object
  ],
  "coupon": null                     ← no value
}
```

And two ways to combine them: lists, in square brackets, and objects, in curly braces, which are sets of named fields. Here, `items` is a list containing one object, with a product ID and a quantity. That is all. JSON is human-readable, which makes debugging easy: you can look at a request and understand it.

The cost is size and speed: text is bigger and slower to process than compact binary formats, which is exactly the [trade-off](../../glossary.md#tradeoff){.term} gRPC makes differently, as we will see.

### Quick check

{{ask 5/1}}
