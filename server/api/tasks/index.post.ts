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
  const body = await readBody<{
    title?: unknown
    description?: unknown
    priority?: unknown
    dueDate?: unknown
  }>(event)

  if (!body || typeof body.title !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Escribe un título para la tarea' })
  }

  const title = body.title.trim()
  const description = body.description === undefined ? '' : body.description
  const priority = body.priority === undefined ? 'media' : body.priority
  const dueDate = body.dueDate === undefined || body.dueDate === '' ? null : body.dueDate

  if (!title || title.length > 160) {
    throw createError({ statusCode: 400, statusMessage: 'El título debe tener entre 1 y 160 caracteres' })
  }

  if (typeof description !== 'string' || description.length > 1000) {
    throw createError({ statusCode: 400, statusMessage: 'La descripción no puede superar los 1000 caracteres' })
  }

  if (!isPriority(priority)) {
    throw createError({ statusCode: 400, statusMessage: 'Selecciona una prioridad válida' })
  }

  if (dueDate !== null && !isValidDueDate(dueDate)) {
    throw createError({ statusCode: 400, statusMessage: 'Selecciona una fecha válida' })
  }

  const result = await useDatabase().query(
    `
      INSERT INTO tasks (id, user_id, title, description, priority, due_date)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING
        id,
        title,
        description,
        priority,
        TO_CHAR(due_date, 'YYYY-MM-DD') AS "dueDate",
        status,
        created_at AS "createdAt"
    `,
    [randomUUID(), userId, title, description, priority, dueDate],
  )

  return { ...result.rows[0], completed: false }
})
