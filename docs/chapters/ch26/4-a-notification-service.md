---
title: "A notification service"
description: "Chapter 26, lesson 4 of System Design: From Zero to Advanced."
chapter: 26
lesson: 4
---

# A notification service

{{where}}

### Notification service: requirements { #s43 data-t=1966 }

Design four: a notification service, which sends push notifications, emails, and text messages on behalf of every other service. Requirements. Channels: mobile push through Apple and Google, email, SMS, and in-app messages. Volume: 50 million a day, with marketing campaigns sending 10 million in an hour. And priorities: a login code must arrive in seconds, while a marketing message can wait.

<div class="slide"><table><thead><tr><th scope="col">Requirement</th><th scope="col">Detail</th></tr></thead><tbody><tr><td>Channels</td><td>Mobile push (APNs/FCM), email, SMS, in-app</td></tr><tr><td>Volume</td><td>50 M notifications/day; marketing bursts of 10 M in an hour</td></tr><tr><td>Priorities</td><td>Security codes in seconds; marketing can wait</td></tr><tr><td>User preferences</td><td>Opt-outs per channel and type; quiet hours; language</td></tr><tr><td>No duplicates, no spam</td><td>Idempotent; rate limits per user; dedupe</td></tr><tr><td>Tracking</td><td>Sent, delivered, opened, failed</td></tr></tbody></table></div>

User preferences: people opt out per channel and type, set quiet hours, and have a language. There must be no duplicates and no spamming, so sends are idempotent, and rate-limited per user. And we track whether each notification was sent, delivered, opened, or failed.

### Notification service: architecture { #s44 data-t=2010 }

The architecture. Other services call the notification API with an event, like “order 981 shipped”, and an idempotency key. The API checks the user’s preferences and quiet hours, picks the channels, and renders the right template in the user’s language.

<figure markdown="span">![The notification service. Other services report events, such as order 981 shipped, to the notification API. It checks them, and reads the user’s preferences and the templates. Security and order messages go to a high-priority queue, and marketing goes to a bulk queue. Workers for push, email and SMS take from both, and call the outside providers.](../../assets/fig/26-44.webp){ width=1280 height=521 loading=lazy }</figure>

Then it places the work on separate queues by priority: a high-priority queue for security codes and transactional messages, and a bulk queue for marketing. Separate queues are bulkheads, from [Chapter 13](../ch13/index.md): a ten-million message campaign can never delay someone’s login code. Channel workers send through external providers: Apple and Google for push, and email and SMS providers.

Those providers have their own rate limits, outages, and costs, so workers retry with backoff, and fall back to a second provider when one fails.

### Notification service: data model { #s45 data-t=2073 }

The data model. Preferences record, per user, which types and channels are enabled: marketing by text message, off. Quiet hours store a time zone and a window. Devices hold push tokens per platform. Templates store each message type, per language and channel, with versions.

```{ .text }
preferences(user_id, type, channel, enabled)       -- ('marketing', 'sms', false)
quiet_hours(user_id, tz, start, end)               -- Europe/Lisbon 22:00–08:00
devices(user_id, platform, token, last_seen)       -- push tokens
templates(type, locale, channel, version, body)    -- 'order_shipped', 'pt-PT', 'push'
notifications(id, idempotency_key UNIQUE, user_id, type, channel,
              status, provider_msg_id, created_at, sent_at, opened_at)
```

And the notifications table records every notification, with a unique idempotency key, its status, the provider’s message ID for tracking, and timestamps for sent and opened. That one unique constraint, again, is what prevents duplicates when callers retry.

### Notification service: templates and languages { #s46 data-t=2117 }

Templates make notifications consistent and translatable. Each message type has a template per language and channel. Here is the “order shipped” push notification in European Portuguese, with placeholders for the order ID and the estimated date. Rendering fills the placeholders, and formats dates the way each locale expects: 5/11 in Portugal, but 11/5 in the United States.

