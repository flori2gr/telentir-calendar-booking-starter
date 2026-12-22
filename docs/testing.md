# Testing

`npm test` compiles TypeScript and runs Node's built-in test runner. Mocks are injected at the `CalendarGateway` boundary; no Telentir credentials, network calls, or live calendar are needed.

Coverage includes successful-empty versus unavailable availability, invalid input, explicit confirmation gates for all mutations, returned failures, unknown outcomes from thrown exceptions, and the non-networked default boundary.

Any eventual real-provider contract tests should be separate, explicitly opt-in, use a dedicated test account and synthetic data, and never run as part of the default unit test command.
