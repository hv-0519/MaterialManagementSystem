<script setup>
import { onMounted, ref, computed } from 'vue'
import api from '@/services/api'
import { Boxes, RefreshCw, AlertTriangle } from 'lucide-vue-next'

const items = ref([])
const loading = ref(true)
const error = ref('')
const search = ref('')

function isLow(item) {
  return Number(item.available_quantity) <= Number(item.low_stock_threshold)
}

const lowStockCount = computed(() => items.value.filter(isLow).length)

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return items.value
  return items.value.filter(item => item.material_name.toLowerCase().includes(q))
})

async function loadInventory() {
  loading.value = true
  error.value = ''
  try {
    const response = await api.get('/inventory')
    items.value = response.data || []
  } catch (err) {
    error.value = err.response?.data?.detail || 'Could not load inventory.'
  } finally {
    loading.value = false
  }
}

onMounted(loadInventory)
</script>

<template>
  <section class="iv-page">
    <div class="page-heading">
      <div>
        <div class="eyebrow"><Boxes :size="15" /> STOCK</div>
        <h1>Inventory</h1>
        <p class="subtitle">Live stock levels across all materials.</p>
      </div>
      <button class="refresh-btn" :disabled="loading" @click="loadInventory">
        <RefreshCw :size="16" /> Refresh
      </button>
    </div>

    <div class="summary-grid">
      <article class="summary-card">
        <span class="summary-label">Materials tracked</span>
        <strong>{{ items.length }}</strong>
        <span class="summary-note">In the inventory table</span>
      </article>
      <article class="summary-card low">
        <span class="summary-label">Low stock</span>
        <strong>{{ lowStockCount }}</strong>
        <span class="summary-note">At or below threshold</span>
      </article>
    </div>

    <div v-if="error" class="feedback error" role="alert">{{ error }}</div>

    <div class="section-heading">
      <div>
        <h2>All materials</h2>
        <p>Available, incoming and low-stock threshold per material.</p>
      </div>
      <input class="search-input" type="search" v-model="search" placeholder="Search material…" />
    </div>

    <div v-if="loading" class="state-panel">Loading inventory from the server…</div>
    <div v-else-if="filtered.length === 0" class="state-panel">
      <Boxes :size="28" />
      <h3>No materials found</h3>
      <p>Try a different search, or check back once stock is recorded.</p>
    </div>

    <div v-else class="inv-table">
      <div class="inv-row inv-head">
        <span>Material</span>
        <span>Available</span>
        <span>Incoming</span>
        <span>Low-stock threshold</span>
        <span></span>
      </div>
      <div v-for="item in filtered" :key="item.id" class="inv-row" :class="{ low: isLow(item) }">
        <span class="inv-name">{{ item.material_name }}</span>
        <span>{{ item.available_quantity }} {{ item.unit }}</span>
        <span>{{ item.incoming_quantity }} {{ item.unit }}</span>
        <span>{{ item.low_stock_threshold }} {{ item.unit }}</span>
        <span>
          <span v-if="isLow(item)" class="low-tag"><AlertTriangle :size="12" /> Low stock</span>
        </span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.iv-page {
  --iv-bg: #F5F6F8;
  --iv-surface: #FFFFFF;
  --iv-border: #DFE3E8;
  --iv-border-strong: #BAC5D0;
  --iv-text: #1A2233;
  --iv-muted: #5C6B7A;
  --iv-faint: #8A96A5;
  --iv-subtle: #EEF0F3;
  --iv-focus: #8BA2B8;
  --iv-primary: #1F3B57;
  --iv-primary-hover: #2C4F70;
  --iv-primary-text: #1F3B57;
  --iv-accent: #A35F1D;
  --iv-danger: #B42318;
  --iv-danger-bg: #F8EAE8;
  --iv-danger-border: #EBC8C4;
  --iv-success: #176B45;
  --iv-success-bg: #E7F4ED;
  --iv-success-border: #B6E4C8;
  --iv-positive: #2F8F5B;
  --iv-warn: #A7651F;
  --iv-warn-bg: #FBF0E2;
  --iv-info: #3B7A9E;
  --iv-info-bg: #E9F1F5;
  --iv-violet: #6A5ACD;
  --iv-violet-bg: #ECEAFA;
  --iv-reject: #B64237;
  --iv-reject-border: #E2B8B3;
  --iv-reject-border-hover: #C97870;
  --iv-short: #C04A3D;
  --iv-low-row: #FBF2F1;
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: 8px 0 40px;
  color: var(--iv-text);
  animation: fadeUp .3s ease both;
}
/* Dark mode: same mechanism as the app toggle (data-theme on <html>) */
:root[data-theme="dark"] .iv-page {
  --iv-bg: #16202B;
  --iv-surface: #1B2633;
  --iv-border: #344354;
  --iv-border-strong: #4A5C71;
  --iv-text: #EDF2F8;
  --iv-muted: #A9B6C6;
  --iv-faint: #93A2B5;
  --iv-subtle: #233040;
  --iv-focus: #6F8FB0;
  --iv-primary: #2F5F8F;
  --iv-primary-hover: #3A6FA3;
  --iv-primary-text: #9CC3EA;
  --iv-accent: #E09A48;
  --iv-danger: #FF9A94;
  --iv-danger-bg: #3D2329;
  --iv-danger-border: #6B3A43;
  --iv-success: #6FDCA3;
  --iv-success-bg: #173A2D;
  --iv-success-border: #2C6650;
  --iv-positive: #5FD08F;
  --iv-warn: #F3BD68;
  --iv-warn-bg: #3F3020;
  --iv-info: #8EBCFF;
  --iv-info-bg: #1F3550;
  --iv-violet: #C6AEFF;
  --iv-violet-bg: #332A4D;
  --iv-reject: #FF9A94;
  --iv-reject-border: #6B3A43;
  --iv-reject-border-hover: #A35A63;
  --iv-short: #FF9A94;
  --iv-low-row: #33222A;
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
  color: var(--iv-accent);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .1em;
  margin-bottom: 10px;
}
h1 {
  color: var(--iv-text);
  font-size: 29px;
  font-weight: 700;
  letter-spacing: -.8px;
}
.subtitle, .section-heading p {
  color: var(--iv-muted);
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
  background: var(--iv-surface);
  border: 1px solid var(--iv-border);
  color: var(--iv-text);
}
.refresh-btn:hover:not(:disabled) { background: var(--iv-subtle); }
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
  border: 1px solid var(--iv-border);
  border-radius: 9px;
  background: var(--iv-surface);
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
  background: var(--iv-primary);
}
.summary-card.low::before { background: var(--iv-danger); }
.summary-label {
  color: var(--iv-muted);
  font-size: 12px;
  font-weight: 500;
}
.summary-card strong {
  color: var(--iv-text);
  font-size: 30px;
  font-weight: 700;
  letter-spacing: -1px;
  line-height: 1.2;
}
.summary-note { font-size: 11px; color: var(--iv-faint); }
.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 17px;
  flex-wrap: wrap;
}
.section-heading h2 {
  color: var(--iv-text);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -.3px;
}
.search-input {
  border: 1px solid var(--iv-border);
  background: var(--iv-surface);
  color: var(--iv-text);
  border-radius: 7px;
  padding: 9px 12px;
  font: inherit;
  font-size: 13px;
  min-width: 220px;
}
.search-input:focus { outline: 2px solid var(--iv-focus); outline-offset: 1px; }
.feedback {
  border-radius: 7px;
  padding: 12px 15px;
  font-size: 13px;
  margin-bottom: 17px;
}
.error { color: var(--iv-danger); background: var(--iv-danger-bg); border: 1px solid var(--iv-danger-border); }
.state-panel {
  text-align: center;
  padding: 50px 20px;
  border: 1px dashed var(--iv-border);
  border-radius: 9px;
  color: var(--iv-muted);
  background: var(--iv-surface);
}
.state-panel h3 { color: var(--iv-text); margin: 13px 0 7px; font-size: 17px; }
.state-panel p { font-size: 13px; }
.inv-table {
  border: 1px solid var(--iv-border);
  border-radius: 9px;
  background: var(--iv-surface);
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(26,34,51,.05);
}
.inv-row {
  display: grid;
  grid-template-columns: 2fr 1fr 1fr 1.4fr 1fr;
  gap: 12px;
  align-items: center;
  padding: 14px 20px;
  border-bottom: 1px solid var(--iv-border);
  font-size: 13px;
}
.inv-row:last-child { border-bottom: none; }
.inv-head {
  background: var(--iv-subtle);
  color: var(--iv-muted);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .04em;
  text-transform: uppercase;
}
.inv-name { font-weight: 600; color: var(--iv-text); }
.inv-row.low { background: var(--iv-low-row); }
.low-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: var(--iv-danger-bg);
  color: var(--iv-danger);
  border-radius: 5px;
  padding: 3px 7px;
  font-size: 10px;
  font-weight: 700;
}
@media (max-width: 760px) {
  .iv-page { padding-top: 4px; }
  .page-heading { align-items: flex-start; flex-direction: column; gap: 14px; }
  .summary-grid { grid-template-columns: 1fr; gap: 10px; margin-bottom: 24px; }
  .summary-card { min-height: auto; padding: 17px 18px; }
  .summary-card strong { font-size: 26px; }
  h1 { font-size: 25px; }
  .search-input { width: 100%; }
  .inv-row { grid-template-columns: 1.6fr 1fr 1fr; grid-template-areas: none; row-gap: 4px; }
  .inv-row > span:nth-child(4), .inv-row > span:nth-child(5) { grid-column: span 3; font-size: 12px; color: var(--iv-muted); }
  .inv-head > span:nth-child(4), .inv-head > span:nth-child(5) { display: none; }
  .inv-row:not(.inv-head) > span:nth-child(4)::before { content: "Low-stock threshold: "; }
  .inv-row:not(.inv-head) > span:nth-child(5):empty { display: none; }
  .search-input { min-width: 0; min-height: 44px; font-size: 16px; }
}
@media (max-width: 420px) {
  .inv-row { padding: 12px 14px; gap: 8px; }
  .inv-row > span { min-width: 0; overflow-wrap: anywhere; }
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
  .search-input { font-size: 16px; }
  .inv-row { font-size: 15px; }
  .inv-head { font-size: 13px; }
  .inv-row:not(.inv-head) > span:nth-child(4) { font-size: 15px; }
  .low-tag { font-size: 13px; padding: 4px 8px; }

  /* readability: comfortable leading, gentler tracking on uppercase labels */
  h1 { font-size: 26px; letter-spacing: -.5px; }
  .subtitle, p { line-height: 1.6; }
  .eyebrow { letter-spacing: .06em; }
}
/* ---- Tablet (761–900px): no text under 12px, 44px touch targets (phones get theirs above) ---- */
@media (min-width: 761px) and (max-width: 900px) {
  .eyebrow, .summary-note, .inv-head, .low-tag { font-size: 12px; }
  button, .search-input { min-height: 44px; }
}
</style>
