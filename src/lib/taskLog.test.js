import assert from 'node:assert/strict'
import test from 'node:test'
import { buildTaskLog, filterTaskLog, groupTaskLog, summarizeTaskLog, taskLogToCsv } from './taskLog.js'
import { addTask, listTasks, setTaskStatus } from './departmentTasks.js'

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime()

const tasks = [
  { id: 'a', title: 'Replace router', status: 'Done', priority: 'High', departmentId: 'ict', createdAt: at(2026, 11, 1), startedAt: at(2026, 11, 2), due: at(2026, 11, 10), completedAt: at(2026, 11, 10, 17), createdBy: 'ict_head', completedBy: 'ict_staff', projectId: 'p1' },
  { id: 'b', title: 'Fix payroll export', status: 'Done', priority: 'Critical', departmentId: 'finance', createdAt: at(2026, 11, 3), due: at(2026, 11, 5), completedAt: at(2026, 11, 8) },
  { id: 'c', title: 'Old finished task', status: 'Done', priority: 'Low', departmentId: 'ict', due: at(2026, 9, 1) },
  { id: 'd', title: 'Still open', status: 'In progress', priority: 'Low', departmentId: 'ict', due: at(2026, 12, 1) },
  { id: 'e', title: 'Audit backups', status: 'Done', priority: 'Medium', departmentId: 'ict', createdAt: at(2026, 12, 1), due: at(2026, 12, 20), completedAt: at(2026, 12, 3) },
]
const options = { departmentNames: { ict: 'ICT', finance: 'Finance' }, projectTitles: { p1: 'Network upgrade' }, nameFor: (id) => `Name of ${id}` }

test('log keeps only Done tasks and works out on time, late and unknown', () => {
  const log = buildTaskLog(tasks, options)
  assert.deepEqual(log.map((entry) => entry.id), ['e', 'a', 'b', 'c'])
  const byId = Object.fromEntries(log.map((entry) => [entry.id, entry]))
  assert.equal(byId.a.outcome, 'on-time', 'finished late on the due day still counts as on time')
  assert.equal(byId.a.daysTaken, 8)
  assert.equal(byId.a.projectTitle, 'Network upgrade')
  assert.equal(byId.a.createdBy, 'Name of ict_head')
  assert.equal(byId.a.completedBy, 'Name of ict_staff')
  assert.equal(byId.b.outcome, 'late')
  assert.equal(byId.b.daysLate, 3)
  assert.equal(byId.b.daysTaken, 5, 'falls back to the logged date when no start was recorded')
  assert.equal(byId.c.outcome, 'unknown')
  assert.equal(byId.c.daysTaken, null)
})

test('summary, filters and grouping', () => {
  const log = buildTaskLog(tasks, options)
  assert.deepEqual(summarizeTaskLog(log), { total: 4, onTime: 2, late: 1, unknown: 1, onTimeRate: 67, averageDaysLate: 3, averageDaysTaken: 5 })
  assert.deepEqual(filterTaskLog(log, { outcome: 'late' }).map((entry) => entry.id), ['b'])
  assert.deepEqual(filterTaskLog(log, { departmentId: 'finance' }).map((entry) => entry.id), ['b'])
  assert.deepEqual(filterTaskLog(log, { search: 'network' }).map((entry) => entry.id), ['a'])
  assert.deepEqual(filterTaskLog(log, { period: '30d' }, at(2026, 12, 14)).map((entry) => entry.id), ['e'])
  assert.deepEqual(groupTaskLog(log, 'month').map((group) => [group.key, group.entries.length]), [['2026-12', 1], ['2026-11', 2], ['unrecorded', 1]])
  assert.deepEqual(groupTaskLog(log, 'department').map((group) => group.label), ['Finance', 'ICT'])
})

test('CSV export has one row per task and neutralises formula cells', () => {
  const log = buildTaskLog([...tasks, { id: 'f', title: '=HYPERLINK("x")', status: 'Done', due: at(2026, 12, 1), completedAt: at(2026, 12, 1) }], options)
  const lines = taskLogToCsv(log).split('\n')
  assert.equal(lines.length, 6)
  assert.match(lines[0], /^Task,Department,Priority/)
  assert.ok(lines.some((line) => line.startsWith(`"'=HYPERLINK(""x"")"`)))
})

test('status changes record start and completion times for the log', () => {
  const previousStorage = globalThis.localStorage
  const previousWindow = globalThis.window
  const records = new Map()
  globalThis.localStorage = { getItem: (key) => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) }
  globalThis.window = { dispatchEvent: () => {} }
  try {
    const user = { id: 'ict_staff', role: 'Staff', departmentId: 'ict' }
    addTask(user, { title: 'Printer offline', affectedDepartment: 'Finance', category: 'Network' })
    const id = listTasks(user)[0].id
    setTaskStatus(user, id, 'In progress')
    const started = listTasks(user)[0].startedAt
    assert.ok(started > 0)
    setTaskStatus(user, id, 'Done')
    let task = listTasks(user)[0]
    assert.ok(task.completedAt >= started)
    assert.equal(task.completedBy, 'ict_staff')
    setTaskStatus(user, id, 'In progress')
    task = listTasks(user)[0]
    assert.equal(task.completedAt, undefined, 'reopening clears the completion')
    assert.equal(task.startedAt, started, 'first start time is kept')
  } finally {
    globalThis.localStorage = previousStorage
    globalThis.window = previousWindow
  }
})
