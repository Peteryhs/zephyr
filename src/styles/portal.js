import { AURORA_ACCENT, SKIN_DEFAULTS } from '../constants.js'
import { GLASS, LOOK_MODE, SKIN, glassChromeCss, gruvboxTinted, hexTriple } from '../material.js'
import { blendRgb, cssRgb } from '../solar.js'

// ══ §5a PORTAL SHELL ADAPTER CSS ═════════════════════════════════════════════
// Coordinates Portal's unlayered --artwork-paint / --portal-surface-canvas /
// backdrop surfaces cleanly across all four (backdrop × chrome) states, plus
// Portal-scoped Focus mode, 46rem reading width, and wide hover sidebar.

// :root:root raises selector specificity to (0, 4, 1) so Zephyr custom properties
// reliably outrank Hermes's :root[data-shell='portal'][data-custom-skin] (0, 3, 0)
// and portal-artwork.css (0, 4, 0) rules without putting !important on every token.
export const portalBackdropCss = ({ backdrop, chrome, gl, gruv, glass, sky, zf }) => {
  const sel = "html:root:root[data-shell='portal'][data-hermes-theme='zephyr-sky']"
  const lines = []
  if (backdrop) {
    lines.push(
      `${sel} {`,
      '  --portal-surface-canvas: transparent;',
      '  --artwork-paint: none;',
      '  --artwork-image: none;',
      '  --artwork-over: none;',
      '  --artwork-panel-noise: none;',
      '  --artwork-stage-noise: none;',
      '  --artwork-veil: transparent;',
      '  --ui-bg-chrome: transparent;',
      '}',
      `${sel} :is([data-contrib-shell], [data-slot='sidebar-wrapper'], [data-tree-group]:not([data-pane-host], [data-composer-owner], [data-zone-pane='sessions'], [data-zone-pane='files'], [data-zone-pane='review'], [data-zone-pane^='preview-tile'], [data-zone-page]), [data-chat-surface], [data-slot='composer-bounds']) {`,
      '  background: transparent !important;',
      '  background-image: none !important;',
      '}',
      `${sel} [data-slot='aui_sticky-prompt-edge'],`,
      `${sel} [data-slot='composer-dock'][data-redesigned-composer]:not([data-popped-out])::before {`,
      '  background: transparent !important;',
      '  background-image: none !important;',
      '}'
    )
    if (!glass) {
      lines.push(
        `${sel} body { background: transparent !important; background-image: none !important; }`
      )
    }
    if (!chrome) {
      // Scenery ON + Zephyr styling OFF: preserve readable Portal UI backings on
      // chrome-less native panels so neutralising --artwork-paint never creates
      // transparent unreadable sidebars, composers, or overlay pages.
      lines.push(
        `${sel} {`,
        '  --portal-sidebar-panel-background: color-mix(in srgb, var(--ui-bg-primary, #14151a) 82%, transparent);',
        '  --portal-composer-fill: color-mix(in srgb, var(--ui-bg-primary, #14151a) 88%, transparent);',
        '}',
        `${sel}:not(.dark) {`,
        '  --portal-sidebar-panel-background: color-mix(in srgb, var(--ui-bg-primary, #f7f8fa) 86%, transparent);',
        '  --portal-composer-fill: color-mix(in srgb, var(--ui-bg-primary, #ffffff) 92%, transparent);',
        '}',
        `${sel} :is([data-overlay-surface][data-page-surface], [data-slot='page-toolbar'], [data-overlay-surface] [data-glass-raised], [data-tree-group][data-zone-page], [data-page-surface] [data-tour='overlay-nav'], .page-sidebar-panel) {`,
        '  background: color-mix(in srgb, var(--ui-bg-primary, #14151a) 92%, transparent) !important;',
        '}',
        `${sel} [data-tree-group]:not([data-pane-host], [data-composer-owner]):is([data-zone-pane='sessions'], [data-zone-pane='files'], [data-zone-pane='review'], [data-zone-pane^='preview-tile']) {`,
        '  background: var(--portal-sidebar-panel-background) !important;',
        '}'
      )
    }
  } else if (chrome) {
    // Scenery OFF + Zephyr styling ON: provide a solid ground so translucent UI
    // surfaces never show through to an unstyled transparent window hole.
    const solid = glass ? GLASS.ground : gruv ? SKIN.deeper : cssRgb(zf.tint)
    lines.push(
      `${sel} {`,
      `  --portal-surface-canvas: ${solid};`,
      '  --artwork-paint: none;',
      '  --artwork-image: none;',
      '  --artwork-over: none;',
      '  --artwork-panel-noise: none;',
      '  --artwork-stage-noise: none;',
      `  --ui-bg-chrome: ${solid};`,
      '}',
      `${sel} body { background: ${solid} !important; background-image: none !important; }`,
      `${sel} [data-contrib-shell] { background: ${solid}; background-image: none; }`
    )
  }
  return lines
}

