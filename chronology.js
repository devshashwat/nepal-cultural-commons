// Periods are navigation stops. Keep the manuscript folios (1119) and census
// tables (2021) reachable without scrolling through them to get to a later year.
const periods = [
  [0, 'bce', 'BCE'],
  [878, '1-878', '1–878 CE'],
  [1118, '879-1118', '879–1118'],
  [1119, '1119', '1119'],
  [1481, '1120-1481', '1120–1481'],
  [1767, '1482-1767', '1482–1767'],
  [1899, '1768-1899', '1768–1899'],
  [1949, '1900-1949', '1900–1949'],
  ...[1950,1960,1970,1980,1990,2000,2010].map(y => [y + 9, y + 's', y + 's']),
  [2020, '2020', '2020'],
  [2021, '2021', '2021'],
  [Infinity, '2022-on', '2022 onward'],
]

// Dates belong to the record or edition. Never infer them from title words,
// illustration credits, service checks, dataset modifications or founding myths.
export function dateLabel(x) {
  const label = String(x.date ?? '').trim()
  if (!label || /^(?:undated\b|not given$|online$|0$)/i.test(label)) return ''
  if (x.area) return label + ' census'
  return label
}

function yearOf(x, label) {
  if (!label) return null
  // The curated date may be a century, with a separate editorial sorting year.
  if (Number.isInteger(x.r?.year) && x.r.year !== 0) return x.r.year
  const bce = /\bBCE?\b/i.test(label)
  const century = /\b(?:(early|late)\s+)?(\d{1,2})(?:st|nd|rd|th)\b/i.exec(label)
  if (century && /\bcentur(?:y|ies)\b|\bcenutry\b|\bc\./i.test(label)) {
    // Use the midpoint of the named half (or whole) century for ordering only.
    const midpoint = (Number(century[2]) * 100 - 50) * (bce ? -1 : 1)
    const part = century[1]?.toLowerCase()
    return midpoint + (part === 'early' ? -25 : part === 'late' ? 25 : 0)
  }
  // Use the first stated year for catalogue ranges. A modern Bikram Sambat
  // year starts in April of BS − 57 and runs into the next Gregorian year.
  const first = /\b(\d{3,4})(?:s\b|\b)/i.exec(label) || /^(\d{1,2})\s*(?:BCE?|CE)$/i.exec(label)
  if (!first) return null
  const year = Number(first[1])
  if (/\bBS\b/i.test(label)) return year - 57
  // e.g. "pre-1970s" sorts against the last possible year, before 1970.
  if (/^pre-/i.test(label)) return year - 1
  return bce ? -year : year
}

const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
function withinYear(label) {
  const match = /\b(?:(\d{1,2}) )?([a-z]{3})[a-z]*\b(?: (\d{1,2})\b)?/ig
  for (const [,before,name,after] of label.matchAll(match)) {
    const month = months.indexOf(name.toLowerCase())
    if (month !== -1) return (month + 1) * 32 + Number(before || after || 0)
  }
  return 0
}

// A year-only date gives no order relative to a particular month. Interleave
// those rows by collection while keeping all month/day records in calendar order.
function appendYear(output, records) {
  const queues = new Map()
  for (const record of records) {
    const key = record.day ? 'calendar' : record.row.type
    if (!queues.has(key)) queues.set(key, [])
    queues.get(key).push(record)
  }
  queues.get('calendar')?.sort((a,b) => a.day - b.day)
  for (let i = 0; queues.size; i++) {
    for (const [key, queue] of queues) {
      output.push(queue[i].row)
      if (i + 1 === queue.length) queues.delete(key)
    }
  }
}

export function chronology(rows) {
  const seen = new Set()
  const years = new Map()
  for (const row of rows) {
    // A recording and the entry it plays from share a single destination.
    if (seen.has(row.href)) continue
    seen.add(row.href)
    const label = dateLabel(row)
    const year = yearOf(row,label)
    if (!years.has(year)) years.set(year, [])
    years.get(year).push({row, day:year === null ? 0 : withinYear(label)})
  }
  const groups = []
  const ordered = [...years.keys()].filter(year => year !== null).sort((a,b) => a-b)
  for (const year of ordered) {
    const [,id,label] = periods.find(([end]) => end >= year)
    if (groups.at(-1)?.id !== id) groups.push({id, label, rows:[]})
    appendYear(groups.at(-1).rows, years.get(year))
  }
  if (years.has(null)) {
    const group = {id:'undated', label:'Undated', rows:[]}
    appendYear(group.rows, years.get(null))
    groups.push(group)
  }
  return groups
}
