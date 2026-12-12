// ══ §1 CONSTANTS, PALETTES & SHARED CONFIGURATION ═════════════════════════

export const SCHEMA_VERSION = 2

export const STORE_KEYS = {
  pins: 'pins',
  auto: 'auto',
  tint: 'tint',
  sky: 'sky',
  chrome: 'chrome',
  replyGround: 'replyGround',
  look: 'look',
  schedule: 'sceneSchedule',
  margins: 'margins',
  collapseWork: 'collapseWork',
  motion: 'motion',
  agentLight: 'agentLight',
  glSky: 'glSky',
  weather: 'weather',
  quality: 'quality',
  statusDock: 'statusDock',
  library: 'library',
  libraryOpen: 'libraryOpen',
  home: 'home',
  homeCard: 'homeCard',
  skin: 'skin',
  skinImage: 'skinImage',
  shelf: 'shelf',
  recents: 'recents',
  recentsByScope: 'recentsByScope',
  schemaVersion: 'schemaVersion',
  hermesThemes: 'hermesThemes',
  statusPins: 'statusPins',
}

// Display-encoded multiplier shared with the painted fallback. At 0.4 even a
// white sky pixel remains dark enough for the light foreground to read over it.
export const SKY_DISPLAY_BRIGHTNESS = 0.4

export const PHASES = ['dawn', 'sunrise', 'day', 'dusk', 'night']   // sunrise is only ever held, never picked by the clock

// Surfaces carry ALPHA on purpose: the sky below is the ground now, and an
// opaque fill would hide it. Text, borders, accent and rings stay opaque, so
// legibility never depends on what the sky is doing.
export const GROUNDS = {
  dawn: {
    background: 'rgba(30, 26, 44, 0.72)', foreground: '#ece9f4', card: 'rgba(38, 32, 54, 0.68)', cardForeground: '#ece9f4',
    muted: 'rgba(52, 44, 70, 0.55)', mutedForeground: '#c3bcd4', popover: 'rgba(34, 29, 48, 0.88)', popoverForeground: '#ece9f4',
    primary: '#e8a07a', primaryForeground: '#0f172a', secondary: 'rgba(60, 50, 78, 0.55)', secondaryForeground: '#ddd7e8',
    accent: '#e8a07a', accentForeground: '#0f172a', border: '#3b3450', input: 'rgba(52, 44, 70, 0.55)', ring: '#e8a07a',
    destructive: '#d9534f', destructiveForeground: '#fff5f5',
    sidebarBackground: 'rgba(26, 22, 38, 0.60)', sidebarBorder: '#332c47', userBubble: 'rgba(46, 39, 62, 0.62)', userBubbleBorder: '#3a3350'
  },
  sunrise: {
    background: 'rgba(36, 27, 28, 0.72)', foreground: '#f6ece4', card: 'rgba(44, 33, 33, 0.68)', cardForeground: '#f6ece4',
    muted: 'rgba(62, 47, 46, 0.55)', mutedForeground: '#cdb9ad', popover: 'rgba(40, 30, 30, 0.88)', popoverForeground: '#f6ece4',
    primary: '#f2b36b', primaryForeground: '#1a1008', secondary: 'rgba(70, 53, 50, 0.55)', secondaryForeground: '#eadbd0',
    accent: '#f2b36b', accentForeground: '#1a1008', border: '#4a3a38', input: 'rgba(62, 47, 46, 0.55)', ring: '#f2b36b',
    destructive: '#d9534f', destructiveForeground: '#fff5f5',
    sidebarBackground: 'rgba(30, 22, 23, 0.60)', sidebarBorder: '#3e302f', userBubble: 'rgba(52, 39, 38, 0.62)', userBubbleBorder: '#4b3b39'
  },
  day: {
    background: 'rgba(19, 28, 42, 0.72)', foreground: '#e6eefa', card: 'rgba(26, 37, 54, 0.68)', cardForeground: '#e6eefa',
    muted: 'rgba(38, 52, 74, 0.55)', mutedForeground: '#a9bccf', popover: 'rgba(23, 33, 48, 0.88)', popoverForeground: '#e6eefa',
    primary: '#9dc4e8', primaryForeground: '#0f172a', secondary: 'rgba(44, 60, 84, 0.55)', secondaryForeground: '#d5e2f0',
    accent: '#9dc4e8', accentForeground: '#0f172a', border: '#2c3f57', input: 'rgba(38, 52, 74, 0.55)', ring: '#9dc4e8',
    destructive: '#d9534f', destructiveForeground: '#fff5f5',
    sidebarBackground: 'rgba(16, 24, 36, 0.60)', sidebarBorder: '#25374d', userBubble: 'rgba(32, 44, 62, 0.62)', userBubbleBorder: '#314661'
  },
  dusk: {
    background: 'rgba(13, 11, 20, 0.82)', foreground: '#f5e7e0', card: 'rgba(21, 17, 27, 0.80)', cardForeground: '#f5e7e0',
    muted: 'rgba(34, 26, 38, 0.62)', mutedForeground: '#bfa4a4', popover: 'rgba(15, 13, 21, 0.94)', popoverForeground: '#f5e7e0',
    primary: '#e6863f', primaryForeground: '#140d08', secondary: 'rgba(42, 32, 46, 0.62)', secondaryForeground: '#e8d2cf',
    accent: '#e6863f', accentForeground: '#140d08', border: '#33242e', input: 'rgba(34, 26, 38, 0.62)', ring: '#e6863f',
    destructive: '#e05a52', destructiveForeground: '#fff5f5',
    sidebarBackground: 'rgba(9, 8, 14, 0.72)', sidebarBorder: '#2b1f28', userBubble: 'rgba(30, 23, 34, 0.74)', userBubbleBorder: '#3a2833'
  },
  night: {
    background: 'rgba(10, 18, 38, 0.72)', foreground: '#ffffff', card: 'rgba(10, 16, 36, 0.76)', cardForeground: '#ffffff',
    muted: 'rgba(18, 28, 52, 0.55)', mutedForeground: '#cbd5e1', popover: 'rgba(10, 16, 36, 0.92)', popoverForeground: '#ffffff',
    primary: '#b9c7e8', primaryForeground: '#0f172a', secondary: 'rgba(22, 34, 62, 0.55)', secondaryForeground: '#f1f5f9',
    accent: '#b9c7e8', accentForeground: '#0f172a', border: '#1c2a44', input: 'rgba(14, 22, 42, 0.65)', ring: '#b9c7e8',
    destructive: '#c9564f', destructiveForeground: '#fff5f5',
    sidebarBackground: 'rgba(8, 14, 30, 0.68)', sidebarBorder: '#18243c', userBubble: 'rgba(12, 20, 44, 0.75)', userBubbleBorder: '#1e3056'
  }
}

