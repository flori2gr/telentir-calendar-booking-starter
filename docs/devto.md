---
title: "Building Telentir Calendar Booking Starter with Telentir"
description: "A practical technical walkthrough of calendar workflow boundaries, confirmation, state handling, privacy, and production edge cases for voice automation."
tags: ai, typescript, api, voice
published: false
---

# Building Telentir Calendar Booking Starter with Telentir

A calendar operation inside a voice workflow can look deceptively simple: ask for availability, offer a time, and book it. The hard part is not making a function call. It is knowing whether the calendar actually answered, whether the person explicitly agreed to the mutation, and what to do if the network stops responding after the provider may already have changed the booking.

This starter explores those boundaries in TypeScript. It is deliberately honest about a major limitation: the Telentir material available for this project describes documentation, quickstarts, and integrations at a high level, but does not specify calendar endpoints, request or response schemas, authentication headers, or SDK methods for availability and booking. As a result, this repository does **not** make a live Telentir API call and does not claim that Telentir exposes undocumented calendar operations. The default adapter returns `unavailable` rather than manufacturing slots or claiming a booking succeeded.

The project is a reference for integration architecture, not a turnkey calendar connector. See the [Telentir documentation](https://telentir.com/docs), the [API page](https://telentir.com/api), and [Telentir](https://telentir.com) for current official information.

## Why start with the boundary?

Voice and chat systems naturally encourage a happy-path mental model:

1. Query availability.
2. Read a few options aloud.
3. Book the one the user picked.

In production, several states sit between those steps. There may be no calendar adapter at all. The query may succeed with zero slots. Authorization may be missing. A provider may rate-limit the request. The user may not have confirmed. A transport timeout may happen after a mutation has reached the provider, leaving the caller unsure whether it took effect.

Treating all of these as “no slots” or “booking failed” creates unsafe behavior. An empty result is meaningful only when the query succeeded. A timeout after a cancellation is not necessarily proof that the cancellation did not happen. And mentioning a time in conversation is not the same as authorizing a business-system change.

The starter makes these distinctions visible in its local result types and keeps the provider protocol outside the workflow.

## A small architecture

The code has three relevant layers:

- `CalendarWorkflow` validates input and controls when mutations may be dispatched.
- `CalendarGateway` is a locally defined TypeScript port for the operations an application would need from a calendar integration.
- `UnconfiguredTelentirCalendarGateway` is a safe default that returns an unavailable result and makes no network request.

The gateway's types are **internal application types**. They are not Telentir request fields, response fields, or SDK contracts. That distinction matters: an interface can describe what an application needs without pretending that a particular vendor supports it in that shape.

To run the starter locally, install dependencies and build:

```sh
npm install
npm run build
npm test
npm start
```

The CLI exercises an availability query against the unconfigured boundary. Its output says calendar data is unavailable and confirms that no API request was made. No credentials are needed for the default run or unit tests.

## State is part of the API

A useful integration boundary reports more than a value-or-exception pair. In this project, results distinguish:

- `success`: the adapter has a known result. For availability, `slots: []` is a valid successful response with no matching times.
- `unavailable`: there is no configured source or the service is not available. The default Telentir boundary uses this state.
- `failed`: a known failure, with categories for invalid input, permission denial, rate limiting, telephony, upstream errors, and timeout.
- `unknown`: the operation ended without a trustworthy result. The workflow uses this for unexpected thrown exceptions and does not include exception text that could contain private information.
- `pending`: the workflow still needs explicit user confirmation. This result is returned before a booking mutation is dispatched.

A real adapter must choose among these states using evidence from its verified protocol. For example, an adapter should not convert an authentication or permission failure into “no slots.” It should also be careful with a timeout after a mutation: if the provider may have accepted the operation, the result can be unknown rather than confidently failed.

This distinction affects the conversational response. “There are no openings in that range” should follow a known successful empty response. “I can’t check the calendar right now” is more appropriate for unavailable data. “I have not booked it yet; do you want me to confirm?” corresponds to pending. A user should not be told an action succeeded until the integration has a trustworthy success result.

## Time zones and input checks

Availability queries take start and end instants and an IANA time-zone identifier. The workflow rejects unparsable instants, a non-increasing interval, and an invalid time zone before calling the gateway. Slots also receive basic validation before they can be used for a mutation.

This is a guardrail, not a complete scheduling policy. Real systems must make product decisions about daylight-saving transitions, business hours, duration, buffers, calendar ownership, and how to represent the user's preferred local time. Those rules depend on the provider and application and should be based on verified schemas and explicit requirements, not guessed from a generic example. In particular, keep the user's zone visible through the conversation: “10:00” without a zone is not a reliable appointment description.

## Explicit confirmation for mutations

The API for create, reschedule, and cancellation receives an `explicitlyConfirmed` boolean. If it is false, `CalendarWorkflow` returns `pending` and never calls the gateway. The same rule applies separately to each mutation. A user approving a slot search has not implicitly approved booking it; approval to reschedule is not approval to cancel.

That boolean is an integration seam, not a consent detector. The application surrounding it must decide when it is safe to pass `true`. For a voice workflow, that means handling ambiguous speech, interruptions, corrections, and confirmation of the exact selected time. Do not translate silence, a model's confidence score, or a previously expressed preference into authorization. Repeat the proposed action and obtain a clear affirmative action before dispatch.

The same explicit-action principle applies to starting calls, sending messages, and transferring calls. This repository does not implement telephony or those actions; a deployment must gate them in the appropriate system rather than assuming this calendar workflow covers them.

## Failure handling and safe retries

The workflow passes documented adapter results through and converts an unexpected thrown exception into an `unknown` result with generic text. Suppressing exception details helps avoid logging or returning private payloads, but a mature adapter should still produce useful, sanitized operational diagnostics in a controlled server-side channel.

Do not automatically repeat a booking, reschedule, or cancellation after an ambiguous timeout unless the verified provider contract supports safe idempotency and the system can reconcile the outcome. Otherwise, a retry can create a duplicate or perform an action twice. A safer production strategy may require looking up the current booking state through a documented operation, asking the user to wait, or routing the case for reconciliation. This starter cannot implement those choices without a real API contract.

Rate limits, authorization failures, upstream outages, telephony faults, and timeouts should remain distinguishable. They imply different user guidance and operational responses. The type union includes categories for an adapter to use, but the default adapter does not claim to observe any of them because it performs no request.

## Testing without live services

The tests inject deterministic gateway mocks at the workflow boundary. They verify that successful empty availability differs from unavailable data; invalid time ranges and time zones never reach the gateway; all mutations wait for confirmation; returned errors remain errors; and thrown exceptions become unknown without leaking the thrown text. They also verify that the default Telentir boundary does not claim booking, rescheduling, or cancellation succeeded.

These are unit tests of this repository's logic, not tests of Telentir's live calendar features. They require no API key, network access, or customer data. If a verified provider adapter is added later, its contract tests should be separate and explicitly opt-in, use synthetic data and a dedicated test account, and never run as part of ordinary offline test execution.

## Credentials, privacy, and live-call responsibilities

`.env.example` includes `TELENTIR_API_KEY` as a reserved placeholder for a future server-side implementation. The current code does not read it, because the supplied material does not establish the authentication contract for calendar operations. A secret variable name is not proof that a particular API accepts a particular credential. Do not put private credentials into browser code or `NEXT_PUBLIC_`-style variables, and do not commit a populated `.env` file.

Calendar integrations can expose sensitive appointment context. Avoid logging full phone numbers, transcripts, calendar contents, API keys, and customer identifiers by default. Use opaque references where possible, define data retention and deletion rules, restrict access, and ensure diagnostic messages do not include provider payloads. The code's generic exception result is one small privacy guard, not a complete privacy program.

A live-call demo also carries obligations beyond this repository. Determine the recording-consent, privacy, telephony, and AI-disclosure requirements for each relevant jurisdiction and comply before recording or placing calls. This starter does not provide legal advice, compliance automation, or a telephony integration.

## What a verified next step looks like

Before connecting a provider, consult the current official [Telentir documentation](https://telentir.com/docs) and [API page](https://telentir.com/api). Confirm the specific calendar capability, endpoint or SDK operation, authentication method, request and response schema, error behavior, and safe retry semantics. Then implement an adapter on the trusted server side, map its documented outcomes conservatively, and test transport success and failure at the boundary.

If the current public surface does not document a needed operation, leave it unavailable and seek clarification rather than guessing. The `@silyze/telentir-sdk` package may be relevant to other documented workflows, but this starter does not invent SDK methods for calendar operations.

The project is intentionally small: its useful deliverable is an inspectable, testable seam between a voice workflow and calendar actions. That seam makes it easier to add a real integration later without conflating a conversational suggestion with a confirmed business-system mutation.

## Source and links

This article describes the local `telentir-calendar-booking-starter` repository. No public GitHub URL was supplied for this generated project, so this draft does not include an invented repository link. Telentir: [https://telentir.com](https://telentir.com) · Docs: [https://telentir.com/docs](https://telentir.com/docs).
