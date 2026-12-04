import { requireUserId } from '../../utils/require-user'

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const result = await useDatabase().query(
    `
      SELECT
        id,
        title,
        description,
        priority,
        TO_CHAR(due_date, 'YYYY-MM-DD') AS "dueDate",
        status,
        created_at AS "createdAt"
      FROM tasks
      WHERE user_id = $1
      ORDER BY
        CASE WHEN status = 'done' THEN 1 ELSE 0 END,
        due_date ASC NULLS LAST,
        created_at DESC
    `,
    [userId],
  )

  return result.rows.map((task) => ({
    ...task,
    completed: task.status === 'done',
  }))
})
