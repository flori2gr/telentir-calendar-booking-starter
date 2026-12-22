# Architecture and operational boundaries

This starter contains no Telentir wire-protocol implementation. Its `CalendarGateway` is a locally defined port used to keep orchestration testable. It must not be mistaken for a Telentir SDK or API schema.

## Operation flow

1. Validate instants, interval order, and IANA time zone before availability dispatch.
2. Display availability only when a configured gateway returns a known success. A successful empty list is not an error; an unavailable gateway is not an empty calendar.
3. Obtain explicit confirmation for each create, reschedule, or cancellation action. Without it, the workflow returns `pending` and does not dispatch.
4. Preserve provider failures distinctly. If a mutation times out or throws after dispatch, treat the result as `unknown` until reconciled; do not blindly retry.

## Adding an adapter

Read the current Telentir documentation at https://telentir.com/docs and API page at https://telentir.com/api first. Verify that the specific operation, schema, authentication mechanism, and error contract are documented. Then implement `CalendarGateway` in trusted server-side code. Do not guess paths, method names, response fields, or SDK calls. A real adapter should sanitize diagnostics and return the result union without leaking provider payloads.

The provided `UnconfiguredTelentirCalendarGateway` intentionally always returns `unavailable`. It neither reads `TELENTIR_API_KEY` nor sends requests.

## Live voice deployment responsibilities

This repository has no telephony integration and initiates no calls. Any deployment that combines it with a live voice agent must separately enforce explicit consent for calls, messages, transfers, and calendar changes. Address recording notice/consent, data minimization, retention, access control, jurisdiction-specific telephony rules, and incident handling. Do not send transcript or phone-number data to logs by default.
