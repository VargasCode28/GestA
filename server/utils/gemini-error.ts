export function createGeminiRequestError(error: unknown) {
  const status = upstreamStatus(error)

  if (status === 503) {
    return createError({
      statusCode: 503,
      statusMessage: 'Gemini está temporalmente con alta demanda. Espera un momento y vuelve a intentarlo; tu clave fue aceptada.',
    })
  }
  if (status === 429) {
    return createError({
      statusCode: 429,
      statusMessage: 'Gemini alcanzó un límite de uso o cuota. Revisa el uso de tu proyecto en Google AI Studio.',
    })
  }
  if (status === 401 || status === 403 || status === 400) {
    return createError({
      statusCode: 502,
      statusMessage: 'Gemini rechazó la solicitud. Revisa que la clave de AI Studio sea válida y tenga acceso a la API.',
    })
  }

  return createError({
    statusCode: 502,
    statusMessage: 'No se pudo conectar con Gemini. Inténtalo otra vez en unos momentos.',
  })
}

function upstreamStatus(error: unknown) {
  if (typeof error !== 'object' || error === null || !('statusCode' in error)) return null
  return typeof error.statusCode === 'number' ? error.statusCode : null
}
