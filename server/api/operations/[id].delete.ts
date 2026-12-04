import { requireUserId } from '../../utils/require-user'

type ResourceType = 'orders' | 'deliveries' | 'inventory'

function isResourceType(value: unknown): value is ResourceType {
  return value === 'orders' || value === 'deliveries' || value === 'inventory'
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const id = getRouterParam(event, 'id')
  const resourceType = getQuery(event).resourceType

  if (!id || !isUuid(id)) {
    throw createError({ statusCode: 400, statusMessage: 'El registro indicado no es válido' })
  }
  if (!isResourceType(resourceType)) {
    throw createError({ statusCode: 400, statusMessage: 'Selecciona un módulo válido' })
  }

  const table = {
    orders: 'operations_orders',
    deliveries: 'operations_deliveries',
    inventory: 'operations_inventory',
  }[resourceType]

  const result = await useDatabase().query(
    `DELETE FROM ${table} WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, userId],
  )

  if (!result.rowCount) {
    throw createError({ statusCode: 404, statusMessage: 'No se encontró el registro' })
  }

  return { success: true }
})
