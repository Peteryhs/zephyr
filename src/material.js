import {
  AURORA_ACCENT,
  AURORA_NIGHT,
  BACKWATER_URL,
  GB,
  gbA,
  GLASS_DEFAULTS,
  GLASS_KEYS,
  GRUVBOX_THEME,
  LEGACY_GLASS_DEFAULTS,
  PHASES,
  RIVER,
  RIVER_EDGE,
  SKIN_COLORS,
  SKIN_DEFAULTS,
  SKIN_SLIDERS,
  AURORA_LOOK,
  PHASE_ACCENT,
  phaseThemeName,
} from './constants.js'
import { blendRgb, cssRgb, phaseAt } from './solar.js'

// ══ §1b MATERIAL PALETTES & PICTURE BACKDROP ENGINE ═════════════════════════

export let LOOK_MODE = 'sunset'
export const setLookMode = mode => { LOOK_MODE = mode === 'gruvbox' || mode === 'custom' ? mode : 'sunset' }

export let SKIN = { ...SKIN_DEFAULTS }
export let GLASS = { ...GLASS_DEFAULTS }
export const gruvboxTinted = () => LOOK_MODE === 'gruvbox' && GLASS.tint > 0

export const SKY_STYLE_IDS = ['zephyr-sky-style', 'zephyr-chrome-base', 'zephyr-chrome-night', 'zephyr-chrome-material', 'zephyr-chrome-details']
export const ZF_INK = [9, 13, 22]
export const ZF_NIGHT = [20, 21, 25]
export const clamp01 = x => Math.min(1, Math.max(0, x))
export const smooth01 = x => x * x * (3 - 2 * x)

export const SKIN_HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i

export const setSkin = next => {
  const out = { ...SKIN_DEFAULTS }
  for (const key of Object.keys(next || {})) {
    if (!(key in SKIN_DEFAULTS)) continue
    const v = next[key]
    const slider = SKIN_SLIDERS.find(s => s[0] === key)
    if (slider) {
      const n = Number(v)
      if (Number.isFinite(n)) out[key] = Math.min(slider[3], Math.max(slider[2], n))
    } else if (SKIN_COLORS.some(c => c[0] === key)) {
      if (typeof v === 'string' && SKIN_HEX.test(v.trim())) out[key] = v.trim()
    } else if (key === 'fit') {
      if (v === 'contain' || v === 'cover') out[key] = v
    } else if (key === 'posX' || key === 'posY') {
      const n = Number(v)
      if (Number.isFinite(n)) out[key] = Math.min(100, Math.max(0, n))
    } else if (key === 'image') {
      if (typeof v === 'string' && v) out[key] = v
    }
  }
  SKIN = out
}

export const skinNumber = (value, fallback) => (Number.isFinite(Number(value)) ? Number(value) : fallback)

// '#221a16' -> '34, 26, 22' (the app's neutral tokens are bare RGB triples)
export const hexTriple = hex => {
  const h = String(hex || '').replace('#', '')
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0').slice(0, 6)
  return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16) || 0).join(', ')
}

