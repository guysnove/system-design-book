---
title: "Worked example: a small messaging app"
description: "Chapter 1, lesson 3 of System Design: From Zero to Advanced."
chapter: 1
lesson: 3
---

# Worked example: a small messaging app

{{where}}

### The task { #s19 data-t=1234 }

Now let’s put everything together. We will design a basic messaging application, step by step, the way an engineer would. Our process has six steps: requirements, components, data, the interface between client and server, the request flow, and finally an honest evaluation of our design.

<div class="slide sums"><p>Let’s design a basic messaging app</p><p class="soft">Requirements → Components → Data → API → Flow → Evaluation</p></div>

### Step 1: Requirements { #s20 data-t=1257 }

Step one: requirements. Never start drawing boxes before you know what you are building. Our functional requirements for version 1 are small on purpose. A user can sign in. A user can send a text message to one other person. And a user can read the history of a conversation. Just as important is what we are not building yet.

<div class="slide sides"><div><b>Functional (in scope)</b><small>Version 1 features</small><ul><li>Sign in</li><li>Send a text message to one person</li><li>Read a conversation’s history</li></ul></div><div><b>Non-functional</b><small>Quality targets</small><ul><li>Never lose an accepted message</li><li>Delivered within a few seconds</li><li>~1,000 users now, able to grow</li><li>Simple to build and run</li></ul></div></div>

No group chats. No photos or video. No online status or read receipts. No calls. Writing down what is out of scope protects the design from growing in every direction at once. Our non-functional requirements: first, never lose a message once the app has said it was sent. Second, a message should arrive within a few seconds. Not instantly yet.

We will get to real-time later. Third, about a thousand users at launch, with room to grow. And fourth, it must be simple to build and run, because we are a tiny team.

### Step 2: Components { #s21 data-t=1323 }

Step two: components. Which parts do we need, and why? First, the client: the messaging app on Alice’s phone and on Bob’s phone. It shows conversations and lets users type. Notice that Alice’s phone never talks directly to Bob’s phone. Phones switch off and change networks, so they are not reliable meeting points.

<figure markdown="span">![Alice’s app and Bob’s app both send HTTPS requests to one application server, which holds the messaging logic. The server uses SQL to talk to one database with the users and messages.](../../assets/fig/01-21.webp){ width=1280 height=435 loading=lazy }</figure>

So we add a server, one machine that is always on and that every phone can reach. Its job: check who the user is, accept messages, and hand back conversations. Clients talk to it over the internet, using a secure protocol called HTTPS. [Chapter 2](../ch02/index.md) explains exactly how that works. Finally, a database. Why not just keep messages in the server’s memory? Because memory is wiped when a program restarts or crashes.

A database writes data to disk, carefully, so it survives restarts. That is how we meet our requirement to never lose an accepted message. The server talks to the database using a query language called SQL. Notice the split of responsibilities. The client handles the screen. The server handles the rules. The database handles remembering.

Just like the waiter, the kitchen, and the pantry. This three-part shape is called a three-tier architecture, and [Chapter 3](../ch03/index.md) explores it in detail.

### Step 3: Data model { #s22 data-t=1415 }

Step three: what data do we store? Let’s sketch it as two tables. A table is like a spreadsheet: each row is one record, and each column is one piece of information. The users table has one row per person: a unique user ID, a display name, and the date they joined.

```{ .sql }
SELECT * FROM messages
WHERE (sender_id = alice AND recipient_id = bob)
   OR (sender_id = bob   AND recipient_id = alice)
ORDER BY created_at;
```

In a real system, there would also be login details, which we will secure properly in [Chapter 19](../ch19/index.md). The messages table has one row per message. A unique message ID. A sender ID and a recipient ID, which point to rows in the users table. The text itself. And a timestamp, the exact time the server accepted the message. Why the timestamp? Because our reliability requirement says messages must appear in order.

To show the conversation between Alice and Bob, the server asks the database for all messages between those two users, sorted by time. That one design decision makes ordering simple.

### Step 4: The API between client and server { #s23 data-t=1484 }

Step four: how exactly does the client talk to the server? We define an interface called an API, an application programming interface. Think of it as the restaurant’s menu: a fixed list of things you can ask for, and how to ask. Our first operation sends a message.

```{ .text title="Send a message" }
POST /messages
  { "to": "bob", "text": "Free tonight?" }

← 201 Created
  { "id": 1042, "created_at": "2026-11-03T18:04:05Z" }
```

```{ .text title="Read a conversation" }
GET /conversations/bob/messages?since=2026-11-03T18:00:00Z

← 200 OK  [ { "id": 1042, "from": "alice", "text": "Free tonight?" } ]
```

The client makes a `POST` request to the `/messages` address, with the recipient and the text, written in a simple text format called JSON. The server replies with a success code, the new message’s ID, and the time it was stored. Our second operation reads a conversation.

The client makes a `GET` request, asking for all messages with Bob that arrived after a certain time. The server replies with a list of messages. Do not worry about memorizing this format. [Chapter 5](../ch05/index.md) is all about APIs.

The important idea here is that the client and server agree on a contract, and as long as both sides keep it, each side can be changed independently.

### Step 5: Following one message { #s24 data-t=1552 }

