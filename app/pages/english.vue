<template>
  <div class="english-page">
    <header class="tasks-header">
      <NuxtLink class="tasks-brand" to="/tasks" aria-label="GestA, mis tareas">
        <img src="/gesta-logo.png" alt="">
        <span>GestA<small>ESPACIO PERSONAL</small></span>
      </NuxtLink>

      <nav class="tasks-navigation" aria-label="Navegación principal">
        <NuxtLink to="/tasks">Mis tareas</NuxtLink>
        <NuxtLink to="/tasks?view=calendar">Calendario</NuxtLink>
        <NuxtLink to="/english" class="is-active" aria-current="page">Inglés</NuxtLink>
      </nav>

      <button class="tasks-logout" type="button" :disabled="loggingOut" @click="handleLogout">
        <span>{{ loggingOut ? 'Saliendo...' : 'Cerrar sesión' }}</span>
        <span aria-hidden="true">↗</span>
      </button>
    </header>

    <main class="english-main">
      <section class="english-hero" aria-labelledby="english-title">
        <div class="english-hero-copy">
          <p class="english-eyebrow"><span aria-hidden="true"></span> INGLÉS PRÁCTICO PARA TU CARRERA</p>
          <h1 id="english-title">Habla con confianza.<br><em>Crece en tecnología.</em></h1>
          <img
            class="english-language-illustration"
            src="/english-language-hero.svg"
            alt="Ilustración de un globo terráqueo y saludos en varios idiomas"
          >
          <p class="english-intro">
            Una ruta breve desde la gramática esencial hasta reuniones, entrevistas y conversaciones de trabajo en TI.
          </p>
        </div>

        <aside class="english-progress-card" aria-label="Tu progreso en el curso">
          <div class="english-progress-top">
            <span class="english-progress-icon" aria-hidden="true">↗</span>
            <span>Tu aprendizaje</span>
          </div>
          <div class="english-progress-metric-row">
            <span>Lecciones</span>
            <strong>{{ completedCount }} <span>/ {{ lessons.length }}</span></strong>
          </div>
          <div
            class="english-progress-track"
            role="progressbar"
            :aria-valuenow="completedCount"
            :aria-valuemin="0"
            :aria-valuemax="lessons.length"
            aria-label="Lecciones completadas"
          >
            <span :style="{ width: `${progressPercent}%` }" />
          </div>
          <p class="english-progress-note">{{ progressMessage }}</p>
          <div class="english-progress-divider" />
          <div class="english-progress-metric-row">
            <span>Vocabulario</span>
            <strong>{{ vocabularyCount }} <span>/ {{ vocabularyGoal }} palabras</span></strong>
          </div>
          <div
            class="english-progress-track is-vocabulary"
            role="progressbar"
            :aria-valuenow="Math.min(vocabularyCount, vocabularyGoal)"
            aria-valuemin="0"
            :aria-valuemax="vocabularyGoal"
            :aria-valuetext="`${vocabularyCount} de ${vocabularyGoal} palabras guardadas`"
            aria-label="Progreso del vocabulario"
          >
            <span :style="{ width: `${vocabularyProgressPercent}%` }" />
          </div>
          <p class="english-progress-note">{{ vocabularyProgressMessage }}</p>
        </aside>
      </section>

      <p v-if="pageError" class="english-message is-error" role="alert">{{ pageError }}</p>
      <p v-if="englishStore.storageError" class="english-message is-warning" role="status">
        {{ englishStore.storageError }}
      </p>

      <section class="english-ai-card" aria-labelledby="english-ai-title">
        <img class="english-ai-coach-portrait" src="/english-coach.svg" alt="" aria-hidden="true">
        <div class="english-ai-copy">
          <p class="english-section-label">PRÁCTICA CON IA</p>
          <h2 id="english-ai-title">Conversa en inglés con Alex</h2>
          <p>Alex es tu coach con IA para practicar situaciones de trabajo en tecnología. Te corregirá con amabilidad y explicará brevemente en español.</p>
        </div>
        <button class="english-ai-button" type="button" :disabled="!user" @click="openGeminiPractice">
          Hablar con Alex <span aria-hidden="true">↗</span>
        </button>
      </section>

      <button
        ref="notebookTrigger"
        class="english-notebook-card"
        type="button"
        aria-haspopup="dialog"
        aria-controls="english-notebook-dialog"
        @click="openNotebook"
      >
        <img src="/english-notebook.svg" alt="" aria-hidden="true">
        <span class="english-notebook-copy">
          <span class="english-section-label">TU VOCABULARIO</span>
          <strong>Mi cuaderno de palabras</strong>
          <small>Traducciones y notas guardadas</small>
        </span>
        <span class="english-notebook-count">{{ englishStore.learnedWords.length }}</span>
        <span class="english-notebook-arrow" aria-hidden="true">↗</span>
      </button>

      <div class="english-course-heading">
        <div>
          <p class="english-section-label">TU RUTA DE APRENDIZAJE</p>
          <h2>Pequeñas lecciones. Avance real.</h2>
        </div>
        <span class="english-duration"><span aria-hidden="true">◷</span> 10–15 min por lección</span>
      </div>

      <div class="english-filters" aria-label="Filtrar lecciones">
        <button
          v-for="category in categories"
          :key="category.id"
          type="button"
          :class="{ 'is-active': activeCategory === category.id }"
          :aria-pressed="activeCategory === category.id"
          @click="activeCategory = category.id"
        >
          {{ category.label }}
          <span>{{ category.id === 'all' ? lessons.length : lessons.filter(lesson => lesson.category === category.id).length }}</span>
        </button>
      </div>

      <section
        v-if="activeCategory === 'all' || activeCategory === 'grammar'"
        class="grammar-reference-card"
        :class="{ 'is-open': grammarReferenceOpen }"
      >
        <button
          class="grammar-reference-toggle"
          type="button"
          :aria-expanded="grammarReferenceOpen"
          aria-controls="grammar-reference-content"
          @click="grammarReferenceOpen = !grammarReferenceOpen"
        >
          <span class="grammar-reference-icon" aria-hidden="true">G.</span>
          <span class="grammar-reference-title">
            <small>GUÍA DE ESTUDIO</small>
            <strong>Toda la gramática</strong>
            <span>Conceptos clave para consultar mientras practicas</span>
          </span>
          <span class="grammar-reference-count">{{ grammarLessons.length }} temas</span>
          <span
            class="grammar-reference-chevron"
            :class="{ 'is-open': grammarReferenceOpen }"
            aria-hidden="true"
          >⌄</span>
        </button>

          <div v-if="activeCategory === 'grammar'" class="grammar-reference-cover">
            <img
              src="/workspace-photo.jpg"
              alt="Oficina moderna y luminosa para estudiar inglés"
            >
            <div class="grammar-photo-shade" />
            <div class="grammar-photo-caption">
              <span class="grammar-photo-mark" aria-hidden="true">G.</span>
              <span>
                <strong>Grammar studio</strong>
                <small>Un paso a la vez</small>
              </span>
            </div>
            <span class="grammar-photo-level">GRAMÁTICA · A1–B1</span>
          </div>

        <Transition name="lesson-expand">
          <div
            v-if="grammarReferenceOpen"
            id="grammar-reference-content"
            class="grammar-reference-content"
          >
            <article
              v-for="(lesson, index) in grammarLessons"
              :key="lesson.id"
              class="grammar-reference-topic"
            >
              <div class="grammar-reference-topic-heading">
                <span class="grammar-reference-topic-number">{{ String(index + 1).padStart(2, '0') }}</span>
                <div>
                  <div class="english-lesson-meta">
                    <span>{{ lesson.level }}</span>
                    <span v-if="isCompleted(lesson.id)" class="lesson-done">✓ Aprendida</span>
                  </div>
                  <h3>{{ lesson.title }}</h3>
                  <p>{{ lesson.focus }}</p>
                </div>
              </div>

              <div class="grammar-reference-rule">
                <p class="english-content-label">REGLA GRAMATICAL</p>
                <p>{{ lesson.rule }}</p>
              </div>

              <div class="grammar-reference-practice">
                <span class="english-content-label">PRACTÍCALO</span>
                <p>{{ lesson.practice }}</p>
              </div>

              <button
                class="english-complete-button"
                type="button"
                :disabled="!user"
                :class="{ 'is-done': isCompleted(lesson.id) }"
                @click="markLesson(lesson.id)"
              >
                {{ isCompleted(lesson.id) ? 'Marcar para repasar' : 'Marcar lección como aprendida' }}
                <span aria-hidden="true">{{ isCompleted(lesson.id) ? '↺' : '✓' }}</span>
              </button>
            </article>
          </div>
        </Transition>
      </section>

      <section
        v-if="activeCategory === 'grammar'"
        class="grammar-studio"
        aria-labelledby="grammar-studio-title"
      >
        <div class="grammar-studio-content">
          <div class="grammar-studio-heading">
            <div>
              <p class="english-section-label">ESCRIBE · HABLA · APRENDE</p>
              <h2 id="grammar-studio-title">Practica gramática</h2>
            </div>
            <span class="grammar-exercise-count">
              {{ grammarExerciseIndex + 1 }} / {{ grammarExercises.length }}
            </span>
          </div>

          <p class="grammar-exercise-prompt">{{ currentGrammarExercise.prompt }}</p>
          <div class="grammar-sentence">
            <span>{{ currentGrammarExercise.before }}</span>
            <input
              v-model="grammarAnswer"
              type="text"
              maxlength="80"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              :aria-label="`Palabra que falta: ${currentGrammarExercise.prompt}`"
              placeholder="tu respuesta"
              @input="grammarFeedback = null"
              @keydown.enter.prevent="checkGrammarAnswer"
            >
            <span>{{ currentGrammarExercise.after }}</span>
          </div>

          <div class="grammar-studio-actions">
            <button class="grammar-check-button" type="button" :disabled="!user" @click="checkGrammarAnswer">
              Revisar respuesta <span aria-hidden="true">→</span>
            </button>
            <button
              class="grammar-mic-button"
              type="button"
              :disabled="!user || !speechRecognitionSupported || isListening"
              :aria-label="isListening ? 'Escuchando respuesta' : 'Responder con voz'"
              :title="speechRecognitionSupported ? 'Responder con voz' : 'El dictado por voz no está disponible en este navegador'"
              @click="recognizeGrammarAnswer"
            >
              <span aria-hidden="true">{{ isListening ? '●' : '🎙' }}</span>
              {{ isListening ? 'Escuchando…' : 'Hablar' }}
            </button>
            <button class="grammar-next-button" type="button" @click="nextGrammarExercise">
              Siguiente
            </button>
          </div>
          <div v-if="isListening" class="grammar-listening-status" role="status" aria-live="polite">
            <span class="grammar-live-wave" aria-hidden="true">
              <i v-for="bar in 5" :key="bar" />
            </span>
            <span><strong>Escuchando en inglés</strong><small>Di solo la palabra que falta</small></span>
          </div>
          <p class="grammar-mic-hint">
            {{ speechRecognitionSupported ? 'Di solo la palabra que falta; el navegador te pedirá permiso para usar el micrófono.' : 'El dictado por voz no está disponible en este navegador. Puedes escribir tu respuesta.' }}
          </p>

          <div
            v-if="grammarFeedback"
            class="grammar-feedback"
            :class="`is-${grammarFeedback.type}`"
            role="status"
            aria-live="polite"
          >
            <strong>{{ grammarFeedback.title }}</strong>
            <span>{{ grammarFeedback.message }}</span>
            <span v-if="grammarFeedback.correction">
              Respuesta correcta: <b>{{ grammarFeedback.correction }}</b>
            </span>
          </div>

        </div>
      </section>

      <div v-if="activeCategory !== 'grammar'" class="english-layout">
        <aside class="english-roadmap">
          <p class="english-section-label">EL CAMINO</p>
          <ol>
            <li
              v-for="stage in stages"
              :key="stage.number"
              :class="{ 'is-current': activeCategory === stage.category }"
            >
              <button type="button" @click="activeCategory = stage.category">
                <span class="roadmap-number">{{ stage.number }}</span>
                <span>
                  <strong>{{ stage.title }}</strong>
                  <small>{{ stage.subtitle }}</small>
                </span>
              </button>
            </li>
          </ol>
          <div class="english-tip">
            <span aria-hidden="true">✦</span>
            <p><strong>Consejo:</strong> habla en voz alta. Equivocarte es parte de aprender a comunicarte.</p>
          </div>
        </aside>

        <section class="english-lessons" aria-label="Lecciones de inglés">
          <article
            v-for="(lesson, index) in visibleLessons"
            :key="lesson.id"
            class="english-lesson"
            :class="{ 'is-completed': isCompleted(lesson.id), 'is-open': openLessonId === lesson.id }"
            :style="{ '--lesson-index': index }"
          >
            <div class="english-lesson-summary">
              <span class="english-lesson-number">{{ String(lessons.indexOf(lesson) + 1).padStart(2, '0') }}</span>
              <div class="english-lesson-main">
                <div class="english-lesson-meta">
                  <span>{{ lesson.level }}</span>
                  <span v-if="isCompleted(lesson.id)" class="lesson-done">✓ Aprendida</span>
                </div>
                <h3>{{ lesson.title }}</h3>
                <p>{{ lesson.focus }}</p>
              </div>
              <button
                class="english-lesson-toggle"
                type="button"
                :aria-expanded="openLessonId === lesson.id"
                :aria-controls="`lesson-content-${lesson.id}`"
                :aria-label="`${openLessonId === lesson.id ? 'Cerrar' : 'Abrir'} lección: ${lesson.title}`"
                @click="toggleLessonOpen(lesson.id)"
              >
                <span aria-hidden="true">{{ openLessonId === lesson.id ? '−' : '+' }}</span>
              </button>
            </div>

            <Transition name="lesson-expand">
              <div
                v-if="openLessonId === lesson.id"
                :id="`lesson-content-${lesson.id}`"
                class="english-lesson-content"
              >
                <div class="english-rule">
                  <p class="english-content-label">GRAMÁTICA EN CONTEXTO</p>
                  <p>{{ lesson.rule }}</p>
                </div>

                <div class="english-phrases">
                  <div v-for="phrase in lesson.phrases" :key="phrase.english" class="english-phrase">
                    <div>
                      <p>{{ phrase.english }}</p>
                      <span>{{ phrase.spanish }}</span>
                    </div>
                    <button
                      type="button"
                      :disabled="!speechSupported"
                      :aria-label="`Escuchar: ${phrase.english}`"
                      :title="speechSupported ? 'Escuchar pronunciación' : 'El audio no está disponible en este navegador'"
                      @click="speak(phrase.english)"
                    >
                      <span aria-hidden="true">▶</span>
                    </button>
                  </div>
                </div>

                <div class="english-practice">
                  <span aria-hidden="true">↗</span>
                  <div>
                    <p class="english-content-label">PRACTICA EN VOZ ALTA</p>
                    <p>{{ lesson.practice }}</p>
                  </div>
                </div>

                <button
                  class="english-complete-button"
                  type="button"
                  :disabled="!user"
                  :class="{ 'is-done': isCompleted(lesson.id) }"
                  @click="markLesson(lesson.id)"
                >
                  {{ isCompleted(lesson.id) ? 'Marcar para repasar' : 'Marcar como aprendida' }}
                  <span aria-hidden="true">{{ isCompleted(lesson.id) ? '↺' : '✓' }}</span>
                </button>
              </div>
            </Transition>
          </article>
        </section>
      </div>

      <footer class="tasks-footer">
        <span>GESTA <i>·</i> APRENDE A TU RITMO</span>
        <span v-if="user">{{ user.email }}</span>
      </footer>
    </main>

    <Teleport to="body">
      <dialog
        v-if="notebookOpen"
        id="english-notebook-dialog"
        ref="notebookDialog"
        class="english-notebook-dialog"
        aria-labelledby="english-notebook-title"
        aria-describedby="english-notebook-description"
        aria-modal="true"
        @close="handleNotebookClose"
        @click.self="closeNotebook"
      >
        <section class="english-notebook-panel">
          <button class="english-notebook-close" type="button" aria-label="Cerrar cuaderno" @click="closeNotebook">
            <span aria-hidden="true">×</span>
          </button>
          <header class="english-notebook-heading">
            <img src="/english-notebook.svg" alt="" aria-hidden="true">
            <div>
              <p class="english-section-label">TU COLECCIÓN PERSONAL</p>
              <h2 id="english-notebook-title">Mi cuaderno de palabras</h2>
              <p id="english-notebook-description">Palabras, traducciones y notas para repasar cuando quieras.</p>
            </div>
            <span class="english-notebook-total">{{ englishStore.learnedWords.length }}</span>
          </header>

          <label class="english-notebook-search">
            <span class="english-notebook-sr-only">Buscar en el cuaderno</span>
            <span aria-hidden="true">⌕</span>
            <input v-model="notebookSearch" type="search" placeholder="Buscar palabra, traducción o nota...">
          </label>

          <p v-if="englishStore.learnedWords.length === 0" class="english-notebook-empty">
            <img src="/english-notebook.svg" alt="" aria-hidden="true">
            <strong>Tu cuaderno está listo para empezar</strong>
            <span>Guarda palabras desde la conversación con Alex o completa ejercicios de gramática.</span>
          </p>
          <p v-else-if="filteredLearnedWords.length === 0" class="english-notebook-empty is-search-empty">
            No encontramos palabras que coincidan con esa búsqueda.
          </p>
          <ol v-else class="english-notebook-list">
            <li v-for="(word, index) in filteredLearnedWords" :key="word.english">
              <span class="english-notebook-index">{{ String(index + 1).padStart(2, '0') }}</span>
              <div class="english-notebook-word">
                <div>
                  <strong>{{ word.english }}</strong>
                  <span>{{ word.spanish }}</span>
                </div>
                <p v-if="word.note">{{ word.note }}</p>
                <p v-else class="is-no-note">Agregada desde tus ejercicios de práctica.</p>
              </div>
              <button
                class="english-notebook-speak"
                type="button"
                :disabled="!speechSupported"
                :aria-label="`Escuchar pronunciación de ${word.english}`"
                :title="speechSupported ? 'Escuchar pronunciación' : 'El audio no está disponible en este navegador'"
                @click="speak(word.english)"
              >
                <span aria-hidden="true">▶</span>
              </button>
            </li>
          </ol>
        </section>
      </dialog>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
const {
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
} = useEnglishPage()
</script>
