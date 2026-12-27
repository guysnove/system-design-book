---
title: "Thinking about security"
description: "Chapter 19, lesson 1 of System Design: From Zero to Advanced."
chapter: 19
lesson: 1
---

# Thinking about security

{{where}}

### The CIA triad: what security protects { #s4 data-t=200 }

Security protects three things, remembered as the CIA triad. Confidentiality: only the right people can read the data. Our opening story was a confidentiality breach: someone read other people’s messages. Integrity: nobody can change data without permission. An attacker changing a payment from ten dollars to 10,000 is an integrity breach. Availability: the system works when legitimate users need it.

<div class="slide sides"><div><b>Confidentiality</b><ul><li>Only the right people can READ it</li><li>Breach: someone reads another person’s messages</li></ul></div><div><b>Integrity</b><ul><li>Nobody can CHANGE it without permission</li><li>Breach: someone edits a payment amount</li></ul></div><div><b>Availability</b><ul><li>It WORKS when legitimate users need it</li><li>Breach: a flood of traffic takes the service down</li></ul></div></div>

An attacker flooding the service with traffic, so real users cannot connect, is an availability attack. Every security decision protects at least one of these three. When you design, ask for each piece of data: who may read it, who may change it, and what happens if it becomes unavailable?

### An analogy: securing a bank branch { #s5 data-t=254 }

An analogy: securing a bank branch. At the door, staff check identity: authentication. Cameras record who came in and when: audit logs. Inside, keys open only specific rooms. A teller cannot open the vault. That is authorization, with least privilege. Money sits in a vault with time locks, and travels in armored trucks: encryption at rest and in transit.

<div class="slide sides"><div><b>ID at the door</b><ul><li>Authentication: prove who you are</li><li>Cameras record who came in (audit logs)</li></ul></div><div><b>Keys to specific rooms</b><ul><li>Authorization: a teller can’t open the vault</li><li>Least privilege</li></ul></div><div><b>Vault, time locks, armored trucks</b><ul><li>Encryption at rest and in transit</li><li>Several layers: defense in depth</li></ul></div></div>

And no single layer is trusted alone. If the door guard is fooled, the vault still holds. Software security follows exactly the same logic.

### Threat modeling with STRIDE { #s6 data-t=294 }

How do we find threats systematically, before attackers do? With threat modeling. A popular checklist, created at Microsoft, is STRIDE: six kinds of threat. Spoofing means pretending to be someone else, like logging in with a stolen password. Defense: strong authentication with multiple factors. Tampering means changing data or code, like modifying a message as it travels. Defense: TLS and signatures.

<div class="slide wide"><table><thead><tr><th scope="col">Threat</th><th scope="col">Meaning</th><th scope="col">Messaging app example</th><th scope="col">Defense</th></tr></thead><tbody><tr><td>Spoofing</td><td>Pretending to be someone else</td><td>Logging in with a stolen password</td><td>MFA, strong auth</td></tr><tr><td>Tampering</td><td>Changing data or code</td><td>Editing a message in transit</td><td>TLS, signatures</td></tr><tr><td>Repudiation</td><td>Denying an action</td><td>‘I never deleted that group’</td><td>Audit logs</td></tr><tr><td>Information disclosure</td><td>Leaking data</td><td>Reading others’ chats (our hook)</td><td>Authorization, encryption</td></tr><tr><td>Denial of service</td><td>Making it unavailable</td><td>Flooding the login endpoint</td><td>Rate limits, DDoS protection</td></tr><tr><td>Elevation of privilege</td><td>Gaining more rights</td><td>A user becoming an admin</td><td>Least privilege, checks</td></tr></tbody></table></div>

Repudiation means denying you did something: I never deleted that group. Defense: tamper-resistant audit logs. Information disclosure means leaking data, exactly our opening story. Defense: authorization and encryption. Denial of service means making the system unavailable, for example flooding the login page. Defense: rate limits and DDoS protection.

And elevation of privilege means gaining rights you shouldn’t have, like a normal user becoming an administrator. Defense: least privilege and careful checks. To threat-model, draw your system’s diagram, and walk through STRIDE for each component and each arrow.

### Who are the attackers? { #s7 data-t=372 }

Who are we defending against? Most attacks are automated bots, scanning the whole internet for known weaknesses, and trying leaked passwords at scale. They don’t care who you are; they just try everyone. Basic hygiene defeats most of them. Criminal groups want money, through ransomware, account takeover, fraud, or selling stolen data.

