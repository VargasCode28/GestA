import { requireUserId } from '../../utils/require-user'

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const taskId = getRouterParam(event, 'id')

  if (!taskId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(taskId)) {
    throw createError({ statusCode: 400, statusMessage: 'La tarea indicada no es válida' })
  }

  const result = await useDatabase().query(
    'DELETE FROM tasks WHERE id = $1 AND user_id = $2 RETURNING id',
    [taskId, userId],
  )

  if (!result.rowCount) {
    throw createError({ statusCode: 404, statusMessage: 'No se encontró la tarea' })
  }

  return { success: true }
})
