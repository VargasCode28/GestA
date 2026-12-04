<template>
  <div class="operations-page">
    <header class="tasks-header">
      <NuxtLink class="tasks-brand" to="/tasks" aria-label="GestA, mis tareas">
        <img src="/gesta-logo.png" alt="">
        <span>GestA<small>ESPACIO PERSONAL</small></span>
      </NuxtLink>

      <nav class="tasks-navigation" aria-label="Navegación principal">
        <NuxtLink to="/tasks">Mis tareas</NuxtLink>
        <NuxtLink to="/tasks?view=calendar">Calendario</NuxtLink>
        <NuxtLink class="is-active" to="/operations" aria-current="page">Operaciones</NuxtLink>
        <NuxtLink to="/english">Inglés</NuxtLink>
      </nav>

      <button class="tasks-logout" type="button" :disabled="loggingOut" @click="handleLogout">
        <span>{{ loggingOut ? 'Saliendo...' : 'Cerrar sesión' }}</span>
        <span aria-hidden="true">↗</span>
      </button>
    </header>

    <main class="operations-main">
      <div v-if="pageState === 'loading'" class="operations-message">
        <span class="operations-spinner" aria-hidden="true" />
        <p>Preparando tu espacio de operaciones…</p>
      </div>

      <section v-else-if="pageState === 'error'" class="operations-message is-error" role="alert">
        <span class="operations-message-icon" aria-hidden="true">!</span>
        <h1>No pudimos abrir Operaciones</h1>
        <p>{{ pageError }}</p>
        <button class="operations-primary-button" type="button" @click="loadProfile">Intentar de nuevo</button>
      </section>

      <template v-else>
        <section class="operations-hero">
          <div>
            <p class="operations-eyebrow"><span aria-hidden="true" /> LOGÍSTICA Y NEGOCIO</p>
            <h1>Tu operación, <em>bajo control.</em></h1>
            <p class="operations-intro">
              Organiza pedidos, entregas e inventario en un solo espacio.
              Administra el día a día de tu negocio desde aquí.
            </p>
          </div>
          <div class="operations-hero-photo">
            <img src="/operations-business.jpg" alt="Equipo de un negocio coordinando su trabajo">
            <span>NEGOCIOS EN MOVIMIENTO</span>
          </div>
        </section>

        <section class="operations-overview" aria-label="Resumen de operaciones">
          <article class="operations-stat">
            <span class="operations-stat-icon is-blue" aria-hidden="true">▤</span>
            <div>
              <p>Pedidos activos</p>
              <strong>{{ activeOrderCount }}</strong>
              <small>Por preparar, despachar o entregar</small>
            </div>
          </article>
          <article class="operations-stat">
            <span class="operations-stat-icon is-green" aria-hidden="true">↗</span>
            <div>
              <p>Entregas por completar</p>
              <strong>{{ openDeliveryCount }}</strong>
              <small>Programadas o en camino</small>
            </div>
          </article>
          <article class="operations-stat">
            <span class="operations-stat-icon is-amber" aria-hidden="true">▦</span>
            <div>
              <p>Productos por reponer</p>
              <strong>{{ lowStockCount }}</strong>
              <small>En o por debajo del mínimo configurado</small>
            </div>
          </article>
        </section>

        <p v-if="operationMessage" class="operations-feedback" :class="`is-${operationMessageType}`" :role="operationMessageType === 'error' ? 'alert' : 'status'">
          {{ operationMessage }}
        </p>

        <section class="operations-section" aria-labelledby="modules-title">
          <div class="operations-section-heading">
            <div>
              <p class="operations-section-label">CENTRO DE OPERACIONES</p>
              <h2 id="modules-title">¿Qué quieres organizar?</h2>
            </div>
            <span class="operations-user" v-if="user">{{ user.name }}</span>
          </div>

          <div class="operations-module-grid" aria-label="Módulos de operaciones">
            <button
              v-for="module in modules"
              :key="module.id"
              class="operations-module"
              :class="{ 'is-selected': activeModule === module.id }"
              type="button"
              :aria-pressed="activeModule === module.id"
              @click="selectModule(module.id)"
            >
              <span class="operations-module-top">
                <span class="operations-module-icon" :class="`is-${module.id}`" aria-hidden="true">
                  {{ module.icon }}
                </span>
                <img class="operations-module-photo" :src="module.photo" alt="">
                <span class="operations-module-arrow" aria-hidden="true"></span>
              </span>
              <span class="operations-module-title">{{ module.title }}</span>
              <span class="operations-module-description">{{ module.description }}</span>
              <span class="operations-module-action">
                {{ moduleCount(module.id) }} {{ moduleCount(module.id) === 1 ? 'registro' : 'registros' }}
              </span>
            </button>
          </div>

          <section class="operations-workspace" :aria-labelledby="`${activeModule}-title`">
            <div class="operations-workspace-heading">
              <div>
                <p class="operations-section-label">{{ activeModuleDetails.kicker }}</p>
                <h2 :id="`${activeModule}-title`">{{ activeModuleDetails.title }}</h2>
              </div>
              <button
                class="operations-primary-button"
                type="button"
                :aria-expanded="formOpen"
                @click="toggleForm"
              >
                {{ formOpen ? 'Cancelar' : `+ Nuevo ${activeModuleDetails.singular}` }}
              </button>
            </div>

            <form v-if="formOpen" class="operations-form" @submit.prevent="createRecord">
              <template v-if="activeModule === 'orders'">
                <label>Cliente<input v-model.trim="draft.customerName" maxlength="120" required placeholder="Nombre del cliente"></label>
                <label>Producto o servicio<input v-model.trim="draft.productName" maxlength="160" required placeholder="¿Qué pidió?"></label>
                <label>Cantidad<input v-model.number="draft.quantity" type="number" min="1" step="1" required></label>
                <label>Monto neto (CLP)<input v-model.number="draft.netAmount" type="number" min="0" step="1" required placeholder="Ej. 25000"></label>
                <label>Fecha de entrega<input v-model="draft.dueDate" type="date"></label>
                <div class="operations-tax-preview" aria-live="polite">
                  <div><span>Neto</span><strong>{{ formatCurrency(draft.netAmount) }}</strong></div>
                  <div><span>IVA ({{ CHILE_VAT_RATE_PERCENT }}%)</span><strong>{{ formatCurrency(previewVat) }}</strong></div>
                  <div class="is-total"><span>Total con IVA</span><strong>{{ formatCurrency(previewTotal) }}</strong></div>
                </div>
              </template>
              <template v-else-if="activeModule === 'deliveries'">
                <label>Destinatario<input v-model.trim="draft.recipient" maxlength="120" required placeholder="Persona que recibe"></label>
                <label class="is-wide">Dirección<input v-model.trim="draft.address" maxlength="300" required placeholder="Calle, número, ciudad"></label>
                <label>Fecha programada<input v-model="draft.scheduledDate" type="date"></label>
                <label>Pedido relacionado
                  <select v-model="draft.orderId">
                    <option value="">Sin pedido asociado</option>
                    <option v-for="order in orders" :key="order.id" :value="order.id">
                      {{ order.customerName }} · {{ order.productName }}
                    </option>
                  </select>
                </label>
              </template>
              <template v-else>
                <label>Producto<input v-model.trim="draft.productName" maxlength="160" required placeholder="Nombre del producto"></label>
                <label>Código SKU <span>(opcional)</span><input v-model.trim="draft.sku" maxlength="80" placeholder="Ej. PROD-001"></label>
                <label>Existencias<input v-model.number="draft.quantity" type="number" min="0" step="0.01" required></label>
                <label>Mínimo para alerta<input v-model.number="draft.minimumQuantity" type="number" min="0" step="0.01" required></label>
                <label>Unidad<input v-model.trim="draft.unit" maxlength="24" required placeholder="unidades, cajas, kg..."></label>
              </template>
              <div class="operations-form-actions">
                <button class="operations-primary-button" type="submit" :disabled="saving">
                  {{ saving ? 'Guardando…' : `Guardar ${activeModuleDetails.singular}` }}
                </button>
                <button class="operations-secondary-button" type="button" :disabled="saving" @click="toggleForm">Cancelar</button>
              </div>
            </form>

            <div v-if="loadingData" class="operations-list-message">Actualizando registros…</div>
            <div v-else-if="moduleCount(activeModule) === 0" class="operations-empty-state">
              <span class="operations-empty-art" aria-hidden="true">
                <span>{{ activeModuleDetails.icon }}</span>
                <i />
              </span>
              <div>
                <h3>{{ activeModuleDetails.emptyTitle }}</h3>
                <p>{{ activeModuleDetails.emptyDescription }}</p>
              </div>
            </div>

            <ul v-else-if="activeModule === 'orders'" class="operations-record-list">
              <li v-for="order in orders" :key="order.id" class="operations-record">
                <div class="operations-record-copy">
                  <span class="operations-record-ref">PED-{{ order.id.slice(0, 6).toUpperCase() }}</span>
                  <h3>{{ order.customerName }} <span>· {{ order.productName }}</span></h3>
                  <p>{{ order.quantity }} {{ order.quantity === 1 ? 'unidad' : 'unidades' }} · Neto {{ formatCurrency(order.netAmount) }} · IVA {{ formatCurrency(order.vatAmount) }} · Total {{ formatCurrency(order.totalAmount) }}<span v-if="order.dueDate"> · Entrega {{ formatDate(order.dueDate) }}</span></p>
                </div>
                <div class="operations-record-actions">
                  <select :value="order.status" :aria-label="`Estado de pedido ${order.customerName}`" @change="updateStatus(order.id, 'orders', $event)">
                    <option value="pending">Pendiente</option>
                    <option value="preparing">Preparando</option>
                    <option value="shipped">Despachado</option>
                    <option value="delivered">Entregado</option>
                    <option value="cancelled">Cancelado</option>
                  </select>
                  <button class="operations-delete-button" type="button" :aria-label="`Eliminar pedido de ${order.customerName}`" @click="deleteRecord(order.id, 'orders', order.customerName)">Eliminar</button>
                </div>
              </li>
            </ul>

            <ul v-else-if="activeModule === 'deliveries'" class="operations-record-list">
              <li v-for="delivery in deliveries" :key="delivery.id" class="operations-record">
                <div class="operations-record-copy">
                  <span class="operations-record-ref">ENV-{{ delivery.id.slice(0, 6).toUpperCase() }}</span>
                  <h3>{{ delivery.recipient }}</h3>
                  <p>{{ delivery.address }}<span v-if="delivery.scheduledDate"> · {{ formatDate(delivery.scheduledDate) }}</span></p>
                </div>
                <div class="operations-record-actions">
                  <select :value="delivery.status" :aria-label="`Estado de entrega para ${delivery.recipient}`" @change="updateStatus(delivery.id, 'deliveries', $event)">
                    <option value="scheduled">Programada</option>
                    <option value="in_transit">En camino</option>
                    <option value="delivered">Entregada</option>
                    <option value="delayed">Retrasada</option>
                    <option value="cancelled">Cancelada</option>
                  </select>
                  <button class="operations-delete-button" type="button" :aria-label="`Eliminar entrega para ${delivery.recipient}`" @click="deleteRecord(delivery.id, 'deliveries', delivery.recipient)">Eliminar</button>
                </div>
              </li>
            </ul>

            <ul v-else class="operations-record-list">
              <li
                v-for="item in inventory"
                :key="item.id"
                class="operations-record operations-stock-record"
                :class="{ 'is-low-stock': item.quantity <= item.minimumQuantity }"
              >
                <div class="operations-record-copy">
                  <span class="operations-record-ref">{{ item.sku || 'SIN SKU' }}</span>
                  <h3>{{ item.productName }}</h3>
                  <p>Mínimo: {{ item.minimumQuantity }} {{ item.unit }}</p>
                </div>
                <div class="operations-stock-controls">
                  <label>
                    <span>Existencia</span>
                    <input v-model.number="stockDrafts[item.id]" type="number" min="0" step="0.01" :aria-label="`Existencia de ${item.productName}`">
                    <small>{{ item.unit }}</small>
                  </label>
                  <span v-if="item.quantity <= item.minimumQuantity" class="operations-stock-warning">Reponer</span>
                  <button class="operations-secondary-button" type="button" :disabled="savingId === item.id || stockDrafts[item.id] === item.quantity" @click="updateInventory(item)">
                    {{ savingId === item.id ? 'Guardando…' : 'Actualizar' }}
                  </button>
                  <button class="operations-delete-button" type="button" :aria-label="`Eliminar ${item.productName} del inventario`" @click="deleteRecord(item.id, 'inventory', item.productName)">Eliminar</button>
                </div>
              </li>
            </ul>
          </section>
        </section>

        <footer class="operations-footer">
          <span>GESTA <i>·</i> ORGANIZA TU OPERACIÓN, A TU MANERA</span>
          <span v-if="user">{{ user.email }} · Fotos de <a href="https://unsplash.com" target="_blank" rel="noreferrer">Unsplash</a></span>
        </footer>
      </template>
    </main>
  </div>
