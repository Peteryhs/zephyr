import { host } from '@hermes/plugin-sdk'

// A clipped, non-interactive ornament inside the focused pane. Its small alpha
// and margin placement leave the reading column and the composer undisturbed.
const ATMOSPHERE_CSS = `
.zf-atmosphere { position:absolute; inset:0; overflow:hidden; pointer-events:none; z-index:0; opacity:0; transition:opacity 1.6s ease; }
.zf-atmosphere::before, .zf-atmosphere::after { content:''; position:absolute; pointer-events:none; }
.zf-atmosphere[data-scene='sky']::before, .zf-atmosphere[data-scene='sky']::after { left:-7%; top:16%; width:39%; height:9%; border-top:2px solid var(--zf-atmosphere-color); border-radius:50% 75% 0 0; transform:rotate(-8deg); filter:blur(.7px); mask-image:linear-gradient(90deg,transparent,black 42%,transparent); }
.zf-atmosphere[data-scene='sky']::after { top:19%; left:-11%; width:35%; border-top-width:1px; transform:rotate(-4deg); }
.zf-atmosphere[data-scene='aurora']::before { left:-8%; top:5%; width:29%; height:47%; border-radius:15% 70% 45% 20%; background:linear-gradient(108deg, transparent 30%, #8fdcc8 47%, #a39ad7 51%, transparent 65%); filter:blur(8px); transform:skewX(-12deg); }
.zf-atmosphere[data-scene='aurora']::after { left:8%; top:11%; width:2px; height:26%; background:linear-gradient(transparent, #b3a2dd, transparent); filter:blur(2px); transform:rotate(14deg); }
.zf-atmosphere[data-scene='backwater']::before, .zf-atmosphere[data-scene='backwater']::after { left:4%; top:68%; width:18%; height:2px; background:linear-gradient(90deg, transparent, #d49a60 18% 42%, transparent 42% 58%, #d49a60 58% 78%, transparent); filter:blur(1px); }
.zf-atmosphere[data-scene='backwater']::after { left:9%; top:72%; width:12%; }
.zf-atmosphere[data-scene='glass']::before { left:0; top:12%; width:9%; height:55%; background:linear-gradient(90deg, #d7ae70, transparent); filter:blur(7px); }
.zf-atmosphere[data-scene='custom']::before { left:0; top:22%; width:16%; height:22%; background:radial-gradient(ellipse at left, var(--zf-accent, #9dc4e8), transparent 72%); filter:blur(5px); }
.zf-atmosphere[data-state='attention']::before { left:var(--zf-attention-left, 0px); top:var(--zf-attention-top, 20%); width:30px; height:75px; border:0; border-radius:50%; transform:none; background:radial-gradient(ellipse, var(--zf-attention-color, #e8bc81), transparent 70%); filter:blur(5px); animation:none; }
.zf-atmosphere[data-state='attention']::after { display:none; }
.zf-atmosphere[data-scene='sky'] { --zf-drift: 22% 9%; }
.zf-atmosphere[data-scene='aurora'] { --zf-drift: 12% -2%; --zf-fold:1.18 .92; }
.zf-atmosphere[data-scene='backwater'] { --zf-drift: 9% 3px; --zf-fold:1.25 1; }
.zf-atmosphere[data-scene='backwater']::after { --zf-drift: -9% -3px; }
.zf-atmosphere[data-scene='glass'] { --zf-drift: 3% 16%; }
.zf-atmosphere[data-moving='true']::before, .zf-atmosphere[data-moving='true']::after { animation:zf-atmosphere-drift var(--zf-duration,16s) ease-out both; }
.zf-atmosphere[data-state='waiting']::before, .zf-atmosphere[data-state='waiting']::after { animation-play-state:paused; }
@keyframes zf-atmosphere-drift { to { translate:var(--zf-drift,8px 4px); scale:var(--zf-fold,1); } }
.zf-atmosphere-sample { --zf-duration:4s; position:relative; height:6rem; overflow:hidden; border-radius:10px; background:var(--zf-m-solid,#121722); }
.zf-atmosphere-sample .zf-atmosphere { inset:0 -50% 0 0; }
@media (prefers-reduced-motion:reduce) { .zf-atmosphere { transition:none !important; } .zf-atmosphere::before, .zf-atmosphere::after { animation:none !important; } }
`
const atmosphereColors = { dawn: '#b5a6d5', sunrise: '#e5ad91', day: '#789cba', dusk: '#bf8869', night: '#788da9' }

