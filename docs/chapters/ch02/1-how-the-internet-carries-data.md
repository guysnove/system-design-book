---
title: "How the internet carries data"
description: "Chapter 2, lesson 1 of System Design: From Zero to Advanced."
chapter: 2
lesson: 1
---

# How the internet carries data

{{where}}

### How the internet works: a postal analogy { #s3 data-t=121 }

Let’s start with something familiar: sending a letter. You write an address on an envelope and drop it in a postbox. Your local post office does not know the exact road to your friend’s house. It only knows one thing: letters for that region go to the regional sorting hub. The hub, in turn, only knows which office handles the destination city.

<figure markdown="span">![Picture: How the internet works: a postal analogy. It shows: Local post office; Regional sorting hub | Destination post office; aa; Sender; Receiver; Nobody knows the whole route - each hop only knows the next step](../../assets/fig/02-03.webp){ width=1280 height=384 loading=lazy }</figure>

Each step reads the address, and passes the letter one hop closer. Nobody plans the whole journey in advance. The internet works on exactly this principle. Data carries a destination address, and a chain of machines each move it one hop closer. No single computer knows the whole internet, and that is precisely why the internet can grow to billions of devices. We will now replace each part of this picture with the real thing.

### A network of networks { #s4 data-t=180 }

The word internet literally means between networks. Alice’s phone first joins a small network: her home Wi-Fi, run by a little box called a router. That home router is connected to the network of her internet service provider, or ISP. That is the company she pays for internet access.

<figure markdown="span">![Picture: A network of networks. It shows: Home network; Provider networks; Alice’s phone; Home Wi-Fi router; Alice’s ISP; internet provider; Data center; Backbone links; Data center network; Chat server; between providers](../../assets/fig/02-04.webp){ width=1280 height=406 loading=lazy }</figure>

Internet providers connect to each other, through huge high-capacity links called backbones, including cables laid across the ocean floor. And at the far end, the data center that hosts the chat server has its own network. So the internet is not one network.

It is tens of thousands of independent networks, owned by different organizations, that agree to exchange traffic using shared rules. Those shared rules are called protocols. A protocol is simply an agreed set of rules for how two machines communicate.

### Clients and servers on the network { #s5 data-t=241 }

Before we look at addresses, let’s be precise about the two roles on any network connection. A client is the side that starts the conversation. Your phone app, your web browser, a smart TV asking for the next episode. Clients come and go. They switch off, move, and change networks. A server is the side that waits.

<figure markdown="span">![Picture: Clients and servers on the network. It shows: Client: starts the conversation; Server: waits, listens,; Phone app; answers many clients; Same machine can be both, at; different times; Web browser; Server; always on, listening; Smart TV](../../assets/fig/02-05.webp){ width=1280 height=526 loading=lazy }</figure>

It runs all the time, listens for incoming connections, and answers many clients at once. Client and server are roles, not types of machine. Our chat server becomes a client the moment it asks the database for data. Keep that in mind: in big systems, almost every component is a server to someone and a client of someone else.

### Data travels in packets { #s6 data-t=292 }

