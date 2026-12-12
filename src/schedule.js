import { PHASES, STORE_KEYS } from './constants.js'
import { TIMEZONE_COORDS, calcSolarTimes } from './solar.js'

export const SCENE_OPTIONS = [
  ['sky:live', 'Sky · Live'],
  ...PHASES.map(p => ['sky:' + p, 'Sky · ' + (p === 'dusk' ? 'Sunset' : p[0].toUpperCase() + p.slice(1))]),
  ['aurora', 'Aurora'],
  ['gruvbox', 'Gruvbox'],
  ['custom', 'Custom'],
]

export const DEFAULT_RULES = [
  { at: 'sunrise', scene: 'sky:live' },
  { at: 'sunset', scene: 'aurora' },
]
export const RULE_LIMIT = 12

export function scheduleError(rules) {
  if (!Array.isArray(rules) || !rules.length || rules.length > RULE_LIMIT) return 'Choose 1 to 12 scene changes.'
  const seen = new Set()
  for (const rule of rules) {
    if (typeof rule?.at !== 'string' || !/^(sunrise|sunset|([01]\d|2[0-3]):[0-5]\d)$/.test(rule.at)) return 'Enter a time for each scene.'
    if (!SCENE_OPTIONS.some(([id]) => id === rule.scene)) return 'Choose a scene for each change.'
    if (seen.has(rule.at)) return 'Choose a different time for each scene.'
    seen.add(rule.at)
  }
  return ''
}

// Use the same solar data as Sky, even if a picture is currently displayed.
// Calculate adjacent days separately so last night's rule survives midnight.
export function scheduleSolar(date, cached, zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const local = cached?.tz === zone ? cached : null
  if (local?.date === date.toDateString() && Number.isFinite(local.rise) && Number.isFinite(local.set)
      && local.rise >= 0 && local.rise < local.set && local.set < 24) return local
  const coords = Number.isFinite(local?.lat) && Number.isFinite(local?.lng)
    ? [local.lat, local.lng] : TIMEZONE_COORDS[zone]
  return coords ? calcSolarTimes(date, ...coords) : { rise: 7, set: 19, fallback: true }
}

function ruleMinute(at, solar) {
  if (at.includes(':')) {
    const [hour, minute] = at.split(':').map(Number)
    return hour * 60 + minute
  }
  return Math.min(1439, Math.round(60 * (at === 'sunrise' ? solar.rise : solar.set)))
}

export function sceneWindow(rules, now, solarForDay) {
  const events = new Map()
  let fallback = false
  const needsSun = rules.some(rule => !rule.at.includes(':'))
  for (const offset of [-1, 0, 1]) {
    // Calendar dates, not 24-hour intervals. Local Date handles DST gaps and folds.
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12)
    const solar = needsSun ? solarForDay(day) : null
    if (solar?.fallback) fallback = true
    for (const { at, scene } of rules) {
      const fixed = at.includes(':')
      const time = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, ruleMinute(at, solar)).getTime()
      // A precise time takes priority over a coincident solar trigger.
      if (fixed || !events.has(time)) events.set(time, { time, scene, at })
    }
  }
  const ordered = [...events.values()].sort((a, b) => a.time - b.time)
  const index = ordered.findIndex(event => event.time > now.getTime())
  return { current: ordered[index - 1], next: ordered[index], fallback }
}

