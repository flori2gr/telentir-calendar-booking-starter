const test = require('node:test');
const assert = require('node:assert/strict');
const { CalendarWorkflow, UnconfiguredTelentirCalendarGateway } = require('../dist/index.js');

const slot = {
  id: 'calendar-slot-1',
  start: '2030-01-01T10:00:00Z',
  end: '2030-01-01T10:30:00Z',
  timeZone: 'Europe/Rome',
};

function gateway(overrides = {}) {
  return {
    checkAvailability: async () => ({ status: 'success', value: { slots: [slot] } }),
    createBooking: async (request) => ({ status: 'success', value: { id: 'booking-1', slot: request.slot } }),
    rescheduleBooking: async (request) => ({ status: 'success', value: { id: request.bookingId, slot: request.replacementSlot } }),
    cancelBooking: async () => ({ status: 'success', value: { cancelled: true } }),
    ...overrides,
  };
}

test('availability returns successful empty data distinctly from unavailable', async () => {
  const workflow = new CalendarWorkflow(gateway({ checkAvailability: async () => ({ status: 'success', value: { slots: [] } }) }));
  assert.deepEqual(await workflow.checkAvailability({ start: '2030-01-01T00:00:00Z', end: '2030-01-02T00:00:00Z', timeZone: 'UTC' }), {
    status: 'success', value: { slots: [] },
  });
  const unavailable = await new CalendarWorkflow(new UnconfiguredTelentirCalendarGateway())
    .checkAvailability({ start: '2030-01-01T00:00:00Z', end: '2030-01-02T00:00:00Z', timeZone: 'UTC' });
  assert.equal(unavailable.status, 'unavailable');
});

test('invalid dates and time zones fail before reaching the gateway', async () => {
  let calls = 0;
  const workflow = new CalendarWorkflow(gateway({ checkAvailability: async () => { calls += 1; return { status: 'success', value: { slots: [] } }; } }));
  assert.equal((await workflow.checkAvailability({ start: 'not-a-date', end: '2030-01-02T00:00:00Z', timeZone: 'UTC' })).status, 'failed');
  assert.equal((await workflow.checkAvailability({ start: '2030-01-02T00:00:00Z', end: '2030-01-01T00:00:00Z', timeZone: 'UTC' })).status, 'failed');
  assert.equal((await workflow.checkAvailability({ start: '2030-01-01T00:00:00Z', end: '2030-01-02T00:00:00Z', timeZone: 'Mars/Olympus' })).status, 'failed');
  assert.equal(calls, 0);
});

test('booking mutation remains pending until explicit confirmation', async () => {
  let calls = 0;
  const workflow = new CalendarWorkflow(gateway({ createBooking: async (request) => { calls += 1; return { status: 'success', value: { id: 'b', slot: request.slot } }; } }));
  assert.deepEqual(await workflow.createBooking({ slot }, false), { status: 'pending', reason: 'explicit-confirmation-required' });
  assert.equal(calls, 0);
  assert.equal((await workflow.createBooking({ slot }, true)).status, 'success');
  assert.equal(calls, 1);
});

test('reschedule and cancellation both require explicit confirmation', async () => {
  let mutations = 0;
  const workflow = new CalendarWorkflow(gateway({
    rescheduleBooking: async (request) => { mutations += 1; return { status: 'success', value: { id: request.bookingId, slot: request.replacementSlot } }; },
    cancelBooking: async () => { mutations += 1; return { status: 'success', value: { cancelled: true } }; },
  }));
  assert.equal((await workflow.rescheduleBooking({ bookingId: 'b', replacementSlot: slot }, false)).status, 'pending');
  assert.equal((await workflow.cancelBooking({ bookingId: 'b' }, false)).status, 'pending');
  assert.equal(mutations, 0);
  assert.equal((await workflow.rescheduleBooking({ bookingId: 'b', replacementSlot: slot }, true)).status, 'success');
  assert.equal((await workflow.cancelBooking({ bookingId: 'b' }, true)).status, 'success');
  assert.equal(mutations, 2);
});

test('gateway failure is passed through and thrown exceptions become unknown without leaking details', async () => {
  const failed = new CalendarWorkflow(gateway({ checkAvailability: async () => ({ status: 'failed', code: 'rate-limited', message: 'Try later' }) }));
  assert.deepEqual(await failed.checkAvailability({ start: '2030-01-01T00:00:00Z', end: '2030-01-02T00:00:00Z', timeZone: 'UTC' }), {
    status: 'failed', code: 'rate-limited', message: 'Try later',
  });
  const thrown = new CalendarWorkflow(gateway({ cancelBooking: async () => { throw new Error('private customer payload'); } }));
  const result = await thrown.cancelBooking({ bookingId: 'b' }, true);
  assert.equal(result.status, 'unknown');
  assert.equal(JSON.stringify(result).includes('private customer payload'), false);
});

test('unconfigured Telentir boundary does not claim calendar operations succeeded', async () => {
  const boundary = new UnconfiguredTelentirCalendarGateway();
  assert.equal((await boundary.createBooking({ slot })).status, 'unavailable');
  assert.equal((await boundary.rescheduleBooking({ bookingId: 'b', replacementSlot: slot })).status, 'unavailable');
  assert.equal((await boundary.cancelBooking({ bookingId: 'b' })).status, 'unavailable');
});
