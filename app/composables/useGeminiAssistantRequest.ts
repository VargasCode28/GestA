export function useGeminiAssistantRequest() {
  const openRequest = useState('geminiAssistantOpenRequest', () => false)

  function requestOpen() {
    openRequest.value = true
  }

  function clearRequest() {
    openRequest.value = false
  }

  return {
    openRequest,
    requestOpen,
    clearRequest,
  }
}
