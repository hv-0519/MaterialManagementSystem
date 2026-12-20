import { reactive } from 'vue'

// Styled replacement for the browser's native confirmation popup.
// One <ConfirmDialogHost> (mounted in App.vue) renders it; any view does:
//
//   const { askConfirmation } = useConfirmDialog()
//   if (!(await askConfirmation({ title, message, acceptLabel }))) return
//
// Resolves true when the user accepts, false on Cancel / Escape / backdrop click.
const state = reactive({
  open: false,
  title: '',
  message: '',
  acceptLabel: 'Continue',
  cancelLabel: 'Cancel',
  tone: 'primary', // 'primary' | 'danger'
})
let resolver = null

function askConfirmation({ title = 'Are you sure?', message = '', acceptLabel = 'Continue', cancelLabel = 'Cancel', tone = 'primary' } = {}) {
  // A second request while one is open cancels the first, so no promise is left hanging
  if (resolver) resolver(false)
  Object.assign(state, { open: true, title, message, acceptLabel, cancelLabel, tone })
  return new Promise(resolve => { resolver = resolve })
}

function settle(result) {
  state.open = false
  const r = resolver
  resolver = null
  if (r) r(result)
}

export function useConfirmDialog() {
  return { askConfirmation }
}

// Internal API for ConfirmDialogHost only
export function useConfirmDialogHost() {
  return { state, settle }
}
