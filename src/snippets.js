import { useEffect, useState } from 'react'
import { jsx, jsxs, Fragment } from 'react/jsx-runtime'
import { Button, Codicon, CopyButton, PALETTE_AREA, host, useValue } from '@hermes/plugin-sdk'
import { createSnippetPicker, PICKER_CSS } from './snippet-picker.js'
import { createTemplateStore } from './templates.js'
import { STORE_KEYS, TONES } from './constants.js'
import { dedupePins, normalizePinEntry, sanitizeShelf, snippetLegacyId } from './storage.js'

// ══ §8b SNIPPET CARDS, PANE, DRAWER & SHELF ═════════════════════════════════

export const SNIPPET_CSS = [
  PICKER_CSS,
  '.zf-snip { position: relative; display: flex; flex-direction: column; gap: 0.2rem; max-width: 34rem; margin: 0.5rem 0;',
  '  padding: 0.55rem 0.85rem 0.65rem; border-radius: var(--zf-radius, 12px);',
  '  background: var(--zf-side-card, var(--ui-widget-surface-background, rgba(20, 22, 28, 0.55)));',
  '  border: 1px solid var(--zf-edge, var(--ui-border, rgba(255,255,255,0.08))); }',
  '.zf-snip-head { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; min-height: 1.25rem; }',
  '.zf-snip-title { font-size: 0.65rem; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase;',
  '  color: var(--zf-ink-3, var(--ui-text-tertiary)); min-width: 0; overflow-wrap: anywhere; }',
  '.zf-snip[data-tone="accent"] .zf-snip-title { color: var(--zf-accent, var(--ui-accent, #9dc4e8)); }',
  '.zf-snip-actions { display: inline-flex; align-items: center; gap: 0.25rem; opacity: 0.35; transition: opacity 120ms ease; flex-shrink: 0; }',
  '.zf-snip:hover .zf-snip-actions, .zf-snip:focus-within .zf-snip-actions { opacity: 1; }',
  '@media (hover: none), (pointer: coarse) { .zf-snip-actions { opacity: 1; } }',
  '.zf-snip-act { position: relative; border: 0; background: transparent; color: var(--zf-ink-2, var(--ui-text-secondary));',
  '  cursor: pointer; width: 1.45rem; height: 1.45rem; border-radius: 6px; display: inline-grid; place-items: center; }',
  '.zf-snip-act:hover, .zf-snip-act:focus-visible { background: var(--zf-hover, rgba(255,255,255,0.08)); color: var(--zf-ink-0, var(--ui-text-primary)); }',
  '.zf-snip-act[data-on] { color: var(--zf-accent, var(--ui-accent, #9dc4e8)); }',
  '.zf-snip-value { font-size: 1.05rem; font-weight: 600; line-height: 1.35; color: var(--zf-ink-0, var(--ui-text-primary)); overflow-wrap: anywhere; white-space: pre-wrap; }',
  '.zf-snip-note { font-size: 0.78rem; color: var(--zf-ink-2, var(--ui-text-secondary)); overflow-wrap: anywhere; }',
  '.zf-snip-source { font-size: 0.68rem; color: var(--zf-ink-3, var(--ui-text-tertiary)); overflow-wrap: anywhere; }',
  // Preview drawer
  '#zephyr-snip-drawer { position: fixed; right: 16px; top: 48px; bottom: 16px; width: min(24rem, calc(100vw - 32px)); z-index: 80;',
  '  display: flex; flex-direction: column; gap: 0.75rem; padding: 1rem; border-radius: var(--zf-radius-lg, 16px);',
  '  background: var(--zf-glass-strong, var(--ui-popover-background, #14161e)); color: var(--zf-ink-0, var(--ui-text-primary));',
  '  border: 1px solid var(--zf-edge-strong, rgba(255,255,255,0.14)); box-shadow: 0 20px 50px rgba(0,0,0,0.45); overflow: hidden; }',
  '#zephyr-snip-drawer .zf-dw-body { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 0.5rem; }',
  '#zephyr-snip-drawer .zf-dw-foot { display: flex; align-items: center; flex-wrap: wrap; gap: 0.4rem; padding-top: 0.5rem; border-top: 1px solid var(--zf-edge, rgba(255,255,255,0.1)); }',
  '#zephyr-snip-drawer .zf-dw-btn { padding: 0.35rem 0.75rem; border-radius: 8px; border: 1px solid var(--zf-edge, rgba(255,255,255,0.14)); background: transparent; color: inherit; cursor: pointer; font-size: 0.78rem; }',
  '#zephyr-snip-drawer .zf-dw-primary { background: color-mix(in srgb, var(--zf-accent, #9dc4e8) 22%, transparent); }',
  // In-flow shelf rows
  '.zf-shelf { display: flex; flex-wrap: wrap; align-items: stretch; gap: 0.45rem; width: 100%; }',
  '.zf-tile { position: relative; box-sizing: border-box; display: flex; align-items: center; justify-content: space-between; gap: 0.45rem; min-width: 5.5rem; max-width: 100%;',
  '  padding: 0.45rem 0.65rem; border-radius: var(--zf-radius, 12px);',
  '  background: var(--zf-side-card, var(--ui-widget-surface-background, rgba(20,22,28,0.6)));',
  '  border: 1px solid var(--zf-edge, var(--ui-border, rgba(255,255,255,0.1))); color: var(--zf-ink-0, var(--ui-text-primary)); }',
  '.zf-tile-btn { all: unset; box-sizing: border-box; flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 0.1rem; cursor: pointer; }',
  '.zf-tile-btn:focus-visible { outline: 2px solid var(--zf-accent, #9dc4e8); border-radius: 6px; }',
  '.zf-tile-k { font-size: 0.62rem; text-transform: uppercase; letter-spacing: 0.12em; color: var(--zf-ink-3, var(--ui-text-tertiary)); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
  '.zf-tile-v { font-size: 0.82rem; font-weight: 600; color: var(--zf-ink-0, var(--ui-text-primary)); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
  '.zf-tile-tools { display: inline-flex; align-items: center; gap: 0.15rem; opacity: 0; transition: opacity 120ms ease; flex-shrink: 0; }',
  '.zf-tile:hover .zf-tile-tools, .zf-tile:focus-within .zf-tile-tools { opacity: 1; }',
  '@media (hover: none), (pointer: coarse) { .zf-tile-tools { opacity: 1; } }',
  '.zf-tile-grip { width: 6px; align-self: stretch; cursor: ew-resize; border-radius: 3px; opacity: 0.25; }',
  '.zf-tile:hover .zf-tile-grip, .zf-tile-grip:focus-visible { opacity: 0.7; background: var(--zf-edge-strong, rgba(255,255,255,0.2)); }',
  '.zf-shelf[data-drag-over="true"] { outline: 1px dashed var(--zf-accent, #9dc4e8); outline-offset: 2px; border-radius: var(--zf-radius, 12px); }',
  '.zf-tile[data-dragging="true"] { opacity: 0.45; }',
].join('\n')