<div class="slide"><table><thead><tr><th scope="col">Attacker</th><th scope="col">Motivation</th><th scope="col">Typical method</th></tr></thead><tbody><tr><td>Automated bots</td><td>Anything easy, at scale</td><td>Scanning for known holes, credential stuffing</td></tr><tr><td>Criminal groups</td><td>Money</td><td>Ransomware, account takeover, fraud, data theft</td></tr><tr><td>Insiders</td><td>Grudge, money, curiosity, mistakes</td><td>Misusing legitimate access</td></tr><tr><td>Nation-state groups</td><td>Espionage, disruption</td><td>Patient, targeted, sophisticated</td></tr></tbody></table></div>

Insiders already have legitimate access, and may misuse it, from a grudge, for money, from curiosity, or by simple mistake. And nation-state groups are patient and sophisticated, targeting specific organizations. Knowing your likely attackers helps you prioritize: a small app mostly needs to defeat bots and criminals, very well.

### The human factor: phishing and social engineering { #s8 data-t=423 }

Many breaches start with a person, not a software bug. Phishing sends a convincing email linking to a fake login page, which collects the password, and even the one-time code. Pretexting is a phone call or message: hi, I’m from IT, please read me the code we just sent you. Design can help a lot.

<div class="slide"><p class="intro">Many breaches start with a person, not a bug:</p><ol><li>Phishing: a fake login page steals passwords and MFA codes</li><li>Pretexting: ‘Hi, I’m from IT, please read me the code we just sent’</li><li>Defenses: phishing-resistant MFA (passkeys, security keys)</li><li>Design: never ask users for codes by phone; confirm risky actions in-app</li></ol></div>

Passkeys and hardware security keys are phishing-resistant: they only work on the real website’s domain, so a fake page gets nothing. And design support processes so that nobody, ever, asks users to read out codes, and confirm risky actions inside the app, where the user can see exactly what they are approving.

### Trust boundaries: where checks must happen { #s9 data-t=471 }

A key idea in threat modeling is the trust boundary: a line where data passes from something you don’t control to something you do. The phone app is untrusted, even though you wrote it. The user controls their phone, and can modify the app, or send any request they like, with tools that take two minutes to install.

<figure markdown="span">![Picture: Trust boundaries: where checks must happen. It shows: API GATEWAY; anything can arrive here}; Phone app; API gateway; Chat service; UNTRUSTED: user controls it; Database; boundary 1; boundary 2: checks again; Never trust data that crossed a boundary — validate and authorize on the server](../../assets/fig/19-09.webp){ width=1280 height=329 loading=lazy }</figure>

So the rule is: never trust data that crossed a boundary. Hiding a button in the app does not protect anything. Every request must be validated and authorized on the server. In our hook, the app only ever asked for the user’s own chats, but the server trusted the number in the request. That trust was the bug.

### Shrinking the attack surface { #s10 data-t=517 }

One of the most effective security moves is simply shrinking the attack surface. Close what isn’t needed: unused ports, forgotten endpoints, debug pages left on in production, and old API versions nobody uses. Keep databases and admin tools off the internet entirely, in private subnets, as in [Chapter 16](../ch16/index.md).

<div class="slide"><p class="intro">Every exposed thing is something to defend:</p><ol><li>Close what isn’t needed: unused ports, endpoints, debug pages, old API versions</li><li>Keep databases and admin tools off the internet (private subnets, Ch 16)</li><li>Fewer dependencies → fewer vulnerable libraries</li><li>Inventory: you can’t protect what you don’t know exists</li></ol></div>

And use fewer dependencies: every library you add is code you trust, and may contain vulnerabilities. Finally, keep an inventory of your services, domains, and cloud resources. Attackers love forgotten things: a test server from three years ago, still running, never patched.

### Five security design principles { #s11 data-t=565 }

Five principles guide secure design. Least privilege: every user, service, and key gets only the permissions it needs, nothing more. We’ve used this with security groups and IAM roles. [Defense in depth](../../glossary.md#defense-in-depth){.term}: several independent layers, so that one failure is not fatal. Like a castle with a moat, walls, and guards. Secure by default: settings are safe unless someone deliberately changes them.

<div class="slide"><ol><li>Least privilege: every user, service, and key gets only what it needs</li><li>Defense in depth: several independent layers, so one failure isn’t fatal</li><li>Secure by default: safe settings unless deliberately changed</li><li>Fail closed: when a check errors, deny — don’t allow</li><li>Keep it simple: complexity hides vulnerabilities</li></ol></div>

A new storage bucket should be private, not public. Fail closed: when a security check itself fails, for example the permission service times out, deny the request rather than allowing it. And keep it simple. Complex code and complex configurations hide vulnerabilities. Every one of these principles is about design, not about a specific tool.

### Quick check

{{ask 19/1}}
