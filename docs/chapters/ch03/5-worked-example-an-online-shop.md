---
title: "Worked example: an online shop"
description: "Chapter 3, lesson 5 of System Design: From Zero to Advanced."
chapter: 3
lesson: 5
---

# Worked example: an online shop

{{where}}

### Practical demonstration { #s24 data-t=1436 }

Now, our practical demonstration. We will follow a shopper buying the desk lamp, through a three-tier, stateless shop, and look closely at every decision.

<div class="slide sums"><p>Following a purchase through an online shop</p><p class="soft">Product page → cart → checkout → payment → order</p></div>

### Step 1: The shop’s architecture { #s25 data-t=1450 }

Step one: the architecture. The shopper’s browser is the presentation tier. A web server handles encryption, static files, and routing. The shop application is a stateless monolith, with modules for catalog, cart, and orders. The database holds products, carts, and orders. And one external system: a payment provider.

<figure markdown="span">![Picture: Step 1: The shop’s architecture. It shows: EXTERNAL; Payment provider; e.g. card processor; HTTPS API; HTTPS; Shopper’s browser; Web server; Shop application; TLS - static - routing; stateless monolith; SQL; Database; products - carts - orders](../../assets/fig/03-25.webp){ width=1280 height=551 loading=lazy }</figure>

Shops almost never process card numbers themselves, because doing that safely requires strict security certification. Instead, they call a specialized provider’s API. Remember, an external system is one we do not control. It can be slow, or down, and our design must cope.

### Step 2: Viewing the product { #s26 data-t=1498 }

Step two. The shopper opens the product page. The browser requests product 42. The application reads it from the database and returns name, price, and stock. The lamp’s photo and the page’s styles are static, so the web server sends them directly, without bothering the application. Notice that viewing a product only reads data.

<figure markdown="span">![Picture: Step 2: Viewing the product. It shows: GET /products/42 › product; data; Images and CSS come from; the web server directly; Reading is safe to repeat and; easy to cache](../../assets/fig/03-26.webp){ width=1280 height=331 loading=lazy }</figure>

Reading is safe to repeat, and it is the same for everyone, which makes it a perfect candidate for caching later. In most shops, reads outnumber purchases by a hundred to one or more. That ratio will shape many future design decisions.

### Step 3: Adding to the cart { #s27 data-t=1542 }

Step three. The shopper taps add to cart. The browser sends a post request with the product ID, and a token that identifies the user. The application checks the token, checks that product 42 exists, and saves a row in the cart items table. It does not trust a price sent from the browser.

<figure markdown="span">![Picture: Step 3: Adding to the cart. It shows: App server 1; POST /cart; INSERT; Browser; Database; token: user 981; SELECT; cart\_items; GET /cart; App server 2](../../assets/fig/03-27.webp){ width=1280 height=412 loading=lazy }</figure>

It will read the price from the database itself. A moment later, the shopper views the cart, and this request happens to reach a different application server. No problem. Because the cart lives in the database, not in a server’s memory, server two finds it immediately. This is the stateless design paying off.

### Step 4: Checkout { #s28 data-t=1590 }

Step four, checkout, the most important request in the shop. The application reads the cart, and the current prices, from the database. Next it reserves the stock, changing three to two, but only if the stock is still greater than zero.

