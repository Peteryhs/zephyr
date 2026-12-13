import { changedSubtree } from './dom-changes.js'
import { jsx } from 'react/jsx-runtime'
import { THEMES_AREA, atom, host, requestTheme, setAccentOverride } from '@hermes/plugin-sdk'
import {
  AURORA_ACCENT,
  AURORA_GROUNDS,
  AURORA_LOOK,
  AURORA_THEME,
  GROUNDS,
  GRUVBOX_ACCENT,
  GRUVBOX_THEME,
  PHASES,
  QUALITY,
  SKIN_DEFAULTS,
  SKY_THEME,
  STORE_KEYS,
  WEATHER_LABEL,
  WEATHER_PRESETS,
  isOurTheme,
  isTransparentHermesWindow,
  phaseThemeName,
  setAuroraLook,
} from './constants.js'
import {
  GLASS,
  GLASS_DEFAULTS,
  GRUVBOX_GROUNDS,
  LOOK_MODE,
  SKIN,
  SKY_STYLE_IDS,
  ensurePictureStyle,
  glassGrounds,
  glassSkin,
  gruvboxMaterial,
  gruvboxTinted,
  hexRgb,
  pictureBackdrop,
  pictureRevision,
  preparePictureBackdrop,
  resetPictureCache,
  setGlass,
  setLookMode,
  setPictureReady,
  setSkin,
  zephyrMaterial,
} from './material.js'
import { ensurePreviewMeasureShim } from './preview-shim.js'
import { replyCssSky, replyGroundCss, replyHostGround } from './reply-legibility.js'
import { createSky, skyFrameHooks, syncSolar, syncWeather, synthWeather, WEATHER_TTL_MS } from './sky-driver.js'
import { getApproxCoords, liveSolar, phaseAt, setLiveSolar, skyAt } from './solar.js'
import {
  defaultHostThemeForShell,
  migrateStorage,
  sanitizeGlassData,
  sanitizeSkinData,
  validHostTheme,
} from './storage.js'
import { clearSky, paintSky } from './styles/appearance.js'
import { ensureMotionStyle } from './styles/motion.js'
import { observePastExchangeEdges } from './styles/past-exchanges.js'
import { createAtmosphere } from './atmosphere.js'
import { createAgentLightController } from './agent-light.js'
import { createFocusModeController } from './focus-mode.js'
import { createWideSidebarController } from './wide-sidebar.js'
import { createSnippetsController, ensureSnippetStyle } from './snippets.js'
import { createHomeController, ensureHomeStyle } from './home.js'
import { PhaseChip } from './status-chip.js'
import { createSceneSchedule } from './schedule.js'
import { registerZephyrSettings } from './settings.js'
import { createFileController } from './files.js'

// ══ §9 PLUGIN REGISTRATION (register: settings, timers, observers) ═════════

