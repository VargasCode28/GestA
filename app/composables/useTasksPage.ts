import { useTaskStore, type Task, type TaskPriority } from '../stores/tasks'

type TaskFilter = 'all' | 'pending' | 'completed'
type TaskSort = 'dueDate' | 'priority' | 'title'

interface TaskUser {
  id: string
  name: string
  email: string
}

export function useTasksPage() {
  const user = ref<TaskUser | null>(null)
  const taskStore = useTaskStore()
  const tasks = computed(() => taskStore.tasks)
  const profileLoading = ref(true)
  const loading = computed(() => profileLoading.value || taskStore.loading)
  const loadError = computed(() => taskStore.loadError)
  const saving = ref(false)
  const loggingOut = ref(false)
  const updatingTaskId = ref('')
  const deletingTaskId = ref('')
  const feedbackMessage = ref('')
  const feedbackType = ref<'success' | 'error'>('success')
  const route = useRoute()
  const activeView = computed(() => route.query.view === 'calendar' ? 'calendar' : 'list')
  const activeFilter = ref<TaskFilter>('all')
  const taskSort = ref<TaskSort>('dueDate')
  const showImportPanel = ref(false)
  const draftTitle = ref('')
  const draftDescription = ref('')
  const draftPriority = ref<TaskPriority>('media')
  const draftDueDate = ref('')
  const calendarMonth = ref(new Date(new Date().getFullYear(), new Date().getMonth(), 1))

  const taskFilters: { value: TaskFilter, label: string }[] = [
    { value: 'all', label: 'Todas' },
    { value: 'pending', label: 'Pendientes' },
    { value: 'completed', label: 'Completadas' },
  ]
  const weekdayLabels = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
  const todayKey = formatDateKey(new Date())
  const todayLabel = new Intl.DateTimeFormat('es', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())

  const firstName = computed(() => user.value?.name.trim().split(/\s+/)[0] || 'de nuevo')
  const pendingTasks = computed(() => tasks.value.filter(task => !task.completed))
  const completedTasks = computed(() => tasks.value.filter(task => task.completed))
  const tasksDueToday = computed(() =>
    pendingTasks.value.filter(task => task.dueDate === todayKey).length,
  )
  const visibleTasks = computed(() => {
    const filtered = tasks.value.filter((task) => {
      if (activeFilter.value === 'pending') return !task.completed
      if (activeFilter.value === 'completed') return task.completed
      return true
    })

    return [...filtered].sort((a, b) => {
      if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed)

      if (taskSort.value === 'priority') {
        const priorityRank: Record<TaskPriority, number> = { alta: 0, media: 1, baja: 2 }
        const priorityDifference = priorityRank[a.priority] - priorityRank[b.priority]
        if (priorityDifference !== 0) return priorityDifference
      }

      if (taskSort.value === 'title') {
        const titleDifference = a.title.localeCompare(b.title, 'es', { sensitivity: 'base' })
        if (titleDifference !== 0) return titleDifference
      }

      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate)
      if (a.dueDate && !b.dueDate) return -1
      if (!a.dueDate && b.dueDate) return 1
      return b.createdAt.localeCompare(a.createdAt)
    })
  })
  const calendarMonthLabel = computed(() =>
    new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' }).format(calendarMonth.value),
  )
  const calendarCells = computed(() => {
    const year = calendarMonth.value.getFullYear()
    const month = calendarMonth.value.getMonth()
    const firstWeekdayOffset = (new Date(year, month, 1).getDay() + 6) % 7
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const cellCount = Math.ceil((firstWeekdayOffset + daysInMonth) / 7) * 7

    return Array.from({ length: cellCount }, (_, index) => {
      const date = new Date(year, month, index - firstWeekdayOffset + 1)
      const dateKey = formatDateKey(date)

      return {
        dateKey,
        day: date.getDate(),
        inCurrentMonth: date.getMonth() === month,
        tasks: tasks.value.filter(task => task.dueDate === dateKey),
      }
    })
  })

  onMounted(() => {
    void loadWorkspace()
  })

  async function loadWorkspace() {
    profileLoading.value = true
    taskStore.loadError = ''

    try {
      const profile = await $fetch<TaskUser>('/api/auth/me')
      user.value = profile
      await taskStore.loadForUser(profile.id)
    }
    catch (error: any) {
      if (error?.statusCode === 401 || error?.status === 401) {
        taskStore.clear()
        await navigateTo('/auth/login')
        return
      }

      taskStore.loadError = 'Revisa tu conexión e inténtalo otra vez.'
    }
    finally {
      profileLoading.value = false
    }
  }

  async function createTask() {
    if (!draftTitle.value.trim() || saving.value) return

    saving.value = true
    clearFeedback()

    try {
      await taskStore.createTask({
        title: draftTitle.value.trim(),
        description: draftDescription.value.trim(),
        priority: draftPriority.value,
        dueDate: draftDueDate.value || null,
      })

      draftTitle.value = ''
      draftDescription.value = ''
      draftPriority.value = 'media'
      draftDueDate.value = ''
      showFeedback('Tarea añadida a tu lista.', 'success')
    }
    catch (error: any) {
      showFeedback(error?.data?.statusMessage || 'No se pudo guardar la tarea. Inténtalo de nuevo.', 'error')
    }
    finally {
      saving.value = false
    }
  }

  function handleTasksImported(count: number) {
    showImportPanel.value = false
    showFeedback(`${count} ${count === 1 ? 'tarea importada' : 'tareas importadas'} correctamente.`, 'success')
  }

  async function toggleTask(task: Task) {
    if (updatingTaskId.value) return

    updatingTaskId.value = task.id
    clearFeedback()

    try {
      await taskStore.setCompleted(task.id, !task.completed)
    }
    catch {
      showFeedback('No se pudo actualizar la tarea. Inténtalo otra vez.', 'error')
    }
    finally {
      updatingTaskId.value = ''
    }
  }

  async function deleteTask(task: Task) {
    if (deletingTaskId.value || !window.confirm(`¿Eliminar la tarea “${task.title}”?`)) return

    deletingTaskId.value = task.id
    clearFeedback()

    try {
      await taskStore.deleteTask(task.id)
      showFeedback('Tarea eliminada.', 'success')
    }
    catch {
      showFeedback('No se pudo eliminar la tarea. Inténtalo otra vez.', 'error')
    }
    finally {
      deletingTaskId.value = ''
    }
  }

  async function handleLogout() {
    loggingOut.value = true

    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
      taskStore.clear()
      user.value = null
      await navigateTo('/auth/login')
    }
    catch {
      showFeedback('No se pudo cerrar la sesión. Inténtalo de nuevo.', 'error')
    }
    finally {
      loggingOut.value = false
    }
  }

  function changeMonth(offset: number) {
    calendarMonth.value = new Date(
      calendarMonth.value.getFullYear(),
      calendarMonth.value.getMonth() + offset,
      1,
    )
  }

  function formatDateKey(date: Date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  function formatTaskDate(dateString: string) {
    const dateOnly = dateString.slice(0, 10)

    return new Intl.DateTimeFormat('es', {
      day: 'numeric',
      month: 'short',
    }).format(new Date(`${dateOnly}T12:00:00`))
  }

  function dueDateLabel(task: Task) {
    if (task.dueDate === todayKey) return 'Hoy'
    if (task.dueDate && task.dueDate < todayKey) return `Vencida · ${formatTaskDate(task.dueDate)}`
    return task.dueDate ? formatTaskDate(task.dueDate) : ''
  }

  function isOverdue(task: Task) {
    return !task.completed && Boolean(task.dueDate && task.dueDate < todayKey)
  }

  function priorityLabel(priority: TaskPriority) {
    if (priority === 'alta') return 'Prioridad alta'
    if (priority === 'baja') return 'Prioridad baja'
    return 'Prioridad normal'
  }

  function showFeedback(message: string, type: 'success' | 'error') {
    feedbackMessage.value = message
    feedbackType.value = type
  }

  function clearFeedback() {
    feedbackMessage.value = ''
  }

  return {
    user,
    taskStore,
    tasks,
    profileLoading,
    loading,
    loadError,
    saving,
    loggingOut,
    updatingTaskId,
    deletingTaskId,
    feedbackMessage,
    feedbackType,
    activeView,
    activeFilter,
    taskSort,
    showImportPanel,
    draftTitle,
    draftDescription,
    draftPriority,
    draftDueDate,
    calendarMonth,
    taskFilters,
    weekdayLabels,
    todayKey,
    todayLabel,
    firstName,
    pendingTasks,
    completedTasks,
    tasksDueToday,
    visibleTasks,
    calendarMonthLabel,
    calendarCells,
    loadWorkspace,
    createTask,
    handleTasksImported,
    toggleTask,
    deleteTask,
    handleLogout,
    changeMonth,
    formatTaskDate,
    dueDateLabel,
    isOverdue,
    priorityLabel,
    showFeedback,
    clearFeedback,
  }
}
