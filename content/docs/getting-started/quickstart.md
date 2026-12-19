---
title: Quickstart
description: Make your first authenticated request in a few minutes.
category: Getting started
order: 2
---

# Quickstart

Make a request to Northstar in three steps. You will need a workspace and a development API key from the dashboard.

## 1. Set your API key

Keep the key in an environment variable. Do not commit credentials to your repository or expose a secret key in browser code.

```bash
export NORTHSTAR_API_KEY="ns_test_your_key"
```

## 2. Send a request

Create a project to verify the connection. The API responds with the created resource and a unique ID.

::::tabs
:::tab{title="cURL"}
```bash {1}
curl https://api.northstar.example/v1/projects \
  -X POST \
  -H "Authorization: Bearer $NORTHSTAR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name":"First project"}'
```
:::
:::tab{title="JavaScript"}
```js
const response = await fetch('https://api.northstar.example/v1/projects', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${process.env.NORTHSTAR_API_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ name: 'First project' }),
})

const project = await response.json()
```
:::
::::

## 3. Handle the response

A successful request returns a `201 Created` response with the project representation.

| Field | Type | Description |
| --- | --- | --- |
| `id` | string | Unique project identifier. |
| `name` | string | Project name. |
| `created_at` | string | Creation time in ISO 8601 format. |

:::warning
Development keys only access test data. Create a production key from your workspace settings before launching.
:::

## Next steps

Read the [authentication guide](/docs/guides/authentication) to learn about key scopes and rotation.