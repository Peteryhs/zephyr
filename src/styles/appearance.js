import { AURORA_ACCENT, AURORA_LOOK, GB, SKY_DISPLAY_BRIGHTNESS } from '../constants.js'
import {
  GLASS,
  LOOK_MODE,
  SKIN,
  SKY_STYLE_IDS,
  gbHex,
  glassChromeCss,
  glassLayers,
  gruvboxLayers,
  gruvboxMaterial,
  gruvboxTinted,
  hexTriple,
  materialVars,
  skinNumber,
  zephyrMaterial,
} from '../material.js'
import { blendRgb, cssRgb, cssRgba, horizonTiltAt, phaseAt, skyAt } from '../solar.js'
import { classicBackdropCss, classicChromeCss } from './classic.js'
import { portalBackdropCss, portalChromeCss } from './portal.js'

// ══ §5 APP CSS (skyStyleFor: Portal + Classic materials & layers) ═══════════

export const gruvboxTextCss = () => [
  ":is([data-slot='aui_assistant-message-content'], [data-slot='aui_user-message-root'], [data-slot='user-message']) :is(h1, h2, h3, h4, h5, h6) {",
  `  color: ${gruvboxTinted() ? GLASS.ink : '#b8bb26'} !important;`,
  '}',
  ":is([data-slot='aui_assistant-message-content'], [data-slot='aui_user-message-root'], [data-slot='user-message']) :is(strong, b) {",
  `  color: ${gruvboxTinted() ? GLASS.ink : '#fbf1c7'} !important;`,
  '}',
  ":is([data-slot='aui_assistant-message-content'], [data-slot='aui_user-message-root'], [data-slot='user-message']) a {",
  `  color: ${gruvboxTinted() ? GLASS.link : '#83a598'} !important;`,
  '  text-decoration: underline !important;',
  `  text-decoration-color: rgba(${gruvboxTinted() ? hexTriple(GLASS.link) : '131, 165, 152'}, 0.55) !important;`,
  '}',
  ":is([data-slot='aui_assistant-message-content'], [data-slot='aui_user-message-root'], [data-slot='user-message']) :is(code, kbd, samp) {",
  `  color: ${gruvboxTinted() ? GLASS.code : '#d3869b'} !important;`,
  `  background: rgba(${hexTriple(SKIN.deeper)}, ${gruvboxTinted() ? 0.55 : 0.78}) !important;`,
  `  border: 1px solid ${SKIN.edge} !important;`,
  '}',
  ":is([data-slot='aui_assistant-message-content'], [data-slot='aui_user-message-root'], [data-slot='user-message']) pre {",
  `  background: rgba(${hexTriple(SKIN.deeper)}, ${gruvboxTinted() ? 0.6 : 0.90}) !important;`,
  `  border: 1px solid ${SKIN.edge} !important;`,
  `  color: ${gruvboxTinted() ? GLASS.ink : '#ebdbb2'} !important;`,
  '}',
  ":is([data-slot='aui_assistant-message-content'], [data-slot='aui_user-message-root'], [data-slot='user-message']) blockquote {",
  `  border-left: 2px solid ${gruvboxTinted() ? GLASS.quote : '#8ec07c'} !important;`,
  `  color: ${gruvboxTinted() ? GLASS.ink2 : '#d5c4a1'} !important;`,
  '}',
  ":is([data-slot='aui_assistant-message-content'], [data-slot='aui_user-message-root'], [data-slot='user-message']) hr {",
  `  border-color: ${SKIN.edge} !important;`,
  '}',
  `:is([data-slot='aui_assistant-message-content'], [data-slot='aui_user-message-root'], [data-slot='user-message'], [data-slot='assistant-message']) :is(p, li, td, th, dd, dt, figcaption) {`,
  '  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.55), 0 2px 7px rgba(0, 0, 0, 0.38);',
  '}',
  `::selection { background: rgba(${hexTriple(SKIN.accent)}, 0.34); color: ${SKIN.ink}; }`,
]

