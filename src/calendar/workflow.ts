import type {
  AvailabilityQuery,
  BookingRequest,
  CalendarGateway,
  CalendarSlot,
  Booking,
  CancellationRequest,
  RescheduleRequest,
  WorkflowResult,
} from "./types";

function validTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch {
    return false;
  }
}

function validInstant(value: string): boolean {
  return value.trim() !== "" && Number.isFinite(Date.parse(value));
}

function validSlot(slot: CalendarSlot): boolean {
  return Boolean(slot.id.trim()) && validInstant(slot.start) && validInstant(slot.end)
    && Date.parse(slot.start) < Date.parse(slot.end) && validTimeZone(slot.timeZone);
}

function invalidInput(message: string) {
  return { status: "failed", code: "invalid-input", message } as const;
}

/**
 * Orchestrates internal calendar operations. It deliberately knows nothing about
 * Telentir endpoints or vendor payload shapes; a documented adapter is injected.
 */
export class CalendarWorkflow {
  constructor(private readonly gateway: CalendarGateway) {}

  async checkAvailability(query: AvailabilityQuery) {
    if (!validInstant(query.start) || !validInstant(query.end)
      || Date.parse(query.start) >= Date.parse(query.end) || !validTimeZone(query.timeZone)) {
      return invalidInput("Provide a valid time range and IANA time zone.");
    }
    return this.call(() => this.gateway.checkAvailability(query));
  }

  async createBooking(request: BookingRequest, explicitlyConfirmed: boolean): Promise<WorkflowResult<Booking>> {
    if (!validSlot(request.slot) || (request.reference !== undefined && request.reference.trim() === "")) {
      return invalidInput("Provide a valid offered slot and, if supplied, a non-empty reference.");
    }
    if (!explicitlyConfirmed) return { status: "pending", reason: "explicit-confirmation-required" };
    return this.call(() => this.gateway.createBooking(request));
  }

  async rescheduleBooking(request: RescheduleRequest, explicitlyConfirmed: boolean) {
    if (!request.bookingId.trim() || !validSlot(request.replacementSlot)) {
      return invalidInput("Provide a booking identifier and a valid replacement slot.");
    }
    if (!explicitlyConfirmed) return { status: "pending", reason: "explicit-confirmation-required" } as const;
    return this.call(() => this.gateway.rescheduleBooking(request));
  }

  async cancelBooking(request: CancellationRequest, explicitlyConfirmed: boolean) {
    if (!request.bookingId.trim()) return invalidInput("Provide a booking identifier.");
    if (!explicitlyConfirmed) return { status: "pending", reason: "explicit-confirmation-required" } as const;
    return this.call(() => this.gateway.cancelBooking(request));
  }

  private async call<T>(operation: () => Promise<T>): Promise<T | { status: "unknown"; reason: string }> {
    try {
      return await operation();
    } catch {
      // Do not expose exception text: it may contain identifiers or private data.
      return { status: "unknown", reason: "The calendar operation ended without a known result." };
    }
  }
}
