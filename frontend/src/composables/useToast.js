import { reactive } from 'vue'

// Shared toast queue. One <ToastHost> (mounted in App.vue) renders it;
// any view calls useToast() and then toast.success / .warning / .error.
const DEFAULT_DURATION = 4000
const MAX_VISIBLE = 2 // older toasts are dropped when a new one would exceed this

const state = reactive({ items: [] })
let nextId = 1
const timers = new Map() // id -> { timeout, startedAt, remaining }

function startTimer(id, ms) {
  const t = { remaining: ms, startedAt: Date.now(), timeout: setTimeout(() => dismiss(id), ms) }
  timers.set(id, t)
}

function dismiss(id) {
  const t = timers.get(id)
  if (t) clearTimeout(t.timeout)
  timers.delete(id)
  const i = state.items.findIndex(x => x.id === id)
  if (i !== -1) state.items.splice(i, 1)
}

// Hover/focus pauses the countdown (WCAG 2.2.1: users can extend timed content)
function pause(id) {
  const t = timers.get(id)
  const item = state.items.find(x => x.id === id)
  if (!t || !item || item.paused) return
  clearTimeout(t.timeout)
  t.remaining -= Date.now() - t.startedAt
  item.paused = true
}

function resume(id) {
  const t = timers.get(id)
  const item = state.items.find(x => x.id === id)
  if (!t || !item || !item.paused) return
  item.paused = false
  t.startedAt = Date.now()
  t.timeout = setTimeout(() => dismiss(id), Math.max(t.remaining, 0))
}

function push(type, message, { duration = DEFAULT_DURATION, title } = {}) {
  const id = nextId++
  state.items.push({ id, type, message, title, duration, paused: false })
  while (state.items.length > MAX_VISIBLE) dismiss(state.items[0].id)
  startTimer(id, duration)
  return id
}

const toast = {
  success: (message, opts) => push('success', message, opts),
  warning: (message, opts) => push('warning', message, opts),
  error: (message, opts) => push('error', message, opts),
  dismiss,
}

export function useToast() {
  return toast
}

// Internal API for ToastHost only
export function useToastHost() {
  return { state, dismiss, pause, resume }
}
