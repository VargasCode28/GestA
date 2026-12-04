import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

export default defineEventHandler(async (event) => {
  const body = await readBody<{
    email?: string
    password?: string
    acceptTerms?: boolean
  }>(event)
  const email = body.email?.trim().toLowerCase()
  const password = body.password

  if (body.acceptTerms !== true) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Debes aceptar los términos y condiciones',
    })
  }

  if (!email || !password) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Completa todos los campos',
    })
  }

  const database = useDatabase()
  const result = await database.query(
    `
      SELECT id, name, email, password_hash, password_salt
      FROM users
      WHERE email = $1
    `,
    [email],
  )

  const user = result.rows[0]

  if (!user) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Correo o contraseña incorrectos',
    })
  }

  const providedHash = scryptSync(password, user.password_salt, 64)
  const storedHash = Buffer.from(user.password_hash, 'hex')
  const validPassword =
    providedHash.length === storedHash.length
    && timingSafeEqual(providedHash, storedHash)

  if (!validPassword) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Correo o contraseña incorrectos',
    })
  }

  await database.query(
    'UPDATE users SET terms_accepted_at = NOW() WHERE id = $1',
    [user.id],
  )

  const token = randomBytes(32).toString('hex')
  await database.query(
    `
      INSERT INTO sessions (token, user_id, expires_at)
      VALUES ($1, $2, NOW() + INTERVAL '7 days')
    `,
    [token, user.id],
  )

  setCookie(event, 'auth_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  })

  return {
    id: user.id,
    name: user.name,
    email: user.email,
  }
})
