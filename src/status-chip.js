import { jsx, jsxs } from 'react/jsx-runtime'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, useValue } from '@hermes/plugin-sdk'
import { SCENE_OPTIONS } from './schedule.js'

// ══ §8a PHASE CHIP (statusBar.right / Portal Simple System menu) ═══════════

export function PhaseChip({ appearance, held, scheduleStatus, onSelect }) {
  const selected = useValue(appearance)
  const phase = useValue(held)
  const value = selected === 'sky' ? 'sky:' + (phase || 'live') : selected
  const next = useValue(scheduleStatus)
  const choices = [...SCENE_OPTIONS, ['hermes', 'Hermes appearance']]
  if (next?.manual) choices.push(['resume', 'Resume schedule'])
  return jsxs(Select, {
    value,
    onValueChange: onSelect,
    children: [
      jsx(SelectTrigger, { 'aria-label': 'Zephyr appearance', className: 'h-7 w-auto text-xs', children: jsx(SelectValue, {}) }),
      jsx(SelectContent, { children: choices.map(([id, label]) => jsx(SelectItem, { value: id, children: label }, id)) }),
    ],
  })
}