Step five: let’s follow one message through the system. Alice types “are you free tonight?” and taps Send. Her app sends the `POST` request to our server. The server checks the request. Is Alice really signed in? Is Bob a real user? Is the message empty, or impossibly long? Never trust input from the outside.

<figure markdown="span">![Alice’s app and Bob’s app connect to the application server, and the server connects to the database. The steps: 1. Alice taps Send. 2. The server checks if she is signed in and the message is valid. 3. The database saves the row. 4. The server replies: stored. 5. Bob’s app asks if there is anything new. 6. The server returns the message.](../../assets/fig/01-24.webp){ width=1280 height=432 loading=lazy }</figure>

If anything is wrong, the server rejects the request right here. If everything is fine, the server asks the database to save a new row in the messages table. The database writes it to disk and confirms. Only now does the server reply to Alice: “Stored. Here is the message ID.” Her app shows the message as sent.

This order matters a lot, and we will come back to it soon. Now, how does Bob find out? In this first version, Bob’s app simply asks the server every few seconds: “Are there any new messages for me since my last check?” This technique is called polling.

The server looks in the database for Bob’s new messages, finds Alice’s, and returns it. Bob’s phone buzzes. We have a working design. Every requirement for version 1 is met.

### The server logic, in a few lines of Python { #s25 data-t=1631 }

To make this concrete, here is the heart of that server, written in a few lines of Python. This is a teaching sketch, not production code. A plain Python list called `messages` stands in for the database table. The `send_message` function receives the sender, the recipient, the text, and the current time.

```{ .python }
messages = []          # stand-in for the database table
next_id = 1

def send_message(sender, recipient, text, now):
    global next_id
    if not text or len(text) > 2000:
        return {"error": "invalid message"}
    row = {"id": next_id, "from": sender, "to": recipient,
           "text": text, "time": now}
    messages.append(row)           # 1. save first
    next_id += 1
    return {"ok": True, "id": row["id"]}  # 2. then confirm

def get_new_messages(user, since):
    return [m for m in messages
            if m["to"] == user and m["time"] > since]

print(send_message("alice", "bob", "Free tonight?", 100))
print(get_new_messages("bob", since=50))
```

```{ .text .output title="Output" }
{'ok': True, 'id': 1}
[{'id': 1, 'from': 'alice', 'to': 'bob', 'text': 'Free tonight?', 'time': 100}]
```

First, it validates: an empty message, or one longer than 2,000 characters, is rejected with an error. Then it builds a row with a new ID, saves it, and only after saving, returns “ok” with the ID. Save first, then confirm. That is the same order as in step five. The `get_new_messages` function is what Bob’s polling calls.

It returns every message addressed to that user with a time later than the last check. When we run it, Alice’s message is stored with ID one, and Bob’s check returns exactly that message.

### What if the server crashes? { #s26 data-t=1694 }

Good designers always ask: what happens when something fails? Suppose the server crashes in the middle of handling Alice’s message, before saving it. Alice never receives the “stored” confirmation. Her app shows the message as not sent yet, and tries again later. Nothing is lost, because nobody was promised anything.

<figure markdown="span">![Alice’s app sends to the application server, which has crashed, and behind it is the database. If the crash comes before the save, Alice sees no check mark and her app tries again. If it comes after the save, the message is safe on disk. The rule: confirm only after the data is stored. The risk of trying again: duplicates.](../../assets/fig/01-26.webp){ width=1280 height=346 loading=lazy }</figure>

Now suppose the crash happens after the database saved the message, but before the reply reached Alice. The message is safe on disk. When the server restarts, Bob will still receive it. This is why we confirm only after the data is stored.

If we had replied “ok” first and saved second, a crash between those two steps would mean Alice was told “sent”, but the message was gone forever. That would break our most important requirement. Did you spot the remaining problem? In the second case, Alice’s app might retry, and the message could be saved twice. Bob would see it twice.

Solving that cleanly uses an idea called idempotency, which we will meet in [Chapter 9](../ch09/index.md).

{{simulation}}

### Step 6: Honest evaluation { #s27 data-t=1766 }

Step six: evaluate the design honestly against our requirements. It meets them for a thousand users. But let’s find its weaknesses, because that is where the next chapters begin. Weakness one: there is only one server. If it crashes, or needs an update, nobody can send anything. A component whose failure stops the whole system is called a single point of failure.

<figure markdown="span">![The same small app, with its weak points marked. The one application server and the one database can each stop the whole system. Two more weak points: asking again and again for new messages wastes requests, and every read goes to the database.](../../assets/fig/01-27.webp){ width=1280 height=432 loading=lazy }</figure>

Load balancing and redundancy, in Chapters 8 and 13, fix this. Weakness two: the database is also a single point of failure, and one day it will be too small. Database replication and scaling come in [Chapter 11](../ch11/index.md). Weakness three: polling. If a million phones each ask every few seconds, most of those requests return nothing.

That wastes resources and still adds delay. Real-time connections, in [Chapter 20](../ch20/index.md), solve this. And weakness four: every conversation read goes to the database, even for the same popular data. Caching, in [Chapter 7](../ch07/index.md), helps here. So, is this a bad design? No. It is the right design for its requirements: small scale, small team, simple to run.

We chose simplicity, and we accepted these limits on purpose. That is a trade-off made consciously, which is exactly what good system design looks like.
