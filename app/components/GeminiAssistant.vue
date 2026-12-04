<template>
  <Teleport to="body">
    <template v-if="isAvailableRoute">
      <button
        ref="trigger"
        class="gemini-assistant-fab"
        type="button"
        :aria-expanded="dialogOpen"
        aria-controls="gemini-assistant-dialog"
        @click="openDialog"
      >
        <img
          v-if="context === 'english'"
          class="gemini-assistant-fab-coach"
          src="/english-coach.svg"
          alt=""
          aria-hidden="true"
        >
        <span v-else class="gemini-assistant-spark" aria-hidden="true">✦</span>
        <span>{{ fabLabel }}</span>
      </button>

      <dialog
        v-if="dialogOpen"
        id="gemini-assistant-dialog"
        ref="dialog"
        class="gemini-assistant-dialog"
        aria-labelledby="gemini-assistant-title"
        aria-modal="true"
        @close="handleDialogClose"
        @click.self="closeDialog"
      >
        <section class="gemini-assistant-panel">
          <button class="gemini-assistant-close" type="button" aria-label="Cerrar Gemini" @click="closeDialog">
            <span aria-hidden="true">×</span>
          </button>
          <div class="gemini-assistant-heading">
            <div>
              <p class="gemini-assistant-eyebrow">{{ contextLabel }}</p>
              <h2 id="gemini-assistant-title">{{ dialogTitle }}</h2>
            </div>
            <span class="gemini-assistant-model">GEMINI</span>
          </div>

          <div class="gemini-assistant-chat" aria-label="Conversación con Gemini">
            <div
              ref="history"
              class="gemini-assistant-history"
              role="log"
              aria-live="polite"
              aria-relevant="additions text"
            >
              <div v-if="!messages.length" class="gemini-assistant-welcome">
                <img
                  v-if="context === 'english'"
                  class="gemini-assistant-coach-portrait"
                  src="/english-coach.svg"
                  alt=""
                  aria-hidden="true"
                >
                <span v-else class="gemini-assistant-welcome-spark" aria-hidden="true">✦</span>
                <p>{{ welcomeMessage }}</p>
                <div class="gemini-assistant-starters">
                  <button
                    v-for="starter in starterPrompts"
                    :key="starter"
                    type="button"
                    :disabled="sending"
                    @click="askStarter(starter)"
                  >
                    {{ starter }}
                  </button>
                </div>
              </div>

              <article
                v-for="message in messages"
                :key="message.id"
                class="gemini-assistant-message"
                :class="`is-${message.role}`"
              >
                <img
                  v-if="message.role === 'model' && context === 'english'"
                  class="gemini-assistant-avatar-image"
                  src="/english-coach.svg"
                  alt=""
                  aria-hidden="true"
                >
                <span v-else-if="message.role === 'model'" class="gemini-assistant-avatar" aria-hidden="true">✦</span>
                <div class="gemini-assistant-message-content">
                  <p
                    :class="{
                      'is-english-correct': message.assessment?.status === 'correct',
                      'is-english-corrected': message.assessment?.status === 'corrected',
                    }"
                  >
                    {{ message.text }}
                  </p>
                  <div
                    v-if="message.role === 'model' && context === 'english' && message.vocabulary?.length"
                    class="gemini-assistant-vocabulary"
                  >
                    <p class="gemini-assistant-vocabulary-heading">PALABRAS PARA TU CUADERNO</p>
                    <ul>
                      <li v-for="word in message.vocabulary" :key="word.english">
                        <div>
                          <strong>{{ word.english }}</strong>
                          <span>{{ word.spanish }}</span>
                          <small>{{ word.note }}</small>
                        </div>
                        <button
                          type="button"
                          :disabled="!englishStore.ownerId || isVocabularySaved(word)"
                          @click="saveVocabularyWord(word)"
                        >
                          <img class="gemini-assistant-notebook-icon" src="/english-notebook.svg" alt="" aria-hidden="true">
                          {{ vocabularyButtonLabel(word) }}
                        </button>
                      </li>
                    </ul>
                  </div>
                  <div
                    v-if="message.assessment && message.assessment.status !== 'not_applicable'"
                    class="gemini-assistant-assessment"
                    :class="`is-${message.assessment.status}`"
                    role="status"
                  >
                    <span v-if="message.assessment.status === 'correct'" class="gemini-assistant-assessment-result">
                      ✓ ¡Correcto!
                    </span>
                    <div v-else class="gemini-assistant-correction">
                      <span>Una forma más natural:</span>
                      <p>{{ message.assessment.corrected }}</p>
                      <small>{{ message.assessment.explanation }}</small>
                    </div>
                  </div>
                  <button
                    v-if="message.role === 'model' && context === 'english'"
                    class="gemini-assistant-speak"
                    type="button"
                    :disabled="!speechSynthesisSupported"
                    @click="toggleSpeech(message.text, message.id)"
                  >
                    {{ speakingMessageId === message.id ? 'Detener audio' : 'Escuchar respuesta' }}
                  </button>
                </div>
              </article>

              <div v-if="sending" class="gemini-assistant-message is-model" role="status">
                <img
                  v-if="context === 'english'"
                  class="gemini-assistant-avatar-image"
                  src="/english-coach.svg"
                  alt=""
                  aria-hidden="true"
                >
                <span v-else class="gemini-assistant-avatar" aria-hidden="true">✦</span>
                <p class="gemini-assistant-thinking">Pensando…</p>
              </div>
            </div>
          </div>

          <p v-if="vocabularyError" class="gemini-assistant-error" role="alert">{{ vocabularyError }}</p>
          <p class="gemini-assistant-privacy">
            El dictado usa el servicio de voz de tu navegador; GestA envía a Gemini solo la transcripción. No incluyas contraseñas ni datos sensibles.
          </p>
          <p v-if="chatError" class="gemini-assistant-error" role="alert">{{ chatError }}</p>
          <p v-if="context === 'english' && voiceError" class="gemini-assistant-error" role="alert">
            {{ voiceError }}
          </p>
          <p
            v-else-if="context === 'english' && voiceCapabilitiesChecked && (!speechRecognitionSupported || !speechSynthesisSupported)"
            class="gemini-assistant-voice-notice"
            role="status"
          >
            {{ !speechRecognitionSupported
              ? 'El dictado requiere un navegador compatible, como Chrome o Edge, y conexión segura (HTTPS).'
              : 'Este navegador no admite la lectura de respuestas en voz alta.' }}
          </p>
          <p v-if="context === 'english' && isListening" class="gemini-assistant-voice-notice" role="status">
            Te escucho. Al terminar, enviaré la transcripción a Alex.
          </p>

          <form class="gemini-assistant-form" @submit.prevent="sendMessage">
            <label class="gemini-assistant-sr-only" for="gemini-assistant-input">Escribe tu mensaje para Gemini</label>
            <textarea
              id="gemini-assistant-input"
              v-model="draft"
              maxlength="2000"
              rows="2"
              :placeholder="context === 'english' ? 'Write in English, or ask for help in Spanish…' : 'Escribe aquí tus ideas o preguntas...'"
              :disabled="sending"
              required
            />
            <div class="gemini-assistant-form-footer">
              <span>{{ draft.length }}/2000</span>
              <div class="gemini-assistant-form-controls">
                <template v-if="context === 'english'">
                  <button
                    class="gemini-assistant-secondary gemini-assistant-voice-button"
                    type="button"
                    :aria-pressed="isListening"
                    :disabled="sending || !speechRecognitionSupported"
                    @click="toggleVoiceInput"
                  >
                    {{ isListening ? 'Detener micrófono' : 'Hablar' }}
                  </button>
                  <button
                    class="gemini-assistant-secondary gemini-assistant-voice-button"
                    type="button"
                    :aria-pressed="voiceModeEnabled"
                    :disabled="!speechSynthesisSupported"
                    @click="toggleVoiceMode"
                  >
                    {{ voiceModeEnabled ? 'Voz activada' : 'Activar voz' }}
                  </button>
                </template>
                <button class="gemini-assistant-primary" type="submit" :disabled="sending || !draft.trim()">
                  {{ sending ? 'Enviando…' : 'Enviar' }}
                  <span aria-hidden="true">↑</span>
                </button>
              </div>
            </div>
          </form>

          <div class="gemini-assistant-actions">
            <button class="gemini-assistant-text-button" type="button" :disabled="sending" @click="resetConversation">
              Nueva conversación
            </button>
            <button
              v-if="canCreateTasks"
              class="gemini-assistant-secondary"
              type="button"
              :disabled="sending || generatingPlan || !hasReply"
              @click="generateTaskPlan"
            >
              {{ generatingPlan ? 'Preparando tareas…' : 'Convertir ideas en tareas' }}
            </button>
          </div>

          <p v-if="planError" class="gemini-assistant-error" role="alert">{{ planError }}</p>
          <p v-if="successMessage" class="gemini-assistant-success" role="status">
            {{ successMessage }} <NuxtLink to="/tasks">Ver mis tareas</NuxtLink>
          </p>

          <div v-if="generatingPlan" class="gemini-assistant-loading" role="status">
            <span class="gemini-assistant-spinner" aria-hidden="true" />
            Gemini está preparando tareas para revisar.
          </div>

          <template v-if="suggestions.length">
            <div class="gemini-assistant-results-heading">
              <div>
                <p class="gemini-assistant-eyebrow">BORRADOR PARA REVISAR</p>
                <h3>{{ suggestions.length }} tareas sugeridas</h3>
              </div>
              <button class="gemini-assistant-text-button" type="button" @click="toggleAllSuggestions">
                {{ selectedIds.length === suggestions.length ? 'Quitar selección' : 'Seleccionar todas' }}
              </button>
            </div>

            <ul class="gemini-assistant-task-list">
              <li v-for="suggestion in suggestions" :key="suggestion.id" class="gemini-assistant-task">
                <label class="gemini-assistant-check">
                  <input v-model="selectedIds" type="checkbox" :value="suggestion.id">
                  <span aria-hidden="true">✓</span>
                </label>
                <div>
                  <div class="gemini-assistant-task-title">
                    <h4>{{ suggestion.title }}</h4>
                    <span :class="`is-${suggestion.priority}`">{{ priorityLabel(suggestion.priority) }}</span>
                  </div>
                  <p>{{ suggestion.description }}</p>
                </div>
              </li>
            </ul>

            <div class="gemini-assistant-save-row">
              <span>{{ selectedIds.length }} seleccionadas · Se agregarán a Mis tareas</span>
              <button class="gemini-assistant-primary" type="button" :disabled="savingTasks || !selectedIds.length" @click="saveTasks">
                {{ savingTasks ? 'Guardando…' : 'Agregar a Mis tareas' }}
              </button>
            </div>
          </template>
        </section>
      </dialog>
    </template>
  </Teleport>
