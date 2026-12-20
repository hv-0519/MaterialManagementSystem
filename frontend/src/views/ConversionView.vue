<script setup>
import { onMounted, ref, computed } from "vue";
import api from "@/services/api";
import { useToast } from "@/composables/useToast";
import { RefreshCw, GitBranch, AlertTriangle } from "lucide-vue-next";
import SearchableSelect from "@/components/SearchableSelect.vue";

const materials = ref([]);
const stockMap = ref({});
const selectedMaterialId = ref("");
const outputQty = ref("");
const bomRows = ref([]);
const packingRows = ref([]);
const recipeLoading = ref(false);
const loading = ref(true);
const submitting = ref(false);
const error = ref("");
const toast = useToast();

const history = ref([]);
const historyLoading = ref(true);
const detailId = ref(null);
const detailLines = ref(null);

const materialOptions = computed(() =>
  materials.value.map((m) => ({ value: m.id, label: m.material_name, hint: m.unit })),
);

const safeQty = computed(() => {
  const n = Number(outputQty.value);
  return n > 0 ? n : 0;
});

const canSubmit = computed(
  () =>
    selectedMaterialId.value &&
    safeQty.value > 0 &&
    (bomRows.value.length || packingRows.value.length),
);

function stockFor(materialId) {
  return stockMap.value[materialId] ?? "—";
}

function packagesFor(rule) {
  return Math.floor(safeQty.value / rule.units_per_package);
}

function remainderNote(rule) {
  const rem = safeQty.value % rule.units_per_package;
  return rem > 0
    ? `${rem} unit(s) left over, unpackaged (below the ${rule.units_per_package}-unit threshold).`
    : "Exact multiple — no leftover.";
}

function isShort(materialId, neededQty) {
  const have = stockMap.value[materialId];
  return have !== undefined && have < neededQty;
}

function formatDateTime(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return (
    d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) +
    ", " +
    d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
  );
}

async function loadMaterials() {
  loading.value = true;
  error.value = "";
  try {
    const [matRes, invRes] = await Promise.all([
      api.get("/materials"),
      api.get("/inventory"),
    ]);
    materials.value = matRes.data;
    const items = Array.isArray(invRes.data)
      ? invRes.data
      : invRes.data.items || [];
    const map = {};
    items.forEach((i) => {
      map[i.material_id] = Number(i.available_quantity);
    });
    stockMap.value = map;
  } catch (err) {
    error.value =
      err.response?.data?.detail || "Could not load materials or stock.";
  } finally {
    loading.value = false;
  }
}

async function loadRecipe() {
  error.value = "";
  bomRows.value = [];
  packingRows.value = [];
  if (!selectedMaterialId.value) return;
  recipeLoading.value = true;
  try {
    const [bomRes, packRes] = await Promise.all([
      api.get(`/bom-components/${selectedMaterialId.value}`),
      api.get(`/packing-rules/${selectedMaterialId.value}`),
    ]);
    bomRows.value = bomRes.data;
    packingRows.value = packRes.data;
  } catch (err) {
    error.value =
      err.response?.data?.detail ||
      "Could not load the recipe for this material.";
  } finally {
    recipeLoading.value = false;
  }
}

async function submitConversion() {
  if (!canSubmit.value) return;
  if (!window.confirm(`Run conversion: produce ${safeQty.value} unit(s)?`))
    return;

  submitting.value = true;
  try {
    const response = await api.post("/conversions", {
      output_material_id: Number(selectedMaterialId.value),
      output_qty: safeQty.value,
    });
    toast.success(`Conversion #${response.data.transaction_id} complete — produced ${safeQty.value} unit(s).`);
    outputQty.value = "";
    await Promise.all([loadMaterials(), loadHistory(), loadRecipe()]);
  } catch (err) {
    toast.error(err.response?.data?.detail || "Conversion failed.");
  } finally {
    submitting.value = false;
  }
}

async function loadHistory() {
  historyLoading.value = true;
  try {
    const response = await api.get("/conversions");
    history.value = response.data;
  } catch (err) {
    error.value =
      err.response?.data?.detail || "Could not load conversion history.";
  } finally {
    historyLoading.value = false;
  }
}

