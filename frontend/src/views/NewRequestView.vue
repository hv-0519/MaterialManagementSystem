<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, FilePlus2, Package, Save, RefreshCw } from 'lucide-vue-next'
import api from '@/services/api'
import SearchableSelect from '@/components/SearchableSelect.vue'
import DatePicker from '@/components/DatePicker.vue'

// The UI no longer asks for a request type; the backend still requires
// NEW or ADVANCE, so every request raised from this form is sent as NEW.
const REQUEST_TYPE = 'NEW'

const router = useRouter()

const materials = ref([])
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const notice = ref('')

function todayIso() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const form = ref({
  material_id: null,
  quantity: '',
  required_date: todayIso(),
  remarks: '',
})

const materialOptions = computed(() =>
  materials.value.map(m => ({ value: m.id, label: m.material_name, hint: m.unit })),
)

const selectedMaterial = computed(() =>
  materials.value.find(m => String(m.id) === String(form.value.material_id)) || null,
)

async function loadMaterials() {
  loading.value = true
  error.value = ''
  try {
    const response = await api.get('/materials')
    materials.value = Array.isArray(response.data) ? response.data : []
  } catch (err) {
    error.value = err.response?.data?.detail || 'Could not load materials.'
  } finally {
    loading.value = false
  }
}

async function createRequest() {
  error.value = ''
  notice.value = ''

  if (!form.value.material_id) {
    error.value = 'Select a material before continuing.'
    return
  }
  const qty = Number(form.value.quantity)
  if (!qty || qty <= 0) {
    error.value = 'Enter a quantity greater than zero.'
    return
  }

  const material = selectedMaterial.value
  if (!window.confirm(`Create a material request for ${qty} ${material?.unit || ''} of ${material?.material_name || 'this material'}?`)) return

  saving.value = true
  try {
    const response = await api.post('/material-requests', {
      material_id: Number(form.value.material_id),
      quantity: qty,
      request_type: REQUEST_TYPE,
      required_date: form.value.required_date || null,
      remarks: form.value.remarks.trim() || null,
    })
    notice.value = `Material request ${response.data.request_no} created.`
    setTimeout(() => router.push('/requests'), 700)
  } catch (err) {
    error.value = err.response?.data?.detail || 'Could not create the material request.'
  } finally {
    saving.value = false
  }
}

function goBack() {
  router.push('/requests')
}

onMounted(loadMaterials)
</script>

