import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Modal from './Modal'
import DoubleBookingWarning from './DoubleBookingWarning'
import { Spinner } from './Loaders'
import { useConfirm } from '../contexts/ConfirmContext'
import { useToast } from '../contexts/ToastContext'
import { BOOKING_TYPES, normalizeBookingType } from '../lib/bookingService'
import { buildBookedDatesMap } from '../lib/calendarEvents'
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EditIcon,
  HeartIcon,
  PlusIcon,
  TrashIcon,
} from './icons'

const MONTH_FULL_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

const toYMD = (year, monthIndex, day) =>
  `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`

const parseYMD = (ymd) => {
  if (!ymd) return null
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d)
}

const formatFullDate = (ymd) => {
  const d = parseYMD(ymd)
  if (!d) return ymd || '-'
  return d.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function bookingTypeBadge(type) {
  switch (normalizeBookingType(type)) {
    case 'Own Client':
      return 'bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
    case 'With Another Photographer':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
    default:
      return 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
  }
}

function HeartBorder() {
  return (
    <svg
      viewBox="0 0 36 32"
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-1/2 h-8 w-9 -translate-x-1/2 -translate-y-1/2 fill-rose-500/[0.08] transition-all duration-150 group-hover:scale-105 group-hover:fill-rose-500/15 dark:fill-rose-500/20 dark:group-hover:fill-rose-500/30"
      stroke="#f43f5e"
      strokeWidth="1.55"
      strokeLinejoin="round"
    >
      <path d="M18 29.5 C18 29.5 3.5 20.8 3.5 11.2 C3.5 6.4 7.2 3 11.6 3 C14.5 3 16.9 4.5 18 6.8 C19.1 4.5 21.5 3 24.4 3 C28.8 3 32.5 6.4 32.5 11.2 C32.5 20.8 18 29.5 18 29.5 Z" />
    </svg>
  )
}

export default function DashboardCalendar({
  bookings = [],
  quotationEvents = [],
  onAddBooking,
  onUpdateBooking,
  onDeleteBooking,
  localOnly = false,
}) {
  const { notify } = useToast()
  const confirm = useConfirm()

  const now = new Date()
  const todayYMD = toYMD(now.getFullYear(), now.getMonth(), now.getDate())

  const [selectedMonth, setSelectedMonth] = useState(now.getMonth())
  const [selectedYear, setSelectedYear] = useState(now.getFullYear())

  // Modal state: view a booked date's descriptions
  const [viewDate, setViewDate] = useState(null)

  // Modal state: add or edit a booking
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    booking_date: todayYMD,
    booking_type: 'Own Client',
    description: '',
  })

  // Combine custom bookings and approved quotation events by YYYY-MM-DD
  const entriesByDate = useMemo(
    () => buildBookedDatesMap(bookings, quotationEvents),
    [bookings, quotationEvents]
  )

  // Year dropdown options: currentYear - 5 .. currentYear + 5 plus any booked years
  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear()
    const years = new Set()
    for (let y = currentYear - 5; y <= currentYear + 5; y++) years.add(y)
    Object.keys(entriesByDate).forEach((d) => {
      const y = Number(d.slice(0, 4))
      if (Number.isFinite(y) && y > 1900) years.add(y)
    })
    years.add(selectedYear)
    return [...years].sort((a, b) => a - b)
  }, [entriesByDate, selectedYear])

  // Build calendar cells for selectedYear / selectedMonth
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(selectedYear, selectedMonth, 1)
    const startWeekday = firstDayOfMonth.getDay()
    const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate()

    const cells = []
    for (let i = 0; i < startWeekday; i++) {
      cells.push({ type: 'empty', key: `empty-start-${i}` })
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const ymd = toYMD(selectedYear, selectedMonth, day)
      cells.push({
        type: 'day',
        key: ymd,
        day,
        ymd,
        isToday: ymd === todayYMD,
        entries: entriesByDate[ymd] || [],
      })
    }
    const trailing = (7 - (cells.length % 7)) % 7
    for (let i = 0; i < trailing; i++) {
      cells.push({ type: 'empty', key: `empty-end-${i}` })
    }
    return cells
  }, [selectedYear, selectedMonth, todayYMD, entriesByDate])

  const stepMonth = (delta) => {
    const next = new Date(selectedYear, selectedMonth + delta, 1)
    setSelectedYear(next.getFullYear())
    setSelectedMonth(next.getMonth())
  }

  const openAddForm = (dateStr) => {
    const targetDate = dateStr || toYMD(selectedYear, selectedMonth, 1)
    setViewDate(null)
    setEditingId(null)
    setForm({
      booking_date: targetDate,
      booking_type: 'Own Client',
      description: '',
    })
    setFormOpen(true)
  }

  const openEditForm = (entry) => {
    setViewDate(null)
    setEditingId(entry.id)
    setForm({
      booking_date: entry.date || todayYMD,
      booking_type: normalizeBookingType(entry.bookingType),
      description: entry.description || '',
    })
    setFormOpen(true)
  }

  const handleDateClick = (cell) => {
    if (cell.entries.length > 0) {
      setViewDate(cell.ymd)
    } else {
      openAddForm(cell.ymd)
    }
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!form.booking_date) {
      notify('Please pick a booking date.', 'error')
      return
    }
    if (!form.description.trim()) {
      notify('Please enter a booking description.', 'error')
      return
    }

    setSaving(true)
    try {
      if (editingId) {
        await onUpdateBooking(editingId, form)
        notify('Booking updated')
      } else {
        await onAddBooking(form)
        notify('Booking added')
      }
      const savedDate = parseYMD(form.booking_date)
      if (savedDate) {
        setSelectedYear(savedDate.getFullYear())
        setSelectedMonth(savedDate.getMonth())
      }
      setFormOpen(false)
      setViewDate(form.booking_date)
    } catch (err) {
      notify(err.message || 'Could not save booking', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (entry) => {
    const ok = await confirm({
      title: 'Delete booking?',
      message: `Remove this booking on ${formatFullDate(entry.date)}?`,
      confirmText: 'Delete',
    })
    if (!ok) return
    try {
      await onDeleteBooking(entry.id)
      notify('Booking deleted')
    } catch (err) {
      notify(err.message || 'Could not delete booking', 'error')
    }
  }

  const viewEntries = viewDate ? entriesByDate[viewDate] || [] : []
  const conflictingEntries = useMemo(() => {
    if (!form.booking_date) return []
    const list = entriesByDate[form.booking_date.slice(0, 10)] || []
    return editingId ? list.filter((e) => !(e.source === 'booking' && e.id === editingId)) : list
  }, [entriesByDate, form.booking_date, editingId])
  const monthPrefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-`
  const bookedDaysInMonth = Object.keys(entriesByDate).filter(
    (d) => d.startsWith(monthPrefix) && entriesByDate[d]?.length > 0
  ).length

  return (
    <div className="card flex flex-col">
      {/* Minimalist Header */}
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-600/20 dark:text-brand-400">
            <CalendarIcon width={15} height={15} />
          </span>
          <h3 className="truncate whitespace-nowrap text-sm font-semibold tracking-tight text-gray-900 dark:text-gray-100">
            Shoot Schedule
          </h3>
        </div>
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => openAddForm(todayYMD)}
            className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700 transition hover:bg-brand-100 active:scale-95 dark:bg-brand-600/20 dark:text-brand-300 dark:hover:bg-brand-600/30"
          >
            <PlusIcon width={12} height={12} /> Add
          </button>
        </div>
      </div>

      {/* Minimalist Month & Year Selector Bar */}
      <div className="mb-2.5 flex items-center gap-1 rounded-xl bg-gray-100/80 p-1 dark:bg-gray-900/50">
        <button
          type="button"
          onClick={() => stepMonth(-1)}
          aria-label="Previous month"
          className="rounded-lg p-1.5 text-gray-500 transition hover:bg-white hover:text-gray-900 hover:shadow-sm dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
        >
          <ChevronLeftIcon width={14} height={14} />
        </button>

        <select
          aria-label="Select month"
          className="min-w-0 flex-1 cursor-pointer rounded-lg bg-transparent px-2 py-1 text-center text-xs font-semibold text-gray-800 transition hover:bg-white/70 focus:bg-white focus:outline-none dark:text-gray-100 dark:hover:bg-gray-800/70 dark:focus:bg-gray-800"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(Number(e.target.value))}
        >
          {MONTH_FULL_NAMES.map((name, idx) => (
            <option key={name} value={idx} className="bg-white text-gray-900 dark:bg-gray-800 dark:text-gray-100">
              {name}
            </option>
          ))}
        </select>

        <span className="h-3.5 w-px bg-gray-300/70 dark:bg-gray-700" aria-hidden="true" />

        <select
          aria-label="Select year"
          className="w-[72px] cursor-pointer rounded-lg bg-transparent px-2 py-1 text-center text-xs font-semibold text-gray-700 transition hover:bg-white/70 focus:bg-white focus:outline-none dark:text-gray-200 dark:hover:bg-gray-800/70 dark:focus:bg-gray-800"
          value={selectedYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
        >
          {yearOptions.map((y) => (
            <option key={y} value={y} className="bg-white text-gray-900 dark:bg-gray-800 dark:text-gray-100">
              {y}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => stepMonth(1)}
          aria-label="Next month"
          className="rounded-lg p-1.5 text-gray-500 transition hover:bg-white hover:text-gray-900 hover:shadow-sm dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
        >
          <ChevronRightIcon width={14} height={14} />
        </button>
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
        {WEEKDAYS.map((wd) => (
          <div key={wd} className="py-1">
            {wd}
          </div>
        ))}
      </div>

      {/* Minimalist Calendar Grid */}
      <div className="grid grid-cols-7 gap-1">
        {calendarDays.map((cell) => {
          if (cell.type === 'empty') {
            return <div key={cell.key} className="h-10" />
          }

          const isBooked = cell.entries.length > 0

          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => handleDateClick(cell)}
              aria-label={
                isBooked
                  ? `${formatFullDate(cell.ymd)} — ${cell.entries.length} booking${cell.entries.length > 1 ? 's' : ''}`
                  : `${formatFullDate(cell.ymd)} — Add booking`
              }
              title={
                isBooked
                  ? cell.entries.map((e) => `${e.bookingType}: ${e.description}`).join('\n')
                  : 'Click to add a booking'
              }
              className={`group relative flex h-10 items-center justify-center rounded-full text-xs transition active:scale-95 ${isBooked
                  ? 'font-semibold text-rose-600 dark:text-rose-300'
                  : cell.isToday
                    ? 'font-semibold text-white'
                    : 'font-medium text-gray-700 hover:bg-gray-100/90 dark:text-gray-200 dark:hover:bg-gray-700/50'
                }`}
            >
              {isBooked && <HeartBorder />}
              {cell.isToday && !isBooked && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-600 shadow-sm"
                />
              )}
              <span
                className={`relative z-10 flex items-center justify-center leading-none tabular-nums ${isBooked ? '-translate-y-[1.5px] text-[11px]' : ''
                  }`}
              >
                {cell.day}
              </span>
              {cell.isToday && isBooked && (
                <span
                  className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-brand-600 dark:bg-brand-400"
                  title="Today"
                />
              )}
              {cell.entries.length > 1 && (
                <span className="absolute -right-0.5 -top-0.5 z-20 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold leading-none text-white ring-2 ring-white dark:ring-gray-800">
                  {cell.entries.length}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Minimalist Footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-2.5 text-[11px] text-gray-400 dark:border-gray-700/70 dark:text-gray-500">
        <span className="inline-flex items-center gap-1.5">
          <HeartIcon width={11} height={11} filled={false} className="text-rose-500" />
          <span>Booked · Click date for details</span>
        </span>
        <span className="font-medium text-gray-500 dark:text-gray-400">
          {localOnly ? (
            <span className="text-amber-600 dark:text-amber-400" title="Run supabase/migrations/010_add_bookings.sql in Supabase SQL Editor for cloud sync">
              Local only
            </span>
          ) : (
            `${bookedDaysInMonth} ${bookedDaysInMonth === 1 ? 'day' : 'days'}`
          )}
        </span>
      </div>

      {/* Booked Date Details Modal */}
      <Modal
        open={Boolean(viewDate)}
        onClose={() => setViewDate(null)}
        title={viewDate ? `Bookings · ${formatFullDate(viewDate)}` : 'Bookings'}
        size="md"
      >
        {viewEntries.length === 0 ? (
          <div className="py-4 text-center">
            <p className="text-sm text-gray-500 dark:text-gray-400">No bookings left on this date.</p>
            <div className="mt-4 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = viewDate
                  setViewDate(null)
                  openAddForm(target)
                }}
                className="btn-primary"
              >
                <PlusIcon width={15} height={15} /> Add Booking
              </button>
              <button type="button" onClick={() => setViewDate(null)} className="btn-secondary">
                Close
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-3">
              {viewEntries.map((entry) => (
                <div
                  key={`${entry.source}-${entry.id}`}
                  className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 dark:border-rose-800/50 dark:bg-rose-950/20"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <HeartIcon width={16} height={16} className="text-red-500" />
                      <span className={`badge ${bookingTypeBadge(entry.bookingType)}`}>
                        {entry.bookingType}
                      </span>
                      {entry.source === 'quotation' && (
                        <span className="badge bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300">
                          Approved Quotation{entry.quotationLabel ? ` · ${entry.quotationLabel}` : ''}
                        </span>
                      )}
                    </div>

                    {entry.source === 'booking' ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditForm(entry)}
                          title="Edit booking"
                          className="rounded-lg p-1.5 text-gray-500 transition hover:bg-white hover:text-brand-600 dark:text-gray-400 dark:hover:bg-gray-800"
                        >
                          <EditIcon width={15} height={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(entry)}
                          title="Delete booking"
                          className="rounded-lg p-1.5 text-gray-500 transition hover:bg-white hover:text-red-600 dark:text-gray-400 dark:hover:bg-gray-800"
                        >
                          <TrashIcon width={15} height={15} />
                        </button>
                      </div>
                    ) : (
                      <Link
                        to={`/quotations/${entry.quotationId}`}
                        className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                      >
                        View Quotation →
                      </Link>
                    )}
                  </div>

                  <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-gray-800 dark:text-gray-100">
                    {entry.description}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-3 dark:border-gray-700">
              <button
                type="button"
                onClick={() => openAddForm(viewDate)}
                className="btn-secondary !py-1.5 !text-xs"
              >
                <PlusIcon width={14} height={14} /> Add another booking on this date
              </button>
              <button type="button" onClick={() => setViewDate(null)} className="btn-primary !py-1.5 !text-xs">
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Booking Modal */}
      <Modal
        open={formOpen}
        onClose={() => !saving && setFormOpen(false)}
        title={editingId ? 'Edit Booking' : 'Add Booking'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label" htmlFor="booking-date-input">
              Booking Date
            </label>
            <input
              id="booking-date-input"
              type="date"
              className="input"
              value={form.booking_date}
              onChange={(e) => setForm((f) => ({ ...f, booking_date: e.target.value }))}
              required
            />
            <DoubleBookingWarning entries={conflictingEntries} className="mt-2" />
          </div>

          <div>
            <span className="label">Booking Type</span>
            <div className="flex flex-wrap gap-2">
              {BOOKING_TYPES.map((type) => {
                const active = form.booking_type === type
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, booking_type: type }))}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${active
                        ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                        : 'border-gray-200 bg-white text-gray-600 hover:border-brand-300 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300'
                      }`}
                  >
                    {type}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className="label" htmlFor="booking-description-input">
              Description
            </label>
            <textarea
              id="booking-description-input"
              rows={4}
              className="input"
              placeholder={
                form.booking_type === 'With Another Photographer'
                  ? "e.g. Shooting with Rahul Studio for their client's wedding at Pune, 8 AM"
                  : 'e.g. My own client booking — Priya & Amit wedding at Grand Hyatt'
              }
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              required
            />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Note whether this is your own client booking or an event you are shooting with another photographer.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-gray-200 pt-3 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="btn-secondary"
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving && <Spinner size={14} />}
              {editingId ? 'Save Changes' : 'Save Booking'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
