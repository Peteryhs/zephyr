import {
  BACKWATER_URL,
  GLASS_DEFAULTS,
  GLASS_KEYS,
  LEGACY_GLASS_DEFAULTS,
  PHASES,
  QUALITY,
  SCHEMA_VERSION,
  SKIN_COLORS,
  SKIN_DEFAULTS,
  SKIN_SLIDERS,
  STORE_KEYS,
  WEATHER_LABEL,
  isOurTheme,
  phaseThemeName,
} from './constants.js'

const HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i

// Old Glass stored opacity; Gruvbox stores transparency so zero keeps its painting.
export const migrateGruvboxTint = (look, palette) => {
  if (look !== 'glass') return null
  const n = Number(palette?.tint)
  const opacity = Number.isFinite(n) ? Math.min(0.97, Math.max(0.4, n)) : LEGACY_GLASS_DEFAULTS.tint
  return { ...LEGACY_GLASS_DEFAULTS, ...palette, tint: Number((1 - opacity).toFixed(4)) }
}

const hashStr = str => {
  let h = 2166136261
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(36)
}

export const snippetLegacyId = entry =>
  [entry?.title || '', entry?.value || '', entry?.note || ''].join('|').slice(0, 300)

export const normalizePinEntry = raw => {
  if (!raw || typeof raw !== 'object') return null
  const title = raw.title == null ? '' : String(raw.title)
  const value = raw.value == null ? '' : String(raw.value)
  const note = raw.note == null ? '' : String(raw.note)
  const source = raw.source == null ? '' : String(raw.source)
  const tone = raw.tone === 'accent' ? 'accent' : 'plain'
  const body = raw.body == null ? '' : String(raw.body)
  const legacy = snippetLegacyId({ title, value, note })
  const id = typeof raw.id === 'string' && raw.id ? raw.id : legacy
  if (!id) return null
  return {
    id,
    title,
    value,
    note,
    ...(source ? { source } : {}),
    ...(tone !== 'plain' ? { tone } : {}),
    ...(body ? { body } : {}),
  }
}

// Keep legacy IDs intact; disambiguate distinct colliding entries instead of dropping them.
export const dedupePins = list => {
  if (!Array.isArray(list)) return []
  const out = []
  const seen = new Map()
  for (const raw of list) {
    const entry = normalizePinEntry(raw)
    if (!entry) continue
    const sig = JSON.stringify([entry.title, entry.value, entry.note, entry.source || '', entry.tone || 'plain', entry.body || ''])
    if (!seen.has(entry.id)) {
      seen.set(entry.id, sig)
      out.push(entry)
      continue
    }
    if (seen.get(entry.id) === sig) continue
    let candidate = `${entry.id}#${hashStr(sig)}`
    let n = 1
    while (seen.has(candidate) && seen.get(candidate) !== sig) {
      n += 1
      candidate = `${entry.id}#${hashStr(sig + ':' + n)}`
    }
    if (!seen.has(candidate)) {
      seen.set(candidate, sig)
      out.push({ ...entry, id: candidate })
    }
  }
  return out
}

export const sanitizeSkinData = (raw, fallbackImage = BACKWATER_URL) => {
  const out = { ...SKIN_DEFAULTS, image: fallbackImage || SKIN_DEFAULTS.image }
  if (!raw || typeof raw !== 'object') return out
  for (const [k, , lo, hi] of SKIN_SLIDERS) {
    const n = Number(raw[k])
    if (Number.isFinite(n)) out[k] = Math.min(hi, Math.max(lo, n))
  }
  for (const [k] of SKIN_COLORS) {
    const v = raw[k]
    if (typeof v === 'string' && HEX_COLOR_RE.test(v.trim())) out[k] = v.trim()
  }
  if (raw.fit === 'contain' || raw.fit === 'cover') out.fit = raw.fit
  for (const k of ['posX', 'posY']) {
    const n = Number(raw[k])
    if (Number.isFinite(n)) out[k] = Math.min(100, Math.max(0, n))
  }
  if (typeof raw.image === 'string' && raw.image && raw.image !== 'data:,') out.image = raw.image
  return out
}

