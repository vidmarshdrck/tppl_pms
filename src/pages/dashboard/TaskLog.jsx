import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../auth/AuthContext.jsx'
import { getDemoUserById } from '../../auth/demoAuth.js'
import { InlineMessage } from '../../components/ui/InlineMessage.jsx'
import CompletedTaskLog from '../../components/ui/CompletedTaskLog.jsx'
import { departments } from '../../data/scorecardData.js'
import { getUserProfile } from '../../lib/userProfiles.js'
import { buildTaskLog } from '../../lib/taskLog.js'
import { listCompanyProjects, listCompanyTasks, listDepartmentProjects, listTasks, subscribeToTasks } from '../../lib/departmentTasks.js'

const nameFor = (id) => getUserProfile(id).displayName || getDemoUserById(id)?.name || id
const departmentNames = Object.fromEntries(departments.map(({ id, name }) => [id, name]))

// Task log: completed Activities tasks with dates, on-time outcome and
// filters. Department users see their own department; the GM sees every
// department.
export default function TaskLog() {
  const { user } = useAuth()
  const [version, setVersion] = useState(0)
  useEffect(() => subscribeToTasks(() => setVersion((value) => value + 1)), [])
  const isDepartmentView = Boolean(user.departmentId && (user.role === 'Dept Head' || user.role === 'Staff'))
  const canView = isDepartmentView || user.role === 'GM'

  const entries = useMemo(() => {
    if (!canView) return []
    const tasks = isDepartmentView ? listTasks(user).map((task) => ({ ...task, departmentId: user.departmentId })) : listCompanyTasks(user, departments)
    const projects = isDepartmentView ? listDepartmentProjects(user) : listCompanyProjects(user, departments)
    const projectTitles = Object.fromEntries(projects.map(({ id, title }) => [id, title]))
    return buildTaskLog(tasks, { departmentNames, projectTitles, nameFor })
  }, [user, version, canView, isDepartmentView]) // eslint-disable-line react-hooks/exhaustive-deps

  const department = departments.find(({ id }) => id === user.departmentId)

  return <div className="space-y-5 animate-fade-in">
    <div>
      <h2 className="text-lg font-semibold text-slate-900">Task log{isDepartmentView && department ? ` · ${department.name}` : ''}</h2>
      <p className="text-sm text-slate-500">Completed tasks, when they were finished and whether they met their due date. Select a task to see its full timeline.</p>
    </div>
    {canView
      ? <CompletedTaskLog entries={entries} departments={departments} showDepartment={!isDepartmentView} exportName={`tppl-task-log-${isDepartmentView ? user.departmentId : 'company'}`} />
      : <InlineMessage tone="neutral">The company-wide task log is currently available to the GM.</InlineMessage>}
    <p className="text-center text-xs text-slate-400">Development preview: tasks are stored in this browser only. Tasks finished before this log existed show “Not recorded” for their completion date.</p>
  </div>
}
