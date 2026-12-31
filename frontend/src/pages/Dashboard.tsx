
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Users,
  MessageSquare,
  Settings,
  LogOut,
  Menu,
  X,
  Search,
  Bell,
  Plus,
  Clock,
  CheckCircle,
  LoaderCircle,
  Building2,
  Trash2,
  CalendarDays,
} from 'lucide-react'

import SocketConnection from '../components/SocketConnection'
import { socket } from '../socket'

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

// Types
type User = {
  id: string
  name: string
  email: string
}

type WorkspaceMember = {
  id: string
  name: string
  email: string
  role: string
  joinedAt: string
}

type Workspace = {
  id: string
  name: string
  description: string | null
  ownerId: string
  owner: User
  _count: {
    members: number
    projects: number
  }
  role: string
}

type Project = {
  id: string
  name: string
  description: string | null
  status: 'PLANNING' | 'IN_PROGRESS' | 'COMPLETED'
  priority: 'LOW' | 'MEDIUM' | 'HIGH'
  dueDate: string | null
  workspaceId: string
  createdBy: string
  creator?: User
}

type Task = {
  id: string
  title: string
  description: string | null
  status: 'TODO' | 'IN_PROGRESS' | 'COMPLETED'
  priority: 'LOW' | 'MEDIUM' | 'HIGH'
  dueDate: string | null
  projectId: string
  createdBy: string
  assignedTo: string | null
  creator?: User
  assignee?: User | null
}

type TaskFilter = 'ALL' | 'TODO' | 'IN_PROGRESS' | 'COMPLETED'

type ApiResponse<T> = {
  success: boolean
  message?: string
  count?: number
  workspaces?: T[]
  projects?: T[]
  tasks?: T[]
  members?: T[]
  project?: T
  task?: T
}

function getStoredUser(): User | null {
  try {
    const storedUser = sessionStorage.getItem('devconnect_user')
    return storedUser ? (JSON.parse(storedUser) as User) : null
  } catch {
    return null
  }
}

