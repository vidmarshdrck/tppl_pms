import { Fragment, useMemo, useState } from 'react'
import { CalendarCheck2, ChevronDown, ChevronRight, Clock3, Download, ListChecks, Search, TimerOff } from 'lucide-react'
import { Card, CardContent } from './Card.jsx'
import { StatusBadge } from './StatusBadge.jsx'
import { AttachmentList } from './Attachments.jsx'
import { LOG_GROUPINGS, LOG_OUTCOMES, LOG_PERIODS, filterTaskLog, groupTaskLog, summarizeTaskLog, taskLogToCsv } from '../../lib/taskLog.js'

const PRIORITY_TONE = { Low: 'neutral', Medium: 'caution', High: 'warning', Critical: 'negative' }
const PRIORITIES = ['Critical', 'High', 'Medium', 'Low']
const FIELD = 'min-h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 outline-none focus-visible:border-[#B42318] focus-visible:ring-2 focus-visible:ring-[#B42318]/15'

const formatDate = (timestamp) => (timestamp ? new Date(timestamp).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }) : '—')
const formatDateTime = (timestamp) => (timestamp ? new Date(timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Not recorded')
const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

function OutcomeBadge({ entry }) {
  if (entry.outcome === LOG_OUTCOMES.late.id) return <StatusBadge tone="negative" label={`Late by ${plural(entry.daysLate, 'day')}`} />
  if (entry.outcome === LOG_OUTCOMES.onTime.id) return <StatusBadge tone="positive" label="On time" />
  return <StatusBadge tone="neutral" label="Not recorded" />
}

function SummaryTile({ icon: Icon, label, value, detail, tone = 'text-slate-900' }) {
  return <Card><CardContent className="pt-4">
    <div className="flex items-center gap-2 text-xs font-medium text-slate-500"><Icon size={14} aria-hidden="true" />{label}</div>
    <div className={`mt-1 text-2xl font-black tabular-nums ${tone}`}>{value}</div>
    {detail && <div className="mt-0.5 text-xs text-slate-500">{detail}</div>}
  </CardContent></Card>
}

function Timeline({ entry }) {
  const steps = [
    ['Logged', entry.createdAt],
    ['Started', entry.startedAt],
    ['Due', entry.due],
    ['Completed', entry.completedAt],
  ]
  return <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Task timeline">
    {steps.map(([label, time]) => <li key={label} className="border-l-2 border-slate-200 pl-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-sm text-slate-800">{label === 'Due' ? formatDate(time) : formatDateTime(time)}</div>
    </li>)}
  </ol>
}

function EntryDetails({ entry }) {
  const facts = [
    ['Logged by', entry.createdBy || '—'],
    ['Marked done by', entry.completedBy || '—'],
    ['Time taken', entry.daysTaken === null ? '—' : entry.daysTaken === 0 ? 'Same day' : plural(entry.daysTaken, 'day')],
    ['Issue', entry.affectedDepartment && entry.category ? `${entry.affectedDepartment} · ${entry.category}` : '—'],
    ['Project', entry.projectTitle || '—'],
  ]
  return <div className="space-y-4">
    {entry.description && <p className="text-sm text-slate-600">{entry.description}</p>}
    <Timeline entry={entry} />
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3 lg:grid-cols-5">
      {facts.map(([label, value]) => <div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd className="font-medium text-slate-800">{value}</dd></div>)}
    </dl>
    <AttachmentList files={entry.attachments} />
  </div>
}

function GroupHeading({ group }) {
  const { total, onTime, late, onTimeRate } = group.summary
  return <div className="flex flex-wrap items-baseline justify-between gap-2">
    <h3 className="text-sm font-semibold text-slate-900">{group.label}</h3>
    <span className="text-xs text-slate-500">{plural(total, 'task')} · {onTime} on time · {late} late{onTimeRate !== null && ` · ${onTimeRate}% on time`}</span>
  </div>
}

// Structured view of completed tasks: summary figures, filters, grouping,
// a table on wide screens and labelled cards on phones. `renderRating`
// is an optional slot for a reviewer rating column.
export default function CompletedTaskLog({ entries, departments = [], showDepartment = false, renderRating = null, exportName = 'task-log' }) {
  const [filters, setFilters] = useState({ search: '', departmentId: '', outcome: '', priority: '', period: 'all' })
  const [grouping, setGrouping] = useState('month')
  const [openId, setOpenId] = useState(null)
  const update = (field) => (event) => setFilters((current) => ({ ...current, [field]: event.target.value }))

  const filtered = useMemo(() => filterTaskLog(entries, filters), [entries, filters])
  const groups = useMemo(() => groupTaskLog(filtered, grouping), [filtered, grouping])
  const summary = useMemo(() => summarizeTaskLog(filtered), [filtered])
  const filtersActive = Boolean(filters.search || filters.departmentId || filters.outcome || filters.priority || filters.period !== 'all')
  const columnCount = 7 + (showDepartment ? 1 : 0) + (renderRating ? 1 : 0)

  function downloadCsv() {
    const blob = new Blob([taskLogToCsv(filtered)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${exportName}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  if (entries.length === 0) {
    return <Card><CardContent className="py-10 text-center">
      <ListChecks className="mx-auto text-slate-300" size={28} aria-hidden="true" />
      <p className="mt-2 text-sm font-medium text-slate-700">No completed tasks yet</p>
      <p className="mt-1 text-xs text-slate-500">Tasks appear here once their status is set to Done.</p>
    </CardContent></Card>
  }

  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <SummaryTile icon={ListChecks} label="Completed" value={summary.total} detail={filtersActive ? `of ${entries.length} in the log` : 'All tasks marked Done'} />
      <SummaryTile icon={CalendarCheck2} label="Finished on time" value={summary.onTimeRate === null ? '—' : `${summary.onTimeRate}%`} detail={`${plural(summary.onTime, 'task')} by the due date`} tone="text-[var(--positive)]" />
      <SummaryTile icon={TimerOff} label="Finished late" value={summary.late} detail={summary.averageDaysLate === null ? 'None past due' : `Average ${summary.averageDaysLate} days past due`} tone={summary.late ? 'text-[var(--negative)]' : 'text-slate-900'} />
      <SummaryTile icon={Clock3} label="Average time taken" value={summary.averageDaysTaken === null ? '—' : `${summary.averageDaysTaken} d`} detail="From start (or logging) to Done" />
    </div>

    <Card><CardContent className="pt-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <label className="relative lg:col-span-2"><span className="sr-only">Search completed tasks</span>
          <Search size={15} className="pointer-events-none absolute left-2.5 top-3 text-slate-400" aria-hidden="true" />
          <input type="search" value={filters.search} onChange={update('search')} placeholder="Search task, project or issue" className={`${FIELD} pl-8`} />
        </label>
        {showDepartment && <label><span className="sr-only">Department</span><select value={filters.departmentId} onChange={update('departmentId')} className={FIELD}><option value="">All departments</option>{departments.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></label>}
        <label><span className="sr-only">Outcome</span><select value={filters.outcome} onChange={update('outcome')} className={FIELD}><option value="">Any outcome</option>{Object.values(LOG_OUTCOMES).map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label><span className="sr-only">Priority</span><select value={filters.priority} onChange={update('priority')} className={FIELD}><option value="">Any priority</option>{PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}</select></label>
        <label><span className="sr-only">Completed in</span><select value={filters.period} onChange={update('period')} className={FIELD}>{LOG_PERIODS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</select></label>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <label className="flex items-center gap-2">Group by
          <select value={grouping} onChange={(event) => setGrouping(event.target.value)} className="min-h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-700">{LOG_GROUPINGS.filter(({ id }) => showDepartment || id !== 'department').map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</select>
        </label>
        <div className="flex items-center gap-2">
          {filtersActive && <button type="button" onClick={() => setFilters({ search: '', departmentId: '', outcome: '', priority: '', period: 'all' })} className="min-h-9 rounded-lg px-3 font-semibold text-slate-600 hover:bg-slate-100">Clear filters</button>}
          <button type="button" onClick={downloadCsv} disabled={!filtered.length} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"><Download size={14} aria-hidden="true" />Export CSV</button>
        </div>
      </div>
    </CardContent></Card>

    {filtered.length === 0 && <Card><CardContent className="py-8 text-center text-sm text-slate-500">No completed tasks match these filters.</CardContent></Card>}

    {groups.filter((group) => group.entries.length).map((group) => <section key={group.key} className="space-y-2" aria-label={group.label}>
      {grouping !== 'none' && <GroupHeading group={group} />}

      {/* Wide screens: table */}
      <Card className="hidden overflow-hidden md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="w-8 px-3 py-2"><span className="sr-only">Details</span></th>
              <th scope="col" className="px-3 py-2">Task</th>
              {showDepartment && <th scope="col" className="px-3 py-2">Department</th>}
              <th scope="col" className="px-3 py-2">Priority</th>
              <th scope="col" className="px-3 py-2">Started</th>
              <th scope="col" className="px-3 py-2">Due</th>
              <th scope="col" className="px-3 py-2">Completed</th>
              <th scope="col" className="px-3 py-2">Outcome</th>
              {renderRating && <th scope="col" className="px-3 py-2">Rating</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {group.entries.map((entry) => {
              const open = openId === entry.id
              return <Fragment key={entry.id}>
                <tr className={`cursor-pointer hover:bg-slate-50 ${open ? 'bg-slate-50' : ''}`} onClick={() => setOpenId(open ? null : entry.id)}>
                  <td className="px-3 py-3 align-top"><button type="button" aria-expanded={open} aria-label={`${open ? 'Hide' : 'Show'} details for ${entry.title}`} onClick={(event) => { event.stopPropagation(); setOpenId(open ? null : entry.id) }} className="rounded p-0.5 text-slate-500 hover:bg-slate-200">{open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</button></td>
                  <td className="px-3 py-3 align-top">
                    <div className="font-medium text-slate-900">{entry.title}</div>
                    <div className="mt-0.5 text-xs text-slate-500">{[entry.projectTitle && `Project: ${entry.projectTitle}`, entry.category].filter(Boolean).join(' · ') || 'No project'}</div>
                  </td>
                  {showDepartment && <td className="px-3 py-3 align-top text-slate-700">{entry.departmentName}</td>}
                  <td className="px-3 py-3 align-top"><StatusBadge tone={PRIORITY_TONE[entry.priority]} label={entry.priority} /></td>
                  <td className="whitespace-nowrap px-3 py-3 align-top tabular-nums text-slate-700">{formatDate(entry.startedAt)}</td>
                  <td className="whitespace-nowrap px-3 py-3 align-top tabular-nums text-slate-700">{formatDate(entry.due)}</td>
                  <td className="whitespace-nowrap px-3 py-3 align-top tabular-nums text-slate-900">{formatDate(entry.completedAt)}</td>
                  <td className="px-3 py-3 align-top"><OutcomeBadge entry={entry} /></td>
                  {renderRating && <td className="px-3 py-3 align-top">{renderRating(entry)}</td>}
                </tr>
                {open && <tr className="bg-slate-50"><td /><td colSpan={columnCount - 1} className="px-3 pb-4 pt-1"><EntryDetails entry={entry} /></td></tr>}
              </Fragment>
            })}
          </tbody>
        </table>
      </Card>

      {/* Phones: labelled cards */}
      <div className="space-y-2 md:hidden">
        {group.entries.map((entry) => {
          const open = openId === entry.id
          return <Card key={entry.id}><CardContent className="pt-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><div className="font-medium text-slate-900">{entry.title}</div>{showDepartment && <div className="text-xs text-slate-500">{entry.departmentName}</div>}</div>
              <OutcomeBadge entry={entry} />
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div><dt className="text-slate-500">Started</dt><dd className="font-medium text-slate-800">{formatDate(entry.startedAt)}</dd></div>
              <div><dt className="text-slate-500">Due</dt><dd className="font-medium text-slate-800">{formatDate(entry.due)}</dd></div>
              <div><dt className="text-slate-500">Completed</dt><dd className="font-medium text-slate-800">{formatDate(entry.completedAt)}</dd></div>
            </dl>
            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2"><StatusBadge tone={PRIORITY_TONE[entry.priority]} label={entry.priority} />{renderRating && renderRating(entry)}</div>
              <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : entry.id)} className="min-h-9 rounded-lg px-2 text-xs font-semibold text-[#B42318] hover:bg-slate-50">{open ? 'Hide details' : 'Details'}</button>
            </div>
            {open && <div className="mt-3 border-t border-slate-100 pt-3"><EntryDetails entry={entry} /></div>}
          </CardContent></Card>
        })}
      </div>
    </section>)}
  </div>
}
