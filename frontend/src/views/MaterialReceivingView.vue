<script setup>
import { onMounted, ref } from 'vue'
import api from '@/services/api'
import { PackageCheck, RefreshCw, Check } from 'lucide-vue-next'

const records = ref([])
const loading = ref(true)
const busyId = ref(null)
const error = ref('')
const notice = ref('')
const qtyDrafts = ref({})

function remaining(record) {
  return (Number(record.ordered_quantity) - Number(record.received_quantity)).toFixed(2)
}

function statusLabel(status) {
  if (status === 'PENDING') return 'Not yet received'
  if (status === 'PARTIAL') return 'Partially received'
  return status
}

async function loadRecords() {
  loading.value = true
  error.value = ''
  try {
    const response = await api.get('/material-receiving')
    records.value = response.data || []
    for (const rec of records.value) {
      if (qtyDrafts.value[rec.id] === undefined) {
        qtyDrafts.value[rec.id] = remaining(rec)
      }
    }
  } catch (err) {
    error.value = err.response?.data?.detail || 'Could not load material receiving records.'
  } finally {
    loading.value = false
  }
}

async function recordReceipt(record) {
  const qty = Number(qtyDrafts.value[record.id])
  if (!qty || qty <= 0) {
    error.value = 'Enter a quantity greater than zero.'
    return
  }
  if (!window.confirm(`Record receipt of ${qty} ${record.unit} against ${record.po_number}?`)) return

  busyId.value = record.id
  error.value = ''
  notice.value = ''
  try {
    const response = await api.post(`/material-receiving/${record.id}/receive`, { quantity: qty })
    notice.value = response.data.message || 'Receipt recorded.'
    await loadRecords()
  } catch (err) {
    error.value = err.response?.data?.detail || 'Could not record receipt.'
  } finally {
    busyId.value = null
  }
}

onMounted(loadRecords)
</script>