export const portalChromeCss = ({ gruv, glass, zf, aurora, density, sideDensity, cardDensity }) => {
  const sel = "html:root:root[data-shell='portal'][data-hermes-theme='zephyr-sky']"
  const lines = [
    `${sel} {`,
    `  --portal-sidebar-panel-background: var(--zf-side-card);`,
    `  --portal-composer-fill: linear-gradient(155deg, var(--zf-m-comp-a), var(--zf-m-comp-b));`,
    `  --ui-widget-surface-background: var(--zf-glass);`,
    `  --ui-chat-surface-background: var(--zf-glass);`,
    `  --zf-hair: ${gruv ? `rgba(${hexTriple(SKIN.edge)}, 0.55)` : 'var(--zf-edge)'};`,
    '}',
    // Keep Portal sidebar cards and side tool panels unified under Zephyr's material while
    // leaving layout geometry, widths, search inputs and drag sashes to Portal.
    `${sel} :is([data-tree-group]:not([data-pane-host], [data-composer-owner]):is([data-zone-pane='sessions'], [data-zone-pane='files'], [data-zone-pane='review'], [data-zone-pane^='preview-tile']), .portal-sidebar-panel) {`,
    '  background: var(--portal-sidebar-panel-background) !important;',
    '  border-color: var(--zf-edge) !important;',
    '}',
    // Composer surface + Simple mode approval / dictation rows keep clear contrast.
    `${sel} [data-slot='composer-dock'][data-redesigned-composer] [data-slot='composer-surface'] {`,
    '  background: var(--portal-composer-fill);',
    '  border-color: var(--zf-edge-strong);',
    '  box-shadow: var(--zf-lift), 0 8px 24px rgba(0, 0, 0, 0.22);',
    '}',
    `${sel} [data-slot='composer-dock'][data-redesigned-composer] :is([data-slot='portal-composer-simple-row'], [data-slot='portal-dictation-transcript']) {`,
    '  color: var(--zf-ink-1);',
    '  border-color: var(--zf-edge);',
    '}',
    // Portal page/overlay surfaces and toolbars follow Zephyr's sheet material without
    // altering native page padding, width, drag regions or resize handles.
    `${sel} :is([data-overlay-surface][data-page-surface], [data-slot='page-toolbar'], [data-overlay-surface] [data-glass-raised], [data-tree-group][data-zone-page], [data-page-surface] [data-tour='overlay-nav'], .page-sidebar-panel) {`,
    '  background: var(--zf-m-sheet) !important;',
    '  background-image: none !important;',
    '  border-color: var(--zf-edge) !important;',
    '}',
    // Scoped Portal session tab pills (yields to overflow, close buttons and compact strips).
    `${sel} [role='tablist']:not([data-compact='true']) [role='tab'][data-tree-tab]:not([data-zone-pane='sessions'] *) {`,
    '  flex: 0 1 auto;',
    '  min-width: 0;',
    '  max-width: 14rem;',
    '  border-radius: 8px;',
    '}',
    `${sel} [role='tablist'] [role='tab'][data-tree-tab][aria-selected='true']:not([data-zone-pane='sessions'] *) {`,
    '  background: var(--zf-m-tab) !important;',
    '  color: var(--zf-ink-0) !important;',
    '}',
    // Poppers, dialogs, approval cards and inline cards inherit readable glass tokens
    // without suppressing native focus rings or custom border radii.
    `${sel} :is([data-slot='dropdown-menu-content'], [data-slot='context-menu-content'], [data-slot='popover-content'], [data-slot='select-content']) {`,
    '  background: var(--zf-glass-strong);',
    '  border-color: var(--zf-edge-strong);',
    '  backdrop-filter: var(--zf-frost);',
    '  -webkit-backdrop-filter: var(--zf-frost);',
    '}',
    `${sel} :is([data-slot='dialog-content'], [data-slot='alert-dialog-content'], [data-slot='sheet-content']) {`,
    '  background: var(--zf-m-sheet);',
    '  border-color: var(--zf-edge-strong);',
    '}',
    `${sel} :is([data-slot='tool-approval-card'], [data-slot='clarify-inline'], [data-slot='code-card'], [data-slot='file-diff-panel']) {`,
    '  background: var(--zf-glass);',
    '  border-color: var(--zf-edge);',
    '}',
    // Portal wide hover-to-reveal floating sidebar (1024px+ wide class only).
    '@media (min-width: 1024px) {',
    "  html[data-shell='portal'][data-zf-chrome='on'][data-zf-arc='1'] [data-zf-arc-col] {",
    '    position: fixed !important; top: 10px !important; bottom: 10px !important; height: auto !important;',
    '    width: var(--zf-arc-w, 272px) !important; min-width: 0 !important; max-width: calc(100vw - 32px) !important;',
    '    z-index: 60 !important; border-radius: 16px !important; overflow: hidden !important;',
    '    background: var(--zf-m-solid, #11121a) !important; background-image: none !important;',
    '    backdrop-filter: none !important; -webkit-backdrop-filter: none !important;',
    '    box-shadow: var(--zf-lift-float) !important;',
    '    opacity: 0; pointer-events: none;',
    '    transition: translate 150ms cubic-bezier(0.4, 0, 1, 1), opacity 110ms ease;',
    '    will-change: translate, opacity; contain: layout paint;',
    '  }',
    "  html[data-shell='portal'][data-zf-chrome='on'][data-zf-arc='1'][data-zf-arc-side='left'] [data-zf-arc-col] {",
    '    left: 10px !important; right: auto !important; translate: calc(-100% - 28px) 0;',
    '  }',
    "  html[data-shell='portal'][data-zf-chrome='on'][data-zf-arc='1'][data-zf-arc-side='right'] [data-zf-arc-col] {",
    '    right: 10px !important; left: auto !important; translate: calc(100% + 28px) 0;',
    '  }',
    "  html[data-shell='portal'][data-zf-chrome='on'][data-zf-arc='1'][data-zf-arc-open='1'] [data-zf-arc-col] {",
    '    translate: 0 0; opacity: 1; pointer-events: auto;',
    '    transition: translate 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 120ms ease;',
    '  }',
    "  html[data-shell='portal'][data-zf-chrome='on'][data-zf-arc='1'] #zf-arc-hot {",
    '    position: fixed; top: 44px; bottom: 0; width: 18px; z-index: 59; background: transparent;',
    '  }',
    "  html[data-shell='portal'][data-zf-chrome='on'][data-zf-arc='1'][data-zf-arc-side='left'] #zf-arc-hot { left: 0; right: auto; }",
    "  html[data-shell='portal'][data-zf-chrome='on'][data-zf-arc='1'][data-zf-arc-side='right'] #zf-arc-hot { right: 0; left: auto; }",
    "  html[data-shell='portal'][data-zf-chrome='on'][data-zf-arc='1'][data-zf-arc-open='1'] #zf-arc-hot { display: none; }",
    '  @media (prefers-reduced-motion: reduce) {',
    "    html[data-shell='portal'][data-zf-arc='1'] [data-zf-arc-col], html[data-shell='portal'][data-zf-arc='1'] #zf-mode-btn { transition: none !important; }",
    '  }',
    '}',
    "#zf-mode-btn { display: inline-grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 7px; background: transparent; color: var(--zf-ink-2, var(--ui-text-secondary)); cursor: pointer; -webkit-app-region: no-drag; }",
    "#zf-mode-btn:hover, #zf-mode-btn:focus-visible { background: rgba(var(--zf-hi, 255, 255, 255), 0.10); color: var(--zf-ink-0, var(--ui-text-primary)); }",
    "#zf-mode-btn svg { width: 16px; height: 16px; }",
  ]

  if (!gruv && aurora && zf.night >= 0.02) {
    const n = zf.night
    const a = v => (v * n).toFixed(3)
    lines.push(
      // Aurora pool strictly inside panes that actually contain conversation turns,
      // never dimming an empty split pane next to it.
      `${sel} [data-chat-surface] [data-slot='aui_thread-viewport']:has([data-role='user'], [data-role='assistant']) {`,
      `  background-image: radial-gradient(ellipse min(46vw, 560px) 48% at 50% 50%, rgba(4, 5, 18, ${a(0.62)}) 0%, rgba(4, 5, 18, ${a(0.40)}) 55%, transparent 100%) !important;`,
      '}',
      `${sel} [data-chat-surface] [data-slot='composer-surface'] {`,
      `  box-shadow: inset 0 1px 0 rgba(214, 222, 255, ${a(0.10)}), inset 0 0 0 1px rgba(176, 188, 255, ${a(0.10)}), 0 -8px 40px -8px rgba(86, 226, 176, ${a(0.45)}), 0 0 60px -10px rgba(150, 110, 255, ${a(0.40)}), 0 10px 30px rgba(0, 0, 0, ${a(0.30)}) !important;`,
      '}'
    )
  }

  return lines
}
