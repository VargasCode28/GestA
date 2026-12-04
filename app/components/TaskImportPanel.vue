<template>
  <section class="task-import-panel" aria-labelledby="task-import-title">
    <header class="task-import-heading">
      <div>
        <p class="task-card-overline">IMPORTACIÓN DE TAREAS</p>
        <h3 id="task-import-title">Organiza una planilla</h3>
      </div>
      <button class="task-import-close" type="button" aria-label="Cerrar importador" @click="emit('close')">
        ×
      </button>
    </header>

    <p class="task-import-intro">
      Carga un archivo Excel o CSV, revisa cómo quedarán tus tareas y confirma la importación.
    </p>

    <div class="task-import-ai-note" :class="{ 'is-organized': aiOrganized }">
      <span aria-hidden="true">✦</span>
      <div>
        <strong>{{ aiOrganized ? 'Plan organizado con Gemini' : 'Organiza con Gemini' }}</strong>
        <p>
          {{ aiOrganized
            ? 'Gemini sugirió prioridades y orden. Revisa la vista previa; fechas y descripciones siguen intactas.'
            : 'Gemini puede corregir títulos faltantes, sugerir prioridades y ordenar las tareas. Tú revisas antes de importar.' }}
        </p>
      </div>
      <button
        v-if="aiOrganized"
        class="task-import-ai-action is-reset"
        type="button"
        :disabled="aiOrganizing || importing || exporting"
        @click="clearAiOrganization"
      >
        Restaurar
      </button>
      <button
        v-else
        class="task-import-ai-action"
        type="button"
        :disabled="aiOrganizing || parsing || importing || exporting || previewRows.length === 0"
        @click="organizeWithAi"
      >
        {{ aiOrganizing ? 'Organizando…' : 'Organizar con IA' }}
      </button>
    </div>

    <div class="task-import-template">
      <span class="task-import-template-icon" aria-hidden="true">▤</span>
      <div>
        <strong>¿Empiezas desde cero?</strong>
        <small>Usa la plantilla compatible con Excel para mantener las columnas ordenadas.</small>
      </div>
      <a href="/plantilla-tareas-gesta.csv" download="plantilla-tareas-gesta.csv">
        Descargar plantilla <span aria-hidden="true">↓</span>
      </a>
    </div>

    <label class="task-import-upload">
      <input
        type="file"
        accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
        :disabled="parsing || importing || exporting || aiOrganizing"
        @change="handleFileSelection"
      >
      <span class="task-import-upload-icon" aria-hidden="true">↑</span>
      <span class="task-import-upload-copy">
        <strong>{{ fileName || 'Selecciona tu archivo' }}</strong>
        <small>{{ parsing ? 'Leyendo planilla…' : 'Excel .xlsx o CSV · máximo 10 MB' }}</small>
      </span>
      <span class="task-import-upload-action">{{ fileName ? 'Cambiar' : 'Explorar' }}</span>
    </label>

    <p v-if="importError" class="task-import-error" role="alert">{{ importError }}</p>
    <p v-if="exportError" class="task-import-error" role="alert">{{ exportError }}</p>

    <div v-if="rawRows.length > 0" class="task-import-review">
      <label class="task-import-header-option">
        <input v-model="hasHeaderRow" type="checkbox" :disabled="exporting" @change="clearAiOrganization">
        La primera fila contiene nombres de columnas
      </label>

      <div class="task-import-mapping">
        <label v-for="field in mappingFields" :key="field.key">
          <span>{{ field.label }}<small v-if="field.required"> · obligatorio</small></span>
          <select
            :value="columnMapping[field.key] ?? ''"
            :disabled="exporting"
            @change="updateColumnMapping(field.key, $event)"
          >
            <option value="">Sin asignar</option>
            <option v-for="(header, index) in headers" :key="index" :value="index">
              {{ header }}
            </option>
          </select>
        </label>
      </div>

      <div class="task-import-summary" aria-label="Resumen de revisión">
        <span><strong>{{ validRows.length }}</strong> listas para importar</span>
        <span :class="{ 'has-issues': rowsWithErrors.length > 0 }">
          <strong>{{ rowsWithErrors.length }}</strong> con errores
        </span>
        <span :class="{ 'has-duplicates': duplicateRows.length > 0 }">
          <strong>{{ duplicateRows.length }}</strong> posibles duplicadas
        </span>
      </div>

      <div class="task-import-preview-heading">
        <div>
          <strong>Vista previa</strong>
          <span>{{ previewRows.length }} filas · {{ validRows.length }} listas para importar</span>
        </div>
        <span v-if="aiOrganized" class="task-import-ai-label">Orden sugerido por Gemini</span>
        <span v-else-if="previewRows.length > previewLimit">Primeras {{ previewLimit }}</span>
      </div>

      <p v-if="previewRows.length === 0" class="task-import-empty">
        La planilla no tiene tareas todavía. Agrega filas debajo de los encabezados y vuelve a cargarla.
      </p>

      <div v-else class="task-import-table-wrap">
        <table class="task-import-table">
          <thead>
            <tr>
              <th scope="col">Fila</th>
              <th scope="col">Tarea</th>
              <th scope="col">Fecha</th>
              <th scope="col">Prioridad</th>
              <th scope="col">Estado</th>
              <th scope="col">Revisión</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in displayedRows" :key="row.rowNumber">
              <td>{{ row.rowNumber }}</td>
              <td class="task-import-title-cell">{{ row.title || 'Sin título' }}</td>
              <td>{{ row.dueDate || '—' }}</td>
              <td>{{ priorityLabel(row.priority) }}</td>
              <td>{{ row.completed ? 'Completada' : 'Pendiente' }}</td>
              <td>
                <span
                  class="task-import-row-status"
                  :class="{
                    'has-error': row.errors.length > 0,
                    'has-warning': row.errors.length === 0 && row.warnings.length > 0,
                  }"
                  :title="[...row.errors, ...row.warnings].join(' · ')"
                >
                  {{
                    row.errors.length > 0
                      ? `${row.errors[0]}${row.errors.length > 1 ? ` (+${row.errors.length - 1})` : ''}`
                      : row.warnings.length > 0 ? 'Posible duplicada' : 'Lista'
                  }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p class="task-import-note">
        Las columnas que no asignes también se conservarán en la descripción. Las filas con errores no se importarán; las posibles duplicadas se marcan para que las revises.
      </p>

      <div class="task-import-actions">
        <button class="task-import-cancel" type="button" :disabled="importing || exporting || aiOrganizing" @click="resetImport">
          Limpiar
        </button>
        <button
          class="task-import-export"
          type="button"
          :disabled="exporting || importing || aiOrganizing || validRows.length === 0"
          @click="exportToExcel"
        >
          {{ exporting ? 'Preparando Excel…' : `Exportar Excel (${validRows.length})` }}
        </button>
        <button
          class="task-import-confirm"
          type="button"
          :disabled="importing || exporting || aiOrganizing || validRows.length === 0"
          @click="confirmImport"
        >
          {{ importing ? 'Importando…' : `Importar ${validRows.length} tareas` }}
        </button>
      </div>
      <p class="task-import-export-note">
        El Excel incluirá las filas listas en el orden de la vista previa; las filas con errores se omiten.
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
const emit = defineEmits<{
  (event: 'close'): void
  (event: 'imported', count: number): void
}>()

const {
  taskStore,
  previewLimit,
  maxFileSize,
  rawRows,
  fileName,
  hasHeaderRow,
  parsing,
  importing,
  exporting,
  aiOrganizing,
  importError,
  exportError,
  aiOrganizationOrder,
  aiSuggestedTitles,
  aiSuggestedPriorities,
  columnMapping,
  mappingFields,
  columnCount,
  headers,
  dataRows,
  aiOrganized,
  parsedPreviewRows,
  previewRows,
  validRows,
  rowsWithErrors,
  duplicateRows,
  displayedRows,
  cellText,
  normalizeHeader,
  normalizeTaskTitle,
  findHeaderColumn,
  inferColumnMapping,
  getMappedCell,
  getMappedCellValue,
  updateColumnMapping,
  clearAiOrganization,
  organizeWithAi,
  dateKey,
  parseDueDate,
  parsePriority,
  priorityLabel,
  parseStatus,
  handleFileSelection,
  readCsv,
  errorMessage,
  requestErrorMessage,
  confirmImport,
  exportToExcel,
  resetImport,
} = useTaskImportPanel(emit)
</script>