async function openDetail(id) {
  detailId.value = id;
  try {
    const response = await api.get(`/conversions/${id}`);
    detailLines.value = response.data.lines || [];
  } catch (err) {
    error.value =
      err.response?.data?.detail || "Could not load conversion detail.";
  }
}

function closeDetail() {
  detailId.value = null;
  detailLines.value = null;
}

onMounted(() => {
  loadMaterials();
  loadHistory();
});
</script>

<template>
  <section class="conversion-page">
    <div class="page-heading">
      <div>
        <div class="eyebrow"><GitBranch :size="15" /> STOCK</div>
        <h1>Material Conversion</h1>
        <p class="subtitle">
          Produce a kitted item from bulk stock using its recipe and packing
          rule.
        </p>
      </div>
      <button class="refresh-btn" :disabled="loading" @click="loadMaterials">
        <RefreshCw :size="16" /> Refresh
      </button>
    </div>

    <div v-if="error" class="feedback error" role="alert">{{ error }}</div>

    <div class="layout-grid">
      <article class="panel">
        <h2>New Conversion</h2>

        <div class="field">
          <label for="cv-material">Output Material</label>
          <SearchableSelect
            id="cv-material"
            v-model="selectedMaterialId"
            :options="materialOptions"
            :loading="loading && !materials.length"
            loading-text="Loading materials…"
            placeholder="Select a material…"
            search-placeholder="Search materials…"
            @change="loadRecipe"
          />
        </div>

        <div class="field">
          <label for="cv-qty">Output Quantity</label>
          <input
            id="cv-qty"
            type="number"
            min="1"
            step="1"
            v-model="outputQty"
            placeholder="e.g. 10"
          />
        </div>

        <template v-if="selectedMaterialId">
          <div v-if="recipeLoading" class="state-panel small">
            Loading recipe…
          </div>
          <template v-else>
            <div class="preview-section" v-if="bomRows.length">
              <div class="preview-label">Will consume (recipe)</div>
              <div
                v-for="b in bomRows"
                :key="b.id"
                class="preview-row"
                :class="{
                  short: isShort(
                    b.component_material_id,
                    b.qty_per_unit * safeQty,
                  ),
                }"
              >
                <span>{{ b.material_name }}</span>
                <strong
                  >{{ (b.qty_per_unit * safeQty).toFixed(2) }}
                  {{ b.unit }}</strong
                >
              </div>
            </div>
            <div class="preview-section" v-if="packingRows.length">
              <div class="preview-label">Will consume (packaging)</div>
              <div
                v-for="p in packingRows"
                :key="p.id"
                class="preview-row"
                :class="{
                  short: isShort(p.package_material_id, packagesFor(p)),
                }"
              >
                <span>{{ p.material_name }}</span>
                <strong>{{ packagesFor(p) }} {{ p.unit }}</strong>
              </div>
              <p class="remainder-note">{{ remainderNote(packingRows[0]) }}</p>
            </div>
            <p
              class="preview-empty"
              v-if="!bomRows.length && !packingRows.length"
            >
              No BOM or packing rule defined for this material yet.
            </p>
          </template>
        </template>
        <p class="preview-empty" v-else>
          Select a material to preview what it will consume.
        </p>

        <button
          class="run-btn"
          :disabled="submitting || !canSubmit"
          @click="submitConversion"
        >
          {{ submitting ? "Converting…" : "Run Conversion" }}
        </button>
      </article>

      <article class="panel">
        <h2>Current Stock</h2>
        <div v-if="loading" class="state-panel small">Loading stock…</div>
        <div v-else class="preview-row" v-for="m in materials" :key="m.id">
          <span>{{ m.material_name }}</span>
          <strong>{{ stockFor(m.id) }} {{ m.unit }}</strong>
        </div>
      </article>
    </div>

    <div class="section-heading">
      <h2>Conversion History</h2>
    </div>

    <div v-if="historyLoading" class="state-panel">Loading history…</div>
    <div v-else-if="!history.length" class="state-panel">
      <AlertTriangle :size="28" />
      <h3>No conversions yet</h3>
      <p>Run your first conversion above to see it here.</p>
    </div>
    <table v-else class="history-table">
      <thead>
        <tr>
          <th>ID</th>
          <th>Output Material</th>
          <th>Qty Produced</th>
          <th>Run By</th>
          <th>When</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="h in history" :key="h.id" @click="openDetail(h.id)">
          <td class="mono h-id">#{{ h.id }}</td>
          <td class="h-material">{{ h.output_material }}</td>
          <td class="mono" data-label="Qty produced">{{ h.output_qty }}</td>
          <td data-label="Run by">{{ h.created_by_username }}</td>
          <td data-label="When">{{ formatDateTime(h.created_at) }}</td>
        </tr>
      </tbody>
    </table>

    <div v-if="detailId" class="modal-backdrop" @click.self="closeDetail">
      <section class="detail-modal" role="dialog" aria-modal="true">
        <h2>Conversion #{{ detailId }}</h2>
        <div
          v-for="(l, i) in detailLines"
          :key="i"
          class="preview-row"
          :class="l.qty_change < 0 ? 'neg' : 'pos'"
        >
          <span
            >{{ l.material_name }} <small>({{ l.line_type }})</small></span
          >
          <strong
            >{{ l.qty_change > 0 ? "+" : "" }}{{ l.qty_change }}
            {{ l.unit }}</strong
          >
        </div>
        <div class="modal-actions">
          <button class="refresh-btn" @click="closeDetail">Close</button>
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.conversion-page {
  --cv-bg: #F5F6F8;
  --cv-surface: #FFFFFF;
  --cv-border: #DFE3E8;
  --cv-border-strong: #BAC5D0;
  --cv-text: #1A2233;
  --cv-muted: #5C6B7A;
  --cv-faint: #8A96A5;
  --cv-subtle: #EEF0F3;
  --cv-focus: #8BA2B8;
  --cv-primary: #1F3B57;
  --cv-primary-hover: #2C4F70;
  --cv-primary-text: #1F3B57;
  --cv-accent: #A35F1D;
  --cv-danger: #B42318;
  --cv-danger-bg: #F8EAE8;
  --cv-danger-border: #EBC8C4;
  --cv-success: #176B45;
  --cv-success-bg: #E7F4ED;
  --cv-success-border: #B6E4C8;
  --cv-positive: #2F8F5B;
  --cv-warn: #A7651F;
  --cv-warn-bg: #FBF0E2;
  --cv-info: #3B7A9E;
  --cv-info-bg: #E9F1F5;
  --cv-violet: #6A5ACD;
  --cv-violet-bg: #ECEAFA;
  --cv-reject: #B64237;
  --cv-reject-border: #E2B8B3;
  --cv-reject-border-hover: #C97870;
  --cv-short: #C04A3D;
  --cv-low-row: #FBF2F1;
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: 8px 0 40px;
  color: var(--cv-text);
  animation: fadeUp 0.3s ease both;
}
/* Dark mode: same mechanism as the app toggle (data-theme on <html>) */
:root[data-theme="dark"] .conversion-page {
  --cv-bg: #16202B;
  --cv-surface: #1B2633;
  --cv-border: #344354;
  --cv-border-strong: #4A5C71;
  --cv-text: #EDF2F8;
  --cv-muted: #A9B6C6;
  --cv-faint: #93A2B5;
  --cv-subtle: #233040;
  --cv-focus: #6F8FB0;
  --cv-primary: #2F5F8F;
  --cv-primary-hover: #3A6FA3;
  --cv-primary-text: #9CC3EA;
  --cv-accent: #E09A48;
  --cv-danger: #FF9A94;
  --cv-danger-bg: #3D2329;
  --cv-danger-border: #6B3A43;
  --cv-success: #6FDCA3;
  --cv-success-bg: #173A2D;
  --cv-success-border: #2C6650;
  --cv-positive: #5FD08F;
  --cv-warn: #F3BD68;
  --cv-warn-bg: #3F3020;
  --cv-info: #8EBCFF;
  --cv-info-bg: #1F3550;
  --cv-violet: #C6AEFF;
  --cv-violet-bg: #332A4D;
  --cv-reject: #FF9A94;
  --cv-reject-border: #6B3A43;
  --cv-reject-border-hover: #A35A63;
  --cv-short: #FF9A94;
  --cv-low-row: #33222A;
}
@keyframes fadeUp {
  from {
    opacity: 0;
    transform: translateY(7px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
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
  color: var(--cv-accent);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
  margin-bottom: 10px;
}
h1 {
  font-size: 29px;
  font-weight: 700;
  letter-spacing: -0.8px;
}
.subtitle {
  color: var(--cv-muted);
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
  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    transform 0.15s ease;
}
button:active:not(:disabled) {
  transform: translateY(1px);
}
button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.refresh-btn {
  background: var(--cv-surface);
  border: 1px solid var(--cv-border);
  color: var(--cv-text);
}
.refresh-btn:hover:not(:disabled) {
  background: var(--cv-subtle);
}
.feedback {
  border-radius: 7px;
  padding: 12px 15px;
  font-size: 13px;
  margin-bottom: 17px;
}
.error {
  color: var(--cv-danger);
  background: var(--cv-danger-bg);
  border: 1px solid var(--cv-danger-border);
}
.success {
  color: var(--cv-success);
  background: var(--cv-success-bg);
  border: 1px solid var(--cv-success-border);
}

.layout-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 15px;
  align-items: start;
  margin-bottom: 30px;
}
.panel {
  padding: 21px 22px;
  border: 1px solid var(--cv-border);
  border-radius: 9px;
  background: var(--cv-surface);
  box-shadow: 0 1px 2px rgba(26, 34, 51, 0.05);
}
.panel h2 {
  font-size: 16px;
  font-weight: 700;
  margin-bottom: 16px;
}
.field {
  margin-bottom: 14px;
}
.field label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: var(--cv-muted);
  margin-bottom: 6px;
}
.field input {
  width: 100%;
  padding: 9px 11px;
  border: 1px solid var(--cv-border);
  border-radius: 7px;
  font: inherit;
  font-size: 13px;
  background: var(--cv-bg);
  color: var(--cv-text);
}
.field input:focus {
  outline: 2px solid var(--cv-focus);
  outline-offset: 1px;
}

