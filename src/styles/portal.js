import { GLASS, SKIN, hexTriple } from '../material.js'
import { cssRgb } from '../solar.js'
import { PAST_EXCHANGES_CSS } from './past-exchanges.js'
import { settingsInsetsCss } from './settings-insets.js'

// ══ §5a PORTAL SHELL ADAPTER CSS ═════════════════════════════════════════════
// Coordinates Portal's unlayered --artwork-paint / --portal-surface-canvas /
// backdrop surfaces cleanly across all four (backdrop × chrome) states, plus
// Portal-scoped Focus mode, 46rem reading width, and wide hover sidebar.

const chatFrame = "[data-tree-group]:not([data-zone-page]):is([data-zone-pane='workspace'], [data-zone-pane^='session-tile:'])"
const sideFrame = "[data-tree-group]:not([data-zone-page]):is([data-zone-pane='sessions'], [data-zone-pane='files'], [data-zone-pane='review'], [data-zone-pane='terminal'], [data-zone-pane='portal-overview'], [data-zone-pane^='preview-tile'], [data-zone-pane^='plugin-workspace:hermes-bots:screen:'])"

// :root:root raises selector specificity to (0, 4, 1) so Zephyr custom properties
// reliably outrank Hermes's :root[data-shell='portal'][data-custom-skin] (0, 3, 0)
// and portal-artwork.css (0, 4, 0) rules without putting !important on every token.
export const portalBackdropCss = ({ backdrop, chrome, gruv, glass, zf }) => {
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
      '  --ui-bg-chrome: transparent;',
      '}',
      `${sel} :is([data-contrib-shell], [data-slot='sidebar-wrapper'], ${chatFrame}, [data-chat-surface], [data-slot='composer-bounds']) {`,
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
  // text-background resolves through --dt-background to --ui-bg-chrome,
  // which the sky makes transparent even when Zephyr styling is disabled.
  if (backdrop || chrome) lines.push(
    `${sel} [data-slot='tooltip-content']:not(.portal-hidden-help) {`,
    '  --zf-tip: #171b26;',
    '  background: var(--zf-tip);',
    '  color: #f5f7ff;',
    '  box-shadow: var(--zf-lift-float, 0 2px 8px rgba(0, 0, 0, .3));',
    '}',
    `${sel} [data-slot='tooltip-content']:not(.portal-hidden-help) [data-slot='tooltip-label'] { color: inherit; }`,
    `${sel} [data-slot='tooltip-content']:not(.portal-hidden-help) [data-slot='tooltip-arrow'] { fill: var(--zf-tip); }`
  )
  return lines
}

// Frame the italic lettering with two wisps. The upper one carries the
// double stroke from assets/logo-mark.svg. The middle stays clear of text.
const windMark = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 160">
  <path d="M9 110 C72 160 151 85 221 141 C151 88 72 164 9 110 Z
           M47 140 C92 147 139 108 198 140 C139 111 98 149 47 140 Z"/>
  <path d="M270 35 C320 54 340 17 379 17 V19 C340 19 320 56 270 35 Z
           M399 39 C430 39 456 12 493 28 C455 10 431 37 399 37 Z
           M407 26 C428 21 440 8 466 15 C440 6 425 21 407 26 Z"/>
  <path fill="none" stroke="black" stroke-width="2.3" d="M379 18 H399 L386 38 M392 18 L379 38 H399"/>
