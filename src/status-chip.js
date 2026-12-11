import { jsx, jsxs } from 'react/jsx-runtime'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, useValue } from '@hermes/plugin-sdk'
import { PHASES } from './constants.js'

// ══ §8a PHASE CHIP (statusBar.right / Portal Simple System menu) ═══════════

export function PhaseChip({ appearance, held, onSelect }) {
  const selected = useValue(appearance)
  const phase = useValue(held)
  const value = selected === 'sky' ? 'sky:' + (phase || 'live') : selected
  const choices = [
    ['sky:live', 'Sky · Live'],
    ...PHASES.map(p => ['sky:' + p, 'Sky · ' + (p === 'dusk' ? 'Sunset' : p[0].toUpperCase() + p.slice(1))]),
    ['aurora', 'Aurora'],
    ['gruvbox', 'Gruvbox'],
    ['custom', 'Custom'],
    ['hermes', 'Hermes appearance'],
  ]
  return jsxs(Select, {
    value,
    onValueChange: onSelect,
    children: [
      jsx(SelectTrigger, { 'aria-label': 'Zephyr appearance', className: 'h-7 w-auto text-xs', children: jsx(SelectValue, {}) }),
      jsx(SelectContent, { children: choices.map(([id, label]) => jsx(SelectItem, { value: id, children: label }, id)) }),
    ],
  })
}
