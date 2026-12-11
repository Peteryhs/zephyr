import { KEYBINDS_AREA, PALETTE_AREA } from '@hermes/plugin-sdk'

// ══ §9c FOCUS / READING MODE ═════════════════════════════════════════════════
// Transient per-window focus toggle. Uses an unassigned rebindable keybind
// (defaults: []) instead of claiming Cmd/Ctrl+. (Hermes's nav.commandCenter).

export function createFocusModeController({ ctx, atom, onToggleChange, isDisposed }) {
  const focusMode = atom(false)

  const applyDom = on => {
    if (typeof document === 'undefined' || !document.documentElement) return
    if (!document.documentElement.dataset) document.documentElement.dataset = {}
    if (on) document.documentElement.dataset.zfFocus = 'on'
    else delete document.documentElement.dataset.zfFocus
  }

  let focusPill = null
  if (typeof document !== 'undefined' && document.body) {
    document.getElementById?.('zf-focus-pill')?.remove?.()
    focusPill = document.createElement('button')
    focusPill.type = 'button'
    focusPill.id = 'zf-focus-pill'
    focusPill.textContent = 'Exit focus'
    focusPill.setAttribute('aria-label', 'Exit focus mode')
    focusPill.addEventListener?.('click', () => setFocus(false))
    document.body.appendChild(focusPill)
  }

  const setFocus = on => {
    if (isDisposed()) return
    const next = Boolean(on)
    if (next === focusMode.get()) return
    focusMode.set(next)
    applyDom(next)
    onToggleChange?.(next)
  }

  const toggleFocus = () => setFocus(!focusMode.get())

  const hasBlockingLayer = () => {
    if (typeof document === 'undefined') return true
    if (document.querySelector?.("[data-slot='dialog-content'][data-state='open'], [data-slot='alert-dialog-content'][data-state='open'], [role='dialog'], [role='alertdialog'], [role='menu'], [data-radix-popper-content-wrapper]")) {
      return true
    }
    const active = document.activeElement
    if (active && typeof active.matches === 'function') {
      if (active.matches("input, textarea, select, [contenteditable='true']")) return true
    }
    return false
  }

  const onEscape = event => {
    if (isDisposed() || !focusMode.get()) return
    if (event.key !== 'Escape' || event.metaKey || event.ctrlKey || event.altKey) return
    if (hasBlockingLayer()) return
    setFocus(false)
  }
  if (typeof document !== 'undefined') {
    document.addEventListener?.('keydown', onEscape)
  }

  if (typeof KEYBINDS_AREA === 'string') {
    ctx.register({
      id: 'keybind.focusMode',
      area: KEYBINDS_AREA,
      data: {
        id: 'zephyr.focusMode',
        category: 'view',
        defaults: [],
        label: 'Toggle Zephyr focus mode',
        run: toggleFocus,
      },
    })
  }

  if (typeof PALETTE_AREA === 'string') {
    ctx.register({
      id: 'palette.focusMode',
      area: PALETTE_AREA,
      data: {
        id: 'zephyr.focusMode',
        action: 'zephyr.focusMode',
        label: 'Toggle Focus / Reading Mode',
        keywords: ['focus', 'reading', 'zen', 'distraction', 'zephyr'],
        run: toggleFocus,
      },
    })
  }

  applyDom(false)

  const dispose = () => {
    if (typeof document !== 'undefined') {
      document.removeEventListener('keydown', onEscape)
      if (document.documentElement?.dataset) delete document.documentElement.dataset.zfFocus
    }
    focusPill?.remove()
    focusPill = null
  }

  return { focusMode, setFocus, toggleFocus, dispose }
}
