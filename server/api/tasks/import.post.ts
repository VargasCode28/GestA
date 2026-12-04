import { randomUUID } from 'node:crypto'
import { requireUserId } from '../../utils/require-user'

const priorities = ['baja', 'media', 'alta'] as const

function isPriority(value: unknown): value is typeof priorities[number] {
  return typeof value === 'string' && priorities.some(priority => priority === value)
}

function isValidDueDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }

  const parsedDate = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === value
}

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const body = await readBody<{ tasks?: unknown }>(event)

  if (!Array.isArray(body?.tasks) || body.tasks.length === 0 || body.tasks.length > 500) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Selecciona entre 1 y 500 tareas para importar',
    })
  }

  const validatedTasks = body.tasks.map((candidate, index) => {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      throw createError({
        statusCode: 400,
        statusMessage: `La fila ${index + 1} no contiene una tarea válida`,
      })
    }

    const task = candidate as {
      title?: unknown
      description?: unknown
      priority?: unknown
      dueDate?: unknown
      completed?: unknown
    }
    const title = typeof task.title === 'string' ? task.title.trim() : ''
    const description = task.description === undefined ? '' : task.description
    const priority = task.priority === undefined ? 'media' : task.priority
    const dueDate = task.dueDate === undefined || task.dueDate === '' ? null : task.dueDate
    const completed = task.completed === undefined ? false : task.completed

    if (!title || title.length > 160) {
      throw createError({
        statusCode: 400,
        statusMessage: `El título de la fila ${index + 1} debe tener entre 1 y 160 caracteres`,
      })
    }

    if (typeof description !== 'string' || description.length > 1000) {
      throw createError({
        statusCode: 400,
        statusMessage: `La descripción de la fila ${index + 1} no puede superar los 1000 caracteres`,
      })
    }

    if (!isPriority(priority)) {
      throw createError({
        statusCode: 400,
        statusMessage: `La prioridad de la fila ${index + 1} no es válida`,
      })
    }

    if (dueDate !== null && !isValidDueDate(dueDate)) {
      throw createError({
        statusCode: 400,
        statusMessage: `La fecha de la fila ${index + 1} no es válida`,
      })
    }

    if (typeof completed !== 'boolean') {
      throw createError({
        statusCode: 400,
        statusMessage: `El estado de la fila ${index + 1} no es válido`,
      })
    }

    return {
      id: randomUUID(),
      title,
      description,
      priority,
      dueDate,
      completed,
    }
  })

  const parameters: unknown[] = []
  const valueRows = validatedTasks.map((task) => {
    const offset = parameters.length
    parameters.push(
      task.id,
      userId,
      task.title,
      task.description,
      task.priority,
      task.completed ? 'done' : 'pending',
      task.dueDate,
    )

    return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7})`
  })

  const result = await useDatabase().query(
    `
      INSERT INTO tasks (id, user_id, title, description, priority, status, due_date)
      VALUES ${valueRows.join(', ')}
      RETURNING
        id,
        title,
        description,
        priority,
        TO_CHAR(due_date, 'YYYY-MM-DD') AS "dueDate",
        status,
        created_at AS "createdAt"
    `,
    parameters,
  )

  return {
    tasks: result.rows.map(task => ({ ...task, completed: task.status === 'done' })),
  }
})
