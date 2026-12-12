import { host } from '@hermes/plugin-sdk'

// Keep colour near the pane edge and away from the centre of the reading column.
const DRIFT_MS = 16000
const ATMOSPHERE_CSS = `
.zf-atmosphere { position:absolute; inset:0; overflow:hidden; pointer-events:none; z-index:0; opacity:0; mask-image:linear-gradient(90deg, black 16%, transparent 44%); }
.zf-atmosphere::before, .zf-atmosphere::after { content:''; position:absolute; pointer-events:none; }
.zf-atmosphere[data-scene='sky']::before, .zf-atmosphere[data-scene='sky']::after {
  left:-8%; top:16%; width:40%; height:10%; border-top:2px solid var(--zf-atmosphere-color);
  border-radius:50% 75% 0 0; transform:rotate(-8deg); filter:blur(.65px);
  box-shadow:inset 0 7px 12px -10px var(--zf-atmosphere-color);
  mask-image:linear-gradient(90deg,transparent,black 42%,transparent), linear-gradient(black 18%,transparent 72%);
  mask-composite:intersect;
  --zf-drift:34% -16%;
}
.zf-atmosphere[data-scene='sky']::after {
  top:19%; left:-11%; width:36%; border-top-width:1px; transform:rotate(-4deg); --zf-drift:22% 8%;
}
.zf-atmosphere[data-scene='aurora']::before, .zf-atmosphere[data-scene='aurora']::after {
  left:-9%; top:-4%; width:37%; height:59%; transform:skewX(-12deg);
  background:linear-gradient(108deg, transparent 22%, #49e7bc 43%, #90ffe2 47%, #ae8aff 54%, transparent 73%);
  mask-image:linear-gradient(transparent, black 32% 52%, transparent);
  filter:blur(8px); --zf-drift:26% -8%;
}
.zf-atmosphere[data-scene='aurora']::after {
  left:2%; top:4%; width:24%; height:42%; background:linear-gradient(105deg, transparent 38%, #bd99ff 50%, transparent 60%);
  filter:blur(5px); --zf-drift:14% 12%;
}
.zf-atmosphere[data-scene='backwater']::before, .zf-atmosphere[data-scene='backwater']::after {
  left:3%; top:68%; width:20%; height:2px;
  background:linear-gradient(90deg, transparent, #ffa654 20%, #ffda94 34%, transparent 45% 53%, #ffae66 65%, transparent);
  filter:blur(.65px); --zf-drift:34% -4px;
}
.zf-atmosphere[data-scene='backwater']::after { left:10%; top:71%; width:15%; --zf-drift:-32% 4px; }
.zf-atmosphere[data-scene='glass']::before {
  left:0; top:6%; width:16%; height:52%; transform-origin:left;
  background:radial-gradient(ellipse at left, #ffcf79, #e99047 33%, transparent 72%); --zf-drift:0 40%;
}
.zf-atmosphere[data-scene='custom']::before {
  left:0; top:24%; width:22%; height:36%; transform-origin:left;
  background:radial-gradient(ellipse at left, color-mix(in srgb, var(--zf-accent, #9dc4e8) 78%, white), var(--zf-accent, #9dc4e8) 30%, transparent 72%);
  --zf-drift:0 -46%;
}
.zf-atmosphere[data-state='attention'] { mask-image:none; }
.zf-atmosphere[data-state='attention']::before { left:var(--zf-attention-left, 0px); top:var(--zf-attention-top, 20%); width:30px; height:75px; border:0; border-radius:50%; transform:none; mask-image:none; box-shadow:none; background:radial-gradient(ellipse, var(--zf-attention-color, #e8bc81), transparent 70%); filter:blur(5px); animation:none; }
.zf-atmosphere[data-state='attention']::after { display:none; }

/* Gather during the wait. The independent translation starts on the first reply. */
.zf-atmosphere:is([data-moving='true'],[data-moving='settling'])::before,
.zf-atmosphere:is([data-moving='true'],[data-moving='settling'])::after {
  animation:zf-atmosphere-gather 3s ease-out both,
    zf-atmosphere-drift var(--zf-duration,${DRIFT_MS}ms) cubic-bezier(.18,.65,.32,1) both;
  animation-play-state:running, var(--zf-drift-state, running);
}
.zf-atmosphere[data-state='waiting'] { --zf-drift-state:paused; }
.zf-atmosphere[data-moving='settling']::before, .zf-atmosphere[data-moving='settling']::after { animation-play-state:paused; }
@keyframes zf-atmosphere-gather { from { scale:.68 .82; } to { scale:1; } }
@keyframes zf-atmosphere-drift { to { translate:var(--zf-drift); } }
.zf-atmosphere-sample { --zf-duration:4s; position:relative; height:6rem; overflow:hidden; border-radius:10px; background:var(--zf-m-solid,#121722); }
.zf-atmosphere-sample .zf-atmosphere { inset:0 -50% 0 0; }
@media (prefers-reduced-motion:reduce) { .zf-atmosphere { transition:none !important; } .zf-atmosphere::before, .zf-atmosphere::after { animation:none !important; } }
`
const atmosphereColors = { dawn: '#d8b8ff', sunrise: '#ffbf98', day: '#89deff', dusk: '#ffa16f', night: '#a1baff' }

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
  let remaining = DRIFT_MS, deadline = 0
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
  // Freeze at the current position through the fade, then release the animations.
  detail.addEventListener?.('transitionend', event => {
    if (event.propertyName === 'opacity' && detail.dataset.moving === 'settling') setData('moving', 'false')
  })
  const render = (mode, card = null, changed = false) => {
    if (!pane) return
    const kind = scene(), allowed = canShow(), moving = canMove()
    setData('scene', kind)
    setData('state', mode)
    if (started && !moving) motionSpent = true
    const visible = allowed && (mode === 'attention' || started)
    const animate = visible && moving && started && !motionSpent
    const settling = !changed && !visible && moving && allowed && delay === null && ['true', 'settling'].includes(detail.dataset.moving)
    setData('moving', animate ? 'true' : settling ? 'settling' : 'false')
    const transition = changed || !moving ? 'none' : visible ? 'opacity .75s ease-out' : 'opacity 1.2s ease'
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
    const expressive = get(level, 'subtle') === 'expressive'
    // Give the narrow strokes more contrast than the broad washes.
    const stroke = (kind === 'sky' || kind === 'backwater') && mode !== 'attention'
    const opacity = !visible ? '0' : stroke ? (expressive ? '0.48' : '0.28') : (expressive ? '0.24' : '0.13')
    if (detail.style.opacity !== opacity) detail.style.opacity = opacity
  }
  // Only spend the drift budget while its CSS animation is running.
  const syncDrift = mode => {
    if (started && mode === 'working') {
      if (finish !== null) return
      deadline = Date.now() + remaining
      finish = setTimeout(() => {
        finish = null; started = false; render(previous)
      }, remaining)
    } else if (finish !== null) {
      remaining = Math.max(0, deadline - Date.now())
      clear(finish); finish = null
    }
  }
  const sync = () => {
    if (disposed) return
    const nextId = id(), newPane = findPane()
    const changed = identity !== null && (identity !== nextId || (pane && pane !== newPane))
    if (pane !== newPane) { pane = newPane; if (pane) pane.appendChild(detail); else detail.remove() }
    const card = pane?.querySelector?.("[data-slot='tool-approval-card'], [data-slot='clarify-inline']") || null
    const next = card ? 'attention' : get(state.awaitingResponse, false) ? 'waiting' : get(state.busy, false) ? 'working' : 'idle'
    if (changed || next === 'idle' || next === 'attention') {
      clear(delay); delay = null; started = false
    } else if (previous === 'idle' || previous === 'attention') {
      const captured = nextId, capturedPane = pane
      delay = setTimeout(() => {
        delay = null
        if (disposed || id() !== captured || pane !== capturedPane || previous === 'idle' || previous === 'attention') return
        started = true; motionSpent = false; remaining = DRIFT_MS
        syncDrift(previous)
        render(previous)
      }, 450)
    }
    identity = nextId
    syncDrift(next)
    previous = next
    render(next, card, changed)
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
