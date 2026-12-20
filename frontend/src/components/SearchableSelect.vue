<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Check, ChevronDown, Search } from 'lucide-vue-next'

/**
 * Custom-styled searchable dropdown (used instead of the browser-native select element).
 * options: [{ value, label, hint? }]
 */
const props = defineProps({
  modelValue: { type: [String, Number, null], default: null },
  options: { type: Array, default: () => [] },
  placeholder: { type: String, default: 'Select an option' },
  searchable: { type: Boolean, default: true },
  searchPlaceholder: { type: String, default: 'Search…' },
  emptyText: { type: String, default: 'No matches found' },
  disabled: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  loadingText: { type: String, default: 'Loading…' },
  ariaLabel: { type: String, default: undefined },
  id: { type: String, default: undefined },
})
const emit = defineEmits(['update:modelValue', 'change'])

const uid = `ss-${Math.random().toString(36).slice(2, 9)}`
const root = ref(null)
const trigger = ref(null)
const searchInput = ref(null)
const listEl = ref(null)
const open = ref(false)
const query = ref('')
const activeIndex = ref(-1)

const selected = computed(() =>
  props.options.find(o => String(o.value) === String(props.modelValue)) || null,
)

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return props.options
  return props.options.filter(o =>
    `${o.label} ${o.hint || ''}`.toLowerCase().includes(q),
  )
})

watch(filtered, list => {
  if (activeIndex.value >= list.length) activeIndex.value = list.length ? 0 : -1
})

function optionId(i) {
  return `${uid}-opt-${i}`
}

async function openPanel() {
  if (props.disabled || props.loading) return
  open.value = true
  query.value = ''
  const idx = filtered.value.findIndex(o => String(o.value) === String(props.modelValue))
  activeIndex.value = idx >= 0 ? idx : (filtered.value.length ? 0 : -1)
  await nextTick()
  if (props.searchable) searchInput.value?.focus()
  else listEl.value?.focus()
  scrollActiveIntoView()
}

function closePanel(returnFocus = true) {
  if (!open.value) return
  open.value = false
  if (returnFocus) trigger.value?.focus()
}

function toggle() {
  open.value ? closePanel() : openPanel()
}

function choose(option) {
  emit('update:modelValue', option.value)
  emit('change', option.value)
  closePanel()
}

function scrollActiveIntoView() {
  nextTick(() => {
    const el = listEl.value?.querySelector(`#${optionId(activeIndex.value)}`)
    el?.scrollIntoView({ block: 'nearest' })
  })
}

function move(delta) {
  const n = filtered.value.length
  if (!n) return
  activeIndex.value = (activeIndex.value + delta + n) % n
  scrollActiveIntoView()
}

function onTriggerKeydown(e) {
  if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
    e.preventDefault()
    openPanel()
  }
}

function onPanelKeydown(e) {
  switch (e.key) {
    case 'ArrowDown': e.preventDefault(); move(1); break
    case 'ArrowUp': e.preventDefault(); move(-1); break
    case 'Home': e.preventDefault(); activeIndex.value = 0; scrollActiveIntoView(); break
    case 'End': e.preventDefault(); activeIndex.value = filtered.value.length - 1; scrollActiveIntoView(); break
    case 'Enter':
      e.preventDefault()
      if (filtered.value[activeIndex.value]) choose(filtered.value[activeIndex.value])
      break
    case 'Escape': e.preventDefault(); e.stopPropagation(); closePanel(); break
    case 'Tab': closePanel(false); break
  }
}

function onDocPointer(e) {
  if (open.value && root.value && !root.value.contains(e.target)) closePanel(false)
}

onMounted(() => document.addEventListener('pointerdown', onDocPointer))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocPointer))
</script>

