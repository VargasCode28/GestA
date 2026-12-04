import { useEnglishStore, type LearnedEnglishWord } from '../stores/english'
import type { BrowserSpeechRecognition, BrowserSpeechWindow } from '../utils/browser-speech'

export function useEnglishPage() {
type LessonCategory = 'grammar' | 'speaking' | 'career'

interface Phrase {
  english: string
  spanish: string
}

interface Lesson {
  id: string
  category: LessonCategory
  level: string
  title: string
  focus: string
  rule: string
  phrases: Phrase[]
  practice: string
}

interface EnglishUser {
  id: string
  name: string
  email: string
}

interface GrammarExercise {
  id: string
  prompt: string
  before: string
  after: string
  answer: string
  acceptedFullAnswers: string[]
  explanation: string
  word: LearnedEnglishWord
}

interface GrammarFeedback {
  type: 'success' | 'correction' | 'warning'
  title: string
  message: string
  correction?: string
}

const englishStore = useEnglishStore()
const { requestOpen } = useGeminiAssistantRequest()
const user = ref<EnglishUser | null>(null)
const pageError = ref('')
const loggingOut = ref(false)
const speechSupported = ref(false)
const speechRecognitionSupported = ref(false)
const isListening = ref(false)
const activeCategory = ref<'all' | LessonCategory>('grammar')
const openLessonId = ref('introductions')
const grammarReferenceOpen = ref(false)
const grammarExerciseIndex = ref(0)
const grammarAnswer = ref('')
const grammarFeedback = ref<GrammarFeedback | null>(null)
const vocabularyGoal = 500
const notebookOpen = ref(false)
const notebookSearch = ref('')
const notebookDialog = ref<HTMLDialogElement | null>(null)
const notebookTrigger = ref<HTMLButtonElement | null>(null)
let activeRecognition: BrowserSpeechRecognition | null = null
let recognitionSession = 0

const filteredLearnedWords = computed(() => {
  const search = notebookSearch.value.trim().toLowerCase()
  return [...englishStore.learnedWords]
    .sort((left, right) => left.english.localeCompare(right.english, 'en', { sensitivity: 'base' }))
    .filter(word =>
      !search
      || `${word.english} ${word.spanish} ${word.note ?? ''}`.toLowerCase().includes(search),
    )
})

function openGeminiPractice() {
  if (!user.value) return
  requestOpen()
}

async function openNotebook() {
  notebookSearch.value = ''
  notebookOpen.value = true
  await nextTick()
  notebookDialog.value?.showModal()
}

function closeNotebook() {
  notebookDialog.value?.close()
}

function handleNotebookClose() {
  notebookOpen.value = false
  notebookSearch.value = ''
  void nextTick(() => notebookTrigger.value?.focus())
}

const categories: { id: 'all' | LessonCategory, label: string }[] = [
  { id: 'all', label: 'Toda la ruta' },
  { id: 'grammar', label: 'Gramática esencial' },
  { id: 'speaking', label: 'Conversación' },
  { id: 'career', label: 'Carrera en TI' },
]

const stages = [
  { number: '01', category: 'grammar' as const, title: 'Construye tus bases', subtitle: 'Gramática útil' },
  { number: '02', category: 'speaking' as const, title: 'Habla en el trabajo', subtitle: 'Reuniones y colaboración' },
  { number: '03', category: 'career' as const, title: 'Da el siguiente paso', subtitle: 'Entrevistas y perfil TI' },
]

const grammarExercises: GrammarExercise[] = [
  {
    id: 'subject-pronoun',
    prompt: 'Completa con el pronombre personal que corresponde.',
    before: '',
    after: ' is our team lead.',
    answer: 'He',
    acceptedFullAnswers: ['He is our team lead.'],
    explanation: '“He” significa “él”. Los pronombres sujeto más usados son I, you, he, she, it, we y they.',
    word: { english: 'he', spanish: 'él (pronombre sujeto)' },
  },
  {
    id: 'to-be',
    prompt: 'Completa con la forma correcta del verbo “to be”.',
    before: 'I ',
    after: ' a software developer.',
    answer: 'am',
    acceptedFullAnswers: ['I am a software developer.', "I'm a software developer."],
    explanation: 'Con “I” se usa “am”; con “he”, “she” o “it”, “is”; con “you”, “we” o “they”, “are”.',
    word: { english: 'am', spanish: 'soy / estoy (con “I”)' },
  },
  {
    id: 'simple-present',
    prompt: 'Usa el presente simple para hablar de “she”.',
    before: 'She ',
    after: ' code every morning.',
    answer: 'reviews',
    acceptedFullAnswers: ['She reviews code every morning.'],
    explanation: 'En presente simple, con “he”, “she” o “it”, el verbo normalmente termina en “-s”.',
    word: { english: 'reviews', spanish: 'revisa (tercera persona de “review”)' },
  },
  {
    id: 'present-negative',
    prompt: 'Forma una oración negativa en presente simple.',
    before: 'He ',
    after: ' work on weekends.',
    answer: "doesn't",
    acceptedFullAnswers: ['He does not work on weekends.'],
    explanation: 'Con “he”, “she” o “it”, usa “doesn’t” + verbo base. No agregues “-s” a “work”.',
    word: { english: "doesn't", spanish: 'no (negación en presente con he / she / it)' },
  },
  {
    id: 'past-simple',
    prompt: 'Cuenta en pasado lo que hiciste ayer.',
    before: 'Yesterday, I ',
    after: ' a login issue.',
    answer: 'fixed',
    acceptedFullAnswers: ['Yesterday, I fixed a login issue.'],
    explanation: 'El pasado de “fix” es “fixed”; los verbos regulares suelen añadir “-ed”.',
    word: { english: 'fixed', spanish: 'arreglé / solucioné (pasado de “fix”)' },
  },
  {
    id: 'past-question',
    prompt: 'Haz una pregunta sobre algo que ocurrió ayer.',
    before: '',
    after: ' you deploy the fix yesterday?',
    answer: 'Did',
    acceptedFullAnswers: ['Did you deploy the fix yesterday?'],
    explanation: 'Para preguntar en pasado, usa “Did” + sujeto + verbo base: “deploy”, no “deployed”.',
    word: { english: 'did', spanish: 'auxiliar para preguntas en pasado' },
  },
  {
    id: 'future-will',
    prompt: 'Completa la promesa usando futuro.',
    before: 'I ',
    after: ' share an update tomorrow.',
    answer: 'will',
    acceptedFullAnswers: ['I will share an update tomorrow.'],
    explanation: 'Usa “will” antes del verbo base para hablar de una acción futura.',
    word: { english: 'will', spanish: 'auxiliar para expresar futuro' },
  },
  {
    id: 'future-plan',
    prompt: 'Completa con la estructura para un plan futuro.',
    before: 'We ',
    after: ' deploy the update next week.',
    answer: 'are going to',
    acceptedFullAnswers: ['We are going to deploy the update next week.'],
    explanation: 'Usa “am/is/are going to” + verbo base cuando hablas de un plan decidido.',
    word: { english: 'are going to', spanish: 'vamos a (plan futuro con “we”)' },
  },
]

const lessons: Lesson[] = [
  {
    id: 'subject-pronouns',
    category: 'grammar',
    level: 'BASES · A1',
    title: 'Pronombres personales y verbo to be',
    focus: 'Aprende quién realiza la acción y cómo combinarlo con am, is y are.',
    rule: 'Los pronombres sujeto son I (yo), you (tú/ustedes), he (él), she (ella), it (eso), we (nosotros/as) y they (ellos/as). Con “to be”: I am; he/she/it is; you/we/they are.',
    phrases: [
      { english: 'I am a developer.', spanish: 'Yo soy desarrollador/a.' },
      { english: 'She is on the design team.', spanish: 'Ella está en el equipo de diseño.' },
      { english: 'They are software engineers.', spanish: 'Ellos son ingenieros/as de software.' },
    ],
    practice: 'Di quién eres y describe a dos personas de tu equipo usando distintos pronombres.',
  },
  {
    id: 'daily-routines',
    category: 'grammar',
    level: 'GRAMÁTICA · A1–A2',
    title: 'Presente simple',
    focus: 'Úsalo para rutinas, responsabilidades y hechos habituales.',
    rule: 'Con I/you/we/they usa el verbo base: “I work”. Con he/she/it añade -s/-es: “She works”. Para negar usa don’t/doesn’t + verbo base; para preguntar usa Do/Does + sujeto + verbo base.',
    phrases: [
      { english: 'I usually review code in the morning.', spanish: 'Normalmente reviso código por la mañana.' },
      { english: 'She reviews the code every morning.', spanish: 'Ella revisa el código cada mañana.' },
      { english: 'Does your team use TypeScript?', spanish: '¿Tu equipo usa TypeScript?' },
      { english: 'We don’t work on Sundays.', spanish: 'No trabajamos los domingos.' },
    ],
    practice: 'Describe una rutina de trabajo, una tarea que otra persona hace y algo que no hacen.',
  },
  {
    id: 'past-simple-grammar',
    category: 'grammar',
    level: 'GRAMÁTICA · A1–A2',
    title: 'Pasado simple',
    focus: 'Cuenta acciones terminadas y pregunta qué ocurrió.',
    rule: 'En verbos regulares añade -ed: work → worked. Algunos son irregulares: build → built. Para negar usa didn’t + verbo base; para preguntar usa Did + sujeto + verbo base.',
    phrases: [
      { english: 'I fixed a bug yesterday.', spanish: 'Arreglé un error ayer.' },
      { english: 'We built a new dashboard.', spanish: 'Creamos un panel nuevo.' },
      { english: 'Did you test the update?', spanish: '¿Probaste la actualización?' },
      { english: 'I didn’t deploy the change.', spanish: 'No publiqué el cambio.' },
    ],
    practice: 'Cuenta qué hiciste ayer y formula una pregunta sobre una tarea que terminó.',
  },
  {
    id: 'future-forms',
    category: 'grammar',
    level: 'GRAMÁTICA · A2',
    title: 'Futuro: will y going to',
    focus: 'Habla de decisiones, promesas e intenciones planeadas.',
    rule: 'Usa will + verbo base para promesas o decisiones del momento. Usa am/is/are going to + verbo base para planes decididos.',
    phrases: [
      { english: 'I will send the update today.', spanish: 'Enviaré la actualización hoy.' },
      { english: 'We are going to deploy next week.', spanish: 'Vamos a publicar la próxima semana.' },
      { english: 'She is going to learn Python.', spanish: 'Ella va a aprender Python.' },
    ],
    practice: 'Di una promesa para hoy y un plan que ya tengas para la próxima semana.',
  },
  {
    id: 'standup',
    category: 'speaking',
    level: 'CONVERSACIÓN · A2',
    title: 'Participa en una reunión diaria',
    focus: 'Cuenta qué hiciste, qué harás y si tienes algún bloqueo.',
    rule: 'Usa pasado para ayer (“I fixed”), presente continuo para lo que haces (“I’m working on”) y “I’m blocked by…” para un impedimento.',
    phrases: [
      { english: 'Yesterday, I fixed a login issue.', spanish: 'Ayer corregí un problema del inicio de sesión.' },
      { english: 'Today, I’m working on the dashboard.', spanish: 'Hoy estoy trabajando en el panel.' },
      { english: 'I’m blocked by a database error.', spanish: 'Estoy bloqueado/a por un error de base de datos.' },
    ],
    practice: 'Haz un reporte de 20 segundos: ayer, hoy y un bloqueo o una pregunta.',
  },
  {
    id: 'collaboration',
    category: 'speaking',
    level: 'CONVERSACIÓN · A2–B1',
    title: 'Colabora y expresa tu opinión',
    focus: 'Aporta ideas, discrepa con respeto y confirma que entendiste.',
    rule: 'Frases como “I think…”, “Could we…?” y “Let me make sure I understand” mantienen una conversación colaborativa.',
    phrases: [
      { english: 'Could we simplify this function?', spanish: '¿Podríamos simplificar esta función?' },
      { english: 'Let me make sure I understand the goal.', spanish: 'Déjame confirmar que entiendo el objetivo.' },
    ],
    practice: 'Propón una mejora para una tarea y explica brevemente por qué ayudaría al equipo.',
  },
  {
    id: 'debugging',
    category: 'speaking',
    level: 'CONVERSACIÓN · B1',
    title: 'Explica un error técnico',
    focus: 'Describe el síntoma, cómo reproducirlo y lo que ya investigaste.',
    rule: 'Ordena la explicación: “The issue happens when…”, “I reproduced it by…” y “I found that…”.',
    phrases: [
      { english: 'The issue happens when the user submits the form.', spanish: 'El problema ocurre cuando el usuario envía el formulario.' },
      { english: 'I reproduced it and found the cause.', spanish: 'Lo reproduje y encontré la causa.' },
    ],
    practice: 'Explica un error que hayas resuelto: qué pasaba, cómo lo encontraste y qué cambiaste.',
  },
  {
    id: 'interview-story',
    category: 'career',
    level: 'EMPLEO TI · B1',
    title: 'Responde en una entrevista técnica',
    focus: 'Cuenta un proyecto con contexto, acción y resultado.',
    rule: 'Usa una estructura simple: situación (“The challenge was…”), acción (“I built…”), resultado (“As a result…”).',
    phrases: [
      { english: 'The challenge was improving the page load time.', spanish: 'El reto era mejorar el tiempo de carga de la página.' },
      { english: 'As a result, the page loaded twice as fast.', spanish: 'Como resultado, la página cargaba el doble de rápido.' },
    ],
    practice: 'Prepara una historia breve de un proyecto: reto, tu aporte y resultado medible.',
  },
  {
    id: 'professional-profile',
    category: 'career',
    level: 'EMPLEO TI · B1',
    title: 'Presenta tu perfil profesional',
    focus: 'Resume tu especialidad, tus fortalezas y el tipo de rol que buscas.',
    rule: 'Una presentación profesional puede seguir esta secuencia: “I specialize in…”, “I have experience with…” y “I’m looking for…”.',
    phrases: [
      { english: 'I specialize in building accessible web apps.', spanish: 'Me especializo en crear aplicaciones web accesibles.' },
      { english: 'I’m looking for a role where I can grow as an engineer.', spanish: 'Busco un puesto donde pueda crecer como ingeniero/a.' },
    ],
    practice: 'Graba o di en voz alta una presentación de 30 segundos para una entrevista.',
  },
  {
    id: 'workplace-communication',
    category: 'career',
    level: 'EMPLEO TI · B1',
    title: 'Comunícate con un equipo internacional',
    focus: 'Habla de plazos, prioridades, riesgos y próximos pasos.',
    rule: 'Usa “I’ll…” para compromisos, “We may need to…” para riesgos y “Could we agree on…?” para cerrar acuerdos.',
    phrases: [
      { english: 'I’ll share an update by the end of the day.', spanish: 'Compartiré una actualización antes de que termine el día.' },
      { english: 'We may need more time to test this change.', spanish: 'Quizá necesitemos más tiempo para probar este cambio.' },
    ],
    practice: 'Explica un plazo, un posible riesgo y el siguiente paso de un proyecto.',
  },
]

const grammarLessons = computed(() => lessons.filter(lesson => lesson.category === 'grammar'))
const visibleLessons = computed(() =>
  lessons.filter(lesson =>
    lesson.category !== 'grammar'
    && (activeCategory.value === 'all' || lesson.category === activeCategory.value),
  ),
)
const currentGrammarExercise = computed(() => grammarExercises[grammarExerciseIndex.value]!)
const completedCount = computed(() =>
  lessons.filter(lesson => isCompleted(lesson.id)).length,
)
const progressPercent = computed(() =>
  Math.round((completedCount.value / lessons.length) * 100),
)
const vocabularyCount = computed(() => englishStore.learnedWords.length)
const vocabularyProgressPercent = computed(() =>
  Math.min((vocabularyCount.value / vocabularyGoal) * 100, 100),
)
const progressMessage = computed(() => {
  if (completedCount.value === lessons.length) return '¡Ruta completada! Sigue practicando.'
  if (completedCount.value === 0) return 'Tu primera lección te espera.'
  return 'Cada lección te acerca a tu siguiente oportunidad.'
})
const vocabularyProgressMessage = computed(() => {
  if (vocabularyCount.value === 0) return `Guarda tu primera palabra para avanzar hacia la meta de ${vocabularyGoal}.`
  if (vocabularyCount.value >= vocabularyGoal) {
    return `¡Meta de ${vocabularyGoal} palabras alcanzada! Tienes ${vocabularyCount.value} guardadas.`
  }
  const remaining = vocabularyGoal - vocabularyCount.value
  return `Te faltan ${remaining} ${remaining === 1 ? 'palabra' : 'palabras'} para llegar a ${vocabularyGoal}.`
})

onMounted(async () => {
  speechSupported.value = 'speechSynthesis' in window
  const speechWindow = window as BrowserSpeechWindow
  speechRecognitionSupported.value = Boolean(
    speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition,
  )

  try {
    const profile = await $fetch<EnglishUser>('/api/auth/me')
    user.value = profile
    englishStore.loadForUser(profile.id)
  }
  catch (error: any) {
    if (error?.statusCode === 401 || error?.status === 401) {
      englishStore.clear()
      await navigateTo('/auth/login')
      return
    }

    pageError.value = 'No pudimos cargar tu perfil. Inténtalo otra vez.'
  }
})

function isCompleted(lessonId: string) {
  return englishStore.completedLessonIds.includes(lessonId)
}

function toggleLessonOpen(lessonId: string) {
  openLessonId.value = openLessonId.value === lessonId ? '' : lessonId
}

function markLesson(lessonId: string) {
  try {
    englishStore.toggleLesson(lessonId)
  }
  catch (error: any) {
    pageError.value = error?.message || 'No se pudo guardar tu progreso.'
  }
}

function speak(text: string) {
  if (!speechSupported.value) return

  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'en-US'
  utterance.rate = 0.88
  window.speechSynthesis.speak(utterance)
}

function normalizeGrammarAnswer(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[.!?]+$/, '')
    .replace(/\s+/g, ' ')
}

