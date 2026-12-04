import { calculateVatAmount, CHILE_VAT_RATE_PERCENT } from '../../shared/operations'

type OperationsModuleId = 'orders' | 'deliveries' | 'inventory'

interface OperationsUser {
  id: string
  name: string
  email: string
}

interface OperationsModule {
  id: OperationsModuleId
  title: string
  singular: string
  description: string
  icon: string
  photo: string
  kicker: string
  emptyTitle: string
  emptyDescription: string
}

interface OperationsOrder {
  id: string
  customerName: string
  productName: string
  quantity: number
  netAmount: number
  vatRate: number
  vatAmount: number
  totalAmount: number
  dueDate: string | null
  status: string
  createdAt: string
}

interface OperationsDelivery {
  id: string
  orderId: string | null
  recipient: string
  address: string
  scheduledDate: string | null
  status: string
  createdAt: string
}

interface InventoryItem {
  id: string
  sku: string
  productName: string
  quantity: number
  minimumQuantity: number
  unit: string
  createdAt: string
  updatedAt: string
}

interface OperationsData {
  orders: OperationsOrder[]
  deliveries: OperationsDelivery[]
  inventory: InventoryItem[]
}

export function useOperationsPage() {
  const modules: OperationsModule[] = [
    {
      id: 'orders',
      title: 'Pedidos',
      singular: 'pedido',
      description: 'Ten a la vista cada solicitud, su estado y fecha de entrega.',
      icon: '▤',
      photo: '/operations-business.jpg',
      kicker: 'VENTAS Y SEGUIMIENTO',
      emptyTitle: 'Tus pedidos empiezan aquí',
      emptyDescription: 'Registra clientes, productos, montos y el avance de cada pedido.',
    },
    {
      id: 'deliveries',
      title: 'Entregas',
      singular: 'entrega',
      description: 'Coordina fechas, destinos y el avance de cada despacho.',
      icon: '↗',
      photo: '/operations-delivery.jpg',
      kicker: 'LOGÍSTICA DE DESPACHO',
      emptyTitle: 'Prepara tu próxima entrega',
      emptyDescription: 'Organiza destinatarios, direcciones, fechas y estados de entrega.',
    },
    {
      id: 'inventory',
      title: 'Inventario',
      singular: 'producto',
      description: 'Controla existencias y detecta a tiempo qué necesitas reponer.',
      icon: '▦',
      photo: '/operations-warehouse.jpg',
      kicker: 'PRODUCTOS Y EXISTENCIAS',
      emptyTitle: 'Organiza tus productos',
      emptyDescription: 'Registra cantidades, niveles mínimos y alertas de reposición.',
    },
  ]

  const user = ref<OperationsUser | null>(null)
  const activeModule = ref<OperationsModuleId>('orders')
  const pageState = ref<'loading' | 'ready' | 'error'>('loading')
  const pageError = ref('')
  const loggingOut = ref(false)
  const loadingData = ref(false)
  const saving = ref(false)
  const savingId = ref('')
  const formOpen = ref(false)
  const operationMessage = ref('')
  const operationMessageType = ref<'success' | 'error'>('success')
  const orders = ref<OperationsOrder[]>([])
  const deliveries = ref<OperationsDelivery[]>([])
  const inventory = ref<InventoryItem[]>([])
  const stockDrafts = reactive<Record<string, number>>({})
  const draft = reactive({
    customerName: '',
    productName: '',
    quantity: 1,
    netAmount: 0,
    dueDate: '',
    recipient: '',
    address: '',
    scheduledDate: '',
    orderId: '',
    sku: '',
    minimumQuantity: 0,
    unit: 'unidades',
  })

  const activeModuleDetails = computed(() =>
    modules.find(module => module.id === activeModule.value) ?? modules[0]!,
  )
  const activeOrderCount = computed(() =>
    orders.value.filter(order => order.status !== 'delivered' && order.status !== 'cancelled').length,
  )
  const previewVat = computed(() => calculateVat(Number(draft.netAmount)))
  const previewTotal = computed(() => Number(draft.netAmount || 0) + previewVat.value)
  const openDeliveryCount = computed(() =>
    deliveries.value.filter(delivery => delivery.status !== 'delivered' && delivery.status !== 'cancelled').length,
  )
  const lowStockCount = computed(() =>
    inventory.value.filter(item => item.quantity <= item.minimumQuantity).length,
  )

  onMounted(() => {
    void loadProfile()
  })

  async function loadProfile() {
    pageState.value = 'loading'
    pageError.value = ''

    try {
      user.value = await $fetch<OperationsUser>('/api/auth/me')
      await loadOperations()
      pageState.value = 'ready'
    }
    catch (error: unknown) {
      if (isUnauthorized(error)) {
        await navigateTo('/auth/login')
        return
      }

      pageError.value = 'Revisa tu conexión e inténtalo otra vez.'
      pageState.value = 'error'
    }
  }

  async function loadOperations() {
    loadingData.value = true

    try {
      const data = await $fetch<OperationsData>('/api/operations')
      orders.value = data.orders
      deliveries.value = data.deliveries
      inventory.value = data.inventory
      Object.keys(stockDrafts).forEach(id => delete stockDrafts[id])
      inventory.value.forEach((item) => {
        stockDrafts[item.id] = item.quantity
      })
    }
    finally {
      loadingData.value = false
    }
  }

  async function handleLogout() {
    loggingOut.value = true

    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
      await navigateTo('/auth/login')
    }
    catch {
      pageError.value = 'No se pudo cerrar la sesión. Inténtalo de nuevo.'
      pageState.value = 'error'
    }
    finally {
      loggingOut.value = false
    }
  }

  function moduleCount(module: OperationsModuleId) {
    if (module === 'orders') return orders.value.length
    if (module === 'deliveries') return deliveries.value.length
    return inventory.value.length
  }

  function selectModule(module: OperationsModuleId) {
    activeModule.value = module
    formOpen.value = false
    clearOperationMessage()
  }

  function toggleForm() {
    formOpen.value = !formOpen.value
    clearOperationMessage()
    if (!formOpen.value) resetDraft()
  }

  function resetDraft() {
    Object.assign(draft, {
      customerName: '',
      productName: '',
      quantity: 1,
      netAmount: 0,
      dueDate: '',
      recipient: '',
      address: '',
      scheduledDate: '',
      orderId: '',
      sku: '',
      minimumQuantity: 0,
      unit: 'unidades',
    })
  }

  async function createRecord() {
    if (saving.value) return

    saving.value = true
    clearOperationMessage()
    let payload: Record<string, unknown>

    if (activeModule.value === 'orders') {
      payload = {
        resourceType: 'orders',
        customerName: draft.customerName,
        productName: draft.productName,
        quantity: Number(draft.quantity),
        netAmount: Number(draft.netAmount),
        dueDate: draft.dueDate || null,
      }
    }
    else if (activeModule.value === 'deliveries') {
      payload = {
        resourceType: 'deliveries',
        recipient: draft.recipient,
        address: draft.address,
        scheduledDate: draft.scheduledDate || null,
        orderId: draft.orderId || null,
      }
    }
    else {
      payload = {
        resourceType: 'inventory',
        productName: draft.productName,
        sku: draft.sku,
        quantity: Number(draft.quantity),
        minimumQuantity: Number(draft.minimumQuantity),
        unit: draft.unit,
      }
    }

    try {
      await $fetch('/api/operations', { method: 'POST', body: payload })
      await loadOperations()
      formOpen.value = false
      resetDraft()
      showOperationMessage(`${activeModuleDetails.value.singular} guardado correctamente.`, 'success')
    }
    catch (error: unknown) {
      showOperationMessage(apiErrorMessage(error, `No se pudo guardar ${activeModuleDetails.value.singular}.`), 'error')
    }
    finally {
      saving.value = false
    }
  }

  async function updateStatus(id: string, resourceType: 'orders' | 'deliveries', event: Event) {
    const status = (event.target as HTMLSelectElement | null)?.value
    if (!status) return

    try {
      await $fetch(`/api/operations/${id}`, {
        method: 'PATCH',
        body: { resourceType, status },
      })
      await loadOperations()
      showOperationMessage(resourceType === 'orders' ? 'Estado del pedido actualizado.' : 'Estado de la entrega actualizado.', 'success')
    }
    catch (error: unknown) {
      showOperationMessage(apiErrorMessage(error, 'No se pudo actualizar el estado.'), 'error')
      await loadOperations()
    }
  }

  async function updateInventory(item: InventoryItem) {
    const quantity = Number(stockDrafts[item.id])
    if (!Number.isFinite(quantity) || quantity < 0) {
      showOperationMessage('La existencia debe ser igual o mayor que cero.', 'error')
      return
    }

    savingId.value = item.id
    clearOperationMessage()
    try {
      await $fetch(`/api/operations/${item.id}`, {
        method: 'PATCH',
        body: { resourceType: 'inventory', quantity },
      })
      await loadOperations()
      showOperationMessage(`Existencia de ${item.productName} actualizada.`, 'success')
    }
    catch (error: unknown) {
      showOperationMessage(apiErrorMessage(error, 'No se pudo actualizar la existencia.'), 'error')
      await loadOperations()
    }
    finally {
      savingId.value = ''
    }
  }

  async function deleteRecord(id: string, resourceType: OperationsModuleId, name: string) {
    if (!window.confirm(`¿Eliminar “${name}” de ${activeModuleDetails.value.title.toLowerCase()}?`)) return

    clearOperationMessage()
    try {
      await $fetch(`/api/operations/${id}?resourceType=${resourceType}`, { method: 'DELETE' })
      await loadOperations()
      showOperationMessage('Registro eliminado.', 'success')
    }
    catch (error: unknown) {
      showOperationMessage(apiErrorMessage(error, 'No se pudo eliminar el registro.'), 'error')
    }
  }

  function calculateVat(netAmount: number) {
    if (!Number.isSafeInteger(netAmount) || netAmount < 0) return 0
    return calculateVatAmount(netAmount)
  }

  function formatCurrency(amount: number) {
    return new Intl.NumberFormat('es-CL', {
      style: 'currency',
      currency: 'CLP',
      maximumFractionDigits: 0,
    }).format(Number.isFinite(amount) ? amount : 0)
  }

  function formatDate(value: string) {
    return new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' })
      .format(new Date(`${value.slice(0, 10)}T12:00:00`))
  }

  function showOperationMessage(message: string, type: 'success' | 'error') {
    operationMessage.value = message
    operationMessageType.value = type
  }

  function clearOperationMessage() {
    operationMessage.value = ''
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

  function isUnauthorized(error: unknown) {
    return typeof error === 'object'
      && error !== null
      && 'statusCode' in error
      && error.statusCode === 401
  }

  return {
    modules,
    CHILE_VAT_RATE_PERCENT,
    user,
    activeModule,
    pageState,
    pageError,
    loggingOut,
    loadingData,
    saving,
    savingId,
    formOpen,
    operationMessage,
    operationMessageType,
    orders,
    deliveries,
    inventory,
    stockDrafts,
    draft,
    activeModuleDetails,
    activeOrderCount,
    previewVat,
    previewTotal,
    openDeliveryCount,
    lowStockCount,
    loadProfile,
    handleLogout,
    moduleCount,
    selectModule,
    toggleForm,
    createRecord,
    updateStatus,
    updateInventory,
    deleteRecord,
    calculateVat,
    formatCurrency,
    formatDate,
  }
}
