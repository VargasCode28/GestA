import { randomBytes, randomUUID, scryptSync } from 'node:crypto'

export default defineEventHandler(async (event) => {
  const body = await readBody<{
    name?: string
    email?: string
    password?: string
  }>(event)

  const name = body.name?.trim()
  const email = body.email?.trim().toLowerCase()
  const password = body.password

  if (!name || !email || !password) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Completa todos los campos',
    })
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Correo electrónico inválido',
    })
  }

  if (password.length < 8) {
    throw createError({
      statusCode: 400,
      statusMessage: 'La contraseña debe tener al menos 8 caracteres',
    })
  }

  const database = useDatabase()
  const existing = await database.query(
    'SELECT id FROM users WHERE email = $1',
    [email],
  )

  if (existing.rowCount) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Ya existe una cuenta con este correo',
    })
  }

  const id = randomUUID()
  const passwordSalt = randomBytes(16).toString('hex')
  const passwordHash = scryptSync(password, passwordSalt, 64).toString('hex')

  await database.query(
    `
      INSERT INTO users (
        id, name, email, password_hash, password_salt
      )
      VALUES ($1, $2, $3, $4, $5)
    `,
    [id, name, email, passwordHash, passwordSalt],
  )

  return { id, name, email }
})