export const ensureSnippetStyle = () => {
  if (typeof document === 'undefined' || !document.head) return
  let el = document.getElementById('zephyr-snippet-style')
  if (!el) {
    el = document.createElement('style')
    el.id = 'zephyr-snippet-style'
    document.head.appendChild(el)
  }
  if (el.textContent !== SNIPPET_CSS) el.textContent = SNIPPET_CSS
}

const SNIP_PIN = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>'
const SNIP_PIN_SOLID = SNIP_PIN.replace('fill="none"', 'fill="currentColor"')
const SNIP_ATTACH = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>'

const plainStr = v => (v == null ? '' : String(v))

export const formatSnippetBlock = entry => {
  const lines = []
  if (entry.title) lines.push(`**${entry.title}**`)
  if (entry.value) lines.push(entry.value)
  if (entry.note) lines.push(entry.note)
  if (entry.source) lines.push(`Source: ${entry.source}`)
  return lines.join('\n')
}

export const SNIPPET_DIRECTIVE_AREA = 'transcript.directives'
export const SHELF_SLOTS = ['above', 'below']
export const SHELF_MAX = 4

export const TYPED_STATUS_DEFS = {
  gateway: {
    key: 'gateway',
    label: 'Gateway',
    read: () => {
      const st = String(host?.state?.gateway?.get?.() || 'closed')
      return st === 'open' ? 'Connected' : st === 'connecting' ? 'Connecting' : 'Disconnected'
    },
    run: () => host?.navigate?.('/settings'),
  },
  model: {
    key: 'model',
    label: 'Model',
    read: () => {
      const m = host?.state?.model?.get?.()
      return typeof m === 'string' ? m : (m?.label || m?.id || 'Default')
    },
    run: () => host?.navigate?.('/settings'),
  },
  cwd: {
    key: 'cwd',
    label: 'Workspace',
    read: () => {
      const p = String(host?.state?.cwd?.get?.() || '')
      if (!p) return 'None'
      const parts = p.split(/[\\/]/).filter(Boolean)
      return parts[parts.length - 1] || p
    },
    run: () => host?.navigate?.('/settings'),
  },
  usage: {
    key: 'usage',
    label: 'Usage',
    read: () => {
      const u = host?.state?.focusedUsage?.get?.()
      if (!u || typeof u !== 'object') return '0 tokens'
      const total = Number(u.totalTokens ?? u.total ?? 0)
      return total >= 1000 ? `${(total / 1000).toFixed(1)}k tokens` : `${total} tokens`
    },
    run: () => host?.navigate?.('/settings'),
  },
  'zephyr-appearance': {
    key: 'zephyr-appearance',
    label: 'Zephyr',
    read: () => 'Appearance',
    run: () => host?.navigate?.('/settings/plugins/zephyr'),
  },
}

export const ZEPHYR_DND_MIME = 'application/x-zephyr-tile'
let activeDragPayload = null
export const getActiveDragPayload = () => activeDragPayload
export const setActiveDragPayload = p => { activeDragPayload = p }