const auroraFallbackLayers = [
  'html::before {',
  "  content: ''; position: fixed; inset: 0; z-index: -1; pointer-events: none;",
  `  filter: brightness(${SKY_DISPLAY_BRIGHTNESS});`,
  '  background-image:',
  '    radial-gradient(ellipse 85% 62% at 27% 93%, transparent 33%, rgba(57, 220, 151, 0.36) 39%, rgba(91, 247, 166, 0.78) 43%, rgba(73, 173, 175, 0.34) 48%, rgba(124, 75, 189, 0.35) 53%, transparent 61%),',
  '    radial-gradient(ellipse 91% 67% at 77% 105%, transparent 37%, rgba(56, 174, 150, 0.24) 42%, rgba(102, 233, 165, 0.57) 46%, rgba(132, 86, 200, 0.48) 52%, transparent 60%),',
  '    radial-gradient(ellipse 100% 60% at 50% 100%, rgba(26, 87, 89, 0.28), transparent 72%),',
  '    linear-gradient(180deg, #080c20 0%, #10152c 58%, #06101c 100%);',
  '}',
  'body::before { content: none; }',
]

// Animate only the backdrop that this scene already owns. The CSS sky keeps its
// original brightness cap and native window glass never changes OS preferences.
const activeBackdrop = (picture, glass) => {
  if (glass) {
    const alpha = Number((1 - GLASS.tint).toFixed(4))
    return [
      '@property --zf-work-tint { syntax: "<number>"; inherits: false; initial-value: 0; }',
      '@media (prefers-reduced-motion: no-preference) {',
      '  html:root:not([data-zephyr-motion="off"]) body { transition: --zf-work-tint 1.6s ease; }',
      '  html[data-zf-activity="subtle"] body { --zf-work-tint: .035; }',
      '  html[data-zf-activity="expressive"] body { --zf-work-tint: .08; }',
      `  html:root[data-zf-backdrop] body { --zf-glass-a: calc(${alpha} + var(--zf-work-tint)); }`,
      `  html:root[data-hermes-glass-on]:not([data-zf-backdrop]) body { background-color: rgba(${hexTriple(GLASS.ground)}, calc(${alpha} + var(--zf-work-tint))) !important; }`,
      '}',
    ]
  }
  const base = picture ? 1 : SKY_DISPLAY_BRIGHTNESS
  return [
    '@media (prefers-reduced-motion: no-preference) {',
    '  html:not([data-zephyr-motion="off"])::before { transition: scale 2.6s ease-in-out, filter 1.6s ease; }',
    `  html[data-zf-activity="subtle"]::before { scale: 1.025; filter: brightness(${base * .97}) saturate(1.10); }`,
    `  html[data-zf-activity="expressive"]::before { scale: 1.065; filter: brightness(${base * .92}) saturate(1.23); }`,
    '}',
  ]
}