function checkGrammarAnswer() {
  if (!user.value) return

  const exercise = currentGrammarExercise.value
  const answer = normalizeGrammarAnswer(grammarAnswer.value)
  if (!answer) {
    grammarFeedback.value = {
      type: 'correction',
      title: 'Escribe tu respuesta',
      message: 'Completa el espacio y vuelve a revisar.',
    }
    return
  }

  const isCorrect = [exercise.answer, ...exercise.acceptedFullAnswers]
    .some(accepted => normalizeGrammarAnswer(accepted) === answer)

  if (!isCorrect) {
    grammarFeedback.value = {
      type: 'correction',
      title: 'Casi. Revisa la regla.',
      message: exercise.explanation,
      correction: exercise.answer,
    }
    return
  }

  try {
    englishStore.addLearnedWord(exercise.word)
    grammarFeedback.value = {
      type: 'success',
      title: '¡Muy bien! Palabra guardada.',
      message: exercise.explanation,
    }
  }
  catch {
    grammarFeedback.value = {
      type: 'warning',
      title: 'Respuesta correcta, pero no se guardó.',
      message: 'Revisa el almacenamiento del navegador e inténtalo otra vez.',
    }
  }
}

function nextGrammarExercise() {
  recognitionSession++
  activeRecognition?.stop()
  activeRecognition = null
  isListening.value = false
  grammarExerciseIndex.value = (grammarExerciseIndex.value + 1) % grammarExercises.length
  grammarAnswer.value = ''
  grammarFeedback.value = null
}

