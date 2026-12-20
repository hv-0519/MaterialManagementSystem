<script setup>
import { CheckCircle2, AlertTriangle, XCircle, X } from 'lucide-vue-next'
import { useToastHost } from '@/composables/useToast'

const { state, dismiss, pause, resume } = useToastHost()

const icons = { success: CheckCircle2, warning: AlertTriangle, error: XCircle }
const titles = { success: 'Success', warning: 'Warning', error: 'Error' }

// Pause only when the user actually moves the mouse onto a toast. `mouseenter`
// also fires when a toast slides in under a cursor that never moved; Chrome's
// synthetic hover updates report zero movement, so they are ignored here.
function onPointerMove(e, t) {
  if (e.pointerType !== 'mouse' || t.paused) return
  if (e.movementX === 0 && e.movementY === 0) return
  pause(t.id)
}
function onPointerLeave(e, t) {
  if (e.pointerType === 'mouse') resume(t.id)
}

// Tap anywhere on the toast dismisses it on touch/pen. Mouse clicks don't,
// so desktop users can still select the message text.
let lastPointerType = 'mouse'
function onPointerDown(e) {
  lastPointerType = e.pointerType
}
function onToastClick(t) {
  if (lastPointerType === 'touch' || lastPointerType === 'pen') dismiss(t.id)
}
</script>

<template>
  <!-- Polite region for success/warning; errors use role="alert" on the toast itself -->
  <section class="toast-host" aria-live="polite" aria-label="Notifications">
    <TransitionGroup name="toast" tag="ol" class="toast-list">
      <li
        v-for="t in state.items"
        :key="t.id"
        class="toast"
        :class="[`toast--${t.type}`, { 'is-paused': t.paused }]"
        :role="t.type === 'error' ? 'alert' : 'status'"
        :style="{ '--toast-duration': `${t.duration}ms` }"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove($event, t)"
        @pointerleave="onPointerLeave($event, t)"
        @click="onToastClick(t)"
        @focusin="pause(t.id)"
        @focusout="resume(t.id)"
      >
        <span class="toast-icon" aria-hidden="true">
          <component :is="icons[t.type]" :size="18" :stroke-width="2.2" />
        </span>
        <div class="toast-body">
          <strong class="toast-title">{{ t.title || titles[t.type] }}</strong>
          <p class="toast-msg">{{ t.message }}</p>
          <span class="toast-hint">Tap to dismiss</span>
        </div>
        <button type="button" class="toast-close" aria-label="Dismiss notification" @click.stop="dismiss(t.id)">
          <X :size="16" />
        </button>
        <!-- Live countdown: shrinks from full to empty over the toast's lifetime -->
        <span class="toast-progress" aria-hidden="true"><span class="toast-progress-bar" /></span>
      </li>
    </TransitionGroup>
  </section>
</template>

<style scoped>
.toast-host {
  --to-surface: #FFFFFF;
  --to-border: #DFE3E8;
  --to-text: #1A2233;
  --to-muted: #5C6B7A;
  --to-track: #EEF0F3;
  --to-shadow: 0 12px 32px rgba(26, 34, 51, .16), 0 2px 6px rgba(26, 34, 51, .08);
  --to-success: #176B45;
  --to-success-bg: #E7F4ED;
  --to-warning: #A7651F;
  --to-warning-bg: #FBF0E2;
  --to-error: #B42318;
  --to-error-bg: #F8EAE8;
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 2000;
  width: min(380px, calc(100vw - 40px));
  pointer-events: none;
}
:root[data-theme="dark"] .toast-host {
  --to-surface: #1B2633;
  --to-border: #344354;
  --to-text: #EDF2F8;
  --to-muted: #A9B6C6;
  --to-track: #2A3848;
  --to-shadow: 0 12px 32px rgba(0, 0, 0, .5), 0 2px 6px rgba(0, 0, 0, .3);
  --to-success: #6FDCA3;
  --to-success-bg: #173A2D;
  --to-warning: #F3BD68;
  --to-warning-bg: #3F3020;
  --to-error: #FF9A94;
  --to-error-bg: #3D2329;
}
.toast-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.toast {
  --tone: var(--to-success);
  --tone-bg: var(--to-success-bg);
  position: relative;
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: start;
  gap: 12px;
  padding: 14px 12px 16px 14px;
  overflow: hidden;
  border: 1px solid var(--to-border);
  border-left: 4px solid var(--tone);
  border-radius: 10px;
  background: var(--to-surface);
  color: var(--to-text);
  box-shadow: var(--to-shadow);
  pointer-events: auto;
}
.toast--warning { --tone: var(--to-warning); --tone-bg: var(--to-warning-bg); }
.toast--error { --tone: var(--to-error); --tone-bg: var(--to-error-bg); }
.toast-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--tone-bg);
  color: var(--tone);
}
.toast-body { min-width: 0; padding-top: 1px; }
.toast-title {
  display: block;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.35;
}
.toast-msg {
  margin-top: 2px;
  color: var(--to-muted);
  font-size: 14px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.toast-hint { display: none; }
/* Touch devices: the whole toast is the dismiss target, so say so */
@media (hover: none) and (pointer: coarse) {
  .toast { cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .toast-hint {
    display: block;
    margin-top: 4px;
    color: var(--to-muted);
    font-size: 12px;
    font-weight: 600;
  }
}
.toast-close {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  margin: -4px -2px 0 0;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--to-muted);
  cursor: pointer;
}
.toast-close:hover { background: var(--to-track); color: var(--to-text); }
.toast-progress {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 4px;
  background: var(--to-track);
}
.toast-progress-bar {
  display: block;
  height: 100%;
  background: var(--tone);
  transform-origin: left center;
  animation: toast-countdown var(--toast-duration, 4000ms) linear forwards;
}
.toast.is-paused .toast-progress-bar { animation-play-state: paused; }
@keyframes toast-countdown {
  from { transform: scaleX(1); }
  to { transform: scaleX(0); }
}

.toast-enter-active { transition: opacity .22s ease, transform .22s cubic-bezier(.22, .61, .36, 1); }
.toast-leave-active { transition: opacity .16s ease, transform .16s ease; position: absolute; width: 100%; }
.toast-enter-from { opacity: 0; transform: translateX(24px); }
.toast-leave-to { opacity: 0; transform: translateX(16px); }
.toast-move { transition: transform .2s ease; }

/* The countdown bar carries information (time left), so keep it under reduced motion;
   only the slide-in/out is dropped. Overrides the global reduced-motion reset. */
@media (prefers-reduced-motion: reduce) {
  .toast-progress-bar { animation-duration: var(--toast-duration, 4000ms) !important; }
  .toast-enter-active, .toast-leave-active, .toast-move { transition: opacity .01ms !important; }
}

@media (max-width: 760px) {
  .toast-host {
    right: 12px;
    bottom: 12px;
    width: min(340px, calc(100vw - 56px));
  }
  .toast-title { font-size: 15px; }
  .toast-msg { font-size: 15px; }
  .toast-close { width: 44px; height: 44px; margin: -10px -8px -6px 0; }
}

/* Phones: stack at the top (below the sticky header) so toasts never cover
   bottom action buttons such as "Record receipt". Placement only. */
@media (max-width: 480px) {
  .toast-host {
    top: calc(var(--header-h, 60px) + 8px + env(safe-area-inset-top, 0px));
    bottom: auto;
  }
  .toast-list { flex-direction: column-reverse; } /* newest nearest the top edge */
  .toast-enter-from { transform: translateY(-16px); }
  .toast-leave-to { transform: translateY(-10px); }
}
</style>
