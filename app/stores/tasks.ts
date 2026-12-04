import { defineStore } from 'pinia'

export type TaskPriority = 'baja' | 'media' | 'alta'

export interface Task {
  id: string
  title: string
  description: string
  priority: TaskPriority
  dueDate: string | null
  status: 'pending' | 'done'
  completed: boolean
  createdAt: string
}

interface NewTask {
  title: string
  description: string
  priority: TaskPriority
  dueDate: string | null
}

interface ImportedTask extends NewTask {
  completed: boolean
}

export const useTaskStore = defineStore('gesta-tasks', () => {
  const ownerId = ref<string | null>(null)
  const tasks = ref<Task[]>([])
  const loading = ref(false)
  const loadError = ref('')

  async function loadForUser(userId: string) {
    if (ownerId.value !== userId) {
      tasks.value = []
      ownerId.value = userId
    }

    loading.value = true
    loadError.value = ''

    try {
      const savedTasks = await $fetch<Task[]>('/api/tasks')

      if (ownerId.value === userId) {
        tasks.value = savedTasks.map(normalizeTask)
      }
    }
    catch (error) {
      loadError.value = 'Revisa tu conexión e inténtalo otra vez.'
      throw error
    }
    finally {
      loading.value = false
    }
  }

  async function createTask(input: NewTask) {
    const requestOwnerId = ownerId.value

    if (!requestOwnerId) {
      throw new Error('No hay una cuenta activa para guardar la tarea.')
    }

    const savedTask = await $fetch<Task>('/api/tasks', {
      method: 'POST',
      body: input,
    })
    const task = normalizeTask(savedTask)

    if (ownerId.value === requestOwnerId) {
      tasks.value = [task, ...tasks.value]
    }

    return task
  }

  async function importTasks(inputs: ImportedTask[]) {
    const requestOwnerId = ownerId.value

    if (!requestOwnerId) {
      throw new Error('No hay una cuenta activa para importar tareas.')
    }

    const response = await $fetch<{ tasks: Task[] }>('/api/tasks/import', {
      method: 'POST',
      body: { tasks: inputs },
    })
    const importedTasks = response.tasks.map(normalizeTask)

    if (ownerId.value === requestOwnerId) {
      tasks.value = [...importedTasks, ...tasks.value]
    }

    return importedTasks
  }

  async function setCompleted(taskId: string, completed: boolean) {
    const requestOwnerId = ownerId.value

    if (!requestOwnerId) {
      throw new Error('No hay una cuenta activa para actualizar la tarea.')
    }

    const savedTask = await $fetch<Task>(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      body: { completed },
    })
    const updatedTask = normalizeTask(savedTask)

    if (ownerId.value === requestOwnerId) {
      tasks.value = tasks.value.map(task => task.id === taskId ? updatedTask : task)
    }
  }

  async function deleteTask(taskId: string) {
    const requestOwnerId = ownerId.value

    if (!requestOwnerId) {
      throw new Error('No hay una cuenta activa para eliminar la tarea.')
    }

    await $fetch(`/api/tasks/${taskId}`, { method: 'DELETE' })

    if (ownerId.value === requestOwnerId) {
      tasks.value = tasks.value.filter(task => task.id !== taskId)
    }
  }

  function clear() {
    ownerId.value = null
    tasks.value = []
    loading.value = false
    loadError.value = ''
  }

  function normalizeTask(task: Task): Task {
    return {
      ...task,
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : null,
    }
  }

  return {
    ownerId,
    tasks,
    loading,
    loadError,
    loadForUser,
    createTask,
    importTasks,
    setCompleted,
    deleteTask,
    clear,
  }
})