export const skyStyleFor = (date, gl = false, { backdrop = true, chrome = true, split = false, heldPhase } = {}) => {
  const gruv = LOOK_MODE !== 'sunset'
  const glass = gruvboxTinted()
  const sky = skyAt(date)
  const horizonTilt = horizonTiltAt(date)
  const scrim = ((1 - sky.exposure) * 0.08).toFixed(3)
  const phase = heldPhase || phaseAt(date)
  const zf = gruv ? gruvboxMaterial() : zephyrMaterial(sky, phase)
  const density = glass ? '0' : gruv ? String(skinNumber(SKIN.chrome, 0.88)) : Math.min(0.92, 0.55 + 0.35 * sky.exposure + 0.24 * zf.night).toFixed(3)
  const sideDensity = glass ? '0' : gruv ? String(skinNumber(SKIN.sidebar, 0.92)) : Math.min(0.95, 0.65 + 0.28 * sky.exposure + 0.22 * zf.night).toFixed(3)
  const cardDensity = glass ? '0' : gruv ? String(skinNumber(SKIN.card, 0.95)) : Math.min(0.96, 0.68 + 0.26 * sky.exposure + 0.20 * zf.night).toFixed(3)
  const glassPct = n => `${Math.min(100, Math.round(n))}%`

  const backdropSection = [
    ...(backdrop ? [
      'html {',
      `  background-color: ${glass ? 'transparent' : gruv ? '#1d2021' : AURORA_LOOK ? '#050916' : cssRgb(sky.base.map(v => Math.round(v * SKY_DISPLAY_BRIGHTNESS)))};`,
      '}',
      "img[src*='filler-bg0'] { display: none; }",
      ...(gl
        ? ['html::before { content: none; }', 'body::before { content: none; }']
        : glass
          ? glassLayers()
          : gruv
            ? gruvboxLayers()
            : AURORA_LOOK ? auroraFallbackLayers
            : [
              'html::before {',
              "  content: ''; position: fixed; inset: 0; z-index: -1; pointer-events: none;",
              `  filter: brightness(${SKY_DISPLAY_BRIGHTNESS});`,
              '  background-image:',
              '    radial-gradient(150% 80% at 50% 0%, transparent 48%, rgba(6, 14, 32, 0.28) 100%),',
              `    radial-gradient(120% 55% at 28% 98%, ${cssRgba(sky.horizon, 0.28)} 0%, transparent 70%),`,
              `    linear-gradient(${horizonTilt.angle.toFixed(1)}deg, transparent 56%, ${cssRgba(sky.horizon, Math.max(0.12, 0.38 * sky.exposure).toFixed(3))} 80%, ${cssRgba(sky.low, (0.24 * sky.exposure).toFixed(3))} 93%, transparent 100%),`,
              `    linear-gradient(${horizonTilt.streakAngle.toFixed(1)}deg, transparent 48%, ${cssRgba(sky.orb, (0.11 * sky.orbAlpha * sky.exposure).toFixed(3))} 54%, transparent 64%),`,
              `    linear-gradient(${(horizonTilt.angle - 9.2).toFixed(1)}deg, transparent 65%, ${cssRgba(sky.horizon, (0.18 * sky.exposure).toFixed(3))} 83%, transparent 95%),`,
              `    radial-gradient(145% 68% at ${horizonTilt.focalX.toFixed(1)}% ${horizonTilt.focalY.toFixed(1)}%, ${cssRgba(sky.horizon, Math.max(0.10, 0.32 * sky.exposure).toFixed(3))} 0%, transparent 74%),`,
              `    radial-gradient(115% 58% at ${horizonTilt.secondaryX.toFixed(1)}% ${horizonTilt.secondaryY.toFixed(1)}%, ${cssRgba(sky.horizon, (0.16 * sky.exposure).toFixed(3))} 0%, transparent 68%),`,
              `    radial-gradient(95% 48% at ${horizonTilt.ambientX.toFixed(1)}% 99%, ${cssRgba(sky.low, (0.15 * sky.exposure).toFixed(3))} 0%, transparent 64%),`,
              `    linear-gradient(180deg, rgba(0, 0, 0, ${scrim}), rgba(0, 0, 0, ${scrim})),`,
              `    linear-gradient(180deg, ${cssRgb(sky.top)} 0%, ${cssRgb(sky.mid)} 30%, ${cssRgb(sky.low)} 54%, ${cssRgb(sky.horizon)} 80%, ${cssRgb(sky.horizon)} 100%);`,
              '}',
              'body::before {',
              "  content: ''; position: fixed; left: 50%; top: 0; width: 62vmax; height: 62vmax;",
              '  pointer-events: none; z-index: -1;',
              `  filter: brightness(${SKY_DISPLAY_BRIGHTNESS});`,
              '  transform: translate(-50%, calc(var(--zephyr-sun, 40) * 1vh));',
              '  transition: transform 240s linear;',
              `  background: radial-gradient(circle, ${cssRgba(sky.orb, sky.orbAlpha)} 0%, transparent 62%);`,
              '}',
            ]),
      ...(!gl ? activeBackdrop(gruv, glass) : []),
    ] : []),
    ...portalBackdropCss({ backdrop, chrome, gl, gruv, glass, sky, zf }),
    ...classicBackdropCss({ backdrop, chrome, gl, gruv, glass, sky, zf }),
  ]

  const baseTokensSection = [
    ...(chrome ? [
    ':root.dark {',
    `  --theme-neutral-chrome: rgba(${gruv ? hexTriple(SKIN.ground) : '13, 13, 14'}, ${density});`,
    `  --theme-neutral-sidebar: rgba(${gruv ? hexTriple(SKIN.deeper) : '10, 10, 11'}, ${sideDensity});`,
    `  --theme-neutral-card: rgba(${gruv ? hexTriple(SKIN.cardTint) : '22, 22, 24'}, ${cardDensity});`,
    `  --ui-text-primary: ${gruv ? SKIN.ink : '#ffffff'};`,
    '  --ui-text-secondary: var(--zf-ink-2);',
    '  --ui-text-tertiary: var(--zf-ink-3);',
    '  --sidebar-foreground: var(--zf-ink-1);',
    '  --sidebar-accent-foreground: var(--zf-ink-0);',
    '  --sidebar-muted-foreground: var(--zf-ink-2);',
    '  --ui-sidebar-foreground: var(--zf-ink-1);',
    '  --ui-sidebar-accent-foreground: var(--zf-ink-0);',
    '  --ui-sidebar-muted-foreground: var(--zf-ink-2);',
    '  --accent-foreground: var(--zf-ink-1);',
    '  --ui-accent-foreground: var(--zf-ink-1);',
    '}',
    ] : []),
  ]

  const nightAndMaterialSection = chrome ? [
    ':root {',
    `  --zf-tint: ${cssRgb(zf.tint)};`,
    `  --zf-tint-hi: ${cssRgb(zf.tintHi)};`,
    `  --zf-glass: color-mix(in srgb, var(--zf-tint) ${glassPct(84 + 12 * zf.night)}, transparent);`,
    `  --zf-glass-hover: color-mix(in srgb, var(--zf-tint-hi) ${glassPct(88 + 8 * zf.night)}, transparent);`,
    `  --zf-glass-strong: color-mix(in srgb, var(--zf-tint) ${glassPct(94 + 4 * zf.night)}, transparent);`,
    `  --zf-glass-sunk: color-mix(in srgb, var(--zf-tint) ${glassPct(50 + 30 * zf.night)}, transparent);`,
    `  --zf-well: rgba(0, 0, 0, ${(0.16 + 0.08 * zf.night).toFixed(3)});`,
    '  --zf-well-prompt: color-mix(in srgb, var(--zf-tint) 50%, #000);',
    '  --zf-edge: rgba(255, 255, 255, 0.07);',
    '  --zf-side-card: var(--zf-glass);',
    '  --zf-side-card-hi: var(--zf-glass-hover);',
    '  --zf-edge-strong: rgba(255, 255, 255, 0.11);',
    '  --zf-hover: rgba(255, 255, 255, 0.065);',
    `  --zf-hair: ${gruv ? `rgba(${hexTriple(SKIN.edge)}, 0.55)` : 'var(--zf-edge)'};`,
    '  --zf-lift: inset 0 0 0 1px var(--zf-edge), inset 0 1px 0 rgba(255, 255, 255, 0.045);',
    '  --zf-lift-high: inset 0 0 0 1px var(--zf-edge-strong), inset 0 1px 0 rgba(255, 255, 255, 0.06);',
    '  --zf-lift-float: 0 0 0 1px var(--zf-edge-strong), 0 16px 40px rgba(0, 0, 0, 0.34), 0 2px 8px rgba(0, 0, 0, 0.18);',
    '  --zf-frost: blur(1.25rem) saturate(1.35);',
    `  --zf-ink-0: ${cssRgb(zf.ink[0])};`,
    `  --zf-ink-1: ${cssRgb(zf.ink[1])};`,
    `  --zf-ink-2: ${cssRgb(zf.ink[2])};`,
    `  --zf-ink-3: ${cssRgb(zf.ink[3])};`,
    `  --zf-accent: ${AURORA_LOOK ? AURORA_ACCENT : zf.accent};`,
    '  --zf-radius: 12px; --zf-radius-lg: 16px;',
    '}',
    ...materialVars(gruv),
    ...(gruv ? [] : [
      'html:root {',
      `  --zf-m-solid: ${cssRgb(zf.tint)};`,
      '  --zf-m-sheet: var(--zf-glass-strong);',
      '}'
    ]),
    ...(gruv || !AURORA_LOOK || zf.night < 0.02 ? [] : (() => {
      const n = zf.night
      const moon = blendRgb([255, 255, 255], [196, 204, 255], n).join(', ')
      return [
        'html:root.dark {',
        `  --zf-glass: color-mix(in srgb, var(--zf-tint) ${glassPct(84 + 2 * n)}, transparent);`,
        `  --zf-glass-hover: color-mix(in srgb, var(--zf-tint-hi) ${glassPct(88 + 3 * n)}, transparent);`,
        `  --zf-edge: rgba(${moon}, ${(0.07 + 0.03 * n).toFixed(3)});`,
        `  --zf-edge-strong: rgba(${moon}, ${(0.11 + 0.04 * n).toFixed(3)});`,
        `  --theme-neutral-chrome: rgba(${blendRgb([13, 13, 14], [11, 12, 27], n).join(', ')}, ${density});`,
        `  --theme-neutral-sidebar: rgba(${blendRgb([10, 10, 11], [9, 10, 23], n).join(', ')}, ${sideDensity});`,
        `  --theme-neutral-card: rgba(${blendRgb([22, 22, 24], [21, 22, 42], n).join(', ')}, ${cardDensity});`,
        `  --zf-side-card: color-mix(in srgb, var(--zf-tint) ${glassPct(84 - 18 * n)}, transparent);`,
        '}',
      ]
    })()),
  ] : []

  const surfacesSection = chrome ? [
    ...portalChromeCss({ gruv, glass, zf, aurora: AURORA_LOOK, sideDensity, look: LOOK_MODE }),
    ...classicChromeCss({ gruv, aurora: AURORA_LOOK, zf }),
  ] : []

  const detailsSection = chrome ? [
    ...(gruv ? gruvboxTextCss() : []),
    ...(glass ? glassChromeCss() : []),
  ] : []

  const sections = [
    backdropSection,
    baseTokensSection,
    nightAndMaterialSection,
    surfacesSection,
    detailsSection,
  ].map(lines => lines.join('\n'))

  if (split) return sections
  const header = glass
    ? `/* Zephyr · glass. Tint ${GLASS.ground} at ${Number((1 - GLASS.tint).toFixed(4))} over the native window material. */`
    : gruv
      ? `/* Zephyr · gruvbox. The Backwater (${SKIN.fit}), frosted. */`
      : `/* Zephyr sky. Blended for ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}, exposure ${sky.exposure.toFixed(2)}, horizon ${horizonTilt.angle.toFixed(1)}°. */`
  return [header, ...sections.filter(Boolean)].join('\n')
}

const SKY_STEP_MS = 5 * 60 * 1000

export const paintSky = (date, gl = false, opts = {}) => {
  if (typeof document === 'undefined') return
  const backdrop = opts.backdrop !== false
  const chrome = opts.chrome !== false
  if (!backdrop && !chrome) { clearSky(); return }

  const quantized = new Date(Math.floor(date.getTime() / SKY_STEP_MS) * SKY_STEP_MS)
  const sections = skyStyleFor(quantized, gl, { backdrop, chrome, split: true, heldPhase: opts.heldPhase })
  SKY_STYLE_IDS.forEach((id, i) => {
    const existing = document.getElementById(id)
    if (existing) {
      if (existing.textContent !== sections[i]) existing.textContent = sections[i]
    } else {
      const el = document.createElement('style')
      el.id = id
      el.textContent = sections[i]
      document.head.appendChild(el)
    }
  })
}

export const clearSky = () => {
  if (typeof document === 'undefined') return
  for (const id of SKY_STYLE_IDS) document.getElementById(id)?.remove()
}
