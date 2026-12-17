---
title: Services and tooling
description: The services and tooling in the Hypercerts stack, how they fit together, and every running endpoint.
---

# Services and tooling

Hypercerts records live in the repositories of the people and organizations who publish them, spread across many servers. A set of services, most of them operated by the Hypercerts Foundation, lets people sign in and publish records, and lets applications find and read them.

This section describes the services and tooling a project needs to integrate with Hypercerts: what each does, how it works, and how your application uses it. Applications can query indexed records through the [Hypercerts API](/reference/services/hypercerts-api). The [SDK](/reference/sdk) is under development. Running your own copy of a service is outside the scope of this documentation for now; service pages link to their source code.

{% stack-diagram /%}

## Components

| Component | What it does | Status |
|---|---|---|
| [certified.app](/reference/services/certified-app) | The web app where people create and manage their Certified account | Running |
| [Certified PDSs](/reference/services/certified-pdss) | Host Certified accounts and their records. A PDS (Personal Data Server) stores an account's repository of records. | Running |
| [Entryway](/reference/services/entryway) | Signs users in to their Certified accounts | Under development; the Certified PDSs handle sign-in today |
| [Certified Group Service](/reference/services/certified-group-service) | Lets several people manage one group account with different roles | Running |
| [Relay and Jetstream](/reference/services/relay) | The relay collects record changes from PDSs across the network; Jetstream filters them down to Hypercerts and Certified records | Running |
| [API and indexer](/reference/services/hypercerts-api) | Serves XRPC queries over a searchable view of Hypercerts and Certified records | Running |
| [SDK](/reference/sdk) | Client library for working with Hypercerts records and the API | Under development |
| [Labelers](/reference/services/labelers) | Publish labels about records and accounts, such as "likely test data", that applications can query directly. <!-- Previously: Publish labels about records and accounts, such as "likely test data", that the Hypercerts API and applications can use --> | Running |
| [Feed Service](/reference/services/feed-service) | Serves ready-made feeds of recent Hypercerts activity | Running |

## Running services

All running endpoints are listed here and nowhere else, so there is one place to keep current as services are added or moved. The Foundation runs the stack in three environments:

- **Production** is for live applications.
- **Staging** is the last testing step before a change reaches production. Point your own staging environment here.
- **Test** runs the newest code for Hypercerts core development. Data can be wiped and instances can change without notice.

Hostnames don't always name the environment: staging services use either a `dev.` hostname (such as `dev.certified.app`) or a `staging.` one (such as `api.staging.hypercerts.dev`). Each table below lists one environment, and says which parts of the stack it doesn't have.

### Production

| Service | Endpoint | Notes |
|---|---|---|
| Certified PDS | [`certified.one`](https://certified.one) | "Sign in with Certified" (ePDS) |
| Sign-in (auth) service | `auth.certified.one` | Handles the email step of signing in; apps don't call it directly |
| Certified Group Service | [`groups.certified.app`](https://groups.certified.app/health) | `did:web:groups.certified.app`; creates group accounts on `certified.one` |
| Hypercerts Relay | `wss://relay.hypercerts.dev` | |
| Jetstream | `wss://jetstream.hypercerts.dev` | |
| Hypercerts API | [`api.hypercerts.dev`](https://api.hypercerts.dev) · [endpoint explorer](https://endpoints.api.hypercerts.dev) | |
| Feed Service | [`feed.hypercerts.dev`](https://feed.hypercerts.dev) | `did:web:feed.hypercerts.dev` |
| Activity Labeler | [`activitylabeler.hypercerts.dev`](https://activitylabeler.hypercerts.dev/) | `activitylabeler.certified.one` (`did:plc:antf7bsm6f4ohkqfdckefyt7`) |
| Orglabeler | [`orglabeler.hypercerts.dev`](https://orglabeler.hypercerts.dev/) | `orglabeler.certified.one` (`did:plc:pswneepkd5lesumj7ejmkbal`) |
| certified.app | [`certified.app`](https://certified.app) | Web app where people manage their Certified accounts |

### Staging

| Service | Endpoint | Notes |
|---|---|---|
| Certified PDS | [`dev.certified.app`](https://dev.certified.app) | "Sign in with Certified" (ePDS) |
| Sign-in (auth) service | `auth.dev.certified.app` | |
| Certified Group Service | [`dev.groups.certified.app`](https://dev.groups.certified.app/health) | `did:web:dev.groups.certified.app`; creates group accounts on `dev.certified.app` |
| Hypercerts Relay | `wss://relay.staging.hypercerts.dev` | |
| Jetstream | `wss://jetstream.staging.hypercerts.dev` | |
| Hypercerts API | [`api.staging.hypercerts.dev`](https://api.staging.hypercerts.dev) | |
| Feed Service | [`dev.feed.hypercerts.dev`](https://dev.feed.hypercerts.dev) | `did:web:dev.feed.hypercerts.dev` |

Staging has no labelers and no certified.app.

### Test

| Service | Endpoint | Notes |
|---|---|---|
| Certified PDS | `epds1.test.certified.app` | Development ePDS instance |
| Sign-in (auth) service | `auth.epds1.test.certified.app` | |
| Certified Group Service | [`test.groups.certified.app`](https://test.groups.certified.app/health) | `did:web:test.groups.certified.app`; creates group accounts on `epds1.test.certified.app` |
| Hypercerts API | [`api.test.hypercerts.dev`](https://api.test.hypercerts.dev) | Reads from the production Jetstream and the staging relay; see below |
| Feed Service | [`test.feed.hypercerts.dev`](https://test.feed.hypercerts.dev) | `did:web:test.feed.hypercerts.dev` |

Test has no relay or Jetstream of its own, no public labelers and no certified.app. An older test PDS, `pds1.test.certified.app`, is still running; the test group service doesn't use it and no relay follows it.

### Where each API gets its records

Each API reads new records live from a Jetstream and fills in existing records (backfill) from a relay. Which PDSs it sees depends on which relay is behind them:

| Hypercerts API | Live records from | Backfill from | Certified PDSs it receives |
|---|---|---|---|
| Production | Production Jetstream | Production relay | `certified.one`, `dev.certified.app` |
| Staging | Staging Jetstream | Staging relay | `certified.one`, `dev.certified.app`, `epds1.test.certified.app` |
| Test | Production Jetstream | Staging relay | Live: `certified.one`, `dev.certified.app`. Backfill also adds `epds1.test.certified.app` |

The production relay follows the staging PDS, so staging accounts' records appear in the production API; the [labelers](/reference/services/labelers) mark likely test data. Besides the Certified PDSs, both relays follow other PDSs on the network, such as Bluesky's.

### Status pages

| Page | Covers |
|---|---|
| [`certified.instatus.com`](https://certified.instatus.com/) | Production and staging services |
| [`test-certified.instatus.com`](https://test-certified.instatus.com/) | Test services |

Most services report their running version on a health endpoint, such as `/health` or `/xrpc/_health`. Each service page explains how to check it.