export const sanitizeGlassData = (raw, defaults = GLASS_DEFAULTS) => {
  const out = { ...defaults }
  if (!raw || typeof raw !== 'object') return out
  for (const key of GLASS_KEYS) {
    const v = raw[key]
    if (key === 'tint') {
      const n = Number(v)
      if (Number.isFinite(n)) out.tint = Math.min(0.92, Math.max(0, n))
    } else if (key === 'thumb') {
      if (typeof v === 'string' && v.startsWith('data:image/')) out.thumb = v
    } else if (typeof v === 'string' && HEX_COLOR_RE.test(v.trim())) {
      out[key] = v.trim()
    }
  }
  return out
}

export const sanitizeShelfTile = raw => {
  if (!raw || typeof raw !== 'object') return null
  const w = Number(raw.w)
  const widthPatch = Number.isFinite(w) && w >= 60 && w <= 900 ? { w: Math.round(w) } : {}
  if (raw.type === 'template' && typeof raw.id === 'string' && raw.id) {
    return { type: 'template', id: raw.id, ...widthPatch }
  }
  if (raw.type === 'snip' || (raw.entry && typeof raw.entry === 'object')) {
    const entry = normalizePinEntry(raw.entry || raw)
    if (!entry) return null
    return { type: 'snip', id: entry.id, entry, ...widthPatch }
  }
  if (raw.type === 'status' || typeof raw.key === 'string') {
    const key = typeof raw.key === 'string' ? raw.key : typeof raw.id === 'string' ? raw.id : ''
    if (!key) return null
    const label = typeof raw.lastLabel === 'string' && raw.lastLabel
      ? raw.lastLabel
      : typeof raw.label === 'string' && raw.label
        ? raw.label
        : key
    return { type: 'status', key, label, lastLabel: label, ...widthPatch }
  }
  return null
}

export const sanitizeShelf = raw => {
  const cleanList = arr => (Array.isArray(arr) ? arr.map(sanitizeShelfTile).filter(Boolean).slice(0, 4) : [])
  if (!raw || typeof raw !== 'object') return { above: [], below: [] }
  return { above: cleanList(raw.above), below: cleanList(raw.below) }
}

export const defaultHostThemeForShell = shell => (shell === 'portal' ? 'portal' : 'nous')

export const validHostTheme = name =>
  typeof name === 'string' && name.trim() && !isOurTheme(name.trim()) ? name.trim() : null