.preview-section {
  margin-bottom: 16px;
}
.preview-label {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--cv-faint);
  text-transform: uppercase;
  letter-spacing: 0.3px;
  margin-bottom: 8px;
}
.preview-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 10px;
  background: var(--cv-subtle);
  border-radius: 6px;
  margin-bottom: 6px;
  font-size: 13px;
}
.preview-row strong {
  font-family: "IBM Plex Mono", monospace;
}
.preview-row.short {
  background: var(--cv-danger-bg);
  color: var(--cv-short);
}
.preview-row.short strong {
  color: var(--cv-short);
}
.preview-row.neg,
.preview-row.neg strong {
  color: var(--cv-short);
}
.preview-row.pos,
.preview-row.pos strong {
  color: var(--cv-positive);
}
.remainder-note {
  font-size: 11.5px;
  color: var(--cv-faint);
  margin-top: 4px;
}
.preview-empty {
  font-size: 12.5px;
  color: var(--cv-faint);
  padding: 20px 0;
  text-align: center;
}

.run-btn {
  width: 100%;
  margin-top: 16px;
  background: var(--cv-primary);
  border: 1px solid var(--cv-primary);
  color: #fff;
}
.run-btn:hover:not(:disabled) {
  background: var(--cv-primary-hover);
  border-color: var(--cv-primary-hover);
}

