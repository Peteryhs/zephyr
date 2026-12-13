import { changedSubtree } from './dom-changes.js'
import { KEYBINDS_AREA, PALETTE_AREA } from '@hermes/plugin-sdk'

// ══ §9d WIDE HOVER-TO-REVEAL SIDEBAR (Arclike, >= 1024px wide breakpoint) ══
// Opt-in wide desktop floating card. Uses Portal breakpoints (>= 1024px) when a
// unique sessions sidebar column is present, never intercepts native sidebar toggle
// clicks, and falls back to native sidebar reveal on narrow/medium viewports.

const ARC_KEY = 'zephyr.arc.v1'
const WIDE_BP = 1024

const ICON_PIN =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>'
const ICON_FLOAT =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><rect x="6" y="7" width="5" height="10" rx="1.5"/></svg>'

export function createWideSidebarController({ ctx, chromeOn, onLayoutChange, isDisposed }) {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return {
      isFloating: () => false,
      toggle: () => {},
      sync: () => {},
      dispose: () => {},
    }
  }

  const root = document.documentElement
  if (!root.dataset) root.dataset = {}

  let arc = (() => {
    try { return localStorage.getItem(ARC_KEY) !== '0' } catch { return true }
  })()
  let open = false
  let closeTimer = 0
  let syncQueued = 0

  document.querySelectorAll?.('#zf-arc-hot, #zf-rail-hot, #zf-mode-btn')?.forEach?.(el => el.remove?.())

  const modeBtn = document.createElement('button')
  modeBtn.type = 'button'
  modeBtn.id = 'zf-mode-btn'
  modeBtn.className = 'zf-mode-btn'
  modeBtn.setAttribute('aria-label', 'Toggle floating sidebar')

  const hot = document.createElement('div')
  hot.id = 'zf-arc-hot'
  hot.setAttribute('aria-hidden', 'true')
  document.body?.appendChild?.(hot)

  const findSessionsColumn = () => {
    // Portal: uniquely identified sessions pane in layout tree.
    const portalCols = Array.from(document.querySelectorAll?.("[data-tree-group][data-zone-pane='sessions']") || [])
      .filter(el => el.getClientRects?.().length)
    if (portalCols.length === 1) return portalCols[0]

    // Classic fallback: unique sidebar split child.
    const side = document.querySelector?.("[data-slot='sidebar']")
    let node = side
    while (node && node.parentElement && !node.parentElement.hasAttribute?.('data-tree-split')) {
      node = node.parentElement
    }
    return node && node.parentElement ? node : null
  }

  const sidebarSideOf = rect => {
    if (!rect.width) return 'left'
    const mid = rect.left + rect.width / 2
    return mid > (window.innerWidth || 1280) / 2 ? 'right' : 'left'
  }

  const paintModeBtn = (eligible, side) => {
    const show = root.dataset.shell !== 'portal' && eligible && chromeOn.get() && !root.hasAttribute?.('data-zf-settings')
    modeBtn.style.display = show ? 'inline-grid' : 'none'
    // Replacing an unchanged Classic icon would trigger our own observer.
    if (modeBtn.getAttribute?.('aria-pressed') !== String(arc)) modeBtn.innerHTML = arc ? ICON_PIN : ICON_FLOAT
    const label = arc ? 'Pin sidebar' : 'Float sidebar'
    modeBtn.title = label
    modeBtn.setAttribute('aria-label', label)
    modeBtn.setAttribute('aria-pressed', arc ? 'true' : 'false')
    if (modeBtn.dataset) modeBtn.dataset.side = side
  }

  const morph = fn => {
    const update = () => {
      fn()
      onLayoutChange?.()
    }
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    if (document.hidden || !document.startViewTransition || reduced) {
      update()
      return
    }
    const col = findSessionsColumn()
    if (col) col.style.viewTransitionName = 'zf-side'
    root.dataset.zfMorph = '1'
    let ran = false
    const once = () => { if (!ran) { ran = true; update() } }
    const t = document.startViewTransition(once)
    setTimeout(once, 350)
    t.finished.finally(() => {
      if (col) col.style.viewTransitionName = ''
      delete root.dataset.zfMorph
      window.dispatchEvent?.(new Event('zf-morph-end'))
    })
  }

  const clearAttrs = col => {
    delete root.dataset.zfArc
    delete root.dataset.zfArcOpen
    delete root.dataset.zfArcSide
    delete root.dataset.zfArcReady
    root.style?.removeProperty?.('--zf-arc-w')
    hot.style.display = 'none'
    if (col) col.removeAttribute?.('data-zf-arc-col')
    document.querySelectorAll?.('[data-zf-arc-col]')?.forEach?.(el => el.removeAttribute?.('data-zf-arc-col'))
  }

  const sync = () => {
    if (isDisposed()) return
    const col = findSessionsColumn()
    if (col !== observedColumn) {
      sizeObs?.disconnect()
      observedColumn = col
      if (col) sizeObs?.observe(col)
    }
    const eligible = Boolean(col) && (window.innerWidth || 0) >= WIDE_BP && chromeOn.get()
    if (!eligible) {
      clearTimeout(closeTimer)
      closeTimer = 0
      open = false
      clearAttrs(col)
      paintModeBtn(false, 'left')
      return
    }

    const rect = col.getBoundingClientRect()
    const side = sidebarSideOf(rect)
    const measuredW = Math.round(rect.width)
    if (measuredW >= 180 && measuredW <= 420) {
      root.style?.setProperty?.('--zf-arc-w', `${measuredW}px`)
    }
    root.dataset.zfArcSide = side
    root.dataset.zfArcReady = '1'

    document.querySelectorAll?.('[data-zf-arc-col]')?.forEach?.(el => {
      if (el !== col) el.removeAttribute?.('data-zf-arc-col')
    })
    if (!col.hasAttribute?.('data-zf-arc-col')) col.setAttribute?.('data-zf-arc-col', '1')

    // Classic keeps its header control. Portal exposes this action via the
    // palette, keybindings and Zephyr settings, without an extra floating icon.
    if (root.dataset.shell === 'portal') {
      modeBtn.remove?.()
    } else {
      const hostHeader = col.querySelector?.("[data-slot='sidebar-header'], [data-slot='panel-header'], [role='tablist']")
      const targetParent = hostHeader || col
      if (modeBtn.parentElement !== targetParent) targetParent.appendChild?.(modeBtn)
    }

    if (arc) {
      root.dataset.zfArc = '1'
      if (open) root.dataset.zfArcOpen = '1'
      else delete root.dataset.zfArcOpen
      hot.style.display = open ? 'none' : 'block'
    } else {
      delete root.dataset.zfArc
      delete root.dataset.zfArcOpen
      hot.style.display = 'none'
    }
    paintModeBtn(true, side)
  }

  const setOpen = (next, instant = false) => {
    clearTimeout(closeTimer)
    closeTimer = 0
    if (open === next) return
    open = next
    const col = findSessionsColumn()
    if (open) root.dataset.zfArcOpen = '1'
    else delete root.dataset.zfArcOpen
    hot.style.display = arc && !open ? 'block' : 'none'
    if (instant && col) {
      col.style.transition = 'none'
      requestAnimationFrame(() => { col.style.transition = '' })
    }
  }

  const setArc = next => {
    arc = Boolean(next)
    try { localStorage.setItem(ARC_KEY, arc ? '1' : '0') } catch {}
    setOpen(false, true)
    sync()
  }

  const toggle = () => {
    if ((window.innerWidth || 0) < WIDE_BP || !chromeOn.get() || !findSessionsColumn()) return
    if (arc) morph(() => setArc(false))
    else morph(() => { setArc(true); setOpen(true, true) })
  }

  modeBtn.addEventListener('click', e => {
    e.stopPropagation()
    e.preventDefault()
    toggle()
  })

  const scheduleClose = () => {
    clearTimeout(closeTimer)
    closeTimer = setTimeout(() => {
      closeTimer = 0
      if (!arc || !open) return
      const col = findSessionsColumn()
      const active = document.activeElement
      if (col && active && col.contains?.(active)) return
      if (document.querySelector?.("[data-radix-popper-content-wrapper], [role='menu'], [role='listbox'], [role='dialog']")) return
      setOpen(false)
    }, 220)
  }

  const onHotEnter = () => { if (arc && (window.innerWidth || 0) >= WIDE_BP && chromeOn.get()) setOpen(true) }
  const onPointerMove = e => {
    if (!arc || !open || isDisposed()) return
    const t = e.target
    if (t && typeof t.closest === 'function') {
      if (t.closest("[data-zf-arc-col], #zf-arc-hot, #zf-mode-btn, [data-radix-popper-content-wrapper], [role='menu'], [role='listbox'], [role='dialog']")) {
        clearTimeout(closeTimer)
        closeTimer = 0
        return
      }
    }
    scheduleClose()
  }
  const onFocusIn = e => {
    if (!arc || !chromeOn.get() || (window.innerWidth || 0) < WIDE_BP) return
    const col = findSessionsColumn()
    if (col && e.target && col.contains?.(e.target)) {
      clearTimeout(closeTimer)
      setOpen(true)
    }
  }
  const onKeyDown = e => {
    if (e.key === 'Escape' && arc && open && !document.querySelector?.("[role='dialog'], [role='menu']")) {
      setOpen(false)
    }
  }
  const queueSync = () => {
    if (isDisposed() || syncQueued) return
    syncQueued = setTimeout(() => { syncQueued = 0; sync() }, 48)
  }

  hot.addEventListener?.('pointerenter', onHotEnter)
  hot.addEventListener?.('click', onHotEnter)
  document.addEventListener?.('pointermove', onPointerMove, { passive: true })
  document.addEventListener?.('focusin', onFocusIn)
  document.addEventListener?.('keydown', onKeyDown)
  window.addEventListener?.('resize', queueSync)

  let observedColumn = null
  const sizeObs = typeof ResizeObserver === 'function' ? new ResizeObserver(queueSync) : null
  let domObs = null
  if (typeof MutationObserver === 'function' && document.body) {
    const layout = "[data-tree-split], [data-tree-group], [data-slot='sidebar'], [data-slot='sidebar-header'], [data-slot='panel-header'], [role='tablist'], #zf-mode-btn"
    domObs = new MutationObserver(records => {
      if (!syncQueued && records.some(r => r.type === 'attributes' || changedSubtree(r, layout))) queueSync()
    })
    domObs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-zone-pane', 'data-pane-hidden'] })
  }
  const chromeUnsub = chromeOn.subscribe?.(queueSync)

  if (typeof KEYBINDS_AREA === 'string') {
    ctx.register({
      id: 'keybind.floatingSidebar',
      area: KEYBINDS_AREA,
      data: {
        id: 'zephyr.toggleFloatingSidebar',
        category: 'view',
        defaults: [],
        label: 'Toggle Zephyr floating sidebar',
        run: toggle,
      },
    })
  }

  if (typeof PALETTE_AREA === 'string') {
    ctx.register({
      id: 'palette.floatingSidebar',
      area: PALETTE_AREA,
      data: {
        id: 'zephyr.toggleFloatingSidebar',
        action: 'zephyr.toggleFloatingSidebar',
        label: 'Pin / Float Wide Sidebar',
        keywords: ['sidebar', 'float', 'pin', 'zephyr'],
        run: toggle,
      },
    })
  }

  sync()

  const dispose = () => {
    clearTimeout(closeTimer)
    clearTimeout(syncQueued)
    closeTimer = 0
    syncQueued = 0
    chromeUnsub?.()
    domObs?.disconnect?.()
    sizeObs?.disconnect()
    observedColumn = null
    hot.removeEventListener?.('pointerenter', onHotEnter)
    hot.removeEventListener?.('click', onHotEnter)
    document.removeEventListener?.('pointermove', onPointerMove)
    document.removeEventListener?.('focusin', onFocusIn)
    document.removeEventListener?.('keydown', onKeyDown)
    window.removeEventListener?.('resize', queueSync)
    hot.remove?.()
    modeBtn.remove?.()
    clearAttrs(findSessionsColumn())
  }

  return {
    isFloating: () => arc,
    toggle,
    setArc,
    sync,
    dispose,
  }
}
