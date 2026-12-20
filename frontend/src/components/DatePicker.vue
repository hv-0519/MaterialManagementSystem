<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-vue-next'

/**
 * Custom-styled date picker (used instead of the browser-native date input).
 * v-model is an ISO date string 'YYYY-MM-DD' (or '' when empty).
 */
const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: 'Select a date' },
  min: { type: String, default: '' },
  max: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  clearable: { type: Boolean, default: false },
  ariaLabel: { type: String, default: undefined },
  id: { type: String, default: undefined },
})
const emit = defineEmits(['update:modelValue', 'change'])

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const uid = `dp-${Math.random().toString(36).slice(2, 9)}`

const root = ref(null)
const trigger = ref(null)
const grid = ref(null)
const open = ref(false)
const viewYear = ref(0)
const viewMonth = ref(0) // 0-11
const focusIso = ref('')

// ---- date helpers (local time, no UTC shifts) ----
function pad(n) { return String(n).padStart(2, '0') }
function toIso(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
function fromIso(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  return Number.isNaN(date.getTime()) ? null : date
}
function addDays(iso, n) {
  const d = fromIso(iso)
  d.setDate(d.getDate() + n)
  return toIso(d)
}
function addMonths(iso, n) {
  const d = fromIso(iso)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last))
  return toIso(d)
}
const todayIso = () => toIso(new Date())

// Must return a real boolean: an empty-string result ('' when min/max are unset)
// is rendered by Vue as a present `disabled` attribute, disabling every day.
function isDisabledIso(iso) {
  const beforeMin = !!props.min && iso < props.min
  const afterMax = !!props.max && iso > props.max
  return beforeMin || afterMax
}

const displayValue = computed(() => {
  const d = fromIso(props.modelValue)
  return d
    ? d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })
    : ''
})

const monthLabel = computed(() =>
  new Date(viewYear.value, viewMonth.value, 1)
    .toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
)

const days = computed(() => {
  const first = new Date(viewYear.value, viewMonth.value, 1)
  const offset = (first.getDay() + 6) % 7 // Monday-first
  const start = new Date(viewYear.value, viewMonth.value, 1 - offset)
  const today = todayIso()
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    const iso = toIso(d)
    return {
      iso,
      day: d.getDate(),
      outside: d.getMonth() !== viewMonth.value,
      today: iso === today,
      selected: iso === props.modelValue,
      disabled: isDisabledIso(iso),
      label: d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    }
  })
})

function setView(iso) {
  const d = fromIso(iso)
  viewYear.value = d.getFullYear()
  viewMonth.value = d.getMonth()
}

function focusDay() {
  nextTick(() => grid.value?.querySelector(`[data-iso="${focusIso.value}"]`)?.focus())
}

function openPanel() {
  if (props.disabled) return
  focusIso.value = fromIso(props.modelValue) ? props.modelValue : todayIso()
  setView(focusIso.value)
  open.value = true
  focusDay()
}

function closePanel(returnFocus = true) {
  if (!open.value) return
  open.value = false
  if (returnFocus) trigger.value?.focus()
}

function toggle() { open.value ? closePanel() : openPanel() }

function select(iso) {
  if (isDisabledIso(iso)) return
  emit('update:modelValue', iso)
  emit('change', iso)
  closePanel()
}

function clear() {
  emit('update:modelValue', '')
  emit('change', '')
  closePanel()
}

function shiftMonth(n) {
  const base = `${viewYear.value}-${pad(viewMonth.value + 1)}-01`
  setView(addMonths(base, n))
  const f = fromIso(focusIso.value)
  if (f && (f.getFullYear() !== viewYear.value || f.getMonth() !== viewMonth.value)) {
    focusIso.value = addMonths(focusIso.value, n)
  }
}

function moveFocus(iso) {
  focusIso.value = iso
  setView(iso)
  focusDay()
}

