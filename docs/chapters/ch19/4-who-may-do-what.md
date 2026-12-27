---
title: "Who may do what"
description: "Chapter 19, lesson 4 of System Design: From Zero to Advanced."
chapter: 19
lesson: 4
---

# Who may do what

{{where}}

### Authorization models { #s25 data-t=1336 }

Now authorization. There are several models. Ownership, or resource-based, rules are the most common: a user may read chat seven if they are a member of chat seven. This check would have prevented our opening breach. Role-based access control, RBAC, gives permissions to roles: moderators may delete messages in groups. Users get roles. It suits staff and admin tools.

<div class="slide"><table><thead><tr><th scope="col">Model</th><th scope="col">Rule looks like</th><th scope="col">Good for</th></tr></thead><tbody><tr><td>Ownership / resource-based</td><td>User may read chat 7 if they are a member of chat 7</td><td>Most user data (the hook!)</td></tr><tr><td>RBAC — role-based</td><td>Role ‘moderator’ may delete messages in groups</td><td>Staff and admin tools</td></tr><tr><td>ABAC — attribute-based</td><td>Allow if user.region = doc.region and time in office hours</td><td>Fine-grained enterprise rules</td></tr><tr><td>ReBAC — relationship-based</td><td>Allow if user → member of → group → owns → folder</td><td>Sharing, like Google Drive</td></tr></tbody></table></div>

Attribute-based control, ABAC, uses attributes of the user, the resource, and the context, like region or time of day, for fine-grained rules. And relationship-based control follows chains of relationships: you may open this file because you are a member of a group that owns its folder. Google’s Zanzibar system, which inspired open source projects like OpenFGA and SpiceDB, works this way. Real systems often combine several models.

### RBAC example for the messaging app { #s26 data-t=1401 }

Here is role-based access in our app. Members read messages in their own chats. Group admins can also remove members, but only in groups they administer, which combines a role with ownership. Support staff cannot read anyone’s messages. Support can view account status, to help users. And only the security team can read audit logs.

<div class="slide wide"><table><thead><tr><th scope="col">Permission</th><th scope="col">Member</th><th scope="col">Group admin</th><th scope="col">Support staff</th><th scope="col">Security team</th></tr></thead><tbody><tr><td>Read messages in own chats</td><td>✓</td><td>✓</td><td>✗</td><td>✗</td></tr><tr><td>Remove a member from group</td><td>✗</td><td>✓ (own groups)</td><td>✗</td><td>✗</td></tr><tr><td>View account status</td><td>own</td><td>own</td><td>✓</td><td>✓</td></tr><tr><td>Read audit logs</td><td>✗</td><td>✗</td><td>✗</td><td>✓</td></tr></tbody></table></div>

Writing a table like this early forces useful conversations: should support ever see messages? Here the answer is no, and the design enforces it.

### Fixing the hook: check ownership on every request { #s27 data-t=1438 }

Here is the fix for our opening story. Before: the endpoint required a logged-in user, but returned the messages of any chat ID it was given. Authenticated, but not authorized. After: before returning anything, it checks that this user is a member of this chat.

```{ .python }
# ✗ Before: authenticated, but not authorized
@app.get("/chats/{chat_id}/messages")
def messages(chat_id, user=Depends(current_user)):
    return db.messages(chat_id)

# ✓ After: deny unless the user is a member
@app.get("/chats/{chat_id}/messages")
def messages(chat_id, user=Depends(current_user)):
    if not db.is_member(chat_id, user.id):
        raise HTTPException(404)        # don't even confirm the chat exists
    return db.messages(chat_id)
```

If not, it returns 404, not found, rather than 403, forbidden, so an attacker cannot even learn which chat IDs exist. Better still, put such checks in one shared place, a policy layer or middleware, so a developer cannot forget them on a new endpoint. And write a test for every endpoint that tries to access someone else’s data. This class of bug is called an insecure direct object reference, or IDOR.

### Multi-tenant isolation (B2B apps) { #s28 data-t=1491 }

If your product serves many companies, called tenants, the access control question becomes: can company A ever see company B’s data? The cheapest design shares tables, with a tenant ID column. Every query must filter by it, so enforce that centrally, for example with PostgreSQL’s row-level security, rather than trusting every developer to remember.

<div class="slide sides"><div><b>Shared tables + tenant_id</b><small>Cheapest, most common</small><ul><li>Every query MUST filter by tenant_id</li><li>Enforce centrally: row-level security in the DB</li><li>One bug can leak across customers</li></ul></div><div><b>Separate schemas / databases</b><small>Stronger isolation</small><ul><li>Mistakes stay inside one tenant</li><li>Per-tenant keys and backups possible</li><li>More cost and operations</li></ul></div></div>

Stronger isolation gives each tenant its own schema, or even its own database. Mistakes stay inside one tenant, and per-tenant encryption keys and backups become possible, at a higher cost. Many products offer shared tables by default, and dedicated databases for large customers who pay for it.

### Zero trust between services { #s29 data-t=1542 }

What about services calling each other inside our network? The old model trusted anything inside the network perimeter, like a castle: once past the gate, you’re trusted. But attackers who get one foothold then move freely. The modern model is zero trust: no request is trusted because of where it comes from.

<figure markdown="span">![Picture: Zero trust between services. It shows: Policy; chat may call /invoices/read only; allowed?; mTLS; Chat service; Billing service; identity: spiffe://chat; identity: spiffe://billing; Mutual TLS: both sides prove identity - every call authorized](../../assets/fig/19-29.webp){ width=1101 height=720 loading=lazy }</figure>

Each service has a cryptographic identity, and calls use mutual TLS, where both sides present certificates, proving who they are. Then each call is authorized: the chat service may read invoices, and nothing else. Service meshes like Istio and Linkerd can handle mutual TLS automatically. If the chat service is compromised, it still cannot call payment refunds.

### API keys and scopes for third parties { #s30 data-t=1593 }

Sometimes outside developers need access, for example a bot that posts updates into a group. Give it an API key with scopes: permission to write messages in group 42 only, not access to everything. Store only a hash of the key, just like a password, and show the full key once, when it is created.

<div class="slide"><p class="intro">A bot developer wants to post into a group:</p><ol><li>Issue a key with SCOPES: messages:write in group 42 only — not ‘everything’</li><li>Store only a hash of the key (like a password); show it once</li><li>Let owners list, rotate, and revoke keys; set expiry</li><li>Rate limit per key; log every use</li></ol></div>

Let owners list, rotate, and revoke their keys, and give keys an expiry date. Rate limit each key, and log every use. When a key leaks, and eventually one will, its damage is limited and easy to stop.

### Quick check

{{ask 19/4}}
