import { SKY_DISPLAY_BRIGHTNESS } from './constants.js'
import { SKIN_HEX, ZF_INK, ZF_NIGHT, clamp01, hexRgb } from './material.js'

// ── Reply legibility ───────────────────────────────────────────────────────
// CSS composites encoded sRGB channels; WCAG linearises the result, not the
// inputs. Solving that same pair avoids a guessed day/night opacity threshold.
export const replyLuminance = rgb => rgb.reduce((sum, v, i) => {
  const s = clamp01(v / 255)
  return sum + (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i]
}, 0)
export const replyContrast = (a, b) => {
  const x = replyLuminance(a), y = replyLuminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
export const replyComposite = (ground, fill, alpha) => ground.map((v, i) => v + (fill[i] - v) * alpha)
export const replyMean = samples => samples.reduce((mean, rgb) => mean.map((v, i) => v + rgb[i] / samples.length), [0, 0, 0])
export const REPLY_TARGET = 4.5
export const replyMaterial = (ink, tint, samples) => {
  const before = Math.min(...samples.map(rgb => replyContrast(ink, rgb)))
  // The opposite pole comes from the existing tint/ink ramp. Custom dark ink
  // needs the light end; reusing the normal dark glass would reduce contrast.
  const dark = replyContrast(ink, tint) >= REPLY_TARGET ? tint : ZF_INK.map(v => v * 0.1)
  const light = replyComposite(tint, [255, 255, 255], 0.97)
  let color = replyContrast(ink, dark) >= replyContrast(ink, light) ? dark : light
  if (replyContrast(ink, color) < REPLY_TARGET) color = [255, 255, 255]
  if (before >= REPLY_TARGET) return { alpha: 0, color, before, after: before }
  const contrastAt = alpha => Math.min(...samples.map(rgb => replyContrast(ink, replyComposite(rgb, color, alpha))))
  let lo = 0, hi = 1
  for (let i = 0; i < 20; i += 1) {
    const mid = (lo + hi) / 2
    if (contrastAt(mid) >= REPLY_TARGET) hi = mid
    else lo = mid
  }
  // Round upward: serialising CSS must never round a passing pair below AA.
  const alpha = Math.ceil(hi * 1000000) / 1000000
  return { alpha, color, before, after: contrastAt(alpha) }
}
export const REPLY_SHELL = "[data-slot='aui_assistant-message-content']"
export const replyGroundCss = material => {
  // No rule at all at zero/off: even padding, nested fills and hit areas are
  // byte-for-byte the host's previous styles at night.
  if (!material.alpha) return ''
  const shell = 'html body ' + REPLY_SHELL
  return [
    ':root {',
    `  --zf-reply-ground: rgba(${material.color.join(', ')}, ${material.alpha});`,
    '}',
    shell + ' {',
    '  background: var(--zf-reply-ground) !important;',
    '  border-radius: var(--zf-radius, 12px) !important;',
    '  padding-block: 0.4rem !important;',
    '  padding-inline-end: 0.6rem !important;',
    '  border-color: transparent !important; outline: 0 !important; box-shadow: none !important;',
    '}',
    shell + " :is(.aui-md, pre, pre code, table, thead, tbody, tr, th, td, blockquote, [data-slot='aui_thinking-disclosure'], [data-slot='aui_turn-activity'], [data-slot='turn-work-fold'], [data-slot='tool-block']:not([data-tool-open])) {",
    '  background: transparent !important; box-shadow: none !important;',
    '}',
    shell + ' :is(pre, pre code, blockquote) { border-color: transparent !important; outline: 0 !important; }',
    shell + " :is([data-slot='aui_thinking-disclosure'], [data-slot='aui_turn-activity'], [data-slot='turn-work-fold'], [data-slot='tool-block']:not([data-tool-open])) { border-color: transparent !important; }",
    shell + " :is([data-slot='code-card'], [data-slot='file-diff-panel'], [data-slot='tool-block'][data-tool-open], [data-slot='clarify-inline'], .zf-snip, [class*='bg-(--ui-widget-surface-background)'], [class*='bg-(--ui-chat-surface-background)']) {",
    '  box-shadow: none !important;',
    '}',
    shell + " [data-slot='tool-block'] div:has(> code),",
    shell + " :is([data-slot='code-card'], [data-slot='file-diff-panel']) :is([class*='bg-(--ui-widget-surface-background)'], [class*='bg-(--ui-chat-surface-background)']) {",
    '  background: transparent !important; border-color: transparent !important; box-shadow: none !important;',
    '}',
    shell + " :is([data-slot='aui_thinking-disclosure'], [data-slot='aui_turn-activity'], [data-slot='turn-work-fold'], [data-slot='tool-block']:not([data-tool-open]), [data-slot*='actions'], [data-slot*='feedback'], time) {",
    '  color: inherit !important; text-shadow: none !important;',
    '}',
    // Keep action/feedback clusters legible ONLY when adjacent to that reply in the same root/flow.
    "html body [data-slot='aui_assistant-message-root'] > :is([data-slot*='actions'], [data-slot*='feedback']),",
    `html body ${REPLY_SHELL} + :is([data-slot*='actions'], [data-slot*='feedback']) {`,
    '  background: var(--zf-reply-ground) !important; border-radius: var(--zf-radius, 12px);',
    '  color: inherit !important; text-shadow: none !important;',
    '}',
  ].join('\n')
}

// Read only theme/viewport state, never individual messages. Hermes themes and
// Portal artwork can paint opaque or image-backed grounds behind text.
export const replyCssRgb = value => {
  if (SKIN_HEX.test(String(value).trim())) return hexRgb(String(value).trim())
  const numbers = String(value).match(/[\d.]+/g)?.map(Number)
  if (/^color\(srgb\s/i.test(String(value).trim()) && numbers?.length >= 3) return numbers.slice(0, 3).map(v => v * 255)
  return numbers?.length >= 3 ? numbers.slice(0, 3) : null
}

export const replyHostGround = () => {
  const fallback = { ink: [255, 255, 255], tint: ZF_NIGHT, samples: [ZF_NIGHT], bounds: { left: 0, top: 0, right: 1, bottom: 1 } }
  if (typeof getComputedStyle !== 'function') return fallback
  const thread = document.querySelector("[data-slot='aui_thread-content']") || document.body
  if (!thread) return fallback
  const cs = getComputedStyle(thread)
  const ink = replyCssRgb(cs.color) || fallback.ink
  let ground = document.documentElement.classList?.contains?.('dark') ? ZF_NIGHT : [255, 255, 255]
  const ancestors = []
  for (let el = thread; el; el = el.parentElement) ancestors.unshift(el)
  let unsampledImage = false
  for (const el of ancestors) {
    const ecs = getComputedStyle(el)
    const color = ecs.backgroundColor
    const rgb = replyCssRgb(color)
    const values = String(color).match(/[\d.]+/g)?.map(Number)
    const alpha = values?.[3] ?? 1
    if (rgb) {
      ground = replyComposite(ground, rgb, alpha)
      if (alpha >= 0.96) unsampledImage = false
    }
    const bgImg = String(ecs.backgroundImage || '')
    if (bgImg && bgImg !== 'none' && /url\(/i.test(bgImg)) {
      unsampledImage = true
    }
  }
  const rect = thread.getBoundingClientRect?.()
  const width = Math.max(1, window.innerWidth), height = Math.max(1, window.innerHeight)
  const bounds = rect?.width > 0 ? {
    left: clamp01(rect.left / width), right: clamp01(rect.right / width),
    top: clamp01(rect.top / height), bottom: clamp01(rect.bottom / height),
  } : fallback.bounds
  const tint = replyLuminance(ink) > 0.18 ? ZF_NIGHT : [250, 251, 253]
  const samples = unsampledImage ? [[0, 0, 0], [255, 255, 255]] : [ground]
  return { ink, tint, samples, bounds, unsampledImage }
}

export const replyCssSky = sky => {
  const dim = SKY_DISPLAY_BRIGHTNESS * (1 - (1 - sky.exposure) * 0.08)
  return [replyMean([sky.top, sky.mid, sky.low, sky.horizon].flatMap(rgb => [
    rgb.map(v => v * dim),
    replyComposite(rgb, sky.orb, sky.orbAlpha).map(v => v * dim),
  ]))]
}
