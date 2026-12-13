import { normalizeQuotationStatus } from './format.js'

export const BOOKING_TYPES = [
  'Own Client',
  'With Another Photographer',
  'Other',
]

export const normalizeBookingType = (type) => {
  if (!type || type === 'Direct Client') return 'Own Client'
  if (type === 'Third-Party Photographer') return 'With Another Photographer'
  return type
}

/**
 * Returns normalized YYYY-MM-DD event entries for a single quotation (regardless of status).
 * - Single-event quotations: `q.event_date` overrides a stale single schedule row date.
 * - Multi-event quotations: all dated schedule rows are included, plus `q.event_date` if distinct.
 */
export function getQuotationEventEntries(q) {
  if (!q) return []
  const clientName = q.client?.name || ''
  const schedule = Array.isArray(q.details?.schedule) ? q.details.schedule : []
  const datedSchedule = schedule.filter((ev) => ev?.date)

  if (datedSchedule.length > 1) {
    const seenDates = new Set()
    const entries = datedSchedule.map((ev, idx) => {
      const dateKey = String(ev.date).slice(0, 10)
      seenDates.add(dateKey)
      const desc = [
        clientName,
        ev.event?.trim() || q.event_type,
        ev.location?.trim(),
        Array.isArray(ev.services) && ev.services.length > 0 ? ev.services.join(', ') : '',
      ]
        .filter(Boolean)
        .join(' · ')

      return {
        id: `${q.id}-${ev.id || idx}`,
        quotationId: q.id,
        date: dateKey,
        description: desc || q.quotation_number || 'Approved quotation booking',
        quotationLabel: q.quotation_number,
      }
    })

    if (q.event_date) {
      const mainDateKey = String(q.event_date).slice(0, 10)
      if (!seenDates.has(mainDateKey)) {
        const desc = [clientName, q.event_type].filter(Boolean).join(' · ')
        entries.unshift({
          id: `${q.id}-main`,
          quotationId: q.id,
          date: mainDateKey,
          description: desc || q.quotation_number || 'Approved quotation booking',
          quotationLabel: q.quotation_number,
        })
      }
    }

    return entries
  }

  if (datedSchedule.length === 1) {
    const ev = datedSchedule[0]
    const authoritativeDate = q.event_date
      ? String(q.event_date).slice(0, 10)
      : String(ev.date).slice(0, 10)
    const desc = [
      clientName,
      ev.event?.trim() || q.event_type,
      ev.location?.trim(),
      Array.isArray(ev.services) && ev.services.length > 0 ? ev.services.join(', ') : '',
    ]
      .filter(Boolean)
      .join(' · ')

    return [
      {
        id: `${q.id}-${ev.id || 0}`,
        quotationId: q.id,
        date: authoritativeDate,
        description: desc || q.quotation_number || 'Approved quotation booking',
        quotationLabel: q.quotation_number,
      },
    ]
  }

  if (q.event_date) {
    const desc = [clientName, q.event_type].filter(Boolean).join(' · ')
    return [
      {
        id: `${q.id}-main`,
        quotationId: q.id,
        date: String(q.event_date).slice(0, 10),
        description: desc || q.quotation_number || 'Approved quotation booking',
        quotationLabel: q.quotation_number,
      },
    ]
  }

  return []
}

/**
 * Returns unique sorted YYYY-MM-DD dates associated with a quotation.
 */
export function getQuotationDates(q) {
  const dates = new Set(getQuotationEventEntries(q).map((e) => e.date).filter(Boolean))
  return [...dates].sort()
}

/**
 * Extracts calendar booking entries from approved quotations.
 */
export function extractQuotationCalendarEvents(quotations = []) {
  const out = []

  quotations.forEach((q) => {
    const rawStatus = String(q.status || '').trim()
    const normalized = normalizeQuotationStatus(rawStatus)
    const isApproved =
      normalized === 'Approved' ||
      ['approved', 'accepted'].includes(rawStatus.toLowerCase())
    if (!isApproved) return

    out.push(...getQuotationEventEntries(q))
  })

  return out
}

/**
 * Keeps schedule row dates aligned when the top-level Event Date changes.
 */
export function syncScheduleOnEventDateChange(prevEventDate, nextEventDate, schedule = []) {
  if (schedule.length === 1) {
    const row = schedule[0]
    if (!row.date || row.date === prevEventDate) {
      return [{ ...row, date: nextEventDate }]
    }
  }
  return schedule.map((ev) =>
    prevEventDate && ev.date === prevEventDate ? { ...ev, date: nextEventDate } : ev
  )
}

/**
 * Keeps top-level Event Date aligned when schedule row dates are edited.
 */
export function syncEventDateOnScheduleChange(currentEventDate, prevSchedule = [], nextSchedule = []) {
  const prevEarliest = prevSchedule.map((r) => r.date).filter(Boolean).sort()[0] || ''
  const nextEarliest = nextSchedule.map((r) => r.date).filter(Boolean).sort()[0] || ''

  if (!currentEventDate) return nextEarliest
  if (prevEarliest && currentEventDate === prevEarliest) return nextEarliest
  if (prevSchedule.length === 1 && nextSchedule.length === 1 && nextEarliest) {
    return nextEarliest
  }
  return currentEventDate
}

/**
 * Combines custom bookings and approved quotation calendar events into a YYYY-MM-DD lookup map.
 */
export function buildBookedDatesMap(bookings = [], quotationEvents = []) {
  const map = {}
  const pushEntry = (dateKey, entry) => {
    if (!dateKey) return
    const key = String(dateKey).slice(0, 10)
    if (!map[key]) map[key] = []
    map[key].push(entry)
  }

  bookings.forEach((b) => {
    pushEntry(b.booking_date, {
      id: b.id,
      source: 'booking',
      date: b.booking_date?.slice(0, 10),
      bookingType: normalizeBookingType(b.booking_type),
      description: b.description || '',
      raw: b,
    })
  })

  quotationEvents.forEach((ev) => {
    pushEntry(ev.date, {
      id: ev.id,
      source: 'quotation',
      quotationId: ev.quotationId,
      date: ev.date?.slice(0, 10),
      bookingType: 'Own Client',
      description: ev.description,
      quotationLabel: ev.quotationLabel,
    })
  })

  return map
}
