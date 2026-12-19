---
title: API overview
description: Conventions, pagination, and errors shared across the API.
category: API reference
order: 1
---

# API overview

The Northstar API is organized around resources and follows standard HTTP conventions. Requests and responses use JSON unless an endpoint says otherwise.

## Base URL and versioning

Send requests to `https://api.northstar.example/v1`. Include the `Northstar-Version` header to pin behavior to a stable API version.

## Pagination

List endpoints return a `data` array and a cursor for the next page. Pass `starting_after` to continue from the last item returned.

:::api-request{method="GET" path="/v1/projects"}
```bash
curl https://api.northstar.example/v1/projects \\
  -H "Authorization: Bearer $NORTHSTAR_API_KEY"
```
:::

```json
{
  "data": [{ "id": "prj_8f31", "name": "First project" }],
  "has_more": true,
  "next_cursor": "prj_8f31"
}
```

## Errors

Errors include a stable code and a human-readable message. Use the code for programmatic handling.

| Status | Meaning |
| --- | --- |
| `400` | The request is malformed or missing a required field. |
| `401` | The API key is missing or invalid. |
| `403` | The API key does not have permission for this action. |
| `429` | The request exceeded the rate limit. Retry after the indicated interval. |
| `5xx` | A temporary service issue occurred. Retry with backoff. |

::::cards
:::card{title="Authentication" href="/docs/guides/authentication"}
Learn how to authenticate requests and manage API keys.
:::
:::card{title="Quickstart" href="/docs/getting-started/quickstart"}
Make your first request and inspect the response.
:::
::::