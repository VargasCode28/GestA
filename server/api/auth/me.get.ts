export default defineEventHandler(async (event) => {
  const token = getCookie(event, 'auth_token')

  if (!token) {
    throw createError({
      statusCode: 401,
      statusMessage: 'No has iniciado sesión',
    })
  }

  const database = useDatabase()
  const result = await database.query(
    `
      SELECT users.id, users.name, users.email
      FROM sessions
      INNER JOIN users ON users.id = sessions.user_id
      WHERE sessions.token = $1
        AND sessions.expires_at > NOW()
    `,
    [token],
  )

  const user = result.rows[0]

  if (!user) {
    await database.query(
      'DELETE FROM sessions WHERE token = $1',
      [token],
    )

    throw createError({
      statusCode: 401,
      statusMessage: 'Sesión inválida',
    })
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
  }
})
