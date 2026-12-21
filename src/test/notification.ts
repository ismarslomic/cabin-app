import type { AppNotification } from '@/features/notifications/api/types.ts'

/** A notification as the API answers it, for tests; `overrides` change single properties. */
export function notification(overrides: Partial<AppNotification> = {}): AppNotification {
  return {
    id: 1,
    category: 'TECHNICAL',
    code: 'SENSOR_FETCH_FAILED',
    key: 'SENSOR_FETCH_FAILED:1',
    severity: 'WARN',
    status: 'OPEN',
    message: 'Kunne ikke hente sensordata',
    causeType: null,
    occurrenceCount: 1,
    firstOccurredTime: '2026-12-20T08:10:00Z',
    lastOccurredTime: '2026-12-20T08:10:00Z',
    resolvedTime: null,
    readTime: null,
    target: null,
    version: 1,
    ...overrides,
  }
}