function onGridKeydown(e) {
  const f = focusIso.value
  const dow = (fromIso(f).getDay() + 6) % 7
  const map = {
    ArrowLeft: () => addDays(f, -1),
    ArrowRight: () => addDays(f, 1),
    ArrowUp: () => addDays(f, -7),
    ArrowDown: () => addDays(f, 7),
    Home: () => addDays(f, -dow),
    End: () => addDays(f, 6 - dow),
    PageUp: () => addMonths(f, e.shiftKey ? -12 : -1),
    PageDown: () => addMonths(f, e.shiftKey ? 12 : 1),
  }
  if (map[e.key]) {
    e.preventDefault()
    moveFocus(map[e.key]())
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    select(f)
  }
}

function onPanelKeydown(e) {
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    closePanel()
  }
}

function onTriggerKeydown(e) {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    openPanel()
  }
}

function onDocPointer(e) {
  if (open.value && root.value && !root.value.contains(e.target)) closePanel(false)
}

onMounted(() => document.addEventListener('pointerdown', onDocPointer))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocPointer))
</script>

<template>
  <div ref="root" class="dp" :class="{ 'is-open': open }">
    <button
      :id="id"
      ref="trigger"
      type="button"
      class="dp-trigger"
      :disabled="disabled"
      :aria-label="ariaLabel ? `${ariaLabel}${displayValue ? ': ' + displayValue : ''}` : undefined"
      aria-haspopup="dialog"
      :aria-expanded="open"
      @click="toggle"
      @keydown="onTriggerKeydown"
    >
      <CalendarDays :size="16" class="dp-icon" />
      <span class="dp-value" :class="{ placeholder: !displayValue }">{{ displayValue || placeholder }}</span>
    </button>

    <Transition name="dp-pop">
      <div
        v-if="open"
        class="dp-panel"
        role="dialog"
        aria-modal="false"
        :aria-labelledby="`${uid}-label`"
        @keydown="onPanelKeydown"
      >
        <div class="dp-head">
          <button type="button" class="dp-nav" aria-label="Previous month" @click="shiftMonth(-1)">
            <ChevronLeft :size="16" />
          </button>
          <strong :id="`${uid}-label`" aria-live="polite">{{ monthLabel }}</strong>
          <button type="button" class="dp-nav" aria-label="Next month" @click="shiftMonth(1)">
            <ChevronRight :size="16" />
          </button>
        </div>

        <div class="dp-weekdays" aria-hidden="true">
          <span v-for="w in WEEKDAYS" :key="w">{{ w }}</span>
        </div>

        <div ref="grid" class="dp-grid" role="grid" :aria-labelledby="`${uid}-label`" @keydown="onGridKeydown">
          <button
            v-for="d in days"
            :key="d.iso"
            type="button"
            role="gridcell"
            class="dp-day"
            :class="{ outside: d.outside, today: d.today, selected: d.selected }"
            :data-iso="d.iso"
            :tabindex="d.iso === focusIso ? 0 : -1"
            :disabled="d.disabled"
            :aria-selected="d.selected"
            :aria-current="d.today ? 'date' : undefined"
            :aria-label="d.label"
            @click="select(d.iso)"
          >
            {{ d.day }}
          </button>
        </div>

        <div class="dp-foot">
          <button v-if="clearable" type="button" class="dp-link" @click="clear">Clear</button>
          <button type="button" class="dp-link primary" :disabled="isDisabledIso(todayIso())" @click="select(todayIso())">
            Today
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.dp {
  --dp-surface: var(--c-surface, #FFFFFF);
  --dp-field: var(--c-bg, #F5F6F8);
  --dp-border: var(--c-border, #DFE3E8);
  --dp-text: var(--c-text, #1A2233);
  --dp-muted: var(--c-muted, #5C6B7A);
  --dp-hover: var(--c-surface-2, #EEF0F3);
  --dp-primary: #1F3B57;
  --dp-accent: #A35F1D;
  --dp-border-strong: var(--c-border-strong, #BAC5D0);
  --dp-shadow: 0 14px 36px rgba(26, 34, 51, .16);
  position: relative;
  width: 100%;
}
.dp-trigger {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-height: 42px;
  padding: 9px 12px;
  border: 1px solid var(--dp-border);
  border-radius: 7px;
  background: var(--dp-field);
  color: var(--dp-text);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: border-color .15s ease, box-shadow .15s ease;
}
.dp-trigger:hover:not(:disabled) { border-color: var(--dp-border-strong); }
.dp-trigger:focus-visible, .dp.is-open .dp-trigger {
  outline: none;
  border-color: var(--dp-accent);
  box-shadow: 0 0 0 3px rgba(163, 95, 29, .18);
}
.dp-trigger:disabled { opacity: .6; cursor: not-allowed; }
.dp-icon { flex: none; color: var(--dp-muted); }
.dp-value { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dp-value.placeholder { color: var(--dp-muted); font-weight: 400; }

.dp-panel {
  position: absolute;
  z-index: 60;
  top: calc(100% + 6px);
  left: 0;
  width: 292px;
  max-width: calc(100vw - 32px);
  padding: 12px;
  background: var(--dp-surface);
  border: 1px solid var(--dp-border);
  border-radius: 10px;
  box-shadow: var(--dp-shadow);
  color: var(--dp-text);
}
.dp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}
.dp-head strong { font-size: 13.5px; font-weight: 700; }
.dp-nav {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid var(--dp-border);
  border-radius: 7px;
  background: var(--dp-surface);
  color: var(--dp-text);
  cursor: pointer;
}
.dp-nav:hover { background: var(--dp-hover); }
.dp-weekdays, .dp-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 2px;
}
.dp-weekdays span {
  padding: 6px 0;
  text-align: center;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--dp-muted);
  letter-spacing: .04em;
}
.dp-day {
  aspect-ratio: 1;
  min-height: 34px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--dp-text);
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
}
.dp-day:hover:not(:disabled) { background: var(--dp-hover); }
.dp-day:focus-visible { outline: 2px solid var(--dp-accent); outline-offset: 0; }
.dp-day.outside { color: var(--dp-muted); opacity: .55; }
.dp-day.today { border-color: var(--dp-accent); font-weight: 700; }
.dp-day.selected { background: var(--dp-primary); border-color: var(--dp-primary); color: #fff; font-weight: 700; }
.dp-day:disabled { opacity: .3; cursor: not-allowed; }
.dp-foot {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--dp-border);
}
.dp-link {
  min-height: 32px;
  padding: 5px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dp-muted);
  font: inherit;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.dp-link:hover:not(:disabled) { background: var(--dp-hover); color: var(--dp-text); }
.dp-link.primary { color: var(--dp-accent); }
.dp-link:disabled { opacity: .4; cursor: not-allowed; }

:root[data-theme="dark"] .dp {
  --dp-field: var(--c-surface-2);
  --dp-primary: #2F5F8F;
  --dp-accent: #E09A48;
  --dp-shadow: 0 14px 36px rgba(0, 0, 0, .45);
}

.dp-pop-enter-active, .dp-pop-leave-active { transition: opacity .12s ease, transform .12s ease; }
.dp-pop-enter-from, .dp-pop-leave-to { opacity: 0; transform: translateY(-4px); }

@media (max-width: 900px) {
  .dp-trigger { min-height: 44px; }
  .dp-panel { width: 320px; }
  .dp-nav { width: 44px; height: 44px; }
  .dp-day { min-height: 40px; font-size: 14px; }
  .dp-weekdays span { font-size: 12px; }
  .dp-link { min-height: 44px; padding: 8px 14px; }
}
@media (max-width: 760px) {
  .dp-trigger { font-size: 16px; }
  .dp-head strong { font-size: 15px; }
  .dp-weekdays span { font-size: 13px; letter-spacing: .02em; }
  .dp-day { font-size: 16px; }
  .dp-link { font-size: 15px; }
}
@media (max-width: 420px) {
  .dp-panel { width: 100%; min-width: 0; padding: 8px 6px; }
  .dp-weekdays, .dp-grid { gap: 0; }
}
</style>
