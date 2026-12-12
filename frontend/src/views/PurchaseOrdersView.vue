<script setup>
import { onMounted, ref, computed } from 'vue'
import api from '@/services/api'
import { ShoppingCart, RefreshCw } from 'lucide-vue-next'

const orders = ref([])
const loading = ref(true)
const error = ref('')

function formatDate(value) {
  if (!value) return 'Not set'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

function statusLabel(status) {
  if (status === 'PO_CREATED') return 'Awaiting receiving'
  if (status === 'RECEIVED') return 'Fully received'
  return status
}

const createdCount = computed(() => orders.value.filter(o => o.status === 'PO_CREATED').length)
const receivedCount = computed(() => orders.value.filter(o => o.status === 'RECEIVED').length)

async function loadOrders() {
  loading.value = true
  error.value = ''
  try {
    const response = await api.get('/purchase-orders')
    orders.value = response.data || []
  } catch (err) {
    error.value = err.response?.data?.detail || 'Could not load purchase orders.'
  } finally {
    loading.value = false
  }
}

onMounted(loadOrders)
</script>

<template>
  <section class="po-page">
    <div class="page-heading">
      <div>
        <div class="eyebrow"><ShoppingCart :size="15" /> PROCUREMENT</div>
        <h1>Purchase Orders</h1>
        <p class="subtitle">Purchase orders raised for approved material requests.</p>
      </div>
      <button class="refresh-btn" :disabled="loading" @click="loadOrders">
        <RefreshCw :size="16" /> Refresh
      </button>
    </div>

    <div class="summary-grid">
      <article class="summary-card">
        <span class="summary-label">Total orders</span>
        <strong>{{ orders.length }}</strong>
        <span class="summary-note">Across all statuses</span>
      </article>
      <article class="summary-card">
        <span class="summary-label">Awaiting receiving</span>
        <strong>{{ createdCount }}</strong>
        <span class="summary-note">PO created, not yet received</span>
      </article>
      <article class="summary-card">
        <span class="summary-label">Fully received</span>
        <strong>{{ receivedCount }}</strong>
        <span class="summary-note">Completed orders</span>
      </article>
    </div>

    <div v-if="error" class="feedback error" role="alert">{{ error }}</div>

    <div class="section-heading">
      <div>
        <h2>All purchase orders</h2>
        <p>Generated automatically when a material request is approved.</p>
      </div>
      <span class="queue-count">{{ orders.length }} orders</span>
    </div>

    <div v-if="loading" class="state-panel">Loading purchase orders from the server…</div>
    <div v-else-if="orders.length === 0" class="state-panel">
      <ShoppingCart :size="28" />
      <h3>No purchase orders yet</h3>
      <p>Approved material requests will appear here as purchase orders.</p>
    </div>

    <div v-else class="request-list">
      <article v-for="po in orders" :key="po.id" class="request-card">
        <div class="request-top">
          <div>
            <span class="request-number">{{ po.po_number }}</span>
            <span class="type-tag" :class="po.status === 'RECEIVED' ? 'received' : 'created'">
              {{ statusLabel(po.status) }}
            </span>
          </div>
          <span class="pending-tag">{{ po.request_no }}</span>
        </div>

        <h3>{{ po.material_name }}</h3>
        <div class="quantity">{{ po.quantity }} {{ po.unit }}</div>

        <div class="details-grid">
          <div>
            <span>Expected receiving</span>
            <strong>{{ formatDate(po.expected_receiving_date) }}</strong>
          </div>
          <div>
            <span>Approved by</span>
            <strong>{{ po.approved_by_username || '—' }}</strong>
          </div>
          <div>
            <span>Created</span>
            <strong>{{ formatDate(po.created_at) }}</strong>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.po-page {
  --po-bg: #F5F6F8;
  --po-surface: #FFFFFF;
  --po-border: #DFE3E8;
  --po-text: #1A2233;
  --po-muted: #5C6B7A;
  --po-primary: #1F3B57;
  --po-accent: #C77D2E;
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: 8px 0 40px;
  color: var(--po-text);
  animation: fadeUp .3s ease both;
}
@keyframes fadeUp {
  from { opacity: 0; transform: translateY(7px); }
  to { opacity: 1; transform: translateY(0); }
}
.page-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  margin-bottom: 26px;
}
.eyebrow {
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--po-accent);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .1em;
  margin-bottom: 10px;
}
h1 {
  color: var(--po-text);
  font-size: 29px;
  font-weight: 700;
  letter-spacing: -.8px;
}
.subtitle, .section-heading p {
  color: var(--po-muted);
  margin-top: 7px;
  font-size: 13px;
  line-height: 1.6;
}
button {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  min-height: 39px;
  border-radius: 7px;
  padding: 9px 15px;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background .15s ease, border-color .15s ease, transform .15s ease;
}
button:active:not(:disabled) { transform: translateY(1px); }
button:disabled { opacity: .55; cursor: not-allowed; }
.refresh-btn {
  background: var(--po-surface);
  border: 1px solid var(--po-border);
  color: var(--po-text);
}
.refresh-btn:hover:not(:disabled) { background: #EEF0F3; }
.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 15px;
  margin-bottom: 32px;
}
.summary-card {
  position: relative;
  overflow: hidden;
  min-height: 132px;
  padding: 21px 22px;
  border: 1px solid var(--po-border);
  border-radius: 9px;
  background: var(--po-surface);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  box-shadow: 0 1px 2px rgba(26,34,51,.05);
}
.summary-card::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  width: 4px;
  height: 100%;
  background: var(--po-primary);
}
.summary-card:nth-child(2)::before { background: var(--po-accent); }
.summary-card:nth-child(3)::before { background: #2F8F5B; }
.summary-label, .details-grid span {
  color: var(--po-muted);
  font-size: 12px;
  font-weight: 500;
}
.summary-card strong {
  color: var(--po-text);
  font-size: 30px;
  font-weight: 700;
  letter-spacing: -1px;
  line-height: 1.2;
}
.summary-note { font-size: 11px; color: #8A96A5; }
.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 17px;
}
.section-heading h2 {
  color: var(--po-text);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -.3px;
}
.queue-count {
  color: var(--po-muted);
  font-size: 12px;
  white-space: nowrap;
  background: #EEF0F3;
  border-radius: 5px;
  padding: 6px 9px;
}
.request-list { display: grid; gap: 15px; }
.request-card {
  padding: 23px 24px;
  border: 1px solid var(--po-border);
  background: var(--po-surface);
  border-radius: 9px;
  box-shadow: 0 1px 2px rgba(26,34,51,.05);
  transition: border-color .18s ease, box-shadow .18s ease;
}
.request-card:hover {
  border-color: #BAC5D0;
  box-shadow: 0 4px 14px rgba(26,34,51,.07);
}
.request-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.request-number {
  color: var(--po-primary);
  font-family: 'IBM Plex Mono', monospace;
  font-size: 12px;
  font-weight: 600;
  margin-right: 10px;
}
.type-tag, .pending-tag {
  display: inline-block;
  padding: 5px 9px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .045em;
}
.type-tag.created { background: #FBF0E2; color: #A7651F; }
.type-tag.received { background: #E7F4ED; color: #176B45; }
.pending-tag { background: #EEF0F3; color: #5C6B7A; }
.request-card h3 {
  color: var(--po-text);
  font-size: 19px;
  font-weight: 700;
  letter-spacing: -.3px;
  margin: 19px 0 5px;
}
.quantity { font-size: 13px; color: var(--po-muted); }
.details-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
  margin-top: 22px;
  padding: 18px 0;
  border-top: 1px solid var(--po-border);
}
.details-grid div { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
.details-grid strong {
  color: var(--po-text);
  font-size: 12px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.feedback {
  border-radius: 7px;
  padding: 12px 15px;
  font-size: 13px;
  margin-bottom: 17px;
}
.error { color: #B42318; background: #F8EAE8; border: 1px solid #EBC8C4; }
.state-panel {
  text-align: center;
  padding: 50px 20px;
  border: 1px dashed var(--po-border);
  border-radius: 9px;
  color: var(--po-muted);
  background: var(--po-surface);
}
.state-panel h3 { color: var(--po-text); margin: 13px 0 7px; font-size: 17px; }
.state-panel p { font-size: 13px; }
@media (max-width: 900px) {
  .details-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .po-page { padding-top: 4px; }
  .page-heading { align-items: flex-start; flex-direction: column; gap: 14px; }
  .summary-grid { grid-template-columns: 1fr; gap: 10px; margin-bottom: 24px; }
  .summary-card { min-height: auto; padding: 17px 18px; }
  .summary-card strong { font-size: 26px; }
  h1 { font-size: 25px; }
  .request-card { padding: 17px; }
  .request-card h3 { font-size: 18px; }
}
@media (max-width: 420px) {
  .details-grid { grid-template-columns: 1fr 1fr; gap: 14px 10px; }
  .section-heading { align-items: flex-start; }
  .request-top { align-items: flex-start; }
}
</style>
