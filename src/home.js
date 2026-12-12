import { useEffect, useRef, useState } from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'
import { host, useComposerSession, usePortalShell, useValue } from '@hermes/plugin-sdk'
import { STORE_KEYS } from './constants.js'
import { TYPED_STATUS_DEFS, formatSnippetBlock } from './snippets.js'


// ══ §8c IN-FLOW COMPOSER UNDERSIDE (Shelf + Scoped Recent Suggestions) ════

export const HOME_CSS = [
  '#zf-underside-wrap {',
  '  --zf-home-ink-0: var(--zf-ink-0, var(--ui-text-primary, inherit));',
  '  --zf-home-ink-2: var(--zf-ink-2, var(--ui-text-secondary, inherit));',
  '  --zf-home-ink-3: var(--zf-ink-3, var(--ui-text-tertiary, inherit));',
  '  --zf-home-hi: var(--zf-hi, 255, 255, 255);',
  '  box-sizing: border-box; display: flex; flex-direction: column; gap: 0.65rem; width: 100%; margin-top: 0.45rem;',
  '  container-type: inline-size;',
  '  max-height: clamp(6.5rem, 28vh, 15rem); overflow-y: auto; scrollbar-gutter: stable;',
  '}',
  '#zf-underside-wrap .zf-home-head { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }',
  '#zf-underside-wrap h3 { margin: 0 0 0.35rem 0.15rem; font-size: 11px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: var(--zf-home-ink-0); opacity: 0.88; }',
  '#zf-underside-wrap .zf-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.55rem; }',
  '@container (max-width: 620px) { #zf-underside-wrap .zf-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }',
  '@container (max-width: 360px) { #zf-underside-wrap .zf-cards { grid-template-columns: minmax(0, 1fr); } }',
  '#zf-underside-wrap .zf-card { position: relative; min-width: 0; }',
  '#zf-underside-wrap .zf-card-open { all: unset; box-sizing: border-box; display: flex; flex-direction: column; gap: 0.25rem; width: 100%; min-width: 0; padding: 0.7rem 2rem 0.7rem 0.8rem; border-radius: var(--zf-radius, 12px); cursor: pointer; transition: background-color 140ms ease, box-shadow 140ms ease; }',
  "#zf-underside-wrap[data-cards='matte'] .zf-card-open { background: var(--zf-m-solid, var(--ui-widget-surface-background, rgb(17, 18, 24))); border: 1px solid var(--zf-edge, rgba(255,255,255,0.08)); }",
  "#zf-underside-wrap[data-cards='matte'] .zf-card-open:hover { background: color-mix(in srgb, var(--zf-m-solid, rgb(17, 18, 24)) 90%, #fff); }",
  "#zf-underside-wrap[data-cards='glass'] .zf-card-open { background: var(--zf-side-card, var(--ui-widget-surface-background, rgba(20, 22, 28, 0.58))); box-shadow: 0 0 0 1px var(--zf-edge, rgba(255, 255, 255, 0.08)), 0 8px 20px rgba(0, 0, 0, 0.22); }",
  "#zf-underside-wrap[data-cards='glass'] .zf-card-open:hover { background: var(--zf-side-card-hi, var(--zf-side-card)); }",
  '#zf-underside-wrap .zf-card-open:focus-visible { outline: 2px solid var(--zf-accent, #9dc4e8); outline-offset: 1px; }',
  '#zf-underside-wrap .zf-card-title { font-size: 0.875rem; font-weight: 600; color: var(--zf-home-ink-0); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
  '#zf-underside-wrap .zf-card-why { font-size: 0.75rem; color: var(--zf-home-ink-2); opacity: 0.78; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
  '#zf-underside-wrap .zf-card-x { all: unset; position: absolute; top: 0.35rem; right: 0.35rem; width: 1.35rem; height: 1.35rem; border-radius: 6px; display: grid; place-items: center; font-size: 0.9rem; line-height: 1; cursor: pointer; color: var(--zf-home-ink-3); opacity: 0.35; transition: opacity 120ms ease, background 120ms ease; }',
  '#zf-underside-wrap .zf-card:hover .zf-card-x, #zf-underside-wrap .zf-card:focus-within .zf-card-x { opacity: 0.85; }',
  '@media (hover: none), (pointer: coarse) { #zf-underside-wrap .zf-card-x { opacity: 0.8; } }',
  '#zf-underside-wrap .zf-card-x:hover, #zf-underside-wrap .zf-card-x:focus-visible { opacity: 1; background: rgba(var(--zf-home-hi), 0.14); }',
  '#zf-underside-wrap .zf-collapse-btn { align-self: flex-start; padding: 0.3rem 0.7rem; border-radius: 9999px; border: 1px solid var(--zf-edge, rgba(255,255,255,0.14)); background: var(--zf-side-card, rgba(20,22,28,0.6)); color: var(--zf-home-ink-2); font-size: 0.75rem; cursor: pointer; }',
  '#zf-underside-wrap .zf-collapse-btn:hover, #zf-underside-wrap .zf-collapse-btn:focus-visible { color: var(--zf-home-ink-0); border-color: var(--zf-edge-strong, rgba(255,255,255,0.24)); }',
  '@media (prefers-reduced-motion: reduce) { #zf-underside-wrap .zf-card-open { transition: none; } }',
].join('\n')