<template>
  <div ref="root" class="ss" :class="{ 'is-open': open, 'is-disabled': disabled || loading }">
    <button
      :id="id"
      ref="trigger"
      type="button"
      class="ss-trigger"
      :disabled="disabled || loading"
      :aria-label="ariaLabel"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="`${uid}-list`"
      @click="toggle"
      @keydown="onTriggerKeydown"
    >
      <span v-if="$slots.icon" class="ss-icon"><slot name="icon" /></span>
      <span class="ss-value" :class="{ placeholder: !selected }">
        <template v-if="loading">{{ loadingText }}</template>
        <template v-else-if="selected">
          {{ selected.label }}<small v-if="selected.hint"> · {{ selected.hint }}</small>
        </template>
        <template v-else>{{ placeholder }}</template>
      </span>
      <ChevronDown :size="16" class="ss-chevron" />
    </button>

    <Transition name="ss-pop">
      <div v-if="open" class="ss-panel" @keydown="onPanelKeydown">
        <label v-if="searchable" class="ss-search">
          <Search :size="15" />
          <input
            ref="searchInput"
            v-model="query"
            type="text"
            :placeholder="searchPlaceholder"
            role="combobox"
            aria-autocomplete="list"
            :aria-expanded="true"
            :aria-controls="`${uid}-list`"
            :aria-activedescendant="activeIndex >= 0 ? optionId(activeIndex) : undefined"
            autocomplete="off"
          />
        </label>
        <ul
          :id="`${uid}-list`"
          ref="listEl"
          class="ss-list"
          role="listbox"
          :tabindex="searchable ? undefined : -1"
          :aria-activedescendant="!searchable && activeIndex >= 0 ? optionId(activeIndex) : undefined"
        >
          <li
            v-for="(option, i) in filtered"
            :id="optionId(i)"
            :key="option.value"
            role="option"
            class="ss-option"
            :class="{ active: i === activeIndex, selected: selected && String(selected.value) === String(option.value) }"
            :aria-selected="!!selected && String(selected.value) === String(option.value)"
            @pointerenter="activeIndex = i"
            @click="choose(option)"
          >
            <span class="ss-option-text">
              <span>{{ option.label }}</span>
              <small v-if="option.hint">{{ option.hint }}</small>
            </span>
            <Check v-if="selected && String(selected.value) === String(option.value)" :size="15" />
          </li>
          <li v-if="!filtered.length" class="ss-empty">{{ emptyText }}</li>
        </ul>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.ss {
  --ss-surface: var(--c-surface, #FFFFFF);
  --ss-field: var(--c-bg, #F5F6F8);
  --ss-border: var(--c-border, #DFE3E8);
  --ss-text: var(--c-text, #1A2233);
  --ss-muted: var(--c-muted, #5C6B7A);
  /* secondary hint text (units, counts): darker than muted so it clears 4.5:1 on the field tint */
  --ss-hint: var(--c-text-2, #3D4657);
  --ss-hover: var(--c-surface-2, #EEF0F3);
  --ss-primary: #1F3B57;
  --ss-accent: #A35F1D;
  --ss-border-strong: var(--c-border-strong, #BAC5D0);
  --ss-shadow: 0 14px 36px rgba(26, 34, 51, .16);
  position: relative;
  width: 100%;
}
.ss-trigger {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-height: 42px;
  padding: 9px 12px;
  border: 1px solid var(--ss-border);
  border-radius: 7px;
  background: var(--ss-field);
  color: var(--ss-text);
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: border-color .15s ease, box-shadow .15s ease;
}
.ss-trigger:hover:not(:disabled) { border-color: var(--ss-border-strong); }
.ss-trigger:focus-visible, .ss.is-open .ss-trigger {
  outline: none;
  border-color: var(--ss-accent);
  box-shadow: 0 0 0 3px rgba(163, 95, 29, .18);
}
.ss-trigger:disabled { opacity: .6; cursor: not-allowed; }
.ss-icon { display: grid; place-items: center; color: var(--ss-muted); flex: none; }
.ss-value {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ss-value small { color: var(--ss-hint); font-size: 12px; }
.ss-value.placeholder { color: var(--ss-muted); font-weight: 400; }
.ss-chevron { flex: none; color: var(--ss-muted); transition: transform .15s ease; }
.ss.is-open .ss-chevron { transform: rotate(180deg); }

.ss-panel {
  position: absolute;
  z-index: 60;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  background: var(--ss-surface);
  border: 1px solid var(--ss-border);
  border-radius: 9px;
  box-shadow: var(--ss-shadow);
  overflow: hidden;
}
.ss-search {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border-bottom: 1px solid var(--ss-border);
  color: var(--ss-muted);
}
.ss-search input {
  flex: 1;
  min-width: 0;
  height: 42px;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--ss-text);
  font: inherit;
  font-size: 13px;
}
.ss-list {
  outline: none;
  max-height: 260px;
  overflow-y: auto;
  padding: 5px;
  margin: 0;
  list-style: none;
}
.ss-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 40px;
  padding: 8px 10px;
  border-radius: 6px;
  font-size: 13px;
  color: var(--ss-text);
  cursor: pointer;
}
.ss-option.active { background: var(--ss-hover); }
.ss-option.selected { color: var(--ss-primary); font-weight: 600; }
.ss-option svg { flex: none; color: var(--ss-accent); }
.ss-option-text { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.ss-option-text span { overflow-wrap: anywhere; }
.ss-option-text small { color: var(--ss-hint); font-size: 11px; font-weight: 400; }
.ss-empty {
  padding: 16px 10px;
  text-align: center;
  color: var(--ss-muted);
  font-size: 12.5px;
}

:root[data-theme="dark"] .ss {
  --ss-field: var(--c-surface-2);
  --ss-primary: #9CC3EA;
  --ss-accent: #E09A48;
  --ss-shadow: 0 14px 36px rgba(0, 0, 0, .45);
}

.ss-pop-enter-active, .ss-pop-leave-active { transition: opacity .12s ease, transform .12s ease; }
.ss-pop-enter-from, .ss-pop-leave-to { opacity: 0; transform: translateY(-4px); }

@media (max-width: 900px) {
  .ss-trigger { min-height: 44px; }
  .ss-option { min-height: 44px; }
  .ss-search input { height: 44px; }
  .ss-option-text small { font-size: 12px; }
}
@media (max-width: 760px) {
  .ss-trigger { font-size: 16px; }
  .ss-value small { font-size: 15px; }
  .ss-search input { font-size: 16px; }
  .ss-option { font-size: 16px; }
  .ss-option-text small { font-size: 13px; }
  .ss-empty { font-size: 15px; }
}
@media (max-width: 420px) {
  .ss-list { max-height: 220px; }
}
</style>
