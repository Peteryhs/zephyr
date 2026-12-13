import { host } from '@hermes/plugin-sdk'

// The whole window shares one backdrop. Only the focused turn drives it.
export function createAtmosphere({ level, motion, agentLight, sky, appearance, weatherMode, reducedMotion,
  customEnabled, getWeatherCode, getSky, previewing }) {
  if (typeof document === 'undefined' || !document.body) return { sync() {}, dispose() {}, preview() {}, previewing }
  const state = host?.state || {}
  const media = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null
  const get = (atom, fallback) => atom?.get?.() ?? fallback
  const id = () => String(get(state.focusedStoredSessionId, '') || get(state.focusedSessionId, '') || 'new')
  const findPane = () => {
    const all = Array.from(document.querySelectorAll?.('[data-chat-surface]') || []).filter(el => !el.closest?.('[data-pane-hidden]'))
    const ids = [get(state.focusedStoredSessionId, null), get(state.focusedSessionId, null)].filter(Boolean)
    const exact = all.find(el => ids.some(id => el.dataset?.composerTarget === 'tile:' + id) || ids.includes(el.dataset?.composerTarget) || ids.includes(el.dataset?.sessionId) || ids.some(id => el.dataset?.sessionAnchor === `session-tile:${id}`) || ids.includes(el.getAttribute?.('data-stored-session-id')))
    if (exact) return exact
    const active = all.filter(el => !el.hasAttribute?.('data-chat-unfocused'))
    return active.length === 1 ? active[0] : all.length === 1 ? all[0] : null
  }
  let disposed = false, active = false, identity = null
  let delay = null, previewTimer = null, queued = null
  const clear = timer => { if (timer !== null) clearTimeout(timer) }
  const apply = (amount, immediate = false) => {
    getSky()?.setActivity(amount, immediate)
    const data = document.documentElement?.dataset
    if (!data) return
    if (amount) {
      const strength = get(level, 'subtle')
      if (data.zfActivity !== strength) data.zfActivity = strength
    } else if (data.zfActivity) delete data.zfActivity
  }
  const stopPreview = () => {
    clear(previewTimer)
    previewTimer = null
    if (previewing.get()) previewing.set(false)
  }
  const sync = () => {
    if (disposed) return
    const look = get(appearance, 'sky')
    const weather = get(weatherMode, 'live')
    const storm = look === 'sky' && (weather === 'storm' || (weather === 'live' && Number(getWeatherCode?.()) >= 95))
    const allowed = get(level, 'subtle') !== 'off' && get(agentLight, true) && get(sky, true) &&
      look !== 'hermes' && (look !== 'custom' || get(customEnabled, false)) &&
      get(motion, true) && !reducedMotion?.() && !media?.matches && !storm &&
      !document.hidden && (typeof document.hasFocus !== 'function' || document.hasFocus())
    const next = id()
    const changed = identity !== null && next !== identity
    identity = next
    const waiting = get(state.awaitingResponse, false)
    const pane = (waiting || get(state.busy, false)) && findPane()
    const attention = pane && pane.querySelector?.("[data-slot='tool-approval-card'], [data-slot='clarify-inline']")
    if (!allowed || changed || attention) stopPreview()
    if (!allowed || changed || !pane || attention) {
      clear(delay)
      delay = null
      active = false
    }
    if (allowed && pane && !attention && !active && delay === null) {
      delay = setTimeout(() => {
        delay = null
        if (disposed || id() !== next) return
        active = true
        sync()
      }, 450)
    }
    const strength = get(level, 'subtle') === 'expressive' ? 1 : .45
    const amount = previewTimer !== null ? strength : active ? strength * (waiting ? .75 : 1) : 0
    apply(amount, !allowed || changed || Boolean(attention))
  }
  const preview = () => {
    if (previewTimer !== null) stopPreview()
    else {
      previewTimer = setTimeout(() => { stopPreview(); sync() }, 8000)
      previewing.set(true)
    }
    sync()
  }
  const queueSync = () => { if (queued !== null || disposed) return; queued = setTimeout(() => { queued = null; sync() }, 32) }
  const relevant = node => node?.nodeType === 1 && (node.matches?.("[data-chat-surface], [data-slot='tool-approval-card'], [data-slot='clarify-inline']") || node.querySelector?.("[data-chat-surface], [data-slot='tool-approval-card'], [data-slot='clarify-inline']"))
  const observer = typeof MutationObserver === 'function' ? new MutationObserver(records => {
    if (records.some(r => r.type === 'attributes' || [...r.addedNodes, ...r.removedNodes].some(relevant))) queueSync()
  }) : null
  observer?.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-chat-unfocused', 'data-composer-target', 'data-pane-hidden'] })
  const subs = [state.busy, state.awaitingResponse, state.focusedSessionId, state.focusedStoredSessionId,
    level, motion, agentLight, sky, appearance, weatherMode, customEnabled]
    .map(a => a?.subscribe?.(sync)).filter(fn => typeof fn === 'function')
  document.addEventListener?.('visibilitychange', sync)
  globalThis.addEventListener?.('blur', sync)
  globalThis.addEventListener?.('focus', sync)
  media?.addEventListener?.('change', sync)
  sync()
  const dispose = () => {
    if (disposed) return
    disposed = true
    clear(delay); clear(queued); stopPreview()
    for (const unsub of subs) unsub()
    observer?.disconnect()
    document.removeEventListener?.('visibilitychange', sync)
    globalThis.removeEventListener?.('blur', sync)
    globalThis.removeEventListener?.('focus', sync)
    media?.removeEventListener?.('change', sync)
    apply(0, true)
  }
  return { sync, dispose, preview, previewing }
}
