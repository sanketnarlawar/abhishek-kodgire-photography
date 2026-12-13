export default function DoubleBookingWarning({ entries = [], className = '' }) {
  if (!entries || entries.length === 0) return null

  const count = entries.length
  const preview = entries.slice(0, 2)
  const extra = count - preview.length

  return (
    <div
      role="status"
      className={`rounded-lg border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200 ${className}`}
    >
      <p className="font-semibold">
        ⚠ You already have {count} {count === 1 ? 'booking' : 'bookings'} on this date
      </p>
      <ul className="mt-1 space-y-0.5 text-[11px] text-amber-700 dark:text-amber-300/90">
        {preview.map((entry, idx) => (
          <li key={entry.id || idx} className="truncate">
            <span className="font-medium">{entry.bookingType || 'Booking'}:</span>{' '}
            {entry.description}
          </li>
        ))}
        {extra > 0 && <li>+{extra} more on this date</li>}
      </ul>
    </div>
  )
}