```{ .python }
templates['order_shipped']['pt-PT']['push'] = {
  'title': 'A sua encomenda foi enviada',
  'body':  'Pedido {order_id} chega {eta_date:short}.'
}
render('order_shipped', locale=user.locale, channel='push',
       vars={'order_id': 'ORD-7KQ4', 'eta_date': date(2026, 11, 5)})
# → 'Pedido ORD-7KQ4 chega 05/11.'   (dates formatted per locale)
# Missing translation → fall back to 'en', and log it
```

If a translation is missing, fall back to English, and log it so translators can fix it. Product teams can then change wording without engineers deploying code.

### Notification service: one notification, safely { #s47 data-t=2162 }

One notification, safely. The orders service asks to notify user 42 that order 981 shipped, with the idempotency key `order-981-shipped`. The API hasn’t seen that key, so it records it, checks preferences, push is allowed, and enqueues the job.

<figure markdown="span">![One notification, and a retry. The orders service asks to tell user 42 that the order was shipped, with a key. The API has not seen the key, so it saves it, checks the preferences, and puts the message in the queue. The orders service asks again with the same key, and hears: already accepted. A push worker sends the message to the phone. Invalid device tokens are removed.](../../assets/fig/26-47.webp){ width=1280 height=498 loading=lazy }</figure>

The orders service times out and retries with the same key; the API recognizes it, and doesn’t create a duplicate, the idempotency of [Chapter 13](../ch13/index.md). The push worker sends to the user’s device tokens. If the provider reports a token is invalid, perhaps the app was uninstalled, the token is removed, as [Chapter 20](../ch20/index.md) recommended.

### Security codes are special { #s48 data-t=2212 }

Security codes need special care. They use the highest priority queue, and separate provider capacity, so a campaign can’t delay them. They expire quickly, five to ten minutes, with only one active code per purpose.

<div class="slide"><p class="intro">Login / verification codes (Ch 19):</p><ol><li>Highest priority queue; separate provider capacity</li><li>Short expiry (e.g. 5-10 min); one active code per purpose</li><li>Rate-limit requests per phone and per IP — SMS pumping fraud costs real money</li><li>Never log the code; store only a hash</li></ol></div>

Rate-limit code requests per phone number and per address: attackers abuse SMS sending to generate fees from premium numbers, called SMS pumping fraud, which costs companies real money. And never log the code itself; store only a hash, like a password. A notification feature, with a security design inside.

### Notification service: when a provider fails { #s49 data-t=2257 }

External providers fail. Suppose SMS provider A starts failing 40% of requests. A circuit breaker per provider, from [Chapter 12](../ch12/index.md), notices the error rate and opens, so workers stop sending to A, rather than wasting time and retries. Traffic routes to provider B instead.

<figure markdown="span">![An SMS provider fails. The SMS worker sends through a circuit breaker for each provider. Provider A has 40% errors, so its breaker opens, and the messages go to provider B. Messages that fail too often go to a dead-letter queue.](../../assets/fig/26-49.webp){ width=1280 height=680 loading=lazy }</figure>

Messages that still fail after several attempts go to a dead-letter queue, from [Chapter 9](../ch09/index.md), where they can be inspected and retried later. Security codes might also fall back to another channel, such as email or push, if text messages are failing. Two providers cost more, but notifications that silently stop are worse.

### Notification service: sizing a campaign { #s50 data-t=2306 }

Sizing a marketing campaign: 10 million users within one hour is about 2,800 sends per second. Providers impose rate limits, say, illustratively, a thousand text messages per second per account, and text messages cost real money each, so they’re used only where push or email won’t do. For push, if each worker sends about 500 per second, six workers plus headroom suffice.

<div class="slide sums"><p class="soft">Marketing: 10 M users within 1 hour → ≈ 2,800 sends/s</p><p>Provider limit (illustrative): 1,000 SMS/s per account</p><p>SMS costs real money per message → send only where push/email won’t do</p><p class="key">Push: workers at ~500 sends/s each → ~6 workers + headroom</p><p class="key">Spread over the hour, respect each user’s time zone and quiet hours</p></div>