There is one more big idea before we zoom in. The internet does not send your data as one continuous stream down a reserved wire. Instead, it cuts data into small pieces called [packets](../../glossary.md#packet){.term}. On most networks, a packet carries at most around 1,500 bytes of data.

<figure markdown="span">![Picture: Data travels in packets. It shows: Data is cut into packets (often; up to ~1,500 bytes); Each packet carries source; and destination addresses; Packets may take different; paths; The receiver puts them back; together](../../assets/fig/02-06.webp){ width=1280 height=420 loading=lazy }</figure>

Every packet is labeled with where it came from and where it is going, like an envelope. Different packets from the same message might even take different paths, and arrive out of order. The receiving computer puts them back together. Why do it this way? Because many conversations can share the same links at the same time.

And if one path breaks, packets can be sent around the damage. This design, called packet switching, is one reason the internet is so resilient.

### Routers: the sorting hubs { #s7 data-t=346 }

The machines that do the sorting are called routers. A router has several network links. When a packet arrives, the router reads its destination address, looks it up in a table called a routing table, and sends the packet out on the link that gets it closer to its destination.

<figure markdown="span">![Picture: Routers: the sorting hubs. It shows: A router reads each packet’s; destination; packet for 203.0.113.7 arrives; Its routing table says which; link gets it closer; to Europe; Routers share route; information with each other; If a link fails, traffic is sent; Router; Link B; reads destination; to Africa; another way; best next hop; Link C; to Asia](../../assets/fig/02-07.webp){ width=1280 height=454 loading=lazy }</figure>

Routers constantly share information with their neighbors about which destinations they can reach. So when a cable is cut, routers learn about it and start sending packets another way. A typical message crosses somewhere between a handful and a few dozen routers. Each hop adds a small delay, which will matter when we talk about [latency](../../glossary.md#latency){.term}.

### Watching the hops: traceroute { #s8 data-t=391 }

You can actually watch these hops yourself. A tool called traceroute, or tracert on Windows, sends test packets and reports every router they pass through, with the round trip time to each one. Here is an illustrative example of what the output might look like for Alice. The first hop is her own Wi-Fi router, just 2 milliseconds away.

<div class="slide"><table><thead><tr><th scope="col">Hop</th><th scope="col">Where (illustrative)</th><th scope="col">Round trip</th></tr></thead><tbody><tr><td>1</td><td>Home Wi-Fi router</td><td>2ms</td></tr><tr><td>2</td><td>Alice’s ISP, local exchange</td><td>9ms</td></tr><tr><td>3</td><td>ISP core network</td><td>14 ms</td></tr><tr><td>4</td><td>Undersea cable landing station</td><td>38 ms</td></tr><tr><td>5</td><td>Backbone provider in Europe</td><td>71ms</td></tr><tr><td>6</td><td>Data center edge router</td><td>74 ms</td></tr><tr><td>7</td><td>Chat server 203.0.113.7</td><td>75 ms</td></tr></tbody></table></div>

Then her provider’s local exchange. Notice the big jump at the undersea cable: crossing an ocean adds tens of milliseconds, because of pure distance. After that, the remaining hops inside the destination network add very little. This is the shape you will see again and again: the total delay is dominated by physical distance, not by the number of routers. Keep this table in mind for our latency calculation later.

### IP addresses: the address on the envelope { #s9 data-t=449 }

Every envelope needs an address. On the internet, that address is an [IP address](../../glossary.md#ip-address){.term}, where IP stands for Internet Protocol. The classic format, called IPv4, is four numbers between zero and 255, separated by dots. For example, 203.0.113.7. IPv4 addresses are 32 bits long, which allows about 4.3 billion addresses. That sounded like plenty in the 1980s.

<figure markdown="span">![Picture: IP addresses: the address on the envelope. It shows: IPv4: 32 bits › about 4.3; billion addresses; IPv6: 128 bits › practically; unlimited; to 203.0.113.7; Chat server; Alice’s phone; IPv4: 203.0.113.7; Home routers share one; IPv4: 192.168.1.23 (home); public address (NAT); IP delivers packets ona; best-effort basis; IPv6 example: 2001:db8::7](../../assets/fig/02-09.webp){ width=1280 height=406 loading=lazy }</figure>

Today there are far more devices than that. So a newer format, IPv6, uses 128-bit addresses, written in hexadecimal. That is enough for every device we could ever build, many times over. Two more facts. First, your home router usually has one public address, and shares it among all your devices using a technique called network address translation.

That is why a phone at home is easy to reach out from, but hard to reach into, which will matter in our WhatsApp demonstration. Second, IP itself only promises best effort. Packets can be lost, duplicated, or arrive out of order. Fixing that is the job of the next layer up.

### Private and public addresses (NAT) { #s10 data-t=536 }

Let’s look closer at how a home shares one address. Inside the home, every device gets a private address, often starting with 192.168. Private addresses are reused in millions of homes, so they mean nothing on the public internet.

<figure markdown="span">![Picture: Private and public addresses (NAT). It shows: Private home network; Phone; 192.168.1.23; from 198.51.100.9; Home router; Chat server; Laptop; 192.168.1.40; public: 198.51.100.9; 203.0.113.7; TV; 192.168.1.51](../../assets/fig/02-10.webp){ width=1280 height=557 loading=lazy }</figure>

When the phone sends a packet out, the home router replaces the private source address with its single public address, and remembers the swap in a table. When the reply comes back, it looks up the table and forwards the reply to the right device. This is network address translation. Here is the important consequence.

A stranger on the internet cannot start a conversation with the phone, because the router has no table entry for it, and drops the packet. Outgoing connections work. Incoming ones do not.

That is a security benefit, and it is also why chat apps keep a connection open from the phone to the server: the phone dials out once, and the server uses that open line to reach it later.

### DNS: the internet’s phone book { #s11 data-t=606 }

Humans do not remember numbers like 203.0.113.7. We remember names, like chat.example.com. The domain name system, or [DNS](../../glossary.md#dns){.term}, translates names into IP addresses. Think of it as the internet’s phone book, but spread across thousands of servers. Your app first asks a DNS resolver, usually run by your internet provider or a public service. The resolver does the searching for you.

<figure markdown="span">![Picture: DNS: the internet’s phone book. It shows: Where is chat.example.com?; Who handles .com?; Ask the .com servers; Who handles example.com?; Ask example.com’s name servers; Address of chat.example.com?; 203.0.113.7 (keep for 5 min); 203.0.113.7; cache the answer](../../assets/fig/02-11.webp){ width=1280 height=567 loading=lazy }</figure>

If it does not already know the answer, it starts at the top, with a root server. The root server does not know the address, but it knows who is responsible for names ending in .com. The .com server does not know the final answer either, but it knows which name servers are responsible for example.com.

Finally, example.com’s own name server, which is called authoritative, gives the real answer: 203.0.113.7. It also says how long the answer may be remembered. That lifetime is called the TTL, or time to live. The resolver passes the answer back, and both the resolver and your device keep a copy until the TTL expires.

So most lookups are answered instantly from a cache, and the full search is rare. Notice the [trade-off](../../glossary.md#tradeoff){.term} we met in [Chapter 1](../ch01/index.md): a long TTL means fewer lookups and faster responses, but if the server’s address changes, some users keep using the old address until their copy expires.

### Common DNS record types { #s12 data-t=715 }

DNS stores several kinds of records. The most important is the A record, which maps a name to an IPv4 address. Its sibling, the quad A record, maps a name to an IPv6 address. A CNAME record says: this name is just an alias for another name. Look that one up instead.

<div class="slide"><table><thead><tr><th scope="col">Record</th><th scope="col">Maps</th><th scope="col">Example</th></tr></thead><tbody><tr><td>A</td><td>name → IPv4 address</td><td>chat.example.com → 203.0.113.7</td></tr><tr><td>AAAA</td><td>name → IPv6 address</td><td>chat.example.com → 2001:db8::7</td></tr><tr><td>CNAME</td><td>name → another name (alias)</td><td>www.example.com → example.com</td></tr><tr><td>MX</td><td>domain → its mail servers</td><td>example.com → mail.example.com</td></tr><tr><td>NS</td><td>domain → its name servers</td><td>example.com → ns1.example.com</td></tr></tbody></table></div>

MX records say which servers accept email for a domain, and NS records say which name servers are authoritative for it, which is exactly the hint the .com server gave our resolver. System designers use DNS as a tool, not just a phone book.

For example, a single name can return several addresses to spread users across servers, or return a nearby data center depending on where the user is. We will use these tricks in Chapters 8 and 21.

### Quick check

{{ask 2/1}}