export const PHASE_ACCENT = Object.fromEntries(PHASES.map(phase => [phase, GROUNDS[phase].accent]))

export const SKY_THEME = 'zephyr-sky'
export const GRUVBOX_THEME = 'zephyr-gruvbox'
export const AURORA_THEME = 'zephyr-aurora'
export const AURORA_NIGHT = [15, 16, 33]
export const AURORA_ACCENT = '#8fdcc8'
export let AURORA_LOOK = false
export const setAuroraLook = on => { AURORA_LOOK = Boolean(on) }

export const AURORA_GROUNDS = {
  background: 'rgba(13, 14, 32, 0.72)', foreground: '#ffffff', card: 'rgba(16, 17, 38, 0.76)', cardForeground: '#ffffff',
  muted: 'rgba(24, 26, 54, 0.55)', mutedForeground: '#cdd2ee', popover: 'rgba(14, 15, 34, 0.92)', popoverForeground: '#ffffff',
  primary: AURORA_ACCENT, primaryForeground: '#0f1024', secondary: 'rgba(28, 30, 62, 0.55)', secondaryForeground: '#eef0fb',
  accent: AURORA_ACCENT, accentForeground: '#0f1024', border: '#262a52', input: 'rgba(18, 20, 44, 0.65)', ring: AURORA_ACCENT,
  destructive: '#c9564f', destructiveForeground: '#fff5f5',
  sidebarBackground: 'rgba(10, 11, 26, 0.68)', sidebarBorder: '#20244a', userBubble: 'rgba(22, 24, 52, 0.75)', userBubbleBorder: '#2c3160'
}
export const GRUVBOX_ACCENT = '#fe8019'

export let BACKWATER_URL = 'data:,'
export const setBackwaterUrl = url => { BACKWATER_URL = url || 'data:,' }
export const BACKWATER_FILE = 'backwater.jpg'

