import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { f7 } from 'framework7-react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '@/app/App.tsx'
import { resetVehicleTripsStore } from '@/features/driving/api/vehicle-trips-store.ts'
import { resetProfileStore } from '@/features/profile/api/profile-store.ts'
import { notifyReservationsChanged } from '@/features/reservations/index.ts'
import { currentYearInOslo } from '@/shared/lib/dates.ts'
import { resetFailureFeedback } from '@/shared/ui/failure-feedback.ts'
import { reservationList } from '@/test/reservation-list.ts'
import { leg, vehicleTrips, visit } from '@/test/vehicle-trips.ts'

const thisYear = currentYearInOslo()

type Trips = ReturnType<typeof vehicleTrips>

/** Answers the API calls of the app: a family user, and the trips per year from `trips`. */
function stubApi(trips: (year: number) => Response | Trips) {
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : ''
    if (url === '/api/me') return Promise.resolve(Response.json({ id: 'g1', role: 'FAMILY_USER' }))
    if (url.startsWith('/api/reservations/vehicle-trips?year=')) {
      const answer = trips(Number(url.split('=')[1]))
      return Promise.resolve(answer instanceof Response ? answer : Response.json(answer))
    }
    // The Kalender tab is mounted too and loads its month.
    if (url.startsWith('/api/reservations?'))
      return Promise.resolve(Response.json(reservationList()))
    return Promise.resolve(new Response(null, { status: 404 }))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

async function openDriving() {
  const user = userEvent.setup()
  render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  // jsdom has no CSS transitions, so a Framework7 page transition would never finish.
  ;(f7.views as unknown as { params: { animate: boolean } }[]).forEach((view) => {
    view.params.animate = false
  })
  const nav = await screen.findByRole('navigation', { name: 'Hovedmeny' })
  await user.click(await within(nav).findByRole('link', { name: 'Kjøring' }))
  return user
}

describe('DrivingPage', () => {
  afterEach(() => {
    resetProfileStore()
    resetVehicleTripsStore()
    resetFailureFeedback()
    window.history.replaceState(null, '', '/')
  })

  it('shows zero totals and a note for a year without trips', async () => {
    stubApi((year) => vehicleTrips(year))
    await openDriving()

    expect(await screen.findByText(`Ingen kjøring i ${thisYear}`)).toBeInTheDocument()
    expect(screen.queryByText('Dette året')).not.toBeInTheDocument()
    for (const label of [
      'Besøk',
      'Bilturer',
      'Kjørte km',
      'Kjøretid',
      'Snitt til hytta',
      'Snitt hjem',
    ]) {
      const card = screen.getAllByText(label, { selector: '.stat-card-label' })[0]
      expect(card).toBeInTheDocument()
    }
    // No visit, no average: a dash instead of a time.
    expect(screen.getAllByText('–', { selector: '.stat-card-value' })).toHaveLength(2)
  })

  it('lists the visits with the totals of the year', async () => {
    const base = visit()
    stubApi((year) =>
      vehicleTrips(year, [
        visit({
          id: 'v1',
          status: 'COMPLETED',
          totals: { ...base.totals, drivingMinutes: 240 },
          toCabin: { ...base.toCabin!, drivingMinutes: 200 },
          fromCabin: { ...base.fromCabin!, drivingMinutes: 253 },
        }),
      ]),
    )
    await openDriving()

    expect(await screen.findByText('240,7 km')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Avstand' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Kjøretid til hytta' }).parentElement).toHaveTextContent(
      '3 t 20 min',
    )
    expect(
      screen.getByRole('img', { name: 'Kjøretid hjem fra hytta' }).parentElement,
    ).toHaveTextContent('4 t 13 min')
    // The trip count and the distance sit together on the right of the card.
    expect(screen.getByText('2 turer').closest('.visit-summary')).toHaveTextContent('240,7 km')
    expect(screen.getByText('241', { selector: '.stat-card-value' })).toBeInTheDocument()
    expect(screen.getByText('4 t', { selector: '.stat-card-value' })).toBeInTheDocument()
    // The averages to and from the cabin of the year (the visit drove 3 t 20 min and 4 t 13 min).
    const card = (label: string) =>
      screen.getByText(label, { selector: '.stat-card-label' }).closest('.stat-card')
    expect(card('Snitt til hytta')).toHaveTextContent('3 t 20 min')
    expect(card('Snitt hjem')).toHaveTextContent('4 t 13 min')
  })

  it('colors a drive clearly shorter or longer than the average of the year', async () => {
    const base = visit()
    const drive = (minutes: number) => ({ ...base.toCabin!, drivingMinutes: minutes })
    // To the cabin: 120, 200 and 160 minutes, average 160. Home: all 120, so none stands out.
    stubApi((year) =>
      vehicleTrips(year, [
        visit({ id: 'a', toCabin: drive(120) }),
        visit({ id: 'b', toCabin: drive(200) }),
        visit({ id: 'c', toCabin: drive(160) }),
      ]),
    )
    await openDriving()

    const stat = (text: string) =>
      screen
        .getAllByRole('img', { name: 'Kjøretid til hytta' })
        .map((icon) => icon.parentElement as HTMLElement)
        .find((element) => element.textContent === text)
    await screen.findAllByText('240,7 km')
    expect(stat('2 t')).toHaveClass('drive-faster')
    expect(stat('3 t 20 min')).toHaveClass('drive-slower')
    expect(stat('2 t 40 min')?.className).toBe('icon-stat')
    for (const icon of screen.getAllByRole('img', { name: 'Kjøretid hjem fra hytta' })) {
      expect(icon.parentElement?.className).toBe('icon-stat')
    }
  })

  it('shows a dash for the average of a direction that no visit has', async () => {
    stubApi((year) => vehicleTrips(year, [visit({ toCabin: null })]))
    await openDriving()

    await screen.findByText('240,7 km')
    const card = (label: string) =>
      screen.getByText(label, { selector: '.stat-card-label' }).closest('.stat-card')
    expect(card('Snitt til hytta')).toHaveTextContent('–')
    expect(card('Snitt hjem')).toHaveTextContent('2 t')
  })

  it.each([
    ['COMPLETED', 'Tidligere besøk', 'past'],
    ['ONGOING', 'Gjeldende besøk', 'current'],
    ['UPCOMING', 'Neste besøk', 'next'],
  ] as const)(
    'titles a %s visit with its state and its number in the year',
    async (status, label, stateClass) => {
      stubApi((year) => vehicleTrips(year, [visit({ status, reservationOrderInYear: 22 })]))
      await openDriving()

      const heading = (await screen.findByText(label)).closest('.state-card-heading')
      expect(heading).toHaveTextContent(`${label}#22`)
      expect(heading?.closest('.state-card')).toHaveClass(`state-card-${stateClass}`)
    },
  )

  it('steps back a year, loads it, and can step forward again but not past this year', async () => {
    const fetchMock = stubApi((year) =>
      vehicleTrips(year, year === thisYear - 1 ? [visit({ id: 'old' })] : []),
    )
    const user = await openDriving()
    await screen.findByText(`Ingen kjøring i ${thisYear}`)
    expect(screen.getByRole('link', { name: 'Neste år' })).toHaveAttribute('aria-disabled', 'true')

    await user.click(screen.getByRole('link', { name: 'Forrige år' }))

    expect(await screen.findByText('240,7 km')).toBeInTheDocument()
    expect(
      screen.getByText(String(thisYear - 1), { selector: '.year-stepper-year' }),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/reservations/vehicle-trips?year=${thisYear - 1}`,
      expect.anything(),
    )
    expect(screen.getByRole('link', { name: 'Neste år' })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    )

    await user.click(screen.getByRole('link', { name: 'Neste år' }))

    expect(await screen.findByText(`Ingen kjøring i ${thisYear}`)).toBeInTheDocument()
  })

  it('shows an error with a retry when the trips cannot be loaded', async () => {
    let fail = true
    stubApi((year) => (fail ? new Response(null, { status: 500 }) : vehicleTrips(year)))
    const user = await openDriving()

    expect(await screen.findByText('Kunne ikke hente kjøringen.')).toBeInTheDocument()
    fail = false
    // Home is mounted too and shows its own error: take the retry of this page.
    const page = document.querySelector<HTMLElement>('.page[data-name="driving"]')
    await user.click(within(page!).getByRole('link', { name: 'Prøv igjen' }))

    expect(await screen.findByText(`Ingen kjøring i ${thisYear}`)).toBeInTheDocument()
  })

  it('does not show an old failure when coming back to a year that failed', async () => {
    let failing = true
    stubApi((year) =>
      year === thisYear && failing ? new Response(null, { status: 500 }) : vehicleTrips(year),
    )
    const user = await openDriving()
    await screen.findByText('Kunne ikke hente kjøringen.')

    // Step back (loads), then forward to the year that failed: it loads again, no old error.
    failing = false
    await user.click(screen.getByRole('link', { name: 'Forrige år' }))
    await screen.findByText(`Ingen kjøring i ${thisYear - 1}`)
    await user.click(screen.getByRole('link', { name: 'Neste år' }))

    expect(await screen.findByText(`Ingen kjøring i ${thisYear}`)).toBeInTheDocument()
    expect(screen.queryByText('Kunne ikke hente kjøringen.')).not.toBeInTheDocument()
  })

  it('shows a visit that appears after reservations change', async () => {
    let visits = [visit({ id: 'v1' })]
    stubApi((year) => vehicleTrips(year, visits))
    await openDriving()
    await screen.findByText('2 turer')

    visits = [visit({ id: 'v1' }), visit({ id: 'v2', totals: { ...visit().totals, tripCount: 5 } })]
    act(() => {
      notifyReservationsChanged()
    })

    expect(await screen.findByText('5 turer')).toBeInTheDocument()
  })

  describe('visit page', () => {
    const open = async (user: Awaited<ReturnType<typeof openDriving>>) => {
      await user.click(await screen.findByText(/^240,7 km/))
      await screen.findByText('Kjøring under besøket')
    }

    it.each([
      ['COMPLETED', 'Tidligere besøk', 'past'],
      ['ONGOING', 'Gjeldende besøk', 'current'],
      ['UPCOMING', 'Neste besøk', 'next'],
    ] as const)('titles a %s visit like its row on the list', async (status, label, stateClass) => {
      stubApi((year) => vehicleTrips(year, [visit({ status, reservationOrderInYear: 22 })]))
      const user = await openDriving()
      await open(user)

      const page = document.querySelector('.page[data-name="driving-visit"]') as HTMLElement
      const heading = within(page).getByText(label).closest('.state-card-heading')
      expect(heading).toHaveTextContent(`${label}#22`)
      expect(heading?.closest(`.state-card-${stateClass}`)).not.toBeNull()
    })

    it('shows a longer drive as plus, and no difference in the header for a drive near the average', async () => {
      // To the cabin 120 minutes against 100: 20 longer. Home against 125: 5 shorter, not marked.
      stubApi((year) =>
        vehicleTrips(year, [visit()], {
          ...vehicleTrips(year, [visit()]).summary,
          avgToCabinMinutes: 100,
          avgFromCabinMinutes: 125,
        }),
      )
      const user = await openDriving()
      await open(user)

      const group = (title: string) =>
        screen.getByText(title).closest('.accordion-item') as HTMLElement
      expect(group('Til hytta').querySelector('.trip-group-end')).toHaveClass('drive-slower')
      expect(group('Til hytta').querySelector('.trip-group-delta')).toHaveTextContent('+20 min')
      expect(group('Hjem fra hytta').querySelector('.trip-group-delta')).toBeNull()
      // The open group still has the comparison in words, marked or not.
      expect(group('Hjem fra hytta')).toHaveTextContent('Mot snittet5 min raskere')
      expect(
        within(group('Hjem fra hytta') as HTMLElement)
          .getByText('5 min raskere')
          .className.includes('drive-'),
      ).toBe(false)
    })

    it('labels the trips of a group with their number instead of a row', async () => {
      stubApi((year) => vehicleTrips(year, [visit()]))
      const user = await openDriving()
      await open(user)

      const group = screen.getByText('Til hytta').closest('.accordion-item') as HTMLElement
      expect(group.querySelector('.trip-group-legs-label')).toHaveTextContent('1 tur')
      expect(within(group).queryByText('Turer')).not.toBeInTheDocument()
    })

    it('leaves no focus on the page that was left, which Framework7 hides', async () => {
      stubApi((year) => vehicleTrips(year, [visit()]))
      const user = await openDriving()
      await open(user)

      const previous = document.querySelector('.page[data-name="driving"]') as HTMLElement
      expect(previous.contains(document.activeElement)).toBe(false)
    })

    it('lists the distance in a journey group, but not in the cabin group that shows it in its header', async () => {
      stubApi((year) =>
        vehicleTrips(year, [
          visit({
            atCabin: { tripCount: 1, distanceKm: 3.2, drivingMinutes: 6, trips: [leg()] },
          }),
        ]),
      )
      const user = await openDriving()
      await open(user)

      const group = (title: string) => screen.getByText(title).closest('.accordion-item')
      expect(within(group('Til hytta') as HTMLElement).getByText('Distanse')).toBeInTheDocument()
      expect(within(group('På hytta') as HTMLElement).queryByText('Distanse')).toBeNull()
      expect(group('På hytta')).toHaveTextContent('3,2 km')
    })

    it('lists the driving time only in the cabin group, where the header does not show it', async () => {
      stubApi((year) =>
        vehicleTrips(year, [
          visit({
            atCabin: { tripCount: 1, distanceKm: 3.2, drivingMinutes: 6, trips: [leg()] },
          }),
        ]),
      )
      const user = await openDriving()
      await open(user)

      const group = (title: string) =>
        within(screen.getByText(title).closest('.accordion-item') as HTMLElement)
      // The journeys show it in the header (the end), so their rows start with Distanse.
      expect(group('Til hytta').queryByText('Kjøretid')).toBeNull()
      expect(group('Hjem fra hytta').queryByText('Kjøretid')).toBeNull()
      expect(group('Til hytta').getByText('Distanse')).toBeInTheDocument()
      expect(group('På hytta').getByText('Kjøretid')).toBeInTheDocument()
    })

    it('puts the direction icon of the list before the titles of the journeys only', async () => {
      stubApi((year) =>
        vehicleTrips(year, [
          visit({ atCabin: { tripCount: 1, distanceKm: 3.2, drivingMinutes: 6, trips: [leg()] } }),
        ]),
      )
      const user = await openDriving()
      await open(user)

      const icon = (title: string) =>
        screen
          .getByText(title)
          .closest('.accordion-item')
          ?.querySelector('.accordion-card-title svg')
      expect(icon('Til hytta')).not.toBeNull()
      expect(icon('Hjem fra hytta')).not.toBeNull()
      expect(icon('På hytta')).toBeNull()
    })

    it('compares each journey with the average of the year', async () => {
      // To the cabin 120 minutes against an average of 132; no average home, so no comparison there.
      stubApi((year) =>
        vehicleTrips(year, [visit()], {
          ...vehicleTrips(year, [visit()]).summary,
          avgToCabinMinutes: 132,
          avgFromCabinMinutes: null,
        }),
      )
      const user = await openDriving()
      await open(user)

      const group = (title: string) => screen.getByText(title).closest('.accordion-item')
      expect(group('Til hytta')).toHaveTextContent('Mot snittet12 min raskere')
      // The value has the color of the marked drive; it comes first, right under the header.
      expect(within(group('Til hytta') as HTMLElement).getByText('12 min raskere')).toHaveClass(
        'drive-faster',
      )
      expect(group('Til hytta')?.querySelector('.list li')).toHaveTextContent('Mot snittet')
      expect(group('Hjem fra hytta')).not.toHaveTextContent('Mot snittet')
      // The driving time in the header of the group is colored like on the list, only with an average.
      const duration = (title: string) =>
        (group(title) as HTMLElement).querySelector('.trip-group-end')
      expect(duration('Til hytta')).toHaveClass('drive-faster')
      // A marked drive says how far it is from the average beneath the time; an unmarked one, or
      // one without an average, does not.
      const delta = (title: string) =>
        (group(title) as HTMLElement).querySelector('.trip-group-delta')
      expect(delta('Til hytta')).toHaveTextContent('−12 min')
      expect(delta('Hjem fra hytta')).toBeNull()
      expect(duration('Hjem fra hytta')?.className).toBe('trip-group-end')
    })

    it('shows the distance, uncolored and uncompared, at the end of a journey without legs', async () => {
      const base = visit()
      const visits = [visit({ toCabin: { ...base.toCabin!, trips: [] } })]
      // An average far above the group's 120 minutes: with a drive time it would be "faster".
      stubApi((year) =>
        vehicleTrips(year, visits, {
          ...vehicleTrips(year, visits).summary,
          avgToCabinMinutes: 200,
          avgFromCabinMinutes: 200,
        }),
      )
      const user = await openDriving()
      await open(user)

      const group = (title: string) => screen.getByText(title).closest('.accordion-item')
      const end = (title: string) => (group(title) as HTMLElement).querySelector('.trip-group-end')
      expect(end('Til hytta')).toHaveTextContent('120,3 km')
      expect(end('Til hytta')?.className).toBe('trip-group-end')
      expect(group('Til hytta')).not.toHaveTextContent('Mot snittet')
      // The journey with legs is still timed, colored and compared.
      expect(end('Hjem fra hytta')).toHaveTextContent('2 t')
      expect(end('Hjem fra hytta')).toHaveClass('drive-faster')
      expect(group('Hjem fra hytta')).toHaveTextContent('Mot snittet1 t 20 min raskere')
    })

    it('shows the groups, with the cabin group collapsed', async () => {
      stubApi((year) =>
        vehicleTrips(year, [
          visit({
            atCabin: {
              tripCount: 1,
              distanceKm: 3.2,
              drivingMinutes: 6,
              trips: [
                leg({ id: 'l2', startCity: null, endCity: null, dataQuality: 'PLACE_MISSING' }),
              ],
            },
            checkIn: { time: '2026-07-10T14:00:00Z', sourceName: 'CHECK_IN_SENSOR' },
          }),
        ]),
      )
      const user = await openDriving()
      await open(user)

      const group = (title: string) => screen.getByText(title).closest('.accordion-item')
      // Every group starts closed; the header says where and when the trip left and arrived, and
      // how long it took to drive (Oslo time: summer time is UTC + 2).
      for (const title of ['Til hytta', 'På hytta', 'Hjem fra hytta']) {
        expect(group(title)).not.toHaveClass('accordion-item-opened')
      }
      const subtitle = (title: string) =>
        (group(title) as HTMLElement).querySelector('.accordion-card-subtitle')?.textContent
      expect(subtitle('Til hytta')).toBe('Oslo 08:00 → Lillehammer 10:00')
      expect(subtitle('Hjem fra hytta')).toBe('Lillehammer 12:00 → Oslo 14:00')
      // The cabin group has no cities or times: the distance under the title, the trips at the end.
      expect(subtitle('På hytta')).toBe('3,2 km')
      expect((group('På hytta') as HTMLElement).querySelector('.trip-group-end')?.textContent).toBe(
        '1 tur',
      )
      expect(
        (group('Til hytta') as HTMLElement).querySelector('.trip-group-end')?.textContent,
      ).toBe('2 t')
      expect(screen.getByText('Innsjekk')).toBeInTheDocument()
      // A leg without places, in the cabin group.
      expect(screen.getByText('Ukjent sted → Ukjent sted')).toBeInTheDocument()
      // Times are Oslo time (summer time: UTC + 2).
      expect(screen.getAllByText('fre 10. juli 08:00–10:00').length).toBeGreaterThan(0)
      expect(screen.getAllByText('60,2 km/t').length).toBeGreaterThan(0)
      // The summary card of the visit and every leg show their figures with an icon each.
      const summary = (
        document.querySelector('.page[data-name="driving-visit"] .list') as HTMLElement
      ).querySelector('.icon-stats') as HTMLElement
      for (const [name, text] of [
        ['Avstand', '240,7 km'],
        ['Kjøretid', '4 t'],
        ['Snittfart', '60,2 km/t'],
      ]) {
        expect(within(summary).getByRole('img', { name })).toBeInTheDocument()
        expect(summary).toHaveTextContent(text)
      }
      expect(screen.getAllByRole('img', { name: 'Snittfart' }).length).toBeGreaterThan(1)
      expect(screen.getAllByRole('img', { name: 'Kjøretid' }).length).toBeGreaterThan(1)
    })

    it('leaves out a group the visit does not have', async () => {
      stubApi((year) => vehicleTrips(year, [visit({ toCabin: null })]))
      const user = await openDriving()
      await open(user)

      expect(screen.queryByText('Til hytta')).not.toBeInTheDocument()
      expect(screen.queryByText('På hytta')).not.toBeInTheDocument()
      expect(screen.getByText('Hjem fra hytta')).toBeInTheDocument()
    })

    it('writes only the time for a city that is missing in a group header', async () => {
      stubApi((year) =>
        vehicleTrips(year, [
          visit({
            toCabin: { ...visit().toCabin!, startCity: null },
          }),
        ]),
      )
      const user = await openDriving()
      await open(user)

      expect(document.querySelector('.accordion-card-subtitle')?.textContent).toBe(
        '08:00 → Lillehammer 10:00',
      )
    })

    it('says so when the visit is gone', async () => {
      stubApi((year) => vehicleTrips(year, [visit()]))
      await openDriving()
      await screen.findByText('2 turer')

      await act(async () => {
        f7.views.get('#view-driving').router.navigate(`/kjoring/${thisYear}/gone/`)
        await Promise.resolve()
      })

      expect(await screen.findByText('Fant ikke besøket')).toBeInTheDocument()
    })

    it('opens a visit whose id needs URL encoding', async () => {
      stubApi((year) => vehicleTrips(year, [visit({ id: '_ab/c d' })]))
      const user = await openDriving()

      await open(user)

      expect(screen.getByText('Til hytta')).toBeInTheDocument()
      expect(screen.queryByText('Fant ikke besøket')).not.toBeInTheDocument()
    })

    describe('stops', () => {
      // Two trips to the cabin with a stop between them, as the API gives it (a stop is the gap
      // between two consecutive trips).
      const withStop = (stop: { city?: string; minutes: number }) => {
        const base = visit()
        return visit({
          toCabin: {
            ...base.toCabin!,
            tripCount: 2,
            stops: [stop],
            trips: [leg(), leg({ id: 'l1b', startTime: '2026-07-10T08:20:00Z' })],
          },
        })
      }

      it('shows a stop on the line between its two trips, not in the summary', async () => {
        stubApi((year) => vehicleTrips(year, [withStop({ city: 'Hamar', minutes: 20 })]))
        const user = await openDriving()
        await open(user)

        const group = screen.getByText('Til hytta').closest('.accordion-item') as HTMLElement
        const items = [...group.querySelectorAll('.trip-group-legs > .timeline-item')]
        expect(items).toHaveLength(3)
        expect(items[1]).toHaveClass('trip-stop')
        expect(items[1]).toHaveTextContent('Stopp i Hamar · 20 min')
        expect(group.querySelector('.list')).not.toHaveTextContent('Stopp')
      })

      it('shows no stop line for a stop without a following trip, or a gap without a stop', async () => {
        const base = visit()
        const trip = (id: string) => leg({ id })
        stubApi((year) =>
          vehicleTrips(year, [
            visit({
              // Two trips, no stop; the other group has a stop after its only trip.
              toCabin: { ...base.toCabin!, tripCount: 2, trips: [trip('a'), trip('b')], stops: [] },
              fromCabin: { ...base.fromCabin!, stops: [{ city: 'Hamar', minutes: 5 }] },
            }),
          ]),
        )
        const user = await openDriving()
        await open(user)

        const items = (title: string) =>
          screen.getByText(title).closest('.accordion-item')?.querySelectorAll('.timeline-item')
        expect(items('Til hytta')).toHaveLength(2)
        expect(items('Hjem fra hytta')).toHaveLength(1)
        expect(screen.queryByText(/^Stopp/)).not.toBeInTheDocument()
      })

      it('names a stop without a city', async () => {
        stubApi((year) => vehicleTrips(year, [withStop({ minutes: 75 })]))
        const user = await openDriving()
        await open(user)

        expect(screen.getByText('Stopp · 1 t 15 min')).toBeInTheDocument()
      })
    })

    it('says so for a year that is not four digits, without asking the API', async () => {
      const fetchMock = stubApi((year) => vehicleTrips(year, [visit()]))
      await openDriving()
      await screen.findByText('2 turer')
      fetchMock.mockClear()

      await act(async () => {
        f7.views.get('#view-driving').router.navigate('/kjoring/99999/v1/')
        await Promise.resolve()
      })

      expect(await screen.findByText('Fant ikke besøket')).toBeInTheDocument()
      expect(fetchMock).not.toHaveBeenCalledWith(
        expect.stringContaining('vehicle-trips'),
        expect.anything(),
      )
    })

    it('shows the skeleton while the visit loads', async () => {
      stubApi((year) => vehicleTrips(year, [visit()]))
      await openDriving()
      await screen.findByText('2 turer')
      // Never answers: the page waits.
      vi.stubGlobal(
        'fetch',
        vi.fn(() => new Promise<Response>(() => undefined)),
      )
      resetVehicleTripsStore()

      await act(async () => {
        f7.views.get('#view-driving').router.navigate(`/kjoring/${thisYear}/v1/`)
        await Promise.resolve()
      })

      // The list page is mounted too and shows a skeleton of its own: look at the visit page.
      const page = await vi.waitFor(() => {
        const found = document.querySelector<HTMLElement>('.page[data-name="driving-visit"]')
        if (!found) throw new Error('The visit page is not there yet')
        return found
      })
      expect(await within(page).findByRole('status')).toHaveTextContent('Laster')
      expect(within(page).queryByText('Fant ikke besøket')).not.toBeInTheDocument()
    })

    it('shows an error with a retry when the trips cannot be loaded', async () => {
      stubApi((year) => vehicleTrips(year, [visit()]))
      await openDriving()
      await screen.findByText('2 turer')
      stubApi(() => new Response(null, { status: 500 }))
      resetVehicleTripsStore()

      await act(async () => {
        f7.views.get('#view-driving').router.navigate(`/kjoring/${thisYear}/v1/`)
        await Promise.resolve()
      })

      expect(await screen.findAllByText('Kunne ikke hente kjøringen.')).not.toHaveLength(0)
    })
  })
})
