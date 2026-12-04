import { useTaskStore, type TaskPriority } from '../stores/tasks'

export function useTaskImportPanel(emit: (event: 'imported', count: number) => void) {
type MappingKey = 'title' | 'description' | 'dueDate' | 'priority' | 'status'

interface ColumnMapping {
  title: number | null
  description: number | null
  dueDate: number | null
  priority: number | null
  status: number | null
}

interface TaskImportPreviewRow {
  rowNumber: number
  title: string
  description: string
  dueDate: string | null
  priority: TaskPriority
  completed: boolean
  errors: string[]
  warnings: string[]
}



const taskStore = useTaskStore()
const previewLimit = 8
const maxFileSize = 10 * 1024 * 1024
const rawRows = ref<unknown[][]>([])
const fileName = ref('')
const hasHeaderRow = ref(true)
const parsing = ref(false)
const importing = ref(false)
const exporting = ref(false)
const aiOrganizing = ref(false)
const importError = ref('')
const exportError = ref('')
const aiOrganizationOrder = ref<number[]>([])
const aiSuggestedTitles = ref<Record<number, string>>({})
const aiSuggestedPriorities = ref<Record<number, TaskPriority>>({})
const columnMapping = ref<ColumnMapping>({
  title: null,
  description: null,
  dueDate: null,
  priority: null,
  status: null,
})

const mappingFields: { key: MappingKey, label: string, required?: boolean }[] = [
  { key: 'title', label: 'Nombre de tarea', required: true },
  { key: 'description', label: 'Descripción' },
  { key: 'dueDate', label: 'Fecha límite' },
  { key: 'priority', label: 'Prioridad' },
  { key: 'status', label: 'Estado' },
]

const columnCount = computed(() =>
  rawRows.value.reduce((max, row) => Math.max(max, row.length), 0),
)
const headers = computed(() => {
  const firstRow = hasHeaderRow.value ? rawRows.value[0] || [] : []

  return Array.from({ length: columnCount.value }, (_, index) => {
    const header = cellText(firstRow[index])
    return header || `Columna ${index + 1}`
  })
})
const dataRows = computed(() =>
  hasHeaderRow.value ? rawRows.value.slice(1) : rawRows.value,
)
const aiOrganized = computed(() => aiOrganizationOrder.value.length > 0)
const parsedPreviewRows = computed<TaskImportPreviewRow[]>(() => {
  const selectedColumns = new Set(
    Object.values(columnMapping.value).filter((index): index is number => index !== null),
  )

  return dataRows.value.flatMap((row, index) => {
    if (row.every(cell => cellText(cell) === '')) return []

    const errors: string[] = []
    const title = getMappedCell(row, columnMapping.value.title)
    if (!title) errors.push('Falta el título')
    if (title.length > 160) errors.push('Título supera 160 caracteres')

    const description = getMappedCell(row, columnMapping.value.description)
    const extraDetails = row.flatMap((cell, columnIndex) => {
      if (selectedColumns.has(columnIndex)) return []

      const value = cellText(cell)
      return value ? [`${headers.value[columnIndex]}: ${value}`] : []
    })
    const fullDescription = [description, ...extraDetails].filter(Boolean).join('\n')
    if (fullDescription.length > 1000) errors.push('Detalles superan 1000 caracteres')

    const rawDate = getMappedCellValue(row, columnMapping.value.dueDate)
    const parsedDate = parseDueDate(rawDate)
    if (parsedDate.error) errors.push('Fecha no válida')

    const parsedPriority = parsePriority(getMappedCell(row, columnMapping.value.priority))
    if (parsedPriority.error) errors.push('Prioridad no reconocida')
    const rawStatus = getMappedCell(row, columnMapping.value.status)
    const parsedStatus = parseStatus(rawStatus)
    if (parsedStatus.error) errors.push('Estado no reconocido')

    return [{
      rowNumber: index + (hasHeaderRow.value ? 2 : 1),
      title,
      description: fullDescription,
      dueDate: parsedDate.value,
      priority: parsedPriority.value,
      completed: parsedStatus.completed,
      errors,
      warnings: [],
    }]
  })
})
const previewRows = computed<TaskImportPreviewRow[]>(() => {
  let rows = parsedPreviewRows.value
  if (aiOrganized.value) {
    const positionByRow = new Map(aiOrganizationOrder.value.map((rowNumber, index) => [rowNumber, index]))
    rows = rows
      .map((row) => {
        const title = aiSuggestedTitles.value[row.rowNumber]
        const priority = aiSuggestedPriorities.value[row.rowNumber]
        return {
          ...row,
          title: title ?? row.title,
          priority: priority ?? row.priority,
          errors: row.errors.filter((error) => {
            if (title && (error === 'Falta el título' || error === 'Título supera 160 caracteres')) return false
            if (priority && error === 'Prioridad no reconocida') return false
            return true
          }),
        }
      })
      .sort((left, right) => {
        const leftPosition = positionByRow.get(left.rowNumber)
        const rightPosition = positionByRow.get(right.rowNumber)
        if (leftPosition === undefined) return rightPosition === undefined ? 0 : 1
        if (rightPosition === undefined) return -1
        return leftPosition - rightPosition
      })
  }

  const firstRowByTitle = new Map<string, number>()
  return rows.map((row) => {
    const titleKey = normalizeTaskTitle(row.title)
    if (!titleKey) return { ...row, warnings: [] }

    const firstRowNumber = firstRowByTitle.get(titleKey)
    if (firstRowNumber !== undefined) {
      return { ...row, warnings: [`Posible duplicada de fila ${firstRowNumber}`] }
    }

    firstRowByTitle.set(titleKey, row.rowNumber)
    return { ...row, warnings: [] }
  })
})
const validRows = computed(() => previewRows.value.filter(row => row.errors.length === 0))
const rowsWithErrors = computed(() => previewRows.value.filter(row => row.errors.length > 0))
const duplicateRows = computed(() => previewRows.value.filter(row => row.warnings.length > 0))
const displayedRows = computed(() => previewRows.value.slice(0, previewLimit))

function cellText(value: unknown): string {
  if (value === null || value === undefined) return ''

  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) return ''
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
  }

  return String(value).trim()
}

