// The material pass (2026-10-25): one radius scale, one night family, and the
// command well/approval card on the same surface ladder as every other card.
// These assertions are deliberately about the generated CSS's contract, not
// about exact declarations, so the design can move without deleting the rules
// that keep it coherent.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('../plugin.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const css = () => {
  const start = src.indexOf('const portalBackdropCss =')
  const end = src.indexOf('// ══ §5b', start)
  return src.slice(start, end)
}

test('Zephyr defines its own plugin radius tokens without overriding host Tailwind radius utilities', () => {
  assert.doesNotMatch(src, /--radius-scalar:/, 'global --radius-scalar override is retired for Portal')
  assert.match(src, /--zf-radius: 12px; --zf-radius-lg: 16px;/, 'cards use 12px and sheets use 16px')
  assert.doesNotMatch(css(), /--zf-radius(-lg)?: (?:0\.6|0\.9)rem/)
})

test('night surfaces draw from one neutral ramp, never the blue sky tint', () => {
  // The tint itself crosses to the neutral night grey, so the transition is
  // smooth and every surface inherits the same colour (no second palette).
  assert.match(src, /const ZF_NIGHT = \[20, 21, 25\]/)
  assert.match(src, /const grey = smooth01\(clamp01\(\(0\.32 - sky\.exposure\) \/ 0\.12\)\)/)
  assert.match(src, /blendRgb\([^\n]*ZF_NIGHT, grey\)/)
  const block = css()
  assert.match(block, /--zf-glass: color-mix\(in srgb, var\(--zf-tint\)/, 'the card glass follows the tint')
  assert.match(block, /--zf-glass-strong: color-mix\(in srgb, var\(--zf-tint\)/, 'sheets too')
  assert.match(block, /--zf-side-card: var\(--zf-glass\)/, 'night is a tone of the same card, not an opaque twin')
  assert.match(block, /--zf-m-solid: \$\{cssRgb\(zf\.tint\)\}/, 'the matte step follows the same tint/grey')
})

test('Portal and Classic approval, clarify, code and diff cards inherit surface ladder tokens', () => {
  const block = css()
  assert.match(block, /\[data-slot='tool-approval-card'\], \[data-slot='clarify-inline'\], \[data-slot='code-card'\], \[data-slot='file-diff-panel'\]/)
  assert.match(block, /background: var\(--zf-glass\);/)
  assert.match(block, /border-color: var\(--zf-edge\);/)
  assert.match(block, /\[data-slot='composer-surface'\]/)
  assert.match(block, /\[data-slot='dialog-content'\], \[data-slot='alert-dialog-content'\], \[data-slot='sheet-content'\]/)
})

test('Zephyr leaves native button/input focus rings and form controls untouched', () => {
  assert.doesNotMatch(src, /button:not\(\[class\*='rounded-full'\]\):not\(\[class\*='zf-'\]\)/)
  assert.doesNotMatch(src, /outline:\s*none\s*!important/)
})
