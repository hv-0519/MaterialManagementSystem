<script setup>
import { onMounted, ref } from 'vue'
import api from '@/services/api'
import { useToast } from '@/composables/useToast'
import { PackageCheck, RefreshCw, Check } from 'lucide-vue-next'

const records = ref([])
const loading = ref(true)
const busyId = ref(null)
const error = ref('')
const toast = useToast()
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
    toast.warning('Enter a quantity greater than zero.')
    return
  }
  if (!window.confirm(`Record receipt of ${qty} ${record.unit} against ${record.po_number}?`)) return

  busyId.value = record.id
  try {
    const response = await api.post(`/material-receiving/${record.id}/receive`, { quantity: qty })
    toast.success(response.data.message || `Receipt recorded against ${record.po_number}.`)
    await loadRecords()
  } catch (err) {
    toast.error(err.response?.data?.detail || `Could not record receipt for ${record.po_number}.`)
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
  --rc-border-strong: #BAC5D0;
  --rc-text: #1A2233;
  --rc-muted: #5C6B7A;
  --rc-faint: #8A96A5;
  --rc-subtle: #EEF0F3;
  --rc-focus: #8BA2B8;
  --rc-primary: #1F3B57;
  --rc-primary-hover: #2C4F70;
  --rc-primary-text: #1F3B57;
  --rc-accent: #A35F1D;
  --rc-danger: #B42318;
  --rc-danger-bg: #F8EAE8;
  --rc-danger-border: #EBC8C4;
  --rc-success: #176B45;
  --rc-success-bg: #E7F4ED;
  --rc-success-border: #B6E4C8;
  --rc-positive: #2F8F5B;
  --rc-warn: #A7651F;
  --rc-warn-bg: #FBF0E2;
  --rc-info: #3B7A9E;
  --rc-info-bg: #E9F1F5;
  --rc-violet: #6A5ACD;
  --rc-violet-bg: #ECEAFA;
  --rc-reject: #B64237;
  --rc-reject-border: #E2B8B3;
  --rc-reject-border-hover: #C97870;
  --rc-short: #C04A3D;
  --rc-low-row: #FBF2F1;
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: 8px 0 40px;
  color: var(--rc-text);
  animation: fadeUp .3s ease both;
}
/* Dark mode: same mechanism as the app toggle (data-theme on <html>) */
:root[data-theme="dark"] .rc-page {
  --rc-bg: #16202B;
  --rc-surface: #1B2633;
  --rc-border: #344354;
  --rc-border-strong: #4A5C71;
  --rc-text: #EDF2F8;
  --rc-muted: #A9B6C6;
  --rc-faint: #93A2B5;
  --rc-subtle: #233040;
  --rc-focus: #6F8FB0;
  --rc-primary: #2F5F8F;
  --rc-primary-hover: #3A6FA3;
  --rc-primary-text: #9CC3EA;
  --rc-accent: #E09A48;
  --rc-danger: #FF9A94;
  --rc-danger-bg: #3D2329;
  --rc-danger-border: #6B3A43;
  --rc-success: #6FDCA3;
  --rc-success-bg: #173A2D;
  --rc-success-border: #2C6650;
  --rc-positive: #5FD08F;
  --rc-warn: #F3BD68;
  --rc-warn-bg: #3F3020;
  --rc-info: #8EBCFF;
  --rc-info-bg: #1F3550;
  --rc-violet: #C6AEFF;
  --rc-violet-bg: #332A4D;
  --rc-reject: #FF9A94;
  --rc-reject-border: #6B3A43;
  --rc-reject-border-hover: #A35A63;
  --rc-short: #FF9A94;
  --rc-low-row: #33222A;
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
.refresh-btn:hover:not(:disabled) { background: var(--rc-subtle); }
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
.summary-note { font-size: 11px; color: var(--rc-faint); }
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
  background: var(--rc-subtle);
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
  border-color: var(--rc-border-strong);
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
  color: var(--rc-primary-text);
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
.type-tag.pending { background: var(--rc-warn-bg); color: var(--rc-warn); }
.type-tag.partial { background: var(--rc-info-bg); color: var(--rc-info); }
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
.receive-row input:focus { outline: 2px solid var(--rc-focus); outline-offset: 1px; }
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
  background: var(--rc-primary-hover);
  border-color: var(--rc-primary-hover);
}
.feedback {
  border-radius: 7px;
  padding: 12px 15px;
  font-size: 13px;
  margin-bottom: 17px;
}
.error { color: var(--rc-danger); background: var(--rc-danger-bg); border: 1px solid var(--rc-danger-border); }
.success { color: var(--rc-success); background: var(--rc-success-bg); border: 1px solid var(--rc-success-border); }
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
  .card-actions button { flex: 1; min-height: 44px; }
  .receive-row input { min-height: 44px; font-size: 16px; }
}
@media (max-width: 420px) {
  .section-heading { align-items: flex-start; }
  .receive-row label { flex-basis: 100%; }
  .receive-row input { flex: 1; width: auto; min-width: 0; }
}
/* ---- Phone (≤760px): readable type + 44px touch targets ---- */
@media (max-width: 760px) {
  .eyebrow { font-size: 13px; }
  .subtitle, .section-heading p { font-size: 15px; }
  button { font-size: 15px; min-height: 44px; }
  .summary-label { font-size: 15px; }
  .summary-note { font-size: 13px; }
  .queue-count { font-size: 13px; }
  .feedback { font-size: 15px; }
  .state-panel p { font-size: 15px; }
  .request-number { font-size: 14px; }
  .type-tag { font-size: 13px; }
  .quantity { font-size: 15px; }
  .receive-row label { font-size: 15px; }
  .unit-label { font-size: 15px; }

  /* readability: comfortable leading, gentler tracking on uppercase labels */
  h1 { font-size: 26px; letter-spacing: -.5px; }
  .subtitle, p { line-height: 1.6; }
  .eyebrow { letter-spacing: .06em; }
}
/* ---- Tablet (761–900px): no text under 12px, 44px touch targets (phones get theirs above) ---- */
@media (min-width: 761px) and (max-width: 900px) {
  .eyebrow, .summary-note, .type-tag { font-size: 12px; }
  button, .receive-row input { min-height: 44px; }
}
</style>
