---
title: "Logging in"
description: "Chapter 19, lesson 2 of System Design: From Zero to Advanced."
chapter: 19
lesson: 2
---

# Logging in

{{where}}

### Authentication vs authorization { #s12 data-t=623 }

Two words that sound alike, but mean different things. Authentication, often written AuthN, answers: who are you? Passwords, passkeys, multi-factor authentication, and single sign-on all prove identity. The result is a verified identity: this is user 1001. Like showing your passport at the airport. Authorization, or AuthZ, answers: what are you allowed to do? It depends on roles, ownership, and permissions, and must be checked on every request, for every resource.

<div class="slide sides"><div><b>Authentication (AuthN)</b><small>WHO are you?</small><ul><li>Passwords, passkeys, MFA, single sign-on</li><li>Result: a verified identity (user 1001)</li><li>Like showing your passport at the airport</li></ul></div><div><b>Authorization (AuthZ)</b><small>What are you ALLOWED to do?</small><ul><li>Roles, ownership, permissions</li><li>Checked on EVERY request, for EVERY resource</li><li>Like the boarding pass: which plane, which seat</li></ul></div></div>

Like your boarding pass: it doesn’t just say who you are, it says which plane, and which seat. Our opening bug had perfect authentication, and no authorization.

### Hashing vs encryption: when to use which { #s13 data-t=671 }

Beginners often mix up hashing and encryption. Hashing is one way: use it when you never need the original back. For passwords, you only need to compare fingerprints. Hashes also detect whether a file was changed. Encryption is two way: use it when you need the original back, with a key, such as messages, files, and backups.

<div class="slide sides"><div><b>Hashing (one-way)</b><small>You never need the original back</small><ul><li>Passwords: compare fingerprints</li><li>Detecting changes (file checksums)</li><li>Slow, salted hashes for passwords</li></ul></div><div><b>Encryption (two-way)</b><small>You need the original back, with a key</small><ul><li>Messages, files, backups, card data</li><li>Protect the KEY: that’s the real secret</li><li>Use standard algorithms (AES-GCM), never invent your own</li></ul></div></div>

With encryption, the key is the real secret, so key management matters most. And always use standard, well-reviewed algorithms, like AES in GCM mode, from trusted libraries. Never invent your own cryptography.

### Storing passwords safely (runnable) { #s14 data-t=713 }

Never store passwords. Store a hash: a one-way fingerprint, from which the password cannot be recovered. But not just any hash. This runnable program uses scrypt, a [password hashing](../../glossary.md#password-hash){.term} function. Each user gets a random salt, 16 random bytes, mixed into the hash. And scrypt is deliberately slow, and uses a lot of memory.

```{ .python }
def hash_password(pw):
    salt = os.urandom(16)                               # random per user
    h = hashlib.scrypt(pw.encode(), salt=salt, n=2**14, r=8, p=1)   # slow on purpose
    return salt.hex() + "$" + h.hex()
def verify(pw, stored):
    salt, h = stored.split("$")
    calc = hashlib.scrypt(pw.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1)
    return hmac.compare_digest(calc.hex(), h)          # constant-time comparison

# Output:
# same password, two hashes differ (salt): f36945ed9f...  78130adfe5...
# verify right password: True      verify wrong password: False
# one scrypt hash takes ~37 ms -> an attacker gets ~27 guesses/s per core
# plain SHA-256 for comparison:  ~1,699,767 guesses/s per core
```

To verify a login, we hash the attempt with the same salt, and compare, using a constant-time comparison, so attackers cannot learn anything from how long the comparison takes. The real output: the same password hashed twice gives two different results, because of the salt, so attackers cannot use pre-computed tables. The right password verifies, and the wrong one doesn’t.

Now the key number: one scrypt hash takes about 37 milliseconds. If a database leaks, an attacker can try only about 27 guesses per second, per processor core. With a plain fast hash like SHA-256, the same core tries about 1.7 million per second. Use Argon2, scrypt, or bcrypt, never a plain fast hash.

### Modern password rules (NIST guidance) { #s15 data-t=795 }

What password rules should a system enforce? The United States standards body, NIST, publishes widely followed guidance. Length beats complexity: allow long passwords, at least 64 characters, and require a reasonable minimum, longer when the password is the only factor. Check new passwords against lists of breached passwords. Don’t force people to change passwords every 90 days.

<div class="slide"><ol><li>Long beats complex: allow at least 64 characters; require at least 8 (15 if it’s the only factor)</li><li>Check against breached-password lists</li><li>No forced periodic changes — only after suspected compromise</li><li>Allow paste and password managers</li><li>No security questions (‘first pet’ is public on social media)</li></ol></div>

That just produces “Summer2026”, then “Autumn2026”. Change only after a suspected compromise. Allow pasting, so password managers work. And avoid security questions: your first pet’s name is often on social media. Good rules make the secure choice the easy one.

### Factors and multi-factor authentication (MFA) { #s16 data-t=848 }

Passwords alone are weak. People reuse them across sites, so a leak elsewhere opens your system, and they can be phished. So we combine factors. The first factor is something you know, like a password. Something you have: a code from an authenticator app, a code by text message, or a physical security key.

<div class="slide"><table><thead><tr><th scope="col">Factor</th><th scope="col">Example</th><th scope="col">Strength</th></tr></thead><tbody><tr><td>Something you know</td><td>Password, PIN</td><td>Phished, reused, guessed</td></tr><tr><td>Something you have</td><td>Authenticator app code, SMS code, security key</td><td>SMS can be redirected (SIM swap)</td></tr><tr><td>Something you are</td><td>Fingerprint, face (unlocks a device key)</td><td>Stays on the device</td></tr><tr><td>Passkeys (FIDO2/WebAuthn)</td><td>Device holds a private key; site keeps the public key</td><td>Phishing-resistant; nothing to steal from the server</td></tr></tbody></table></div>

Text message codes are better than nothing, but attackers can sometimes redirect a phone number by tricking the mobile carrier, called a SIM swap. Something you are: a fingerprint or face, which unlocks a key stored on the device. The modern best choice is passkeys, built on the FIDO2 and WebAuthn standards.

The device creates a key pair for each website: the private key never leaves the device, and the website stores only the public key. There is no password to phish or reuse, and nothing useful to steal from the server’s database. Major platforms now support passkeys widely.

### Account recovery: the back door { #s17 data-t=915 }

A common design blind spot is account recovery. The front door may be excellent, with passkeys and multi-factor authentication. But if “forgot password” resets everything with just an emailed link, an attacker who controls the user’s email walks in through the back door. An account is only as strong as its weakest way in.

<figure markdown="span">![Two ways into one account. The front door is very strong: a passkey and a second factor. But the way through forgot password uses only email, and is weak. An account is only as strong as its weakest way in.](../../assets/fig/19-17.webp){ width=1280 height=626 loading=lazy }</figure>

Design recovery as carefully as login: use single-use, short-lived reset links, require a second factor or recovery codes where possible, notify the user on every recovery, and add delays for high-risk changes, like a new email address on a payments account.

### Quick check

{{ask 19/2}}
