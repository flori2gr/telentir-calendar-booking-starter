import { CalendarWorkflow, UnconfiguredTelentirCalendarGateway } from "./index";

async function main(): Promise<void> {
  const workflow = new CalendarWorkflow(new UnconfiguredTelentirCalendarGateway());
  const result = await workflow.checkAvailability({
    start: "2030-01-01T09:00:00Z",
    end: "2030-01-01T17:00:00Z",
    timeZone: "UTC",
  });

  switch (result.status) {
    case "success":
      console.log(result.value.slots.length === 0
        ? "Availability query succeeded; no slots were returned."
        : `Availability query succeeded; ${result.value.slots.length} slot(s) returned.`);
      break;
    case "unavailable":
      console.log(`Calendar data unavailable: ${result.reason}`);
      console.log("No API request was made. Configure an adapter only after verifying Telentir's official calendar contract.");
      break;
    case "failed":
      console.error(`Calendar query failed (${result.code}): ${result.message}`);
      process.exitCode = 1;
      break;
    case "unknown":
      console.error(`Calendar query outcome unknown: ${result.reason}`);
      process.exitCode = 1;
      break;
  }
}

void main();