<template>
  <section class="rc-page">
    <div class="page-heading">
      <div>
        <div class="eyebrow"><PackageCheck :size="15" /> WAREHOUSE</div>
        <h1>Material Receiving</h1>
        <p class="subtitle">Record materials as they arrive against open purchase orders.</p>
      </div>
      <button class="refresh-btn" :disabled="loading" @click="loadRecords">
        <RefreshCw :size="16" /> Refresh
      </button>
    </div>

    <div class="summary-grid">
      <article class="summary-card">
        <span class="summary-label">Pending receipt</span>
        <strong>{{ records.length }}</strong>
        <span class="summary-note">Orders not yet fully received</span>
      </article>
      <article class="summary-card">
        <span class="summary-label">Partially received</span>
        <strong>{{ records.filter(r => r.status === 'PARTIAL').length }}</strong>
        <span class="summary-note">Part of the order has arrived</span>
      </article>
    </div>

    <div v-if="error" class="feedback error" role="alert">{{ error }}</div>
    <div v-if="notice" class="feedback success" role="status">{{ notice }}</div>

    <div class="section-heading">
      <div>
        <h2>Open receiving records</h2>
        <p>Fully received orders drop off this list automatically.</p>
      </div>
      <span class="queue-count">{{ records.length }} records</span>
    </div>

    <div v-if="loading" class="state-panel">Loading receiving records from the server…</div>
    <div v-else-if="records.length === 0" class="state-panel">
      <PackageCheck :size="28" />
      <h3>Nothing waiting on receipt</h3>
      <p>All purchase orders have been fully received.</p>
    </div>

    <div v-else class="request-list">
      <article v-for="rec in records" :key="rec.id" class="request-card">
        <div class="request-top">
          <div>
            <span class="request-number">{{ rec.po_number }}</span>
            <span class="type-tag" :class="rec.status === 'PARTIAL' ? 'partial' : 'pending'">
              {{ statusLabel(rec.status) }}
            </span>
          </div>
        </div>

        <h3>{{ rec.material_name }}</h3>
        <div class="quantity">
          {{ rec.received_quantity }} / {{ rec.ordered_quantity }} {{ rec.unit }} received
          · {{ remaining(rec) }} {{ rec.unit }} remaining
        </div>

        <div class="receive-row">
          <label :for="`qty-${rec.id}`">Quantity received now</label>
          <input
            :id="`qty-${rec.id}`"
            type="number"
            min="0"
            step="0.01"
            v-model="qtyDrafts[rec.id]"
          />
          <span class="unit-label">{{ rec.unit }}</span>
        </div>

        <div class="card-actions">
          <button class="approve-btn" :disabled="busyId === rec.id" @click="recordReceipt(rec)">
            <Check :size="16" /> {{ busyId === rec.id ? 'Recording…' : 'Record receipt' }}
          </button>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.rc-page {
  --rc-bg: #F5F6F8;
  --rc-surface: #FFFFFF;
  --rc-border: #DFE3E8;
  --rc-text: #1A2233;
  --rc-muted: #5C6B7A;
  --rc-primary: #1F3B57;
  --rc-accent: #C77D2E;
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: 8px 0 40px;
  color: var(--rc-text);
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
  color: var(--rc-accent);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .1em;
  margin-bottom: 10px;
}
h1 {
  color: var(--rc-text);
  font-size: 29px;
  font-weight: 700;
  letter-spacing: -.8px;
}
.subtitle, .section-heading p {
  color: var(--rc-muted);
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
  background: var(--rc-surface);
  border: 1px solid var(--rc-border);
  color: var(--rc-text);
}
.refresh-btn:hover:not(:disabled) { background: #EEF0F3; }
.summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 15px;
  margin-bottom: 32px;
}
.summary-card {
  position: relative;
  overflow: hidden;
  min-height: 132px;
  padding: 21px 22px;
  border: 1px solid var(--rc-border);
  border-radius: 9px;
  background: var(--rc-surface);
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
  background: var(--rc-primary);
}
.summary-card:nth-child(2)::before { background: var(--rc-accent); }
.summary-label {
  color: var(--rc-muted);
  font-size: 12px;
  font-weight: 500;
}
.summary-card strong {
  color: var(--rc-text);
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
  color: var(--rc-text);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -.3px;
}
.queue-count {
  color: var(--rc-muted);
  font-size: 12px;
  white-space: nowrap;
  background: #EEF0F3;
  border-radius: 5px;
  padding: 6px 9px;
}
.request-list { display: grid; gap: 15px; }
.request-card {
  padding: 23px 24px;
  border: 1px solid var(--rc-border);
  background: var(--rc-surface);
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
  color: var(--rc-primary);
  font-family: 'IBM Plex Mono', monospace;
  font-size: 12px;
  font-weight: 600;
  margin-right: 10px;
}
.type-tag {
  display: inline-block;
  padding: 5px 9px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .045em;
}
.type-tag.pending { background: #FBF0E2; color: #A7651F; }
.type-tag.partial { background: #E9F1F5; color: #3B7A9E; }
.request-card h3 {
  color: var(--rc-text);
  font-size: 19px;
  font-weight: 700;
  letter-spacing: -.3px;
  margin: 19px 0 5px;
}
.quantity { font-size: 13px; color: var(--rc-muted); }
.receive-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 20px;
  padding-top: 18px;
  border-top: 1px solid var(--rc-border);
}
.receive-row label {
  font-size: 12px;
  color: var(--rc-muted);
  font-weight: 500;
}
.receive-row input {
  width: 110px;
  border: 1px solid var(--rc-border);
  background: var(--rc-bg);
  color: var(--rc-text);
  border-radius: 7px;
  padding: 8px 10px;
  font: inherit;
  font-size: 13px;
}
.receive-row input:focus { outline: 2px solid #8BA2B8; outline-offset: 1px; }
.unit-label { font-size: 12px; color: var(--rc-muted); }
.card-actions {
  display: flex;
  justify-content: flex-end;
  gap: 9px;
  margin-top: 17px;
}
.approve-btn {
  background: var(--rc-primary);
  border: 1px solid var(--rc-primary);
  color: white;
}
.approve-btn:hover:not(:disabled) {
  background: #2C4F70;
  border-color: #2C4F70;
}
.feedback {
  border-radius: 7px;
  padding: 12px 15px;
  font-size: 13px;
  margin-bottom: 17px;
}
.error { color: #B42318; background: #F8EAE8; border: 1px solid #EBC8C4; }
.success { color: #176B45; background: #E7F4ED; border: 1px solid #B6E4C8; }
.state-panel {
  text-align: center;
  padding: 50px 20px;
  border: 1px dashed var(--rc-border);
  border-radius: 9px;
  color: var(--rc-muted);
  background: var(--rc-surface);
}
.state-panel h3 { color: var(--rc-text); margin: 13px 0 7px; font-size: 17px; }
.state-panel p { font-size: 13px; }
@media (max-width: 760px) {
  .rc-page { padding-top: 4px; }
  .page-heading { align-items: flex-start; flex-direction: column; gap: 14px; }
  .summary-grid { grid-template-columns: 1fr; gap: 10px; margin-bottom: 24px; }
  .summary-card { min-height: auto; padding: 17px 18px; }
  .summary-card strong { font-size: 26px; }
  h1 { font-size: 25px; }
  .request-card { padding: 17px; }
  .request-card h3 { font-size: 18px; }
  .receive-row { flex-wrap: wrap; }
  .card-actions button { flex: 1; }
}
</style>
