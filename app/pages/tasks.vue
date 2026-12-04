<template>
  <div class="tasks-page">
    <header class="tasks-header">
      <NuxtLink class="tasks-brand" to="/tasks" aria-label="GestA, mis tareas">
        <img src="/gesta-logo.png" alt="">
        <span>GestA<small>ESPACIO PERSONAL</small></span>
      </NuxtLink>

      <nav class="tasks-navigation" aria-label="Vistas de tareas">
        <NuxtLink
          to="/tasks"
          :class="{ 'is-active': activeView === 'list' }"
          :aria-current="activeView === 'list' ? 'page' : undefined"
        >
          Mis tareas
        </NuxtLink>
        <NuxtLink
          to="/tasks?view=calendar"
          :class="{ 'is-active': activeView === 'calendar' }"
          :aria-current="activeView === 'calendar' ? 'page' : undefined"
        >
          Calendario
        </NuxtLink>
        <NuxtLink to="/operations">Operaciones</NuxtLink>
        <NuxtLink to="/english">Inglés</NuxtLink>
      </nav>

      <button class="tasks-logout" type="button" :disabled="loggingOut" @click="handleLogout">
        <span>{{ loggingOut ? 'Saliendo...' : 'Cerrar sesión' }}</span>
        <span aria-hidden="true">↗</span>
      </button>
    </header>

    <main class="tasks-main">
      <section class="tasks-welcome" aria-labelledby="welcome-title">
        <div>
          <p class="tasks-eyebrow"><span aria-hidden="true"></span> {{ todayLabel }}</p>
          <h1 id="welcome-title">Hola, {{ firstName }}.</h1>
          <p class="tasks-subtitle">Un paso a la vez. Aquí tienes espacio para lo que importa.</p>
        </div>
      </section>

      <section class="tasks-stats" aria-label="Resumen de tareas">
        <article class="tasks-stat-card">
          <div>
            <p>Pendientes</p>
            <strong>{{ pendingTasks.length }}</strong>
          </div>
        </article>
        <article class="tasks-stat-card">
          <div>
            <p>Para hoy</p>
            <strong>{{ tasksDueToday }}</strong>
          </div>
        </article>
        <article class="tasks-stat-card">
          <div>
            <p>Completadas</p>
            <strong>{{ completedTasks.length }}</strong>
          </div>
        </article>
      </section>

      <p
        v-if="feedbackMessage"
        class="tasks-feedback"
        :class="`is-${feedbackType}`"
        :role="feedbackType === 'error' ? 'alert' : 'status'"
      >
        {{ feedbackMessage }}
      </p>

      <div class="tasks-workspace">
        <section class="task-create-card" aria-labelledby="create-title">
          <div class="task-card-heading">
            <div>
              <p class="task-card-overline">CAPTURA RÁPIDA</p>
              <h2 id="create-title">Nueva tarea</h2>
            </div>
          </div>
          <p class="task-form-intro">Sácala de tu cabeza y ponla en tu lista.</p>

          <form class="task-create-form" @submit.prevent="createTask">
            <label for="task-title">¿Qué necesitas hacer?</label>
            <input
              id="task-title"
              v-model="draftTitle"
              name="title"
              type="text"
              maxlength="160"
              placeholder="Ej. Preparar la presentación"
              required
            >

            <label for="task-description">Un poco más de contexto <span>(opcional)</span></label>
            <textarea
              id="task-description"
              v-model="draftDescription"
              name="description"
              rows="2"
              maxlength="1000"
              placeholder="Añade un detalle que te ayude a empezar..."
            />

            <div class="task-form-row">
              <div>
                <label for="task-priority">Prioridad</label>
                <select id="task-priority" v-model="draftPriority" name="priority">
                  <option value="baja">Baja</option>
                  <option value="media">Normal</option>
                  <option value="alta">Alta</option>
                </select>
              </div>
              <div>
                <label for="task-date">Fecha límite</label>
                <input id="task-date" v-model="draftDueDate" name="dueDate" type="date">
              </div>
            </div>

            <button class="task-add-button" type="submit" :disabled="saving || !draftTitle.trim()">
              <span class="task-add-icon" aria-hidden="true">{{ saving ? '…' : '+' }}</span>
              <span>{{ saving ? 'Guardando tarea' : 'Añadir tarea' }}</span>
            </button>
          </form>
          <p class="task-private-note"><span aria-hidden="true">●</span> Tus tareas son privadas y solo tú puedes verlas.</p>
        </section>

        <Transition name="workspace-view" mode="out-in">
          <section
            v-if="activeView === 'list'"
            key="tasks-list"
            class="task-list-card"
            aria-labelledby="list-title"
          >
          <div class="task-list-heading">
            <div>
              <p class="task-card-overline">TU ESPACIO DE TRABAJO</p>
              <h2 id="list-title">Tu lista</h2>
            </div>
            <div class="task-list-actions">
              <label class="task-sort-control">
                <span>Ordenar</span>
                <select v-model="taskSort" aria-label="Ordenar tareas">
                  <option value="dueDate">Por fecha</option>
                  <option value="priority">Por prioridad</option>
                  <option value="title">Por nombre</option>
                </select>
              </label>
              <button
                class="task-import-trigger"
                type="button"
                :aria-expanded="showImportPanel"
                @click="showImportPanel = !showImportPanel"
              >
                <span aria-hidden="true">↑</span> Importar Excel
              </button>
              <span class="task-total">{{ pendingTasks.length }} por hacer</span>
            </div>
          </div>

          <div class="task-filters" aria-label="Filtrar tareas">
            <button
              v-for="filter in taskFilters"
              :key="filter.value"
              type="button"
              :class="{ 'is-active': activeFilter === filter.value }"
              :aria-pressed="activeFilter === filter.value"
              @click="activeFilter = filter.value"
            >
              {{ filter.label }}
            </button>
          </div>

          <TaskImportPanel
            v-if="showImportPanel && user"
            @close="showImportPanel = false"
            @imported="handleTasksImported"
          />

          <div v-if="loading" class="task-state">
            <span class="task-loading-mark" aria-hidden="true">G</span>
            <h3>Preparando tu espacio</h3>
            <p>Estamos cargando tus tareas.</p>
          </div>
          <div v-else-if="loadError" class="task-state">
            <span class="task-state-icon" aria-hidden="true">!</span>
            <h3>No pudimos cargar tus tareas</h3>
            <p>{{ loadError }}</p>
            <button class="task-retry-button" type="button" @click="loadWorkspace">Intentar de nuevo</button>
          </div>
          <div v-else-if="tasks.length === 0" class="task-state">
            <span class="task-state-icon task-state-check" aria-hidden="true">✓</span>
            <h3>Un comienzo despejado.</h3>
            <p>Añade una tarea y empieza a organizar tu día a tu manera.</p>
          </div>
          <div v-else-if="visibleTasks.length === 0" class="task-state task-state-compact">
            <h3>No hay tareas en esta vista</h3>
            <p>Prueba con otro filtro para ver el resto de tu lista.</p>
          </div>
          <ul v-else class="task-list">
            <li
              v-for="task in visibleTasks"
              :key="task.id"
              class="task-item"
              :class="{ 'is-completed': task.completed }"
            >
              <button
                class="task-complete-button"
                type="button"
                :aria-label="task.completed ? `Marcar ${task.title} como pendiente` : `Completar ${task.title}`"
                :aria-pressed="task.completed"
                :disabled="updatingTaskId === task.id"
                @click="toggleTask(task)"
              >
                <span v-if="task.completed" aria-hidden="true">✓</span>
              </button>
              <div class="task-item-content">
                <h3>{{ task.title }}</h3>
                <p v-if="task.description" class="task-item-description">{{ task.description }}</p>
                <div class="task-item-meta">
                  <span class="task-priority" :class="`priority-${task.priority}`">
                    <span aria-hidden="true"></span>{{ priorityLabel(task.priority) }}
                  </span>
                  <span
                    v-if="task.dueDate"
                    class="task-due-date"
                    :class="{ 'is-overdue': isOverdue(task) }"
                  >
                    <span aria-hidden="true">◷</span>{{ dueDateLabel(task) }}
                  </span>
                  <span v-else class="task-no-date">Sin fecha</span>
                </div>
              </div>
              <button
                class="task-delete-button"
                type="button"
                :aria-label="`Eliminar ${task.title}`"
                :disabled="deletingTaskId === task.id"
                @click="deleteTask(task)"
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          </ul>
          </section>

          <section
            v-else
            key="tasks-calendar"
            class="task-calendar-card"
            aria-labelledby="calendar-title"
          >
          <div class="task-calendar-heading">
            <div>
              <p class="task-card-overline">UNA MIRADA ADELANTE</p>
              <h2 id="calendar-title">Tu calendario</h2>
            </div>
            <div class="calendar-controls">
              <strong>{{ calendarMonthLabel }}</strong>
              <button type="button" aria-label="Mes anterior" @click="changeMonth(-1)">‹</button>
              <button type="button" aria-label="Mes siguiente" @click="changeMonth(1)">›</button>
            </div>
          </div>

          <div v-if="loading" class="task-calendar-loading">Cargando calendario…</div>
          <div v-else-if="loadError" class="task-calendar-loading">
            <p>{{ loadError }}</p>
            <button class="task-retry-button" type="button" @click="loadWorkspace">Intentar de nuevo</button>
          </div>
          <div v-else class="calendar-grid">
            <span v-for="day in weekdayLabels" :key="day" class="calendar-weekday">{{ day }}</span>
            <div
              v-for="cell in calendarCells"
              :key="cell.dateKey"
              class="calendar-day"
              :class="{
                'is-outside-month': !cell.inCurrentMonth,
                'is-today': cell.dateKey === todayKey,
                'has-tasks': cell.tasks.length > 0,
              }"
            >
              <span class="calendar-day-number">{{ cell.day }}</span>
              <div class="calendar-day-tasks">
                <span
                  v-for="task in cell.tasks.slice(0, 2)"
                  :key="task.id"
                  class="calendar-task"
                  :class="[`priority-${task.priority}`, { 'is-completed': task.completed }]"
                  :title="task.title"
                >
                  {{ task.title }}
                </span>
                <span v-if="cell.tasks.length > 2" class="calendar-more">
                  +{{ cell.tasks.length - 2 }} más
                </span>
              </div>
            </div>
          </div>
          <p class="calendar-hint">Las tareas con fecha límite aparecerán aquí.</p>
          </section>
        </Transition>
      </div>

      <footer class="tasks-footer">
        <span>GESTA <i>·</i> ORGANIZA TU DÍA, A TU MANERA</span>
        <span v-if="user">{{ user.email }}</span>
      </footer>
    </main>
  </div>
</template>

<script setup lang="ts">
const {
  user,
  taskStore,
  tasks,
  profileLoading,
  loading,
  loadError,
  saving,
  loggingOut,
  updatingTaskId,
  deletingTaskId,
  feedbackMessage,
  feedbackType,
  activeView,
  activeFilter,
  taskSort,
  showImportPanel,
  draftTitle,
  draftDescription,
  draftPriority,
  draftDueDate,
  calendarMonth,
  taskFilters,
  weekdayLabels,
  todayKey,
  todayLabel,
  firstName,
  pendingTasks,
  completedTasks,
  tasksDueToday,
  visibleTasks,
  calendarMonthLabel,
  calendarCells,
  loadWorkspace,
  createTask,
  handleTasksImported,
  toggleTask,
  deleteTask,
  handleLogout,
  changeMonth,
  formatTaskDate,
  dueDateLabel,
  isOverdue,
  priorityLabel,
  showFeedback,
  clearFeedback,
} = useTasksPage()
</script>