function normalizeHeader(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function normalizeTaskTitle(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function findHeaderColumn(columnNames: string[], aliases: string[]) {
  const normalizedAliases = aliases.map(normalizeHeader)
  return columnNames.findIndex(name => normalizedAliases.includes(normalizeHeader(name)))
}

function inferColumnMapping(columnNames: string[]): ColumnMapping {
  const title = findHeaderColumn(columnNames, [
    'tarea', 'tareas', 'task', 'tasks', 'title', 'task name', 'task title', 'work item', 'nombre de tarea',
    'titulo', 'actividad', 'nombre', 'asunto',
  ])
  const description = findHeaderColumn(columnNames, [
    'descripcion', 'description', 'detalle', 'detalles', 'details', 'observacion',
    'observaciones', 'comentario', 'notas',
  ])
  const dueDate = findHeaderColumn(columnNames, [
    'fecha', 'fecha limite', 'fecha de vencimiento', 'fecha vencimiento',
    'vencimiento', 'due date', 'deadline',
  ])
  const priority = findHeaderColumn(columnNames, ['prioridad', 'priority', 'urgencia'])
  const status = findHeaderColumn(columnNames, [
    'estado', 'status', 'completada', 'completado', 'completed',
  ])

  return {
    title: title >= 0 ? title : columnNames.length > 0 ? 0 : null,
    description: description >= 0 ? description : null,
    dueDate: dueDate >= 0 ? dueDate : null,
    priority: priority >= 0 ? priority : null,
    status: status >= 0 ? status : null,
  }
}

function getMappedCell(row: unknown[], columnIndex: number | null) {
  return cellText(getMappedCellValue(row, columnIndex))
}

function getMappedCellValue(row: unknown[], columnIndex: number | null) {
  return columnIndex === null ? null : row[columnIndex]
}

function updateColumnMapping(field: MappingKey, event: Event) {
  const select = event.target
  if (!(select instanceof HTMLSelectElement)) return

  clearAiOrganization()
  const selectedColumn = select.value === '' ? null : Number(select.value)
  columnMapping.value = {
    ...columnMapping.value,
    [field]: Number.isInteger(selectedColumn) ? selectedColumn : null,
  }
}

function clearAiOrganization() {
  aiOrganizationOrder.value = []
  aiSuggestedTitles.value = {}
  aiSuggestedPriorities.value = {}
}

async function organizeWithAi() {
  const tasks = previewRows.value.map(({ rowNumber, title, description, dueDate, priority, errors }) => ({
    rowNumber,
    title,
    description,
    dueDate,
    priority,
    issues: errors,
  }))
  if (!tasks.length || aiOrganizing.value) return

  const totalTextLength = tasks.reduce(
    (total, task) => total + task.title.length + task.description.length + task.issues.join(' ').length,
    0,
  )
  if (totalTextLength > 80_000) {
    importError.value = 'La planilla contiene demasiado texto para organizarla con IA. Puedes importarla manualmente.'
    return
  }

  aiOrganizing.value = true
  importError.value = ''
  try {
    const result = await $fetch<{ tasks: { rowNumber: number, priority: TaskPriority, title?: string }[] }>(
      '/api/tasks/ai-organize-import',
      {
        method: 'POST',
        body: { tasks },
      },
    )
    if (!Array.isArray(result.tasks) || result.tasks.length !== tasks.length) {
      throw new Error('Gemini no devolvió una organización completa. Inténtalo otra vez.')
    }

    const validRowNumbers = new Set(tasks.map(task => task.rowNumber))
    const seenRowNumbers = new Set<number>()
    const nextTitles: Record<number, string> = {}
    const nextPriorities: Record<number, TaskPriority> = {}
    const nextOrder: number[] = []
    for (const suggestion of result.tasks) {
      if (
        !Number.isInteger(suggestion.rowNumber)
        || !validRowNumbers.has(suggestion.rowNumber)
        || seenRowNumbers.has(suggestion.rowNumber)
        || (suggestion.priority !== 'baja' && suggestion.priority !== 'media' && suggestion.priority !== 'alta')
        || (
          suggestion.title !== undefined
          && (
            typeof suggestion.title !== 'string'
            || !suggestion.title.trim()
            || suggestion.title.trim().length > 160
          )
        )
      ) {
        throw new Error('Gemini devolvió una organización inválida. Inténtalo otra vez.')
      }

      seenRowNumbers.add(suggestion.rowNumber)
      if (suggestion.title) nextTitles[suggestion.rowNumber] = suggestion.title.trim()
      nextPriorities[suggestion.rowNumber] = suggestion.priority
      nextOrder.push(suggestion.rowNumber)
    }

    aiSuggestedTitles.value = nextTitles
    aiSuggestedPriorities.value = nextPriorities
    aiOrganizationOrder.value = nextOrder
  }
  catch (error: unknown) {
    importError.value = requestErrorMessage(error, 'No se pudo organizar la planilla con Gemini.')
  }
  finally {
    aiOrganizing.value = false
  }
}

function dateKey(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    return null
  }

  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function parseDueDate(value: unknown): { value: string | null, error: boolean } {
  if (value === null || value === undefined || cellText(value) === '') {
    return { value: null, error: false }
  }

  if (value instanceof Date) {
    const key = dateKey(value.getFullYear(), value.getMonth() + 1, value.getDate())
    return { value: key, error: key === null }
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value < 20_000 || value > 2_958_465) {
      return { value: null, error: true }
    }

    const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(value) * 86_400_000)
    const key = dateKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
    return { value: key, error: key === null }
  }

  const text = cellText(value)
  const isoDate = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|T|\s)/.exec(text)
  if (isoDate) {
    const key = dateKey(Number(isoDate[1]), Number(isoDate[2]), Number(isoDate[3]))
    return { value: key, error: key === null }
  }

  const dayFirstDate = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(text)
  if (dayFirstDate) {
    const key = dateKey(Number(dayFirstDate[3]), Number(dayFirstDate[2]), Number(dayFirstDate[1]))
    return { value: key, error: key === null }
  }

  const excelSerial = /^\d{4,5}(?:\.\d+)?$/.test(text) ? Number(text) : Number.NaN
  if (Number.isFinite(excelSerial) && excelSerial >= 20_000 && excelSerial <= 2_958_465) {
    return parseDueDate(excelSerial)
  }

  return { value: null, error: true }
}

