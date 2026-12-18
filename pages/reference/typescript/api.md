---
title: API types
description: Call the Hypercerts API with @hypercerts-org/api and use the types for query parameters, indexed views, and records.
---

# API types

{% api-versions /%}

[`@hypercerts-org/api`](https://www.npmjs.com/package/@hypercerts-org/api) provides typed queries for the [Hypercerts API](/reference/services/hypercerts-api). Public queries need no session.

```bash
pnpm add @hypercerts-org/api @hypercerts-org/lexicon @atproto/lex
```

## Look up an account

Find a method in the [Hypercerts API endpoint explorer](https://endpoints.api.hypercerts.dev/). The part after `/xrpc/` is its namespaced identifier (NSID). For example, `/xrpc/app.certified.actor.getActor` becomes `app.certified.actor.getActor`:

```typescript
import { Client } from "@atproto/lex";
import { app } from "@hypercerts-org/api";

const api = new Client("https://api.hypercerts.dev", { validateResponse: false });
const params: app.certified.actor.getActor.$Params = { actor: "example.com" };
const result = await api.call(app.certified.actor.getActor, params);
```

Replace `example.com` with the account's handle or DID (decentralized identifier). This example follows the API's [response validation guidance](/reference/services/hypercerts-api#from-typescript). With validation off, check fields before relying on them.

Choose **TypeScript** on any query in the explorer. `$Params` describes parameters after defaults have been applied. When calling `Client.call` directly, you can omit defaulted fields. See [search and pagination](/reference/services/hypercerts-api#search-and-pagination) for how to reuse a cursor.

## Indexed view or record?

An indexed view adds context to the original record. For example, `getActivity` returns an activity with its address, author, and indexing metadata. Use the view type for the whole result's `activity` field and the record type for the author's data:

```typescript
import type { org } from "@hypercerts-org/api";

type ActivityView = org.hypercerts.claim.getActivity.ActivityView;
type ActivityRecord = org.hypercerts.claim.activity.Main;
```

The package re-exports the [Lexicon types](/reference/typescript/lexicon) its queries use. See the [package source](https://github.com/hypercerts-org/api/tree/main/packages/api) and [API types releases](/releases/api-types).
