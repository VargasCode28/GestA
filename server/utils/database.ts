import pg from 'pg'

const { Pool } = pg

let pool: pg.Pool | undefined

export function useDatabase() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL?.trim()
    if (!connectionString) {
      throw new Error('Configura DATABASE_URL en el entorno del servidor antes de usar la base de datos.')
    }

    pool = new Pool({
      connectionString,
    })
  }

  return pool
}
