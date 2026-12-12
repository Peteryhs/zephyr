// The host clips at the viewport and, separately, at the pinned prompt's bottom.
// The latter edge is published on the viewport's stationary sibling by Hermes
// 2e0157dd93. Mirroring only that value avoids measuring virtualized turns and
// keeps the prompt itself fully opaque. No sky-coloured strip is painted.
const ZF_FADE_VIEWPORT = "[data-slot='aui_thread-viewport']"
const ZF_FADE_EDGE = "[data-slot='aui_sticky-prompt-edge']"
const ZF_FADE_ROOT = ":root[data-shell='portal'][data-zf-chrome='on'][data-hermes-theme='zephyr-sky']"
const ZF_PAST_PAIR = `${ZF_FADE_ROOT} [data-slot='aui_thread-content'] > [data-slot='aui_message-group']:has(~ [data-slot='aui_message-group'] > [data-slot='aui_turn-pair']) > [data-slot='aui_turn-pair']`
const ZF_FADE_TARGET = `${ZF_FADE_ROOT} [data-chat-surface] ${ZF_FADE_VIEWPORT}:not([data-hud-shell] *)`

const ZF_DOCKED_THREAD = `${ZF_FADE_ROOT} [data-chat-surface]:not([data-chat-landing='true']):has([data-slot='composer-dock'][data-redesigned-composer]:not([data-popped-out])) ${ZF_FADE_VIEWPORT}:not([data-hud-shell] *)`

export const PAST_EXCHANGES_CSS = [
  `${ZF_PAST_PAIR} { opacity: 0.86; transition: opacity var(--zf-t-2, 200ms) var(--zf-ease, ease); }`,
  `${ZF_PAST_PAIR}:is(:hover, :focus-within) { opacity: 1; }`,
  // At scrollTop zero the first row stays whole. When a prompt clips a reply,
  // start the ramp below the prompt at the edge supplied by Hermes.
  `${ZF_FADE_TARGET}[data-zf-scrolled]:not([data-zf-prompt-edge]):not(:has([data-sticky-prompt-clip])):not(:has(:focus-visible)) {`,
  '  --zf-top-mask: linear-gradient(to bottom, transparent 0, #000 16px);',
  '  mask-image: var(--zf-top-mask);',
  '}',
  `${ZF_FADE_TARGET}[data-zf-prompt-edge]:not(:has(:focus-visible)) {`,
  '  --zf-top-mask: linear-gradient(to bottom, #000 0, #000 calc(var(--zf-prompt-edge) * 1px), transparent calc(var(--zf-prompt-edge) * 1px), #000 calc(var(--zf-prompt-edge) * 1px + var(--zf-prompt-fade-height, 2.8rem)));',
  '  mask-image: var(--zf-top-mask);',
  '}',
  // Portal already shortens each viewport by dock height minus card height.
  // Only the card overlaps. Fade inside the last-message spacer, ending in
  // the dock's transparent top padding, even with 8px measurement buckets.
  `${ZF_DOCKED_THREAD} {`,
  '  --zf-overlap: var(--composer-surface-measured-height, 0px);',
  '  scroll-padding-bottom: var(--zf-overlap);',
  '  mask-image: var(--zf-top-mask, linear-gradient(black, black)), linear-gradient(to top, transparent calc(var(--zf-overlap) - 0.25rem), black calc(var(--zf-overlap) + 0.5rem));',
  '  mask-composite: intersect;',
  '}',
  '@media (max-width: 639.98px), (max-height: 30rem) {',
  `  ${ZF_FADE_TARGET} { --zf-prompt-fade-height: 1rem; }`,
  '}',
  `${ZF_FADE_ROOT}:is([data-viewport-short], [data-virtual-keyboard='open']) ${ZF_FADE_VIEWPORT} { --zf-prompt-fade-height: 1rem; }`,
  '@media (prefers-contrast: more), (forced-colors: active) {',
  `  ${ZF_FADE_TARGET}[data-zf-scrolled], ${ZF_FADE_TARGET}[data-zf-prompt-edge], ${ZF_DOCKED_THREAD} { mask-image: none !important; }`,
  `  ${ZF_PAST_PAIR} { opacity: 1; }`,
  '}',
  '@media (prefers-reduced-motion: reduce) {',
  `  ${ZF_PAST_PAIR} { transition: none; }`,
  '}',
].join('\n')

// Call once while the plugin is active; returned disposer removes every hook.
// Scroll handling only changes an attribute at the top boundary. Each host edge
// gets one tiny observer for its own published state; no geometry is read.
export function observePastExchangeEdges() {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return () => {}
  const tracked = new Map()
  const update = viewport => {
    if (!viewport?.matches?.(ZF_FADE_VIEWPORT)) return
    viewport.toggleAttribute('data-zf-scrolled', viewport.scrollTop > 0)
    const edge = viewport.parentElement?.querySelector?.(`:scope > ${ZF_FADE_EDGE}`)
    const old = tracked.get(viewport)
    if (old?.edge !== edge) {
      old?.observer.disconnect()
      tracked.delete(viewport)
      if (edge) {
        const observer = new MutationObserver(() => update(viewport))
        observer.observe(edge, { attributes: true, attributeFilter: ['style', 'data-sticky-prompt-edge'] })
        tracked.set(viewport, { edge, observer })
      }
    }
    const value = Number.parseFloat(edge?.style?.getPropertyValue('--sticky-prompt-edge'))
    const active = Boolean(edge?.hasAttribute('data-sticky-prompt-edge') && Number.isFinite(value) && value >= 0)
    viewport.toggleAttribute('data-zf-prompt-edge', active)
    if (active && viewport.style.getPropertyValue('--zf-prompt-edge') !== String(value)) viewport.style.setProperty('--zf-prompt-edge', String(value))
    else if (!active && viewport.style.getPropertyValue('--zf-prompt-edge')) viewport.style.removeProperty('--zf-prompt-edge')
  }
  const scan = root => {
    if (root?.matches?.(ZF_FADE_VIEWPORT)) update(root)
    root?.querySelectorAll?.(ZF_FADE_VIEWPORT).forEach(update)
  }
  const scroll = ({ target }) => {
    if (target?.matches?.(ZF_FADE_VIEWPORT)) target.toggleAttribute('data-zf-scrolled', target.scrollTop > 0)
  }
  document.addEventListener('scroll', scroll, true)
  scan(document)
  const mutations = new MutationObserver(records => {
    for (const [viewport, item] of tracked) {
      if (!viewport.isConnected) {
        item.observer.disconnect()
        tracked.delete(viewport)
      } else if (item.edge.parentElement !== viewport.parentElement) {
        update(viewport)
      }
    }
    for (const record of records) {
      // Streaming writes inside content cannot introduce a viewport.
      if (record.target.closest?.("[data-slot='aui_thread-content']")) continue
      for (const node of record.addedNodes) if (node.nodeType === 1) {
        if (node.matches?.(ZF_FADE_EDGE)) update(node.previousElementSibling)
        scan(node)
      }
    }
  })
  mutations.observe(document.documentElement, { childList: true, subtree: true })
  return () => {
    document.removeEventListener('scroll', scroll, true)
    mutations.disconnect()
    for (const { observer } of tracked.values()) observer.disconnect()
    document.querySelectorAll(ZF_FADE_VIEWPORT).forEach(viewport => {
      viewport.removeAttribute('data-zf-scrolled')
      viewport.removeAttribute('data-zf-prompt-edge')
      viewport.style.removeProperty('--zf-prompt-edge')
    })
    tracked.clear()
  }
}
