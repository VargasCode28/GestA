import { requireUserId } from '../../utils/require-user'

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const taskId = getRouterParam(event, 'id')
  const body = await readBody<{ completed?: unknown }>(event)

  if (!taskId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(taskId)) {
    throw createError({ statusCode: 400, statusMessage: 'La tarea indicada no es válida' })
  }

  if (typeof body?.completed !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'Indica si la tarea está completada' })
  }

  const result = await useDatabase().query(
    `
      UPDATE tasks
      SET status = $1
      WHERE id = $2 AND user_id = $3
      RETURNING
        id,
        title,
        description,
        priority,
        TO_CHAR(due_date, 'YYYY-MM-DD') AS "dueDate",
        status,
        created_at AS "createdAt"
    `,
    [body.completed ? 'done' : 'pending', taskId, userId],
  )

  if (!result.rows[0]) {
    throw createError({ statusCode: 404, statusMessage: 'No se encontró la tarea' })
  }

  return { ...result.rows[0], completed: body.completed }
})