</svg>`)

// The centred dock's floor is unused on the landing (stage.css). Anchor both
// parts of the mark above it, outside the height Hermes measures for scrolling.
const landingMotif = ({ aurora, look, glass }) => {
  if (aurora) return {
    ornament: `
      content: '✦' / '';
      width: calc(var(--zf-mark) * 4.45);
      height: calc(var(--zf-mark) * .92);
      rotate: -13deg;
      border: 1px solid color-mix(in srgb, var(--zf-accent) 54%, transparent);
      border-radius: 50%;
      mask-image: linear-gradient(to right, black 6%, transparent 27% 73%, black 94%);
      mask-clip: no-clip;
      font: normal calc(var(--zf-mark) * .25)/1 serif;
      text-indent: 14.8em;
      color: color-mix(in srgb, var(--zf-accent) 52%, white);
      text-shadow: 0 0 .5em var(--zf-accent);`
  }

  if (look === 'custom') return {
    // A bookplate cut from the user's ink, edge and accent colours.
    ornament: `
      width: 4.65em;
      height: 1.12em;
      background:
        linear-gradient(var(--zf-accent) 0 0) center top / 100% 1px,
        linear-gradient(var(--zf-accent) 0 0) center bottom / 100% 1px,
        linear-gradient(var(--zf-ink-0) 0 0) center .055em / 90% 1px,
        linear-gradient(var(--zf-ink-0) 0 0) center calc(100% - .055em) / 90% 1px,
        radial-gradient(ellipse, var(--zf-hair), transparent 70%) !important;
      background-repeat: no-repeat !important;
      mask-image: linear-gradient(90deg, transparent, black 27% 73%, transparent);`,
    lettering: `
      font: 500 calc(var(--zf-mark) * .68)/1.65 Georgia, 'Times New Roman', serif;
      text-transform: uppercase;
      letter-spacing: .18em;
      padding-inline-start: .3em;
      background-image: linear-gradient(120deg, var(--zf-ink-0) 30%, color-mix(in srgb, var(--zf-ink-0) 60%, var(--zf-accent)), var(--zf-ink-0));`
  }

  if (look === 'gruvbox') return {
    // Letterpress with stepped wings. A wallpaper-derived palette supplies
    // both inks when the painting is replaced by tinted glass.
    ornament: `
      width: 5.14em;
      height: .28em;
      bottom: calc(100% + var(--zf-mark-gap) + .37em);
      background: linear-gradient(to bottom, ${glass ? 'var(--zf-ink-0)' : '#fabd2f'} 23%, transparent 23% 38%,
        var(--zf-accent) 38% 62%, transparent 62% 77%, ${glass ? 'var(--zf-ink-2)' : '#8ec07c'} 77%) !important;
      clip-path: polygon(0 0, 100% 0, 95% 100%, 5% 100%);
      mask-image: linear-gradient(to right, black 14%, transparent 14% 86%, black 86%);`,
    lettering: `
      font-weight: 700;
      font-style: normal;
      font-family: 'Times New Roman', Georgia, serif;
      color: var(--zf-ink-0);
      background: none;
      -webkit-text-fill-color: currentColor;
      text-shadow: .026em .032em var(--zf-tint), .045em .055em var(--zf-accent);`
  }

  return {
    ornament: `
      bottom: calc(100% + var(--zf-mark-gap) - .3em);
      width: 5em;
      height: 1.6em;
      --zf-wind: color-mix(in srgb, var(--zf-accent) 62%, transparent);
      background: linear-gradient(105deg, transparent, var(--zf-wind) 20%, transparent 44% 54%, var(--zf-wind) 78%, transparent) !important;
      mask: url("data:image/svg+xml,${windMark}") center / contain no-repeat;`
  }
}

const portalLandingCss = (root, scene) => {
  const stage = `${root}:not([data-viewport-short], [data-virtual-keyboard='open']) [data-chat-surface][data-chat-landing='true']:not([data-hud-shell] *, [data-session-switching], [data-setup-chat])`
  const occupied = '.discovery-landing-greeting, [data-chat-empty-host]:not(:empty), [data-onboarding], [data-message-id], [data-slot="aui_loading"]'
  const dock = `${stage}:not(:has(${occupied})) [data-slot='composer-dock'][data-redesigned-composer]:not([data-popped-out])`
  const { ornament, lettering = '' } = landingMotif(scene)
  // Visible rise above the lettering baseline box, in units of the wordmark.
  // Include the tilted orbit and tapered trails, not their transparent margins.
  const extent = scene.aurora ? 1.25 : scene.look === 'gruvbox' ? .87 : scene.look === 'custom' ? 1.12 : 1.18
  return `
    @container chat-stage (min-height: 34rem) and (min-width: 18rem) {
      ${dock} {
        --zf-mark: min(6.25rem, 15cqw, 12cqh);
        --zf-mark-gap: calc(var(--zf-mark) * .54);
        --zf-mark-height: calc(var(--zf-mark-gap) + var(--zf-mark) * ${extent});
        --zf-mark-room: calc(50cqh - var(--composer-measured-height, 4rem) / 2 - 5rem - var(--zf-mark-height) / 2);
        /* Hermes translates the dock up by half its own height. Include the
           mark in the centre without changing the host's scroll measurements. */
        top: calc(50% + clamp(0px, var(--zf-mark-room) * 6, var(--zf-mark-height) / 2));
      }
      ${dock}::before, ${dock}::after {
        position: absolute;
        inset: auto auto calc(100% + var(--zf-mark-gap)) 50%;
        translate: -50% 0;
        pointer-events: none;
        user-select: none;
        direction: ltr;
        white-space: nowrap;
        /* Leave the identity chip room when a tall draft or shelf fills the pane. */
        opacity: clamp(0, var(--zf-mark-room) / 1rem, 1);
      }
      ${dock}::before {
        content: '';
        z-index: 0;
        font-size: var(--zf-mark);
        mask-image: none;
        ${ornament}
      }
      ${dock}::after {
        content: 'Hermes' / '';
        font: italic 400 var(--zf-mark)/1.06 Georgia, 'Times New Roman', serif;
        letter-spacing: -.055em;
        padding-inline: .12em;
        color: var(--zf-ink-0);
        background: linear-gradient(170deg, white 26%, color-mix(in srgb, white 58%, var(--zf-accent)) 88%);
        background-clip: text;
        -webkit-text-fill-color: transparent;
        filter: drop-shadow(0 .04em .13em rgba(0, 0, 0, .34));
        ${lettering}
      }
      @media (forced-colors: active) {
        ${dock}::before { content: none; }
        ${dock}::after { -webkit-text-fill-color: CanvasText; filter: none; text-shadow: none; }
      }
    }
  `
}

// Hermes unmounts this status at the first visible response. Reuse its
// aria-hidden pulse so the live label, provider hints and timer stay native.
const portalResponseCss = root => {
  const row = "[data-chat-surface] [data-slot='aui_response-loading']"
  // Portal 2e0157dd93 used .dither. Later builds wrap their icon in a named cell.
  const pulse = `${row} > :is(.dither, [data-slot='aui_wait-glyph'])[aria-hidden='true']`
  const moving = `${root}:not([data-zephyr-motion='off']) ${pulse}:not([data-chat-unfocused] *)`
  return `
    ${root} ${row}[data-conversation-scaffold] { opacity: 1; }
    ${root} ${row} > [data-slot='activity-timer'] {
      color: var(--zf-ink-1);
      font-size: .75rem;
      font-variant-numeric: tabular-nums;
    }
    ${root} ${pulse} > .aui-wait-glyph { display: none; }
    ${root} ${pulse} {
      /* Supersede the host's Web Animations opacity pulse, including in reduced motion. */
      opacity: 1 !important;
      position: relative;
      display: block;
      flex: none;
      box-sizing: border-box;
      /* Both assistant wrappers clip. Reserve the tilted path and its halo
         in normal flow, even when the timer is the only other flex item. */
      margin-block: .53125rem;
      margin-inline-start: .4375rem;
      width: 2.0625rem;
      height: .6875rem;
      rotate: -13deg;
      color: var(--zf-highlight);
      background: radial-gradient(closest-side, color-mix(in srgb, currentColor 24%, transparent), transparent);
      border: 1px solid color-mix(in srgb, currentColor 48%, transparent);
      border-radius: 50%;
    }
    ${root} ${pulse}::before, ${root} ${pulse}::after {
      content: '';
      position: absolute;
      inset: 50% auto auto 50%;
      translate: -50% -50%;
      background: currentColor;
    }
    ${root} ${pulse}::before {
      width: 1rem; height: 1rem;
      rotate: 13deg;
      color: color-mix(in srgb, var(--zf-ink-0) 65%, var(--zf-highlight));
      clip-path: polygon(50% 0, 58% 31%, 69% 42%, 100% 50%, 69% 58%, 58% 69%, 50% 100%, 42% 69%, 31% 58%, 0 50%, 31% 42%, 42% 31%);
    }
    ${root} ${pulse}::after {
      /* Keep the glow inside a known radius at every point on the path. */
      width: .75rem; height: .75rem;
      border-radius: 50%;
      background: radial-gradient(closest-side, currentColor 28%, color-mix(in srgb, currentColor 32%, transparent) 38%, transparent);
      transform: translateX(1rem);
    }
    @media (prefers-reduced-motion: no-preference) and (forced-colors: none) {
      ${moving}::before { animation: zf-response-star 3.2s ease-in-out infinite; }
      ${moving}::after { animation: zf-response-orbit 3.2s linear infinite; }
    }
    @keyframes zf-response-star {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(.73); opacity: .72; }
    }
    /* Compress the orbit vertically, then undo the scale on the point itself. */
    @keyframes zf-response-orbit {
      from { transform: scaleY(.3125) rotate(0turn) translateX(1rem) rotate(0turn) scaleY(3.2); }
      to { transform: scaleY(.3125) rotate(1turn) translateX(1rem) rotate(-1turn) scaleY(3.2); }
    }
    @media (forced-colors: active) {
      ${root} ${pulse} { border-color: CanvasText; }
      ${root} ${pulse}::before, ${root} ${pulse}::after { background: CanvasText; }
      ${root} ${pulse}::after { width: .25rem; height: .25rem; }
    }
  `
}

export const portalChromeCss = ({ gruv, glass, zf, aurora, sideDensity, look }) => {
  const sel = "html:root:root[data-shell='portal'][data-hermes-theme='zephyr-sky']"
  // Docked panels share a translucent dark fill. Floating panels use the
  // same pigment at full strength so text beneath the drawer cannot show through.
  const tintPercent = glass ? 52 : Math.round(46 + 14 * Number(sideDensity))
  const lines = [
    `${sel} {`,
    '  --zf-portal-rail: var(--zf-m-solid);',
    `  --zf-portal-side: ${cssRgb(zf.tint.map(channel => Math.round(channel * 0.55)))};`,
    // Hermes also resolves this root token to a concrete RGB color for xterm.
    '  --ui-terminal-surface-background: var(--zf-portal-side);',
    `  --portal-sidebar-panel-background: color-mix(in srgb, var(--zf-portal-side) ${tintPercent}%, transparent);`,
    `  --portal-composer-fill: linear-gradient(155deg, var(--zf-m-comp-a), var(--zf-m-comp-b));`,
    `  --ui-widget-surface-background: var(--zf-glass);`,
    `  --ui-chat-surface-background: var(--zf-glass);`,
    '  --zf-highlight: color-mix(in srgb, var(--zf-accent) 68%, var(--zf-ink-0));',
    '  --portal-surface-floating-hover: color-mix(in srgb, var(--zf-highlight) 13%, transparent);',
    `  --zf-hair: ${gruv ? `rgba(${hexTriple(SKIN.edge)}, 0.55)` : 'var(--zf-edge)'};`,
    '}',
    `${sel} [data-slot='global-nav'] { background: var(--zf-portal-rail) !important; }`,
    `${sel} [data-slot='developer-rail'] { background: var(--zf-portal-rail) !important; }`,
    // The sky lives behind layout-cover. Paint outside its rounded frame using
    // Hermes's existing shadow box, clipped to the actual margins on each side.
    '@media (min-width: 640px) {',
    `  ${sel} [data-slot='layout-cover']::before {`,
    // Overlap the rail by a pixel so fractional rail widths cannot leave a seam.
    '    --zf-frame-clip-left: -1px;',
    '    --zf-frame-clip-right: calc(0px - var(--portal-workspace-inset-end));',
    '    box-shadow: 0 0 0 calc(var(--portal-radius-frame) + max(var(--portal-workspace-inset-end), var(--portal-workspace-inset-top), var(--portal-workspace-inset-bottom))) var(--zf-portal-rail);',
    '    clip-path: inset(calc(0px - var(--portal-workspace-inset-top)) var(--zf-frame-clip-right) calc(0px - var(--portal-workspace-inset-bottom)) var(--zf-frame-clip-left));',
    '  }',
    `  ${sel} [data-slot='layout-cover']:dir(rtl)::before {`,
    '    --zf-frame-clip-left: calc(0px - var(--portal-workspace-inset-end));',
    '    --zf-frame-clip-right: -1px;',
    '  }',
    // A routed page has its own framed card. Its outer shadow darkens the
    // gutter beside the rail; keep the card's rounded stroke and inner highlight.
    `  ${sel} [data-overlay-surface][data-page-surface]:not([data-in-tile]) { --portal-shadow-workspace: none; }`,
    // Shorten only the painted resize indicator. Its pointer target and
    // keyboard outline still span the rail.
    `  ${sel} [data-slot='global-nav'] .portal-nav-resize-handle::after {`,
    '    inset-block-end: calc(var(--portal-workspace-inset-bottom) + var(--portal-radius-frame));',
    '  }',
    '}',
    // Below 640px the workspace is edge-to-edge except for its native drag band.
    `${sel} [data-contrib-shell]::before { background-color: var(--zf-portal-rail); }`,
    `${sel} ${chatFrame}, ${sel} :is([data-chat-surface], [data-slot='composer-bounds']) { background: transparent !important; }`,
    `${sel} ${sideFrame} {`,
    '  background: var(--portal-sidebar-panel-background) !important;',
    '  border-color: var(--zf-edge) !important;',
    '}',
    // Portal places some content in a kept-alive sibling of the frame. The
    // frame owns the fill across both the header and body in either layout.
    `${sel} :is([data-zone-pane='sessions'], [data-pane-host='sessions'], [data-narrow-overlay='sessions']) .portal-sidebar { background: transparent !important; }`,
    `${sel} [data-narrow-overlay] { background: var(--zf-portal-side) !important; }`,
    // Keep selection on the host's painted layer so drag handles, focus rings
    // and the chat list's hover crossfade still work at either rail width.
    `${sel} [data-slot='global-nav'] .portal-nav-row[aria-current='page'],`,
    `${sel} [data-page-surface] [data-tour='overlay-nav'] [aria-current='page'],`,
    `${sel} .portal-sidebar .portal-session-row[aria-current='page']::after {`,
    '  background-image: linear-gradient(110deg, color-mix(in srgb, var(--zf-highlight) 13%, transparent), transparent 92%);',
    '}',
    `${sel} [data-slot='global-nav'] .portal-nav-row[aria-current='page'] .portal-nav-row-icon,`,
    `${sel} [data-page-surface] [data-tour='overlay-nav'] [aria-current='page'] > svg {`,
    '  color: var(--zf-highlight);',
    '}',
    portalLandingCss(sel, { aurora, look, glass }),
    portalResponseCss(sel),
    // Hide the fixed spectrum while retaining voice feedback and focus indication.
    `${sel} [data-slot='composer-surface'] > .portal-composer-edge { display: none; }`,
    `${sel} [data-slot='composer-surface'] > .portal-composer-edge + [aria-hidden] { bottom: 0; }`,
    // Redistribute Portal's 7px/9px insets now that the 2px spectrum is hidden.
    `${sel} [data-portal-composer] [data-slot='composer-surface']:has(> .portal-composer-edge) { padding-block: 8px; }`,
    // Match the expanded field's 6px inset + 2px editor padding. Keep the list's
    // top and end padding intact for the overhanging remove button and touch target.
    `${sel} [data-portal-composer] .portal-composer-body[data-expanded] > [data-slot='composer-attachments'] { padding-inline-start: 8px; }`,
    // With no queued prompt, the empty grid row still contributes a 2px gap.
    // 1px border + 5px padding + 2px gap + 8px badge clearance = 16px.
    `${sel} [data-portal-composer] [data-slot='composer-surface']:has(> .portal-composer-edge):has(.portal-composer-body[data-expanded]:not([data-dictating]) > [data-slot='composer-attachments']:first-child) { padding-block-start: 5px; }`,
    `${sel} [data-slot='composer-root']:is(:focus-within, [data-drag-active]) [data-slot='composer-surface'] {`,
    '  border-color: color-mix(in srgb, var(--zf-ink-0) 40%, transparent) !important;',
    '}',
    // The jump/approval pill floats above the dock, over fully visible text.
    // Its host background-color cannot consume the composer's gradient token.
    `${sel} [data-chat-surface] .thread-jump-button {`,
    '  --composer-fill: var(--zf-m-solid);',
    '  background-color: var(--composer-fill);',
    '}',
    `${sel} [data-chat-surface] .thread-jump-button:hover {`,
    '  background-color: color-mix(in srgb, var(--zf-ink-0) 8%, var(--zf-m-solid));',
    '}',
    // Composer surface + Simple mode approval / dictation rows keep clear contrast.
    `${sel} [data-slot='composer-dock'][data-redesigned-composer] [data-slot='composer-surface'] {`,
    '  background: var(--portal-composer-fill);',
    '  border-color: var(--zf-edge-strong);',
    '  box-shadow: var(--zf-lift), 0 8px 24px rgba(0, 0, 0, 0.22);',
    '}',
    // Let a little more scenery through the docked card without changing the shared token,
    // which is also used by floating composers and other Portal surfaces.
    `${sel} [data-slot='composer-dock'][data-redesigned-composer]:not([data-popped-out]) [data-slot='composer-surface'] {`,
    '  background: linear-gradient(155deg, color-mix(in srgb, var(--zf-m-comp-a) 88%, transparent), color-mix(in srgb, var(--zf-m-comp-b) 88%, transparent));',
    '}',
    `${sel} [data-slot='composer-dock'][data-redesigned-composer]:not([data-popped-out]) [data-slot='composer-surface'] > div[aria-hidden] {`,
    '  background: transparent;',
    '}',
    `${sel} [data-slot='composer-dock'][data-redesigned-composer] :is([data-slot='portal-composer-simple-row'], [data-slot='portal-dictation-transcript']) {`,
    '  color: var(--zf-ink-1);',
    '  border-color: var(--zf-edge);',
    '}',
    // High contrast disables the thread mask. Supply an opaque backing instead.
    '@media (prefers-contrast: more), (forced-colors: active) {',
    `  ${sel} [data-slot='composer-dock'][data-redesigned-composer]:not([data-popped-out]) [data-slot='composer-surface'] { background: var(--zf-m-solid); }`,
    '}',
    // Portal page/overlay surfaces and toolbars follow Zephyr's sheet material without
    // altering native page padding, width, drag regions or resize handles.
    `${sel} :is([data-overlay-surface][data-page-surface], [data-slot='page-toolbar'], [data-overlay-surface] [data-glass-raised], [data-tree-group][data-zone-page], [data-page-surface] [data-tour='overlay-nav'], .page-sidebar-panel) {`,
    '  background: var(--zf-m-sheet) !important;',
    '  background-image: none !important;',
    '  border-color: var(--zf-edge) !important;',
    '}',
    `${sel} [data-overlay-surface][data-page-surface] { background: var(--zf-portal-rail) !important; }`,
    ...settingsInsetsCss(),
    PAST_EXCHANGES_CSS,
    // Scoped Portal session tab pills (yields to overflow, close buttons and compact strips).
    `${sel} [role='tablist']:not([data-compact='true']) [role='tab'][data-tree-tab]:not([data-zone-pane='sessions'] *) {`,
    '  flex: 0 1 auto;',
    '  min-width: 0;',
    '  max-width: 14rem;',
    '  border-radius: 8px;',
    '}',
    `${sel} [role='tablist'] [role='tab'][data-tree-tab][aria-selected='true']:not([data-zone-pane='sessions'] *) {`,
    '  background: var(--zf-m-tab) !important;',
    '  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--zf-highlight) 24%, transparent);',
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
    `  ${sel}[data-zf-arc='1'] [data-tree-group][data-zf-arc-col] {`,
    '    position: fixed !important; top: 10px !important; bottom: 10px !important; height: auto !important;',
    '    width: var(--zf-arc-w, 272px) !important; min-width: 0 !important; max-width: calc(100vw - 32px) !important;',
    '    z-index: 60 !important; border-radius: 16px !important; overflow: hidden !important;',
    '    background: var(--zf-portal-side) !important; background-image: none !important;',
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
      `${sel} [data-chat-surface] [data-slot='composer-surface'] {`,
      `  box-shadow: inset 0 1px 0 rgba(214, 222, 255, ${a(0.10)}), inset 0 0 0 1px rgba(176, 188, 255, ${a(0.10)}), 0 -8px 40px -8px rgba(86, 226, 176, ${a(0.45)}), 0 0 60px -10px rgba(150, 110, 255, ${a(0.40)}), 0 10px 30px rgba(0, 0, 0, ${a(0.30)}) !important;`,
      '}'
    )
  }

  return lines
}
