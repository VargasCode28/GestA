import { defineStore } from 'pinia'

const storageKey = (userId: string) => `gesta:english-progress:${userId}`
const learnedWordsStorageKey = (userId: string) => `gesta:english-grammar-words:${userId}`

export interface LearnedEnglishWord {
  english: string
  spanish: string
  note?: string
}

export const useEnglishStore = defineStore('english-learning', () => {
  const ownerId = ref<string | null>(null)
  const completedLessonIds = ref<string[]>([])
  const learnedWords = ref<LearnedEnglishWord[]>([])
  const storageError = ref('')

  function loadForUser(userId: string) {
    if (ownerId.value === userId) return

    ownerId.value = userId
    completedLessonIds.value = []
    learnedWords.value = []
    storageError.value = ''

    try {
      const savedProgress = localStorage.getItem(storageKey(userId))
      if (savedProgress) {
        const parsed: unknown = JSON.parse(savedProgress)
        if (!Array.isArray(parsed) || !parsed.every(item => typeof item === 'string')) {
          throw new Error('El progreso guardado tiene un formato no válido.')
        }

        completedLessonIds.value = parsed
      }
    }
    catch {
      storageError.value = 'No se pudo leer el progreso guardado en este navegador.'
    }

    try {
      const savedWords = localStorage.getItem(learnedWordsStorageKey(userId))
      if (savedWords) {
        const parsed: unknown = JSON.parse(savedWords)
        if (
          !Array.isArray(parsed)
          || !parsed.every(item =>
            typeof item === 'object'
            && item !== null
            && 'english' in item
            && typeof item.english === 'string'
            && 'spanish' in item
            && typeof item.spanish === 'string'
            && (!('note' in item) || typeof item.note === 'string'),
          )
        ) {
          throw new Error('Las palabras guardadas tienen un formato no válido.')
        }

        learnedWords.value = parsed
      }
    }
    catch {
      storageError.value = 'No se pudieron leer las palabras aprendidas en este navegador.'
    }
  }

  function toggleLesson(lessonId: string) {
    if (!ownerId.value) {
      throw new Error('Inicia sesión para guardar tu progreso.')
    }

    const isCompleted = completedLessonIds.value.includes(lessonId)
    const nextProgress = isCompleted
      ? completedLessonIds.value.filter(id => id !== lessonId)
      : [...completedLessonIds.value, lessonId]

    try {
      localStorage.setItem(storageKey(ownerId.value), JSON.stringify(nextProgress))
      completedLessonIds.value = nextProgress
      storageError.value = ''
    }
    catch {
      storageError.value = 'No se pudo guardar el progreso. Revisa el almacenamiento del navegador.'
      throw new Error(storageError.value)
    }
  }

  function addLearnedWord(word: LearnedEnglishWord) {
    if (!ownerId.value) {
      throw new Error('Inicia sesión para guardar tus palabras aprendidas.')
    }

    const existingWord = learnedWords.value.find(
      item => item.english.toLowerCase() === word.english.toLowerCase(),
    )
    if (existingWord && (!word.note || existingWord.note === word.note)) {
      return
    }

    const nextWords = existingWord
      ? learnedWords.value.map(item =>
          item === existingWord ? { ...item, note: word.note } : item,
        )
      : [...learnedWords.value, word]

    try {
      localStorage.setItem(learnedWordsStorageKey(ownerId.value), JSON.stringify(nextWords))
      learnedWords.value = nextWords
      storageError.value = ''
    }
    catch {
      storageError.value = 'No se pudo guardar la palabra. Revisa el almacenamiento del navegador.'
      throw new Error(storageError.value)
    }
  }

  function clear() {
    ownerId.value = null
    completedLessonIds.value = []
    learnedWords.value = []
    storageError.value = ''
  }

  return {
    ownerId,
    completedLessonIds,
    learnedWords,
    storageError,
    loadForUser,
    toggleLesson,
    addLearnedWord,
    clear,
  }
})
