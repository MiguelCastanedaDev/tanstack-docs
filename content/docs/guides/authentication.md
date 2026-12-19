---
title: Authentication
description: Authenticate requests securely with scoped API keys.
category: Guides
order: 1
---

# Authentication

Authenticate each request with a bearer token in the `Authorization` header. Create and manage keys in your Northstar workspace settings.

## API keys

Northstar provides separate keys for test and production environments. Keys are shown once when created, so store them in a secret manager and rotate them if they may have been exposed.

```http
Authorization: Bearer ns_live_your_key
```

:::danger
Never place a secret API key in client-side JavaScript, a public repository, or a URL. Requests made from a browser should go through your server.
:::

## Key scopes

Assign the minimum permissions required by each integration. Read-only keys cannot create or modify resources.

| Scope | Permissions |
| --- | --- |
| `projects:read` | Retrieve and list projects. |
| `projects:write` | Create, update, and archive projects. |
| `events:write` | Send events to Northstar. |

## Rotate a key

Create a replacement key before revoking the current one. Update your application configuration, verify requests with the new key, and then revoke the old key.

:::details{title="What happens when a key is revoked?"}
New requests using the revoked key immediately return `401 Unauthorized`. Existing data is not affected.
:::

## Error responses

An invalid or missing key returns `401`. A valid key without the required scope returns `403`. See the [API overview](/docs/api-reference/overview) for the common error format.