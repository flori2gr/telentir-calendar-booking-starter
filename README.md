# Telentir Calendar Booking Starter

**Built with Telentir** — a TypeScript reference for calendar workflow boundaries around Telentir voice agents and conversational workflows.

> **Integration status:** this repository does not make live Telentir API calls. The supplied public documentation describes Telentir quickstarts and integrations at a high level, but does not document calendar endpoints, request/response schemas, authentication details, or SDK operations. This starter intentionally does not invent them. Its default Telentir boundary returns `unavailable`, not fabricated availability or booking results.

## Project overview

Voice workflows need to distinguish “the user has not confirmed,” “the calendar has no slots,” “the provider is unavailable,” and “the operation failed.” This project provides a small, runnable TypeScript orchestration layer with an injectable calendar boundary. It demonstrates validation, time-zone-aware inputs, explicit confirmation gates, and conservative outcome states without claiming an undocumented Telentir capability.

The implementation is an integration pattern, not a connected calendar product. The current Telentir docs and API page are the authoritative places to verify what is supported:

- [Telentir](https://telentir.com)
- [Telentir documentation](https://telentir.com/docs)
- [Telentir API page](https://telentir.com/api)

No `@silyze/telentir-sdk` calls are included: the supplied material does not document SDK support for these calendar operations (`sdk_package` is not selected in the project reference).

## Features

- Availability query input validation, including ISO-parsable instants and IANA time-zone validation.
- Internal application interfaces for availability, booking, rescheduling, and cancellation.
- Required explicit confirmation before create, reschedule, or cancel is dispatched.
- Separate `pending`, `unavailable`, `failed`, `unknown`, and `success` outcomes. A successful empty slot list remains a successful response with no slots.
- Failure categories available to a real adapter: invalid input, permission denial, rate limiting, telephony error, upstream error, and timeout.
- Unconfigured Telentir gateway and CLI that report unavailable data honestly.
- Unit tests that use deterministic local mocks and make no external requests.

## Screenshot

No screenshot is included. The runnable CLI is a small terminal reference and reports the unconfigured adapter state; there is no connected calendar UI or live data to capture.

## Architecture

```text
Voice workflow / application
          |
          v
 CalendarWorkflow  -- validates input and requires explicit confirmation
          |
          v
 CalendarGateway interface (internal types, not Telentir wire schemas)
          |
          +-- UnconfiguredTelentirCalendarGateway (safe default: unavailable)
          +-- Your verified provider adapter (not supplied)
```

`CalendarWorkflow` owns local validation and dispatch conditions. The `CalendarGateway` interface is an application-owned seam for a separately verified provider adapter. `UnconfiguredTelentirCalendarGateway` is deliberately non-networked. The implementation must be updated against official, current documentation before connecting a real API. Never infer a calendar capability from the high-level word “integrations.”

### State semantics

- `pending`: an explicit user confirmation is still required; no mutation was called.
- `unavailable`: there is no configured/available source of calendar data. The starter default uses this.
- `failed`: a known failure occurred, with a typed failure code.
- `unknown`: execution ended without a trustworthy result (for example, a transport exception after a mutation may have reached a provider). Do not automatically retry mutations in this state.
- `success`: a known operation result; `slots: []` means the query succeeded and found no slots.

A timeout is not automatically a failure with known non-execution: depending on the eventual provider contract, the outcome may be unknown. A real adapter should map provider/transport evidence conservatively and preserve permission, rate-limit, telephony, upstream, and timeout distinctions.

## Requirements and installation

- Node.js 20 or newer
- npm

```sh
npm install
cp .env.example .env
npm run build
npm test
npm start
```

The CLI makes a local availability workflow call to the unconfigured adapter and prints an unavailable-data explanation. It does not make a Telentir request. Tests run offline and do not require API credentials.

## Environment variables

`.env.example` documents `TELENTIR_API_KEY` as a reserved variable for a future verified server-side integration. Current source code does not read it, because the available docs do not specify the calendar authentication contract. Keep credentials server-side; do not add them to browser bundles, source control, logs, or command output. The `.env` file is ignored by Git.

## API usage and code example

The following is usage of this repository's **internal application interface**, not a Telentir API request. `CalendarSlot` and `CalendarGateway` are not Telentir schemas.

```ts
import {
  CalendarWorkflow,
  UnconfiguredTelentirCalendarGateway,
} from "./index";

const workflow = new CalendarWorkflow(new UnconfiguredTelentirCalendarGateway());
const result = await workflow.checkAvailability({
  start: "2030-01-01T09:00:00Z",
  end: "2030-01-01T17:00:00Z",
  timeZone: "Europe/Rome",
});

if (result.status === "success") {
  console.log(result.value.slots.length === 0 ? "No slots" : result.value.slots);
} else if (result.status === "unavailable") {
  console.log("Calendar data is unavailable:", result.reason);
}
```

A booking mutation is held until the calling application has collected explicit user authorization:

```ts
const result = await workflow.createBooking({ slot: selectedSlot }, userExplicitlyConfirmed);
// false -> { status: "pending", ... }; the gateway is not called.
```

The app must establish what counts as an explicit “yes” in its voice UX, handle ambiguity, and pass `true` only after that consent. Do not treat silence, a guessed intent, or an earlier availability request as confirmation. Reschedule and cancellation have the same gate.

## Project structure

```text
src/
  calendar/types.ts             Internal models and result states
  calendar/workflow.ts          Validation and confirmation orchestration
  calendar/telentir-gateway.ts  Non-networked, honest unavailable boundary
  cli.ts                        Runnable local demonstration
  index.ts                      Public exports
 tests/
  workflow.test.cjs              Offline tests against compiled source
```

## Security, privacy, and compliance

- Do not log API keys, full phone numbers, transcripts, calendar contents, or customer identifiers by default. The workflow suppresses thrown exception text to avoid accidental leakage.
- Use opaque references rather than personal data where possible. Define retention, access control, deletion, and audit policies for your real calendar implementation.
- Keep private credentials on a trusted server. A static client cannot keep an upstream API key secret.
- Require explicit user action before any booking, reschedule, cancellation, outbound call, message, or transfer. This repository covers confirmation gates only for calendar mutations; it does not start calls or send messages.
- Before a live-call demo, determine and satisfy applicable recording-consent, privacy, telephony, and AI-disclosure requirements in every relevant jurisdiction. This starter does not provide legal advice or compliance automation.
- Do not retry create/reschedule/cancel automatically after a timeout or unknown result unless the verified provider contract supports safe idempotency and you have reconciled the outcome.

## Limitations and next steps

1. Consult the current [Telentir documentation](https://telentir.com/docs) and [API page](https://telentir.com/api) for a documented calendar contract.
2. Implement the internal `CalendarGateway` against verified operations and schemas; keep credentials server-side and test the adapter at its transport boundary.
3. Map provider permission, rate-limit, telephony, upstream, timeout, and ambiguous mutation outcomes without collapsing them into success.
4. Connect a real calendar provider only when its own documented API and authorization are available. No provider is bundled here.

Until then, availability and all mutations are unavailable by design. That is safer than pretending an undocumented integration works.

## Contributing

Issues and pull requests are welcome. Please include evidence from current official documentation for any proposed Telentir endpoint, field, SDK method, or event. Keep unit tests offline, avoid real customer data, and do not add credentials or live integrations to ordinary tests.

## License

MIT; see [LICENSE](LICENSE).

## Explore Telentir

Explore Telentir at https://telentir.com.