export const picUrl = () => String(SKIN.image || BACKWATER_URL).replace(/"/g, '%22')
export const hexRgb = hex => hexTriple(hex).split(', ').map(Number)
export const mixHex = (a, b, t) => hexRgb(a).map((v, i) => Math.round(v + (hexRgb(b)[i] - v) * t))

export const setGlass = (next, defaults = GLASS_DEFAULTS) => {
  const out = { ...defaults }
  for (const key of GLASS_KEYS) {
    const v = next?.[key]
    if (key === 'tint') { const n = Number(v); if (Number.isFinite(n)) out.tint = Math.min(0.92, Math.max(0, n)) }
    else if (key === 'thumb') { if (typeof v === 'string' && v.startsWith('data:image/')) out.thumb = v }
    else if (typeof v === 'string' && SKIN_HEX.test(v.trim())) out[key] = v.trim()
  }
  GLASS = out
}

// HSL in [0,360) / [0,1] / [0,1] to '#rrggbb'
export const hslHex = (h, s, l) => {
  h = ((h % 360) + 360) % 360
  const k = n => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return '#' + [f(0), f(8), f(4)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('')
}
export const rgbHsl = (r, g, b) => {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}
// The palette a picture implies: its dominant hue becomes the glass, the ink and
// the accent; the strongest hue far from it becomes links. Pure, so testable.
export const glassPaletteFrom = pixels => {
  const bins = new Array(36).fill(0), sat = new Array(36).fill(0)
  let total = 0
  for (let i = 0; i + 2 < pixels.length; i += 4) {
    const [h, s, l] = rgbHsl(pixels[i], pixels[i + 1], pixels[i + 2])
    const w = s * Math.max(0, 1 - Math.abs(l - 0.5) * 2)
    const b = Math.floor(h / 10) % 36
    bins[b] += w; sat[b] += s * w; total += w
  }
  const smooth = bins.map((_, i) => bins[(i + 35) % 36] * 0.5 + bins[i] + bins[(i + 1) % 36] * 0.5)
  const top = smooth.indexOf(Math.max(...smooth))
  const hue = top * 10 + 5
  const vivid = Math.min(1, total / (pixels.length / 4) / 0.35)
  const chroma = Math.max(0.08, (sat[top] / Math.max(bins[top], 1e-6)) * vivid)
  let far = -1, farW = 0
  smooth.forEach((w, i) => { const d = Math.min(Math.abs(i - top), 36 - Math.abs(i - top)); if (d >= 6 && w > farW) { farW = w; far = i } })
  const linkHue = far >= 0 && farW > smooth[top] * 0.08 ? far * 10 + 5 : hue + 180
  const c = x => Math.min(1, x * chroma / 0.75)
  return {
    ground: hslHex(hue, c(0.68), 0.075), deeper: hslHex(hue, c(0.7), 0.055),
    cardTint: hslHex(hue, c(0.55), 0.11), bubbleTint: hslHex(hue, c(0.5), 0.15), edge: hslHex(hue, c(0.42), 0.25),
    accent: hslHex(hue + 2, Math.max(0.35, c(0.72)), 0.6), ink: hslHex(hue + 18, c(0.62), 0.82), ink2: hslHex(hue + 18, c(0.42), 0.72),
    quiet: hslHex(hue + 14, c(0.22), 0.55), link: hslHex(linkHue, Math.max(0.2, c(0.33)), 0.63),
    code: hslHex(hue - 20, Math.max(0.25, c(0.55)), 0.75), quote: hslHex(hue + 70, Math.max(0.15, c(0.25)), 0.6)
  }
}
// The glass colours, as the host theme's tokens (menus, dialogs, inputs).
export const glassGrounds = () => {
  const a = (hex, alpha) => `rgba(${hexTriple(hex)}, ${alpha})`
  return {
    background: a(GLASS.ground, 0.80), foreground: GLASS.ink, card: a(GLASS.cardTint, 0.86), cardForeground: GLASS.ink,
    muted: a(GLASS.cardTint, 0.6), mutedForeground: GLASS.ink2, popover: a(GLASS.deeper, 0.96), popoverForeground: GLASS.ink,
    primary: GLASS.accent, primaryForeground: GLASS.deeper, secondary: a(GLASS.bubbleTint, 0.7), secondaryForeground: GLASS.ink,
    accent: GLASS.accent, accentForeground: GLASS.deeper, border: GLASS.edge, input: a(GLASS.cardTint, 0.7), ring: GLASS.accent,
    destructive: '#e5482f', destructiveForeground: '#fff4ee',
    sidebarBackground: 'transparent', sidebarBorder: a(GLASS.ink, 0.09), userBubble: a(GLASS.ink, 0.05), userBubbleBorder: a(GLASS.ink, 0.1)
  }
}
export const glassSkin = () => ({
  ...SKIN_DEFAULTS, scrim: 0, blur: 0, saturate: 1, brightness: 1,
  chrome: 0.62, sidebar: 0.5, card: 0.7, bubble: 0.8,
  ground: GLASS.ground, deeper: GLASS.deeper, cardTint: GLASS.cardTint, bubbleTint: GLASS.bubbleTint,
  edge: GLASS.edge, accent: GLASS.accent, ink: GLASS.ink, ink2: GLASS.ink2
})

export const materialVars = gruv => {
  const tri = rgb => rgb.join(', ')
  if (!gruv) {
    return [
      'html:root {',
      '  --zf-hi: 255, 255, 255;',
      '  --zf-m-solid: rgb(17, 18, 24);',
      '  --zf-m-tab: rgba(255, 255, 255, 0.10);',
      '  --zf-m-pin-a: rgba(16, 17, 24, 0.46); --zf-m-pin-b: rgba(10, 11, 16, 0.56);',
      '  --zf-m-comp-a: rgba(24, 25, 34, 0.46); --zf-m-comp-b: rgba(14, 15, 22, 0.54);',
      '  --zf-m-bub-a: rgba(255, 255, 255, 0.10); --zf-m-bub-b: rgba(255, 255, 255, 0.07);',
      '  --zf-m-sheet: rgba(14, 15, 22, 0.74);',
      '  --zf-m-on: #11121a;',
      '  --ui-row-active-background: var(--zf-selected, rgba(255, 255, 255, 0.10)) !important;',
      '}'
    ]
  }
  const deep = SKIN.deeper, ground = SKIN.ground, card = SKIN.cardTint, bub = SKIN.bubbleTint
  const g = k => skinNumber(SKIN[k], 0.78)
  return [
    'html:root {',
    `  --zf-hi: ${hexTriple(SKIN.ink)};`,
    `  --zf-m-solid: rgb(${tri(mixHex(deep, ground, 0.6))});`,
    `  --zf-m-tab: rgba(${hexTriple(bub)}, 0.86);`,
    `  --zf-m-pin-a: rgba(${hexTriple(ground)}, ${(g('sidebar') * 0.68).toFixed(3)}); --zf-m-pin-b: rgba(${hexTriple(deep)}, ${(g('sidebar') * 0.78).toFixed(3)});`,
    `  --zf-m-comp-a: rgba(${hexTriple(bub)}, ${(g('chrome') * 0.62).toFixed(3)}); --zf-m-comp-b: rgba(${hexTriple(card)}, ${(g('chrome') * 0.70).toFixed(3)});`,
    `  --zf-m-bub-a: rgba(${hexTriple(bub)}, ${(g('bubble') * 0.60).toFixed(3)}); --zf-m-bub-b: rgba(${hexTriple(card)}, ${(g('bubble') * 0.68).toFixed(3)});`,
    `  --zf-m-sheet: rgba(${tri(mixHex(deep, ground, 0.5))}, ${(g('card') * 0.92).toFixed(3)});`,
    `  --zf-m-on: ${deep};`,
    '  --ui-row-active-background: var(--zf-selected, rgba(255, 255, 255, 0.10)) !important;',
    '}'
  ]
}

export const gbHex = rgb => `#${rgb.map(v => v.toString(16).padStart(2, '0')).join('')}`

export const GRUVBOX_GROUNDS = {
  background: gbA(RIVER.pane, 0.88), foreground: gbHex(GB.fg0),
  card: gbA(RIVER.card, 0.96), cardForeground: gbHex(GB.fg0),
  muted: gbA(GB.bg1, 0.80), mutedForeground: gbHex(GB.fg3),
  popover: gbA(RIVER.deep, 0.98), popoverForeground: gbHex(GB.fg0),
  primary: GB.orange, primaryForeground: gbHex(GB.bg0h),
  secondary: gbA(RIVER.card, 0.90), secondaryForeground: gbHex(GB.fg2),
  accent: GB.orange, accentForeground: gbHex(GB.bg0h),
  border: RIVER_EDGE, input: gbA(RIVER.card, 0.95),
  ring: GB.yellow, destructive: GB.red, destructiveForeground: gbHex(GB.bg0h),
  sidebarBackground: gbA(RIVER.deep, 0.92), sidebarBorder: RIVER_EDGE,
  userBubble: gbA(RIVER.bubble, 0.95), userBubbleBorder: RIVER_EDGE
}

export const gruvboxMaterial = () => ({
  tint: hexRgb(SKIN.ground),
  tintHi: hexRgb(SKIN.bubbleTint),
  ink: [hexRgb(SKIN.ink), hexRgb(SKIN.ink2), gruvboxTinted() ? hexRgb(GLASS.ink2) : GB.fg2, hexRgb(SKIN.ink2)],
  night: 0.2,
  accent: SKIN.accent
})

export const zephyrMaterial = (sky, phase = phaseAt(new Date())) => {
  const peak = Math.max(1, ...sky.top)
  const hue = sky.top.map(v => Math.round((v / peak) * 255))
  const night = clamp01((0.45 - sky.exposure) / 0.27)
  const n = night * night * (3 - 2 * night)
  const grey = smooth01(clamp01((0.32 - sky.exposure) / 0.12))
  const tint = blendRgb(blendRgb(blendRgb(ZF_INK, blendRgb(sky.top, hue, 0.35), 0.16 - 0.06 * n), [3, 5, 10], 0.42 * n), AURORA_LOOK ? AURORA_NIGHT : ZF_NIGHT, grey)
  const tintHi = blendRgb(tint, [255, 255, 255], 0.05 - 0.01 * n)
  const ink = [
    blendRgb([250, 251, 253], hue, 0.04),
    blendRgb([228, 233, 241], hue, 0.08),
    blendRgb([196, 205, 218], hue, 0.13),
    blendRgb([140, 152, 172], hue, 0.18)
  ]
  return { tint, tintHi, ink, night: n, accent: PHASE_ACCENT[phase] }
}

export const gruvboxLayers = () => {
  const scrim = skinNumber(SKIN.scrim, 0.44)
  return [
    'html::before {',
    "  content: ''; position: fixed; inset: 0; z-index: -1; pointer-events: none;",
    '  background-image:',
    `    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0.06 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"),`,
    `    radial-gradient(125% 115% at 50% 42%, rgba(${hexTriple(SKIN.deeper)}, 0) 0%, rgba(${hexTriple(SKIN.deeper)}, ${(scrim * 0.10).toFixed(3)}) 35%, rgba(${hexTriple(SKIN.deeper)}, ${(scrim * 0.32).toFixed(3)}) 55%, rgba(${hexTriple(SKIN.deeper)}, ${(scrim * 0.62).toFixed(3)}) 72%, rgba(${hexTriple(SKIN.deeper)}, ${(scrim * 0.90).toFixed(3)}) 88%, rgba(${hexTriple(SKIN.deeper)}, ${(scrim * 1.05).toFixed(3)}) 100%),`,
    `    linear-gradient(rgba(${hexTriple(SKIN.deeper)}, ${(scrim * 0.70).toFixed(3)}), rgba(${hexTriple(SKIN.deeper)}, ${(scrim * 0.70).toFixed(3)})),`,
    `    var(--zf-pic, url("${BACKWATER_URL}"));`,
    `  background-size: 160px 160px, cover, cover, ${SKIN.fit === 'contain' ? 'contain' : 'cover'};`,
    `  background-position: 0 0, center, center, ${skinNumber(SKIN.posX, 46)}% ${skinNumber(SKIN.posY, 45)}%;`,
    '  background-repeat: repeat, no-repeat, no-repeat, no-repeat;',
    `  background-color: ${SKIN.deeper};`,
    '}',
    'body::before { content: none; }'
  ]
}

export const glassLayers = () => [
  "html, html:root { background: transparent !important; background-color: transparent !important; }",
  `html:root body { background: rgba(${hexTriple(GLASS.ground)}, ${Number((1 - GLASS.tint).toFixed(4))}) !important; }`,
  `html:root:not([data-hermes-glass-on]) body { background: ${GLASS.ground} !important; }`,
  "html::before, body::before { content: none !important; }",
  "html:root [data-contrib-shell], html:root [data-slot='sidebar-wrapper'] { background-color: transparent !important; }",
]

export const glassChromeCss = () => [
  "html:root {",
  `  --zf-glass-rgb: ${hexTriple(GLASS.ground)};`,
  `  --zf-glass-a: ${Number((1 - GLASS.tint).toFixed(4))};`,
  `  --ui-text-tertiary: ${GLASS.quiet} !important;`,
  `  --ui-text-quaternary: rgba(${hexTriple(GLASS.quiet)}, 0.8) !important;`,
  `  --zf-ink-3: ${GLASS.quiet} !important;`,
  `  --zf-side-card: rgba(${hexTriple(GLASS.ink)}, 0.035) !important;`,
  `  --zf-side-card-hi: rgba(${hexTriple(GLASS.ink)}, 0.07) !important;`,
  `  --zf-glass: rgba(${hexTriple(GLASS.ink)}, 0.035) !important;`,
  `  --zf-glass-hover: rgba(${hexTriple(GLASS.ink)}, 0.07) !important;`,
  `  --theme-neutral-card: rgba(${hexTriple(GLASS.ink)}, 0.035) !important;`,
  `  --zf-edge: rgba(${hexTriple(GLASS.ink)}, 0.09) !important;`,
  "  --zf-lift: none !important;",
  "  --zf-lift-high: none !important; --zf-lift-float: none !important; --zf-frost: none !important;",
  "}",
  "html:root *, html:root *::before, html:root *::after { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }",
  "html:root :is([data-slot='aui_assistant-message-content'], [data-slot='aui_user-message-root'], [data-slot='user-message'], [data-slot='assistant-message'], [data-slot='aui_intro'], [data-slot='statusbar'], [data-slot='portal-status-bar']) :is(p, li, td, th, dd, dt, figcaption, h1, h2, h3, span) { text-shadow: none !important; }",
  `::selection { background: rgba(${hexTriple(GLASS.accent)}, 0.38) !important; color: ${GLASS.ink} !important; }`,
  "html:root :is([data-sessions-mode], [data-tour='sessions-sidebar'], [data-slot='sidebar-content']) [class*='place-items-center'] span[role='status']:is([class*='ui-accent'], [aria-label*='session running' i]) {",
  `  background: ${GLASS.accent} !important; background-color: ${GLASS.accent} !important; box-shadow: 0 0 6px rgba(${hexTriple(GLASS.accent)}, 0.55) !important;`,
  "}",
  "html:root :is([data-sessions-mode], [data-tour='sessions-sidebar'], [data-slot='sidebar-content']) [class*='place-items-center'] span[role='status']:is([class*='ui-accent'], [aria-label*='session running' i])::after {",
  `  box-shadow: 0 0 0 1.5px rgba(${hexTriple(GLASS.accent)}, 0.35) !important;`,
  "}",
  "* { scrollbar-color: rgba(" + hexTriple(GLASS.ink) + ", 0.16) transparent; }",
]

export let pictureReady = () => {}
export const setPictureReady = fn => { pictureReady = typeof fn === 'function' ? fn : () => {} }
export let pictureRevision = 0
let pictureSource = null
let pictureSourceUrl = ''
let pictureRequestUrl = ''

export const ensurePictureStyle = url => {
  if (typeof document === 'undefined' || !document.head) return
  let el = document.getElementById('zephyr-picture')
  if (!el) {
    el = document.createElement('style')
    el.id = 'zephyr-picture'
    document.head.appendChild(el)
  }
  const value = `:root { --zf-pic: url("${String(url).replace(/"/g, '%22')}"); }`
  if (el.textContent !== value) { el.textContent = value; pictureRevision += 1 }
}

export const resetPictureCache = () => {
  pictureSource = null
  pictureSourceUrl = ''
  pictureRequestUrl = ''
}

export const preparePictureBackdrop = url => {
  // Returning to the cached picture must also invalidate a different pending
  // decode, or its late callback replaces the picture we just switched to.
  if (url === pictureSourceUrl) { pictureRequestUrl = url; return }
  if (url === pictureRequestUrl || typeof Image === 'undefined') return
  pictureRequestUrl = url
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.onload = () => {
    if (pictureRequestUrl !== url) return
    try {
      const canvas = document.createElement('canvas'), scale = Math.min(1, 64 / Math.max(image.naturalWidth, image.naturalHeight))
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      pictureSource = { url, width: image.naturalWidth, height: image.naturalHeight, pixels: ctx.getImageData(0, 0, canvas.width, canvas.height), gridWidth: canvas.width, gridHeight: canvas.height }
      pictureSourceUrl = url
      pictureReady(url)
    } catch {
      pictureSource = { url, failed: true }
      pictureSourceUrl = url
      pictureReady(url)
    }
  }
  image.onerror = () => {
    if (pictureRequestUrl !== url) return
    pictureSource = { url, failed: true }
    pictureSourceUrl = url
    pictureReady(url)
  }
  image.src = url
}

export const pictureBackdrop = (bounds, filtered = true) => {
  const source = pictureSource
  if (!source || source.url !== String(SKIN.image || BACKWATER_URL) || source.failed) return [[0, 0, 0], [255, 255, 255]]
  const width = Math.max(1, window.innerWidth || 1), height = Math.max(1, window.innerHeight || 1)
  const fallback = { left: (width - Math.min(width, 736)) / (2 * width), top: 0, right: (width + Math.min(width, 736)) / (2 * width), bottom: 1 }
  const region = bounds && ['left', 'top', 'right', 'bottom'].every(key => Number.isFinite(bounds[key])) ? bounds : fallback
  const left = Math.max(0, Math.min(1, region.left)) * width, top = Math.max(0, Math.min(1, region.top)) * height
  const right = Math.max(0, Math.min(1, region.right)) * width, bottom = Math.max(0, Math.min(1, region.bottom)) * height
  if (right <= left || bottom <= top) return [[0, 0, 0], [255, 255, 255]]
  const scale = SKIN.fit === 'contain'
    ? Math.min(width / source.width, height / source.height)
    : Math.max(width / source.width, height / source.height)
  const drawnWidth = source.width * scale, drawnHeight = source.height * scale
  const offsetX = (width - drawnWidth) * skinNumber(SKIN.posX, 46) / 100
  const offsetY = (height - drawnHeight) * skinNumber(SKIN.posY, 45) / 100
  const pixels = source.pixels.data, samples = [], deeper = hexRgb(SKIN.deeper)
  const scrim = skinNumber(SKIN.scrim, 0.31)
  const blend = (a, b, t) => [0, 1, 2].map(i => a[i] * (1 - t) + b[i] * t)
  const chat = filtered && document.documentElement.matches?.("html[data-zf-chat='1']")
  const applyBackdrop = (rgb, sx, sy) => {
    if (rgb.length > 3) rgb = blend(rgb, deeper, 1 - rgb[3] / 255)
    const nx = (sx / width - 0.5) / 1.25, ny = (sy / height - 0.42) / 1.15
    const radius = Math.hypot(nx, ny)
    const stops = [[0, 0], [.35, .10], [.55, .32], [.72, .62], [.88, .90], [1, 1.05]]
    let falloff = stops[stops.length - 1][1]
    for (let i = 1; i < stops.length; i += 1) if (radius <= stops[i][0]) {
      const t = (radius - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0])
      falloff = stops[i - 1][1] * (1 - t) + stops[i][1] * t
      break
    }
    const alpha = 1 - (1 - scrim * falloff) * (1 - scrim * 0.70)
    rgb = blend(rgb, deeper, Math.min(1, alpha))
    if (chat) {
      const luma = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
      const sat = skinNumber(SKIN.saturate, 1.3), brightness = skinNumber(SKIN.brightness, 0.9)
      rgb = rgb.map(v => Math.max(0, Math.min(255, (luma + (v - luma) * sat) * brightness)))
    }
    if (chat) {
      const afterRadius = Math.hypot((sx / width - 0.5) / 1.2, (sy / height - 0.4) / 0.9)
      rgb = blend(rgb, deeper, scrim * (0.45 + 0.50 * Math.min(1, afterRadius)))
    }
    return rgb
  }
  const sampleAt = (sx, sy) => {
    const ix = (sx - offsetX) / drawnWidth * source.gridWidth, iy = (sy - offsetY) / drawnHeight * source.gridHeight
    let rgba = [...deeper, 255]
    if (ix >= 0 && iy >= 0 && ix < source.gridWidth && iy < source.gridHeight) {
      const index = (Math.floor(iy) * source.gridWidth + Math.floor(ix)) * 4
      rgba = [pixels[index], pixels[index + 1], pixels[index + 2], pixels[index + 3]]
    }
    return applyBackdrop(rgba, sx, sy)
  }
  for (let y = 0; y < 16; y += 1) for (let x = 0; x < 16; x += 1) {
    samples.push(sampleAt(left + (x + 0.5) * (right - left) / 16, top + (y + 0.5) * (bottom - top) / 16))
  }
  return [replyMean(samples)]
}
