# Northstar Documentation

Northstar is a file-backed documentation platform built with TanStack Start. Markdown is parsed and syntax-highlighted on the server, and pages are generated from files under `content/docs`.

## Run locally

```bash
npm install
npm run dev
```

For the AI and invoice features, add `OPENAI_API_KEY=your-key` and `FACTURAPI_SECRET_KEY=your-key` to `.dev.vars` before running locally. For deployment, create each secret with `npx wrangler secret put OPENAI_API_KEY` and `npx wrangler secret put FACTURAPI_SECRET_KEY`. Do not put API keys in `wrangler.jsonc`.

The invoice chat automatically submits complete bodies only after the user clearly asks to create the invoice. The user can also ask the assistant to email a generated invoice or send it from the invoice card. The MVP accepts only Facturapi test keys (`sk_test_`). Since invoice actions are not authenticated, do not expose this flow publicly or use a live key.

Chat threads use OpenAI Responses API Conversations to preserve AI context. The app saves the recent conversation index, transcript, and invoice display data in this browser's `localStorage` (up to 40 conversations); it is not shared across browsers or devices. Clearing browser storage removes the app's conversation list. Browser storage is not encrypted, so do not use this MVP for sensitive production data. Multi-device history requires server-side storage and user authentication.

Build for production with `npm run build`. The project uses the Cloudflare Vite plugin and deploys with `npm run deploy` after Wrangler authentication.

## Add a page

Create a Markdown file anywhere under `content/docs`. Its path becomes its URL, and frontmatter controls labels and ordering:

```md
---
title: Authentication
description: Authenticate requests with scoped API keys.
category: Guides
order: 2
---

# Authentication

Page content goes here.
```

Every file is discovered automatically. The `category` field groups sidebar navigation; `order` sorts pages within a category. The first Markdown heading is rendered as the page heading, while the frontmatter title is used in navigation, breadcrumbs, search, and SEO metadata.

## Markdown extensions

GitHub Flavored Markdown, tables, task lists, heading anchors, and Shiki-highlighted fenced code are supported. Add `{1,3-4}` after a code fence language to highlight selected lines.

Callouts use container directives:

```md
:::warning
Rotate API keys if they may have been exposed.
:::
```

Available callouts are `info`, `warning`, `danger`, and `success`. Tabs and cards use nested directives with a longer fence around the group:

```md
::::tabs
:::tab{title="cURL"}
Use a cURL example here.
:::
:::tab{title="JavaScript"}
Use a JavaScript example here.
:::
::::
```

Other supported directives are `details`, `cards`, `card`, and `api-request`. API requests accept `method` and `path` attributes. Standard GFM tables work well for parameters and response fields.

## Structure

- `content/docs`: Markdown pages and frontmatter.
- `src/lib/docs`: server-side discovery, Markdown transformation, types, and search.
- `src/components/docs`: reusable docs layout, navigation, search, renderer, and TOC.
- `src/routes/docs.tsx` and `src/routes/docs/`: file-based docs routes.