export function SnippetCard({ attrs, sessionId, pins, onPin, onCopy, onAttach, onPreview, onGrab }) {
  const title = plainStr(attrs?.title)
  const value = plainStr(attrs?.value)
  const note = plainStr(attrs?.note)
  const source = plainStr(attrs?.source)
  const body = plainStr(attrs?.body)
  const tone = attrs?.tone === TONES.accent ? TONES.accent : TONES.plain
  const id = snippetLegacyId({ title, value, note })
  const entry = { id, title, value, note, source, tone, body }
  const savedPins = useValue(pins)
  const pinned = Array.isArray(savedPins) && savedPins.some(p => p.id === id)
  const copyText = [title, value, note].filter(Boolean).join('\n') || value
  const [feedback, setFeedback] = useState('')

  const act = (label, iconSvg, onClick, extra = {}) =>
    jsx('button', {
      type: 'button',
      className: 'zf-snip-act',
      'aria-label': label,
      title: label,
      onClick: e => { e.stopPropagation(); onClick(e) },
      ...extra,
      dangerouslySetInnerHTML: { __html: iconSvg },
    })

  return jsxs('div', {
    className: 'zf-snip',
    'data-tone': tone,
    draggable: true,
    onDragStart: e => {
      const payload = { kind: 'snip', entry }
      activeDragPayload = payload
      try {
        e.dataTransfer?.setData?.(ZEPHYR_DND_MIME, JSON.stringify(payload))
        e.dataTransfer?.setData?.('text/plain', formatSnippetBlock(entry))
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copyMove'
      } catch {}
    },
    onDragEnd: () => { activeDragPayload = null },
    onPointerDown: e => {
      if (e.target.closest?.('button')) return
      onGrab?.(e, entry)
    },
    children: [
      jsxs('div', {
        className: 'zf-snip-head',
        children: [
          title ? jsx('span', { className: 'zf-snip-title', children: title }) : jsx('span', {}),
          jsxs('div', {
            className: 'zf-snip-actions',
            children: [
              feedback ? jsx('span', { className: 'text-[0.65rem] text-muted-foreground mr-1', children: feedback }) : null,
              onPreview ? jsx('button', {
                type: 'button',
                className: 'zf-snip-act',
                'aria-label': 'Preview snippet',
                title: 'Preview',
                onClick: e => { e.stopPropagation(); onPreview(entry, e.currentTarget) },
                children: jsx(Codicon, { name: 'eye', size: '0.8rem' }),
              }) : null,
              jsx('button', {
                type: 'button',
                className: 'zf-snip-act',
                'aria-label': 'Copy snippet',
                title: 'Copy',
                onClick: e => { e.stopPropagation(); onCopy?.(copyText); setFeedback('Copied') },
                children: jsx(Codicon, { name: 'copy', size: '0.8rem' }),
              }),
              onAttach ? act('Attach to composer', SNIP_ATTACH, async () => {
                const ok = await onAttach(entry, sessionId || null)
                setFeedback(ok ? 'Attached' : 'Copied instead')
              }) : null,
              act(pinned ? 'Unpin' : 'Pin to Snippets', pinned ? SNIP_PIN_SOLID : SNIP_PIN,
                () => onPin?.(entry), pinned ? { 'data-on': '' } : {}),
            ],
          }),
        ],
      }),
      value ? jsx('div', { className: 'zf-snip-value', children: value }) : null,
      note ? jsx('div', { className: 'zf-snip-note', children: note }) : null,
      source ? jsx('div', { className: 'zf-snip-source', children: source }) : null,
    ],
  })
}

