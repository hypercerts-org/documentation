---
title: CGS types
description: Use @hypercerts-org/certified-group-service to list group memberships and call Certified Group Service methods from TypeScript.
---

# CGS types

{% cgs-versions /%}

[`@hypercerts-org/certified-group-service`](https://www.npmjs.com/package/@hypercerts-org/certified-group-service) provides typed methods for the [Certified Group Service (CGS)](/reference/services/certified-group-service). Use it to manage members, roles, and API keys or to send record writes directly. To publish an activity for a group, you can also use the [SDK](/reference/sdk#write-for-an-organization).

```bash
pnpm add @hypercerts-org/certified-group-service @atproto/lex
```

## List a user's groups

Start with the user's signed-in OAuth `session`. Ask their Personal Data Server (PDS) for a token for the membership method, then send it to CGS. This method lists memberships across groups, so it takes no `repo` parameter.

```typescript
import { Client } from "@atproto/lex";
import { app, com } from "@hypercerts-org/certified-group-service";

const pds = new Client(session);
const cgs = new Client("https://groups.certified.app");
const list = app.certified.groups.membership.list;

const { token } = await pds.call(com.atproto.server.getServiceAuth, {
  aud: "did:web:groups.certified.app#certified_group_service",
  lxm: list.main.nsid,
});
const { groups, cursor } = await cgs.call(
  list,
  { limit: 100 },
  { headers: { authorization: `Bearer ${token}` } },
);
```

Each entry has type `app.certified.groups.membership.list.GroupMembership`. If `cursor` is present, pass it with `limit` on the next call. Request a fresh token for every page.

`com.atproto.server.getServiceAuth` runs on the user's PDS. The package includes it for convenience. Call the `app.certified.*` methods on CGS. For unattended jobs, see [using an API key](/reference/services/certified-group-service#run-a-backend-job-with-an-api-key).

Choose **TypeScript** in the [CGS endpoint explorer](https://endpoints.cgs.hypercerts.dev/) for a typed call for each method. See [authentication and group targeting](/reference/services/certified-group-service#authentication), the [record write example](/reference/services/certified-group-service#using-it-from-your-application), and [CGS types releases](/releases/cgs-types).
