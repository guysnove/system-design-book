---
title: "Where state lives"
description: "Chapter 3, lesson 3 of System Design: From Zero to Advanced."
chapter: 3
lesson: 3
---

# Where state lives

{{where}}

### Stateful servers: the problem { #s15 data-t=869 }

Now one of the most important ideas in system design: state. State is information the system remembers between requests, like what is in your shopping cart. A server is called stateful if it keeps that information in its own memory. Suppose the shopper adds the lamp, and server A remembers the cart in memory. Now we grow and add server B.

<figure markdown="span">![A shopper’s first request, add lamp, goes to server A, which keeps the cart in its own memory. The next request, view cart, goes to server B, where the cart is empty. If server A restarts, the cart is gone.](../../assets/fig/03-15.webp){ width=1280 height=503 loading=lazy }</figure>

The shopper’s next request, “view my cart”, happens to go to B. B has never seen this shopper, so it answers “Your cart is empty.” Worse, if server A restarts for an update, every cart in its memory disappears. Stateful servers make it hard to add servers, hard to remove them, and hard to survive crashes.

There is a workaround, called sticky [sessions](../../glossary.md#session){.term}, where the load balancer always sends a user to the same server. It helps, but a crash still loses the data.

### Stateless servers: the solution { #s16 data-t=929 }

The solution is to make the application servers stateless. A stateless server keeps nothing about a user in its own memory between requests. Instead, every request carries what is needed to identify the user, usually a token, and any lasting state, like the cart, is kept in a shared database or cache that all servers can reach.

<figure markdown="span">![A shopper sends a token with every request, to server A or server B. Neither server remembers users. Both read carts and sessions from one shared store. So any server can answer any request, and servers can be added, removed or restarted freely.](../../assets/fig/03-16.webp){ width=1280 height=430 loading=lazy }</figure>

Now any server can answer any request. We can add ten servers during a sale, remove them afterwards, and restart them one by one for updates, and no shopper notices. Notice that the state did not disappear. It moved, to a place designed to store it safely.

This is why the rule in modern design is: keep application servers stateless, and push state down to the data tier. HTTP itself was designed this way. Each request stands on its own.

### How does a stateless server know who you are? { #s17 data-t=990 }

If servers keep no memory, how does the shop know who you are on every request? There are two common methods. In the first, when you log in, the server creates a random session ID, saves it in a shared session store, and sends it to your browser in a cookie.

<figure markdown="span">![Login with a session. The browser sends the email and password to any app server. The server saves session abc123 for user 981 in the session store, and gives the browser a cookie with abc123. Next time, the browser sends the cookie, and the server asks the store who abc123 is. Another way is a signed token, which needs no lookup.](../../assets/fig/03-17.webp){ width=1280 height=496 loading=lazy }</figure>

From then on, the browser automatically attaches that cookie to every request. Whichever server receives it looks up the session ID in the shared store, and learns that this is user 981. The second method is a signed token. The server puts the user’s ID inside a token and signs it with a secret key.

Later, any server can verify the signature without looking anything up. Both methods keep the application servers stateless. We will compare them properly, including their security [trade-offs](../../glossary.md#tradeoff){.term}, in [Chapter 19](../ch19/index.md).

{{simulation}}

### When is stateful the right choice? { #s18 data-t=1050 }

So is state always bad? No. Some components are stateful by nature. The database is stateful: storing state is its whole job. A chat server holding open WebSocket connections is stateful, because each connection lives on one specific machine. So is a game server running a live match.

<div class="slide sides"><div><b>Prefer stateless</b><small>Most web and API servers</small><ul><li>Product pages, carts, checkout</li><li>Any request can go to any server</li><li>Easy scaling and updates</li></ul></div><div><b>Stateful is natural</b><small>Long-lived connections and data</small><ul><li>Databases and caches themselves</li><li>WebSocket chat servers (open connections)</li><li>Multiplayer game rooms</li></ul></div></div>

The design skill is to know where state lives, keep it in as few, well-protected places as possible, and keep everything else stateless. When you meet stateful components later in the book, like databases in [Chapter 11](../ch11/index.md) and chat servers in [Chapter 20](../ch20/index.md), you will see special techniques for scaling them.

### Quick check

{{ask 3/3}}
