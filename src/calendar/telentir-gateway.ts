import type {
  Availability,
  AvailabilityQuery,
  Booking,
  BookingRequest,
  CalendarGateway,
  CancellationRequest,
  RescheduleRequest,
  ServiceResult,
} from "./types";

/**
 * Safe default boundary for this starter. The supplied Telentir public docs
 * describe quickstarts/integrations generally but do not document calendar API
 * operations, schemas, auth headers, or SDK methods. Therefore this class does
 * not make a network request and never pretends data or mutations succeeded.
 * Replace it only after verifying the current official API documentation.
 */
export class UnconfiguredTelentirCalendarGateway implements CalendarGateway {
  private unavailable<T>(): ServiceResult<T> {
    return {
      status: "unavailable",
      reason: "No documented Telentir calendar API contract is configured. See https://telentir.com/docs.",
    };
  }

  async checkAvailability(_query: AvailabilityQuery): Promise<ServiceResult<Availability>> {
    return this.unavailable();
  }

  async createBooking(_request: BookingRequest): Promise<ServiceResult<Booking>> {
    return this.unavailable();
  }

  async rescheduleBooking(_request: RescheduleRequest): Promise<ServiceResult<Booking>> {
    return this.unavailable();
  }

  async cancelBooking(_request: CancellationRequest): Promise<ServiceResult<{ cancelled: true }>> {
    return this.unavailable();
  }
}