.section-heading {
  margin: 10px 0 16px;
}
.section-heading h2 {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.3px;
}

.state-panel {
  text-align: center;
  padding: 50px 20px;
  border: 1px dashed var(--cv-border);
  border-radius: 9px;
  color: var(--cv-muted);
  background: var(--cv-surface);
}
.state-panel.small {
  padding: 20px;
}
.state-panel h3 {
  margin: 13px 0 7px;
  font-size: 17px;
  color: var(--cv-text);
}
.state-panel p {
  font-size: 13px;
}

.history-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  background: var(--cv-surface);
  border: 1px solid var(--cv-border);
  border-radius: 9px;
  overflow: hidden;
}
.history-table thead th {
  text-align: left;
  font-size: 11px;
  font-weight: 600;
  color: var(--cv-faint);
  background: var(--cv-subtle);
  padding: 11px 16px;
  border-bottom: 1px solid var(--cv-border);
}
.history-table tbody tr {
  border-bottom: 1px solid var(--cv-border);
  cursor: pointer;
}
.history-table tbody tr:last-child {
  border-bottom: none;
}
.history-table tbody tr:hover {
  background: var(--cv-subtle);
}
.history-table td {
  padding: 12px 16px;
}
.mono {
  font-family: "IBM Plex Mono", monospace;
  font-size: 12.5px;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(17, 25, 38, 0.58);
  backdrop-filter: blur(3px);
}
.detail-modal {
  width: min(100%, 440px);
  max-height: 85vh;
  overflow-y: auto;
  background: var(--cv-surface);
  border: 1px solid var(--cv-border);
  border-radius: 11px;
  padding: 25px;
  box-shadow: 0 20px 70px rgba(0, 0, 0, 0.2);
  animation: fadeUp 0.2s ease both;
}
.detail-modal h2 {
  margin-bottom: 16px;
  font-size: 18px;
  font-weight: 700;
}
.modal-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

