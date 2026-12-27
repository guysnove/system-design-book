---
title: "Protecting data"
description: "Chapter 19, lesson 5 of System Design: From Zero to Advanced."
chapter: 19
lesson: 5
---

# Protecting data

{{where}}

### TLS: encryption in transit { #s31 data-t=1634 }

Data travelling across networks is protected by TLS, transport layer security, the S in HTTPS. The phone says hello, listing the versions and algorithms it supports. The server replies with its certificate, signed by a trusted certificate authority, plus its part of a key exchange. The phone checks the certificate: is it valid, not expired, and issued for exactly this domain name? That stops an attacker pretending to be our server.

<figure markdown="span">![A TLS handshake. The phone says hello, with the TLS version and ciphers it supports. The server answers with its certificate and a key share. The phone checks that the certificate is valid, not expired, and has the right name. Both sides work out the same keys. From then on, the traffic is encrypted and protected against changes.](../../assets/fig/19-31.webp){ width=1280 height=388 loading=lazy }</figure>

Then both sides derive the same session keys, and all traffic is encrypted and protected against tampering. Design rules: use TLS 1.2 or 1.3 everywhere, including between internal services; renew certificates automatically, for example with Let’s Encrypt or a cloud certificate manager; and send the HSTS header, so browsers never fall back to plain HTTP.

### Encryption at rest: envelope encryption with a KMS { #s32 data-t=1699 }

Data stored on disks, in databases, and in backups is encrypted at rest. In the cloud, this usually uses envelope encryption. A key management service, or KMS, holds a master key that never leaves its secure hardware. For each file or table, a fresh data key is generated, and used to encrypt the data quickly.

<figure markdown="span">![A key service, called KMS, has a master key that never leaves it. It generates a data key for each file or table, and that key encrypts the data. The KMS also encrypts the data key itself, and this encrypted key is stored next to the data. To read the data, you ask the KMS to decrypt the data key. It checks permission and keeps a log.](../../assets/fig/19-32.webp){ width=1280 height=681 loading=lazy }</figure>

The data key itself is then encrypted, or wrapped, by the master key, and stored next to the data. The plain data key is thrown away. To read the data, a service asks the KMS to unwrap the data key, and the KMS checks permissions and logs every request.

So a stolen disk or backup is useless without permission to use the master key. And rotating the master key doesn’t require re-encrypting terabytes of data, only the small data keys.

### Secrets: a short checklist { #s33 data-t=1758 }

A short checklist for secrets, building on [Chapter 16](../ch16/index.md). Keep them in a secrets manager, never in code, [container](../../glossary.md#container){.term} images, or chat messages. Scan every commit automatically for secrets pushed by accident; bots scan public repositories for leaked keys within minutes. Rotate secrets automatically, and prefer short-lived credentials from roles over long-lived static keys.

<div class="slide"><ol><li>In a secrets manager, never in code, images, or chat (Ch 16)</li><li>Scan every commit for accidentally pushed secrets</li><li>Rotate automatically; prefer short-lived credentials (roles) over static keys</li><li>If a secret leaks: revoke first, investigate second</li></ol></div>

And if a secret leaks, revoke it first, and investigate second. Deleting a commit does not help: assume the secret is already copied.

### Encryption in transit vs end-to-end encryption { #s34 data-t=1797 }

For a messaging app, there is an important design choice. With TLS to the server, messages are encrypted on the network, but the server decrypts them. That lets the server search messages, filter spam, and back them up. But a server breach, or a malicious insider, could read every message.

<div class="slide sides"><div><b>TLS to the server</b><small>Encrypted on the wire; server can read</small><ul><li>Server can search, filter spam, back up</li><li>A server breach or insider can read messages</li><li>Most web apps</li></ul></div><div><b>End-to-end encryption (E2EE)</b><small>Only the sender’s and recipient’s devices hold keys</small><ul><li>Server only relays ciphertext</li><li>Server breach reveals no message content</li><li>Harder: search, backups, multi-device, moderation</li></ul></div></div>

With end-to-end encryption, only the devices of the sender and recipient hold the keys. The server just relays ciphertext it cannot read. WhatsApp and Signal use the Signal protocol for this. A server breach reveals no message content. The trade-offs: server-side search, backups, multiple devices, and content moderation all become much harder.

This is a product and design decision, not just a technical one, and we revisit it in [Chapter 25](../ch25/index.md).

### Quick check

{{ask 19/5}}
