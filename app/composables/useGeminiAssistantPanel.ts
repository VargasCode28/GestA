import { useEnglishStore, type LearnedEnglishWord } from '../stores/english'
import type { BrowserSpeechRecognition, BrowserSpeechWindow } from '../utils/browser-speech'

type AssistantContext = 'tasks' | 'operations' | 'english'
type TaskPriority = 'baja' | 'media' | 'alta'

interface ChatMessage {
  id: string
  role: 'user' | 'model'
  text: string
  assessment?: EnglishAssessment
  vocabulary?: VocabularySuggestion[]
}

interface VocabularySuggestion extends LearnedEnglishWord {
  note: string
}

type EnglishAssessment =
  | { status: 'correct', corrected: string, explanation: string }
  | { status: 'corrected', corrected: string, explanation: string }
  | { status: 'not_applicable' }

interface TaskSuggestion {
  id: string
  title: string
  description: string
  priority: TaskPriority
}

interface AssistantConversationState {
  messages: ChatMessage[]
  draft: string
  chatError: string
  planError: string
  successMessage: string
  vocabularyError: string
  suggestions: TaskSuggestion[]
  selectedIds: string[]
  sending: boolean
  generatingPlan: boolean
  savingTasks: boolean
}

function createConversationState(): AssistantConversationState {
  return {
    messages: [],
    draft: '',
    chatError: '',
    planError: '',
    successMessage: '',
    vocabularyError: '',
    suggestions: [],
    selectedIds: [],
    sending: false,
    generatingPlan: false,
    savingTasks: false,
  }
}