export function createSnippetsController({ ctx, atom, library, isDisposed }) {
  const initialPins = dedupePins(ctx.storage.get(STORE_KEYS.pins, []))
  const pins = atom(initialPins)
  const dockSessions = new WeakMap()
  const templates = createTemplateStore({ storage: ctx.storage, host, atom })
  // Plain pins and status tiles keep their existing storage. Only references
  // to private templates live in the connection/profile-specific shelf.
  const shelfKey = () => 'templateShelf.v1:' + templates.scope()
  const readShelf = () => {
    const result = sanitizeShelf(ctx.storage.get(STORE_KEYS.shelf, {}))
    const refs = ctx.storage.get(shelfKey(), [])
    for (const slot of SHELF_SLOTS) result[slot] = result[slot].filter(t => t.type !== 'template')
    if (Array.isArray(refs)) for (const ref of refs) {
      if (!SHELF_SLOTS.includes(ref?.slot) || !templates.items.get().some(t => t.id === ref.id)) continue
      const row = result[ref.slot]
      if (row.length < SHELF_MAX) row.splice(ref.index, 0, { type: 'template', id: ref.id, w: ref.w })
    }
    return sanitizeShelf(result)
  }
  const shelfState = atom(readShelf())
  const refreshShelf = templates.items.subscribe(() => shelfState.set(readShelf()))
  const attachFeedback = atom('')
  const previewState = atom({ open: false, entries: [], index: 0, returnFocusTo: null })

  const persistPins = next => {
    const clean = dedupePins(next)
    pins.set(clean)
    ctx.storage.set(STORE_KEYS.pins, clean)
  }

  const persistShelf = next => {
    const clean = sanitizeShelf(next)
    shelfState.set(clean)
    const refs = []
    const shared = {}
    for (const slot of SHELF_SLOTS) {
      shared[slot] = clean[slot].filter((item, index) => {
        if (item.type !== 'template') return true
        refs.push({ ...item, slot, index })
        return false
      })
    }
    ctx.storage.set(STORE_KEYS.shelf, shared)
    ctx.storage.set(shelfKey(), refs)
  }

  const pinSnip = entry => {
    const norm = normalizePinEntry(entry)
    if (!norm) return
    const cur = pins.get()
    if (cur.some(p => p.id === norm.id)) return
    persistPins([norm, ...cur])
  }

  const unpinSnip = id => persistPins(pins.get().filter(p => p.id !== id))
  const clearAllPins = () => persistPins([])

  const copyText = text => {
    try { void navigator.clipboard?.writeText?.(String(text || '')) } catch {}
  }

  const attachEntries = async (entries, targetSessionId = null) => {
    const list = (Array.isArray(entries) ? entries : [entries]).filter(Boolean)
    if (!list.length) return false
    const block = list.map(formatSnippetBlock).filter(Boolean).join('\n\n')
    const sid = targetSessionId || host?.state?.focusedStoredSessionId?.get?.() || host?.state?.focusedSessionId?.get?.() || null
    let inserted = false
    if (host?.composer?.insertText) {
      try {
        inserted = Boolean(await host.composer.insertText(sid, block, { mode: 'block' }))
      } catch {
        inserted = false
      }
    }
    if (!inserted) {
      copyText(block)
      attachFeedback.set('Composer unavailable — copied snippet to clipboard.')
      return false
    }
    attachFeedback.set('Attached to composer draft.')
    return true
  }

  // Shelf mutations (keep separate from pinned library)
  const shelfTileId = tile => tile.type === 'status' ? 'status:' + tile.key : tile.type + ':' + (tile.id || tile.entry?.id)

  const shelfAdd = (slot, rawTile, index = Infinity) => {
    if (!SHELF_SLOTS.includes(slot)) return
    const cur = shelfState.get()
    const next = { above: [...cur.above], below: [...cur.below] }
    const id = shelfTileId(rawTile)
    for (const s of SHELF_SLOTS) {
      next[s] = next[s].filter(t => shelfTileId(t) !== id)
    }
    if (next[slot].length >= SHELF_MAX) { attachFeedback.set('This shelf already has four tiles.'); return }
    const at = Math.max(0, Math.min(index, next[slot].length))
    next[slot].splice(at, 0, rawTile)
    persistShelf(next)
  }

  const shelfMove = (slot, fromIdx, toSlot, toIdx) => {
    if (!SHELF_SLOTS.includes(slot) || !SHELF_SLOTS.includes(toSlot)) return
    const cur = shelfState.get()
    const item = cur[slot]?.[fromIdx]
    if (!item) return
    if (toSlot !== slot && cur[toSlot].length >= SHELF_MAX) return
    const next = { above: [...cur.above], below: [...cur.below] }
    next[slot].splice(fromIdx, 1)
    const bounded = Math.max(0, Math.min(toIdx, next[toSlot].length))
    next[toSlot].splice(bounded, 0, item)
    persistShelf(next)
  }

  const shelfReorderStep = (slot, idx, delta) => shelfMove(slot, idx, slot, idx + delta)
  const shelfRemove = (slot, idx) => {
    if (!SHELF_SLOTS.includes(slot)) return
    const cur = shelfState.get()
    const next = { above: [...cur.above], below: [...cur.below] }
    next[slot].splice(idx, 1)
    persistShelf(next)
  }
  const shelfSetWidth = (slot, idx, widthPx) => {
    const cur = shelfState.get()
    const item = cur[slot]?.[idx]
    if (!item) return
    const next = { above: [...cur.above], below: [...cur.below] }
    if (widthPx == null) {
      const copy = { ...item }
      delete copy.w
      next[slot][idx] = copy
    } else {
      next[slot][idx] = { ...item, w: Math.max(84, Math.min(640, Math.round(widthPx))) }
    }
    persistShelf(next)
  }
  const shelfWidthStep = (slot, idx, delta) => {
    const cur = shelfState.get()
    const item = cur[slot]?.[idx]
    if (!item) return
    shelfSetWidth(slot, idx, (Number.isFinite(item.w) ? item.w : 180) + delta)
  }

  const readLegacyStatusPins = () => {
    const raw = ctx.storage.get(STORE_KEYS.statusPins, null)
    return Array.isArray(raw) ? raw.filter(p => p && typeof p.key === 'string') : []
  }
  const statusPins = atom(readLegacyStatusPins())
  const removeStatusPin = key => {
    const next = statusPins.get().filter(p => p.key !== key)
    statusPins.set(next)
    ctx.storage.set(STORE_KEYS.statusPins, next)
  }

  const readDragPayload = e => {
    const active = getActiveDragPayload()
    if (active) return active
    try {
      const raw = e?.dataTransfer?.getData?.(ZEPHYR_DND_MIME)
      if (raw) return JSON.parse(raw)
    } catch {}
    return null
  }

  const handleShelfDragOver = e => {
    const types = e?.dataTransfer?.types
    const hasMime = typeof types?.includes === 'function'
      ? types.includes(ZEPHYR_DND_MIME)
      : typeof types?.contains === 'function'
        ? types.contains(ZEPHYR_DND_MIME)
        : false
    const payload = getActiveDragPayload()
    if (!hasMime && !payload) return false
    e?.preventDefault?.()
    if (e?.dataTransfer) e.dataTransfer.dropEffect = payload?.kind === 'tile' ? 'move' : 'copy'
    return true
  }

  const handleShelfDrop = (e, targetSlot, targetIndex = Infinity) => {
    const payload = readDragPayload(e)
    if (!payload) return false
    e?.preventDefault?.()
    setActiveDragPayload(null)
    if (payload.kind === 'tile' && SHELF_SLOTS.includes(payload.fromSlot)) {
      shelfMove(payload.fromSlot, payload.fromIdx, targetSlot, targetIndex)
      return true
    }
    if (payload.kind === 'snip' && payload.entry) {
      shelfAdd(targetSlot, { type: 'snip', id: payload.entry.id, entry: payload.entry }, targetIndex)
      return true
    }
    if (payload.kind === 'status' && payload.key) {
      shelfAdd(targetSlot, { type: 'status', key: payload.key, label: payload.label || payload.key }, targetIndex)
      return true
    }
    return false
  }

  const handleTileDropOutside = (e, fromSlot, fromIdx) => {
    setActiveDragPayload(null)
    if (e?.dataTransfer?.dropEffect === 'none') {
      shelfRemove(fromSlot, fromIdx)
    }
  }

  let stopActiveResize = null
  const startGripResize = (e, slot, idx, tileEl) => {
    if (typeof window === 'undefined' && typeof document === 'undefined') return
    stopActiveResize?.()
    const startX = Number(e?.clientX)
    if (!Number.isFinite(startX)) return
    const rectW = tileEl?.getBoundingClientRect?.().width
    const curItem = shelfState.get()[slot]?.[idx]
    const baseW = Number.isFinite(rectW) && rectW > 0 ? rectW : (Number.isFinite(curItem?.w) ? curItem.w : 180)
    e?.preventDefault?.()
    const target = typeof window !== 'undefined' && window.addEventListener ? window : document
    const onMove = mv => {
      if (isDisposed()) { stopActiveResize?.(); return }
      const x = Number(mv?.clientX)
      if (!Number.isFinite(x)) return
      shelfSetWidth(slot, idx, baseW + (x - startX))
    }
    const onUp = () => stopActiveResize?.()
    stopActiveResize = () => {
      target.removeEventListener?.('pointermove', onMove)
      target.removeEventListener?.('mousemove', onMove)
      target.removeEventListener?.('pointerup', onUp)
      target.removeEventListener?.('mouseup', onUp)
      target.removeEventListener?.('pointercancel', onUp)
      stopActiveResize = null
    }
    target.addEventListener?.('pointermove', onMove)
    target.addEventListener?.('mousemove', onMove)
    target.addEventListener?.('pointerup', onUp)
    target.addEventListener?.('mouseup', onUp)
    target.addEventListener?.('pointercancel', onUp)
  }

  // Preview Drawer lifecycle with keyboard navigation & focus restoration
  let drawerEl = null
  const closeDrawer = () => {
    const st = previewState.get()
    if (!st.open) return
    const restoreTo = st.returnFocusTo
    previewState.set({ open: false, entries: [], index: 0, returnFocusTo: null })
    drawerEl?.remove?.()
    drawerEl = null
    if (restoreTo && restoreTo.isConnected && typeof restoreTo.focus === 'function') {
      try { restoreTo.focus() } catch {}
    }
  }

  const stepDrawer = delta => {
    const st = previewState.get()
    if (!st.open || st.entries.length <= 1) return
    const nextIdx = (st.index + delta + st.entries.length) % st.entries.length
    previewState.set({ ...st, index: nextIdx })
    renderDrawer()
  }

  const renderDrawer = () => {
    if (typeof document === 'undefined' || !document.body) return
    const st = previewState.get()
    if (!st.open || !st.entries.length) {
      drawerEl?.remove?.()
      drawerEl = null
      return
    }
    if (!drawerEl) {
      drawerEl = document.createElement('aside')
      drawerEl.id = 'zephyr-snip-drawer'
      drawerEl.setAttribute('role', 'dialog')
      drawerEl.setAttribute('aria-label', 'Snippet preview')
      document.body.appendChild(drawerEl)
    }
    const entry = st.entries[st.index] || st.entries[0]
    drawerEl.replaceChildren()

    const head = document.createElement('div')
    head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;'
    const title = document.createElement('div')
    title.style.cssText = 'font-weight:600;font-size:0.9rem;overflow-wrap:anywhere;'
    title.textContent = entry.title || 'Snippet preview'
    const closeBtn = document.createElement('button')
    closeBtn.type = 'button'
    closeBtn.className = 'zf-dw-btn'
    closeBtn.textContent = 'Close'
    closeBtn.setAttribute('aria-label', 'Close snippet preview')
    closeBtn.addEventListener('click', closeDrawer)
    head.append(title, closeBtn)

    const body = document.createElement('div')
    body.className = 'zf-dw-body'
    const val = document.createElement('div')
    val.style.cssText = 'font-size:1.15rem;font-weight:600;white-space:pre-wrap;overflow-wrap:anywhere;'
    val.textContent = entry.value || ''
    body.appendChild(val)
    if (entry.note) {
      const n = document.createElement('div')
      n.style.cssText = 'font-size:0.84rem;opacity:0.85;white-space:pre-wrap;'
      n.textContent = entry.note
      body.appendChild(n)
    }
    if (entry.source) {
      const s = document.createElement('div')
      s.style.cssText = 'font-size:0.75rem;opacity:0.65;'
      s.textContent = entry.source
      body.appendChild(s)
    }
    if (entry.body) {
      const b = document.createElement('pre')
      b.style.cssText = 'font-size:0.76rem;padding:0.5rem;border-radius:8px;background:rgba(0,0,0,0.22);white-space:pre-wrap;overflow-wrap:anywhere;'
      b.textContent = entry.body
      body.appendChild(b)
    }

    const foot = document.createElement('div')
    foot.className = 'zf-dw-foot'
    const copyBtn = document.createElement('button')
    copyBtn.type = 'button'
    copyBtn.className = 'zf-dw-btn'
    copyBtn.textContent = 'Copy'
    copyBtn.addEventListener('click', () => copyText(formatSnippetBlock(entry)))

    const attachBtn = document.createElement('button')
    attachBtn.type = 'button'
    attachBtn.className = 'zf-dw-btn zf-dw-primary'
    attachBtn.textContent = 'Attach'
    attachBtn.addEventListener('click', () => { void attachEntries([entry]) })

    const isPinned = pins.get().some(p => p.id === entry.id)
    const pinBtn = document.createElement('button')
    pinBtn.type = 'button'
    pinBtn.className = 'zf-dw-btn'
    pinBtn.textContent = isPinned ? 'Unpin' : 'Pin'
    pinBtn.addEventListener('click', () => {
      if (pins.get().some(p => p.id === entry.id)) unpinSnip(entry.id)
      else pinSnip(entry)
      renderDrawer()
    })

    const makeBtn = document.createElement('button')
    makeBtn.type = 'button'
    makeBtn.className = 'zf-dw-btn'
    makeBtn.textContent = 'Make template'
    makeBtn.addEventListener('click', () => {
      closeDrawer()
      picker.open({ edit: { title: entry.title, body: entry.value || entry.body } })
    })
    foot.style.flexWrap = 'wrap'
    foot.append(copyBtn, attachBtn, pinBtn, makeBtn)
    if (st.entries.length > 1) {
      const prevBtn = document.createElement('button')
      prevBtn.type = 'button'
      prevBtn.className = 'zf-dw-btn'
      prevBtn.textContent = 'Prev'
      prevBtn.addEventListener('click', () => stepDrawer(-1))
      const nextBtn = document.createElement('button')
      nextBtn.type = 'button'
      nextBtn.className = 'zf-dw-btn'
      nextBtn.textContent = 'Next'
      nextBtn.addEventListener('click', () => stepDrawer(1))
      foot.append(prevBtn, nextBtn)
    }

    drawerEl.append(head, body, foot)
    drawerEl.onwheel = e => {
      if (st.entries.length <= 1 || Math.abs(e.deltaY) < 12) return
      e.preventDefault()
      stepDrawer(e.deltaY > 0 ? 1 : -1)
    }
    closeBtn.focus?.()
  }

  const openPreview = (entryOrList, startIdxOrTrigger = 0, triggerEl = null) => {
    const entries = Array.isArray(entryOrList) ? entryOrList : [entryOrList].filter(Boolean)
    if (!entries.length) return
    const idx = typeof startIdxOrTrigger === 'number' ? startIdxOrTrigger : 0
    const ret = typeof startIdxOrTrigger === 'object' ? startIdxOrTrigger : triggerEl
    previewState.set({
      open: true,
      entries,
      index: Math.max(0, Math.min(idx, entries.length - 1)),
      returnFocusTo: ret || (typeof document !== 'undefined' ? document.activeElement : null),
    })
    renderDrawer()
  }

  const onDrawerKey = e => {
    if (!previewState.get().open) return
    if (e.key === 'Escape') { e.preventDefault(); closeDrawer() }
    else if (e.key === 'ArrowRight') { e.preventDefault(); stepDrawer(1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stepDrawer(-1) }
  }
  const onDrawerOutside = e => {
    if (!previewState.get().open || !drawerEl) return
    if (drawerEl.contains?.(e.target)) return
    closeDrawer()
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', onDrawerKey)
    document.addEventListener('pointerdown', onDrawerOutside)
  }

  // Register inline ::snippet{...} directive
  ctx.register({
    id: 'snippet',
    area: SNIPPET_DIRECTIVE_AREA,
    data: {
      name: 'snippet',
      render: ({ attrs, sessionId }) =>
        jsx(SnippetCard, {
          attrs,
          sessionId,
          pins,
          onCopy: copyText,
          onAttach: (entry, sid) => attachEntries([entry], sid),
          onPreview: (entry, trigger) => openPreview(entry, 0, trigger),
          onPin: entry => {
            if (pins.get().some(p => p.id === entry.id)) unpinSnip(entry.id)
            else pinSnip(entry)
          },
        }),
    },
  })

  // Dockable Snippets library pane component
  function ZephyrSnippetsPane() {
    const allPins = useValue(pins)
    const smart = useValue(templates.items)
    const [query, setQuery] = useState('')
    const [deleting, setDeleting] = useState(null)
    const matches = t => [t.title, t.body, t.value].join(' ').toLowerCase().includes(query.trim().toLowerCase())
    const list = allPins.filter(matches)
    const visibleTemplates = smart.filter(matches)
    const msg = useValue(attachFeedback)
    const shelfData = useValue(shelfState)
    const legacyStatusPins = useValue(statusPins)
    const [selectedIds, setSelectedIds] = useState([])
    const [focusedIdx, setFocusedIdx] = useState(0)

    const toggleSelect = id =>
      setSelectedIds(cur => (cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]))

    const entries = new Map([...allPins.map(p => [p.id, p]), ...smart.map(t => ['template:' + t.id, t])])
    const picked = selectedIds.map(id => entries.get(id)).filter(Boolean)
    const attachSelected = () => {
      if (picked.some(t => t.fields)) return picker.open({ entries: picked })
      void attachEntries(picked.length ? picked : [list[focusedIdx] || list[0]])
    }
    const templateCard = item => {
      const id = 'template:' + item.id
      const add = slot => shelfAdd(slot, { type: 'template', id: item.id })
      const control = (text, onClick, title) => jsx('button', {
        type: 'button', onClick, title, 'aria-label': title || text, children: text,
      })
      return jsxs('div', {
        className: 'zf-divide',
        children: [
          jsxs('div', { className: 'zf-line', children: [
            jsx('input', { type: 'checkbox', 'aria-label': 'Select ' + item.title, checked: selectedIds.includes(id), onChange: () => toggleSelect(id) }),
            jsx('button', { type: 'button', className: 'zf-use', onClick: () => picker.open({ entries: [item] }), children: item.title }),
            jsx('span', { className: 'zf-quiet', children: item.fields.length + (item.fields.length === 1 ? ' field' : ' fields') }),
          ] }),
          jsxs('div', { className: 'zf-line zf-quiet', children: deleting === item.id ? [
            control('Cancel', () => setDeleting(null)),
            control('Confirm delete', () => {
              for (const slot of SHELF_SLOTS) {
                const index = shelfState.get()[slot].findIndex(t => t.type === 'template' && t.id === item.id)
                if (index >= 0) shelfRemove(slot, index)
              }
              templates.remove(item.id)
              setDeleting(null)
              setSelectedIds(old => old.filter(key => key !== id))
            }),
          ] : [
            control('Edit', () => picker.open({ edit: item })),
            control('Duplicate', () => picker.open({ edit: { ...item, id: undefined, title: item.title + ' copy' } })),
            control('↑', () => add('above'), 'Pin template above'),
            control('↓', () => add('below'), 'Pin template below'),
            control('Delete', () => setDeleting(item.id)),
          ] }),
        ],
      }, id)
    }

    const startPayloadDrag = (e, payload, effect = 'copy') => {
      setActiveDragPayload(payload)
      try {
        e?.dataTransfer?.setData?.(ZEPHYR_DND_MIME, JSON.stringify(payload))
        if (e?.dataTransfer) e.dataTransfer.effectAllowed = effect
      } catch {}
    }

    const unavailableStatuses = (() => {
      const out = new Map()
      for (const slot of SHELF_SLOTS) {
        (shelfData[slot] || []).forEach((tile, idx) => {
          if (tile?.type === 'status' && !TYPED_STATUS_DEFS[tile.key]) {
            out.set(tile.key, {
              key: tile.key,
              label: tile.lastLabel || tile.label || tile.key,
              onShelf: { slot, idx },
            })
          }
        })
      }
      for (const pin of legacyStatusPins) {
        if (pin?.key && !TYPED_STATUS_DEFS[pin.key] && !out.has(pin.key)) {
          out.set(pin.key, { key: pin.key, label: pin.label || pin.key, onShelf: null })
        }
      }
      return Array.from(out.values())
    })()

    return jsxs('div', {
      id: 'zephyr-snips-pane',
      className: 'flex h-full flex-col gap-3 p-3 text-sm',
      style: { overflowY: 'auto', minWidth: 0 },
      children: [
        jsxs('div', {
          className: 'flex flex-wrap items-center justify-between gap-2',
          children: [
            jsx('span', { className: 'text-xs font-semibold uppercase tracking-wider text-muted-foreground', children: `Snippets (${allPins.length + smart.length})` }),
            jsxs('div', {
              className: 'flex items-center gap-1',
              children: [
                list.length || picked.length ? jsx(Button, { size: 'sm', variant: 'outline', onClick: attachSelected, children: picked.length ? `Insert (${picked.length})` : 'Attach' }) : null,
                list.length ? jsx(Button, { size: 'sm', variant: 'ghost', onClick: clearAllPins, children: 'Clear all' }) : null,
              ],
            }),
          ],
        }),
        jsxs('div', {
          className: 'zf-template-tools',
          children: [
            jsx('input', { type: 'search', placeholder: 'Search snippets', 'aria-label': 'Search library', value: query,
              onChange: e => { setQuery(e.target.value); setFocusedIdx(0) } }),
            jsx('button', { type: 'button', onClick: () => picker.open({ edit: {} }), children: '+ New template' }),
            ...visibleTemplates.map(templateCard),
            query && !visibleTemplates.length && !list.length ? jsx('span', { className: 'zf-quiet', children: 'No matches' }) : null,
          ],
        }),
        msg ? jsx('div', { className: 'text-xs text-muted-foreground', children: msg }) : null,
        list.length === 0
          ? query ? null : jsx('p', { className: 'text-xs text-muted-foreground', children: 'Pin snippet cards in chat to save reusable facts and values here.' })
          : jsx('div', {
              className: 'flex flex-col gap-2',
              children: list.map((p, idx) =>
                jsxs('div', {
                  className: 'rounded-lg border p-2 flex flex-col gap-1',
                  style: { borderColor: 'var(--zf-edge, var(--ui-border))', background: 'var(--zf-side-card, transparent)' },
                  draggable: true,
                  onDragStart: e => startPayloadDrag(e, { kind: 'snip', entry: p }, 'copy'),
                  onDragEnd: () => setActiveDragPayload(null),
                  children: [
                    jsxs('div', {
                      className: 'flex flex-wrap items-center justify-between gap-2',
                      children: [
                        jsxs('label', {
                          className: 'flex items-center gap-1.5 min-w-0 cursor-pointer',
                          children: [
                            jsx('input', { type: 'checkbox', checked: selectedIds.includes(p.id), onChange: () => toggleSelect(p.id) }),
                            jsx('span', { className: 'truncate text-xs font-semibold uppercase tracking-wider text-muted-foreground', children: p.title || 'Snippet' }),
                          ],
                        }),
                        jsxs('div', {
                          className: 'flex flex-wrap items-center gap-1',
                          children: [
                            jsx(Button, { size: 'sm', variant: 'ghost', 'aria-label': 'Preview', onClick: e => { setFocusedIdx(idx); openPreview(list, idx, e.currentTarget) }, children: 'View' }),
                            jsx(Button, { size: 'sm', variant: 'ghost', 'aria-label': 'Add to shelf above', title: 'Shelf above', onClick: () => shelfAdd('above', { type: 'snip', id: p.id, entry: p }), children: '↑' }),
                            jsx(Button, { size: 'sm', variant: 'ghost', 'aria-label': 'Add to shelf below', title: 'Shelf below', onClick: () => shelfAdd('below', { type: 'snip', id: p.id, entry: p }), children: '↓' }),
                            jsx(Button, { size: 'sm', variant: 'ghost', 'aria-label': 'Unpin snippet', onClick: () => unpinSnip(p.id), children: 'Unpin' }),
                          ],
                        }),
                      ],
                    }),
                    jsx('div', { className: 'font-medium break-words', children: p.value }),
                    p.note ? jsx('div', { className: 'text-xs text-muted-foreground break-words', children: p.note }) : null,
                  ],
                }, p.id)
              ),
            }),
        jsxs('div', {
          className: 'border-t pt-2 flex flex-col gap-1.5',
          style: { borderColor: 'var(--zf-edge, var(--ui-border))' },
          'data-testid': 'zephyr-status-tiles',
          children: [
            jsx('span', { className: 'text-xs font-semibold uppercase tracking-wider text-muted-foreground', children: 'Shelf Statuses' }),
            Object.values(TYPED_STATUS_DEFS).map(def =>
              jsxs('div', {
                className: 'flex items-center justify-between gap-2 rounded border px-2 py-1 text-xs',
                style: { borderColor: 'var(--zf-edge, var(--ui-border))' },
                draggable: true,
                onDragStart: e => startPayloadDrag(e, { kind: 'status', key: def.key, label: def.label }, 'copy'),
                onDragEnd: () => setActiveDragPayload(null),
                children: [
                  jsxs('span', {
                    className: 'truncate',
                    children: [def.label, ': ', jsx('strong', { children: def.read() })],
                  }),
                  jsxs('div', {
                    className: 'flex items-center gap-1 shrink-0',
                    children: [
                      jsx(Button, { size: 'sm', variant: 'ghost', 'aria-label': `Pin ${def.label} above`, title: 'Shelf above', onClick: () => shelfAdd('above', { type: 'status', key: def.key, label: def.label }), children: '↑' }),
                      jsx(Button, { size: 'sm', variant: 'ghost', 'aria-label': `Pin ${def.label} below`, title: 'Shelf below', onClick: () => shelfAdd('below', { type: 'status', key: def.key, label: def.label }), children: '↓' }),
                    ],
                  }),
                ],
              }, `typed-${def.key}`)
            ),
            unavailableStatuses.map(item =>
              jsxs('div', {
                className: 'flex items-center justify-between gap-2 rounded border px-2 py-1 text-xs',
                style: { borderColor: 'var(--zf-edge, var(--ui-border))' },
                'data-unavailable': 'true',
                children: [
                  jsxs('span', {
                    className: 'truncate text-muted-foreground',
                    children: [item.label, ' — Check System status'],
                  }),
                  jsxs('div', {
                    className: 'flex items-center gap-1 shrink-0',
                    children: [
                      jsx(Button, { size: 'sm', variant: 'ghost', 'aria-label': 'Open System settings', onClick: () => host?.navigate?.('/settings'), children: 'System' }),
                      jsx(Button, {
                        size: 'sm',
                        variant: 'ghost',
                        'aria-label': `Remove saved status ${item.label}`,
                        onClick: () => {
                          if (item.onShelf) shelfRemove(item.onShelf.slot, item.onShelf.idx)
                          removeStatusPin(item.key)
                        },
                        children: 'Remove',
                      }),
                    ],
                  }),
                ],
              }, `legacy-status-${item.key}`)
            ),
          ],
        }),
      ],
    })
  }

  const openSnippetsPane = () => {
    host?.undismissPane?.('zephyr:snippets')
    host?.revealPane?.('zephyr:snippets')
  }

  const picker = createSnippetPicker({ templates, pins, format: formatSnippetBlock, openLibrary: openSnippetsPane, dockSessions })
  ctx.register({
    id: 'snippets.bookmark', area: 'composer.leading', order: 40,
    render: () => jsx('button', {
      type: 'button', className: 'zf-bookmark', title: 'Snippets', 'aria-label': 'Snippets', 'aria-haspopup': 'dialog',
      onClick: e => picker.open({ trigger: e.currentTarget }),
      children: jsx(Codicon, { name: 'bookmark', size: '1rem' }),
    }),
  })

  ctx.register({
    id: 'snippets',
    area: 'panes',
    order: 60,
    title: 'Snippets',
    data: {
      placement: 'right',
      width: '310px',
      minWidth: '220px',
      collapsible: true,
      defaultCollapsed: true,
      hideOnly: true,
    },
    render: () => jsx(ZephyrSnippetsPane, {}),
  })

  ctx.register({
    id: 'composer.snippets',
    area: 'composer.attachments',
    order: 40,
    data: {
      label: 'Insert Zephyr snippet',
      icon: 'bookmark',
      run: ({ insertText }) => {
        const list = pins.get()
        if (!templates.items.get().length && list.length === 1 && typeof insertText === 'function') {
          insertText(formatSnippetBlock(list[0]))
          return
        }
        // Let the host menu return focus before showing a modal picker.
        queueMicrotask(() => { if (!isDisposed()) picker.open({ insertText }) })
      },
    },
  })

  if (typeof PALETTE_AREA === 'string') {
    ctx.register({
      id: 'palette.fillSnippet', area: PALETTE_AREA,
      data: { id: 'zephyr.fillSnippet', label: 'Fill Zephyr snippet', keywords: ['templates', 'insert', 'snippets'], run: () => picker.open() },
    })
    ctx.register({
      id: 'palette.snippets',
      area: PALETTE_AREA,
      data: {
        id: 'zephyr.openSnippets',
        label: 'Open Zephyr Snippets Pane',
        keywords: ['snippets', 'pins', 'drawer', 'zephyr'],
        run: openSnippetsPane,
      },
    })
  }

  const beginDrag = (e, payload, effect = 'copy') => {
    setActiveDragPayload(payload)
    try {
      e?.dataTransfer?.setData?.(ZEPHYR_DND_MIME, JSON.stringify(payload))
      if (e?.dataTransfer) e.dataTransfer.effectAllowed = effect
    } catch {}
  }

  const dispose = () => {
    picker.dispose()
    refreshShelf?.()
    templates.dispose()
    stopActiveResize?.()
    setActiveDragPayload(null)
    closeDrawer()
    if (typeof document !== 'undefined') {
      document.removeEventListener?.('keydown', onDrawerKey)
      document.removeEventListener?.('pointerdown', onDrawerOutside)
      document.getElementById?.('zephyr-snippet-style')?.remove?.()
    }
  }

  return {
    pins, templates, picker, dockSessions,
    shelf: shelfState,
    statusPins,
    previewState,
    attachFeedback,
    pinSnip,
    unpinSnip,
    clearAllPins,
    copyText,
    attachEntries,
    openPreview,
    closeDrawer,
    openSnippetsPane,
    shelfAdd,
    shelfMove,
    shelfReorderStep,
    shelfRemove,
    shelfSetWidth,
    shelfWidthStep,
    removeStatusPin,
    beginDrag,
    handleShelfDragOver,
    handleShelfDrop,
    handleTileDropOutside,
    startGripResize,
    dispose,
  }
}
