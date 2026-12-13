import { supabase } from './supabase'
import { BOOKING_TYPES, normalizeBookingType } from './calendarEvents.js'

export { BOOKING_TYPES, normalizeBookingType }

const storageKey = (userId) => `studio_dashboard_bookings_${userId || 'anon'}`

const isMissingTableError = (error) => {
  if (!error) return false
  const msg = String(error.message || '').toLowerCase()
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    error.status === 404 ||
    (msg.includes('bookings') && (msg.includes('does not exist') || msg.includes('not find')))
  )
}

function readLocalBookings(userId) {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey(userId)) || '[]')
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

function writeLocalBookings(userId, items) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(items))
  } catch {
    // Ignore storage quota errors
  }
}

const newLocalId = () =>
  globalThis.crypto?.randomUUID?.() ?? `bk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export async function listBookings(userId) {
  if (!supabase) {
    return { data: readLocalBookings(userId), localOnly: true }
  }

  const { data, error } = await supabase
    .from('bookings')
    .select('*')
    .order('booking_date', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) {
    if (isMissingTableError(error)) {
      return { data: readLocalBookings(userId), localOnly: true }
    }
    throw error
  }

  return { data: data || [], localOnly: false }
}

export async function createBooking(payload, userId) {
  const record = {
    booking_date: payload.booking_date,
    booking_type: payload.booking_type || 'Own Client',
    description: payload.description.trim(),
  }

  if (!supabase) {
    const created = { id: newLocalId(), ...record, created_at: new Date().toISOString() }
    const next = [...readLocalBookings(userId), created]
    writeLocalBookings(userId, next)
    return { data: created, localOnly: true }
  }

  const { data, error } = await supabase.from('bookings').insert(record).select().single()
  if (error) {
    if (isMissingTableError(error)) {
      const created = { id: newLocalId(), ...record, created_at: new Date().toISOString() }
      const next = [...readLocalBookings(userId), created]
      writeLocalBookings(userId, next)
      return { data: created, localOnly: true }
    }
    throw error
  }

  return { data, localOnly: false }
}

export async function updateBooking(id, payload, userId) {
  const patch = {
    booking_date: payload.booking_date,
    booking_type: payload.booking_type || 'Own Client',
    description: payload.description.trim(),
  }

  if (!supabase) {
    const next = readLocalBookings(userId).map((b) =>
      b.id === id ? { ...b, ...patch, updated_at: new Date().toISOString() } : b
    )
    writeLocalBookings(userId, next)
    return { data: next.find((b) => b.id === id) || null, localOnly: true }
  }

  const { data, error } = await supabase.from('bookings').update(patch).eq('id', id).select().single()
  if (error) {
    if (isMissingTableError(error)) {
      const next = readLocalBookings(userId).map((b) =>
        b.id === id ? { ...b, ...patch, updated_at: new Date().toISOString() } : b
      )
      writeLocalBookings(userId, next)
      return { data: next.find((b) => b.id === id) || null, localOnly: true }
    }
    throw error
  }

  return { data, localOnly: false }
}

export async function deleteBooking(id, userId) {
  if (!supabase) {
    const next = readLocalBookings(userId).filter((b) => b.id !== id)
    writeLocalBookings(userId, next)
    return { localOnly: true }
  }

  const { error } = await supabase.from('bookings').delete().eq('id', id)
  if (error) {
    if (isMissingTableError(error)) {
      const next = readLocalBookings(userId).filter((b) => b.id !== id)
      writeLocalBookings(userId, next)
      return { localOnly: true }
    }
    throw error
  }

  return { localOnly: false }
}
