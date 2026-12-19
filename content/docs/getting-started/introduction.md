---
title: Introduction
description: Meet the Northstar API and make your first integration.
category: Getting started
order: 1
---

# Introduction

Northstar gives your product a reliable foundation for account, event, and workflow data. The API is designed around predictable resources, consistent JSON responses, and clear error messages.

:::info
All API requests use HTTPS and return JSON. The current API version is `2026-01`.
:::

## The basics

Every request is scoped to your workspace and authenticated with an API key. Start in a development environment, then create a production key when your integration is ready.

```bash
curl https://api.northstar.example/v1/projects \
  -H "Authorization: Bearer $NORTHSTAR_API_KEY" \
  -H "Northstar-Version: 2026-01"
```

## Designed for predictable integrations

Resources use stable identifiers, timestamps are returned in ISO 8601 format, and list endpoints use cursor pagination. You can safely retry requests when a network error interrupts a response.

:::success
Use an idempotency key on write requests that may be retried. Northstar will return the original result for duplicate keys.
:::

## Where to go next

Follow the [quickstart](/docs/getting-started/quickstart) to make a request, or learn about [authentication](/docs/guides/authentication) before connecting a production system.