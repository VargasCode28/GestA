export const CHILE_VAT_RATE_PERCENT = 19

export function calculateVatAmount(netAmount: number) {
  if (!Number.isSafeInteger(netAmount) || netAmount < 0) {
    throw new RangeError('El monto neto debe ser un entero no negativo.')
  }

  return Math.round(netAmount * CHILE_VAT_RATE_PERCENT / 100)
}