export const GB = {
  bg0h: [29, 32, 33], bg0: [40, 40, 40], bg0s: [50, 48, 47], bg1: [60, 56, 54],
  bg2: [80, 73, 69], bg3: [102, 92, 84], bg4: [124, 111, 100],
  gray: [146, 131, 116], fg0: [251, 241, 199], fg1: [235, 219, 178], fg2: [213, 196, 161],
  fg3: [189, 174, 147], fg4: [168, 153, 132],
  red: '#fb4934', green: '#b8bb26', yellow: '#fabd2f', blue: '#83a598',
  purple: '#d3869b', aqua: '#8ec07c', orange: '#fe8019'
}
export const gbA = (rgb, a) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`
export const RIVER = { deep: [13, 23, 19], pane: [19, 32, 26], card: [27, 43, 35], bubble: [38, 58, 46] }
export const RIVER_EDGE = '#466553'

export const SKIN_DEFAULTS = {
  image: BACKWATER_URL,
  fit: 'cover',
  posX: 46,
  posY: 45,
  scrim: 0.31,
  blur: 18,
  saturate: 1.3,
  brightness: 0.90,
  chrome: 0.74,
  sidebar: 0.74,
  card: 0.78,
  bubble: 0.78,
  ground: '#16261e',
  deeper: '#0c1612',
  cardTint: '#1d3328',
  bubbleTint: '#2b4636',
  edge: '#4f7360',
  accent: '#fe8019',
  ink: '#fbf1c7',
  ink2: '#ebdbb2'
}
export const SKIN_SLIDERS = [
  ['scrim', 'Picture scrim', 0, 0.9, 0.01],
  ['blur', 'Glass blur (px)', 0, 40, 1],
  ['saturate', 'Glass saturation', 0.5, 2, 0.05],
  ['brightness', 'Glass brightness', 0.5, 1.1, 0.01],
  ['chrome', 'Chat pane opacity', 0.4, 1, 0.01],
  ['sidebar', 'Sidebar opacity', 0.4, 1, 0.01],
  ['card', 'Card opacity', 0.4, 1, 0.01],
  ['bubble', 'Your message opacity', 0.4, 1, 0.01]
]
export const SKIN_COLORS = [
  ['ground', 'Chat ground'],
  ['deeper', 'Sidebar ground'],
  ['cardTint', 'Card'],
  ['bubbleTint', 'Your messages'],
  ['edge', 'Edges'],
  ['accent', 'Accent'],
  ['ink', 'Text'],
  ['ink2', 'Quiet text']
]

export const LEGACY_GLASS_DEFAULTS = {
  ground: '#1f0b06', deeper: '#170805', cardTint: '#2c130b', bubbleTint: '#3b1a10', edge: '#5b2a1b',
  accent: '#e2704a', ink: '#edd1b3', ink2: '#d6b597', quiet: '#a8846c', link: '#7fa3bc', code: '#e6a3ac', quote: '#9db07c',
  tint: 0.92, thumb: ''
}
export const GLASS_DEFAULTS = {
  ground: '#282828', deeper: '#1d2021', cardTint: '#3c3836', bubbleTint: '#504945', edge: '#665c54',
  accent: '#fe8019', ink: '#ebdbb2', ink2: '#d5c4a1', quiet: '#bdae93', link: '#83a598', code: '#d3869b', quote: '#8ec07c',
  tint: 0, thumb: ''
}
export const GLASS_KEYS = Object.keys(GLASS_DEFAULTS)

export const APPEARANCE_LOOKS = [
  { id: 'sky', label: 'Sky', description: 'Follows the sun', preview: 'linear-gradient(165deg, #2473a0, #8ec7d4 65%, #e3cd9d)' },
  { id: 'aurora', label: 'Aurora', description: 'Northern lights', preview: 'linear-gradient(117deg, #10192c 15%, #458f7b 26%, #8dc8a3 29%, #353454 39%, #10192c 60%)' },
  { id: 'gruvbox', label: 'Gruvbox', description: 'Painting or desktop tint', preview: 'linear-gradient(165deg, #767b52 35%, #aa9a6d 36%, #aa9a6d 56%, #4d593c 57%, #353a2e)' },
  { id: 'custom', label: 'Custom', description: 'Your picture & colours', preview: 'var(--ui-widget-surface-background)' }
]

export const phaseThemeName = phase => `zephyr-${phase}`
export const isOurTheme = name =>
  name === SKY_THEME ||
  PHASES.some(p => name === phaseThemeName(p)) ||
  name === GRUVBOX_THEME ||
  name === AURORA_THEME

export const PHASE_BLURB = {
  dawn: 'before sunrise',
  sunrise: 'just after sunrise',
  day: 'daylight',
  dusk: 'after sunset',
  night: 'after dark'
}

export const WEATHER_PRESETS = {
  clear:    { cu: 0.00, sc: 0.00, st: 0.00, dark: 0.0, ac: 0.00, as: 0.00, ci: 0.00, cc: 0.00, cs: 0.00, haze: 0.04, rain: 0 },
  fair:     { cu: 0.45, sc: 0.00, st: 0.00, dark: 0.0, ac: 0.00, as: 0.00, ci: 0.25, cc: 0.00, cs: 0.00, haze: 0.06, rain: 0 },
  cirrus:   { cu: 0.00, sc: 0.00, st: 0.00, dark: 0.0, ac: 0.10, as: 0.00, ci: 0.85, cc: 0.30, cs: 0.20, haze: 0.06, rain: 0 },
  partly:   { cu: 0.70, sc: 0.30, st: 0.00, dark: 0.1, ac: 0.30, as: 0.00, ci: 0.40, cc: 0.00, cs: 0.10, haze: 0.08, rain: 0 },
  cloudy:   { cu: 0.30, sc: 0.85, st: 0.10, dark: 0.3, ac: 0.40, as: 0.30, ci: 0.20, cc: 0.00, cs: 0.20, haze: 0.12, rain: 0 },
  overcast: { cu: 0.00, sc: 0.55, st: 0.90, dark: 0.45, ac: 0.10, as: 0.80, ci: 0.00, cc: 0.00, cs: 0.30, haze: 0.22, rain: 0 },
  rain:     { cu: 0.10, sc: 0.40, st: 1.00, dark: 0.75, ac: 0.00, as: 0.90, ci: 0.00, cc: 0.00, cs: 0.00, haze: 0.38, rain: 0.8 },
  storm:    { cu: 1.00, sc: 0.60, st: 0.70, dark: 1.00, ac: 0.00, as: 0.80, ci: 0.00, cc: 0.00, cs: 0.00, haze: 0.30, rain: 1.0 },
  fog:      { cu: 0.00, sc: 0.10, st: 1.00, dark: 0.2, ac: 0.00, as: 0.30, ci: 0.00, cc: 0.00, cs: 0.00, haze: 0.75, rain: 0 }
}
export const WEATHER_ORDER = ['live', 'clear', 'fair', 'partly', 'cloudy', 'cirrus', 'overcast', 'rain', 'storm', 'fog']
export const WEATHER_LABEL = {
  live: 'Live weather', clear: 'Clear', fair: 'Fair-weather cumulus', partly: 'Partly cloudy', cloudy: 'Cloudy',
  cirrus: 'Cirrus', overcast: 'Overcast', rain: 'Rain', storm: 'Storm', fog: 'Fog'
}

export const QUALITY = {
  low: { res: 0.18, maxSide: 480, fps: 4 },
  balanced: { res: 0.25, maxSide: 720, fps: 8 },
  high: { res: 0.4, maxSide: 1100, fps: 16 }
}
export const QUALITY_ORDER = ['low', 'balanced', 'high']

export const SYNTH_SEQUENCE = ['fair', 'partly', 'cirrus', 'fair', 'partly', 'cloudy', 'partly', 'clear', 'fair', 'overcast', 'partly', 'cirrus']
export const TONES = { accent: 'accent', plain: 'plain' }

export const ZEPHYR_MARK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="14 13 36 38" width="100%" height="100%" style="display:block" aria-hidden="true">'
  + '<clipPath id="zfm-zc"><rect x="15.2" y="14.2" width="33.6" height="35.6"/></clipPath>'
  + '<g clip-path="url(#zfm-zc)" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linejoin="miter" stroke-miterlimit="10">'
  + '<path d="M17 16h30L26.6 48"/><path d="M37.4 16 17 48h30"/>'
  + '</g></svg>'
export const GITHUB_MARK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="100%" height="100%" style="display:block" fill="currentColor" aria-hidden="true">'
  + '<path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>'
export const AUTHORS = [{ name: 'Peter', github: 'Peteryhs' }, { name: 'Ali', github: 'anaqvi02' }]

export const TRANSPARENT_HERMES_WINDOWS = new Set(['overlay', 'hud', 'quick', 'wake'])

export function isTransparentHermesWindow(
  search = typeof window !== 'undefined' && window?.location?.search !== undefined
    ? window.location.search
    : (typeof location !== 'undefined' ? location.search : '')
) {
  try {
    return TRANSPARENT_HERMES_WINDOWS.has(new URLSearchParams(search || '').get('win'))
  } catch {
    return false
  }
}
