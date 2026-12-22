/** Internal application types only; these are not Telentir API request/response schemas. */
export type FailureCode =
  | "invalid-input"
  | "permission-denied"
  | "rate-limited"
  | "telephony-error"
  | "upstream-error"
  | "timeout";

export type ServiceResult<T> =
  | { status: "success"; value: T }
  | { status: "unavailable"; reason: string }
  | { status: "unknown"; reason: string }
  | { status: "failed"; code: FailureCode; message: string };

/** Pending means user confirmation is still required; no mutation was attempted. */
export type WorkflowResult<T> = ServiceResult<T> | {
  status: "pending";
  reason: "explicit-confirmation-required";
};

export interface AvailabilityQuery {
  start: string;
  end: string;
  timeZone: string;
}

export interface CalendarSlot {
  /** Opaque identifier assigned by the injected calendar implementation. */
  id: string;
  start: string;
  end: string;
  timeZone: string;
}

export interface Availability {
  slots: CalendarSlot[];
}

export interface BookingRequest {
  slot: CalendarSlot;
  /** Optional caller-owned reference; do not put personal data here by default. */
  reference?: string;
}

export interface Booking {
  id: string;
  slot: CalendarSlot;
}

export interface RescheduleRequest {
  bookingId: string;
  replacementSlot: CalendarSlot;
}

export interface CancellationRequest {
  bookingId: string;
}

export interface CalendarGateway {
  checkAvailability(query: AvailabilityQuery): Promise<ServiceResult<Availability>>;
  createBooking(request: BookingRequest): Promise<ServiceResult<Booking>>;
  rescheduleBooking(request: RescheduleRequest): Promise<ServiceResult<Booking>>;
  cancelBooking(request: CancellationRequest): Promise<ServiceResult<{ cancelled: true }>>;
}
