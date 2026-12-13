import { host } from '@hermes/plugin-sdk'

// Keep colour near the pane edge and away from the centre of the reading column.
const DRIFT_MS = 16000
const ATMOSPHERE_CSS = `
.zf-atmosphere {
  position:absolute; inset:0; overflow:hidden; pointer-events:none; z-index:0; opacity:0;
  mask-image:linear-gradient(90deg,black 17%,transparent 43% 69%,black 97%);
  --zf-reflection:var(--zf-atmosphere-color);
}
.zf-atmosphere::before, .zf-atmosphere::after, .zf-atmosphere > span {
  content:''; position:absolute; pointer-events:none;
  --zf-entry:-20% 8%; --zf-crest:8% -3%;
}
.zf-atmosphere::after { --zf-entry:18% -8%; --zf-crest:-7% 4%; }
.zf-atmosphere > span {
  right:-7%; top:5%; width:30%; height:54%; opacity:.38;
  background:radial-gradient(ellipse 64% 50% at 75% 50%,var(--zf-reflection),transparent);
  --zf-entry:26% -15%; --zf-crest:-8% 12%; --zf-path:zf-atmosphere-echo;
}

/* High cloud trails over a soft, phase-coloured haze. */
.zf-atmosphere[data-scene='sky']::before, .zf-atmosphere[data-scene='sky']::after {
  left:-10%; top:16%; width:40%; height:10%; border-top:2px solid var(--zf-atmosphere-color);
  border-radius:50% 75% 0 0; rotate:-8deg; filter:blur(.65px);
  box-shadow:inset 0 7px 12px -10px var(--zf-atmosphere-color);
  mask-image:linear-gradient(90deg,transparent,black 42%,transparent),linear-gradient(black 18%,transparent 72%);
  mask-composite:intersect;
  --zf-path:zf-atmosphere-wind; --zf-sweep:48%, -38%;
}
.zf-atmosphere[data-scene='sky']::after {
  top:19%; left:-11%; width:36%; border-top-width:1px; rotate:-4deg;
  --zf-entry:-30% 18%; --zf-crest:3% -5%; --zf-sweep:34%, 30%; --zf-path:zf-atmosphere-trail;
}
.zf-atmosphere[data-scene='sky'] > span { opacity:.2; }

/* Asymmetric arcs give the two curtains a soft crown and a luminous lower hem.
   Each arc bends and travels independently, with a dimmer echo across the pane. */
.zf-atmosphere[data-scene='aurora'] { --zf-reflection:#69efd4; }
.zf-atmosphere[data-scene='aurora']::before, .zf-atmosphere[data-scene='aurora']::after {
  top:-12%; left:-9%; width:50%; height:74%;
  mask-image:radial-gradient(ellipse 50% 50% at center,black 49%,transparent 100%);
  filter:blur(4px); transform-origin:50% 55%;
  background:radial-gradient(ellipse 80% 90% at -23% 3%,transparent 52%,#368bc7 69%,#31f8ba 86%,#acffe4 91%,#46eac7 93%,transparent 99%);
  --zf-path:zf-atmosphere-curtain;
}
.zf-atmosphere[data-scene='aurora']::after {
  left:-11%; top:-3%; width:39%; height:65%; filter:blur(3px);
  background:
    radial-gradient(ellipse 81% 90% at 120% 106%,transparent 69%,#9f55fc99 75%,transparent 78%,#af67ff 82%,#ffcbff 85%,#bb66ff 89%,#7533ff 99%,transparent 118%),
    radial-gradient(ellipse 42% 49% at 54% 45%,#b13efa,transparent);
  --zf-path:zf-atmosphere-violet; --zf-entry:-22% 10%; --zf-crest:28% -9%;
}
.zf-atmosphere[data-scene='aurora'] > span {
  background:radial-gradient(ellipse 50% 37% at 75% 38%,#c099ff,transparent),
             radial-gradient(ellipse 60% 38% at 66% 61%,var(--zf-reflection),transparent);
  opacity:.58;
}

/* Reflections fan out across the water in staggered pairs. */
.zf-atmosphere[data-scene='backwater'] { --zf-reflection:#ffa654; }
.zf-atmosphere[data-scene='backwater']::before, .zf-atmosphere[data-scene='backwater']::after {
  left:3%; top:66%; width:20%; height:22px;
  --zf-ripple:linear-gradient(90deg,transparent,#ffa654 20%,#ffda94 34%,transparent 45% 53%,#ffae66 65%,transparent);
  background:var(--zf-ripple) left top / 100% 2px no-repeat,
    var(--zf-ripple) 65% 45% / 58% 1px no-repeat, var(--zf-ripple) 34% bottom / 28% 1px no-repeat;
  filter:blur(.55px); --zf-path:zf-atmosphere-ripples; --zf-sweep:47%, -10px;
}
.zf-atmosphere[data-scene='backwater']::after {
  left:11%; top:70%; width:15%; --zf-sweep:-50%, 9px;
}
.zf-atmosphere[data-scene='backwater'] > span { top:52%; height:23%; opacity:.24; }

/* Two passes of light along the edge, with a narrower following highlight. */
.zf-atmosphere[data-scene='glass'] { --zf-reflection:#ffba59; }
.zf-atmosphere[data-scene='custom'] { --zf-reflection:var(--zf-accent,#9dc4e8); }
.zf-atmosphere:is([data-scene='glass'],[data-scene='custom'])::before,
.zf-atmosphere:is([data-scene='glass'],[data-scene='custom'])::after {
  left:0; top:9%; width:24%; height:43%; transform-origin:left;
  background:radial-gradient(ellipse at left,color-mix(in srgb,var(--zf-reflection) 65%,white),var(--zf-reflection) 33%,transparent 72%);
  --zf-path:zf-atmosphere-sheen; --zf-entry:0 -38%; --zf-crest:0 13%; --zf-sweep:0, 72%;
}
.zf-atmosphere:is([data-scene='glass'],[data-scene='custom'])::after {
  width:6%; height:31%; --zf-entry:0 -55%; --zf-crest:0 4%; --zf-sweep:0, 102%;
}
.zf-atmosphere[data-scene='custom']::before, .zf-atmosphere[data-scene='custom']::after {
  top:39%; --zf-entry:0 33%; --zf-crest:0 -14%; --zf-sweep:0, -80%;
}

/* Attention replaces the scenery with a stationary glint beside the card. */
.zf-atmosphere[data-state='attention'] { mask-image:none; }
.zf-atmosphere[data-state='attention']::before {
  left:var(--zf-attention-left,0px); top:var(--zf-attention-top,20%); width:30px; height:75px;
  border:0; border-radius:50%; rotate:none; mask-image:none; box-shadow:none;
  background:radial-gradient(ellipse,var(--zf-attention-color,#e8bc81),transparent 70%); filter:blur(5px);
}
.zf-atmosphere[data-state='attention']::after, .zf-atmosphere[data-state='attention'] > span { display:none; }

/* Translate during the wait. Independent transforms can take over mid-entrance
   without resetting the current pose or spending any of the reply's 16 seconds. */
.zf-atmosphere:is([data-moving='true'],[data-moving='settling'])::before,
.zf-atmosphere:is([data-moving='true'],[data-moving='settling'])::after,
.zf-atmosphere:is([data-moving='true'],[data-moving='settling']) > span {
  animation:zf-atmosphere-gather 8s ease-in-out both,
    var(--zf-path) var(--zf-duration,${DRIFT_MS}ms) cubic-bezier(.32,.05,.36,1) both;
  animation-play-state:var(--zf-entry-state,running),var(--zf-drift-state,running);
  transition:scale 1.2s ease-out;
}
.zf-atmosphere[data-state='waiting'] { --zf-drift-state:paused; }
.zf-atmosphere[data-moving='settling'] { --zf-entry-state:paused; --zf-drift-state:paused; }
.zf-atmosphere[data-moving='settling']::before, .zf-atmosphere[data-moving='settling']::after,
.zf-atmosphere[data-moving='settling'] > span { scale:1.12 .9; }
@keyframes zf-atmosphere-gather {
  0% { translate:var(--zf-entry); animation-timing-function:cubic-bezier(.2,.55,.34,1); }
  25% { translate:var(--zf-crest); }
  61% { translate:0 0; }
  81% { translate:3% -3%; }
  100% { translate:0 0; }
}
@keyframes zf-atmosphere-curtain {
  0% { transform:translate(0,0) skewX(0deg); }
  16% { transform:translate(22%,9%) skewX(-18deg) scale(1.14,1.04); }
  36% { transform:translate(-6%,4%) skewX(9deg) scale(.88,1.14); opacity:.72; }
  63% { transform:translate(18%,-5%) skewX(-12deg) scale(1.12,.91); opacity:1; }
  86% { transform:translate(2%,7%) skewX(6deg); }
  100% { transform:translate(8%,2%) skewX(-4deg); opacity:.68; }
}
@keyframes zf-atmosphere-violet {
  0% { transform:translate(0,0) skewX(0deg); }
  12% { transform:translate(46%,8%) skewX(-14deg) scale(1.12,1.08); }
  31% { transform:translate(7%,-5%) skewX(16deg) scale(.83,1.05); opacity:.75; }
  49% { transform:translate(37%,13%) skewX(-8deg) scale(1.16,.96); opacity:1; }
  71% { transform:translate(3%,4%) skewX(8deg); }
  90% { transform:translate(29%,-6%) skewX(-12deg); }
  100% { transform:translate(22%,1%) skewX(-5deg); opacity:.62; }
}
@keyframes zf-atmosphere-wind {
  0% { transform:translate(0,0); }
  17% { transform:translate(var(--zf-sweep)) scaleX(1.24); }
  36% { transform:translate(78%,-46%); opacity:0; }
  37% { transform:translate(-32%,18%); opacity:0; }
  65% { transform:translate(26%,0) scaleX(.9); opacity:.9; }
  100% { transform:translate(82%,-54%); opacity:.25; }
}
@keyframes zf-atmosphere-trail {
  0% { transform:translate(0,0); }
  26% { transform:translate(var(--zf-sweep)) scaleX(1.14); }
  53% { transform:translate(84%,6%); opacity:0; }
  54% { transform:translate(-25%,26%); opacity:0; }
  76% { transform:translate(17%,14%); opacity:1; }
  100% { transform:translate(59%,0); opacity:.48; }
}
@keyframes zf-atmosphere-ripples {
  0% { transform:scaleX(.56); }
  14%,62% { transform:translate(var(--zf-sweep)) scaleX(1.22); opacity:1; }
  32%,84% { transform:translate(5%,0) scaleX(.65); opacity:.54; }
  100% { transform:translate(14%,3px) scaleX(.84); opacity:.78; }
}
@keyframes zf-atmosphere-sheen {
  0% { transform:translate(0,0) scaleX(.72); }
  19%,74% { transform:translate(var(--zf-sweep)) scaleX(1.14); }
  44% { transform:translate(0,0) scaleX(.7); opacity:.65; }
  100% { transform:translate(0,0) scaleX(.86); opacity:.7; }
}
@keyframes zf-atmosphere-echo {
  0% { transform:translate(0,0); }
  22% { transform:translate(-28%,19%) scale(1.16); }
  48% { transform:translate(0,6%) scale(.8); }
  78% { transform:translate(-20%,-8%) scale(1.08); }
  100% { transform:translate(0,0); }
}
.zf-atmosphere-sample { --zf-duration:8s; position:relative; height:7rem; overflow:hidden; border-radius:10px; background:var(--zf-m-solid,#121722); }
@media (prefers-reduced-motion:reduce) {
  .zf-atmosphere, .zf-atmosphere::before, .zf-atmosphere::after, .zf-atmosphere > span { transition:none !important; animation:none !important; }
}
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
  detail.appendChild(document.createElement('span'))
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
    const transition = changed || !moving ? 'none' : visible ? 'opacity .55s ease-out' : 'opacity 1.2s ease'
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
    const curtain = kind === 'aurora' && mode !== 'attention'
    const opacity = !visible ? '0'
      : stroke ? (expressive ? '0.48' : '0.28')
      : curtain ? (expressive ? '0.34' : '0.21')
      : (expressive ? '0.24' : '0.13')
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