export function createSceneSchedule({ atom, storage, currentScene, applyScene, canFade }) {
  const saved = storage.get(STORE_KEYS.schedule, null)
  const valid = !scheduleError(saved?.rules)
  const config = atom({ enabled: valid && saved.enabled === true, rules: valid ? saved.rules : DEFAULT_RULES })
  const status = atom(null)
  let override = valid ? saved.override : null
  let timer = null
  let armedFor = null
  let disposed = false
  let fadeTimer = null
  let veil = null

  // Fade only the scenery through midnight blue. Keep text and inputs live.
  const clearFade = () => {
    clearTimeout(fadeTimer)
    veil?.remove()
    veil = null
  }
  const prepareFade = next => {
    if (!canFade?.() || !globalThis.document?.body || document.hidden || document.hasFocus?.() === false) return
    const layer = document.createElement('div')
    if (!layer.animate) return
    layer.id = 'zephyr-scene-fade'
    layer.setAttribute('aria-hidden', 'true')
    layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:-1;background:#0d1421'
    document.body.appendChild(layer)
    veil = layer
    layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: Math.max(1, next.time - Date.now()), easing: 'ease-in' })
  }

  const persist = () => storage.set(STORE_KEYS.schedule, { ...config.get(), override })
  const sync = (mode = 'clock') => {
    if (disposed) return
    const { enabled, rules } = config.get()
    if (!enabled || currentScene() === 'hermes') {
      clearTimeout(timer)
      clearFade()
      armedFor = null
      if (status.get()) status.set(null)
      return
    }
    // Never use the pinned or preview sky clock to drive the real schedule.
    const now = new Date()
    const cached = storage.get('solar', null)
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    const { current, next, fallback } = sceneWindow(rules, now, day => scheduleSolar(day, cached, zone))
    const slot = new Date(current.time).toDateString() + '/' + current.at
    const manual = mode === 'manual' ? currentScene() !== current.scene : override === slot
    if (override !== (manual ? slot : null)) {
      override = manual ? slot : null
      persist()
    }
    const prev = status.get()
    const today = now.toDateString()
    const same = prev?.time === next.time && prev.scene === next.scene && prev.manual === manual &&
      prev.fallback === fallback && prev.today === today && prev.zone === zone
    if (!same) status.set({ ...next, manual, fallback, today, zone })
    // A minute tick can land in the middle of a fade. Leave a healthy timer
    // alone, but re-arm after sleep, a clock adjustment or an edited rule.
    const clock = globalThis.performance?.now?.() ?? now.getTime()
    const deadline = clock + next.time - now.getTime()
    if (mode === 'clock' && same && (manual || currentScene() === current.scene) &&
        armedFor !== null && Math.abs(deadline - armedFor) < 1000) return
    clearTimeout(timer)
    clearTimeout(fadeTimer)
    if (mode !== 'boundary' && !(mode === 'clock' && prev?.time === current.time)) clearFade()
    armedFor = deadline
    if (!manual && currentScene() !== current.scene) applyScene(current.scene)
    if (veil) {
      const layer = veil
      // A newly mounted WebGL canvas must stay below the fading layer.
      document.body.appendChild(layer)
      layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 800, easing: 'ease-out', fill: 'forwards' })
        .onfinish = () => { layer.remove(); if (veil === layer) veil = null }
    }
    const delay = Math.max(1, next.time - Date.now())
    if (next.scene !== currentScene() && delay > 50) fadeTimer = setTimeout(() => prepareFade(next), Math.max(0, delay - 500))
    timer = setTimeout(() => sync('boundary'), delay)
  }

  const save = (enabled, rules) => {
    if (scheduleError(rules)) return
    const solar = scheduleSolar(new Date(), storage.get('solar', null))
    const sorted = [...rules].sort((a, b) => ruleMinute(a.at, solar) - ruleMinute(b.at, solar))
    config.set({ enabled, rules: sorted })
    override = null
    persist()
    sync('save')
  }
  const wake = () => sync()
  globalThis.window?.addEventListener?.('focus', wake)
  globalThis.document?.addEventListener?.('visibilitychange', wake)
  return {
    config, status, sync, save,
    resume: () => save(true, config.get().rules),
    dispose() {
      disposed = true
      clearTimeout(timer)
      clearFade()
      globalThis.window?.removeEventListener?.('focus', wake)
      globalThis.document?.removeEventListener?.('visibilitychange', wake)
    },
  }
}
