import { useState } from 'react'
import { jsx, jsxs, Fragment } from 'react/jsx-runtime'
import {
  Badge,
  Button,
  Codicon,
  Input,
  ListRow,
  SegmentedControl,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  ToggleRow,
  useValue,
} from '@hermes/plugin-sdk'
import {
  APPEARANCE_LOOKS,
  AUTHORS,
  BACKWATER_URL,
  GITHUB_MARK_SVG,
  PHASE_BLURB,
  PHASES,
  QUALITY_ORDER,
  SKIN_COLORS,
  SKIN_DEFAULTS,
  SKIN_SLIDERS,
  STORE_KEYS,
  WEATHER_LABEL,
  WEATHER_ORDER,
  ZEPHYR_MARK_SVG,
} from './constants.js'
import { GLASS, SKIN, gruvboxTinted, hexTriple } from './material.js'
import { RULE_LIMIT, SCENE_OPTIONS, scheduleError } from './schedule.js'
import { weatherStatus } from './sky-driver.js'

// ══ §9e SETTINGS PAGE (Settings -> Plugins -> Zephyr) ═════════════════════

export function registerZephyrSettings({
  ctx,
  schedule,
  appearance,
  appearanceAssets,
  sky,
  chromeOn,
  tint,
  replyGround,
  glOn,
  getGlFailed,
  weatherMode,
  weatherNow,
  quality,
  phase,
  pin,
  skin,
  glassAtom,
  fileError,
  margins,
  motion,
  agentLight,
  atmosphere, atmosphereLevel, customAtmosphere,
  homeOn,
  homeCard,
  focusController,
  wideSidebar,
  snippets,
  homeApi,
  files,
  selectAppearance,
  setSkyPhase,
  previewDay,
  pushSkin,
  pushGlass,
  persist,
  apply,
  renderSky,
  applyWeather,
  applyFpsCap,
  applyMargins,
  applyMotion,
  nowAt,
}) {
  const PHASE_TITLE = { dawn: 'Dawn', sunrise: 'Sunrise', day: 'Day', dusk: 'Sunset', night: 'Night' }
  const QUALITY_FPS = { low: 4, balanced: 8, high: 16 }

  const section = (icon, title, rows, opts = {}) => {
    const body = rows.filter(Boolean)
    if (opts.collapse) {
      return jsxs('details', {
        className: 'rounded-lg border px-3',
        style: { borderColor: 'var(--ui-border)' },
        children: [
          jsxs('summary', {
            className: 'flex cursor-pointer list-none items-center gap-2 py-2.5 text-sm font-medium text-muted-foreground',
            children: [
              jsx(Codicon, { name: icon, size: '1rem' }),
              jsx('span', { children: title }),
              jsx('span', { className: 'ml-auto text-xs text-muted-foreground/70', children: 'Show' }),
            ],
          }),
          jsx('div', { className: 'divide-y divide-border/40 border-t border-border/40', children: body }),
        ],
      })
    }
    return jsxs('section', {
      className: 'space-y-1',
      children: [
        jsxs('div', {
          className: 'flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground pt-2',
          children: [jsx(Codicon, { name: icon, size: '0.9rem' }), jsx('span', { children: title })],
        }),
        jsx('div', { className: 'divide-y divide-border/40', children: body }),
      ],
    })
  }

  const ScheduleEditor = () => {
    const { enabled, rules } = useValue(schedule.config)
    const next = useValue(schedule.status)
    const [draft, setDraft] = useState(null)
    const rows = draft || rules
    const error = scheduleError(rows)
    const update = (index, patch) => setDraft(rows.map((item, i) => i === index ? { ...item, ...patch } : item))
    const freeTime = () => {
      for (let hour = 12; hour < 36; hour++) {
        const at = String(hour % 24).padStart(2, '0') + ':00'
        if (!rows.some(item => item.at === at)) return at
      }
    }
    const select = (label, value, options, change) => jsxs(Select, {
      value, onValueChange: change,
      children: [
        jsx(SelectTrigger, { 'aria-label': label, style: { width: '100%', minWidth: 0 }, children: jsx(SelectValue, {}) }),
        jsx(SelectContent, { children: options.map(([id, text]) => jsx(SelectItem, { value: id, children: text }, id)) }),
      ],
    })
    const nextDate = next && new Date(next.time)
    const when = next && nextDate.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    const tomorrow = next && nextDate.toDateString() !== new Date().toDateString()
    const label = next && SCENE_OPTIONS.find(([id]) => id === next.scene)?.[1]
    const status = next
      ? (next.manual ? 'Manual choice · ' : 'Next · ') + label + (tomorrow ? ' tomorrow at ' : ' at ') + when
      : 'Paused while Hermes appearance is active.'
    return section('clock', 'Scene schedule', [
      jsx(ToggleRow, {
        label: 'Switch scenes automatically', checked: enabled,
        description: enabled ? status : 'Choose daily changes at sunrise, sunset or specific local times.',
        onChange: on => { schedule.save(on, rules); setDraft(null) },
      }),
      enabled && jsxs('div', {
        className: 'py-2 space-y-2',
        children: [
          next?.manual && jsx(Button, { size: 'sm', variant: 'outline', onClick: schedule.resume, children: 'Resume schedule' }),
          ...rows.map(({ at, scene }, i) => {
            const fixed = at !== 'sunrise' && at !== 'sunset'
            return jsxs('div', {
              role: 'group', 'aria-label': 'Scene change ' + (i + 1),
              style: { display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', paddingBlock: '0.25rem' },
              children: [
                jsxs('div', {
                  style: { display: 'flex', flex: '1 1 15rem', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', minWidth: 0 },
                  children: [
                    jsx('div', {
                      style: { flex: '1 1 7rem', minWidth: 0 },
                      children: select('Trigger ' + (i + 1), fixed ? 'clock' : at, [['clock', 'Time'], ['sunrise', 'Sunrise'], ['sunset', 'Sunset']],
                        v => update(i, { at: v === 'clock' ? freeTime() : v })),
                    }),
                    fixed && jsx(Input, {
                      type: 'time', 'aria-label': 'Local time ' + (i + 1), value: at,
                      style: { flex: '1 1 7.5rem', width: 'auto', minWidth: 0, colorScheme: 'inherit' },
                      onChange: e => update(i, { at: e.target.value }),
                    }),
                  ],
                }),
                jsxs('div', {
                  style: { display: 'flex', flex: '1 1 13rem', gap: '0.5rem', alignItems: 'center', minWidth: 0 },
                  children: [
                    jsx('div', { style: { flex: 1, minWidth: 0 }, children: select('Scene ' + (i + 1), scene, SCENE_OPTIONS, v => update(i, { scene: v })) }),
                    jsx(Button, {
                      size: 'sm', variant: 'ghost', disabled: rows.length === 1, 'aria-label': 'Remove change ' + (i + 1),
                      onClick: () => setDraft(rows.filter((_, j) => i !== j)), children: jsx(Codicon, { name: 'trash', size: '1rem' }),
                    }),
                  ],
                }),
              ],
            }, i)
          }),
          error && jsx('p', { role: 'alert', className: 'text-sm text-destructive', children: error }),
          jsxs('div', {
            className: 'flex flex-wrap items-center gap-2',
            children: [
              jsx(Button, { size: 'sm', variant: 'outline', disabled: rows.length >= RULE_LIMIT, onClick: () => setDraft([...rows, { at: freeTime(), scene: 'sky:live' }]), children: 'Add change' }),
              draft && jsx(Button, { size: 'sm', variant: 'ghost', onClick: () => setDraft(null), children: 'Cancel' }),
              draft && jsx(Button, { size: 'sm', disabled: !!error, onClick: () => { schedule.save(true, rows); setDraft(null) }, children: 'Save schedule' }),
            ],
          }),
          jsx('p', { className: 'text-xs text-muted-foreground', children: 'Times repeat daily in your local time zone. Manual picks last until the next change. Saving applies the current scene.' }),
          next?.fallback && jsx('p', { className: 'text-xs text-muted-foreground', children: 'Solar times unavailable. Using 07:00 for sunrise and 19:00 for sunset.' }),
        ],
      }),
    ])
  }

  const sliderRow = (title, value, lo, hi, step, format, onChange) =>
    jsx(ListRow, {
      title,
      action: jsxs('div', {
        className: 'flex items-center gap-2',
        children: [
          jsx('input', {
            type: 'range',
            min: lo,
            max: hi,
            step,
            value,
            'aria-label': title,
            onChange: e => onChange(parseFloat(e.target.value)),
            style: { width: '9.5rem', accentColor: 'var(--ui-accent)' },
          }),
          jsx('span', { className: 'text-xs text-muted-foreground tabular-nums w-10 text-right', children: format(value) }),
        ],
      }),
    })

  const colorRow = (title, value, onChange) =>
    jsx(ListRow, {
      title,
      action: jsxs('div', {
        className: 'flex items-center gap-2',
        children: [
          jsx('input', {
            type: 'color',
            value,
            'aria-label': title,
            onChange: e => onChange(e.target.value),
            style: { width: '2rem', height: '1.6rem', padding: 0, border: 'none', background: 'transparent', cursor: 'pointer' },
          }),
          jsx('span', { className: 'text-xs text-muted-foreground font-mono w-16', children: value }),
        ],
      }),
    })

  const GruvboxTintEditor = () => {
    const cur = useValue(glassAtom)
    const tintPct = Math.round((cur.tint || 0) * 100)
    const hasCustomWallpaper = Boolean(cur.thumb || files.hasBackdrop())
    let fileRef = null
    return jsxs(Fragment, {
      children: [
        sliderRow('Gruvbox tint', cur.tint || 0, 0, 0.92, 0.01, v => (v <= 0 ? '0% (painting)' : `${Math.round(v * 100)}%`), v => {
          const n = Number(v)
          pushGlass({ ...cur, tint: Number.isFinite(n) ? n : 0 })
        }),
        jsx(ListRow, {
          title: 'Your wallpaper',
          description: hasCustomWallpaper
            ? 'Sampled from your wallpaper and aligned as the window moves. Reset returns to the painting.'
            : 'Choose a desktop image to derive a wallpaper palette and tint.',
          action: jsxs('div', {
            className: 'flex items-center gap-2',
            children: [
              jsx('input', {
                type: 'file',
                accept: 'image/*',
                ref: el => { fileRef = el },
                style: { display: 'none' },
                onChange: e => { void files.useWallpaperFile(e.target?.files?.[0], next => pushGlass({ ...next, tint: cur.tint || 0.08 })) },
              }),
              cur.thumb ? jsx('span', {
                'aria-hidden': true,
                style: { display: 'inline-block', width: '2.2rem', height: '1.4rem', borderRadius: '4px', background: `center / cover url("${cur.thumb}")`, border: '1px solid var(--ui-border)' },
              }) : null,
              jsx(Button, {
                size: 'sm',
                variant: 'outline',
                onClick: () => fileRef?.click?.(),
                children: 'Choose image',
              }),
              jsx(Button, {
                size: 'sm',
                variant: 'ghost',
                disabled: !hasCustomWallpaper && !(cur.tint > 0),
                onClick: () => files.clearWallpaper(next => pushGlass({ ...next, tint: 0 })),
                children: 'Reset',
              }),
            ],
          }),
        }),
        tintPct > 0 ? jsx('p', {
          className: 'text-xs text-muted-foreground py-1.5',
          children: 'Native OS window translucency is configured in Hermes Settings → Appearance.',
        }) : null,
      ],
    })
  }

  ctx.registerSettingsPage?.({
    id: 'zephyr',
    title: 'Zephyr',
    icon: 'sparkle',
    render: () => {
      const selectedLook = useValue(appearance)
      const isSky = useValue(sky)
      const isChrome = useValue(chromeOn)
      const isTint = useValue(tint)
      const isReplyGround = useValue(replyGround)
      const isGl = useValue(glOn)
      const glFailed = getGlFailed()
      const mode = useValue(weatherMode)
      const nowWeather = useValue(weatherNow)
      const q = useValue(quality)
      const currentPhase = useValue(phase)
      const heldPhase = useValue(pin)
      const curSkin = useValue(skin)
      const lastFileErr = useValue(fileError)
      const isMargins = useValue(margins)
      const isMotion = useValue(motion)
      const isAgentLight = useValue(agentLight)
      const strength = useValue(atmosphereLevel)
      const onCustom = useValue(customAtmosphere)
      const isHomeOn = useValue(homeOn)
      const curHomeCard = useValue(homeCard)
      const isFocused = useValue(focusController.focusMode)
      useValue(appearanceAssets)
      const pinList = useValue(snippets.pins)
      const shelfData = useValue(snippets.shelf)

      const [showSample, setShowSample] = useState(false)
      const [jsonOpen, setJsonOpen] = useState(false)
      const [jsonDraft, setJsonDraft] = useState('')
      const [jsonFeedback, setJsonFeedback] = useState('')

      const skyLook = selectedLook === 'sky' || selectedLook === 'aurora'
      const realistic = skyLook && isGl && !glFailed
      const status = selectedLook === 'hermes'
        ? 'Hermes appearance (Zephyr paused)'
        : selectedLook === 'aurora'
          ? 'Aurora'
          : selectedLook === 'gruvbox'
            ? (gruvboxTinted() ? 'Gruvbox · wallpaper tint' : 'Gruvbox · Backwater painting')
            : selectedLook === 'custom'
              ? 'Custom picture & glass'
              : `${PHASE_TITLE[currentPhase] || 'Sky'} (${PHASE_BLURB[currentPhase] || 'live'})`

      const weatherSourceTag = weatherStatus.source === 'live'
        ? `Live (${weatherStatus.place || 'local'})`
        : weatherStatus.source === 'cached'
          ? `Cached (${weatherStatus.place || 'local'})`
          : 'Offline synthetic drift'

      const credits = jsxs('div', {
        className: 'mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground',
        children: [
          jsx('span', { children: 'Made by' }),
          ...AUTHORS.map(a => jsxs('a', {
            href: `https://github.com/${a.github}`,
            target: '_blank',
            rel: 'noreferrer',
            className: 'inline-flex items-center gap-1 hover:text-foreground',
            children: [
              jsx('span', { style: { width: '12px', height: '12px', display: 'inline-block' }, dangerouslySetInnerHTML: { __html: GITHUB_MARK_SVG } }),
              jsx('span', { children: a.name }),
            ],
          }, a.github)),
        ],
      })

      const hero = jsxs('div', {
        className: 'flex items-start gap-3 pb-3',
        children: [
          jsx('div', {
            style: { width: '2.5rem', height: '2.5rem', flex: 'none', marginTop: '0.15rem' },
            dangerouslySetInnerHTML: { __html: ZEPHYR_MARK_SVG },
          }),
          jsxs('div', {
            className: 'min-w-0',
            children: [
              jsx('div', { className: 'text-[1.05rem] font-semibold text-foreground', children: 'Zephyr' }),
              jsx('p', {
                className: 'mt-1 text-[0.8125rem] leading-5 text-(--ui-text-secondary)',
                children: 'A living sky, adaptive reply legibility, reusable snippet cards and scoped suggestions for Hermes Portal & Classic. Hermes manages native window glass, tab cycling, finished-work disclosure and the responsive sidebar.'
              }),
              jsx('p', { className: 'mt-2 text-[0.75rem] text-(--ui-text-tertiary)', children: `Now: ${status}` }),
              credits,
            ],
          }),
        ],
      })

      const lookSection = section('paintcan', 'Appearance', [
        jsx('div', {
          role: 'group', 'aria-label': 'Zephyr looks',
          style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.75rem', margin: '1rem 0' },
          children: APPEARANCE_LOOKS.map(item => jsx(Button, {
            variant: selectedLook === item.id ? 'secondary' : 'outline',
            'aria-pressed': selectedLook === item.id, 'aria-label': item.label,
            style: { height: 'auto', minWidth: 0, padding: '0.5rem', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: '0.5rem', whiteSpace: 'normal', textAlign: 'left', ...(selectedLook === item.id ? { outline: '2px solid var(--ui-accent)', outlineOffset: '2px' } : {}) },
            onClick: () => selectAppearance(item.id),
            children: [
              jsx('span', {
                'aria-hidden': true,
                style: {
                  display: 'block', height: '4rem', borderRadius: 'var(--zf-r-control, 8px)',
                  background: item.id === 'gruvbox' && gruvboxTinted()
                    ? (GLASS.thumb
                      ? `linear-gradient(rgba(${hexTriple(GLASS.ground)}, ${Number((1 - GLASS.tint).toFixed(4))}), rgba(${hexTriple(GLASS.ground)}, ${Number((1 - GLASS.tint).toFixed(4))})), center / cover url("${GLASS.thumb}")`
                      : `linear-gradient(135deg, ${GLASS.ground} 40%, ${GLASS.bubbleTint} 70%, ${GLASS.accent})`)
                    : item.id === 'gruvbox'
                      ? `center / cover url("${BACKWATER_URL}")`
                      : item.id === 'custom' && curSkin.image
                        ? `center / cover url("${String(curSkin.image).replace(/"/g, '%22')}")`
                        : item.preview,
                },
              }),
              jsxs('span', { style: { display: 'flex', justifyContent: 'space-between' }, children: [item.label, selectedLook === item.id ? jsx(Codicon, { name: 'check', size: '1rem' }) : null] }),
              jsx('span', { className: 'text-xs text-muted-foreground', children: item.description }),
            ],
          }, item.id)),
        }),
        selectedLook === 'hermes' ? jsx('p', { className: 'text-sm text-muted-foreground', children: 'Hermes appearance is active. Choose a look above to resume Zephyr styling.' }) : null,
        selectedLook === 'sky' ? jsx(ListRow, {
          title: 'Time of day', description: 'Follow the sun or keep a favourite moment.',
          action: jsxs(Select, {
            value: heldPhase ? 'held' : 'live',
            onValueChange: v => setSkyPhase(v === 'held' ? 'night' : null),
            children: [
              jsx(SelectTrigger, { className: 'w-full @2xl:w-56', children: jsx(SelectValue, {}) }),
              jsx(SelectContent, { children: [jsx(SelectItem, { value: 'live', children: 'Follow the sun' }), jsx(SelectItem, { value: 'held', children: 'Hold a time' })] }),
            ],
          }),
        }) : null,
        selectedLook === 'sky' && heldPhase ? jsx(ListRow, {
          title: 'Hold at',
          action: jsxs(Select, {
            value: heldPhase,
            onValueChange: setSkyPhase,
            children: [
              jsx(SelectTrigger, { className: 'w-full @2xl:w-56', children: jsx(SelectValue, {}) }),
              jsx(SelectContent, { children: PHASES.map(p => jsx(SelectItem, { value: p, children: PHASE_TITLE[p] }, p)) }),
            ],
          }),
        }) : null,
        selectedLook === 'aurora' ? jsx(ListRow, { title: 'Always night', description: 'Northern lights over indigo glass. Clear weather shows the lights best.' }) : null,
        selectedLook === 'gruvbox' ? jsx(GruvboxTintEditor, {}) : null,
        selectedLook !== 'hermes' ? jsx(ToggleRow, {
          checked: isSky, label: 'Background', description: 'Show the scenery behind the app. Off keeps the colours and Zephyr styling.',
          onChange: on => { sky.set(on); persist(); renderSky(nowAt()) },
        }) : null,
        selectedLook !== 'hermes' ? jsx(ToggleRow, {
          checked: isChrome,
          description: 'Zephyr’s glass panels, cards and colours. Off keeps Hermes’s own controls over the background.',
          label: 'Zephyr styling',
          onChange: on => {
            chromeOn.set(on)
            persist()
            renderSky(nowAt())
          },
        }) : null,
        selectedLook !== 'hermes' ? jsx(ToggleRow, {
          checked: isTint,
          label: 'Tint the accent',
          description: 'Sync Hermes’s active accent colour to the current Zephyr look.',
          onChange: on => { tint.set(on); persist(); apply(nowAt()) },
        }) : null,
        jsx(ToggleRow, {
          checked: isReplyGround,
          label: 'Reply legibility',
          description: 'Adds a minimal contrast wash behind assistant replies only when needed to maintain WCAG 4.5:1.',
          onChange: on => { replyGround.set(on); persist(); renderSky(nowAt()) },
        }),
        jsx(ListRow, {
          description: 'Use your last Hermes theme for this profile and pause Zephyr appearance.',
          action: jsx(Button, { size: 'sm', variant: 'outline', disabled: selectedLook === 'hermes', onClick: () => selectAppearance('hermes'), children: 'Use Hermes appearance' }),
        }),
      ])

      const skyRows = selectedLook !== 'hermes' && skyLook && isSky ? [
        jsx(ToggleRow, {
          checked: isGl && !glFailed,
          disabled: glFailed,
          description: glFailed
            ? 'This device could not start it (no WebGL), so the painted gradient sky is used.'
            : 'The sun where you really are, clouds that follow the weather, and twilight colours. Off uses a lighter painted gradient.',
          label: 'Realistic sky',
          onChange: on => {
            glOn.set(on)
            persist()
            renderSky(nowAt())
          },
        }),
        realistic
          ? jsx(ListRow, {
              title: 'Weather',
              description: mode === 'live'
                ? `${weatherSourceTag}${nowWeather ? ` — ${nowWeather}` : ''}.`
                : 'Held on one sky. Clouds take about 25 seconds to change over.',
              action: jsxs(Select, {
                value: mode,
                onValueChange: next => {
                  weatherMode.set(next)
                  persist()
                  applyWeather()
                },
                children: [
                  jsx(SelectTrigger, { className: 'w-full @2xl:w-56', children: jsx(SelectValue, {}) }),
                  jsx(SelectContent, {
                    children: WEATHER_ORDER.map(k => jsx(SelectItem, { value: k, children: WEATHER_LABEL[k] }, k)),
                  }),
                ],
              }),
            })
          : null,
        realistic
          ? jsx(ListRow, {
              title: 'Smoothness',
              description: `${QUALITY_FPS[q]} frames a second. Clouds drift slowly, so Balanced looks the same as High.`,
              action: jsx(SegmentedControl, {
                value: q,
                options: QUALITY_ORDER.map(k => ({ value: k, label: k[0].toUpperCase() + k.slice(1) })),
                onChange: next => {
                  quality.set(next)
                  persist()
                  applyFpsCap()
                },
              }),
            })
          : null,
        selectedLook === 'sky' ? jsx(ListRow, {
          title: '24-hour preview',
          description: 'Walk through dawn, noon, sunset and night in one minute, then return to the clock.',
          action: jsx(Button, { size: 'sm', variant: 'outline', onClick: previewDay, children: 'Preview 24h' }),
        }) : null,
      ] : []

      const skySection = skyRows.length ? section('cloud', 'Sky', skyRows) : null

      const skinSection = selectedLook === 'custom' ? section('file-media', 'Picture & glass', [
        lastFileErr ? jsx('p', { className: 'text-xs text-destructive py-1', children: lastFileErr }) : null,
        jsx(ListRow, {
          title: 'Picture',
          description: 'Upload an image, link a URL, or edit zephyr-theme.json.',
          action: jsxs('div', {
            className: 'flex flex-wrap items-center gap-2',
            children: [
              jsx(Button, {
                size: 'sm',
                variant: 'outline',
                onClick: () => {
                  const input = document.createElement('input')
                  input.type = 'file'
                  input.accept = 'image/*'
                  input.onchange = () => { void files.useImageFile(input.files?.[0]) }
                  input.click()
                },
                children: 'Upload',
              }),
              jsx(Button, { size: 'sm', variant: 'outline', onClick: () => { void files.openConfig() }, children: files.getConfigPath() ? 'Open JSON file' : 'Grant folder' }),
              jsx(Button, { size: 'sm', variant: 'outline', onClick: () => { setJsonDraft(files.exportConfigText()); setJsonOpen(o => !o); setJsonFeedback('') }, children: 'Import / Export JSON' }),
              jsx(Button, { size: 'sm', variant: 'ghost', onClick: () => pushSkin({ ...SKIN_DEFAULTS, image: BACKWATER_URL }), children: 'Reset' }),
            ],
          }),
        }),
        jsonOpen ? jsxs('div', {
          className: 'py-2 space-y-2',
          children: [
            jsx('textarea', {
              value: jsonDraft,
              rows: 6,
              onChange: e => setJsonDraft(e.target.value),
              className: 'w-full rounded border bg-background p-2 font-mono text-xs',
              style: { borderColor: 'var(--ui-border)' },
            }),
            jsxs('div', {
              className: 'flex items-center gap-2',
              children: [
                jsx(Button, {
                  size: 'sm',
                  onClick: () => {
                    const ok = files.importConfigText(jsonDraft)
                    setJsonFeedback(ok ? 'Applied Custom look JSON.' : 'Invalid JSON.')
                  },
                  children: 'Apply JSON',
                }),
                jsonFeedback ? jsx('span', { className: 'text-xs text-muted-foreground', children: jsonFeedback }) : null,
              ],
            }),
          ],
        }) : null,
        jsx(ListRow, {
          title: 'Image URL or path',
          action: jsx(Input, {
            value: curSkin.image || '',
            placeholder: '~/Pictures/sky.jpg or https://…',
            onChange: e => pushSkin({ image: e.target.value }),
            className: 'w-60 text-xs',
          }),
        }),
        jsx(ListRow, {
          title: 'Picture fit',
          action: jsx(SegmentedControl, {
            value: curSkin.fit || 'cover',
            options: [{ value: 'cover', label: 'Cover' }, { value: 'contain', label: 'Contain' }],
            onChange: v => pushSkin({ fit: v }),
          }),
        }),
        sliderRow('Horizontal position', curSkin.posX ?? 46, 0, 100, 1, v => `${v}%`, v => pushSkin({ posX: v })),
        sliderRow('Vertical position', curSkin.posY ?? 45, 0, 100, 1, v => `${v}%`, v => pushSkin({ posY: v })),
        ...SKIN_SLIDERS.map(([k, label, lo, hi, step]) =>
          sliderRow(label, curSkin[k] ?? SKIN_DEFAULTS[k], lo, hi, step, v => `${Math.round(v * 100) / 100}`, v => pushSkin({ [k]: v }))
        ),
        ...SKIN_COLORS.map(([k, label]) =>
          colorRow(label, curSkin[k] ?? SKIN_DEFAULTS[k], v => pushSkin({ [k]: v }))
        ),
      ], { collapse: true }) : section('file-media', 'Colour, glass and fit', [
        jsx('p', { className: 'text-xs text-muted-foreground py-2', children: 'Switch to Custom look above to edit your picture, glass opacities and eight palette colours.' }),
      ])

      const chatSection = section('comment-discussion', 'Chat & motion', [
        jsx(ToggleRow, {
          checked: isMargins,
          label: 'Narrow reading column (46 rem)',
          description: 'Overrides Portal reading width with Zephyr’s classic 46 rem measure when narrower than Portal presets.',
          onChange: on => { margins.set(on); persist(); applyMargins(on) },
        }),
        jsx(ToggleRow, {
          checked: isAgentLight,
          label: 'Ambient status lights',
          description: 'Shows subtle rim & tab indicators on working, approval and finished panes.',
          onChange: on => { agentLight.set(on); persist() },
        }),
        jsx(ListRow, {
          title: 'Adaptive Atmosphere',
          description: 'A brief change in the scenery while the focused agent works. Requires Background and Ambient status lights.',
          action: jsx(SegmentedControl, {
            value: strength,
            options: [{ value: 'off', label: 'Off' }, { value: 'subtle', label: 'Subtle' }, { value: 'expressive', label: 'Expressive' }],
            onChange: v => { atmosphereLevel.set(v); ctx.storage.set('atmosphere', v) },
          }),
        }),
        selectedLook === 'custom' && strength !== 'off' ? jsx(ToggleRow, {
          checked: onCustom, label: 'Use atmosphere on my picture',
          description: 'Reflect your accent colour along the edge of the chat.',
          onChange: on => { customAtmosphere.set(on); ctx.storage.set('customAtmosphere', on) },
        }) : null,
        isAgentLight && isSky && selectedLook !== 'hermes' && strength !== 'off' ? jsx(ListRow, {
          title: 'Preview the current scene',
          description: 'The sample uses stronger contrast to show the detail.',
          action: jsx(Button, { size: 'sm', variant: 'outline', 'aria-expanded': showSample, onClick: () => setShowSample(!showSample), children: showSample ? 'Hide preview' : 'Preview effect' }),
        }) : null,
        showSample && isAgentLight && isSky && selectedLook !== 'hermes' && strength !== 'off' ? jsx('div', {
          className: 'zf-atmosphere-sample', children: jsx('div', { ...atmosphere.preview(), children: jsx('span', {}) }, selectedLook + strength),
        }) : null,
        jsx(ToggleRow, {
          checked: isMotion,
          label: 'Zephyr animations',
          description: 'Applies to Zephyr UI, ambient lights and the focus pill.',
          onChange: on => { motion.set(on); persist(); applyMotion(on) },
        }),
        jsx(ListRow, {
          title: 'Focus mode',
          description: isFocused ? 'Active in this window. Bind a custom shortcut in Keyboard Shortcuts.' : 'Hides chrome while reading. Bind a custom shortcut in Keyboard Shortcuts (no default conflict with ⌘.).',
          action: jsx(Button, { size: 'sm', variant: 'outline', onClick: () => focusController.toggleFocus(), children: isFocused ? 'Exit focus' : 'Enter focus mode' }),
        }),
        jsx(ListRow, {
          title: 'Wide hover sidebar',
          description: 'Auto-collapses the sidebar into a hover drawer on screens ≥ 1024px wide.',
          action: jsx(Button, { size: 'sm', variant: 'outline', onClick: () => wideSidebar.toggle(), children: wideSidebar.isFloating() ? 'Pin sidebar' : 'Float sidebar' }),
        }),
        jsx('p', {
          className: 'text-xs text-muted-foreground py-2',
          children: 'Hermes Desktop now natively handles tab cycling (Ctrl+Tab / Keyboard Shortcuts), finished-work disclosure, and narrow sidebar drawers.',
        }),
      ], { collapse: true })

      const totalShelf = shelfData.above.length + shelfData.below.length
      const pinSection = section('bookmark', 'Snippets', [
        jsx(ToggleRow, {
          checked: isHomeOn,
          label: 'Suggest sessions on new tabs',
          description: 'Shows “Pick up where you left off” in blank drafts for the active connection and profile.',
          onChange: on => { homeOn.set(on); persist() },
        }),
        jsx(ListRow, {
          title: 'Suggestion card style',
          action: jsx(SegmentedControl, {
            value: curHomeCard,
            options: [{ value: 'matte', label: 'Matte' }, { value: 'glass', label: 'Glass' }],
            onChange: v => { homeCard.set(v); persist() },
          }),
        }),
        jsx(ListRow, {
          title: 'Reset suggestions history',
          description: 'Clears Zephyr’s local ranking memory for this connection and profile.',
          action: jsx(Button, { size: 'sm', variant: 'outline', onClick: () => homeApi.reset(), children: 'Forget history' }),
        }),
        jsx(ListRow, {
          title: `Pinned snippets (${pinList.length}) & Shelf tiles (${totalShelf})`,
          description: 'Open the dockable Snippets side pane to preview, attach or reorder tiles.',
          action: jsx(Button, { size: 'sm', variant: 'outline', onClick: () => snippets.openSnippetsPane(), children: 'Open Snippets pane' }),
        }),
        pinList.length ? jsxs('div', {
          className: 'py-2 space-y-1',
          children: pinList.map(p =>
            jsxs('div', {
              className: 'flex items-center justify-between gap-2 text-xs',
              children: [
                jsx('span', { className: 'truncate', children: `${p.title ? p.title + ': ' : ''}${p.value}` }),
                jsx(Button, { size: 'sm', variant: 'ghost', onClick: () => snippets.unpinSnip(p.id), children: 'Unpin' }),
              ],
            }, p.id)
          ),
        }) : null,
      ], { collapse: true })

      return jsxs('div', {
        className: 'space-y-4 pb-6',
        children: [
          hero,
          lookSection,
          jsx(ScheduleEditor, {}),
          skySection,
          skinSection,
          chatSection,
          pinSection,
        ],
      })
    },
  })
}

// ── Arclike (implemented in src/wide-sidebar.js) ────────────────────────────