<figure markdown="span">![Picture: Step 4: Checkout. It shows: POST /checkout; read cart + current prices; reserve stock: 3 › 2 (if still › 0); charge $25 (with a unique request ID); approved; create order: PAID; 201 Created — order #7731](../../assets/fig/03-28.webp){ width=1280 height=496 loading=lazy }</figure>

The database does this check and the change as one indivisible step, so two shoppers can never both take the last lamp. [Chapter 6](../ch06/index.md) explains these transactions, and [Chapter 14](../ch14/index.md) explores this race in detail. Then the application asks the payment provider to charge 25 dollars.

It includes a unique request ID, so that if the request is ever retried, the provider will not charge twice. The provider approves. Finally the application records the order as paid, and responds: 201, created, order number 7731. Notice the order of operations was chosen carefully: reserve, then charge, then confirm. Each step depends on the previous one succeeding.

### After checkout: don’t make the shopper wait { #s29 data-t=1661 }

After the order is paid, the shop also sends a receipt by email. If the application sends that email during the checkout request, the shopper waits while the email service works, maybe a few seconds. Worse, if the email service is down, the checkout request fails, even though the payment succeeded. That would be a terrible design.

<figure markdown="span">![Picture: After checkout: don’t make the shopper wait. It shows: Synchronous: shopper waits; for the email to send; If the email service is down,; EXTERNAL; checkout fails!; Email service; slow: 1-3 s; send receipt; Asynchronous: record a job,; reply immediately; Browser; Shop application; A background worker sends; the email; send receipt later; Job queue; Chapter 9](../../assets/fig/03-29.webp){ width=1280 height=435 loading=lazy }</figure>

The better design: the application writes a small note, send receipt for order 7731, into a job queue, and replies to the shopper immediately. A separate background worker picks up the note and sends the email, retrying if the email service is temporarily down. Notice the dashed arrow: this is asynchronous communication.

The rule is: only do inside the request what the user must wait for. Everything else can happen afterwards. [Chapter 9](../ch09/index.md) is entirely about this idea.

### Step 5: When the payment provider is slow { #s30 data-t=1723 }

Step five: what if the payment provider does not answer? First rule: never wait forever. Every call to another system needs a timeout, say ten seconds. Otherwise the request, and the shopper, hang indefinitely, and our servers fill up with stuck requests. Second, and this surprises many beginners: a timeout does not mean the payment failed.

<figure markdown="span">![Picture: Step 5: When the payment provider is slow. It shows: Never wait forever: use a; timeout (e.g. 10 s); Timed out # failed: the charge; may have happened; Ask the provider using the; same request ID; CUENT; charge; EXTERNAL; Browser; Shop application; Payment provider; If no charge: release the; not answering; reserved stock; Tell the shopper clearly what; happened](../../assets/fig/03-30.webp){ width=1280 height=419 loading=lazy }</figure>

The provider may have charged the card, and only the answer was lost. So the application asks the provider about that same unique request ID, and learns the truth. If no charge happened, it releases the reserved lamp, so stock goes back to three, and tells the shopper clearly that payment did not go through.

If the charge did happen, it completes the order. Designing these unhappy paths is a large part of real system design. [Chapter 13](../ch13/index.md) goes much deeper.

### The order’s life as a set of states { #s31 data-t=1784 }

To handle failures cleanly, the shop stores each order’s status explicitly in the database. An order starts as created. After the stock is held, it becomes stock reserved. After the payment provider confirms, it becomes paid. Then shipped, and finally delivered. Or, if payment fails or times out without a charge, cancelled, with the stock released.

<div class="slide"><table><thead><tr><th scope="col">Status</th><th scope="col">Meaning</th><th scope="col">Next possible states</th></tr></thead><tbody><tr><td>CREATED</td><td>Checkout started, nothing reserved yet</td><td>STOCK_RESERVED · CANCELLED</td></tr><tr><td>STOCK_RESERVED</td><td>Lamp held for this shopper</td><td>PAID · CANCELLED</td></tr><tr><td>PAID</td><td>Money confirmed by the provider</td><td>SHIPPED · REFUNDED</td></tr><tr><td>SHIPPED</td><td>Handed to the courier</td><td>DELIVERED</td></tr><tr><td>CANCELLED</td><td>Stock released, no charge</td><td>— (final)</td></tr></tbody></table></div>

Writing down the allowed states and transitions like this is called a state machine, and it is a powerful design tool. If a server crashes halfway through checkout, a background job can find orders stuck in stock reserved for too long, check with the payment provider, and move them forward or cancel them. Nothing is left in an unknown condition.

### Step 6: Evaluating the design { #s32 data-t=1837 }

Step six: evaluate. The design is secure, because the browser never touches the database, and every rule is enforced on the server. It is ready to grow, because the application is stateless, so we can add servers. Its weaknesses: there is still one database, which is a bottleneck and a single point of failure.

<figure markdown="span">![Picture: Step 6: Evaluating the design. It shows: Secure: browser never; touches the database; EXTERNAL; Payment provider; Stateless app: easy to add; servers; x One database: bottleneck; and single point of failure; Web server; Shop application; stateless; x Every page view hits the; database › caching (Ch 7); Database](../../assets/fig/03-32.webp){ width=1280 height=471 loading=lazy }</figure>

And every product view reads from the database, even though product data rarely changes. Caching in [Chapter 7](../ch07/index.md), load balancing in [Chapter 8](../ch08/index.md), and database scaling in [Chapter 11](../ch11/index.md) will address these. But first, we need a way to decide how big the system must be, which is next chapter’s topic.
