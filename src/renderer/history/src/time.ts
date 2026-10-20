const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const WEEK = 7 * DAY
const MONTH = 30 * DAY
const YEAR = 365 * DAY

/** DateTools-style relative time ("Now", "5 minutes ago", …). */
export function timeAgo(timestamp: number, now = Date.now()): string {
  const diff = Math.max(0, now - timestamp)
  if (diff < 10_000) return 'Now'
  if (diff < MINUTE) return `${Math.floor(diff / 1000)} seconds ago`
  if (diff < HOUR) {
    const n = Math.floor(diff / MINUTE)
    return n === 1 ? '1 minute ago' : `${n} minutes ago`
  }
  if (diff < DAY) {
    const n = Math.floor(diff / HOUR)
    return n === 1 ? '1 hour ago' : `${n} hours ago`
  }
  if (diff < WEEK) {
    const n = Math.floor(diff / DAY)
    return n === 1 ? '1 day ago' : `${n} days ago`
  }
  if (diff < MONTH) {
    const n = Math.floor(diff / WEEK)
    return n === 1 ? '1 week ago' : `${n} weeks ago`
  }
  if (diff < YEAR) {
    const n = Math.floor(diff / MONTH)
    return n === 1 ? '1 month ago' : `${n} months ago`
  }
  const n = Math.floor(diff / YEAR)
  return n === 1 ? '1 year ago' : `${n} years ago`
}

export function dayLabel(timestamp: number, now = Date.now()): string {
  const date = new Date(timestamp)
  const today = new Date(now)
  const startOfDay = (d: Date): number => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const dayDiff = Math.round((startOfDay(today) - startOfDay(date)) / DAY)
  if (dayDiff === 0) return 'Today'
  if (dayDiff === 1) return 'Yesterday'
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}