function recognizeGrammarAnswer() {
  if (!user.value || !speechRecognitionSupported.value || isListening.value) return

  const speechWindow = window as BrowserSpeechWindow
  const SpeechRecognitionApi = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition
  if (!SpeechRecognitionApi) return

  const recognition = new SpeechRecognitionApi()
  const session = ++recognitionSession
  activeRecognition = recognition
  recognition.lang = 'en-US'
  recognition.interimResults = false
  recognition.maxAlternatives = 1
  recognition.onresult = (event) => {
    if (session !== recognitionSession) return

    const transcript = event.results[0]?.[0]?.transcript?.trim() || ''
    grammarAnswer.value = transcript
    grammarFeedback.value = null
    checkGrammarAnswer()
  }
  recognition.onerror = (event) => {
    if (session !== recognitionSession) return

    grammarFeedback.value = {
      type: 'warning',
      title: 'No se pudo usar el micrófono.',
      message: event.error === 'not-allowed'
        ? 'Permite el acceso al micrófono en tu navegador y vuelve a intentarlo.'
        : 'Inténtalo de nuevo o escribe la respuesta.',
    }
  }
  recognition.onend = () => {
    if (session !== recognitionSession) return

    isListening.value = false
    activeRecognition = null
  }

  try {
    isListening.value = true
    grammarFeedback.value = null
    recognition.start()
  }
  catch {
    isListening.value = false
    activeRecognition = null
    grammarFeedback.value = {
      type: 'warning',
      title: 'No se pudo iniciar el micrófono.',
      message: 'Revisa los permisos del navegador e inténtalo otra vez.',
    }
  }
}

