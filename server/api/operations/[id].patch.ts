import { requireUserId } from '../../utils/require-user'

type ResourceType = 'orders' | 'deliveries' | 'inventory'

const orderStatuses = ['pending', 'preparing', 'shipped', 'delivered', 'cancelled'] as const
const deliveryStatuses = ['scheduled', 'in_transit', 'delivered', 'delayed', 'cancelled'] as const

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const id = getRouterParam(event, 'id')
  const body = await readBody<Record<string, unknown>>(event)

  if (!id || !isUuid(id)) {
    throw createError({ statusCode: 400, statusMessage: 'El registro indicado no es válido' })
  }

  if (!body || !isResourceType(body.resourceType)) {
    throw createError({ statusCode: 400, statusMessage: 'Selecciona un módulo válido' })
  }

  const database = useDatabase()
  let result

  if (body.resourceType === 'orders') {
    if (typeof body.status !== 'string' || !orderStatuses.includes(body.status as typeof orderStatuses[number])) {
      throw createError({ statusCode: 400, statusMessage: 'Selecciona un estado de pedido válido' })
    }

    result = await database.query(
      `
        UPDATE operations_orders
        SET status = $1
        WHERE id = $2 AND user_id = $3
        RETURNING id, status
      `,
      [body.status, id, userId],
    )
  }
  else if (body.resourceType === 'deliveries') {
    if (typeof body.status !== 'string' || !deliveryStatuses.includes(body.status as typeof deliveryStatuses[number])) {
      throw createError({ statusCode: 400, statusMessage: 'Selecciona un estado de entrega válido' })
    }

    result = await database.query(
      `
        UPDATE operations_deliveries
        SET status = $1
        WHERE id = $2 AND user_id = $3
        RETURNING id, status
      `,
      [body.status, id, userId],
    )
  }
  else {
    if (!isNonNegativeNumber(body.quantity)) {
      throw createError({ statusCode: 400, statusMessage: 'La existencia debe ser igual o mayor que cero' })
    }
    if (body.minimumQuantity !== undefined && !isNonNegativeNumber(body.minimumQuantity)) {
      throw createError({ statusCode: 400, statusMessage: 'El mínimo debe ser igual o mayor que cero' })
    }

    result = await database.query(
      `
        UPDATE operations_inventory
        SET quantity = $1,
            minimum_quantity = COALESCE($2, minimum_quantity),
            updated_at = NOW()
        WHERE id = $3 AND user_id = $4
        RETURNING id, quantity::float8 AS quantity, minimum_quantity::float8 AS "minimumQuantity"
      `,
      [body.quantity, body.minimumQuantity ?? null, id, userId],
    )
  }

  if (!result.rows[0]) {
    throw createError({ statusCode: 404, statusMessage: 'No se encontró el registro' })
  }

  return { resourceType: body.resourceType, item: result.rows[0] }
})

function isResourceType(value: unknown): value is ResourceType {
  return value === 'orders' || value === 'deliveries' || value === 'inventory'
}