function parsePriority(value: string): { value: TaskPriority, error: boolean } {
  const priority = normalizeHeader(value)
  if (!priority) return { value: 'media', error: false }
  if (['alta', 'high', 'urgent', 'urgente', 'critica', 'critical', '1'].includes(priority)) {
    return { value: 'alta', error: false }
  }
  if (['baja', 'low', '3'].includes(priority)) return { value: 'baja', error: false }
  if (['media', 'medium', 'normal', 'moderada', 'moderate', '2'].includes(priority)) {
    return { value: 'media', error: false }
  }

  return { value: 'media', error: true }
}

function priorityLabel(priority: TaskPriority) {
  if (priority === 'alta') return 'Alta'
  if (priority === 'baja') return 'Baja'
  return 'Normal'
}

function parseStatus(value: string): { completed: boolean, error: boolean } {
  const status = normalizeHeader(value)
  if (!status) return { completed: false, error: false }
  if (['done', 'hecho', 'hecha', 'completada', 'completado', 'terminada', 'terminado', 'realizada', 'realizado', 'finished', 'finalizada', 'finalizado', 'lista', 'listo', 'true', '1', 'si', 'yes'].includes(status)) {
    return { completed: true, error: false }
  }
  if (['pending', 'pendiente', 'todo', 'inprogress', 'ongoing', 'notstarted', 'noiniciado', 'encurso', 'enprogreso', 'proceso', 'abierta', 'abierto', 'open', 'false', '0', 'no'].includes(status)) {
    return { completed: false, error: false }
  }

  return { completed: false, error: true }
}

