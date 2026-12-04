import type { H3Event } from 'h3'

export async function requireUserId(event: H3Event) {
  const token = getCookie(event, 'auth_token')

  if (!token) {
    throw createError({
      statusCode: 401,
      statusMessage: 'No has iniciado sesión',
    })
  }

  const result = await useDatabase().query(
    `
      SELECT user_id
      FROM sessions
      WHERE token = $1
        AND expires_at > NOW()
    `,
    [token],
  )

  const userId: string | undefined = result.rows[0]?.user_id

  if (!userId) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Sesión inválida',
    })
  }

  return userId
}