<template>
  <section class="nr-page">
    <button class="back-btn" type="button" @click="goBack">
      <ArrowLeft :size="15" /> Material Requests
    </button>

    <div class="page-heading">
      <div>
        <div class="eyebrow"><FilePlus2 :size="15" /> PROCUREMENT WORKFLOW</div>
        <h1>New Material Request</h1>
        <p class="subtitle">Add a material requirement for receiver verification.</p>
      </div>
    </div>

    <div v-if="error" class="feedback error" role="alert">{{ error }}</div>
    <div v-if="notice" class="feedback success" role="status">{{ notice }}</div>

    <div v-if="loading" class="state-panel">Loading materials from the server…</div>
    <div v-else-if="materials.length === 0" class="state-panel">
      <Package :size="28" />
      <h3>No materials available</h3>
      <p>Add materials to the system before raising a request.</p>
      <button class="refresh-btn" type="button" @click="loadMaterials">
        <RefreshCw :size="16" /> Try again
      </button>
    </div>

    <form v-else class="form-card" novalidate @submit.prevent="createRequest">
      <div class="form-head">
        <h2>Request details</h2>
        <p>Fields marked * are required.</p>
      </div>

      <div class="form-grid">
        <div class="field full">
          <label for="nr-material">Material <b>*</b></label>
          <SearchableSelect
            id="nr-material"
            v-model="form.material_id"
            :options="materialOptions"
            :disabled="saving"
            placeholder="Select a material"
            search-placeholder="Search materials…"
            empty-text="No materials match your search"
          >
            <template #icon><Package :size="16" /></template>
          </SearchableSelect>
        </div>

        <div class="field">
          <label for="nr-qty">Quantity <b>*</b></label>
          <div class="qty-wrap">
            <input
              id="nr-qty"
              v-model="form.quantity"
              type="number"
              inputmode="decimal"
              min="0.01"
              step="0.01"
              placeholder="Enter quantity"
              :disabled="saving"
            />
            <span v-if="selectedMaterial" class="unit">{{ selectedMaterial.unit }}</span>
          </div>
        </div>

        <div class="field">
          <label for="nr-date">Required date</label>
          <DatePicker
            id="nr-date"
            v-model="form.required_date"
            aria-label="Required date"
            :disabled="saving"
          />
          <small class="hint">When the material is needed. Defaults to today.</small>
        </div>

        <div class="field full">
          <label for="nr-remarks">Remarks</label>
          <textarea
            id="nr-remarks"
            v-model="form.remarks"
            rows="4"
            maxlength="500"
            placeholder="Add any additional requirement details…"
            :disabled="saving"
          ></textarea>
        </div>
      </div>

      <div class="card-actions">
        <button type="button" class="refresh-btn" :disabled="saving" @click="goBack">Cancel</button>
        <button type="submit" class="approve-btn" :disabled="saving">
          <Save :size="16" /> {{ saving ? 'Creating…' : 'Create request' }}
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.nr-page {
  --nr-bg: #F5F6F8;
  --nr-surface: #FFFFFF;
  --nr-border: #DFE3E8;
  --nr-border-strong: #BAC5D0;
  --nr-text: #1A2233;
  --nr-muted: #5C6B7A;
  --nr-faint: #8A96A5;
  --nr-subtle: #EEF0F3;
  --nr-focus: #8BA2B8;
  --nr-primary: #1F3B57;
  --nr-primary-hover: #2C4F70;
  --nr-primary-text: #1F3B57;
  --nr-accent: #A35F1D;
  --nr-danger: #B42318;
  --nr-danger-bg: #F8EAE8;
  --nr-danger-border: #EBC8C4;
  --nr-success: #176B45;
  --nr-success-bg: #E7F4ED;
  --nr-success-border: #B6E4C8;
  --nr-positive: #2F8F5B;
  --nr-warn: #A7651F;
  --nr-warn-bg: #FBF0E2;
  --nr-info: #3B7A9E;
  --nr-info-bg: #E9F1F5;
  --nr-violet: #6A5ACD;
  --nr-violet-bg: #ECEAFA;
  --nr-reject: #B64237;
  --nr-reject-border: #E2B8B3;
  --nr-reject-border-hover: #C97870;
  --nr-short: #C04A3D;
  --nr-low-row: #FBF2F1;
  width: 100%;
  max-width: 860px;
  margin: 0 auto;
  padding: 8px 0 40px;
  color: var(--nr-text);
  animation: fadeUp .3s ease both;
}
/* Dark mode: same mechanism as the app toggle (data-theme on <html>) */
:root[data-theme="dark"] .nr-page {
  --nr-bg: #16202B;
  --nr-surface: #1B2633;
  --nr-border: #344354;
  --nr-border-strong: #4A5C71;
  --nr-text: #EDF2F8;
  --nr-muted: #A9B6C6;
  --nr-faint: #93A2B5;
  --nr-subtle: #233040;
  --nr-focus: #6F8FB0;
  --nr-primary: #2F5F8F;
  --nr-primary-hover: #3A6FA3;
  --nr-primary-text: #9CC3EA;
  --nr-accent: #E09A48;
  --nr-danger: #FF9A94;
  --nr-danger-bg: #3D2329;
  --nr-danger-border: #6B3A43;
  --nr-success: #6FDCA3;
  --nr-success-bg: #173A2D;
  --nr-success-border: #2C6650;
  --nr-positive: #5FD08F;
  --nr-warn: #F3BD68;
  --nr-warn-bg: #3F3020;
  --nr-info: #8EBCFF;
  --nr-info-bg: #1F3550;
  --nr-violet: #C6AEFF;
  --nr-violet-bg: #332A4D;
  --nr-reject: #FF9A94;
  --nr-reject-border: #6B3A43;
  --nr-reject-border-hover: #A35A63;
  --nr-short: #FF9A94;
  --nr-low-row: #33222A;
}
@keyframes fadeUp {
  from { opacity: 0; transform: translateY(7px); }
  to { opacity: 1; transform: translateY(0); }
}
.back-btn {
  min-height: 32px;
  padding: 4px 0;
  margin-bottom: 14px;
  border: 0;
  background: transparent;
  color: var(--nr-muted);
  font-size: 12.5px;
}
.back-btn:hover { color: var(--nr-primary-text); }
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
  color: var(--nr-accent);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .1em;
  margin-bottom: 10px;
}
h1 {
  color: var(--nr-text);
  font-size: 29px;
  font-weight: 700;
  letter-spacing: -.8px;
}
.subtitle, .form-head p {
  color: var(--nr-muted);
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
  background: var(--nr-surface);
  border: 1px solid var(--nr-border);
  color: var(--nr-text);
}
.refresh-btn:hover:not(:disabled) { background: var(--nr-subtle); }
.approve-btn {
  background: var(--nr-primary);
  border: 1px solid var(--nr-primary);
  color: white;
}
.approve-btn:hover:not(:disabled) {
  background: var(--nr-primary-hover);
  border-color: var(--nr-primary-hover);
}
.form-card {
  padding: 23px 24px;
  border: 1px solid var(--nr-border);
  background: var(--nr-surface);
  border-radius: 9px;
  box-shadow: 0 1px 2px rgba(26,34,51,.05);
}
.form-head {
  padding-bottom: 18px;
  margin-bottom: 20px;
  border-bottom: 1px solid var(--nr-border);
}
.form-head h2 {
  color: var(--nr-text);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -.3px;
}
.form-head p { margin-top: 4px; }
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 18px;
}
.field { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
.field.full { grid-column: 1 / -1; }
.field label {
  color: var(--nr-text);
  font-size: 12.5px;
  font-weight: 600;
}
.field label b { color: var(--nr-accent); }
.field input,
.field textarea {
  width: 100%;
  min-height: 42px;
  border: 1px solid var(--nr-border);
  background: var(--nr-bg);
  color: var(--nr-text);
  border-radius: 7px;
  padding: 10px 12px;
  font: inherit;
  font-size: 13px;
  outline: none;
  transition: border-color .15s ease, box-shadow .15s ease;
}
.field input:focus,
.field textarea:focus {
  border-color: var(--nr-accent);
  box-shadow: 0 0 0 3px rgba(163, 95, 29, .18);
}
.field input:disabled,
.field textarea:disabled { opacity: .6; cursor: not-allowed; }
.field textarea { resize: vertical; min-height: 105px; line-height: 1.6; }
.qty-wrap { position: relative; }
.qty-wrap input { padding-right: 64px; }
.unit {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  max-width: 52px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--nr-muted);
  font-size: 12px;
  pointer-events: none;
}
.hint { color: var(--nr-faint); font-size: 11px; }
.card-actions {
  display: flex;
  justify-content: flex-end;
  gap: 9px;
  margin-top: 24px;
  padding-top: 20px;
  border-top: 1px solid var(--nr-border);
}
.feedback {
  border-radius: 7px;
  padding: 12px 15px;
  font-size: 13px;
  margin-bottom: 17px;
}
.error { color: var(--nr-danger); background: var(--nr-danger-bg); border: 1px solid var(--nr-danger-border); }
.success { color: var(--nr-success); background: var(--nr-success-bg); border: 1px solid var(--nr-success-border); }
.state-panel {
  text-align: center;
  padding: 50px 20px;
  border: 1px dashed var(--nr-border);
  border-radius: 9px;
  color: var(--nr-muted);
  background: var(--nr-surface);
}
.state-panel h3 { color: var(--nr-text); margin: 13px 0 7px; font-size: 17px; }
.state-panel p { font-size: 13px; margin-bottom: 16px; }
@media (max-width: 900px) {
  .nr-page { max-width: 100%; }
}
@media (max-width: 760px) {
  .nr-page { padding-top: 4px; }
  h1 { font-size: 25px; }
  .form-card { padding: 17px; }
  .form-grid { grid-template-columns: 1fr; gap: 18px; }
  .field input, .field textarea { min-height: 44px; font-size: 16px; }
  .card-actions { flex-wrap: wrap; }
  .card-actions button { flex: 1; min-height: 44px; }
}
@media (max-width: 420px) {
  .card-actions { flex-direction: column-reverse; }
  .card-actions button { width: 100%; }
}
/* ---- Phone (≤760px): readable type + 44px touch targets ---- */
@media (max-width: 760px) {
  .back-btn { font-size: 15px; min-height: 44px; }
  .eyebrow { font-size: 13px; }
  .subtitle, .form-head p { font-size: 15px; }
  .field label { font-size: 15px; }
  .hint { font-size: 13px; }
  .unit { font-size: 15px; }
  button { font-size: 15px; }
  .feedback, .state-panel p { font-size: 15px; }

  /* readability: comfortable leading, gentler tracking on uppercase labels */
  h1 { font-size: 26px; letter-spacing: -.5px; }
  .subtitle, p { line-height: 1.6; }
  .eyebrow { letter-spacing: .06em; }
}
/* ---- Tablet (761–900px): no text under 12px, 44px touch targets (phones get theirs above) ---- */
@media (min-width: 761px) and (max-width: 900px) {
  .eyebrow, .hint { font-size: 12px; }
  .back-btn, button, .field input { min-height: 44px; }
}
</style>
