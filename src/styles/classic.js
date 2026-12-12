import { SKIN } from '../material.js'

// ══ §5a CLASSIC SHELL ADAPTER CSS ════════════════════════════════════════════
// Isolated Classic-mode appearance, reading-width, focus and floating sidebar
// rules. Retires global --radius-scalar, blanket focus-ring removal, fixed page
// insets, footer statusbar relocation, Sessions/Bots sliding switch and fillets.

export const classicBackdropCss = ({ backdrop, chrome, glass, gruv, sky, zf }) => {
  const sel = "html:not([data-shell='portal'])[data-hermes-theme='zephyr-sky']"
  const lines = []
  if (backdrop) {
    lines.push(
      `${sel} [data-tree-group],`,
      `${sel} [data-chat-surface],`,
      `${sel} [data-slot='composer-bounds'],`,
      `${sel} [data-slot='sidebar-wrapper'],`,
      `${sel} [data-contrib-shell] {`,
      '  background: transparent;',
      '  background-color: transparent !important;',
      '}',
    )
    if (!glass) {
      lines.push(`${sel} body { background: transparent; }`)
    }
  } else if (chrome) {
    const solid = gruv ? SKIN.deeper : undefined
    lines.push(
      `${sel} body { background: ${solid || 'var(--zf-tint)'}; }`,
      `${sel} [data-contrib-shell], ${sel} [data-slot='sidebar-wrapper'] { background: transparent; }`
    )
  }
  return lines
}

export const classicChromeCss = ({ gruv, aurora, zf }) => {
  const sel = "html:not([data-shell='portal'])[data-hermes-theme='zephyr-sky']"
  const lines = [
    `${sel} [data-tour='sessions-sidebar'] { background: transparent; border-color: transparent; }`,
    `${sel} [data-slot='sidebar-content'] { gap: 0.5rem; padding-top: calc(var(--titlebar-height, 0rem) + 0.625rem); padding-bottom: 0.5rem; }`,
    `${sel} [data-slot='sidebar-content'] > :is([data-slot='sidebar-group'], [data-sessions-mode], div:has(input), div:last-child) {`,
    '  background: var(--zf-side-card); border-radius: var(--zf-radius, 12px); overflow: hidden;',
    '}',
    `${sel} [data-slot='composer-surface'] {`,
    '  background: linear-gradient(155deg, var(--zf-m-comp-a), var(--zf-m-comp-b));',
    '  border: 1px solid var(--zf-edge); border-radius: var(--zf-radius-lg, 16px);',
    '}',
    `${sel} [role='tab'][data-tree-tab]:not([data-zf-arc-col] *) {`,
    '  flex: 0 1 auto; min-width: 0; max-width: 14rem; border-radius: 8px;',
    '}',
    `${sel} [role='tab'][data-tree-tab][aria-selected='true']:not([data-zf-arc-col] *) {`,
    '  background: var(--zf-m-tab) !important; color: var(--zf-ink-0) !important;',
    '}',
    `${sel} :is([data-slot='tool-approval-card'], [data-slot='clarify-inline'], [data-slot='code-card'], [data-slot='file-diff-panel']) {`,
    '  background: var(--zf-glass); border-color: var(--zf-edge); border-radius: var(--zf-radius, 12px);',
    '}',
    '@media (min-width: 1024px) {',
    "  html:not([data-shell='portal'])[data-zf-chrome='on'][data-zf-arc='1'] [data-zf-arc-col] {",
    '    position: fixed !important; left: 10px !important; top: 10px !important; bottom: 10px !important;',
    '    width: var(--zf-arc-w, 272px) !important; height: auto !important; min-width: 0 !important; z-index: 60 !important;',
    '    border-radius: 16px !important; overflow: hidden !important;',
    '    background: var(--zf-m-solid) !important; background-image: none !important;',
    '    backdrop-filter: none !important; -webkit-backdrop-filter: none !important;',
    '    box-shadow: var(--zf-lift-float) !important;',
    '    translate: calc(-100% - 28px) 0; opacity: 0; pointer-events: none;',
    '    transition: translate 150ms cubic-bezier(0.4, 0, 1, 1), opacity 110ms ease;',
    '  }',
    "  html:not([data-shell='portal'])[data-zf-chrome='on'][data-zf-arc='1'][data-zf-arc-open='1'] [data-zf-arc-col] {",
    '    translate: 0 0; opacity: 1; pointer-events: auto;',
    '    transition: translate 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 120ms ease;',
    '  }',
    "  html:not([data-shell='portal'])[data-zf-chrome='on'][data-zf-arc='1'] #zf-arc-hot {",
    '    position: fixed; left: 0; top: 40px; bottom: 0; width: 18px; z-index: 59; background: transparent;',
    '  }',
    "  html:not([data-shell='portal'])[data-zf-chrome='on'][data-zf-arc='1'][data-zf-arc-open='1'] #zf-arc-hot { display: none; }",
    '}',
  ]
  if (!gruv && aurora && zf.night >= 0.02) {
    const n = zf.night
    const a = v => (v * n).toFixed(3)
    lines.push(
      `${sel} [data-slot='aui_thread-viewport']:has([data-role='user'], [data-role='assistant']) {`,
      `  background-image: radial-gradient(ellipse min(46vw, 560px) 48% at 50% 50%, rgba(4, 5, 18, ${a(0.62)}) 0%, rgba(4, 5, 18, ${a(0.40)}) 55%, transparent 100%) !important;`,
      '}'
    )
  }
  return lines
}