export function useGeminiAssistantPanel() {
  const route = useRoute()
  const englishStore = useEnglishStore()
  const { openRequest, clearRequest } = useGeminiAssistantRequest()
  const trigger = ref<HTMLButtonElement | null>(null)
  const dialog = ref<HTMLDialogElement | null>(null)
  const history = ref<HTMLElement | null>(null)
  const dialogOpen = ref(false)
  const conversations = reactive<Record<AssistantContext, AssistantConversationState>>({
    tasks: createConversationState(),
    operations: createConversationState(),
    english: createConversationState(),
  })
  const speechRecognitionSupported = ref(false)
  const speechSynthesisSupported = ref(false)
  const voiceCapabilitiesChecked = ref(false)
  const isListening = ref(false)
  const voiceModeEnabled = ref(false)
  const voiceError = ref('')
  const speakingMessageId = ref('')
  let activeVoiceRecognition: BrowserSpeechRecognition | null = null
  let voiceRecognitionSession = 0

  const context = computed<AssistantContext>(() => {
    if (route.path === '/operations') return 'operations'
    if (route.path === '/english') return 'english'
    return 'tasks'
  })
  const activeConversation = computed(() => conversations[context.value])
  const messages = computed(() => activeConversation.value.messages)
  const draft = computed({
    get: () => activeConversation.value.draft,
    set: (value: string) => { activeConversation.value.draft = value },
  })
  const chatError = computed({
    get: () => activeConversation.value.chatError,
    set: (value: string) => { activeConversation.value.chatError = value },
  })
  const planError = computed({
    get: () => activeConversation.value.planError,
    set: (value: string) => { activeConversation.value.planError = value },
  })
  const successMessage = computed({
    get: () => activeConversation.value.successMessage,
    set: (value: string) => { activeConversation.value.successMessage = value },
  })
  const vocabularyError = computed({
    get: () => activeConversation.value.vocabularyError,
    set: (value: string) => { activeConversation.value.vocabularyError = value },
  })
  const suggestions = computed({
    get: () => activeConversation.value.suggestions,
    set: (value: TaskSuggestion[]) => { activeConversation.value.suggestions = value },
  })
  const selectedIds = computed({
    get: () => activeConversation.value.selectedIds,
    set: (value: string[]) => { activeConversation.value.selectedIds = value },
  })
  const sending = computed(() => activeConversation.value.sending)
  const generatingPlan = computed(() => activeConversation.value.generatingPlan)
  const savingTasks = computed(() => activeConversation.value.savingTasks)
  const isAvailableRoute = computed(() =>
    ['/tasks', '/operations', '/english'].includes(route.path),
  )
  const canCreateTasks = computed(() => context.value !== 'english')
  const hasReply = computed(() => activeConversation.value.messages.some(message => message.role === 'model'))
  const contextLabel = computed(() => ({
    tasks: 'COMPAÑERO DE PRODUCTIVIDAD',
    operations: 'IDEAS PARA TU NEGOCIO',
    english: 'ALEX · COACH DE INGLÉS',
  })[context.value])
  const fabLabel = computed(() => context.value === 'english' ? 'Hablar con Alex' : 'Ideas con Gemini')
  const dialogTitle = computed(() => context.value === 'english' ? 'Practica inglés con Alex' : '¿Qué tienes en mente?')
  const welcomeMessage = computed(() => ({
    tasks: '¡Hola! Cuéntame qué quieres lograr y te ayudo a ordenar tus ideas.',
    operations: '¡Hola! Cuéntame qué tienes en mente y pensamos ideas para tu negocio.',
    english: "Hi! I'm Alex, your AI English coach. Send a sentence in English and I'll mark it green or help you correct it in red and green.",
  })[context.value])
  const starterPrompts = computed(() => ({
    tasks: [
      'Ayúdame a priorizar mis tareas para esta semana.',
      'Divide una tarea grande en pasos pequeños.',
      'Dame ideas para organizar mejor mi día.',
    ],
    operations: [
      '¿Qué servicios de software podría ofrecer a mis clientes?',
      '¿Cómo mejoro los pedidos y entregas de un negocio pequeño?',
      '¿Qué funciones útiles podría agregar a GestA?',
    ],
    english: [
      "Let's practice introducing myself at work. Please correct my mistakes.",
      "Let's practice a conversation about my work in tech. Correct one or two mistakes.",
      "Let's do a software job interview in English, one question at a time.",
    ],
  })[context.value])

  onMounted(() => {
    const speechWindow = window as BrowserSpeechWindow
    speechRecognitionSupported.value = Boolean(
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition,
    )
    speechSynthesisSupported.value = 'speechSynthesis' in window
    voiceCapabilitiesChecked.value = true
  })

  watch(context, (nextContext) => {
    if (nextContext === 'english') return

    stopVoiceInput()
    stopVoiceOutput()
    voiceModeEnabled.value = false
  })

  onUnmounted(() => {
    stopVoiceInput()
    stopVoiceOutput()
  })

  async function openDialog() {
    if (dialogOpen.value) return

    dialogOpen.value = true
    await nextTick()
    dialog.value?.showModal()
  }

  watch(openRequest, async (requested) => {
    if (!requested) return

    clearRequest()
    await openDialog()
  })

  function closeDialog() {
    stopVoiceInput()
    stopVoiceOutput()
    dialog.value?.close()
  }

  function handleDialogClose() {
    stopVoiceInput()
    stopVoiceOutput()
    dialogOpen.value = false
    void nextTick(() => trigger.value?.focus())
  }

  function askStarter(text: string) {
    draft.value = text
    void sendMessage()
  }

  async function sendMessage() {
    const requestContext = context.value
    const conversation = conversations[requestContext]
    const text = conversation.draft.trim()
    if (!text || conversation.sending) return

    const userMessage: ChatMessage = { id: `${Date.now()}-user`, role: 'user', text }
    conversation.messages.push(userMessage)
    conversation.draft = ''
    conversation.chatError = ''
    if (requestContext === 'english') voiceError.value = ''
    conversation.planError = ''
    conversation.successMessage = ''
    conversation.suggestions = []
    conversation.selectedIds = []
    conversation.sending = true
    await scrollToLatest(requestContext)

    try {
      const historyMessages = conversation.messages.slice(-16).map(({ role, text }) => ({ role, text }))
      while (
        historyMessages.length > 1
        && historyMessages.reduce((total, message) => total + message.text.length, 0) > 12_000
      ) {
        historyMessages.shift()
      }

      const result = await $fetch<{
        reply: string
        assessment?: EnglishAssessment
        vocabulary?: VocabularySuggestion[]
      }>('/api/operations/ai-chat', {
        method: 'POST',
        body: { context: requestContext, messages: historyMessages },
      })
      userMessage.assessment = requestContext === 'english' ? result.assessment : undefined
      const assistantMessage: ChatMessage = {
        id: `${Date.now()}-model`,
        role: 'model',
        text: result.reply,
        vocabulary: requestContext === 'english' ? result.vocabulary : undefined,
      }
      conversation.messages.push(assistantMessage)
      if (requestContext === 'english' && context.value === 'english' && voiceModeEnabled.value) {
        const correction = userMessage.assessment?.status === 'corrected'
          ? ` A more natural version is: ${userMessage.assessment.corrected}`
          : ''
        speakMessage(`${result.reply}${correction}`, assistantMessage.id)
      }
    }
    catch (error: unknown) {
      conversation.chatError = apiErrorMessage(error, 'No se pudo enviar el mensaje. Inténtalo otra vez.')
    }
    finally {
      conversation.sending = false
      await scrollToLatest(requestContext)
    }
  }

  function toggleVoiceInput() {
    if (isListening.value) {
      stopVoiceInput()
      return
    }

    if (sending.value) return

    const speechWindow = window as BrowserSpeechWindow
    const SpeechRecognitionApi = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition
    if (!SpeechRecognitionApi) {
      voiceError.value = 'El dictado por voz no está disponible en este navegador. Prueba con Chrome o Edge.'
      return
    }

    const recognition = new SpeechRecognitionApi()
    const session = ++voiceRecognitionSession
    activeVoiceRecognition = recognition
    recognition.lang = 'en-US'
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognition.onresult = (event) => {
      if (session !== voiceRecognitionSession) return

      const transcript = event.results[0]?.[0]?.transcript?.trim() || ''
      if (!transcript) {
        voiceError.value = 'No se detectó voz. Inténtalo otra vez.'
        return
      }

      draft.value = transcript
      void sendMessage()
    }
    recognition.onerror = (event) => {
      if (session !== voiceRecognitionSession) return

      voiceError.value = event.error === 'not-allowed'
        ? 'Permite el acceso al micrófono en tu navegador para practicar con voz.'
        : event.error === 'no-speech'
          ? 'No se detectó voz. Inténtalo otra vez.'
          : 'No se pudo reconocer la voz. Puedes escribir tu mensaje.'
      isListening.value = false
      activeVoiceRecognition = null
    }
    recognition.onend = () => {
      if (session !== voiceRecognitionSession) return

      isListening.value = false
      activeVoiceRecognition = null
    }

    try {
      voiceError.value = ''
      voiceModeEnabled.value = true
      isListening.value = true
      recognition.start()
    }
    catch {
      isListening.value = false
      activeVoiceRecognition = null
      voiceError.value = 'No se pudo iniciar el micrófono. Revisa los permisos del navegador.'
    }
  }

  function stopVoiceInput() {
    voiceRecognitionSession++
    const recognition = activeVoiceRecognition
    activeVoiceRecognition = null
    isListening.value = false
    recognition?.stop()
  }

  function toggleVoiceMode() {
    voiceModeEnabled.value = !voiceModeEnabled.value
    if (!voiceModeEnabled.value) stopVoiceOutput()
  }

  function toggleSpeech(text: string, messageId: string) {
    if (speakingMessageId.value === messageId) {
      stopVoiceOutput()
      return
    }

    speakMessage(text, messageId)
  }

  function speakMessage(text: string, messageId: string) {
    if (!speechSynthesisSupported.value) {
      voiceError.value = 'La reproducción de voz no está disponible en este navegador.'
      return
    }

    stopVoiceOutput()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-US'
    utterance.rate = 0.9
    utterance.onend = () => {
      if (speakingMessageId.value === messageId) speakingMessageId.value = ''
    }
    utterance.onerror = () => {
      if (speakingMessageId.value !== messageId) return
      speakingMessageId.value = ''
      voiceError.value = 'No se pudo reproducir la respuesta en voz alta.'
    }
    speakingMessageId.value = messageId
    window.speechSynthesis.speak(utterance)
  }

  function stopVoiceOutput() {
    if (speechSynthesisSupported.value) window.speechSynthesis.cancel()
    speakingMessageId.value = ''
  }

  async function scrollToLatest(expectedContext?: AssistantContext) {
    await nextTick()
    if (expectedContext && context.value !== expectedContext) return
    if (history.value) history.value.scrollTop = history.value.scrollHeight
  }

  function resetConversation() {
    const conversation = conversations[context.value]
    if (conversation.sending) return

    stopVoiceInput()
    stopVoiceOutput()
    conversation.messages = []
    conversation.suggestions = []
    conversation.selectedIds = []
    conversation.draft = ''
    conversation.chatError = ''
    conversation.planError = ''
    conversation.successMessage = ''
    conversation.vocabularyError = ''
    voiceError.value = ''
  }

  function isVocabularySaved(word: VocabularySuggestion) {
    return englishStore.learnedWords.some(
      saved => saved.english.toLowerCase() === word.english.toLowerCase()
        && saved.note === word.note,
    )
  }

  function vocabularyButtonLabel(word: VocabularySuggestion) {
    if (!englishStore.ownerId) return 'Inicia sesión'
    if (isVocabularySaved(word)) return 'Guardada'

    const savedWord = englishStore.learnedWords.find(
      saved => saved.english.toLowerCase() === word.english.toLowerCase(),
    )
    return savedWord ? 'Guardar nota' : 'Guardar en mi cuaderno'
  }

  function saveVocabularyWord(word: VocabularySuggestion) {
    if (!englishStore.ownerId || isVocabularySaved(word)) return

    try {
      englishStore.addLearnedWord(word)
      vocabularyError.value = ''
    }
    catch {
      vocabularyError.value = englishStore.storageError || 'No se pudo guardar la palabra en tu cuaderno.'
    }
  }

  async function generateTaskPlan() {
    const requestContext = context.value
    if (requestContext === 'english') return

    const conversation = conversations[requestContext]
    const brief = conversation.messages
      .map(message => `${message.role === 'user' ? 'Usuario' : 'Gemini'}: ${message.text}`)
      .join('\n\n')
      .slice(-4000)
      .trim()
    if (
      !conversation.messages.some(message => message.role === 'model')
      || brief.length < 20
      || conversation.generatingPlan
    ) return

    conversation.generatingPlan = true
    conversation.planError = ''
    conversation.successMessage = ''
    conversation.suggestions = []
    conversation.selectedIds = []

    try {
      const result = await $fetch<{ tasks: Omit<TaskSuggestion, 'id'>[] }>('/api/operations/ai-plan', {
        method: 'POST',
        body: { clientBrief: brief },
      })
      conversation.suggestions = result.tasks.map((task, index) => ({
        ...task,
        id: `${Date.now()}-${index}`,
      }))
      conversation.selectedIds = conversation.suggestions.map(task => task.id)
    }
    catch (error: unknown) {
      conversation.planError = apiErrorMessage(error, 'No se pudo preparar el plan. Inténtalo otra vez.')
    }
    finally {
      conversation.generatingPlan = false
    }
  }

  function toggleAllSuggestions() {
    const conversation = conversations[context.value]
    conversation.selectedIds = conversation.selectedIds.length === conversation.suggestions.length
      ? []
      : conversation.suggestions.map(task => task.id)
  }

  async function saveTasks() {
    const requestContext = context.value
    if (requestContext === 'english') return

    const conversation = conversations[requestContext]
    const selectedTasks = conversation.suggestions.filter(task => conversation.selectedIds.includes(task.id))
    if (!selectedTasks.length || conversation.savingTasks) return

    conversation.savingTasks = true
    conversation.planError = ''
    conversation.successMessage = ''
    try {
      const result = await $fetch<{ tasks: unknown[] }>('/api/tasks/import', {
        method: 'POST',
        body: {
          tasks: selectedTasks.map(({ title, description, priority }) => ({
            title,
            description,
            priority,
            dueDate: null,
            completed: false,
          })),
        },
      })
      conversation.successMessage = `${result.tasks.length} ${result.tasks.length === 1 ? 'tarea agregada' : 'tareas agregadas'} a Mis tareas.`
      conversation.suggestions = []
      conversation.selectedIds = []
    }
    catch (error: unknown) {
      conversation.planError = apiErrorMessage(error, 'No se pudieron guardar las tareas seleccionadas.')
    }
    finally {
      conversation.savingTasks = false
    }
  }

  function priorityLabel(priority: TaskPriority) {
    if (priority === 'alta') return 'Alta'
    if (priority === 'baja') return 'Baja'
    return 'Normal'
  }

  function apiErrorMessage(error: unknown, fallback: string) {
    if (
      typeof error === 'object'
      && error !== null
      && 'data' in error
      && typeof error.data === 'object'
      && error.data !== null
      && 'statusMessage' in error.data
      && typeof error.data.statusMessage === 'string'
    ) {
      return error.data.statusMessage
    }
    return fallback
  }

  return {
    englishStore,
    trigger,
    dialog,
    history,
    dialogOpen,
    sending,
    generatingPlan,
    savingTasks,
    draft,
    chatError,
    planError,
    successMessage,
    vocabularyError,
    messages,
    suggestions,
    selectedIds,
    speechRecognitionSupported,
    speechSynthesisSupported,
    voiceCapabilitiesChecked,
    isListening,
    voiceModeEnabled,
    voiceError,
    speakingMessageId,
    context,
    isAvailableRoute,
    canCreateTasks,
    hasReply,
    contextLabel,
    fabLabel,
    dialogTitle,
    welcomeMessage,
    starterPrompts,
    openDialog,
    closeDialog,
    handleDialogClose,
    askStarter,
    sendMessage,
    resetConversation,
    isVocabularySaved,
    vocabularyButtonLabel,
    saveVocabularyWord,
    toggleVoiceInput,
    toggleVoiceMode,
    toggleSpeech,
    generateTaskPlan,
    toggleAllSuggestions,
    saveTasks,
    priorityLabel,
  }
}