async function handleLogout() {
  loggingOut.value = true

  try {
    await $fetch('/api/auth/logout', { method: 'POST' })
    englishStore.clear()
    await navigateTo('/auth/login')
  }
  catch {
    pageError.value = 'No se pudo cerrar la sesión. Inténtalo de nuevo.'
  }
  finally {
    loggingOut.value = false
  }
}

  return {
    englishStore,
    user,
    pageError,
    loggingOut,
    speechSupported,
    speechRecognitionSupported,
    isListening,
    activeCategory,
    openLessonId,
    grammarReferenceOpen,
    grammarExerciseIndex,
    grammarAnswer,
    grammarFeedback,
    vocabularyGoal,
    notebookOpen,
    notebookSearch,
    notebookDialog,
    notebookTrigger,
    filteredLearnedWords,
    openGeminiPractice,
    openNotebook,
    closeNotebook,
    handleNotebookClose,
    categories,
    stages,
    grammarExercises,
    lessons,
    grammarLessons,
    visibleLessons,
    currentGrammarExercise,
    completedCount,
    progressPercent,
    vocabularyCount,
    vocabularyProgressPercent,
    progressMessage,
    vocabularyProgressMessage,
    isCompleted,
    toggleLessonOpen,
    markLesson,
    speak,
    normalizeGrammarAnswer,
    checkGrammarAnswer,
    nextGrammarExercise,
    recognizeGrammarAnswer,
    handleLogout,
  }
}
