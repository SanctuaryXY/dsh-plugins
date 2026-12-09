/**
 * Which look `/xiaoke auto` shows at a given moment: one slot per part of the
 * day, filled by season, and varied by day so the same slot is not always the
 * same picture. Northern-hemisphere seasons. Ported from the original
 * hooks/schedule.ts; the algorithm is unchanged.
 */

export const SLOT_NAMES = {
  morning: '清晨',
  day: '白天',
  dusk: '黄昏',
  evening: '夜晚',
  late: '深夜',
}

export function localMoment(ms, offsetMinutes) {
  const local = new Date(ms + offsetMinutes * 60_000)

  return {
    hour: local.getUTCHours(),
    minute: local.getUTCMinutes(),
    month: local.getUTCMonth() + 1,
    date: local.getUTCDate(),
    dayNumber: Math.floor((ms + offsetMinutes * 60_000) / 86_400_000),
  }
}

export function slotOf(hour) {
  if (hour >= 5 && hour < 9) return 'morning'
  if (hour >= 9 && hour < 16) return 'day'
  if (hour >= 16 && hour < 19) return 'dusk'
  if (hour >= 19 && hour < 23) return 'evening'

  return 'late'
}

function isHolidays(moment) {
  return (moment.month === 12 && moment.date >= 20) || (moment.month === 1 && moment.date <= 6)
}

function seasonOf(month) {
  if (month >= 3 && month <= 5) return 'spring'
  if (month >= 6 && month <= 8) return 'summer'
  if (month >= 9 && month <= 11) return 'autumn'

  return 'winter'
}

const pick = (list, day) => list[((day % list.length) + list.length) % list.length]

/** Candidate looks for a moment, best first; the caller takes the first one it has. */
export function candidates(moment) {
  const slot = slotOf(moment.hour)
  const season = seasonOf(moment.month)
  // The day of a late-night slot is the evening it began on.
  const day = slot === 'late' && moment.hour < 5 ? moment.dayNumber - 1 : moment.dayNumber

  switch (slot) {
    case 'morning':
      return ['morning', 'afternoon']
    case 'day': {
      const seasonal = { spring: 'spring', summer: undefined, autumn: 'autumn', winter: 'snow' }[season]
      const everyday = pick(['afternoon', 'cafe', 'rain'], Math.floor(day / 2))
      const first = seasonal !== undefined && day % 2 === 0 ? seasonal : everyday

      return [first, everyday, 'afternoon']
    }
    case 'dusk':
      return ['dusk', 'afternoon']
    case 'evening':
      if (isHolidays(moment)) return ['holiday', 'night']
      if (season === 'summer' && day % 2 === 0) return ['festival', 'night']

      return ['night']
    case 'late':
      return [pick(['code', 'detective'], day), 'code']
    default:
      return ['afternoon']
  }
}

export function autoLookId(moment, has) {
  return candidates(moment).find(has) ?? 'afternoon'
}

/** "+8", "-5", "+5:30", "UTC+8" -> minutes east of UTC. */
export function parseOffset(text) {
  const match = /^(?:utc|gmt)?([+-])(\d{1,2})(?::?(\d{2}))?$/i.exec(String(text).trim())
  if (match === null) return undefined
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0)
  if (minutes > 14 * 60) return undefined

  return match[1] === '-' ? -minutes : minutes
}

export function formatOffset(minutes) {
  const sign = minutes < 0 ? '-' : '+'
  const abs = Math.abs(minutes)
  const mm = abs % 60

  return `UTC${sign}${Math.floor(abs / 60)}${mm === 0 ? '' : `:${String(mm).padStart(2, '0')}`}`
}
