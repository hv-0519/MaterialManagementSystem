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
  --iv-text: #1A2233;
  --iv-muted: #5C6B7A;
  --iv-primary: #1F3B57;
  --iv-accent: #C77D2E;
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: 8px 0 40px;
  color: var(--iv-text);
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
.summary-card.low::before { background: #B42318; }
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
.summary-note { font-size: 11px; color: #8A96A5; }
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
.search-input:focus { outline: 2px solid #8BA2B8; outline-offset: 1px; }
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
  background: #EEF0F3;
  color: var(--iv-muted);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .04em;
  text-transform: uppercase;
}
.inv-name { font-weight: 600; color: var(--iv-text); }
.inv-row.low { background: #FBF2F1; }
.low-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #F8EAE8;
  color: #B42318;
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
}
</style>
