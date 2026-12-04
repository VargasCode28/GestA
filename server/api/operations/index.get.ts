import { requireUserId } from '../../utils/require-user'

export default defineEventHandler(async (event) => {
  const userId = await requireUserId(event)
  const database = useDatabase()
  const [orders, deliveries, inventory] = await Promise.all([
    database.query(
      `
        SELECT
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
        FROM operations_orders
        WHERE user_id = $1
        ORDER BY created_at DESC
      `,
      [userId],
    ),
    database.query(
      `
        SELECT
          id,
          order_id AS "orderId",
          recipient,
          address,
          TO_CHAR(scheduled_date, 'YYYY-MM-DD') AS "scheduledDate",
          status,
          created_at AS "createdAt"
        FROM operations_deliveries
        WHERE user_id = $1
        ORDER BY scheduled_date ASC NULLS LAST, created_at DESC
      `,
      [userId],
    ),
    database.query(
      `
        SELECT
          id,
          sku,
          product_name AS "productName",
          quantity::float8 AS quantity,
          minimum_quantity::float8 AS "minimumQuantity",
          unit,
          created_at AS "createdAt",
          updated_at AS "updatedAt"
        FROM operations_inventory
        WHERE user_id = $1
        ORDER BY product_name ASC
      `,
      [userId],
    ),
  ])

  return {
    orders: orders.rows,
    deliveries: deliveries.rows,
    inventory: inventory.rows,
  }
})