And the campaign is spread across the hour, respecting each user’s time zone and quiet hours, so nobody is woken at three in the morning by a discount. Good notification systems are polite by design.

### Digests: many events, one notification { #s51 data-t=2356 }

Digests turn many events into one notification. When the comments service reports a new comment on a post, the notification API buffers it for the user, with a ten-minute window. More comments arrive, and join the same buffer. When the window closes, the buffer holds five events, and the user receives one notification: “5 new comments on your post”.

<figure markdown="span">![Five comments, one message. Each new comment on post 7 is reported to the notification API. It collects them for user 42 for 10 minutes. When the time is over, the user gets one message: 5 new comments on your post.](../../assets/fig/26-51.webp){ width=1280 height=389 loading=lazy }</figure>

It’s the windowing of [Chapter 23](../ch23/index.md), used for kindness. Pick windows per type: security alerts never wait; social activity can.

### Notification service: deep dive: don’t annoy people { #s52 data-t=2396 }

A deep dive into something technical teams often forget: not annoying people. Set frequency caps, for example at most three marketing notifications per user per day. Collapse and digest: “5 new comments”, as one notification, instead of five.

<div class="slide"><ol><li>Frequency caps: e.g. max 3 marketing notifications per user per day</li><li>Collapse and digest: ‘5 new comments’ instead of 5 notifications</li><li>Track opens and opt-outs per type: a rising opt-out rate is an alarm</li><li>Unsubscribe in one tap (and legally required for marketing email in many places)</li></ol></div>

Track opens and opt-outs per notification type: a rising opt-out rate is an alarm, because every person who disables notifications is lost for every future message, including important ones. And make unsubscribing a single tap; for marketing email, many countries’ laws require it.

### The in-app inbox { #s53 data-t=2440 }

Push notifications can be missed, dismissed, or disabled, so many apps keep a durable in-app inbox. Every notification is also written there, paginated, newest first, as in [Chapter 5](../ch05/index.md). The unread badge comes from a cached counter, updated when items are read. When the app is open, new items arrive in real time through the [WebSocket](../../glossary.md#websocket){.term} gateways of [Chapter 20](../ch20/index.md).

<div class="slide"><p class="intro">Push can be missed or disabled — keep a durable copy:</p><ol><li>Every notification also written to the user’s inbox (paginated, newest first)</li><li>Unread count badge: cached counter, updated on read</li><li>Real-time update via the WebSocket gateway (Ch 20) when the app is open</li><li>Retention: e.g. 90 days, then delete</li></ol></div>

And items are deleted after a retention period, say 90 days, the data minimization of [Chapter 19](../ch19/index.md). The inbox is the reliable record; push is just the fast nudge.

### Measuring notifications { #s54 data-t=2484 }

How do we measure the notification service? Accepted to sent latency, the time spent in our own queues: for high priority, p99 under five seconds. Provider delivery rate: the share accepted by Apple, Google, or the SMS provider; a sudden drop usually means a provider problem. Open rate per notification type tells us whether people find it useful.

<div class="slide"><table><thead><tr><th scope="col">Metric</th><th scope="col">Meaning</th><th scope="col">Watch for</th></tr></thead><tbody><tr><td>Accepted → sent latency</td><td>Time in our queues</td><td>High-priority p99 &lt; 5 s</td></tr><tr><td>Provider delivery rate</td><td>% accepted by APNs/FCM/SMS</td><td>Drops = provider issue</td></tr><tr><td>Open rate per type</td><td>Did people find it useful?</td><td>Falling = annoying</td></tr><tr><td>Opt-out rate per type</td><td>Did it make people leave?</td><td>Rising = stop sending</td></tr></tbody></table></div>

And opt-out rate per type tells us whether it’s driving people away. Technical health and user health, side by side, the observability of [Chapter 18](../ch18/index.md) applied to communication.

### Quick check

{{ask 26/4}}
