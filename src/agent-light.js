import { changedSubtree } from './dom-changes.js'
import { host } from '@hermes/plugin-sdk'
import { skyFrameHooks } from './sky-driver.js'

// ══ §9b AMBIENT AGENT LIGHTING (host.state-driven, no HTML scraping) ═════

export function createAgentLightController({ agentLight, motion, reducedMotion, isDisposed }) {
  if (typeof document === 'undefined') {
    return { apply() {}, sync() {}, dispose() {} }
  }

  const settleTimers = new WeakMap()
  const activeTimers = new Set()
  const prevSurfaceState = new WeakMap()
  const tabWasActive = new Set()
  const tabDone = new Set()
  // Limit style invalidation to the two kinds of control that use this
  // property. Inheriting it from html also restyled the entire transcript.
  let lights = new Set()
  let breath = ''
  const setBreath = value => {
    if (value === breath) return
    breath = value
    for (const el of lights) {
      if (value) el.style.setProperty('--zf-work-breath', value)
      else el.style.removeProperty('--zf-work-breath')
    }
  }
  let scheduled = 0

  const put = (el, name, value) => {
    if (el?.getAttribute?.(name) !== value) el?.setAttribute?.(name, value)
  }

  const clearAgentAttrs = () => {
    document.querySelectorAll?.('[data-zf-agent], [data-zf-agent-settled]')?.forEach?.(el => {
      el.removeAttribute?.('data-zf-agent')
      el.removeAttribute?.('data-zf-agent-settled')
    })
    document.querySelectorAll?.('[data-zf-tab-state]')?.forEach?.(el => {
      el.removeAttribute?.('data-zf-tab-state')
    })
    setBreath('')
    lights.clear()
  }

  const resolveState = () => {
    const busy = Boolean(host?.state?.busy?.get?.())
    const awaiting = Boolean(host?.state?.awaitingResponse?.get?.())
    const focusedId = host?.state?.focusedSessionId?.get?.() || null
    const focusedStoredId = host?.state?.focusedStoredSessionId?.get?.() || null
    const busyMap = host?.state?.busyBySession?.get?.() || {}
    const approvalOpen = Boolean(
      document.querySelector?.("[data-chat-surface] [data-slot='tool-approval-card'], [data-chat-surface] [data-slot='clarify-inline']")
    )
    const focusedState = approvalOpen ? 'attention' : (busy || awaiting) ? 'working' : 'idle'
    return { focusedState, focusedId, focusedStoredId, busyMap }
  }

  const surfaceStateOf = (surface, resolved) => {
    const paneApproval = Boolean(
      surface?.querySelector?.("[data-slot='tool-approval-card'], [data-slot='clarify-inline']")
    )
    if (paneApproval) return 'attention'
    const sid = surface?.dataset?.sessionId || surface?.getAttribute?.('data-stored-session-id') || null
    if (sid && resolved.busyMap && resolved.busyMap[sid]) return 'working'
    return resolved.focusedState === 'attention' || resolved.focusedState === 'working'
      ? resolved.focusedState
      : 'idle'
  }

  const tabSessionKey = tab => {
    const raw = tab?.dataset?.treeTab || tab?.getAttribute?.('data-tree-tab') || ''
    if (!raw) return null
    if (raw === 'workspace' || raw.startsWith('session-tile:')) return raw
    return null
  }

  const storedIdForTab = (tabKey, resolved) => {
    if (tabKey === 'workspace') return resolved.focusedStoredId || resolved.focusedId || 'workspace'
    if (tabKey.startsWith('session-tile:')) return tabKey.slice('session-tile:'.length)
    return null
  }

  const sync = () => {
    if (isDisposed() || !agentLight.get()) return
    const resolved = resolveState()
    const nextLights = new Set()

    const surfaces = Array.from(document.querySelectorAll?.('[data-chat-surface]') || [])
    for (const surface of surfaces) {
      const next = surfaceStateOf(surface, resolved)
      const prev = prevSurfaceState.get(surface) || 'idle'
      prevSurfaceState.set(surface, next)
      if (next === 'working') {
        for (const composer of surface.querySelectorAll?.("[data-slot='composer-surface']") || []) nextLights.add(composer)
      }
      if (next === 'idle') {
        if (surface.hasAttribute?.('data-zf-agent')) surface.removeAttribute('data-zf-agent')
        if (prev === 'working' || prev === 'attention') {
          put(surface, 'data-zf-agent-settled', 'true')
          const oldTimer = settleTimers.get(surface)
          if (oldTimer) { clearTimeout(oldTimer); activeTimers.delete(oldTimer) }
          const t = setTimeout(() => {
            activeTimers.delete(t)
            surface.removeAttribute?.('data-zf-agent-settled')
          }, 950)
          settleTimers.set(surface, t)
          activeTimers.add(t)
        }
      } else {
        if (surface.hasAttribute?.('data-zf-agent-settled')) surface.removeAttribute('data-zf-agent-settled')
        put(surface, 'data-zf-agent', next)
      }
    }

    // Check every tree session tab across Portal and Classic (including data-slot="pane-tab").
    for (const tab of document.querySelectorAll?.("[role='tab'][data-tree-tab]") || []) {
      if (tab.closest?.("[data-zf-arc-col], [data-zone-pane='sessions']")) continue
      const tabKey = tabSessionKey(tab)
      if (!tabKey) continue
      const sid = storedIdForTab(tabKey, resolved)
      const selected = tab.getAttribute?.('aria-selected') === 'true'

      if (selected) {
        tabDone.delete(tabKey)
        if (resolved.focusedState === 'idle') {
          tab.removeAttribute?.('data-zf-tab-state')
        } else {
          if (resolved.focusedState === 'working') {
            tabWasActive.add(tabKey)
            nextLights.add(tab)
          }
          put(tab, 'data-zf-tab-state', resolved.focusedState)
        }
        continue
      }

      // Background tab state ONLY when proven from host.state.busyBySession!
      const isBgBusy = Boolean(sid && resolved.busyMap && (resolved.busyMap[sid] || resolved.busyMap[tabKey]))
      if (isBgBusy) {
        nextLights.add(tab)
        tabWasActive.add(tabKey)
        tabDone.delete(tabKey)
        put(tab, 'data-zf-tab-state', 'working')
      } else if (tabWasActive.has(tabKey)) {
        tabWasActive.delete(tabKey)
        tabDone.add(tabKey)
        put(tab, 'data-zf-tab-state', 'done')
      } else if (tabDone.has(tabKey)) {
        put(tab, 'data-zf-tab-state', 'done')
      } else {
        tab.removeAttribute?.('data-zf-tab-state')
      }
    }

    if (breath) {
      for (const el of lights) if (!nextLights.has(el)) el.style.removeProperty('--zf-work-breath')
      for (const el of nextLights) if (!lights.has(el)) el.style.setProperty('--zf-work-breath', breath)
    }
    lights = nextLights
    if (!lights.size) breath = ''
  }

  const queueSync = () => {
    if (isDisposed() || scheduled) return
    scheduled = setTimeout(() => {
      scheduled = 0
      sync()
    }, 32)
  }

  const stepBreath = () => {
    if (isDisposed()) return
    if (!lights.size) return
    if (!agentLight.get() || !motion.get() || reducedMotion()) return setBreath('')
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    const v = 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(nowMs * 0.0022))
    setBreath(v.toFixed(3))
  }

  skyFrameHooks.add(stepBreath)

  const unsubs = [
    host?.state?.busy?.subscribe?.(queueSync),
    host?.state?.busyBySession?.subscribe?.(queueSync),
    host?.state?.awaitingResponse?.subscribe?.(queueSync),
    host?.state?.focusedSessionId?.subscribe?.(queueSync),
    host?.state?.focusedStoredSessionId?.subscribe?.(queueSync),
  ].filter(Boolean)

  let domObs = null
  if (typeof MutationObserver === 'function' && document.body) {
    const relevant = "[data-chat-surface], [data-slot='composer-surface'], [data-slot='tool-approval-card'], [data-slot='clarify-inline'], [role='tab'][data-tree-tab]"
    domObs = new MutationObserver(records => {
      if (scheduled || !agentLight.get()) return
      if (records.some(r => r.type === 'attributes' ? r.target.matches(relevant) : changedSubtree(r, relevant))) queueSync()
    })
    domObs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected', 'data-session-id', 'data-stored-session-id', 'data-tree-tab'] })
  }

  const apply = on => {
    if (!document.documentElement) return
    if (!document.documentElement.dataset) document.documentElement.dataset = {}
    if (on) {
      document.documentElement.dataset.zfAgentLight = 'on'
      sync()
    } else {
      delete document.documentElement.dataset.zfAgentLight
      clearAgentAttrs()
    }
  }

  const dispose = () => {
    clearTimeout(scheduled)
    scheduled = 0
    for (const t of activeTimers) clearTimeout(t)
    activeTimers.clear()
    domObs?.disconnect()
    for (const u of unsubs) { try { u() } catch {} }
    skyFrameHooks.delete(stepBreath)
    if (document.documentElement?.dataset) delete document.documentElement.dataset.zfAgentLight
    clearAgentAttrs()
  }

  return { apply, sync, dispose }
}