export function createAtmosphere({ level, motion, agentLight, sky, appearance, phase, pin, weatherMode, glassAtom, reducedMotion, customEnabled, getWeatherCode }) {
  if (typeof document === 'undefined' || !document.body || !document.head) return { dispose() {}, preview() {} }
  const style = document.createElement('style')
  style.id = 'zephyr-atmosphere-style'; style.textContent = ATMOSPHERE_CSS
  document.head.appendChild(style)
  const detail = document.createElement('div')
  detail.id = 'zf-atmosphere'
  detail.className = 'zf-atmosphere'; detail.setAttribute('aria-hidden', 'true')
  const state = host?.state || {}
  let disposed = false, delay = null, finish = null, queued = null
  let identity = null, previous = 'idle', started = false, motionSpent = false, pane = null
  const get = (atom, fallback) => atom?.get?.() ?? fallback
  const id = () => String(get(state.focusedStoredSessionId, '') || get(state.focusedSessionId, '') || 'new')
  const clear = timer => { if (timer !== null) clearTimeout(timer) }
  const canShow = () => get(level, 'subtle') !== 'off' && get(agentLight, true) && get(sky, true) && get(appearance, 'sky') !== 'hermes' && (get(appearance, 'sky') !== 'custom' || get(customEnabled, false))
  const canMove = () => get(motion, true) && !reducedMotion?.() && !document.hidden && (typeof document.hasFocus !== 'function' || document.hasFocus()) && get(weatherMode, '') !== 'storm' && !(get(weatherMode, '') === 'live' && Number(getWeatherCode?.()) >= 95)
  const findPane = () => {
    const all = Array.from(document.querySelectorAll?.('[data-chat-surface]') || []).filter(el => !el.closest?.('[data-pane-hidden]'))
    const ids = [get(state.focusedStoredSessionId, null), get(state.focusedSessionId, null)].filter(Boolean)
    const exact = all.find(el => ids.some(id => el.dataset?.composerTarget === 'tile:' + id) || ids.includes(el.dataset?.composerTarget) || ids.includes(el.dataset?.sessionId) || ids.some(id => el.dataset?.sessionAnchor === `session-tile:${id}`) || ids.includes(el.getAttribute?.('data-stored-session-id')))
    if (exact) return exact
    const active = all.filter(el => !el.hasAttribute?.('data-chat-unfocused'))
    return active.length === 1 ? active[0] : all.length === 1 ? all[0] : null
  }
  const scene = () => {
    const look = get(appearance, 'sky')
    if (look === 'gruvbox') return Number(get(glassAtom, {})?.tint) > 0 ? 'glass' : 'backwater'
    return look
  }
  const setData = (key, value) => { if (detail.dataset[key] !== value) detail.dataset[key] = value }
  const render = (mode, card = null) => {
    if (!pane) return
    const kind = scene(), allowed = canShow(), moving = canMove()
    setData('scene', kind)
    setData('state', mode)
    if (started && !moving) motionSpent = true
    setData('moving', String(allowed && moving && started && !motionSpent && mode !== 'attention'))
    const transition = moving ? 'opacity 1.6s ease' : 'none'
    if (detail.style.transition !== transition) detail.style.transition = transition
    const color = atmosphereColors[get(pin, null) || get(phase, 'day')] || atmosphereColors.day
    if (detail.style.getPropertyValue('--zf-atmosphere-color') !== color) detail.style.setProperty('--zf-atmosphere-color', color)
    const attentionColor = kind === 'aurora' ? '#8fdcc8' : '#e8bc81'
    if (detail.style.getPropertyValue('--zf-attention-color') !== attentionColor) detail.style.setProperty('--zf-attention-color', attentionColor)
    const rect = card?.getBoundingClientRect?.(), paneRect = rect && pane.getBoundingClientRect?.()
    if (rect && paneRect) {
      detail.style.setProperty('--zf-attention-top', `${Math.max(0, rect.top - paneRect.top)}px`)
      detail.style.setProperty('--zf-attention-left', `${Math.max(0, rect.left - paneRect.left - 32)}px`)
    }
    const visible = allowed && (mode === 'attention' || ((mode === 'waiting' || mode === 'working') && started))
    const expressive = get(level, 'subtle') === 'expressive'
    // Fine strokes cover far fewer pixels than the broad curtain or glass wash.
    const stroke = (kind === 'sky' || kind === 'backwater') && mode !== 'attention'
    const opacity = !visible ? '0' : stroke ? (expressive ? '0.16' : '0.08') : (expressive ? '0.055' : '0.025')
    if (detail.style.opacity !== opacity) detail.style.opacity = opacity
  }
  const sync = () => {
    if (disposed) return
    const nextId = id(), newPane = findPane()
    const changed = identity !== null && (identity !== nextId || (pane && pane !== newPane))
    if (pane !== newPane) { pane = newPane; if (pane) pane.appendChild(detail); else detail.remove() }
    const card = pane?.querySelector?.("[data-slot='tool-approval-card'], [data-slot='clarify-inline']") || null
    const next = card ? 'attention' : get(state.awaitingResponse, false) ? 'waiting' : get(state.busy, false) ? 'working' : 'idle'
    if (changed) {
      clear(delay); clear(finish); delay = finish = null; started = false
      previous = next // A focus change never replays a gesture.
    }
    identity = nextId
    if (!changed && (previous === 'idle' || previous === 'attention') && (next === 'waiting' || next === 'working')) {
      clear(delay)
      const captured = identity, capturedPane = pane
      delay = setTimeout(() => {
        delay = null
        if (disposed || id() !== captured || pane !== capturedPane || previous === 'idle' || previous === 'attention') return
        started = true; motionSpent = false; render(previous)
        clear(finish)
        finish = setTimeout(() => { finish = null; started = false; render(previous) }, 16000)
      }, 450)
    }
    if (next === 'attention') { clear(delay); clear(finish); delay = finish = null; started = false }
    if (next === 'idle' && previous !== 'idle') { clear(delay); clear(finish); delay = finish = null; started = false }
    previous = next
    render(next, card)
  }
  const queueSync = () => { if (queued !== null || disposed) return; queued = setTimeout(() => { queued = null; sync() }, 32) }
  const relevant = node => node?.nodeType === 1 && (node.matches?.("[data-chat-surface], [data-slot='tool-approval-card'], [data-slot='clarify-inline']") || node.querySelector?.("[data-chat-surface], [data-slot='tool-approval-card'], [data-slot='clarify-inline']"))
  const observer = typeof MutationObserver === 'function' ? new MutationObserver(records => {
    if (records.some(r => r.type === 'attributes' || [...r.addedNodes, ...r.removedNodes].some(relevant))) queueSync()
  }) : null
  observer?.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-chat-unfocused', 'data-composer-target', 'data-pane-hidden'] })
  const subs = [state.busy, state.awaitingResponse, state.focusedSessionId, state.focusedStoredSessionId, level, motion, agentLight, sky, appearance, phase, pin, weatherMode, glassAtom, customEnabled].map(a => a?.subscribe?.(sync)).filter(fn => typeof fn === 'function')
  document.addEventListener?.('visibilitychange', sync)
  globalThis.addEventListener?.('blur', sync); globalThis.addEventListener?.('focus', sync)
  sync()
  // A sample inside Settings stays visible even when the host covers the chat.
  // It has its own clock and never consumes the focused agent's gesture.
  const preview = () => ({
    className: 'zf-atmosphere',
    'aria-hidden': true,
    'data-state': 'preview',
    'data-scene': scene(),
    'data-moving': String(canMove()),
    style: {
      opacity: get(level, 'subtle') === 'expressive' ? .85 : .55,
      '--zf-atmosphere-color': atmosphereColors[get(pin, null) || get(phase, 'day')],
    },
  })
  const dispose = () => {
    if (disposed) return
    disposed = true; clear(delay); clear(finish); clear(queued)
    for (const unsub of subs) unsub()
    observer?.disconnect(); document.removeEventListener?.('visibilitychange', sync)
    globalThis.removeEventListener?.('blur', sync); globalThis.removeEventListener?.('focus', sync)
    detail.remove(); style.remove()
  }
  return { dispose, preview }
}