// Validate and migrate existing storage BEFORE painting or persisting defaults.
// Legacy rollback keys (glass, glassBackdrop, phasePin, lookWeather, collapseWork,
// turnTimes, liveStarts, recents, hermesTheme, zephyr.arc.v1) are preserved untouched.
export function migrateStorage(ctx, shell = 'portal') {
  const get = (key, fallback = undefined) => ctx.storage.get(key, fallback)
  const storedLook = get(STORE_KEYS.look, undefined)
  const storedGlass = get('glass', undefined)
  const existingTint = get('gruvboxTint', undefined)
  const migratedTint = migrateGruvboxTint(storedLook, storedGlass)

  if (migratedTint) {
    // Write palette first so interrupted restarts never re-invert transparency or drop palette.
    const nextTint = existingTint && typeof existingTint === 'object'
      ? sanitizeGlassData(existingTint, LEGACY_GLASS_DEFAULTS)
      : sanitizeGlassData(migratedTint, LEGACY_GLASS_DEFAULTS)
    ctx.storage.set('gruvboxTint', nextTint)
    ctx.storage.set(STORE_KEYS.look, 'gruvbox')
  }

  // Explicitly preserve saved Skin / skinImage precedence for Custom look.
  const rawSkinImage = get(STORE_KEYS.skinImage, undefined)
  const rawSkin = get(STORE_KEYS.skin, undefined)
  if (rawSkin && typeof rawSkin === 'object') {
    const sanitizedSkin = sanitizeSkinData(
      rawSkinImage && typeof rawSkinImage === 'string' && rawSkinImage.startsWith('data:image/') && (!rawSkin.image || rawSkin.image === 'data:,')
        ? { ...rawSkin, image: rawSkinImage }
        : rawSkin
    )
    if (JSON.stringify(sanitizedSkin) !== JSON.stringify(rawSkin)) {
      ctx.storage.set(STORE_KEYS.skin, sanitizedSkin)
    }
  } else if (typeof rawSkinImage === 'string' && rawSkinImage.startsWith('data:image/')) {
    ctx.storage.set(STORE_KEYS.skin, sanitizeSkinData({ image: rawSkinImage }))
  }

  // Preserve skyPhase vs legacy phasePin precedence (explicit `null` means live clock;
  // legacy Aurora runs stored `phasePin: 'night'`, which must not turn into a Sky hold).
  const rawSkyPhase = get('skyPhase', undefined)
  const legacyAurora = get('aurora', false) === true
  if (rawSkyPhase === undefined) {
    const legacyPin = get('phasePin', undefined)
    if (!legacyAurora && typeof legacyPin === 'string' && PHASES.includes(legacyPin)) {
      ctx.storage.set('skyPhase', legacyPin)
    }
  } else if (rawSkyPhase !== null && !PHASES.includes(rawSkyPhase)) {
    const legacyPin = get('phasePin', undefined)
    ctx.storage.set('skyPhase', !legacyAurora && typeof legacyPin === 'string' && PHASES.includes(legacyPin) ? legacyPin : null)
  }

  // Dedupe pins while preserving legacy IDs and colliding distinct records.
  const rawPins = get(STORE_KEYS.pins, undefined)
  if (Array.isArray(rawPins)) {
    const cleanedPins = dedupePins(rawPins)
    if (JSON.stringify(cleanedPins) !== JSON.stringify(rawPins)) {
      ctx.storage.set(STORE_KEYS.pins, cleanedPins)
    }
  }

  // Validate shelf collections (above/below, max 4, keep unrecognized status keys + lastLabel).
  const rawShelf = get(STORE_KEYS.shelf, undefined)
  if (rawShelf && typeof rawShelf === 'object') {
    const cleanedShelf = sanitizeShelf(rawShelf)
    if (JSON.stringify(cleanedShelf) !== JSON.stringify(rawShelf)) {
      ctx.storage.set(STORE_KEYS.shelf, cleanedShelf)
    }
  }

  // Preserve statusPin while seeding statusPins if absent.
  const rawStatusPin = get('statusPin', undefined)
  const rawStatusPins = get(STORE_KEYS.statusPins, undefined)
  if (!Array.isArray(rawStatusPins) && typeof rawStatusPin === 'string' && rawStatusPin.trim()) {
    ctx.storage.set(STORE_KEYS.statusPins, [{ key: rawStatusPin.trim(), label: rawStatusPin.trim(), source: 'legacy-pin' }])
  }

  // Validate per-profile Hermes theme fallback map from legacy `hermesTheme`.
  const legacyHostTheme = validHostTheme(get('hermesTheme', undefined))
  const rawThemes = get(STORE_KEYS.hermesThemes, undefined)
  const cleanThemes = {}
  if (rawThemes && typeof rawThemes === 'object' && !Array.isArray(rawThemes)) {
    for (const [prof, name] of Object.entries(rawThemes)) {
      const valid = validHostTheme(name)
      if (valid) cleanThemes[prof] = valid
    }
  }
  if (!cleanThemes.default && legacyHostTheme) {
    cleanThemes.default = legacyHostTheme
  }
  if (legacyHostTheme || Object.keys(cleanThemes).length) {
    ctx.storage.set(STORE_KEYS.hermesThemes, cleanThemes)
  }

  // Validate weather / quality / homeCard enums only when already stored (don't write defaults yet).
  const rawWeather = get(STORE_KEYS.weather, undefined)
  if (rawWeather !== undefined && !Object.hasOwn(WEATHER_LABEL, rawWeather)) {
    ctx.storage.set(STORE_KEYS.weather, 'live')
  }
  const rawQuality = get(STORE_KEYS.quality, undefined)
  if (rawQuality !== undefined && !Object.hasOwn(QUALITY, rawQuality)) {
    ctx.storage.set(STORE_KEYS.quality, 'balanced')
  }

  // Legacy away check respects old `hermesTheme` if set, without writing a bogus theme.
  const domTheme = typeof document !== 'undefined' ? (document.documentElement?.dataset?.hermesTheme || '') : ''
  const isLegacyPhaseTheme = PHASES.some(p => domTheme === phaseThemeName(p))
  if (isLegacyPhaseTheme) {
    const matched = PHASES.find(p => domTheme === phaseThemeName(p))
    if (matched) ctx.storage.set('skyPhase', matched)
  }

  // Persist schema version marker ONLY after migrated values are written and read back.
  if (get(STORE_KEYS.schemaVersion, null) !== SCHEMA_VERSION) {
    ctx.storage.set(STORE_KEYS.schemaVersion, SCHEMA_VERSION)
    get(STORE_KEYS.schemaVersion, null)
  }

  return {
    migratedTint: Boolean(migratedTint),
    fallbackHostTheme: legacyHostTheme || defaultHostThemeForShell(shell),
  }
}