function Dashboard() {
  const navigate = useNavigate()

  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Data
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [membersByWorkspace, setMembersByWorkspace] = useState<
    Record<string, WorkspaceMember[]>
  >({})

  // Task filter
  const [taskFilter, setTaskFilter] = useState<TaskFilter>('ALL')

  // Loading
  const [loadingWorkspaces, setLoadingWorkspaces] = useState(true)
  const [loadingProjects, setLoadingProjects] = useState(true)
  const [loadingTasks, setLoadingTasks] = useState(true)

  // Errors
  const [workspaceError, setWorkspaceError] = useState('')
  const [projectError, setProjectError] = useState('')
  const [taskError, setTaskError] = useState('')
  const [memberError, setMemberError] = useState('')

  // Workspace form
  const [showWorkspaceForm, setShowWorkspaceForm] = useState(false)
  const [workspaceName, setWorkspaceName] = useState('')
  const [workspaceDescription, setWorkspaceDescription] = useState('')
  const [creatingWorkspace, setCreatingWorkspace] = useState(false)
  const [createWorkspaceError, setCreateWorkspaceError] = useState('')

  // Add workspace member form
  const [showMemberForm, setShowMemberForm] = useState(false)
  const [memberWorkspaceId, setMemberWorkspaceId] = useState('')
  const [memberEmail, setMemberEmail] = useState('')
  const [addingMember, setAddingMember] = useState(false)
  const [addMemberError, setAddMemberError] = useState('')

  // Project form
  const [showProjectForm, setShowProjectForm] = useState(false)
  const [projectName, setProjectName] = useState('')
  const [projectDescription, setProjectDescription] = useState('')
  const [projectWorkspaceId, setProjectWorkspaceId] = useState('')
  const [projectPriority, setProjectPriority] = useState('MEDIUM')
  const [projectDueDate, setProjectDueDate] = useState('')
  const [creatingProject, setCreatingProject] = useState(false)
  const [createProjectError, setCreateProjectError] = useState('')

  // Task form
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDescription, setTaskDescription] = useState('')
  const [taskProjectId, setTaskProjectId] = useState('')
  const [taskPriority, setTaskPriority] = useState('MEDIUM')
  const [taskDueDate, setTaskDueDate] = useState('')
  const [taskAssigneeId, setTaskAssigneeId] = useState('')
  const [creatingTask, setCreatingTask] = useState(false)
  const [createTaskError, setCreateTaskError] = useState('')

  // Actions
  const [successMessage, setSuccessMessage] = useState('')
  const [updatingProjectId, setUpdatingProjectId] = useState('')
  const [deletingProjectId, setDeletingProjectId] = useState('')
  const [updatingTaskId, setUpdatingTaskId] = useState('')
  const [deletingTaskId, setDeletingTaskId] = useState('')

  const user = getStoredUser()

  const workspaceIds = useMemo(
    () => workspaces.map((workspace) => workspace.id),
    [workspaces]
  )

  const fullName = user?.name || 'Developer'
  const firstName = fullName.split(' ')[0]
  const avatarInitial = fullName.charAt(0).toUpperCase()

  // Authentication
  const getToken = () => {
    const token = sessionStorage.getItem('devconnect_token')

    if (!token) {
      navigate('/login', { replace: true })
      return null
    }

    return token
  }

  const handleUnauthorized = () => {
    socket.disconnect()
    sessionStorage.removeItem('devconnect_token')
    sessionStorage.removeItem('devconnect_user')
    navigate('/login', { replace: true })
  }

  const handleLogout = () => {
    socket.disconnect()
    sessionStorage.removeItem('devconnect_token')
    sessionStorage.removeItem('devconnect_user')
    navigate('/login', { replace: true })
  }

  // Fetch tasks from all projects
  const fetchTasks = async (projectList: Project[], token: string) => {
    setLoadingTasks(true)
    setTaskError('')

    try {
      const results = await Promise.all(
        projectList.map(async (project) => {
          const response = await fetch(
            `${API_URL}/tasks/projects/${project.id}`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          )

          const data: ApiResponse<Task> = await response.json()

          if (response.status === 401) {
            handleUnauthorized()
            throw new Error('Session expired. Please log in again.')
          }

          if (!response.ok || !data.success) {
            throw new Error(
              data.message || `Unable to fetch tasks for ${project.name}`
            )
          }

          return data.tasks || []
        })
      )

      setTasks(results.flat())
    } catch (error) {
      console.error('Fetch tasks error:', error)
      setTaskError(
        error instanceof Error ? error.message : 'Unable to fetch tasks'
      )
    } finally {
      setLoadingTasks(false)
    }
  }

  // Fetch members for every workspace
  const fetchWorkspaceMembers = async (
    workspaceList: Workspace[],
    token: string
  ) => {
    setMemberError('')

    try {
      const results = await Promise.all(
        workspaceList.map(async (workspace) => {
          const response = await fetch(
            `${API_URL}/workspaces/${workspace.id}/members`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          )

          const data: ApiResponse<WorkspaceMember> = await response.json()

          if (response.status === 401) {
            handleUnauthorized()
            throw new Error('Session expired. Please log in again.')
          }

          if (!response.ok || !data.success) {
            throw new Error(
              data.message || `Unable to fetch members for ${workspace.name}`
            )
          }

          return {
            workspaceId: workspace.id,
            members: data.members || [],
          }
        })
      )

      const memberMap: Record<string, WorkspaceMember[]> = {}

      results.forEach((result) => {
        memberMap[result.workspaceId] = result.members
      })

      setMembersByWorkspace(memberMap)
    } catch (error) {
      console.error('Fetch workspace members error:', error)
      setMemberError(
        error instanceof Error
          ? error.message
          : 'Unable to fetch workspace members'
      )
    }
  }

  // Load dashboard
  const loadDashboard = async () => {
    const token = getToken()
    if (!token) return

    setLoadingWorkspaces(true)
    setLoadingProjects(true)
    setLoadingTasks(true)

    setWorkspaceError('')
    setProjectError('')
    setTaskError('')
    setMemberError('')

    try {
      const workspaceResponse = await fetch(`${API_URL}/workspaces`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const workspaceData: ApiResponse<Workspace> =
        await workspaceResponse.json()

      if (workspaceResponse.status === 401) {
        handleUnauthorized()
        return
      }

      if (!workspaceResponse.ok || !workspaceData.success) {
        throw new Error(
          workspaceData.message || 'Unable to fetch workspaces'
        )
      }

      const workspaceList = workspaceData.workspaces || []
      setWorkspaces(workspaceList)
      setLoadingWorkspaces(false)

      const projectResults = await Promise.all(
        workspaceList.map(async (workspace) => {
          const response = await fetch(
            `${API_URL}/projects/workspaces/${workspace.id}`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          )

          const data: ApiResponse<Project> = await response.json()

          if (response.status === 401) {
            handleUnauthorized()
            throw new Error('Session expired. Please log in again.')
          }

          if (!response.ok || !data.success) {
            throw new Error(
              data.message || `Unable to fetch ${workspace.name} projects`
            )
          }

          return data.projects || []
        })
      )

      const projectList = projectResults.flat()
      setProjects(projectList)
      setLoadingProjects(false)

      await Promise.all([
        fetchTasks(projectList, token),
        fetchWorkspaceMembers(workspaceList, token),
      ])
    } catch (error) {
      console.error('Dashboard loading error:', error)

      const message =
        error instanceof Error ? error.message : 'Unable to load dashboard'

      setWorkspaceError(message)
      setProjectError(message)
      setTaskError(message)

      setLoadingWorkspaces(false)
      setLoadingProjects(false)
      setLoadingTasks(false)
    }
  }

  useEffect(() => {
    loadDashboard()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Create workspace
  const handleCreateWorkspace = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()

    const token = getToken()
    if (!token) return

    try {
      setCreatingWorkspace(true)
      setCreateWorkspaceError('')

      const response = await fetch(`${API_URL}/workspaces`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: workspaceName,
          description: workspaceDescription,
        }),
      })

      const data: ApiResponse<Workspace> = await response.json()

      if (response.status === 401) {
        handleUnauthorized()
        return
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to create workspace')
      }

      setWorkspaceName('')
      setWorkspaceDescription('')
      setShowWorkspaceForm(false)
      setSuccessMessage('Workspace created successfully!')

      await loadDashboard()
    } catch (error) {
      setCreateWorkspaceError(
        error instanceof Error ? error.message : 'Unable to create workspace'
      )
    } finally {
      setCreatingWorkspace(false)
    }
  }

  // Add workspace member
  const handleAddMember = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()

    const token = getToken()
    if (!token) return

    try {
      setAddingMember(true)
      setAddMemberError('')

      const response = await fetch(
        `${API_URL}/workspaces/${memberWorkspaceId}/members`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            email: memberEmail.trim().toLowerCase(),
          }),
        }
      )

      const data = await response.json()

      if (response.status === 401) {
        handleUnauthorized()
        return
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to add member')
      }

      setMemberEmail('')
      setShowMemberForm(false)
      setSuccessMessage('Team member added successfully!')

      await loadDashboard()
    } catch (error) {
      setAddMemberError(
        error instanceof Error
          ? error.message
          : 'Unable to add member'
      )
    } finally {
      setAddingMember(false)
    }
  }

  // Create project
  const handleCreateProject = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()

    const token = getToken()
    if (!token) return

    try {
      setCreatingProject(true)
      setCreateProjectError('')

      const response = await fetch(
        `${API_URL}/projects/workspaces/${projectWorkspaceId}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            name: projectName,
            description: projectDescription,
            priority: projectPriority,
            ...(projectDueDate
              ? {
                  dueDate: new Date(
                    `${projectDueDate}T00:00:00.000Z`
                  ).toISOString(),
                }
              : {}),
          }),
        }
      )

      const data: ApiResponse<Project> = await response.json()

      if (response.status === 401) {
        handleUnauthorized()
        return
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to create project')
      }

      setProjectName('')
      setProjectDescription('')
      setProjectWorkspaceId('')
      setProjectPriority('MEDIUM')
      setProjectDueDate('')
      setShowProjectForm(false)
      setSuccessMessage('Project created successfully!')

      await loadDashboard()
    } catch (error) {
      setCreateProjectError(
        error instanceof Error ? error.message : 'Unable to create project'
      )
    } finally {
      setCreatingProject(false)
    }
  }

  // Update project
  const handleUpdateProject = async (
    project: Project,
    changes: Partial<Pick<Project, 'status' | 'priority'>>
  ) => {
    const token = getToken()
    if (!token) return

    try {
      setUpdatingProjectId(project.id)

      const response = await fetch(
        `${API_URL}/projects/workspaces/${project.workspaceId}/${project.id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(changes),
        }
      )

      const data: ApiResponse<Project> = await response.json()

      if (response.status === 401) {
        handleUnauthorized()
        return
      }

      if (!response.ok || !data.success || !data.project) {
        throw new Error(data.message || 'Unable to update project')
      }

      setProjects((current) =>
        current.map((item) =>
          item.id === project.id ? data.project! : item
        )
      )

      setSuccessMessage('Project updated successfully!')
    } catch (error) {
      setProjectError(
        error instanceof Error ? error.message : 'Unable to update project'
      )
    } finally {
      setUpdatingProjectId('')
    }
  }

  // Delete project
  const handleDeleteProject = async (project: Project) => {
    if (
      !window.confirm(
        `Delete project "${project.name}"? Its tasks may also be deleted.`
      )
    ) {
      return
    }

    const token = getToken()
    if (!token) return

    try {
      setDeletingProjectId(project.id)

      const response = await fetch(
        `${API_URL}/projects/workspaces/${project.workspaceId}/${project.id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data: ApiResponse<Project> = await response.json()

      if (response.status === 401) {
        handleUnauthorized()
        return
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to delete project')
      }

      setProjects((current) =>
        current.filter((item) => item.id !== project.id)
      )

      setTasks((current) =>
        current.filter((task) => task.projectId !== project.id)
      )

      setSuccessMessage('Project deleted successfully!')
    } catch (error) {
      setProjectError(
        error instanceof Error ? error.message : 'Unable to delete project'
      )
    } finally {
      setDeletingProjectId('')
    }
  }

  // Create task
  const handleCreateTask = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()

    const token = getToken()
    if (!token) return

    try {
      setCreatingTask(true)
      setCreateTaskError('')

      const response = await fetch(
        `${API_URL}/tasks/projects/${taskProjectId}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: taskTitle,
            description: taskDescription,
            priority: taskPriority,
            assignedTo: taskAssigneeId || null,
            ...(taskDueDate
              ? {
                  dueDate: new Date(
                    `${taskDueDate}T00:00:00.000Z`
                  ).toISOString(),
                }
              : {}),
          }),
        }
      )

      const data: ApiResponse<Task> = await response.json()

      if (response.status === 401) {
        handleUnauthorized()
        return
      }

      if (!response.ok || !data.success || !data.task) {
        throw new Error(data.message || 'Unable to create task')
      }

      setTaskTitle('')
      setTaskDescription('')
      setTaskProjectId('')
      setTaskPriority('MEDIUM')
      setTaskDueDate('')
      setTaskAssigneeId('')
      setShowTaskForm(false)
      setSuccessMessage('Task created successfully!')

      await loadDashboard()
    } catch (error) {
      setCreateTaskError(
        error instanceof Error ? error.message : 'Unable to create task'
      )
    } finally {
      setCreatingTask(false)
    }
  }

  // Update task
  const handleUpdateTask = async (
    task: Task,
    changes: Partial<Pick<Task, 'status' | 'priority' | 'assignedTo'>>
  ) => {
    const token = getToken()
    if (!token) return

    try {
      setUpdatingTaskId(task.id)

      const response = await fetch(
        `${API_URL}/tasks/projects/${task.projectId}/${task.id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(changes),
        }
      )

      const data: ApiResponse<Task> = await response.json()

      if (response.status === 401) {
        handleUnauthorized()
        return
      }

      if (!response.ok || !data.success || !data.task) {
        throw new Error(data.message || 'Unable to update task')
      }

      setTasks((current) =>
        current.map((item) =>
          item.id === task.id ? data.task! : item
        )
      )

      setSuccessMessage('Task updated successfully!')
    } catch (error) {
      setTaskError(
        error instanceof Error ? error.message : 'Unable to update task'
      )
    } finally {
      setUpdatingTaskId('')
    }
  }

  // Delete task
  const handleDeleteTask = async (task: Task) => {
    if (!window.confirm(`Delete task "${task.title}"?`)) return

    const token = getToken()
    if (!token) return

    try {
      setDeletingTaskId(task.id)

      const response = await fetch(
        `${API_URL}/tasks/projects/${task.projectId}/${task.id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data: ApiResponse<Task> = await response.json()

      if (response.status === 401) {
        handleUnauthorized()
        return
      }

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to delete task')
      }

      setTasks((current) =>
        current.filter((item) => item.id !== task.id)
      )

      setSuccessMessage('Task deleted successfully!')
    } catch (error) {
      setTaskError(
        error instanceof Error ? error.message : 'Unable to delete task'
      )
    } finally {
      setDeletingTaskId('')
    }
  }

  // Labels and colors
  const getProjectStatusLabel = (status: Project['status']) => {
    if (status === 'IN_PROGRESS') return 'In Progress'
    if (status === 'COMPLETED') return 'Completed'
    return 'Planning'
  }

  const getProjectStatusColor = (status: Project['status']) => {
    if (status === 'IN_PROGRESS') return 'text-blue-400 bg-blue-400/10'
    if (status === 'COMPLETED') return 'text-emerald-400 bg-emerald-400/10'
    return 'text-orange-400 bg-orange-400/10'
  }

  const getTaskStatusLabel = (status: Task['status']) => {
    if (status === 'IN_PROGRESS') return 'In Progress'
    if (status === 'COMPLETED') return 'Completed'
    return 'To Do'
  }

  const getTaskStatusColor = (status: Task['status']) => {
    if (status === 'IN_PROGRESS') return 'text-blue-400 bg-blue-400/10'
    if (status === 'COMPLETED') return 'text-emerald-400 bg-emerald-400/10'
    return 'text-orange-400 bg-orange-400/10'
  }

  const getPriorityColor = (priority: string) => {
    if (priority === 'HIGH') return 'text-red-400'
    if (priority === 'MEDIUM') return 'text-orange-400'
    return 'text-emerald-400'
  }

  const completedProjects = projects.filter(
    (project) => project.status === 'COMPLETED'
  ).length

  const activeProjects = projects.filter(
    (project) => project.status === 'IN_PROGRESS'
  ).length

  const completedTasks = tasks.filter(
    (task) => task.status === 'COMPLETED'
  ).length

  const taskCounts: Record<TaskFilter, number> = {
    ALL: tasks.length,
    TODO: tasks.filter((task) => task.status === 'TODO').length,
    IN_PROGRESS: tasks.filter(
      (task) => task.status === 'IN_PROGRESS'
    ).length,
    COMPLETED: completedTasks,
  }

  const filteredTasks = tasks.filter((task) => {
    if (taskFilter === 'ALL') return true
    return task.status === taskFilter
  })

  const taskFilterOptions: {
    label: string
    value: TaskFilter
  }[] = [
    { label: 'All Tasks', value: 'ALL' },
    { label: 'To Do', value: 'TODO' },
    { label: 'In Progress', value: 'IN_PROGRESS' },
    { label: 'Completed', value: 'COMPLETED' },
  ]

  const navigation = [
    { name: 'Dashboard', icon: LayoutDashboard, href: '/dashboard', active: true },
    { name: 'My Projects', icon: FolderKanban, href: '#', active: false },
    { name: 'My Tasks', icon: CheckSquare, href: '#', active: false },
    { name: 'Team Members', icon: Users, href: '#', active: false },
    { name: 'Messages', icon: MessageSquare, href: '/messages', active: false },
  ]

  const preferences = [
    { name: 'Settings', icon: Settings, href: '#' },
    { name: 'Logout', icon: LogOut, href: '/login' },
  ]

  const selectedTaskProject = projects.find(
    (project) => project.id === taskProjectId
  )

  const selectedWorkspaceMembers = selectedTaskProject
    ? membersByWorkspace[selectedTaskProject.workspaceId] || []
    : []

  return (
    <div className="min-h-screen bg-[#0b1120] text-white">
      <SocketConnection workspaceIds={workspaceIds} />

      {/* Mobile overlay */}
      {sidebarOpen && (
        <button
          aria-label="Close navigation menu"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-0 z-40 flex h-screen w-64 flex-col overflow-y-auto border-r border-slate-800 bg-[#0f172a] p-6 transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0`}
      >
        <div className="mb-10 flex shrink-0 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400 text-xl font-black text-slate-950">
              D
            </div>
            <span className="text-xl font-bold tracking-tight">
              Dev<span className="text-emerald-400">Connect</span>
            </span>
          </div>

          <button
            onClick={() => setSidebarOpen(false)}
            className="text-slate-400 hover:text-white lg:hidden"
            aria-label="Close menu"
          >
            <X size={22} />
          </button>
        </div>

        <p className="mb-4 shrink-0 text-xs font-semibold uppercase tracking-widest text-slate-500">
          Workspace
        </p>

        <nav className="shrink-0 space-y-2">
          {navigation.map((item) => {
            const Icon = item.icon

            return (
              <a
                key={item.name}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 font-medium transition ${
                  item.active
                    ? 'bg-emerald-400/10 text-emerald-400'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon size={19} />
                {item.name}
              </a>
            )
          })}
        </nav>

        <p className="mb-4 mt-10 shrink-0 text-xs font-semibold uppercase tracking-widest text-slate-500">
          Preferences
        </p>

        <nav className="shrink-0 space-y-2">
          {preferences.map((item) => {
            const Icon = item.icon

            if (item.name === 'Logout') {
              return (
                <button
                  key={item.name}
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                >
                  <Icon size={19} />
                  {item.name}
                </button>
              )
            }

            return (
              <a
                key={item.name}
                href={item.href}
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <Icon size={19} />
                {item.name}
              </a>
            )
          })}
        </nav>

        <div className="mt-auto shrink-0 rounded-xl border border-slate-700 bg-slate-800/60 p-4">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-400">
            <Building2 size={21} />
          </div>

          <p className="text-sm font-semibold">
            Upgrade your workspace
          </p>

          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Unlock more features and collaborate with your team more efficiently.
          </p>

          <button
            onClick={() =>
              window.alert('Subscription plans are coming soon!')
            }
            className="mt-3 w-full rounded-lg bg-emerald-400 py-2 text-sm font-bold text-slate-950 transition hover:bg-emerald-300"
          >
            Explore Plans
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="min-h-screen lg:ml-64">
        {/* Topbar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-[#0f172a] px-5 py-5 md:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu size={22} />
            </button>

            <div>
              <p className="text-sm text-slate-400">Workspace / Overview</p>
              <h2 className="mt-1 text-xl font-bold">Dashboard</h2>
            </div>
          </div>

          <div className="flex items-center gap-3 md:gap-4">
            <div className="hidden items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 md:flex">
              <Search size={17} className="text-slate-500" />
              <input
                type="search"
                placeholder="Search anything..."
                className="w-48 bg-transparent py-2.5 text-sm text-white outline-none placeholder:text-slate-500 lg:w-56"
              />
            </div>

            <button
              aria-label="Notifications"
              className="relative rounded-xl border border-slate-700 p-3 text-slate-300 transition hover:bg-slate-800"
            >
              <Bell size={19} />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-emerald-400" />
            </button>

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-400 font-bold text-slate-950">
                {avatarInitial}
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-semibold">{fullName}</p>
                <p className="text-xs text-slate-400">Developer</p>
              </div>
            </div>
          </div>
        </header>

        <div className="space-y-8 p-5 md:p-8">
          {/* Welcome */}
          <section className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold md:text-3xl">
                Welcome back, {firstName}! 👋
              </h1>
              <p className="mt-2 text-sm text-slate-400">
                Here's what's happening with your projects today.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => {
                  setCreateWorkspaceError('')
                  setShowWorkspaceForm(true)
                }}
                className="flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:bg-slate-800"
              >
                <Building2 size={17} />
                Create Workspace
              </button>

              <button
                onClick={() => {
                  setCreateProjectError('')
                  setShowProjectForm(true)
                }}
                disabled={workspaces.length === 0}
                className="flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus size={18} />
                Create Project
              </button>
            </div>
          </section>

          {/* Success message */}
          {successMessage && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-400">
              <div className="flex items-center gap-2">
                <CheckCircle size={18} />
                {successMessage}
              </div>
              <button
                onClick={() => setSuccessMessage('')}
                aria-label="Dismiss message"
              >
                <X size={17} />
              </button>
            </div>
          )}

          {/* Workspaces */}
          <section>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">My Workspaces</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Your teams and collaboration spaces.
                </p>
              </div>

              <span className="rounded-lg bg-emerald-400/10 px-3 py-2 text-sm font-semibold text-emerald-400">
                {workspaces.length} Workspace{workspaces.length !== 1 ? 's' : ''}
              </span>
            </div>

            {loadingWorkspaces && (
              <LoadingPanel message="Loading workspaces..." />
            )}

            {!loadingWorkspaces && workspaceError && (
              <ErrorPanel message={workspaceError} onRetry={loadDashboard} />
            )}

            {!loadingWorkspaces &&
              !workspaceError &&
              workspaces.length === 0 && (
                <EmptyPanel
                  icon={<Building2 size={35} />}
                  title="No workspaces yet"
                  description="Create your first workspace to start collaborating."
                  buttonText="Create Workspace"
                  onClick={() => setShowWorkspaceForm(true)}
                />
              )}

            {!loadingWorkspaces &&
              !workspaceError &&
              workspaces.length > 0 && (
                <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                  {workspaces.map((workspace) => {
                    const projectCount = projects.filter(
                      (project) => project.workspaceId === workspace.id
                    ).length

                    return (
                      <div
                        key={workspace.id}
                        className="rounded-2xl border border-slate-800 bg-[#111c31] p-6 transition hover:border-emerald-400/50"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-400">
                              <Building2 size={24} />
                            </div>
                            <div>
                              <h3 className="font-bold">{workspace.name}</h3>
                              <p className="mt-1 text-xs text-slate-400">
                                Owner: {workspace.owner.name}
                              </p>
                            </div>
                          </div>

                          <span className="rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-400">
                            {workspace.role}
                          </span>
                        </div>

                        <p className="mt-5 min-h-10 text-sm text-slate-400">
                          {workspace.description || 'No description provided.'}
                        </p>

                        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-800 pt-5">
                          <div>
                            <p className="text-xs text-slate-500">Members</p>
                            <p className="mt-1 flex items-center gap-2 font-semibold">
                              <Users size={17} className="text-blue-400" />
                              {workspace._count.members}
                            </p>
                          </div>

                          <div>
                            <p className="text-xs text-slate-500">Projects</p>
                            <p className="mt-1 flex items-center gap-2 font-semibold">
                              <FolderKanban size={17} className="text-emerald-400" />
                              {loadingProjects ? '...' : projectCount}
                            </p>
                          </div>
                        </div>

                        {/* Add Member Button - Workspace Owners Only */}
                        {workspace.role === 'OWNER' && (
                          <button
                            onClick={() => {
                              setMemberWorkspaceId(workspace.id)
                              setMemberEmail('')
                              setAddMemberError('')
                              setShowMemberForm(true)
                            }}
                            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm font-semibold text-emerald-400 transition hover:bg-emerald-400/20"
                          >
                            <Users size={17} />
                            Add Member
                          </button>
                        )}


{/* Workspace Team Members */}
<div className="mt-5 border-t border-slate-800 pt-5">
  <div className="mb-4 flex items-center justify-between">
    <h4 className="text-sm font-semibold text-white">
      Team Members
    </h4>
    <span className="text-xs text-slate-500">
      {(membersByWorkspace[workspace.id] || []).length} members
    </span>
  </div>

  <div className="space-y-3">
    {(membersByWorkspace[workspace.id] || []).map((member) => (
      <div
        key={member.id}
        className="flex items-center justify-between gap-3 rounded-xl bg-slate-900/60 p-3"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-400/10 text-sm font-bold text-emerald-400">
            {member.name.charAt(0).toUpperCase()}
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">
              {member.name}
            </p>
            <p className="truncate text-xs text-slate-500">
              {member.email}
            </p>
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
            member.role === 'OWNER'
              ? 'bg-emerald-400/10 text-emerald-400'
              : 'bg-blue-400/10 text-blue-400'
          }`}
        >
          {member.role}
        </span>
      </div>
    ))}

    {(membersByWorkspace[workspace.id] || []).length === 0 && (
      <p className="text-sm text-slate-500">
        No team members found.
      </p>
    )}
  </div>
</div>

                      </div>
                    )
                  })}
                </div>
              )}
          </section>

          {/* Statistics */}
          <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Projects"
              value={loadingProjects ? '...' : projects.length}
              icon={<FolderKanban size={22} />}
              color="text-emerald-400"
              note="Across your workspaces"
            />
            <StatCard
              label="Active Projects"
              value={loadingProjects ? '...' : activeProjects}
              icon={<Clock size={22} />}
              color="text-blue-400"
              note="Currently in progress"
            />
            <StatCard
              label="Completed Projects"
              value={loadingProjects ? '...' : completedProjects}
              icon={<CheckCircle size={22} />}
              color="text-emerald-400"
              note="Successfully completed"
            />
            <StatCard
              label="Total Tasks"
              value={loadingTasks ? '...' : tasks.length}
              icon={<CheckSquare size={22} />}
              color="text-orange-400"
              note={`${completedTasks} completed`}
            />
          </section>

          {/* Recent Projects */}
          <section>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">Recent Projects</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Manage projects across your workspaces.
                </p>
              </div>

              <button
                onClick={() => {
                  setCreateProjectError('')
                  setShowProjectForm(true)
                }}
                disabled={workspaces.length === 0}
                className="flex items-center gap-1 text-sm font-semibold text-emerald-400 hover:text-emerald-300 disabled:opacity-50"
              >
                Create project <Plus size={17} />
              </button>
            </div>

            {loadingProjects && <LoadingPanel message="Loading projects..." />}

            {!loadingProjects && projectError && (
              <ErrorPanel message={projectError} onRetry={loadDashboard} />
            )}

            {!loadingProjects && !projectError && projects.length === 0 && (
              <EmptyPanel
                icon={<FolderKanban size={35} />}
                title="No projects yet"
                description="Create your first project to get started."
                buttonText="Create Project"
                onClick={() => setShowProjectForm(true)}
                disabled={workspaces.length === 0}
              />
            )}

            {!loadingProjects && !projectError && projects.length > 0 && (
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                {projects.map((project) => (
                  <div
                    key={project.id}
                    className="rounded-2xl border border-slate-800 bg-[#111c31] p-6 transition hover:border-slate-600"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800 text-emerald-400">
                        <FolderKanban size={22} />
                      </div>

                      <button
                        onClick={() => handleDeleteProject(project)}
                        disabled={deletingProjectId === project.id}
                        aria-label={`Delete ${project.name}`}
                        className="rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                      >
                        {deletingProjectId === project.id ? (
                          <LoaderCircle size={18} className="animate-spin" />
                        ) : (
                          <Trash2 size={18} />
                        )}
                      </button>
                    </div>

                    <h3 className="mt-5 font-bold">{project.name}</h3>
                    <p className="mt-2 min-h-10 text-sm text-slate-400">
                      {project.description || 'No description provided.'}
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${getProjectStatusColor(project.status)}`}
                      >
                        {getProjectStatusLabel(project.status)}
                      </span>
                      <span
                        className={`text-xs font-semibold ${getPriorityColor(project.priority)}`}
                      >
                        {project.priority} PRIORITY
                      </span>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-800 pt-5 sm:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-xs text-slate-500">
                          Project status
                        </label>
                        <select
                          value={project.status}
                          disabled={updatingProjectId === project.id}
                          onChange={(event) =>
                            handleUpdateProject(project, {
                              status: event.target.value as Project['status'],
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-400 disabled:opacity-50"
                        >
                          <option value="PLANNING">Planning</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="COMPLETED">Completed</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-2 block text-xs text-slate-500">
                          Priority
                        </label>
                        <select
                          value={project.priority}
                          disabled={updatingProjectId === project.id}
                          onChange={(event) =>
                            handleUpdateProject(project, {
                              priority: event.target.value as Project['priority'],
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-400 disabled:opacity-50"
                        >
                          <option value="LOW">Low</option>
                          <option value="MEDIUM">Medium</option>
                          <option value="HIGH">High</option>
                        </select>
                      </div>
                    </div>

                    {project.dueDate && (
                      <p className="mt-4 flex items-center gap-2 text-xs text-slate-400">
                        <CalendarDays size={15} />
                        Due: {new Date(project.dueDate).toLocaleDateString()}
                      </p>
                    )}

                    <p className="mt-4 border-t border-slate-800 pt-4 text-xs text-slate-500">
                      Workspace:{' '}
                      {workspaces.find(
                        (workspace) => workspace.id === project.workspaceId
                      )?.name || 'Workspace'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* My Tasks */}
          <section className="rounded-2xl border border-slate-800 bg-[#111c31] p-6">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">My Tasks</h2>
                <p className="mt-1 text-sm text-slate-400">
                  Tasks across your projects.
                </p>
              </div>

              <button
                onClick={() => {
                  setCreateTaskError('')
                  setShowTaskForm(true)
                }}
                disabled={projects.length === 0}
                className="flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus size={17} />
                Create Task
              </button>
            </div>

            {memberError && (
              <div className="mb-4 rounded-lg border border-orange-500/30 bg-orange-500/10 p-3 text-xs text-orange-300">
                Workspace members could not be loaded: {memberError}
              </div>
            )}

            {loadingTasks && <LoadingPanel message="Loading tasks..." />}

            {!loadingTasks && taskError && (
              <ErrorPanel message={taskError} onRetry={loadDashboard} />
            )}

            {!loadingTasks && !taskError && tasks.length === 0 && (
              <EmptyPanel
                icon={<CheckSquare size={35} />}
                title="No tasks yet"
                description="Create your first task to start tracking work."
                buttonText="Create Task"
                onClick={() => setShowTaskForm(true)}
                disabled={projects.length === 0}
              />
            )}

            {!loadingTasks && !taskError && tasks.length > 0 && (
              <div className="mb-6 flex flex-wrap gap-2">
                {taskFilterOptions.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => setTaskFilter(option.value)}
                    className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                      taskFilter === option.value
                        ? 'bg-emerald-400 text-slate-950'
                        : 'border border-slate-700 bg-slate-900 text-slate-400 hover:border-emerald-400 hover:text-white'
                    }`}
                  >
                    {option.label}
                    <span
                      className={`ml-2 rounded-md px-2 py-0.5 text-xs ${
                        taskFilter === option.value
                          ? 'bg-slate-950/15'
                          : 'bg-slate-800'
                      }`}
                    >
                      {taskCounts[option.value]}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {!loadingTasks &&
              !taskError &&
              tasks.length > 0 &&
              filteredTasks.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center">
                  <CheckSquare
                    size={32}
                    className="mx-auto mb-3 text-slate-500"
                  />
                  <h3 className="font-semibold">
                    No tasks in this category
                  </h3>
                  <p className="mt-2 text-sm text-slate-400">
                    There are no tasks matching this status.
                  </p>
                  <button
                    onClick={() => setTaskFilter('ALL')}
                    className="mt-4 text-sm font-semibold text-emerald-400 hover:text-emerald-300"
                  >
                    Show all tasks
                  </button>
                </div>
              )}

            {!loadingTasks &&
              !taskError &&
              filteredTasks.length > 0 && (
                <div className="space-y-4">
                  {filteredTasks.map((task) => {
                    const project = projects.find(
                      (item) => item.id === task.projectId
                    )

                    const taskMembers = project
                      ? membersByWorkspace[project.workspaceId] || []
                      : []

                    return (
                      <div
                        key={task.id}
                        className="rounded-xl border border-slate-800 bg-slate-900/50 p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <h3 className="font-semibold">{task.title}</h3>
                            <p className="mt-1 text-xs text-slate-400">
                              Project: {project?.name || 'Unknown project'}
                            </p>
                            {task.description && (
                              <p className="mt-2 text-sm text-slate-400">
                                {task.description}
                              </p>
                            )}
                          </div>

                          <button
                            onClick={() => handleDeleteTask(task)}
                            disabled={deletingTaskId === task.id}
                            aria-label={`Delete ${task.title}`}
                            className="rounded-lg p-2 text-slate-500 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                          >
                            {deletingTaskId === task.id ? (
                              <LoaderCircle size={18} className="animate-spin" />
                            ) : (
                              <Trash2 size={18} />
                            )}
                          </button>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-3">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${getTaskStatusColor(task.status)}`}
                          >
                            {getTaskStatusLabel(task.status)}
                          </span>

                          <span
                            className={`text-xs font-semibold ${getPriorityColor(task.priority)}`}
                          >
                            {task.priority} PRIORITY
                          </span>

                          {task.dueDate && (
                            <span className="flex items-center gap-1 text-xs text-slate-400">
                              <CalendarDays size={14} />
                              {new Date(task.dueDate).toLocaleDateString()}
                            </span>
                          )}
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-800 pt-4 sm:grid-cols-2">
                          <div>
                            <label className="mb-2 block text-xs text-slate-500">
                              Task status
                            </label>
                            <select
                              value={task.status}
                              disabled={updatingTaskId === task.id}
                              onChange={(event) =>
                                handleUpdateTask(task, {
                                  status: event.target.value as Task['status'],
                                })
                              }
                              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-400 disabled:opacity-50"
                            >
                              <option value="TODO">To Do</option>
                              <option value="IN_PROGRESS">In Progress</option>
                              <option value="COMPLETED">Completed</option>
                            </select>
                          </div>

                          <div>
                            <label className="mb-2 block text-xs text-slate-500">
                              Priority
                            </label>
                            <select
                              value={task.priority}
                              disabled={updatingTaskId === task.id}
                              onChange={(event) =>
                                handleUpdateTask(task, {
                                  priority: event.target.value as Task['priority'],
                                })
                              }
                              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white outline-none focus:border-emerald-400 disabled:opacity-50"
                            >
                              <option value="LOW">Low</option>
                              <option value="MEDIUM">Medium</option>
                              <option value="HIGH">High</option>
                            </select>
                          </div>
                        </div>

                        <div className="mt-4 border-t border-slate-800 pt-4">
                          <label className="mb-2 block text-xs text-slate-500">
                            Assigned To
                          </label>

                          <select
                            value={task.assignedTo || ''}
                            disabled={
                              updatingTaskId === task.id || taskMembers.length === 0
                            }
                            onChange={(event) =>
                              handleUpdateTask(task, {
                                assignedTo: event.target.value || null,
                              })
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-emerald-400 disabled:opacity-50"
                          >
                            <option value="">Unassigned</option>
                            {taskMembers.map((member) => (
                              <option key={member.id} value={member.id}>
                                {member.name} ({member.role})
                              </option>
                            ))}
                          </select>
                        </div>

                        {updatingTaskId === task.id && (
                          <p className="mt-3 flex items-center gap-2 text-xs text-emerald-400">
                            <LoaderCircle size={14} className="animate-spin" />
                            Updating task...
                          </p>
                        )}

                        <p className="mt-3 text-xs text-slate-500">
                          Created by: {task.creator?.name || 'Unknown'}
                          {' · '}
                          Assigned to: {task.assignee?.name || 'Not assigned'}
                        </p>
                      </div>
                    )
                  })}
                </div>
              )}
          </section>
        </div>
      </main>

      {/* Create Workspace Modal */}
      {showWorkspaceForm && (
        <Modal
          title="Create Workspace"
          onClose={() => setShowWorkspaceForm(false)}
        >
          <form onSubmit={handleCreateWorkspace} className="space-y-5">
            <FormInput
              label="Workspace Name"
              value={workspaceName}
              onChange={setWorkspaceName}
              placeholder="e.g. My Development Team"
              required
              minLength={2}
              maxLength={60}
            />

            <FormTextarea
              label="Description (Optional)"
              value={workspaceDescription}
              onChange={setWorkspaceDescription}
              placeholder="Describe your workspace..."
            />

            {createWorkspaceError && (
              <FormError message={createWorkspaceError} />
            )}

            <ModalActions
              loading={creatingWorkspace}
              onCancel={() => setShowWorkspaceForm(false)}
              submitLabel="Create Workspace"
            />
          </form>
        </Modal>
      )}

      {/* Add Workspace Member Modal */}
      {showMemberForm && (
        <Modal
          title="Add Workspace Member"
          onClose={() => setShowMemberForm(false)}
        >
          <form onSubmit={handleAddMember} className="space-y-5">
            <div>
              <FormLabel>Workspace</FormLabel>
              <div className="form-control">
                {workspaces.find(
                  (workspace) => workspace.id === memberWorkspaceId
                )?.name || 'Selected workspace'}
              </div>
            </div>

            <div>
              <FormLabel>Member Email</FormLabel>
              <input
                type="email"
                value={memberEmail}
                onChange={(event) => setMemberEmail(event.target.value)}
                placeholder="e.g. teammate@example.com"
                required
                className="form-control"
              />

              <p className="mt-2 text-xs text-slate-500">
                The person must already have a DevConnect account.
              </p>
            </div>

            {addMemberError && (
              <FormError message={addMemberError} />
            )}

            <ModalActions
              loading={addingMember}
              onCancel={() => setShowMemberForm(false)}
              submitLabel="Add Member"
              disabled={!memberEmail.trim()}
            />
          </form>
        </Modal>
      )}

      {/* Create Project Modal */}
      {showProjectForm && (
        <Modal
          title="Create Project"
          onClose={() => setShowProjectForm(false)}
        >
          <form onSubmit={handleCreateProject} className="space-y-5">
            <FormInput
              label="Project Name"
              value={projectName}
              onChange={setProjectName}
              placeholder="e.g. Developer Collaboration App"
              required
              minLength={2}
              maxLength={100}
            />

            <FormTextarea
              label="Description (Optional)"
              value={projectDescription}
              onChange={setProjectDescription}
              placeholder="Describe your project..."
            />

            <div>
              <FormLabel>Workspace</FormLabel>
              <select
                value={projectWorkspaceId}
                onChange={(event) =>
                  setProjectWorkspaceId(event.target.value)
                }
                required
                className="form-control"
              >
                <option value="">Select a workspace</option>
                {workspaces.map((workspace) => (
                  <option key={workspace.id} value={workspace.id}>
                    {workspace.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FormLabel>Priority</FormLabel>
                <select
                  value={projectPriority}
                  onChange={(event) => setProjectPriority(event.target.value)}
                  className="form-control"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </div>

              <div>
                <FormLabel>Due Date (Optional)</FormLabel>
                <input
                  type="date"
                  value={projectDueDate}
                  onChange={(event) => setProjectDueDate(event.target.value)}
                  className="form-control"
                />
              </div>
            </div>

            {createProjectError && (
              <FormError message={createProjectError} />
            )}

            <ModalActions
              loading={creatingProject}
              onCancel={() => setShowProjectForm(false)}
              submitLabel="Create Project"
              disabled={!projectWorkspaceId || projectName.trim().length < 2}
            />
          </form>
        </Modal>
      )}

      {/* Create Task Modal */}
      {showTaskForm && (
        <Modal title="Create Task" onClose={() => setShowTaskForm(false)}>
          <form onSubmit={handleCreateTask} className="space-y-5">
            <FormInput
              label="Task Title"
              value={taskTitle}
              onChange={setTaskTitle}
              placeholder="e.g. Build login page"
              required
              minLength={2}
              maxLength={100}
            />

            <FormTextarea
              label="Description (Optional)"
              value={taskDescription}
              onChange={setTaskDescription}
              placeholder="Describe what needs to be done..."
            />

            <div>
              <FormLabel>Project</FormLabel>
              <select
                value={taskProjectId}
                onChange={(event) => {
                  setTaskProjectId(event.target.value)
                  setTaskAssigneeId('')
                }}
                required
                className="form-control"
              >
                <option value="">Select a project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <FormLabel>Assign To (Optional)</FormLabel>
              <select
                value={taskAssigneeId}
                onChange={(event) => setTaskAssigneeId(event.target.value)}
                disabled={!taskProjectId}
                className="form-control"
              >
                <option value="">Unassigned</option>
                {selectedWorkspaceMembers.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name} ({member.role})
                  </option>
                ))}
              </select>

              <p className="mt-2 text-xs text-slate-500">
                {taskProjectId
                  ? 'Choose a member of this project’s workspace.'
                  : 'Select a project first.'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <FormLabel>Priority</FormLabel>
                <select
                  value={taskPriority}
                  onChange={(event) => setTaskPriority(event.target.value)}
                  className="form-control"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </div>

              <div>
                <FormLabel>Due Date (Optional)</FormLabel>
                <input
                  type="date"
                  value={taskDueDate}
                  onChange={(event) => setTaskDueDate(event.target.value)}
                  className="form-control"
                />
              </div>
            </div>

            {createTaskError && <FormError message={createTaskError} />}

            <ModalActions
              loading={creatingTask}
              onCancel={() => setShowTaskForm(false)}
              submitLabel="Create Task"
              disabled={!taskProjectId || taskTitle.trim().length < 2}
            />
          </form>
        </Modal>
      )}
    </div>
  )
}

// Reusable components
function StatCard({
  label,
  value,
  icon,
  color,
  note,
}: {
  label: string
  value: string | number
  icon: ReactNode
  color: string
  note: string
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#111c31] p-6">
      <p className="text-sm text-slate-400">{label}</p>
      <div className="mt-4 flex items-end justify-between">
        <h3 className="text-3xl font-bold">{value}</h3>
        <span className={`rounded-lg bg-slate-800 p-3 ${color}`}>
          {icon}
        </span>
      </div>
      <p className={`mt-3 text-xs ${color}`}>{note}</p>
    </div>
  )
}

function LoadingPanel({ message }: { message: string }) {
  return (
    <div className="flex items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-[#111c31] p-10 text-slate-400">
      <LoaderCircle size={22} className="animate-spin" />
      {message}
    </div>
  )
}

function ErrorPanel({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-400">
      {message}
      <button
        onClick={onRetry}
        className="ml-3 rounded-lg border border-red-500/30 px-3 py-2 text-xs hover:bg-red-500/10"
      >
        Try again
      </button>
    </div>
  )
}

function EmptyPanel({
  icon,
  title,
  description,
  buttonText,
  onClick,
  disabled,
}: {
  icon: ReactNode
  title: string
  description: string
  buttonText: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-700 bg-[#111c31] p-10 text-center">
      <div className="mx-auto mb-4 text-slate-500">{icon}</div>
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-slate-400">{description}</p>
      <button
        onClick={onClick}
        disabled={disabled}
        className="mt-5 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-300 disabled:opacity-50"
      >
        {buttonText}
      </button>
    </div>
  )
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4">
      <div className="my-8 w-full max-w-md rounded-2xl border border-slate-700 bg-[#0f172a] p-6 shadow-2xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">{title}</h2>
            <p className="mt-1 text-sm text-slate-400">
              Enter the details below.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close form"
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function FormLabel({ children }: { children: ReactNode }) {
  return (
    <label className="mb-2 block text-sm font-medium text-slate-300">
      {children}
    </label>
  )
}

function FormInput({
  label,
  value,
  onChange,
  placeholder,
  required,
  minLength,
  maxLength,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  required?: boolean
  minLength?: number
  maxLength?: number
}) {
  return (
    <div>
      <FormLabel>{label}</FormLabel>
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
        className="form-control"
      />
    </div>
  )
}

function FormTextarea({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
}) {
  return (
    <div>
      <FormLabel>{label}</FormLabel>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={500}
        rows={3}
        className="form-control resize-none"
      />
    </div>
  )
}

function FormError({ message }: { message: string }) {
  return (
    <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
      {message}
    </div>
  )
}

function ModalActions({
  loading,
  onCancel,
  submitLabel,
  disabled = false,
}: {
  loading: boolean
  onCancel: () => void
  submitLabel: string
  disabled?: boolean
}) {
  return (
    <div className="flex gap-3 pt-2">
      <button
        type="button"
        onClick={onCancel}
        disabled={loading}
        className="flex-1 rounded-xl border border-slate-700 px-4 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50"
      >
        Cancel
      </button>

      <button
        type="submit"
        disabled={loading || disabled}
        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-400 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? (
          <>
            <LoaderCircle size={17} className="animate-spin" />
            Processing...
          </>
        ) : (
          <>
            <Plus size={17} />
            {submitLabel}
          </>
        )}
      </button>
    </div>
  )
}

export default Dashboard