async function handleFileSelection(event: Event) {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return

  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  importError.value = ''
  exportError.value = ''
  rawRows.value = []
  fileName.value = ''
  clearAiOrganization()

  if (file.size > maxFileSize) {
    importError.value = 'El archivo supera el límite de 10 MB.'
    return
  }

  parsing.value = true
  try {
    const extension = file.name.split('.').pop()?.toLowerCase()
    let rows: unknown[][]

    if (extension === 'csv') {
      rows = await readCsv(file)
    }
    else if (extension === 'xlsx') {
      const { default: readXlsxFile } = await import('read-excel-file/browser')
      const sheets = await readXlsxFile(file)
      if (!sheets[0]) {
        throw new Error('El archivo Excel no contiene hojas para importar.')
      }

      rows = sheets[0].data
    }
    else {
      throw new Error('Usa un archivo Excel .xlsx o CSV.')
    }

    if (rows.length === 0) {
      throw new Error('La planilla no contiene filas para importar.')
    }

    rawRows.value = rows
    hasHeaderRow.value = true
    fileName.value = file.name
    columnMapping.value = inferColumnMapping(headers.value)

    if (dataRows.value.filter(row => row.some(cell => cellText(cell) !== '')).length > 500) {
      rawRows.value = []
      fileName.value = ''
      throw new Error('Puedes importar hasta 500 tareas por archivo.')
    }
  }
  catch (error) {
    importError.value = errorMessage(error)
  }
  finally {
    parsing.value = false
  }
}

function readCsv(file: File): Promise<unknown[][]> {
  return import('papaparse').then(({ default: Papa }) =>
    new Promise((resolve, reject) => {
      Papa.parse<string[]>(file, {
        skipEmptyLines: 'greedy',
        complete: (result) => {
          if (result.errors.length > 0) {
            reject(new Error(`No se pudo leer el CSV: ${result.errors[0]?.message || 'revisa su formato.'}`))
            return
          }

          resolve(result.data)
        },
        error: reject,
      })
    }),
  )
}

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message
  return 'No se pudo leer la planilla. Revisa el archivo e inténtalo otra vez.'
}

function requestErrorMessage(error: unknown, fallback: string) {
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

  return errorMessage(error) || fallback
}

async function confirmImport() {
  if (importing.value || validRows.value.length === 0) return

  importing.value = true
  importError.value = ''
  try {
    const tasks = await taskStore.importTasks(validRows.value.map(row => ({
      title: row.title,
      description: row.description,
      dueDate: row.dueDate,
      priority: row.priority,
      completed: row.completed,
    })))
    emit('imported', tasks.length)
  }
  catch (error) {
    importError.value = errorMessage(error)
  }
  finally {
    importing.value = false
  }
}

async function exportToExcel() {
  if (exporting.value || importing.value || validRows.value.length === 0) return

  exporting.value = true
  exportError.value = ''
  const rowsToExport = validRows.value
  try {
    const { default: writeXlsxFile } = await import('write-excel-file/browser')
    const rows = [
      ['Tarea', 'Descripción', 'Fecha límite', 'Prioridad', 'Estado'],
      ...rowsToExport.map(row => [
        row.title,
        row.description,
        row.dueDate || '',
        priorityLabel(row.priority),
        row.completed ? 'Completada' : 'Pendiente',
      ]),
    ]

    await writeXlsxFile(rows, { sheet: 'Tareas' }).toFile('tareas-gesta-organizadas.xlsx')
  }
  catch (error) {
    exportError.value = error instanceof Error
      ? `No se pudo exportar el Excel: ${error.message}`
      : 'No se pudo exportar el Excel. Inténtalo otra vez.'
  }
  finally {
    exporting.value = false
  }
}

function resetImport() {
  rawRows.value = []
  fileName.value = ''
  importError.value = ''
  exportError.value = ''
  columnMapping.value = { title: null, description: null, dueDate: null, priority: null, status: null }
  clearAiOrganization()
}

  return {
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
  }
}
