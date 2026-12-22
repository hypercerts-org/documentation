---
title: Services
description: How Hypercerts services fit together and where to find production, staging, and test endpoints.
---

# Services

Write records to an account's repository on its Personal Data Server (PDS). To search across accounts, query the Hypercerts API after it has indexed the records.

[Production](#production) · [Staging](#staging) · [Test](#test) · [Status pages](#status-pages) · [How records move](#how-records-move)

## Components

| I want to… | Start here |
|---|---|
| Search for activities, projects or accounts | [Hypercerts API](/reference/services/hypercerts-api) · [Try a query](https://endpoints.api.hypercerts.dev/) |
| Sign in a user and publish as that user | [Certified PDSs](/reference/services/certified-pdss) · [OAuth walkthrough](/client-integration/sign-in-with-certified) · [SDK](/reference/sdk) |
| Manage members or publish for a group | [Certified Group Service](/reference/services/certified-group-service) · [Browse methods](https://endpoints.cgs.hypercerts.dev/) |
| Show a feed of recent activity | [Feed Service](/reference/services/feed-service) |
| Check whether a record is likely test data | [Labelers](/reference/services/labelers) |
| Stream changes or build an index | [Relay and Jetstream](/reference/services/relay) |
| Manage my Certified account | [certified.app](/reference/services/certified-app) |

In production, Certified PDSs handle sign-in and call the email service for you. On staging, test sign-in through the [Entryway](/reference/services/entryway), which will take over that role.

## Running services

Use the same environment for sign-in and writes. Pair the Certified Group Service (CGS) URL with its decentralized identifier (DID). CGS creates group accounts on the PDS listed alongside it.

{% callout type="info" title="Staging records can appear in production" %}
The production relay follows the staging PDS. Use public test data and check [which records each API receives](#where-each-api-gets-its-records) before comparing results.
{% /callout %}

### Production

Use these addresses for live applications. [Production status](https://certified.instatus.com/)

| Service | Base URL and identity |
|---|---|
| Hypercerts API | `https://api.hypercerts.dev` |
| Certified PDS | `https://certified.one` |
| Group service | `https://groups.certified.app` {% br /%} `did:web:groups.certified.app` |
| Feed Service | `https://feed.hypercerts.dev` {% br /%} `did:web:feed.hypercerts.dev` |
| Relay | `wss://relay.hypercerts.dev` |
| Jetstream | `wss://jetstream.hypercerts.dev` |
| Activity Labeler | `https://activitylabeler.hypercerts.dev` {% br /%} `activitylabeler.certified.one` {% br /%} `did:plc:antf7bsm6f4ohkqfdckefyt7` |
| Orglabeler | `https://orglabeler.hypercerts.dev` {% br /%} `orglabeler.certified.one` {% br /%} `did:plc:pswneepkd5lesumj7ejmkbal` |
| Web app | [certified.app](https://certified.app) |
| Email sign-in | `auth.certified.one` |

### Staging

Use staging to test your integration before release. Both `dev.` and `staging.` appear in these addresses. Staging has no labelers or certified.app web app.

| Service | Base URL and identity |
|---|---|
| Hypercerts API | `https://api.staging.hypercerts.dev` |
| Entryway | `https://auth.hypercerts.dev` |
| Certified PDS (ePDS) | `https://dev.certified.app` |
| Group service | `https://dev.groups.certified.app` {% br /%} `did:web:dev.groups.certified.app` |
| Feed Service | `https://dev.feed.hypercerts.dev` {% br /%} `did:web:dev.feed.hypercerts.dev` |
| Relay | `wss://relay.staging.hypercerts.dev` |
| Jetstream | `wss://jetstream.staging.hypercerts.dev` |
| Email sign-in (ePDS) | `auth.dev.certified.app` |

{% callout type="warning" title="The staging ePDS will be retired soon" %}
Use the Entryway, `https://auth.hypercerts.dev`, for all development and sign-in. Don't build anything new on `dev.certified.app`.
{% /callout %}

The Entryway and `dev.certified.app` host separate accounts, and new handles on the Entryway end in `.hypercerts.cloud`. Two services haven't moved yet: the staging group service still creates group accounts on `dev.certified.app`.

### Test

Core developers use test for the newest code. Instances can change and data can be erased without notice.

| Service | Base URL and identity |
|---|---|
| Hypercerts API | `https://api.test.hypercerts.dev` |
| Certified PDS | `https://epds1.test.certified.app` |
| Group service | `https://test.groups.certified.app` {% br /%} `did:web:test.groups.certified.app` |
| Feed Service | `https://test.feed.hypercerts.dev` {% br /%} `did:web:test.feed.hypercerts.dev` |
| Email sign-in | `auth.epds1.test.certified.app` |

Test has no relay or Jetstream of its own, no public labelers and no certified.app. An older test PDS, `pds1.test.certified.app`, is still running; the test group service doesn't use it and no relay follows it.

### Status pages

Check [production and staging](https://certified.instatus.com/) or [test](https://test-certified.instatus.com/) for incidents. To see which version of CGS is running, open its health endpoint in [production](https://groups.certified.app/health), [staging](https://dev.groups.certified.app/health) or [test](https://test.groups.certified.app/health).

## How records move

{% stack-diagram /%}

### Where each API gets its records

Each API reads new records through Jetstream and retrieves existing records from a relay (backfill). A record written to the test PDS can reach the staging API before it appears in the test API.

| API | Live records and backfill |
|---|---|
| Production | Production Jetstream and relay both cover the production and staging PDSs. |
| Staging | Staging Jetstream and relay cover all three PDSs listed above. |
| Test | Production Jetstream covers the production and staging PDSs. Only backfill from the staging relay includes the test PDS. |

Both relays also follow independent PDSs, including Bluesky's. If a write succeeds but a query returns nothing, check the [API's indexing and validation rules](/reference/services/hypercerts-api#when-a-record-is-missing).