@media (max-width: 900px) {
  .layout-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 760px) {
  .page-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 14px;
  }
  h1 {
    font-size: 25px;
  }
  .field input {
    min-height: 44px;
    font-size: 16px;
  }
  .run-btn {
    min-height: 44px;
  }
}
@media (max-width: 420px) {
  .panel {
    padding: 17px;
  }
  .preview-row {
    gap: 10px;
  }
  .preview-row span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .preview-row strong {
    flex: none;
  }
}
/* ---- Phone (≤760px): history as cards, readable type, 44px targets ---- */
@media (max-width: 760px) {
  .eyebrow { font-size: 13px; }
  .subtitle { font-size: 15px; }
  button { font-size: 15px; min-height: 44px; }
  .feedback { font-size: 15px; }
  .field label { font-size: 15px; }
  .preview-label { font-size: 13px; }
  .preview-row { font-size: 15px; min-height: 40px; }
  .remainder-note { font-size: 13px; }
  .preview-empty { font-size: 15px; }
  .state-panel p { font-size: 15px; }
  .history-table,
  .history-table tbody,
  .history-table tr,
  .history-table td { display: block; }
  .history-table thead { display: none; }
  .history-table tbody tr {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px 12px;
    padding: 14px 16px;
  }
  .history-table td { padding: 0; font-size: 15px; min-width: 0; overflow-wrap: anywhere; }
  .history-table .h-id { grid-column: 1; align-self: center; }
  .history-table .h-material { grid-column: 2 / -1; font-weight: 600; align-self: center; }
  .history-table td[data-label]::before {
    content: attr(data-label);
    display: block;
    margin-bottom: 3px;
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    color: var(--cv-faint);
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }
  .detail-modal .preview-row small { font-size: 13px; }

  /* readability: comfortable leading, gentler tracking on uppercase labels */
  h1 { font-size: 26px; letter-spacing: -.5px; }
  .subtitle, p { line-height: 1.6; }
  .eyebrow { letter-spacing: .06em; }
}
@media (max-width: 420px) {
  .history-table tbody tr { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .history-table td[data-label="When"] { grid-column: 1 / -1; }
}
/* ---- Tablet (761–900px): no text under 12px, 44px touch targets (phones get theirs above) ---- */
@media (min-width: 761px) and (max-width: 900px) {
  .eyebrow, .history-table thead th { font-size: 12px; }
  button, .field input { min-height: 44px; }
}
</style>