export const ensureHomeStyle = () => {
  if (typeof document === 'undefined' || !document.head) return
  let el = document.getElementById('zephyr-home-style')
  if (!el) {
    el = document.createElement('style')
    el.id = 'zephyr-home-style'
    document.head.appendChild(el)
  }
  if (el.textContent !== HOME_CSS) el.textContent = HOME_CSS
}

const SEED_WINDOW = 14 * 86400

export function createHomeController({ ctx, atom, homeOn, homeCard, snippets, isDisposed }) {
  const composerDockSessions = snippets.dockSessions
  const scopeKeyOf = () => {
    const conn = host?.state?.connectionId?.get?.() || 'local'
    const prof = host?.state?.profile?.get?.() || 'default'
    return `${conn}::${prof}`
  }

  let scopedRecords = (() => {
    const raw = ctx.storage.get(STORE_KEYS.recentsByScope, null)
    const out = {}
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      for (const [k, map] of Object.entries(raw)) out[k] = RECENTS.sanitize(map)
    }
    return out
  })()

  // Legacy recents remain untouched on disk for rollback and are promoted into a
  // scope only when a unique session match exists in the fetched list.
  const legacyRaw = RECENTS.sanitize(ctx.storage.get(STORE_KEYS.recents, null))

  const getRecordsForScope = scopeKey => {
    if (!scopedRecords[scopeKey]) scopedRecords[scopeKey] = {}
    return scopedRecords[scopeKey]
  }

  let saveTimer = 0
  const flushSave = () => {
    clearTimeout(saveTimer)
    saveTimer = 0
    for (const [k, map] of Object.entries(scopedRecords)) {
      scopedRecords[k] = RECENTS.prune(map)
    }
    ctx.storage.set(STORE_KEYS.recentsByScope, scopedRecords)
  }
  const queueSave = () => {
    clearTimeout(saveTimer)
    saveTimer = setTimeout(flushSave, 600)
  }

  const sessionsByScope = new Map()
  const fetchInFlight = new Map()
  const scopeRevision = atom(0)
  const composerSessionTick = atom(0)
  let fetchSeq = 0
  let snapshotScope = ''
  let snapshotIds = null

  const keyOfSession = s =>
    s?.parent_session_id ||
    (Array.isArray(s?._lineage_ids) && s._lineage_ids.length ? s._lineage_ids[0] : null) ||
    s?.id

  const promoteUniqueLegacyRecords = (scopeKey, list) => {
    const map = getRecordsForScope(scopeKey)
    const idCounts = new Map()
    for (const s of list) {
      const k = keyOfSession(s)
      if (k) idCounts.set(k, (idCounts.get(k) || 0) + 1)
    }
    let changed = false
    for (const [k, rec] of Object.entries(legacyRaw)) {
      if (!map[k] && idCounts.get(k) === 1) {
        map[k] = structuredClone ? structuredClone(rec) : JSON.parse(JSON.stringify(rec))
        changed = true
      }
    }
    return changed
  }

  const refreshSessions = async () => {
    if (isDisposed() || !homeOn.get() || typeof host?.listPersistedSessions !== 'function') return
    const reqScope = scopeKeyOf()
    if (fetchInFlight.has(reqScope)) return fetchInFlight.get(reqScope)
    const reqSeq = ++fetchSeq
    const conn = host?.state?.connectionId?.get?.() || null
    const prof = host?.state?.profile?.get?.() || null
    const p = (async () => {
      try {
        const res = await host.listPersistedSessions(
          conn ? { connectionId: conn, profile: prof || undefined } : null,
          { profile: prof || undefined, limit: 500 }
        )
        if (isDisposed() || scopeKeyOf() !== reqScope || reqSeq < fetchSeq) return
        const list = Array.isArray(res?.sessions) ? res.sessions.filter(s => s && typeof s.id === 'string') : []
        sessionsByScope.set(reqScope, list)
        const recs = getRecordsForScope(reqScope)
        let added = promoteUniqueLegacyRecords(reqScope, list)
        for (const s of list) {
          const k = keyOfSession(s)
          if (k && !recs[k] && typeof s.last_active === 'number' && Date.now() / 1000 - s.last_active < SEED_WINDOW) {
            recs[k] = RECENTS.seedFromSession(RECENTS.emptyRecord(k), s)
            added = true
          }
        }
        if (added) queueSave()
        scopeRevision.set(scopeRevision.get() + 1)
      } catch {
        // Offline / gateway down: retain previously fetched data
      } finally {
        fetchInFlight.delete(reqScope)
      }
    })()
    fetchInFlight.set(reqScope, p)
    return p
  }

  const chooseForScope = scopeKey => {
    const list = sessionsByScope.get(scopeKey) || []
    if (!list.length) return []
    const recs = getRecordsForScope(scopeKey)
    const byRow = {}
    for (const s of list) {
      const k = keyOfSession(s)
      if (k && recs[k]) byRow[s.id] = recs[k]
    }
    const focused = host?.state?.focusedStoredSessionId?.get?.()
    const exclude = new Set(
      focused ? list.filter(s => s.id === focused || (s._lineage_ids || []).includes(focused)).map(s => s.id) : []
    )
    const picked = RECENTS.pickUp(list, byRow, Date.now(), { exclude })
    if (snapshotScope === scopeKey && Array.isArray(snapshotIds)) {
      const map = new Map(picked.map(it => [it.id, it]))
      const stable = snapshotIds.map(id => map.get(id)).filter(Boolean)
      if (stable.length) return stable
    }
    snapshotScope = scopeKey
    snapshotIds = picked.map(it => it.id)
    return picked
  }

  const recordActiveFocus = storedId => {
    if (isDisposed() || !homeOn.get() || !storedId) return
    const sc = scopeKeyOf()
    const recs = getRecordsForScope(sc)
    recs[storedId] = RECENTS.recordFocus(recs[storedId] || RECENTS.emptyRecord(storedId), Date.now())
    queueSave()
  }

  let wasBusy = false
  const recordBusyEnd = busyNow => {
    if (isDisposed() || !homeOn.get()) { wasBusy = Boolean(busyNow); return }
    if (wasBusy && !busyNow) {
      const storedId = host?.state?.focusedStoredSessionId?.get?.()
      if (storedId) {
        const sc = scopeKeyOf()
        const recs = getRecordsForScope(sc)
        recs[storedId] = RECENTS.recordTurn(recs[storedId] || RECENTS.emptyRecord(storedId), Date.now())
        queueSave()
      }
    }
    wasBusy = Boolean(busyNow)
  }

  const onScopeChanged = () => {
    snapshotScope = ''
    snapshotIds = null
    if (!isDisposed() && homeOn.get()) void refreshSessions()
  }

  const unsubs = [
    host?.state?.focusedStoredSessionId?.subscribe?.(recordActiveFocus),
    host?.state?.busy?.subscribe?.(recordBusyEnd),
    host?.state?.connectionId?.subscribe?.(onScopeChanged),
    host?.state?.profile?.subscribe?.(onScopeChanged),
  ].filter(Boolean)

  // Track which composer stage owns this underside node cleanly via composer.top's
  // useComposerSession bridge and confirmed Portal landing/draft DOM markers.
  const inspectComposerStage = el => {
    if (!el?.closest) return { isBlank: true, blocking: false }
    const dock = el.closest("[data-slot='composer-dock'], [data-chat-surface]")
    const dockSession = dock && composerDockSessions ? composerDockSessions.get(dock) : null
    if (dockSession && (dockSession.sessionId || dockSession.storedSessionId)) {
      return { isBlank: false, blocking: false }
    }
    const stage = el.closest("[data-chat-surface]") || el.closest("[data-slot='pane-tile'], [data-pane-id]")
    if (!stage) {
      const focused = host?.state?.focusedSessionId?.get?.() || host?.state?.focusedStoredSessionId?.get?.()
      return { isBlank: !focused, blocking: false }
    }
    if (stage.hasAttribute?.('data-session-switching') || stage.querySelector?.("[data-session-switching], [data-slot='aui_loading'], [data-loading='true']")) {
      return { isBlank: false, blocking: true }
    }
    if (stage.querySelector?.("[data-role='user'], [data-role='assistant'], [data-slot='aui_message-group'], [data-message-id]")) {
      return { isBlank: false, blocking: false }
    }
    if (stage.querySelector?.("[data-chat-empty-host]:not(:empty), [data-onboarding], [data-slot='onboarding']")) {
      return { isBlank: false, blocking: true }
    }
    if (stage.getAttribute?.('data-chat-landing') === 'true' || stage.querySelector?.("[data-slot='aui_intro'], [data-chat-landing='true']")) {
      return { isBlank: true, blocking: false }
    }
    const tile = stage.closest?.("[data-slot='pane-tile'], [data-pane-id]") || stage
    const tileSid = tile.getAttribute?.('data-session-id')
    if (tileSid) return { isBlank: false, blocking: false }
    if (tile.matches?.("[data-slot='pane-tile'], [data-pane-id]") && tile.hasAttribute?.('data-session-id') && !tileSid) {
      return { isBlank: true, blocking: false }
    }
    return { isBlank: false, blocking: false }
  }

  const renderTileControls = (slot, idx, len, extraButtons = []) => {
    const otherSlot = slot === 'above' ? 'below' : 'above'
    const otherArrow = slot === 'above' ? '↓' : '↑'
    const otherLabel = slot === 'above' ? 'Move to shelf below' : 'Move to shelf above'
    return jsxs('div', {
      className: 'zf-tile-tools',
      children: [
        idx > 0 ? jsx('button', { type: 'button', className: 'zf-snip-act', 'aria-label': 'Move left', title: 'Move left', onClick: () => snippets.shelfReorderStep(slot, idx, -1), children: '←' }) : null,
        idx + 1 < len ? jsx('button', { type: 'button', className: 'zf-snip-act', 'aria-label': 'Move right', title: 'Move right', onClick: () => snippets.shelfReorderStep(slot, idx, 1), children: '→' }) : null,
        jsx('button', { type: 'button', className: 'zf-snip-act', 'aria-label': otherLabel, title: otherLabel, onClick: () => snippets.shelfMove(slot, idx, otherSlot, Infinity), children: otherArrow }),
        jsx('button', { type: 'button', className: 'zf-snip-act', 'aria-label': 'Narrow tile', title: 'Narrower', onClick: () => snippets.shelfWidthStep?.(slot, idx, -28), children: '−' }),
        jsx('button', { type: 'button', className: 'zf-snip-act', 'aria-label': 'Widen tile', title: 'Wider', onClick: () => snippets.shelfWidthStep?.(slot, idx, 28), children: '+' }),
        ...extraButtons,
        jsx('button', { type: 'button', className: 'zf-snip-act', 'aria-label': 'Remove tile', title: 'Remove', onClick: () => snippets.shelfRemove(slot, idx), children: '×' }),
      ],
    })
  }

  const renderTileGrip = (slot, idx) =>
    jsx('div', {
      className: 'zf-tile-grip',
      role: 'separator',
      tabIndex: 0,
      'aria-label': 'Resize tile width (Arrow keys, Enter to reset)',
      title: 'Drag to resize, double-click to reset width',
      onPointerDown: e => snippets.startGripResize?.(e, slot, idx, e.currentTarget?.parentElement),
      onKeyDown: e => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); snippets.shelfWidthStep?.(slot, idx, -20) }
        else if (e.key === 'ArrowRight') { e.preventDefault(); snippets.shelfWidthStep?.(slot, idx, 20) }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); snippets.shelfSetWidth?.(slot, idx, null) }
      },
      onDoubleClick: () => snippets.shelfSetWidth(slot, idx, null),
    })

  const renderShelfTile = (tile, slot, idx, len, dnd) => {
    const style = tile.w ? { flex: `0 1 ${tile.w}px` } : {}
    const tileKey = tile.type === 'status' ? `status-${tile.key}` : `${tile.type}-${tile.id}`
    const dragProps = {
      draggable: true,
      'data-dragging': dnd.draggingKey === tileKey ? 'true' : undefined,
      onDragStart: e => {
        dnd.setDraggingKey(tileKey)
        snippets.beginDrag?.(e, { kind: 'tile', fromSlot: slot, fromIdx: idx }, 'move')
      },
      onDragEnd: e => {
        dnd.setDraggingKey(null)
        dnd.setDragOverSlot(null)
        snippets.handleTileDropOutside?.(e, slot, idx)
      },
      onDragOver: e => {
        if (snippets.handleShelfDragOver?.(e)) dnd.setDragOverSlot(slot)
      },
      onDrop: e => {
        e.stopPropagation?.()
        dnd.setDragOverSlot(null)
        snippets.handleShelfDrop?.(e, slot, idx)
      },
    }

    if (tile.type === 'template') {
      const item = snippets.templates.items.get().find(t => t.id === tile.id)
      if (!item) return null
      const count = item.fields.length
      return jsxs('div', {
        className: 'zf-tile', style, ...dragProps,
        children: [
          jsxs('button', {
            type: 'button', className: 'zf-tile-btn',
            onClick: e => snippets.picker.open({ trigger: e.currentTarget, entries: [item] }),
            children: [
              jsx('span', { className: 'zf-tile-k', children: item.title }),
              jsx('span', { className: 'zf-tile-v', children: count + (count === 1 ? ' field' : ' fields') }),
            ],
          }),
          renderTileControls(slot, idx, len),
          renderTileGrip(slot, idx),
        ],
      }, tileKey)
    }
    if (tile.type === 'snip') {
      const e = tile.entry
      return jsxs('div', {
        className: 'zf-tile',
        style,
        ...dragProps,
        children: [
          jsxs('button', {
            type: 'button',
            className: 'zf-tile-btn',
            onClick: ev => snippets.openPreview(e, 0, ev.currentTarget),
            children: [
              jsx('span', { className: 'zf-tile-k', children: e.title || 'Snippet' }),
              jsx('span', { className: 'zf-tile-v', children: e.value || formatSnippetBlock(e) }),
            ],
          }),
          renderTileControls(slot, idx, len),
          renderTileGrip(slot, idx),
        ],
      }, `snip-${e.id}`)
    }

    const def = TYPED_STATUS_DEFS[tile.key]
    if (def) {
      return jsxs('div', {
        className: 'zf-tile',
        style,
        ...dragProps,
        children: [
          jsxs('button', {
            type: 'button',
            className: 'zf-tile-btn',
            onClick: () => def.run?.(),
            children: [
              jsx('span', { className: 'zf-tile-k', children: def.label }),
              jsx('span', { className: 'zf-tile-v', children: def.read() }),
            ],
          }),
          renderTileControls(slot, idx, len),
          renderTileGrip(slot, idx),
        ],
      }, `status-${tile.key}`)
    }

    return jsxs('div', {
      className: 'zf-tile',
      'data-unavailable': 'true',
      style,
      ...dragProps,
      children: [
        jsxs('div', {
          className: 'zf-tile-btn',
          children: [
            jsx('span', { className: 'zf-tile-k', children: tile.lastLabel || tile.label || tile.key }),
            jsx('span', { className: 'zf-tile-v', style: { opacity: 0.72, fontWeight: 400 }, children: 'Check System status' }),
          ],
        }),
        renderTileControls(slot, idx, len, [
          jsx('button', { type: 'button', className: 'zf-snip-act', 'aria-label': 'Open settings', title: 'System & Settings', onClick: () => host?.navigate?.('/settings'), children: '⚙' }),
        ]),
      ],
    }, `status-legacy-${tile.key}`)
  }

  function ZephyrUnderside() {
    const wrapRef = useRef(null)
    const focusedRuntime = useValue(host?.state?.focusedSessionId)
    const focusedStored = useValue(host?.state?.focusedStoredSessionId)
    const enabled = useValue(homeOn)
    const cardStyle = useValue(homeCard)
    const shelfData = useValue(snippets.shelf)
    useValue(scopeRevision)
    useValue(composerSessionTick)
    const vp = useValue(host?.state?.viewport)
    const isPortal = typeof usePortalShell === 'function' ? usePortalShell() : false

    const [expandedShort, setExpandedShort] = useState(false)
    const [dismissedIds, setDismissedIds] = useState([])
    const [, setStageTick] = useState(0)
    const [dragOverSlot, setDragOverSlot] = useState(null)
    const [draggingKey, setDraggingKey] = useState(null)

    useEffect(() => {
      setStageTick(t => t + 1)
    }, [focusedRuntime, focusedStored])

    const stageState = inspectComposerStage(wrapRef.current)
    const isBlankDraft = stageState.blocking
      ? false
      : wrapRef.current
        ? stageState.isBlank
        : (!focusedRuntime && !focusedStored)

    useEffect(() => {
      if (enabled && isBlankDraft) void refreshSessions()
    }, [enabled, isBlankDraft])

    if (!isBlankDraft) return jsx('div', { ref: wrapRef, style: { display: 'none' } })

    const curScope = scopeKeyOf()
    const recs = enabled ? chooseForScope(curScope).filter(it => !dismissedIds.includes(it.id)) : []
    const hasShelf = shelfData.above.length > 0 || shelfData.below.length > 0
    if (!hasShelf && !recs.length) return jsx('div', { ref: wrapRef, style: { display: 'none' } })

    const winH = Number(vp?.height ?? (typeof window !== 'undefined' ? window.innerHeight : 900))
    const vvH = typeof window !== 'undefined' && window.visualViewport ? window.visualViewport.height : winH
    const isShort = Math.min(winH, vvH) <= 480

    if (isShort && !expandedShort) {
      return jsx('div', {
        ref: wrapRef,
        id: 'zf-underside-wrap',
        'data-cards': cardStyle,
        'data-portal': isPortal ? '1' : '0',
        children: jsx('button', {
          type: 'button',
          className: 'zf-collapse-btn',
          'aria-expanded': 'false',
          onClick: () => setExpandedShort(true),
          children: recs.length ? `Suggestions & shelf (${recs.length})` : 'Show pinned shelf',
        }),
      })
    }

    const dismissRec = item => {
      const recsMap = getRecordsForScope(curScope)
      const key = keyOfSession(item.session)
      if (key) {
        recsMap[key] = recsMap[key] || RECENTS.emptyRecord(key)
        recsMap[key].dismissed = Date.now()
        queueSave()
      }
      setDismissedIds(prev => [...prev, item.id])
    }

    const openRec = item => {
      try {
        Promise.resolve(host?.openSession?.(item.id, {
          intent: 'in-place',
          route: host?.state?.connectionId?.get?.()
            ? { connectionId: host.state.connectionId.get(), profile: host.state.profile?.get?.() }
            : undefined,
        })).catch(() => {})
      } catch {}
    }

    const dnd = { draggingKey, setDraggingKey, setDragOverSlot }
    const renderShelfRow = slot => {
      const items = shelfData[slot]
      if (!items.length && !draggingKey) return null
      return jsx('div', {
        className: 'zf-shelf',
        'data-slot': slot,
        'data-drag-over': dragOverSlot === slot ? 'true' : undefined,
        onDragOver: e => { if (snippets.handleShelfDragOver?.(e)) setDragOverSlot(slot) },
        onDragLeave: () => setDragOverSlot(cur => (cur === slot ? null : cur)),
        onDrop: e => { setDragOverSlot(null); snippets.handleShelfDrop?.(e, slot) },
        children: items.map((t, i) => renderShelfTile(t, slot, i, items.length, dnd)),
      })
    }

    return jsxs('div', {
      ref: wrapRef,
      id: 'zf-underside-wrap',
      'data-cards': cardStyle,
      'data-portal': isPortal ? '1' : '0',
      'aria-label': 'Zephyr shelf and suggestions',
      children: [
        isShort ? jsx('button', {
          type: 'button',
          className: 'zf-collapse-btn',
          'aria-expanded': 'true',
          onClick: () => setExpandedShort(false),
          children: 'Hide suggestions',
        }) : null,
        renderShelfRow('above'),
        recs.length ? jsxs('section', {
          children: [
            jsx('h3', { children: 'Pick up where you left off' }),
            jsx('div', {
              className: 'zf-cards',
              children: recs.map(item =>
                jsxs('div', {
                  className: 'zf-card',
                  children: [
                    jsxs('button', {
                      type: 'button',
                      className: 'zf-card-open',
                      onClick: () => openRec(item),
                      children: [
                        jsx('span', { className: 'zf-card-title', children: (item.session.title || '').trim() || 'Untitled' }),
                        jsx('span', { className: 'zf-card-why', children: item.reason }),
                      ],
                    }),
                    jsx('button', {
                      type: 'button',
                      className: 'zf-card-x',
                      title: 'Not this one',
                      'aria-label': 'Not this one',
                      onClick: e => { e.stopPropagation(); dismissRec(item) },
                      children: '×',
                    }),
                  ],
                }, item.id)
              ),
            }),
          ],
        }) : null,
        renderShelfRow('below'),
      ],
    })
  }

  function ComposerTopSessionBridge() {
    const bridgeRef = useRef(null)
    const info = typeof useComposerSession === 'function' ? useComposerSession() : null
    const sid = info?.sessionId || null
    const storedSid = info?.storedSessionId || null
    useEffect(() => {
      const dock = bridgeRef.current?.closest?.("[data-slot='composer-dock'], [data-chat-surface]")
      if (!dock || !composerDockSessions) return undefined
      const prev = composerDockSessions.get(dock)
      if (!prev || prev.sessionId !== sid || prev.storedSessionId !== storedSid) {
        composerDockSessions.set(dock, { sessionId: sid, storedSessionId: storedSid })
        composerSessionTick.set(composerSessionTick.get() + 1)
      }
      return () => {
        if (composerDockSessions.get(dock)) composerDockSessions.delete(dock)
      }
    }, [sid, storedSid])
    return jsx('span', { ref: bridgeRef, style: { display: 'none' }, 'aria-hidden': 'true' })
  }

  // composer.top bridge scopes each composer dock's session ID via useComposerSession().
  ctx.register({
    id: 'home.top',
    area: 'composer.top',
    order: 20,
    render: () => jsx(ComposerTopSessionBridge, {}),
  })

  ctx.register({
    id: 'home.underside',
    area: 'composer.underside',
    order: 20,
    render: () => jsx(ZephyrUnderside, {}),
  })

  const resetScopeHistory = (all = false) => {
    snapshotScope = ''
    snapshotIds = null
    if (all) {
      scopedRecords = {}
    } else {
      delete scopedRecords[scopeKeyOf()]
    }
    flushSave()
    scopeRevision.set(scopeRevision.get() + 1)
  }

  const dispose = () => {
    clearTimeout(saveTimer)
    saveTimer = 0
    for (const u of unsubs) { try { u() } catch {} }
    fetchInFlight.clear()
    sessionsByScope.clear()
    composerSessionTick.set(0)
    if (typeof document !== 'undefined') {
      document.getElementById('zephyr-home-style')?.remove()
    }
  }

  return {
    reset: resetScopeHistory,
    refresh: refreshSessions,
    chooseForScope,
    scopeKeyOf,
    dispose,
  }
}