export default {
  id: 'zephyr',
  name: 'Zephyr',
  description: 'Bring live skies, scheduled scenes and reusable prompt templates to Hermes Desktop Portal.',

  register(ctx) {
    if (isTransparentHermesWindow()) return

    let zfDisposed = false
    const isDisposed = () => zfDisposed
    const netAbort = typeof AbortController === 'function' ? new AbortController() : null

    const stored = (key, fallback = undefined) => ctx.storage.get(key, fallback)
    const currentShell = () => (typeof document !== 'undefined' && document.documentElement?.dataset?.shell) || 'portal'
    const currentProfile = () => (host?.state?.profile?.get?.() || 'default')

    // Sweep stale DOM/style elements from an older crash before mounting fresh ones.
    if (typeof document !== 'undefined') {
      for (const staleId of ['zf-atmosphere', 'zephyr-atmosphere-style', 'zephyr-scene-fade', 'zephyr-gl-sky', 'zephyr-gl-sky-style', ...SKY_STYLE_IDS, 'zephyr-aurora-stars', 'zephyr-reply-ground', 'zephyr-picture', 'zephyr-motion-style', 'zephyr-snippet-style', 'zephyr-home-style', 'zf-focus-pill', 'zephyr-snip-drawer']) {
        let stale = document.getElementById(staleId)
        while (stale) {
          stale.parentNode?.removeChild?.(stale)
          stale = document.getElementById(staleId)
        }
      }
    }

    // Run idempotent field-by-field migration BEFORE creating state or painting.
    const migration = migrateStorage(ctx, currentShell())

    let syncAuroraStars = () => {}
    if (typeof MutationObserver === 'function' && typeof document !== 'undefined' && document.body) {
      const host = document.createElement('div')
      host.id = 'zephyr-aurora-stars'
      host.setAttribute('aria-hidden', 'true')
      host.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;display:none'
      let layers = null
      const css = document.createElement('style')
      css.textContent = '#zephyr-aurora-stars canvas { position:absolute;inset:0;width:100%;height:100% }' +
        '#zephyr-aurora-stars .zf-meteor { position:absolute;left:calc(-1 * var(--len, 160px));top:0;width:var(--len, 160px);height:1.6px;border-radius:2px;opacity:0;pointer-events:none;transform-origin:100% 50%;' +
        'background:linear-gradient(90deg, rgba(190,215,255,0), rgba(205,230,255,.55) 70%, rgba(255,255,255,.95));box-shadow:0 0 6px 1px rgba(170,215,255,.35) }' +
        '#zephyr-aurora-stars .zf-meteor.go { animation:zf-meteor var(--dur, 900ms) cubic-bezier(.25,.1,.6,1) forwards }' +
        '@keyframes zf-meteor { 0% { opacity:0; transform:translate(var(--x0),var(--y0)) rotate(var(--a)) scaleX(.15) } 15% { opacity:1 } 65% { opacity:.85 } 100% { opacity:0; transform:translate(var(--x1),var(--y1)) rotate(var(--a)) scaleX(1) } }' +
        '@media (prefers-reduced-motion: reduce) { #zephyr-aurora-stars .zf-meteor { display:none } }'
      host.appendChild(css)
      const meteor = document.createElement('div')
      meteor.className = 'zf-meteor'
      host.appendChild(meteor)
      let meteorT = 0
      const fly = () => {
        meteorT = 0
        const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
        const seen = host.style.display !== 'none' && !document.hidden && (typeof document.hasFocus !== 'function' || document.hasFocus())
        if (seen && !calm) {
          const W = window.innerWidth, H = window.innerHeight
          const deg = (Math.random() < 0.5 ? 18 + 32 * Math.random() : 130 + 32 * Math.random())
          const rad = deg * Math.PI / 180, dist = (0.18 + 0.16 * Math.random()) * Math.max(W, H)
          const x0 = W * (0.12 + 0.76 * Math.random()), y0 = H * (0.04 + 0.30 * Math.random())
          const st = meteor.style
          st.setProperty('--a', deg.toFixed(1) + 'deg')
          st.setProperty('--len', Math.round(90 + 110 * Math.random()) + 'px')
          st.setProperty('--dur', Math.round(650 + 550 * Math.random()) + 'ms')
          st.setProperty('--x0', Math.round(x0) + 'px'); st.setProperty('--y0', Math.round(y0) + 'px')
          st.setProperty('--x1', Math.round(x0 + Math.cos(rad) * dist) + 'px'); st.setProperty('--y1', Math.round(y0 + Math.sin(rad) * dist) + 'px')
          meteor.classList.remove('go')
          void meteor.offsetWidth
          meteor.classList.add('go')
        }
        if (seen && !calm) meteorT = setTimeout(fly, 25000 + 45000 * Math.random())
      }
      let seed = 7
      const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
      let drawnFor = ''
      let twinkleT = 0, twinklePhase = 0
      const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null
      const stopTwinkle = () => { clearTimeout(twinkleT); twinkleT = 0 }
      const twinkle = () => {
        twinkleT = 0
        const level = (1 - Math.cos(twinklePhase)) / 2
        layers[0].style.opacity = String(level)
        layers[1].style.opacity = String(1 - level)
        twinklePhase = (twinklePhase + Math.PI / 48) % (Math.PI * 2)
        twinkleT = setTimeout(twinkle, 250)
      }
      const syncTwinkle = active => {
        if (!active || (motionQuery && motionQuery.matches)) {
          if (motionQuery && motionQuery.matches && layers) layers.forEach(c => { c.style.opacity = '0.5' })
          stopTwinkle()
          clearTimeout(meteorT)
          meteorT = 0
          return
        }
        if (!meteorT) meteorT = setTimeout(fly, 8000 + 12000 * Math.random())
        if (!twinkleT && layers) twinkle()
      }
      const draw = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
        const w = Math.round(window.innerWidth * dpr), h = Math.round(window.innerHeight * dpr)
        if (drawnFor === w + 'x' + h) return
        drawnFor = w + 'x' + h
        if (!layers) { layers = [document.createElement('canvas'), document.createElement('canvas')]; layers.forEach(c => host.appendChild(c)) }
        layers.forEach((c, i) => {
          if (!c.style.opacity) c.style.opacity = '0.5'
          seed = 7
          c.width = w
          c.height = h
          const g = c.getContext('2d')
          const n = Math.round(window.innerWidth * window.innerHeight / 1200)
          for (let k = 0; k < n; k++) {
            const x = rnd() * w, yN = rnd(), keep = rnd()
            if (keep > 0.25 + 0.75 * (1 - yN)) continue
            const y = yN * h * 0.80
            const big = rnd() > 0.95
            const r = (big ? 0.9 + 0.7 * rnd() : 0.45 + 0.5 * rnd()) * dpr
            const baseAlpha = big ? 0.85 + 0.15 * rnd() : 0.35 + 0.5 * rnd()
            const shimmer = Math.sin((k + 1) * (i ? 78.233 : 12.9898)) * 43758.5453
            const a = baseAlpha * (0.12 + 0.36 * (shimmer - Math.floor(shimmer)))
            const tint = rnd()
            const col = tint > 0.9 ? '255, 226, 196' : tint > 0.75 ? '196, 214, 255' : '240, 244, 255'
            if (big) {
              const halo = g.createRadialGradient(x, y, 0, x, y, r * 4)
              halo.addColorStop(0, `rgba(${col}, ${a * 0.35})`)
              halo.addColorStop(1, `rgba(${col}, 0)`)
              g.fillStyle = halo
              g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8)
            }
            g.fillStyle = `rgba(${col}, ${a})`
            g.beginPath()
            g.arc(x, y, r, 0, Math.PI * 2)
            g.fill()
          }
        })
      }
      const sync = () => {
        const on = (document.documentElement.dataset.hermesTheme === AURORA_THEME || (document.documentElement.dataset.hermesTheme === SKY_THEME && stored('aurora') === true)) && stored('away') !== true && stored(STORE_KEYS.sky) !== false
        host.style.display = on ? 'block' : 'none'
        const active = on && !document.hidden && (typeof document.hasFocus !== 'function' || document.hasFocus())
        syncTwinkle(active)
        if (!on && layers) {
          // display:none alone retains two full-window, high-DPI bitmaps.
          for (const c of layers) { c.width = c.height = 0; c.remove() }
          layers = null
          drawnFor = ''
        }
        if (!on || document.hidden) return
        draw()
        syncTwinkle(active)
        const sky = document.getElementById('zephyr-gl-sky')
        if (host.parentNode !== document.body ||
          (sky && host.compareDocumentPosition(sky) & Node.DOCUMENT_POSITION_FOLLOWING)) {
          if (sky) sky.after(host)
          else document.body.appendChild(host)
        }
      }
      document.body.appendChild(host)
      syncAuroraStars = sync
      const watch = new MutationObserver(sync)
      watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-hermes-theme'] })
      watch.observe(document.body, { childList: true })
      let resizeT = 0
      const onResize = () => { clearTimeout(resizeT); resizeT = setTimeout(sync, 250) }
      window.addEventListener('resize', onResize)
      window.addEventListener('focus', sync)
      window.addEventListener('blur', sync)
      document.addEventListener('visibilitychange', sync)
      motionQuery?.addEventListener?.('change', sync)
      if (motionQuery && !motionQuery.addEventListener) motionQuery.addListener?.(sync)
      sync()
      ctx.onDispose?.(() => {
        watch.disconnect()
        window.removeEventListener('resize', onResize)
        window.removeEventListener('focus', sync)
        window.removeEventListener('blur', sync)
        document.removeEventListener('visibilitychange', sync)
        motionQuery?.removeEventListener?.('change', sync)
        if (motionQuery && !motionQuery.removeEventListener) motionQuery.removeListener?.(sync)
        stopTwinkle()
        clearTimeout(resizeT)
        clearTimeout(meteorT)
        host.remove()
      })
    }

    // ── Tabs: Hermes natively handles session.next / session.prev ───────────

    const auto = atom(stored(STORE_KEYS.auto) !== false)
    let away = false
    if (typeof document !== 'undefined') {
      const domTheme = document.documentElement?.dataset?.hermesTheme || ''
      away = (stored('away') === true || stored(STORE_KEYS.auto) === false) && Boolean(domTheme) && !isOurTheme(domTheme)
    }

    setGlass(stored('gruvboxTint'), GLASS_DEFAULTS)
    const glassAtom = atom({ ...GLASS })
    const auroraSaved = stored('aurora') === true
    setAuroraLook(auroraSaved)
    const lookStore = stored(STORE_KEYS.look)
    const LOOKS = ['sunset', 'gruvbox', 'custom']
    const look = atom(!auroraSaved && LOOKS.includes(lookStore) ? lookStore : 'sunset')
    setLookMode(look.get())

    const appearance = atom(away ? 'hermes' : auroraSaved ? 'aurora' : look.get() === 'gruvbox' ? 'gruvbox' : look.get() === 'custom' ? 'custom' : 'sky')
    const appearanceAssets = atom(0)
    const fileError = atom('')

    const tint = atom(stored(STORE_KEYS.tint) === true)
    const sky = atom(stored(STORE_KEYS.sky) !== false)
    const chromeOn = atom(stored(STORE_KEYS.chrome) !== false)
    const replyGround = atom(stored(STORE_KEYS.replyGround) !== false)
    const margins = atom(stored(STORE_KEYS.margins) === true)
    const motion = atom(stored(STORE_KEYS.motion) !== false)
    const agentLight = atom(stored(STORE_KEYS.agentLight) !== false)
    const phase = atom(phaseAt(new Date()))
    const glOn = atom(stored(STORE_KEYS.glSky) !== false)
    const weatherMode = atom(Object.hasOwn(WEATHER_LABEL, stored(STORE_KEYS.weather)) ? stored(STORE_KEYS.weather) : 'live')
    const quality = atom(Object.hasOwn(QUALITY, stored(STORE_KEYS.quality)) ? stored(STORE_KEYS.quality) : 'balanced')
    const weatherNow = atom('')
    const library = atom(stored(STORE_KEYS.library) !== false)
    const homeOn = atom(stored(STORE_KEYS.home) !== false)
    const homeCard = atom(stored(STORE_KEYS.homeCard) === 'glass' ? 'glass' : 'matte')
    const initialSkin = sanitizeSkinData(stored(STORE_KEYS.skin), stored(STORE_KEYS.skinImage))
    setSkin(look.get() === 'gruvbox' ? (gruvboxTinted() ? glassSkin() : SKIN_DEFAULTS) : initialSkin)
    const skin = atom({ ...initialSkin })

    const rawSkyPhase = stored('skyPhase')
    const pin = atom(PHASES.includes(rawSkyPhase) ? rawSkyPhase : null)

    const persist = () => {
      ctx.storage.set(STORE_KEYS.auto, auto.get())
      ctx.storage.set(STORE_KEYS.tint, tint.get())
      ctx.storage.set(STORE_KEYS.sky, sky.get())
      ctx.storage.set(STORE_KEYS.chrome, chromeOn.get())
      ctx.storage.set(STORE_KEYS.replyGround, replyGround.get())
      ctx.storage.set(STORE_KEYS.look, look.get())
      ctx.storage.set(STORE_KEYS.margins, margins.get())
      ctx.storage.set(STORE_KEYS.motion, motion.get())
      ctx.storage.set(STORE_KEYS.agentLight, agentLight.get())
      ctx.storage.set(STORE_KEYS.glSky, glOn.get())
      ctx.storage.set(STORE_KEYS.weather, weatherMode.get())
      ctx.storage.set(STORE_KEYS.quality, quality.get())
      ctx.storage.set(STORE_KEYS.library, library.get())
      ctx.storage.set(STORE_KEYS.home, homeOn.get())
      ctx.storage.set(STORE_KEYS.homeCard, homeCard.get())
    }

    const applyMargins = on => {
      if (typeof document === 'undefined' || !document.documentElement) return
      if (!document.documentElement.dataset) document.documentElement.dataset = {}
      if (on) document.documentElement.dataset.zephyrMargins = 'spacious'
      else delete document.documentElement.dataset.zephyrMargins
    }

    const applyMotion = on => {
      if (typeof document === 'undefined' || !document.documentElement) return
      if (!document.documentElement.dataset) document.documentElement.dataset = {}
      if (on) delete document.documentElement.dataset.zephyrMotion
      else document.documentElement.dataset.zephyrMotion = 'off'
    }

    applyMargins(margins.get())
    applyMotion(motion.get())
    ensureMotionStyle()
    ensureSnippetStyle()
    ensureHomeStyle()
    const stopPreviewMeasure = ensurePreviewMeasureShim()
    const stopPastExchangeEdges = observePastExchangeEdges()

    // Track Chromium's chrome flag on documentElement so Portal/Classic rules react cleanly.
    const syncChromeFlag = on => {
      if (typeof document === 'undefined' || !document.documentElement) return
      if (!document.documentElement.dataset) document.documentElement.dataset = {}
      if (on) document.documentElement.dataset.zfChrome = 'on'
      else delete document.documentElement.dataset.zfChrome
    }
    syncChromeFlag(chromeOn.get())
    const chromeFlagUnsub = chromeOn.subscribe?.(syncChromeFlag)

    const PINNED_HOURS = { dawn: 5, sunrise: 7, day: 13, dusk: 19.25, night: 23.5 }
    const heldMoment = () => {
      const p = AURORA_LOOK ? 'night' : pin.get()
      if (!p) return null
      const h = PINNED_HOURS[p] ?? 13
      const d = new Date()
      d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0)
      return d
    }

    let previewTimer = null
    let previewClock = null
    const nowAt = () => (previewClock ? previewClock() : heldMoment() || new Date())
    const reducedMotion = () =>
      !motion.get() || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)

    let glSky = null
    let atmosphere = null
    let glFailed = false
    let blurTimer = null, blurObserver = null
    let liveFor = null
    let replyRefreshKey = ''
    let replyPictureVersion = 0
    let replyWeatherUntil = 0
    let lastWeatherSig = ''

    const surfaceOn = () => chromeOn.get() || sky.get() || look.get() !== 'sunset'

    let liveWeather = (() => {
      const cached = ctx.storage.get('liveWeather', null)
      return cached && cached.current ? cached.current : null
    })()

    const applyWeather = (instant = false) => {
      if (!glSky || AURORA_LOOK) {
        if (AURORA_LOOK && glSky) {
          glSky.setWeather(WEATHER_PRESETS.clear, 0, true)
        }
        return
      }
      const mode = weatherMode.get()
      const weights = mode === 'live'
        ? (liveWeather ? weatherFromLive(liveWeather) : WEATHER_PRESETS[synthWeather(new Date())])
        : (WEATHER_PRESETS[mode] || WEATHER_PRESETS.clear)
      const key = mode === 'live' ? (liveWeather ? `${liveWeather.weather_code}:${liveWeather.cloud_cover}` : 'synth') : mode
      const wind = mode === 'live' && liveWeather ? `${liveWeather.wind_speed_10m ?? ''}:${liveWeather.wind_direction_10m ?? ''}` : ''
      const sig = `${mode}:${key}:${JSON.stringify(weights)}:${wind}`
      if (!instant && sig === lastWeatherSig) return
      lastWeatherSig = sig
      glSky.setWeather(weights, mode === 'live' ? 120 : 25, instant)
      if (mode === 'live' && liveWeather) {
        if (typeof liveWeather.wind_direction_10m === 'number' || typeof liveWeather.wind_speed_10m === 'number') {
          glSky.setWind(liveWeather.wind_direction_10m, liveWeather.wind_speed_10m)
        }
        const cc = liveWeather.cloud_cover
        weatherNow.set(cc != null ? `${Math.round(cc)}% cloud` : '')
      } else {
        weatherNow.set('')
      }
      replyRefreshKey = ''
      replyWeatherUntil = Date.now() + (mode === 'live' ? 120_000 : 25_000)
    }

    const applyFpsCap = () => {
      if (!glSky) return
      const full = (QUALITY[quality.get()] || QUALITY.balanced).fps
      glSky.setFps(reducedMotion() ? 0.25 : full)
    }

    const SKY_BLUR_MAX = 20
    const BLUR_NEW_CHAT = 0.15
    const BLUR_IN_CHAT = 0.25
    const isNewChat = () =>
      Boolean(document.querySelector?.("[data-slot='aui_intro'], [data-intro-holding]")) ||
      Boolean(document.querySelector?.("[data-slot='composer-bounds']") && !document.querySelector?.("[data-slot='aui_message-group'], [data-role='user'], [data-role='assistant']"))

    const syncBlur = () => {
      if (!glSky) return
      glSky.setBlur(SKY_BLUR_MAX * (isNewChat() ? BLUR_NEW_CHAT : BLUR_IN_CHAT))
    }

    // Blur follows landing/chat transitions. Avoid scanning the whole window
    // every second, especially on long idle conversations.
    const observeBlur = () => {
      if (typeof MutationObserver !== 'function' || !document.body) return
      const relevant = "[data-slot='aui_intro'], [data-intro-holding], [data-slot='composer-bounds'], [data-slot='aui_message-group'], [data-role='user'], [data-role='assistant']"
      const changed = r => {
        if (r.type !== 'attributes') return changedSubtree(r, relevant)
        return r.attributeName === 'data-intro-holding' || r.target.matches(relevant) ||
          ['aui_intro', 'composer-bounds', 'aui_message-group', 'user', 'assistant'].includes(r.oldValue)
      }
      blurObserver = new MutationObserver(records => {
        if (blurTimer !== null || !records.some(changed)) return
        blurTimer = setTimeout(() => { blurTimer = null; syncBlur() }, 48)
      })
      blurObserver.observe(document.body, { childList: true, subtree: true, attributeOldValue: true,
        attributeFilter: ['data-intro-holding', 'data-slot', 'data-role'] })
    }

    const dropGl = () => {
      blurObserver?.disconnect()
      blurObserver = null
      if (blurTimer !== null) clearTimeout(blurTimer)
      blurTimer = null
      if (previewTimer) clearTimeout(previewTimer)
      previewTimer = null
      previewClock = null
      if (glSky) glSky.dispose()
      glSky = null
    }

    const ensureGl = () => {
      if (glSky || glFailed || zfDisposed) return glSky
      const skyOpts = {
        quality: quality.get(),
        deferFirstFrame: true,
        lat: liveSolar?.lat ?? getApproxCoords()[0],
        lng: liveSolar?.lng ?? getApproxCoords()[1],
        onError: err => console.warn?.('[zephyr]', err),
        onContextLost: () => { if (!zfDisposed) renderSky(nowAt()) },
        onContextRestored: () => { if (!zfDisposed) { dropGl(); renderSky(nowAt()) } },
      }
      glSky = createSky(skyOpts)
      if (!glSky) {
        glFailed = true
        return null
      }
      applyFpsCap()
      applyWeather(true)
      glSky.setAurora(AURORA_LOOK)
      glSky.setHold(heldMoment())
      syncBlur()
      observeBlur()
      atmosphere?.sync()
      glSky.start()
      return glSky
    }

    const renderReplyGround = now => {
      if (typeof document === 'undefined' || !document.head) return
      let sheet = document.getElementById('zephyr-reply-ground')
      if (!replyGround.get()) { sheet?.remove(); replyRefreshKey = ''; return }
      if (document.hidden) return
      const key = [
        Math.floor(now.getTime() / (5 * 60 * 1000)),
        away,
        chromeOn.get(),
        sky.get(),
        look.get(),
        AURORA_LOOK,
        Boolean(glSky),
        weatherMode.get(),
        lastWeatherSig,
        replyPictureVersion,
        pictureRevision,
        ...SKIN_SLIDERS.map(([k]) => SKIN[k]),
        ...SKIN_COLORS.map(([k]) => SKIN[k]),
        SKIN.fit,
        SKIN.posX,
        SKIN.posY,
        Date.now() < replyWeatherUntil ? Math.floor(Date.now() / 60_000) : 'settled',
        document.documentElement.className,
        document.documentElement.dataset?.shell || '',
        window.innerWidth,
        window.innerHeight,
      ].join(':')
      if (key === replyRefreshKey) return
      replyRefreshKey = key
      const native = replyHostGround()
      const styled = !away && chromeOn.get() && document.documentElement.classList?.contains?.('dark')
      const gradient = skyAt(new Date(Math.floor(now.getTime() / (5 * 60 * 1000)) * (5 * 60 * 1000)))
      const material = LOOK_MODE !== 'sunset' ? gruvboxMaterial() : zephyrMaterial(gradient)
      const ink = styled ? LOOK_MODE !== 'sunset' ? hexRgb(SKIN.ink) : [255, 255, 255] : native.ink
      let samples = native.samples
      if (!away && sky.get()) {
        if (gruvboxTinted()) samples = [hexRgb(GLASS.ground)]
        else if (LOOK_MODE !== 'sunset') {
          preparePictureBackdrop(String(SKIN.image || ''))
          samples = pictureBackdrop(native.bounds, chromeOn.get())
        } else {
          const rendered = glSky?.backdrop(native.bounds)
          samples = rendered || replyCssSky(gradient)
          if (glSky && !rendered) replyRefreshKey = ''
        }
      }
      if (!samples.length) samples = replyCssSky(gradient)
      const css = replyGroundCss(replyMaterial(ink, styled ? material.tint : native.tint, samples))
      if (!css) { sheet?.remove(); return }
      if (!sheet) {
        sheet = document.createElement('style')
        sheet.id = 'zephyr-reply-ground'
        document.head.appendChild(sheet)
      }
      if (sheet.textContent !== css) sheet.textContent = css
    }

    setPictureReady(() => {
      if (zfDisposed) return
      replyPictureVersion += 1
      renderReplyGround(nowAt())
    })

    let files = null

    const renderSky = now => {
      syncAuroraStars()
      files?.syncBackdrop?.()
      if (away) { dropGl(); clearSky(); renderReplyGround(now); return }
      const lookNow = look.get()
      const backdrop = sky.get()
      const chrome = chromeOn.get()
      if (!backdrop && !chrome) {
        dropGl()
        clearSky()
        renderReplyGround(now)
        return
      }
      let gl = !backdrop || lookNow !== 'sunset'
        ? (dropGl(), null)
        : glOn.get()
          ? ensureGl()
          : (dropGl(), null)
      if (gl?.isContextLost?.()) gl = null
      if (gl) gl.setHold(heldMoment())
      paintSky(now, Boolean(gl), { backdrop, chrome, heldPhase: previewClock ? null : pin.get() })
      renderReplyGround(now)
    }

    const refreshWeather = () => {
      if (zfDisposed || away || !sky.get() || look.get() !== 'sunset' || AURORA_LOOK || weatherMode.get() !== 'live') {
        return Promise.resolve()
      }
      return syncWeather(ctx, { signal: netAbort?.signal, isDisposed })
        .then(current => {
          if (zfDisposed) return
          if (current) liveWeather = current
          atmosphere?.sync()
          applyWeather()
        })
        .catch(() => {})
    }

    const weatherTimer = setInterval(refreshWeather, WEATHER_TTL_MS)

    const writeSun = date => {
      if (typeof document === 'undefined' || !document.documentElement) return
      const s = getApproxCoords ? date : date
      const h = date.getHours() + date.getMinutes() / 60
      const rise = liveSolar?.rise ?? 7.38
      const set = liveSolar?.set ?? 18.75
      const span = Math.max(1, set - rise)
      const k = Math.max(0, Math.min(1, (h - rise) / span))
      const y = 78 - Math.sin(k * Math.PI) * 58
      document.documentElement.style?.setProperty?.('--zephyr-sun', y.toFixed(1))
    }

    function registerLive(ph) {
      const key = AURORA_LOOK
        ? 'aurora'
        : gruvboxTinted()
          ? 'gruvbox-tint:' + Object.keys(GLASS_DEFAULTS).filter(k => k !== 'thumb').map(k => GLASS[k]).join()
          : look.get() !== 'sunset'
            ? look.get()
            : ph
      if (liveFor === key) return
      liveFor = key
      ctx.register({
        id: 'theme.sky',
        area: THEMES_AREA,
        order: 38,
        data: {
          name: SKY_THEME,
          label: 'Zephyr',
          description: 'Choose Sky, Aurora, Gruvbox or Custom in Settings → Plugins → Zephyr.',
          colors: AURORA_LOOK ? AURORA_GROUNDS : gruvboxTinted() ? glassGrounds() : look.get() !== 'sunset' ? GRUVBOX_GROUNDS : GROUNDS[ph],
        },
      })
    }

    const apply = now => {
      const next = phaseAt(now)
      phase.set(next)
      writeSun(now)
      renderSky(now)
      if (away) return
      registerLive(next)
      requestTheme(SKY_THEME)
      if (tint.get()) {
        setAccentOverride(
          AURORA_LOOK
            ? AURORA_ACCENT
            : gruvboxTinted()
              ? GLASS.accent
              : look.get() !== 'sunset'
                ? GRUVBOX_ACCENT
                : GROUNDS[pin.get() || next].accent
        )
      } else {
        setAccentOverride(null)
      }
    }

    const pushSkin = next => {
      const merged = sanitizeSkinData({ ...skin.get(), ...next }, skin.get().image)
      setSkin(merged)
      skin.set({ ...SKIN })
      ctx.storage.set(STORE_KEYS.skin, skin.get())
      if (next?.image !== undefined) ctx.storage.set(STORE_KEYS.skinImage, skin.get().image)
      ensurePictureStyle(SKIN.image)
      files?.writeConfig?.(skin.get())
      if (look.get() === 'custom') apply(nowAt())
    }

    const pushGlass = next => {
      const clamped = sanitizeGlassData({ ...GLASS, ...next }, GLASS_DEFAULTS)
      setGlass(clamped, GLASS_DEFAULTS)
      glassAtom.set({ ...GLASS })
      ctx.storage.set('gruvboxTint', glassAtom.get())
      setSkin(gruvboxTinted() ? glassSkin() : SKIN_DEFAULTS)
      files?.syncBackdrop?.()
      if (look.get() !== 'gruvbox') {
        selectAppearance('gruvbox')
        return
      }
      liveFor = null
      apply(nowAt())
    }

    const restoreHostThemeTarget = () => {
      const map = stored(STORE_KEYS.hermesThemes, {})
      const prof = currentProfile()
      const candidate = validHostTheme(map?.[prof]) || validHostTheme(stored('hermesTheme')) || migration.fallbackHostTheme || defaultHostThemeForShell(currentShell())
      return candidate
    }

    const changeAppearance = id => {
      if (id === 'hermes') {
        away = true
        ctx.storage.set('away', true)
        auto.set(false)
        ctx.storage.set(STORE_KEYS.auto, false)
        appearance.set('hermes')
        dropGl()
        clearSky()
        setAccentOverride(null)
        requestTheme(restoreHostThemeTarget())
        syncAuroraStars()
        replyRefreshKey = ''
        renderReplyGround(nowAt())
        return
      }
      away = false
      ctx.storage.set('away', false)
      auto.set(true)
      ctx.storage.set(STORE_KEYS.auto, true)
      const wasAurora = AURORA_LOOK
      if (id === 'aurora') {
        setAuroraLook(true)
        ctx.storage.set('aurora', true)
        if (!wasAurora) ctx.storage.set('lookWeather', weatherMode.get())
        weatherMode.set('clear')
        ctx.storage.set(STORE_KEYS.weather, 'clear')
        look.set('sunset')
        setLookMode('sunset')
        ctx.storage.set(STORE_KEYS.look, 'sunset')
        appearance.set('aurora')
      } else {
        if (AURORA_LOOK) {
          setAuroraLook(false)
          ctx.storage.set('aurora', false)
          const remembered = stored('lookWeather')
          const savedWeather = typeof remembered === 'string' ? remembered : remembered?.sky
          if (savedWeather && Object.hasOwn(WEATHER_LABEL, savedWeather)) {
            weatherMode.set(savedWeather)
            ctx.storage.set(STORE_KEYS.weather, savedWeather)
          }
        }
        const nextLook = id === 'gruvbox' ? 'gruvbox' : id === 'custom' ? 'custom' : 'sunset'
        look.set(nextLook)
        setLookMode(nextLook)
        ctx.storage.set(STORE_KEYS.look, nextLook)
        appearance.set(id)
        if (nextLook === 'gruvbox') {
          setSkin(gruvboxTinted() ? glassSkin() : SKIN_DEFAULTS)
          ensurePictureStyle(SKIN.image)
          files?.syncBackdrop?.()
        } else if (nextLook === 'custom') {
          setSkin(sanitizeSkinData(skin.get(), skin.get().image))
          ensurePictureStyle(SKIN.image)
        }
      }
      // Sky and Aurora share a canvas. Update the running shader and its cloud
      // cover together, including when switching away from a day preview.
      if (AURORA_LOOK !== wasAurora) {
        if (previewTimer !== null) clearTimeout(previewTimer)
        previewTimer = null
        previewClock = null
        glSky?.setClock(null, false)
        glSky?.setAurora(AURORA_LOOK)
        applyWeather(true)
      }
      liveFor = null
      apply(nowAt())
      void refreshWeather()
    }

    const chooseScene = value => {
      if (value.startsWith('sky:')) {
        const next = value.slice(4)
        const v = PHASES.includes(next) ? next : null
        pin.set(v)
        ctx.storage.set('skyPhase', v)
        value = 'sky'
      }
      changeAppearance(value)
    }

    const schedule = createSceneSchedule({
      atom, storage: ctx.storage,
      currentScene: () => appearance.get() === 'sky' ? 'sky:' + (pin.get() || 'live') : appearance.get(),
      applyScene: value => {
        // A day preview must never outlive a real change of scene.
        if (previewTimer !== null) clearTimeout(previewTimer)
        previewTimer = null
        previewClock = null
        glSky?.setClock(null, false)
        chooseScene(value)
      },
      canFade: () => sky.get() && !reducedMotion(),
    })

    const selectAppearance = value => {
      if (value === 'resume') return schedule.resume()
      chooseScene(value)
      schedule.sync('manual')
    }
    const setSkyPhase = next => selectAppearance('sky:' + (next || 'live'))

    const previewDay = () => {
      if (previewTimer) clearTimeout(previewTimer)
      const start = Date.now()
      const duration = 60_000
      const step = () => {
        if (zfDisposed) return
        const k = Math.min(1, (Date.now() - start) / duration)
        const d = new Date()
        d.setHours(0, 0, 0, 0)
        d.setMinutes(Math.round(k * 1440))
        previewClock = () => d
        renderSky(d)
        if (k < 1) previewTimer = setTimeout(step, 50)
        else {
          previewTimer = null
          previewClock = null
          glSky?.setClock?.(null, false)
          apply(nowAt())
        }
      }
      if (glSky) {
        glSky.setClock(() => {
          const k = Math.min(1, (Date.now() - start) / duration)
          const d = new Date()
          d.setHours(0, 0, 0, 0)
          d.setMinutes(Math.round(k * 1440))
          return d
        }, true)
      }
      step()
    }

    files = createFileController({
      ctx,
      atom,
      look,
      skin,
      fileError,
      appearanceAssets,
      pushSkin,
      apply,
      nowAt,
      getGlSky: () => glSky,
      isDisposed,
    })

    const agentLightController = createAgentLightController({
      agentLight,
      motion,
      reducedMotion,
      isDisposed,
    })
    agentLightController.apply(agentLight.get())
    const agentLightUnsub = agentLight.subscribe?.(on => agentLightController.apply(on))

    const savedLevel = stored('atmosphere')
    const atmosphereLevel = atom(['off', 'expressive'].includes(savedLevel) ? savedLevel : 'subtle')
    const customAtmosphere = atom(stored('customAtmosphere') === true)
    atmosphere = createAtmosphere({
      level: atmosphereLevel, customEnabled: customAtmosphere,
      motion, agentLight, sky, appearance, weatherMode, reducedMotion,
      getSky: () => glSky, previewing: atom(false),
      getWeatherCode: () => liveWeather?.weather_code,
    })

    const focusController = createFocusModeController({
      ctx,
      atom,
      onToggleChange: () => { renderReplyGround(nowAt()) },
      isDisposed,
    })

    const snippets = createSnippetsController({
      ctx,
      atom,
      library,
      isDisposed,
    })

    const homeApi = createHomeController({
      ctx,
      atom,
      homeOn,
      homeCard,
      snippets,
      isDisposed,
    })

    const wideSidebar = createWideSidebarController({
      ctx,
      chromeOn,
      onLayoutChange: () => { renderReplyGround(nowAt()) },
      isDisposed,
    })

    registerLive(phaseAt(nowAt()))

    let themeObs = null
    if (typeof MutationObserver === 'function' && typeof document !== 'undefined') {
      const onThemeOrShell = records => {
        if (zfDisposed) return
        const shellChanged = records?.some?.(r => r.attributeName === 'data-shell')
        const picked = document.documentElement.dataset.hermesTheme || ''
        if (picked && !isOurTheme(picked)) {
          const map = { ...(stored(STORE_KEYS.hermesThemes, {}) || {}) }
          map[currentProfile()] = picked
          ctx.storage.set(STORE_KEYS.hermesThemes, map)
          ctx.storage.set('hermesTheme', picked)
          if (!away) {
            away = true
            ctx.storage.set('away', true)
            dropGl()
            clearSky()
            setAccentOverride(null)
          }
          appearance.set('hermes')
          schedule.sync()
          syncAuroraStars()
          replyRefreshKey = ''
          renderReplyGround(nowAt())
          return
        }
        if (picked === SKY_THEME) {
          if (away) {
            away = false
            ctx.storage.set('away', false)
            appearance.set(AURORA_LOOK ? 'aurora' : look.get() === 'sunset' ? 'sky' : look.get())
            schedule.sync()
            apply(nowAt())
          } else if (shellChanged) {
            renderSky(nowAt())
            wideSidebar.sync()
          }
          return
        }
        if (picked && isOurTheme(picked)) {
          const legacyPhase = PHASES.find(p => picked === phaseThemeName(p))
          if (legacyPhase) {
            pin.set(legacyPhase)
            ctx.storage.set('skyPhase', legacyPhase)
          }
          selectAppearance(picked === AURORA_THEME ? 'aurora' : picked === GRUVBOX_THEME ? 'gruvbox' : 'sky')
          return
        }
        if (shellChanged) {
          renderSky(nowAt())
          wideSidebar.sync()
        }
      }
      themeObs = new MutationObserver(onThemeOrShell)
      themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-hermes-theme', 'data-shell'] })
    }

    ctx.register({
      id: 'phase-chip',
      area: 'statusBar.right',
      order: 96,
      render: () =>
        jsx(PhaseChip, {
          appearance,
          held: pin,
          scheduleStatus: schedule.status,
          onSelect: selectAppearance,
        }),
    })

    registerZephyrSettings({
      ctx,
      schedule,
      appearance,
      appearanceAssets,
      sky,
      chromeOn,
      tint,
      replyGround,
      glOn,
      getGlFailed: () => glFailed,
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
    })

    const tick = () => {
      if (zfDisposed) return
      schedule.sync()
      const now = nowAt()
      writeSun(now)
      if (surfaceOn() || replyGround.get()) renderSky(now)
      if (glSky && weatherMode.get() === 'live' && !liveWeather) applyWeather()
      if (phaseAt(now) !== phase.get()) apply(now)
    }

    const timer = setInterval(tick, 60_000)
    schedule.sync()

    apply(nowAt())
    if (!away && sky.get() && look.get() === 'sunset') {
      syncSolar(ctx, { signal: netAbort?.signal, isDisposed })
        .then(() => {
          if (zfDisposed) return
          schedule.sync()
          if (glSky && liveSolar?.lat != null) glSky.setLocation(liveSolar.lat, liveSolar.lng)
          apply(nowAt())
          return refreshWeather()
        })
        .catch(() => {})
    }

    ctx.onDispose?.(() => {
      zfDisposed = true
      netAbort?.abort?.()
      schedule.dispose()
      clearInterval(timer)
      clearInterval(weatherTimer)
      chromeFlagUnsub?.()
      agentLightUnsub?.()
      themeObs?.disconnect?.()
      dropGl()
      clearSky()
      setAccentOverride(null)
      setPictureReady(() => {})
      resetPictureCache()
      setLiveSolar(null)
      skyFrameHooks.clear()
      stopPreviewMeasure?.()
      stopPastExchangeEdges()
      files?.dispose?.()
      atmosphere.dispose()
      agentLightController?.dispose?.()
      focusController?.dispose?.()
      wideSidebar?.dispose?.()
      snippets?.dispose?.()
      homeApi?.dispose?.()
      if (typeof document !== 'undefined') {
        document.getElementById('zephyr-reply-ground')?.remove()
        document.getElementById('zephyr-picture')?.remove()
        document.getElementById('zephyr-motion-style')?.remove()
        const root = document.documentElement
        if (root?.dataset) {
          delete root.dataset.zephyrMargins
          delete root.dataset.zephyrMotion
          delete root.dataset.zfChrome
          delete root.dataset.zfFocus
          delete root.dataset.zfArc
          delete root.dataset.zfArcOpen
          delete root.dataset.zfArcSide
          delete root.dataset.zfArcReady
        }
        root?.style?.removeProperty?.('--zephyr-sun')
      }
    })
  },
}
