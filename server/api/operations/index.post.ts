import { randomUUID } from 'node:crypto'
import { requireUserId } from '../../utils/require-user'
import { calculateVatAmount, CHILE_VAT_RATE_PERCENT } from '../../../shared/operations'

type ResourceType = 'orders' | 'deliveries' | 'inventory'

function isResourceType(value: unknown): value is ResourceType {
  return value === 'orders' || value === 'deliveries' || value === 'inventory'
}

function requiredText(value: unknown, label: string, maximum: number) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maximum) {
    throw createError({ statusCode: 400, statusMessage: `${label} es obligatorio y no debe superar ${maximum} caracteres` })
  }

  return value.trim()
}

function nonNegativeNumber(value: unknown, label: string) {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw createError({ statusCode: 400, statusMessage: `${label} debe ser un número igual o mayor que cero` })
  }

  return parsed
}

function positiveInteger(value: unknown, label: string) {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw createError({ statusCode: 400, statusMessage: `${label} debe ser un número entero mayor que cero` })
  }

  return parsed
}

function nonNegativeInteger(value: unknown, label: string) {
  const parsed = typeof value === 'number' ? value : Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > 999999999999) {
    throw createError({ statusCode: 400, statusMessage: `${label} debe ser un monto en pesos igual o mayor que cero` })
  }

  return parsed
}

function nullableDate(value: unknown, label: string) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw createError({ statusCode: 400, statusMessage: `${label} no es una fecha válida` })
  }

  const parsed = new Date(`${value}T00:00:00.000Z`)
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw createError({ statusCode: 400, statusMessage: `${label} no es una fecha válida` })
  }

  return value
}

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const body = await readBody<Record<string, unknown>>(event)

  if (!body || !isResourceType(body.resourceType)) {
    throw createError({ statusCode: 400, statusMessage: 'Selecciona un módulo válido' })
  }

  const database = useDatabase()
  const id = randomUUID()

  if (body.resourceType === 'orders') {
    const customerName = requiredText(body.customerName, 'El nombre del cliente', 120)
    const productName = requiredText(body.productName, 'El producto', 160)
    const quantity = positiveInteger(body.quantity, 'La cantidad')
    const netAmount = nonNegativeInteger(body.netAmount, 'El monto neto')
    const vatAmount = calculateVatAmount(netAmount)
    const totalAmount = netAmount + vatAmount
    const dueDate = nullableDate(body.dueDate, 'La fecha del pedido')
    const result = await database.query(
      `
        INSERT INTO operations_orders (
          id, user_id, customer_name, product_name, quantity, net_amount, vat_rate, vat_amount, total_amount, due_date
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING
          id,
          customer_name AS "customerName",
          product_name AS "productName",
          quantity,
          net_amount::float8 AS "netAmount",
          vat_rate::float8 AS "vatRate",
          vat_amount::float8 AS "vatAmount",
          total_amount::float8 AS "totalAmount",
          TO_CHAR(due_date, 'YYYY-MM-DD') AS "dueDate",
          status,
          created_at AS "createdAt"
      `,
      [
        id,
        userId,
        customerName,
        productName,
        quantity,
        netAmount,
        CHILE_VAT_RATE_PERCENT,
        vatAmount,
        totalAmount,
        dueDate,
      ],
    )

    return { resourceType: body.resourceType, item: result.rows[0] }
  }

  if (body.resourceType === 'deliveries') {
    const recipient = requiredText(body.recipient, 'El destinatario', 120)
    const address = requiredText(body.address, 'La dirección', 300)
    const scheduledDate = nullableDate(body.scheduledDate, 'La fecha de entrega')
    const orderId = body.orderId === undefined || body.orderId === '' ? null : body.orderId

    if (orderId !== null) {
      if (typeof orderId !== 'string' || !isUuid(orderId)) {
        throw createError({ statusCode: 400, statusMessage: 'Selecciona un pedido válido' })
      }

      const order = await database.query(
        'SELECT id FROM operations_orders WHERE id = $1 AND user_id = $2',
        [orderId, userId],
      )
      if (!order.rows[0]) {
        throw createError({ statusCode: 400, statusMessage: 'El pedido seleccionado no existe' })
      }
    }

    const result = await database.query(
      `
        INSERT INTO operations_deliveries (id, user_id, order_id, recipient, address, scheduled_date)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING
          id,
          order_id AS "orderId",
          recipient,
          address,
          TO_CHAR(scheduled_date, 'YYYY-MM-DD') AS "scheduledDate",
          status,
          created_at AS "createdAt"
      `,
      [id, userId, orderId, recipient, address, scheduledDate],
    )

    return { resourceType: body.resourceType, item: result.rows[0] }
  }

  const productName = requiredText(body.productName, 'El producto', 160)
  const sku = typeof body.sku === 'string' ? body.sku.trim().slice(0, 80) : ''
  const quantity = nonNegativeNumber(body.quantity, 'La existencia')
  const minimumQuantity = nonNegativeNumber(body.minimumQuantity, 'El mínimo de existencia')
  const unit = requiredText(body.unit || 'unidades', 'La unidad', 24)
  const result = await database.query(
    `
      INSERT INTO operations_inventory (id, user_id, sku, product_name, quantity, minimum_quantity, unit)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING
        id,
        sku,
        product_name AS "productName",
        quantity::float8 AS quantity,
        minimum_quantity::float8 AS "minimumQuantity",
        unit,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
    `,
    [id, userId, sku, productName, quantity, minimumQuantity, unit],
  )

  return { resourceType: body.resourceType, item: result.rows[0] }
})

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}
