// Completed-task log: turns raw Activities tasks into structured log entries
// (dates, on-time/late outcome, time taken) and offers the filtering,
// grouping and summary figures the Task log page shows. Pure functions only,
// so the same rules can be reused by the production API adapter.

const DAY = 86400000

export const LOG_OUTCOMES = {
  onTime: { id: 'on-time', label: 'On time', tone: 'positive' },
  late: { id: 'late', label: 'Late', tone: 'negative' },
  unknown: { id: 'unknown', label: 'Completion date not recorded', tone: 'neutral' },
}

export const LOG_PERIODS = [
  { id: 'all', label: 'All time' },
  { id: '30d', label: 'Last 30 days' },
  { id: '90d', label: 'Last 90 days' },
  { id: 'year', label: 'This year' },
]

export const LOG_GROUPINGS = [
  { id: 'month', label: 'Month completed' },
  { id: 'department', label: 'Department' },
  { id: 'none', label: 'No grouping' },
]

const PRIORITY_RANK = { Critical: 0, High: 1, Medium: 2, Low: 3 }

const validTime = (value) => (Number.isFinite(value) && value > 0 ? value : null)

// Calendar-day number in local time, so a task due on the 12th and finished
// late on the 12th still counts as on time.
function dayNumber(timestamp) {
  const date = new Date(timestamp)
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY)
}

export function toLogEntry(task, { departmentName, projectTitle, nameFor = (id) => id } = {}) {
  const completedAt = validTime(task.completedAt)
  const startedAt = validTime(task.startedAt)
  const createdAt = validTime(task.createdAt)
  const due = validTime(task.due)
  let outcome = LOG_OUTCOMES.unknown.id
  let daysLate = 0
  if (completedAt && due) {
    daysLate = Math.max(0, dayNumber(completedAt) - dayNumber(due))
    outcome = daysLate > 0 ? LOG_OUTCOMES.late.id : LOG_OUTCOMES.onTime.id
  }
  const workStart = startedAt ?? createdAt
  const daysTaken = completedAt && workStart ? Math.max(0, dayNumber(completedAt) - dayNumber(workStart)) : null
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? '',
    departmentId: task.departmentId ?? null,
    departmentName: departmentName ?? task.departmentName ?? '',
    priority: task.priority ?? 'Low',
    category: task.category ?? '',
    affectedDepartment: task.affectedDepartment ?? '',
    projectTitle: projectTitle ?? '',
    attachments: task.attachments ?? [],
    createdAt,
    createdBy: task.createdBy ? nameFor(task.createdBy) : '',
    startedAt,
    due,
    completedAt,
    completedBy: task.completedBy ? nameFor(task.completedBy) : '',
    outcome,
    daysLate,
    daysTaken,
    // Kept on the entry so a reviewer rating can be shown later without
    // reshaping the log.
    rating: task.rating ?? null,
  }
}

export function buildTaskLog(tasks, options = {}) {
  const { departmentNames = {}, projectTitles = {}, nameFor } = options
  return tasks
    .filter((task) => task.status === 'Done')
    .map((task) => toLogEntry(task, {
      departmentName: task.departmentName ?? departmentNames[task.departmentId],
      projectTitle: task.projectId ? projectTitles[task.projectId] ?? 'Unavailable' : '',
      nameFor,
    }))
    .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0) || (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9))
}

function periodStart(period, now) {
  if (period === '30d') return now - 30 * DAY
  if (period === '90d') return now - 90 * DAY
  if (period === 'year') return new Date(new Date(now).getFullYear(), 0, 1).getTime()
  return null
}

export function filterTaskLog(entries, { search = '', departmentId = '', outcome = '', priority = '', period = 'all' } = {}, now = Date.now()) {
  const needle = search.trim().toLowerCase()
  const since = periodStart(period, now)
  return entries.filter((entry) => {
    if (departmentId && entry.departmentId !== departmentId) return false
    if (outcome && entry.outcome !== outcome) return false
    if (priority && entry.priority !== priority) return false
    if (since !== null && !(entry.completedAt && entry.completedAt >= since)) return false
    if (needle && ![entry.title, entry.description, entry.projectTitle, entry.category, entry.departmentName].some((text) => text?.toLowerCase().includes(needle))) return false
    return true
  })
}

export function summarizeTaskLog(entries) {
  const onTime = entries.filter((entry) => entry.outcome === LOG_OUTCOMES.onTime.id).length
  const lateEntries = entries.filter((entry) => entry.outcome === LOG_OUTCOMES.late.id)
  const late = lateEntries.length
  const timed = entries.filter((entry) => entry.daysTaken !== null)
  const average = (list, field) => (list.length ? Math.round(list.reduce((sum, entry) => sum + entry[field], 0) / list.length * 10) / 10 : null)
  return {
    total: entries.length,
    onTime,
    late,
    unknown: entries.length - onTime - late,
    onTimeRate: onTime + late ? Math.round(onTime / (onTime + late) * 100) : null,
    averageDaysLate: average(lateEntries, 'daysLate'),
    averageDaysTaken: average(timed, 'daysTaken'),
  }
}

function monthKey(timestamp) {
  const date = new Date(timestamp)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function groupTaskLog(entries, grouping = 'month') {
  if (grouping === 'none') return [{ key: 'all', label: 'All completed tasks', entries, summary: summarizeTaskLog(entries) }]
  const groups = new Map()
  for (const entry of entries) {
    let key
    let label
    if (grouping === 'department') {
      key = entry.departmentId || entry.departmentName || 'unassigned'
      label = entry.departmentName || 'Unassigned department'
    } else if (entry.completedAt) {
      key = monthKey(entry.completedAt)
      label = new Date(entry.completedAt).toLocaleDateString([], { month: 'long', year: 'numeric' })
    } else {
      key = 'unrecorded'
      label = 'Completion date not recorded'
    }
    if (!groups.has(key)) groups.set(key, { key, label, entries: [] })
    groups.get(key).entries.push(entry)
  }
  const list = [...groups.values()].map((group) => ({ ...group, summary: summarizeTaskLog(group.entries) }))
  if (grouping === 'department') return list.sort((a, b) => a.label.localeCompare(b.label))
  // Newest month first; tasks without a completion date last.
  return list.sort((a, b) => (a.key === 'unrecorded') - (b.key === 'unrecorded') || b.key.localeCompare(a.key))
}

const csvCell = (value) => {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\n]/.test(text) || /^[=+\-@]/.test(text) ? `"${text.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : text
}

const isoDate = (timestamp) => {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function taskLogToCsv(entries) {
  const header = ['Task', 'Department', 'Priority', 'Category', 'Project', 'Logged by', 'Started', 'Due', 'Completed', 'Completed by', 'Outcome', 'Days late', 'Days taken']
  const outcomeLabel = (id) => Object.values(LOG_OUTCOMES).find((outcome) => outcome.id === id)?.label ?? id
  const rows = entries.map((entry) => [
    entry.title, entry.departmentName, entry.priority, entry.category, entry.projectTitle, entry.createdBy,
    isoDate(entry.startedAt), isoDate(entry.due), isoDate(entry.completedAt), entry.completedBy,
    outcomeLabel(entry.outcome), entry.outcome === LOG_OUTCOMES.late.id ? entry.daysLate : '', entry.daysTaken ?? '',
  ])
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n')
}
