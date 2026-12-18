---
title: TypeScript packages
description: Choose a Hypercerts package for indexed reads, personal and group writes, membership management, or record validation.
---

# TypeScript packages

If you're building an application that publishes activities and searches for them across accounts, start with the [SDK](/reference/sdk) for writes and [API types](/reference/typescript/api) for reads.

## Which package do I need?

| I want to… | Package |
|---|---|
| Create or update activities, projects, and related records | [`@hypercerts-org/sdk`](/reference/sdk) (beta) |
| Publish on behalf of an organization | [SDK with a group repository](/reference/sdk#write-for-an-organization) |
| Search accounts or read indexed records | [`@hypercerts-org/api`](/reference/typescript/api) |
| List a user's groups, manage roles, or call the Certified Group Service directly | [`@hypercerts-org/certified-group-service`](/reference/typescript/cgs) |
| Check a record against its schema or work with its raw fields | [`@hypercerts-org/lexicon`](/reference/typescript/lexicon) |

## How the packages fit together

The SDK can create several linked records in one call. For example, `createActivity` can write an activity and its contributions together. Browse the [TypeScript SDK reference](https://hypercerts-sdk-reference.vercel.app/) for all functions and examples. Use the Lexicon package when your application builds the individual records itself.

The API and Certified Group Service (CGS) packages supply typed method definitions. The [`@atproto/lex`](https://www.npmjs.com/package/@atproto/lex) client sends the requests. Each method follows its XRPC name, so you can look up `org.hypercerts.claim.getActivity` in the [endpoint explorer](https://endpoints.api.hypercerts.dev/) and pass that same name from the API package to `client.call`.

For service addresses and environments, see [Running services](/reference/services#running-services).
