// ══ §5c INLINE PREVIEW MEASUREMENT (the transcript's HTML widgets) ══════════

// Hermes's `::preview{file="…"}` widget measures itself with
// `Math.max(html.scrollHeight, body.scrollHeight)`. The ROOT element's
// scrollHeight is the scrolling area, which is floored at the frame's own
// height: a short card inside the default 280px frame reports 280, so the
// transcript keeps an empty band under the card and the frame can never
// shrink again. Rewriting that exact expression inside `srcdoc` lets the
// frame shrink cleanly while remaining a no-op if a future host fixes it.
export const PREVIEW_MEASURE_OLD = 'var h=Math.max(d?d.scrollHeight:0,b?b.scrollHeight:0);'
export const PREVIEW_MEASURE_NEW = 'var h=b?Math.max(b.scrollHeight,Math.ceil(b.getBoundingClientRect().height)):(d?d.scrollHeight:0);'
export const PREVIEW_FRAME_SEL = 'iframe[sandbox~="allow-scripts"][srcdoc*="hermes-inline-preview-size"]'

export const ensurePreviewMeasureShim = () => {
  if (typeof document === 'undefined' || typeof MutationObserver !== 'function' || !document.body) return () => {}
  const fixFrame = el => {
    if (!el || el.tagName !== 'IFRAME' || !el.matches?.(PREVIEW_FRAME_SEL)) return
    const doc = el.getAttribute('srcdoc')
    if (!doc || !doc.includes(PREVIEW_MEASURE_OLD)) return
    el.setAttribute('srcdoc', doc.split(PREVIEW_MEASURE_OLD).join(PREVIEW_MEASURE_NEW))
  }
  const scan = root => {
    if (!root) return
    if (root.tagName === 'IFRAME') fixFrame(root)
    root.querySelectorAll?.(PREVIEW_FRAME_SEL).forEach(fixFrame)
  }
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') { fixFrame(record.target); continue }
      for (const node of record.addedNodes) if (node.nodeType === 1) scan(node)
    }
  })
  scan(document.body)
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['srcdoc'] })
  return () => observer.disconnect()
}

// ════════════════════════════════════════════════════════════════════════