</template>

<script setup lang="ts">
const {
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
  formatCurrency,
  formatDate,
} = useOperationsPage()
</script>

<style scoped>
.operations-page {
  min-height: 100vh;
  background:
    radial-gradient(ellipse at 87% 4%, rgb(221 231 255 / 54%), transparent 34rem),
    #f5f6f8;
  color: #17233c;
}

.operations-main {
  width: min(100% - 48px, 1140px);
  margin: 0 auto;
  padding: clamp(42px, 6vw, 68px) 0 30px;
  animation: operations-arrive 550ms cubic-bezier(.2, .75, .25, 1) both;
}

.operations-hero {
  position: relative;
  display: flex;
  min-height: 210px;
  align-items: center;
  justify-content: space-between;
  gap: 30px;
  overflow: hidden;
  margin-bottom: 24px;
  padding: clamp(26px, 5vw, 46px);
  border: 1px solid #e8ebf3;
  border-radius: 22px;
  background:
    linear-gradient(100deg, #fff 0%, rgb(255 255 255 / 97%) 42%, rgb(255 255 255 / 72%) 75%, rgb(255 255 255 / 48%) 100%),
    url("/operations-warehouse.jpg") right center / cover no-repeat,
    #fff;
  box-shadow: 0 14px 42px rgb(34 50 85 / 5%);
}

.operations-hero > div:first-child {
  position: relative;
  z-index: 1;
  max-width: 640px;
}

.operations-eyebrow,
.operations-section-label {
  margin: 0;
  color: #77839a;
  font-family: "Courier New", monospace;
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.operations-eyebrow {
  display: flex;
  align-items: center;
  gap: 9px;
  color: #4c61d9;
}

.operations-eyebrow > span {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #6175ed;
  box-shadow: 0 0 0 4px #e8ebff;
}

.operations-hero h1 {
  margin: 15px 0 10px;
  color: #17233c;
  font-size: clamp(2rem, 4vw, 3.2rem);
  font-weight: 780;
  letter-spacing: -0.07em;
  line-height: 1.08;
}

.operations-hero h1 em {
  color: #566be0;
  font-style: normal;
}

.operations-intro {
  max-width: 560px;
  margin: 0;
  color: #788399;
  font-size: 0.98rem;
  line-height: 1.75;
}

.operations-ai-fab {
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

.operations-ai-fab:hover {
  transform: translateY(-2px);
  box-shadow: 0 14px 32px rgb(52 68 142 / 30%);
}

.operations-ai-fab:focus-visible,
.operations-ai-close:focus-visible {
  outline: 3px solid #aeb9ff;
  outline-offset: 3px;
}

.operations-ai-spark {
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

.operations-ai-dialog {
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

.operations-ai-dialog::backdrop {
  background: rgb(20 29 51 / 54%);
  backdrop-filter: blur(5px);
}

.operations-ai-close {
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

.operations-ai-close:hover {
  background: #f5f6fb;
  color: #293852;
}

.operations-ai-panel {
  position: relative;
  max-height: min(90vh, 880px);
  margin: 0;
  padding: 24px;
  overflow-y: auto;
  border: 1px solid #e6e9f1;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 10px 28px rgb(34 50 85 / 4%);
}

.operations-ai-heading,
.operations-ai-results-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}

.operations-ai-heading h2 {
  margin: 7px 0 0;
  color: #1b2942;
  font-size: 1.25rem;
  letter-spacing: -0.04em;
}

.operations-ai-model {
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

.operations-ai-heading {
  padding-right: 42px;
}

.operations-ai-chat {
  margin-top: 18px;
  overflow: hidden;
  border: 1px solid #e7eaf2;
  border-radius: 13px;
  background: #f8f9fc;
}

.operations-ai-chat-history {
  display: flex;
  min-height: 300px;
  max-height: 390px;
  flex-direction: column;
  gap: 13px;
  overflow-y: auto;
  padding: 16px;
  scroll-behavior: smooth;
}

.operations-ai-welcome {
  display: grid;
  width: min(100%, 460px);
  justify-items: center;
  gap: 12px;
  margin: auto;
  padding: 8px 0;
  text-align: center;
}

.operations-ai-welcome-spark {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border-radius: 13px;
  background: #e9edff;
  color: #596ddd;
  font-size: 1.25rem;
}

.operations-ai-welcome > p {
  margin: 0;
  color: #57647b;
  font-size: 0.84rem;
  line-height: 1.6;
}

.operations-ai-starters {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 7px;
}

.operations-ai-starters button {
  padding: 7px 10px;
  border: 1px solid #e0e4f2;
  border-radius: 999px;
  background: #fff;
  color: #5969bd;
  cursor: pointer;
  font: inherit;
  font-size: 0.66rem;
  transition: background 140ms ease, border-color 140ms ease;
}

.operations-ai-starters button:hover {
  border-color: #bdc7f5;
  background: #f4f6ff;
}

.operations-ai-message {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 88%;
}

.operations-ai-message.is-user {
  align-self: flex-end;
}

.operations-ai-message.is-model {
  align-self: flex-start;
}

.operations-ai-message > p {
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

.operations-ai-message.is-user > p {
  border-color: #596ddd;
  border-radius: 13px 13px 4px 13px;
  background: #596ddd;
  color: #fff;
}

.operations-ai-message-avatar {
  display: grid;
  width: 25px;
  height: 25px;
  flex: 0 0 25px;
  place-items: center;
  border-radius: 50%;
  background: #e9edff;
  color: #596ddd;
  font-size: 0.78rem;
}

.operations-ai-thinking {
  color: #8993a5 !important;
}

.operations-ai-privacy {
  margin: 9px 0;
  color: #929bac;
  font-size: 0.65rem;
  line-height: 1.5;
}

.operations-ai-chat-form {
  display: grid;
  gap: 8px;
  padding: 11px 12px;
  border: 1px solid #e0e5ee;
  border-radius: 11px;
  background: #fff;
}

.operations-ai-chat-form textarea {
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

.operations-ai-chat-form textarea::placeholder {
  color: #9aa3b2;
}

.operations-ai-chat-footer,
.operations-ai-chat-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.operations-ai-chat-footer > span {
  color: #929bac;
  font-size: 0.66rem;
}

.operations-ai-chat-footer .operations-primary-button {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.operations-ai-chat-actions {
  margin-top: 11px;
}

.operations-ai-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  clip-path: inset(50%);
}

.operations-ai-chat-actions .operations-secondary-button {
  white-space: nowrap;
}

.operations-ai-panel .operations-feedback {
  margin: 16px 0 0;
}

.operations-ai-panel .operations-feedback a {
  margin-left: 5px;
  color: #5369d2;
  font-weight: 700;
  text-decoration: none;
}

.operations-ai-loading {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-top: 18px;
  color: #788399;
  font-size: 0.76rem;
}

.operations-ai-loading .operations-spinner {
  width: 21px;
  height: 21px;
  flex: 0 0 21px;
}

.operations-ai-results-heading {
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid #eef0f4;
}

.operations-ai-results-heading h3 {
  margin: 5px 0 0;
  color: #283650;
  font-size: 0.91rem;
}

.operations-text-button {
  padding: 7px 0;
  border: 0;
  background: transparent;
  color: #5b6ed4;
  cursor: pointer;
  font: inherit;
  font-size: 0.7rem;
  font-weight: 700;
}

.operations-ai-task-list {
  display: grid;
  gap: 9px;
  margin: 13px 0 0;
  padding: 0;
  list-style: none;
}

.operations-ai-task {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 13px;
  border: 1px solid #eceef3;
  border-radius: 10px;
  background: #fdfdfe;
}

.operations-ai-task-check {
  position: relative;
  display: grid;
  width: 19px;
  height: 19px;
  flex: 0 0 19px;
  margin-top: 2px;
  place-items: center;
  cursor: pointer;
}

.operations-ai-task-check input {
  position: absolute;
  width: 19px;
  height: 19px;
  margin: 0;
  cursor: pointer;
  opacity: 0;
}

.operations-ai-checkbox {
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

.operations-ai-task-check input:checked + .operations-ai-checkbox {
  border-color: #586ddd;
  background: #586ddd;
  color: #fff;
}

.operations-ai-task-check input:focus-visible + .operations-ai-checkbox {
  outline: 3px solid rgb(91 111 226 / 25%);
  outline-offset: 2px;
}

.operations-ai-task-copy {
  min-width: 0;
}

.operations-ai-task-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.operations-ai-task-title h4 {
  margin: 0;
  color: #293852;
  font-size: 0.78rem;
}

.operations-ai-task-copy p {
  margin: 5px 0 0;
  color: #818ca0;
  font-size: 0.71rem;
  line-height: 1.55;
}

.operations-ai-priority {
  padding: 3px 7px;
  border-radius: 20px;
  font-size: 0.59rem;
  font-weight: 700;
}

.operations-ai-priority.is-alta { background: #fff0ed; color: #bc594e; }
.operations-ai-priority.is-media { background: #fff5e6; color: #ae7a2c; }
.operations-ai-priority.is-baja { background: #edf7f1; color: #3d8b67; }

.operations-ai-save-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid #eef0f4;
}

.operations-ai-save-row > span {
  color: #828da0;
  font-size: 0.69rem;
}

.operations-hero-photo {
  position: relative;
  width: min(31%, 270px);
  height: 154px;
  flex: 0 0 min(31%, 270px);
  overflow: hidden;
  border: 4px solid rgb(255 255 255 / 82%);
  border-radius: 17px;
  box-shadow: 0 12px 30px rgb(29 44 82 / 15%);
}

.operations-hero-photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.operations-hero-photo span {
  position: absolute;
  right: 8px;
  bottom: 8px;
  left: 8px;
  padding: 8px 10px;
  border: 1px solid rgb(255 255 255 / 26%);
  border-radius: 8px;
  background: rgb(23 35 60 / 62%);
  color: #fff;
  font-family: "Courier New", monospace;
  font-size: 0.56rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-align: center;
}

.operations-overview {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 42px;
}

.operations-stat {
  display: flex;
  min-height: 112px;
  align-items: flex-start;
  gap: 14px;
  padding: 21px;
  border: 1px solid #e8ebf1;
  border-radius: 15px;
  background: #fff;
  box-shadow: 0 8px 22px rgb(34 50 85 / 3%);
}

.operations-stat-icon {
  display: grid;
  width: 39px;
  height: 39px;
  flex: 0 0 39px;
  place-items: center;
  border-radius: 12px;
  font-size: 1.15rem;
  font-weight: 700;
}

.operations-stat-icon.is-blue { background: #edf0ff; color: #596cde; }
.operations-stat-icon.is-green { background: #e8f7f0; color: #35a77a; }
.operations-stat-icon.is-amber { background: #fff4e3; color: #cf9135; }

.operations-stat p {
  margin: 0 0 5px;
  color: #68748a;
  font-size: 0.78rem;
  font-weight: 650;
}

.operations-stat strong {
  display: block;
  color: #263650;
  font-size: 1.35rem;
  line-height: 1.15;
}

.operations-stat small {
  display: block;
  margin-top: 6px;
  color: #9aa2b1;
  font-size: 0.68rem;
}

.operations-section {
  margin-bottom: 10px;
}

.operations-section-heading,
.operations-workspace-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
}

.operations-section-heading {
  margin-bottom: 18px;
}

.operations-section-heading h2,
.operations-workspace-heading h2 {
  margin: 7px 0 0;
  color: #1b2942;
  font-size: 1.35rem;
  font-weight: 760;
  letter-spacing: -0.045em;
}

.operations-user {
  color: #8a94a6;
  font-size: 0.8rem;
}

.operations-module-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.operations-module {
  display: flex;
  min-height: 194px;
  flex-direction: column;
  align-items: flex-start;
  padding: 19px;
  border: 1px solid #e7eaf0;
  border-radius: 15px;
  background: #fff;
  color: #17233c;
  cursor: pointer;
  text-align: left;
  transition: border-color 170ms ease, box-shadow 170ms ease, transform 170ms ease;
}

.operations-module:hover {
  transform: translateY(-2px);
  border-color: #cbd2fb;
  box-shadow: 0 12px 26px rgb(42 58 122 / 7%);
}

.operations-module.is-selected {
  border-color: #aeb9f5;
  box-shadow: 0 0 0 3px rgb(91 111 226 / 8%);
}

.operations-module-top {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 15px;
}

.operations-module-icon {
  display: grid;
  width: 41px;
  height: 41px;
  place-items: center;
  border-radius: 12px;
  font-size: 1.2rem;
  font-weight: 700;
}

.operations-module-icon.is-orders { background: #edf0ff; color: #596cde; }
.operations-module-icon.is-deliveries { background: #e8f7f0; color: #35a77a; }
.operations-module-icon.is-inventory { background: #fff4e3; color: #cf9135; }

.operations-module-photo {
  width: 104px;
  height: 62px;
  margin-left: auto;
  border: 1px solid #e8ebf3;
  border-radius: 9px;
  object-fit: cover;
  box-shadow: 0 3px 9px rgb(23 35 60 / 6%);
}

.operations-module-arrow {
  color: #a5adbc;
  font-size: 1rem;
}

.operations-module-title {
  font-size: 0.99rem;
  font-weight: 740;
}

.operations-module-description {
  min-height: 38px;
  margin-top: 6px;
  color: #828da0;
  font-size: 0.76rem;
  line-height: 1.55;
}

.operations-module-action {
  margin-top: auto;
  padding-top: 12px;
  color: #576bda;
  font-size: 0.72rem;
  font-weight: 700;
}

.operations-workspace {
  margin-top: 20px;
  padding: 24px;
  border: 1px solid #e7eaf0;
  border-radius: 16px;
  background: #fff;
}

.operations-workspace-heading {
  align-items: center;
  padding-bottom: 18px;
  border-bottom: 1px solid #eef0f4;
}

.operations-primary-button,
.operations-secondary-button {
  display: inline-flex;
  min-height: 38px;
  align-items: center;
  justify-content: center;
  padding: 0 14px;
  border: 1px solid transparent;
  border-radius: 9px;
  cursor: pointer;
  font: inherit;
  font-size: 0.76rem;
  font-weight: 700;
  transition: background 150ms ease, border-color 150ms ease, opacity 150ms ease;
}

.operations-primary-button {
  background: #566be0;
  color: white;
}

.operations-primary-button:hover { background: #465bd1; }

.operations-secondary-button {
  border-color: #e2e6ee;
  background: #fff;
  color: #68748a;
}

.operations-secondary-button:hover { border-color: #bfc8ee; background: #f8f9ff; }

.operations-primary-button:disabled,
.operations-secondary-button:disabled {
  cursor: wait;
  opacity: 0.55;
}

.operations-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin: 20px 0;
  padding: 19px;
  border: 1px solid #eceef3;
  border-radius: 13px;
  background: #fafbfe;
}

.operations-form label {
  display: grid;
  gap: 7px;
  color: #536078;
  font-size: 0.73rem;
  font-weight: 700;
}

.operations-form label > span {
  display: inline;
  color: #9aa2b1;
  font-weight: 500;
}

.operations-form input,
.operations-form select,
.operations-record-actions select,
.operations-stock-controls input {
  width: 100%;
  min-height: 39px;
  padding: 0 11px;
  border: 1px solid #e0e5ee;
  border-radius: 8px;
  outline: none;
  background: #fff;
  color: #293852;
  font: inherit;
  font-size: 0.78rem;
}

.operations-form input:focus,
.operations-form select:focus,
.operations-record-actions select:focus,
.operations-stock-controls input:focus {
  border-color: #8998ec;
  box-shadow: 0 0 0 3px rgb(91 111 226 / 10%);
}

.operations-form .is-wide { grid-column: 1 / -1; }

.operations-tax-preview {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding: 14px;
  border: 1px solid #e6eaf5;
  border-radius: 10px;
  background: #fff;
}

.operations-tax-preview > div {
  display: grid;
  gap: 5px;
}

.operations-tax-preview span {
  color: #818ca0;
  font-size: 0.69rem;
}

.operations-tax-preview strong {
  color: #3a4964;
  font-size: 0.87rem;
}

.operations-tax-preview .is-total strong {
  color: #465bd1;
  font-size: 1rem;
}

.operations-form-actions {
  display: flex;
  grid-column: 1 / -1;
  gap: 9px;
  padding-top: 2px;
}

.operations-empty-state {
  display: flex;
  min-height: 172px;
  align-items: center;
  justify-content: center;
  gap: 23px;
  padding: 24px 12px;
}

.operations-empty-art {
  position: relative;
  display: grid;
  width: 74px;
  height: 74px;
  flex: 0 0 74px;
  place-items: center;
  border: 1px solid #eef0fa;
  border-radius: 23px;
  background: #f7f8ff;
  color: #6879de;
  font-size: 1.7rem;
  font-weight: 700;
}

.operations-empty-art i {
  position: absolute;
  right: -3px;
  bottom: -3px;
  width: 15px;
  height: 15px;
  border: 3px solid #fff;
  border-radius: 50%;
  background: #7bc9a8;
}

.operations-empty-state h3 {
  margin: 0 0 6px;
  color: #273650;
  font-size: 0.97rem;
}

.operations-empty-state p {
  max-width: 475px;
  margin: 0;
  color: #8791a3;
  font-size: 0.8rem;
  line-height: 1.7;
}

.operations-list-message {
  padding: 35px 10px;
  color: #8791a3;
  font-size: 0.82rem;
  text-align: center;
}

.operations-record-list {
  display: grid;
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.operations-record {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 17px 3px;
  border-bottom: 1px solid #eef0f4;
}

.operations-record:last-child { border-bottom: 0; }

.operations-record-copy { min-width: 0; }

.operations-record-ref {
  color: #8a94a6;
  font-family: "Courier New", monospace;
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.06em;
}

.operations-record-copy h3 {
  margin: 5px 0 4px;
  color: #273650;
  font-size: 0.86rem;
  font-weight: 720;
}

.operations-record-copy h3 span {
  color: #7e899c;
  font-weight: 550;
}

.operations-record-copy p {
  overflow-wrap: anywhere;
  margin: 0;
  color: #8791a3;
  font-size: 0.72rem;
  line-height: 1.6;
}

.operations-record-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 9px;
}

.operations-record-actions select {
  width: auto;
  min-width: 130px;
  min-height: 35px;
  font-size: 0.7rem;
}

.operations-delete-button {
  padding: 7px 8px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #a27272;
  cursor: pointer;
  font: inherit;
  font-size: 0.68rem;
  font-weight: 650;
}

.operations-delete-button:hover { background: #fff1ef; color: #b34f4f; }

.operations-stock-record.is-low-stock {
  margin: 0 -12px;
  padding-right: 12px;
  padding-left: 12px;
  border-radius: 9px;
  background: #fffaf2;
}

.operations-stock-controls {
  display: flex;
  align-items: center;
  gap: 9px;
}

.operations-stock-controls label {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #7b8698;
  font-size: 0.67rem;
  white-space: nowrap;
}

.operations-stock-controls input {
  width: 76px;
  min-height: 34px;
  padding: 0 7px;
}

.operations-stock-controls small { color: #929bac; }

.operations-stock-warning {
  padding: 5px 8px;
  border-radius: 20px;
  background: #fff0d9;
  color: #b67924;
  font-size: 0.64rem;
  font-weight: 700;
  white-space: nowrap;
}

.operations-feedback {
  margin: -20px 0 28px;
  padding: 11px 14px;
  border: 1px solid #d5efdf;
  border-radius: 9px;
  background: #f1fbf4;
  color: #39805c;
  font-size: 0.78rem;
}

.operations-feedback.is-error {
  border-color: #f1d7d4;
  background: #fff5f3;
  color: #a34d46;
}

.operations-footer {
  display: flex;
  justify-content: space-between;
  gap: 14px;
  margin-top: 24px;
  padding: 16px 0 4px;
  border-top: 1px solid #e5e8ee;
  color: #8b95a6;
  font-family: "Courier New", monospace;
  font-size: 0.63rem;
  font-weight: 700;
  letter-spacing: 0.07em;
}

.operations-footer i {
  color: #5369e8;
  font-style: normal;
}

.operations-footer a {
  color: #6574bd;
  text-decoration: none;
}

.operations-footer a:hover { text-decoration: underline; }

.operations-message {
  display: grid;
  min-height: 56vh;
  align-content: center;
  justify-items: center;
  gap: 10px;
  color: #758096;
  text-align: center;
}

.operations-message h1 {
  margin: 4px 0 0;
  color: #1b2942;
  font-size: 1.45rem;
  letter-spacing: -0.04em;
}

.operations-message p {
  margin: 0;
  font-size: 0.88rem;
}

.operations-spinner {
  width: 28px;
  height: 28px;
  border: 3px solid #e5e9f4;
  border-top-color: #586ddd;
  border-radius: 50%;
  animation: operations-spin 700ms linear infinite;
}

.operations-message-icon {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border-radius: 50%;
  background: #fff0ed;
  color: #c55f50;
  font-weight: 800;
}

.operations-primary-button {
  margin-top: 8px;
  padding: 10px 15px;
  border: 0;
  border-radius: 9px;
  background: #566be0;
  color: white;
  cursor: pointer;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 700;
}

@keyframes operations-spin {
  to { transform: rotate(360deg); }
}

@keyframes operations-arrive {
  from { transform: translateY(8px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

@media (max-width: 760px) {
  .operations-hero-photo {
    width: 31%;
    height: 130px;
    flex-basis: 31%;
  }

  .operations-overview,
  .operations-module-grid {
    grid-template-columns: 1fr;
  }

  .operations-stat {
    min-height: auto;
  }

  .operations-record,
  .operations-stock-controls {
    align-items: flex-start;
    flex-direction: column;
  }

  .operations-record-actions {
    width: 100%;
    flex-wrap: wrap;
  }
}

@media (max-width: 520px) {
  .operations-main {
    width: min(100% - 32px, 1140px);
    padding-top: 32px;
  }

  .operations-hero {
    min-height: 0;
    padding: 27px 22px;
  }

  .operations-hero-photo {
    display: none;
  }

  .operations-hero h1 {
    font-size: 2.15rem;
  }

  .operations-ai-panel {
    padding: 18px;
  }

  .operations-ai-chat-actions,
  .operations-ai-save-row {
    align-items: flex-start;
    flex-direction: column;
  }

  .operations-ai-chat-actions {
    width: 100%;
    align-items: stretch;
  }

  .operations-ai-chat-history {
    min-height: 270px;
    max-height: 340px;
    padding: 12px;
  }

  .operations-ai-message {
    max-width: 95%;
  }

  .operations-ai-chat-actions .operations-secondary-button {
    white-space: normal;
  }

  .operations-intro {
    font-size: 0.88rem;
  }

  .operations-section-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }

  .operations-workspace {
    padding: 18px;
  }

  .operations-workspace-heading {
    align-items: flex-start;
    flex-direction: column;
  }

  .operations-empty-state {
    align-items: flex-start;
    flex-direction: column;
    gap: 15px;
  }

  .operations-form {
    grid-template-columns: 1fr;
    padding: 14px;
  }

  .operations-form .is-wide,
  .operations-form-actions,
  .operations-tax-preview {
    grid-column: auto;
  }

  .operations-tax-preview {
    grid-template-columns: 1fr;
  }

  .operations-stock-controls {
    width: 100%;
    flex-direction: row;
    flex-wrap: wrap;
  }

  .operations-footer {
    flex-direction: column;
    font-size: 0.56rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .operations-main,
  .operations-spinner {
    animation-duration: 0.01ms;
    animation-iteration-count: 1;
  }
}
</style>
