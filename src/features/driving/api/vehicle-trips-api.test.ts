import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchVehicleTrips } from '@/features/driving/api/vehicle-trips-api.ts'
import { ApiRequestError } from '@/shared/lib/api-error.ts'
import { SessionExpiredError } from '@/shared/lib/http.ts'
import { vehicleTrips } from '@/test/vehicle-trips.ts'

const fetchMock = vi.fn()

describe('vehicle trips api', () => {
  afterEach(() => {
    fetchMock.mockReset()
  })

  it('asks for the year and returns the answer', async () => {
    fetchMock.mockResolvedValue(Response.json(vehicleTrips(2025)))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchVehicleTrips(2025)).resolves.toMatchObject({ year: 2025, visits: [] })
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/reservations/vehicle-trips?year=2025')
  })

  it('throws an ApiRequestError on a failed response', async () => {
    fetchMock.mockResolvedValue(new Response('Forbidden', { status: 403 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchVehicleTrips(2025)).rejects.toBeInstanceOf(ApiRequestError)
    await expect(fetchVehicleTrips(2025)).rejects.toMatchObject({ status: 403 })
  })

  it('lets a SessionExpiredError through', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchVehicleTrips(2025)).rejects.toBeInstanceOf(SessionExpiredError)
  })
})