</template>

<script setup lang="ts">
const {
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
} = useGeminiAssistantPanel()
</script>

<style scoped>
.gemini-assistant-fab {
  position: fixed;
  z-index: 1100;
  right: max(24px, env(safe-area-inset-right));
  bottom: max(24px, env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 18px 9px 9px;
  border: 1px solid #5368df;
  border-radius: 999px;
  background: linear-gradient(120deg, #6679ea, #455ac9);
  box-shadow: 0 10px 28px rgb(52 68 142 / 24%);
  color: #fff;
  cursor: pointer;
  font: inherit;
  font-size: 0.84rem;
  font-weight: 700;
  transition: box-shadow 160ms ease, transform 160ms ease;
}

.gemini-assistant-fab:hover {
  transform: translateY(-2px);
  box-shadow: 0 14px 32px rgb(52 68 142 / 30%);
}

.gemini-assistant-fab:focus-visible,
.gemini-assistant-close:focus-visible,
.gemini-assistant-starters button:focus-visible,
.gemini-assistant-text-button:focus-visible {
  outline: 3px solid #aeb9ff;
  outline-offset: 3px;
}

.gemini-assistant-spark {
  display: grid;
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  place-items: center;
  border-radius: 50%;
  background: rgb(255 255 255 / 17%);
  color: #fff;
  font-size: 1.1rem;
}

.gemini-assistant-fab-coach {
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  border: 1px solid rgb(255 255 255 / 54%);
  border-radius: 50%;
  object-fit: cover;
}

.gemini-assistant-dialog {
  width: min(760px, calc(100% - 32px));
  max-width: none;
  max-height: min(90vh, 880px);
  margin: auto;
  padding: 0;
  overflow: visible;
  border: 0;
  background: transparent;
  color: inherit;
}

.gemini-assistant-dialog::backdrop {
  background: rgb(20 29 51 / 54%);
  backdrop-filter: blur(5px);
}

.gemini-assistant-panel {
  position: relative;
  max-height: min(90vh, 880px);
  margin: 0;
  padding: 24px;
  overflow-y: auto;
  border: 1px solid #e6e9f1;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 10px 28px rgb(34 50 85 / 4%);
  font-family: Inter, ui-sans-serif, system-ui, sans-serif;
}

.gemini-assistant-close {
  position: absolute;
  z-index: 1;
  top: 16px;
  right: 16px;
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border: 1px solid #e6e9f1;
  border-radius: 50%;
  background: #fff;
  color: #68748a;
  cursor: pointer;
  font: inherit;
  font-size: 1.45rem;
  line-height: 1;
}

.gemini-assistant-close:hover {
  background: #f5f6fb;
  color: #293852;
}

.gemini-assistant-heading,
.gemini-assistant-results-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}

.gemini-assistant-heading {
  padding-right: 42px;
}

.gemini-assistant-eyebrow {
  margin: 0;
  color: #8590a5;
  font-size: 0.61rem;
  font-weight: 750;
  letter-spacing: 0.11em;
}

.gemini-assistant-heading h2 {
  margin: 7px 0 0;
  color: #1b2942;
  font-size: 1.25rem;
  letter-spacing: -0.04em;
}

.gemini-assistant-model {
  padding: 6px 9px;
  border: 1px solid #e4e8fb;
  border-radius: 20px;
  background: #f7f8ff;
  color: #6675c9;
  font-family: "Courier New", monospace;
  font-size: 0.6rem;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.gemini-assistant-chat {
  margin-top: 18px;
  overflow: hidden;
  border: 1px solid #e7eaf2;
  border-radius: 13px;
  background: #f8f9fc;
}

.gemini-assistant-history {
  display: flex;
  min-height: 300px;
  max-height: 390px;
  flex-direction: column;
  gap: 13px;
  overflow-y: auto;
  padding: 16px;
}

.gemini-assistant-welcome {
  display: grid;
  width: min(100%, 460px);
  justify-items: center;
  gap: 12px;
  margin: auto;
  padding: 8px 0;
  text-align: center;
}

.gemini-assistant-welcome-spark,
.gemini-assistant-avatar {
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: #e9edff;
  color: #596ddd;
}

.gemini-assistant-welcome-spark {
  width: 40px;
  height: 40px;
  border-radius: 13px;
  font-size: 1.25rem;
}

.gemini-assistant-coach-portrait {
  width: 76px;
  height: 76px;
  border: 1px solid #e4e8f4;
  border-radius: 50%;
  box-shadow: 0 8px 18px rgb(35 48 78 / 14%);
}

.gemini-assistant-avatar-image {
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  border: 1px solid #e4e8f4;
  border-radius: 50%;
  box-shadow: 0 3px 8px rgb(35 48 78 / 12%);
  object-fit: cover;
}

.gemini-assistant-welcome > p {
  margin: 0;
  color: #57647b;
  font-size: 0.84rem;
  line-height: 1.6;
}

.gemini-assistant-starters {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 7px;
}

.gemini-assistant-starters button {
  padding: 7px 10px;
  border: 1px solid #e0e4f2;
  border-radius: 999px;
  background: #fff;
  color: #5969bd;
  cursor: pointer;
  font: inherit;
  font-size: 0.66rem;
}

.gemini-assistant-starters button:hover {
  border-color: #bdc7f5;
  background: #f4f6ff;
}

.gemini-assistant-message {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  max-width: 88%;
}

.gemini-assistant-message.is-user {
  align-self: flex-end;
}

.gemini-assistant-message.is-model {
  align-self: flex-start;
}

.gemini-assistant-message-content {
  display: grid;
  flex: 1 1 auto;
  min-width: 0;
  gap: 7px;
}

.gemini-assistant-message-content > p,
.gemini-assistant-message > p {
  margin: 0;
  padding: 10px 13px;
  border: 1px solid #e7eaf2;
  border-radius: 13px 13px 13px 4px;
  background: #fff;
  color: #45536b;
  font-size: 0.77rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.gemini-assistant-message.is-user .gemini-assistant-message-content > p {
  border-color: #596ddd;
  border-radius: 13px 13px 4px 13px;
  background: #596ddd;
  color: #fff;
}

.gemini-assistant-message.is-user .gemini-assistant-message-content > p.is-english-correct {
  border-color: #a9d8b8;
  background: #eaf7ee;
  color: #23643e;
}

.gemini-assistant-message.is-user .gemini-assistant-message-content > p.is-english-corrected {
  border-color: #e7b4af;
  background: #fff0ef;
  color: #9e3f39;
}

.gemini-assistant-assessment {
  font-size: 0.69rem;
  line-height: 1.5;
}

.gemini-assistant-assessment-result {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border: 1px solid #b9dfc5;
  border-radius: 999px;
  background: #f0faf3;
  color: #286d45;
  font-weight: 750;
}

.gemini-assistant-correction {
  padding: 9px 11px;
  border: 1px solid #d4e8da;
  border-radius: 9px;
  background: #f2faf4;
  color: #667568;
}

.gemini-assistant-correction > span {
  color: #598068;
  font-size: 0.63rem;
  font-weight: 700;
}

.gemini-assistant-correction > p {
  margin: 3px 0;
  color: #23643e;
  font-size: 0.75rem;
  font-weight: 700;
}

.gemini-assistant-correction > small {
  display: block;
  color: #667568;
  font-size: 0.65rem;
}

.gemini-assistant-speak {
  justify-self: start;
  padding: 3px 0;
  border: 0;
  background: transparent;
  color: #5268c8;
  cursor: pointer;
  font: inherit;
  font-size: 0.65rem;
  font-weight: 700;
}

.gemini-assistant-speak:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.gemini-assistant-vocabulary {
  padding: 9px;
  border: 1px solid #e1e6f4;
  border-radius: 9px;
  background: #fff;
}

.gemini-assistant-vocabulary-heading {
  margin: 0 0 7px;
  color: #7d89a0;
  font-size: 0.56rem;
  font-weight: 750;
  letter-spacing: 0.08em;
}

.gemini-assistant-vocabulary ul {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.gemini-assistant-vocabulary li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid #f0f1f5;
}

.gemini-assistant-vocabulary li > div {
  display: grid;
  min-width: 0;
  gap: 2px;
}

.gemini-assistant-vocabulary li strong {
  color: #4258c4;
  font-size: 0.7rem;
}

.gemini-assistant-vocabulary li span,
.gemini-assistant-vocabulary li small {
  color: #79849a;
  font-size: 0.61rem;
  line-height: 1.4;
}

.gemini-assistant-vocabulary li button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  max-width: 125px;
  padding: 6px 8px;
  border: 1px solid #dfe4f2;
  border-radius: 7px;
  background: #f7f8ff;
  color: #5368c6;
  cursor: pointer;
  font: inherit;
  font-size: 0.59rem;
  font-weight: 700;
}

.gemini-assistant-notebook-icon {
  width: 16px;
  height: 16px;
  flex: 0 0 16px;
}

.gemini-assistant-vocabulary li button:disabled {
  cursor: default;
  opacity: 0.65;
}

.gemini-assistant-avatar {
  width: 25px;
  height: 25px;
  flex: 0 0 25px;
  font-size: 0.78rem;
}

.gemini-assistant-thinking {
  color: #8993a5 !important;
}

.gemini-assistant-privacy {
  margin: 9px 0;
  color: #929bac;
  font-size: 0.65rem;
  line-height: 1.5;
}

.gemini-assistant-voice-notice {
  margin: 6px 0;
  color: #68758a;
  font-size: 0.68rem;
  line-height: 1.5;
}

.gemini-assistant-error,
.gemini-assistant-success {
  margin: 13px 0;
  padding: 10px 12px;
  border-radius: 9px;
  font-size: 0.75rem;
  line-height: 1.5;
}

.gemini-assistant-error {
  background: #fff1ef;
  color: #ad5148;
}

.gemini-assistant-success {
  background: #eef8f1;
  color: #327652;
}

.gemini-assistant-success a {
  margin-left: 5px;
  color: #2f704d;
  font-weight: 700;
  text-decoration: none;
}

.gemini-assistant-form {
  display: grid;
  gap: 8px;
  padding: 11px 12px;
  border: 1px solid #e0e5ee;
  border-radius: 11px;
  background: #fff;
}

.gemini-assistant-form textarea {
  width: 100%;
  min-height: 46px;
  max-height: 130px;
  padding: 4px 2px;
  resize: vertical;
  border: 0;
  outline: none;
  background: transparent;
  color: #293852;
  font: inherit;
  font-size: 0.79rem;
  line-height: 1.55;
}

.gemini-assistant-form textarea::placeholder {
  color: #9aa3b2;
}

.gemini-assistant-form-footer,
.gemini-assistant-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.gemini-assistant-form-footer > span {
  color: #929bac;
  font-size: 0.66rem;
}

.gemini-assistant-form-controls {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 7px;
  flex-wrap: wrap;
}

.gemini-assistant-voice-button {
  min-height: 36px;
  padding: 7px 10px;
  white-space: nowrap;
}

.gemini-assistant-primary,
.gemini-assistant-secondary {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 13px;
  border: 1px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  font: inherit;
  font-size: 0.72rem;
  font-weight: 700;
  transition: background 140ms ease, border-color 140ms ease;
}

.gemini-assistant-primary {
  background: #596ddd;
  color: #fff;
}

.gemini-assistant-primary:hover:not(:disabled) {
  background: #485dc9;
}

.gemini-assistant-secondary {
  border-color: #dfe4f2;
  background: #fff;
  color: #5969bd;
}

.gemini-assistant-secondary:hover:not(:disabled) {
  border-color: #bdc7f5;
  background: #f4f6ff;
}

.gemini-assistant-primary:disabled,
.gemini-assistant-secondary:disabled {
  cursor: not-allowed;
  opacity: 0.58;
}

.gemini-assistant-actions {
  margin-top: 11px;
}

.gemini-assistant-text-button {
  padding: 7px 0;
  border: 0;
  background: transparent;
  color: #5b6ed4;
  cursor: pointer;
  font: inherit;
  font-size: 0.7rem;
  font-weight: 700;
}

.gemini-assistant-text-button:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.gemini-assistant-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  clip-path: inset(50%);
}

.gemini-assistant-loading {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
  color: #788399;
  font-size: 0.75rem;
}

.gemini-assistant-spinner {
  width: 19px;
  height: 19px;
  flex: 0 0 19px;
  border: 2px solid #e0e5f1;
  border-top-color: #596ddd;
  border-radius: 50%;
  animation: gemini-spin 700ms linear infinite;
}

@keyframes gemini-spin {
  to { transform: rotate(360deg); }
}

.gemini-assistant-results-heading {
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid #eef0f4;
}

.gemini-assistant-results-heading h3 {
  margin: 5px 0 0;
  color: #283650;
  font-size: 0.91rem;
}

.gemini-assistant-task-list {
  display: grid;
  gap: 9px;
  margin: 13px 0 0;
  padding: 0;
  list-style: none;
}

.gemini-assistant-task {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 13px;
  border: 1px solid #eceef3;
  border-radius: 10px;
  background: #fdfdfe;
}

.gemini-assistant-task > div {
  min-width: 0;
}

.gemini-assistant-check {
  position: relative;
  display: grid;
  width: 19px;
  height: 19px;
  flex: 0 0 19px;
  margin-top: 2px;
  place-items: center;
  cursor: pointer;
}

.gemini-assistant-check input {
  position: absolute;
  width: 19px;
  height: 19px;
  margin: 0;
  cursor: pointer;
  opacity: 0;
}

.gemini-assistant-check span {
  display: grid;
  width: 18px;
  height: 18px;
  place-items: center;
  border: 1px solid #cbd2df;
  border-radius: 5px;
  background: #fff;
  color: transparent;
  font-size: 0.68rem;
  font-weight: 800;
}

.gemini-assistant-check input:checked + span {
  border-color: #586ddd;
  background: #586ddd;
  color: #fff;
}

.gemini-assistant-check input:focus-visible + span {
  outline: 3px solid rgb(91 111 226 / 25%);
  outline-offset: 2px;
}

.gemini-assistant-task-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.gemini-assistant-task-title h4 {
  margin: 0;
  color: #293852;
  font-size: 0.78rem;
}

.gemini-assistant-task-title > span {
  padding: 3px 7px;
  border-radius: 20px;
  font-size: 0.59rem;
  font-weight: 700;
}

.gemini-assistant-task-title > span.is-alta { background: #fff0ed; color: #bc594e; }
.gemini-assistant-task-title > span.is-media { background: #fff5e6; color: #ae7a2c; }
.gemini-assistant-task-title > span.is-baja { background: #edf7f1; color: #3d8b67; }

.gemini-assistant-task > div > p {
  margin: 5px 0 0;
  color: #818ca0;
  font-size: 0.71rem;
  line-height: 1.55;
}

.gemini-assistant-save-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid #eef0f4;
}

.gemini-assistant-save-row > span {
  color: #828da0;
  font-size: 0.69rem;
}

@media (max-width: 520px) {
  .gemini-assistant-fab {
    right: max(16px, env(safe-area-inset-right));
    bottom: max(16px, env(safe-area-inset-bottom));
  }

  .gemini-assistant-panel {
    padding: 18px;
  }

  .gemini-assistant-history {
    min-height: 270px;
    max-height: 340px;
    padding: 12px;
  }

  .gemini-assistant-message {
    max-width: 95%;
  }

  .gemini-assistant-vocabulary li {
    grid-template-columns: 1fr;
  }

  .gemini-assistant-vocabulary li button {
    max-width: none;
    justify-self: start;
  }

  .gemini-assistant-actions,
  .gemini-assistant-save-row {
    align-items: flex-start;
    flex-direction: column;
  }

  .gemini-assistant-form-footer {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .gemini-assistant-form-controls {
    flex-basis: 100%;
  }

  .gemini-assistant-form-controls > button {
    flex: 1 1 auto;
  }

  .gemini-assistant-save-row .gemini-assistant-primary,
  .gemini-assistant-actions .gemini-assistant-secondary {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .gemini-assistant-spinner {
    animation-duration: 0.01ms;
    animation-iteration-count: 1;
  }
}
</style>
