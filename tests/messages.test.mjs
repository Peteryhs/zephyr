// Transcript bubble geometry, padding, and scrollbars are owned by Hermes.
// Zephyr contributes look-specific prose roles (Gruvbox) and the optional 46rem
// Portal conversation width token.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('../plugin.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const mStart = src.indexOf('const MOTION_CSS = [')
const mEnd = src.indexOf('\n]', mStart)
const motionCss = new Function(`return ${src.slice(src.indexOf('= [', mStart) + 2, mEnd + 2)}`)().join('\n')

test('Portal 46rem spacious margins scope via --portal-conversation-width', () => {
  assert.match(motionCss, /html\[data-shell='portal'\]\[data-zephyr-margins='spacious'\] \[data-chat-surface\] \{\s*--portal-conversation-width: min\(46rem, 100%\);/)
  assert.match(motionCss, /html:not\(\[data-shell='portal'\]\)\[data-zephyr-margins='spacious'\] :is\(\[data-slot='aui_thread-content'\], \[data-slot='composer-bounds'\]\) \{/)
})

test('Gruvbox text styling scopes cleanly to message roots without touching bubble geometry', () => {
  assert.match(src, /\[data-slot='aui_assistant-message-content'\], \[data-slot='aui_user-message-root'\], \[data-slot='user-message'\]/)
  assert.doesNotMatch(src, /composer-human-message-container/)
  assert.doesNotMatch(src, /reads as a second border/)
})
