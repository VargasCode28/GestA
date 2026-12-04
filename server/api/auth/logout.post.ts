export default defineEventHandler(async (event) => {
  const token = getCookie(event, 'auth_token')

  if (token) {
    await useDatabase().query(
      'DELETE FROM sessions WHERE token = $1',
      [token],
    )
  }

  deleteCookie(event, 'auth_token', { path: '/' })

  return { success: true }
})
