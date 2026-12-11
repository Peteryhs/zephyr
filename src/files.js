import {
  BACKWATER_FILE,
  BACKWATER_URL,
  GLASS_DEFAULTS,
  SKIN_DEFAULTS,
  STORE_KEYS,
  setBackwaterUrl,
} from './constants.js'
import {
  GLASS,
  SKIN,
  ensurePictureStyle,
  glassPaletteFrom,
  gruvboxTinted,
  setGlass,
} from './material.js'
import { sanitizeSkinData } from './storage.js'

// ══ §7c FILES, CUSTOM THEME SYNC & WALLPAPER BACKDROP ══════════════════════

const CONFIG_HELP =
  'Zephyr Custom look. Edit and save; Hermes follows. image: a path (~/Pictures/x.jpg), ' +
  'a URL, or "uploaded" to keep the picture from Settings. Colours are hex; opacities and ' +
  'filters are numbers. Delete a key to get its default.'

export const fileUrl = path => {
  const s = String(path || '').replace(/\\/g, '/')
  return 'file://' + encodeURI(s.startsWith('/') ? s : '/' + s)
}

export const urlToPath = (v, homeDir = '') => {
  const t = String(v || '')
  if (t.startsWith('data:')) return 'uploaded'
  if (!t.startsWith('file://')) return t
  let abs = decodeURI(t.slice(7))
  if (/^\/[A-Za-z]:\//.test(abs)) abs = abs.slice(1)
  return homeDir && abs.startsWith(homeDir + '/') ? '~' + abs.slice(homeDir.length) : abs
}

export const pathToUrl = (v, homeDir = '') => {
  const t = String(v || '').trim()
  if (!t || /^(file|https?|data|blob):/i.test(t)) return t
  const abs = t.startsWith('~/') && homeDir ? homeDir + t.slice(1) : t
  return /^(?:[A-Za-z]:[\\/]|\/)/.test(abs) ? fileUrl(abs) : t
}

export const buildCustomConfigText = (sk, homeDir = '') => {
  const out = { _help: CONFIG_HELP }
  for (const key of Object.keys(SKIN_DEFAULTS)) {
    out[key] = key === 'image' ? urlToPath(sk[key], homeDir) : sk[key]
  }
  return JSON.stringify(out, null, 2) + '\n'
}

export const parseCustomConfigText = (text, currentImage, homeDir = '') => {
  const data = JSON.parse(text)
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('zephyr-theme.json must be a JSON object')
  }
  const patch = {}
  for (const key of Object.keys(SKIN_DEFAULTS)) {
    if (data[key] !== undefined && data[key] !== null && data[key] !== '') patch[key] = data[key]
  }
  if (patch.image === 'uploaded') delete patch.image
  else if (patch.image) patch.image = pathToUrl(patch.image, homeDir)
  return sanitizeSkinData(
    { ...SKIN_DEFAULTS, ...(patch.image ? {} : { image: currentImage }), ...patch },
    currentImage
  )
}

export function createFileController({
  ctx,
  atom,
  look,
  skin,
  fileError,
  appearanceAssets,
  pushSkin,
  apply,
  nowAt,
  getGlSky,
  isDisposed,
}) {
  const desk = typeof window !== 'undefined' ? window.hermesDesktop : null
  let homeDir = ''
  let configPath = ''
  let lastConfigText = null
  let fromFile = false
  let grantedFolder = null

  const joinNative = (base, ...parts) => {
    const sep = String(base).includes('\\') ? '\\' : '/'
    return [String(base).replace(/[\\/]+$/, ''), ...parts].join(sep)
  }

  const deriveHermesHome = pluginsRoot => {
    const clean = String(pluginsRoot || '').replace(/[\\/]+$/, '')
    const sep = clean.includes('\\') ? '\\' : '/'
    const idx = clean.toLowerCase().lastIndexOf(`${sep}desktop-plugins`)
    const hermesHome = idx >= 0 ? clean.slice(0, idx) : clean
    const home = hermesHome.replace(/[\\/]\.hermes$/i, '')
    return { hermesHome, home: home !== hermesHome ? home : '', sep }
  }

  const writeConfig = async sk => {
    if (fromFile || isDisposed()) return
    const text = buildCustomConfigText(sk, homeDir)
    if (text === lastConfigText) return
    lastConfigText = text
    let wrote = false
    if (configPath && desk?.writeTextFile) {
      try {
        const res = await desk.writeTextFile(configPath, text)
        if (res && res.ok === false) throw new Error(res.error || 'write failed')
        wrote = true
        fileError.set('')
      } catch (err) {
        fileError.set(`Could not write ${configPath}: ${String(err?.message || err)}`)
        return
      }
    }
    if (!wrote && ctx.files?.writeText) {
      try {
        await ctx.files.writeText('data', 'zephyr-theme.json', text)
        fileError.set('')
      } catch (err) {
        fileError.set(`Could not save zephyr-theme.json: ${String(err?.message || err)}`)
      }
    }
  }

  const readConfig = async (switchTo = true) => {
    if (isDisposed()) return
    let text = null
    if (configPath && desk?.readFileText) {
      try {
        const res = await desk.readFileText(configPath)
        if (isDisposed()) return
        if (res && res.ok !== false && typeof res.text === 'string') text = res.text
      } catch {
        return
      }
    } else if (ctx.files?.readText) {
      try {
        const res = await ctx.files.readText('data', 'zephyr-theme.json')
        if (isDisposed()) return
        if (typeof res === 'string') text = res
      } catch {
        return
      }
    }
    if (text === null || text === lastConfigText) return
    lastConfigText = text
    let next
    try {
      next = parseCustomConfigText(text, skin.get().image, homeDir)
      fileError.set('')
    } catch (err) {
      const msg = `zephyr-theme.json is not valid JSON: ${String(err?.message || err)}`
      fileError.set(msg)
      console.warn?.('[zephyr]', msg)
      return
    }
    if (isDisposed()) return
    if (!switchTo && look.get() !== 'custom') {
      skin.set(next)
      ctx.storage.set(STORE_KEYS.skin, next)
      return
    }
    fromFile = true
    try { pushSkin(next) } finally { fromFile = false }
  }

  const resolvePluginFiles = async () => {
    if (isDisposed()) return
    let found = null
    if (desk?.desktopPluginsRoot && desk?.readDir) {
      const root = await desk.desktopPluginsRoot()
      if (isDisposed()) return
      const derived = deriveHermesHome(root)
      homeDir = derived.home
      configPath = joinNative(derived.hermesHome, 'zephyr-theme.json')
      const names = async dir => {
        try { return ((await desk.readDir(dir)) || {}).entries || [] } catch { return [] }
      }
      // Deterministic lookup inside the `zephyr` plugin package only (never scan unrelated folders).
      const zephyrDir = joinNative(root, 'zephyr')
      const here = await names(zephyrDir)
      const direct = here.find(e => e.name === BACKWATER_FILE && !e.isDirectory)
      if (direct) found = direct.path || joinNative(zephyrDir, BACKWATER_FILE)
      else if (here.some(e => e.name === 'assets' && e.isDirectory)) {
        const assetsDir = joinNative(zephyrDir, 'assets')
        const hit = (await names(assetsDir)).find(e => e.name === BACKWATER_FILE && !e.isDirectory)
        if (hit) found = hit.path || joinNative(assetsDir, BACKWATER_FILE)
      }
    }

    if (!found && ctx.files?.readDataUrl) {
      for (const candidate of [BACKWATER_FILE, `assets/${BACKWATER_FILE}`]) {
        try {
          const url = await ctx.files.readDataUrl('data', candidate)
          if (isDisposed()) return
          if (typeof url === 'string' && url.startsWith('data:')) {
            found = url
            break
          }
        } catch {}
      }
    }

    if (found && !isDisposed()) {
      const url = /^(data|file|https?):/i.test(found) ? found : fileUrl(found)
      const was = BACKWATER_URL
      setBackwaterUrl(url)
      SKIN_DEFAULTS.image = url
      const curSkin = skin.get()
      if (!SKIN.image || SKIN.image === was || SKIN.image === 'data:,') {
        Object.assign(SKIN, { ...SKIN, image: url })
      }
      if (!curSkin.image || curSkin.image === was || curSkin.image === 'data:,') {
        skin.set({ ...curSkin, image: url })
      }
      ensurePictureStyle(SKIN.image)
      appearanceAssets.set(appearanceAssets.get() + 1)
      apply(nowAt())
    }
    await readConfig(false)
  }

  resolvePluginFiles().catch(err => console.warn?.('[zephyr] plugin files:', String(err)))

  let configTicks = 0
  const configTimer = setInterval(() => {
    if (isDisposed()) return
    if (typeof document !== 'undefined' && document.hidden) return
    configTicks += 1
    if (configTicks % 15 !== 0 && !document.hasFocus?.()) return
    readConfig(true)
  }, 2000)

  const openConfig = async () => {
    if (isDisposed()) return
    if (configPath && desk?.readFileText) {
      let exists = false
      try { const r = await desk.readFileText(configPath); exists = Boolean(r && r.ok !== false) } catch {}
      if (!exists) {
        lastConfigText = null
        await writeConfig(skin.get())
      }
      desk.revealPath?.(configPath)
      return
    }
    if (ctx.files?.requestFolder) {
      try {
        grantedFolder = await ctx.files.requestFolder('Pick a folder for zephyr-theme.json')
        if (grantedFolder && ctx.files?.writeText) {
          await ctx.files.writeText(grantedFolder, 'zephyr-theme.json', buildCustomConfigText(skin.get(), homeDir))
          fileError.set('')
        }
      } catch (err) {
        fileError.set(`Folder request failed: ${String(err?.message || err)}`)
      }
    }
  }

  const importConfigText = text => {
    try {
      const next = parseCustomConfigText(text, skin.get().image, homeDir)
      fileError.set('')
      pushSkin(next)
      return true
    } catch (err) {
      fileError.set(`Invalid theme JSON: ${String(err?.message || err)}`)
      return false
    }
  }

  const exportConfigText = () => buildCustomConfigText(skin.get(), homeDir)

  const readAsDataUrl = file => new Promise(resolve => {
    if (typeof FileReader === 'undefined') { resolve(''); return }
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => resolve('')
    reader.readAsDataURL(file)
  })

  const shrinkDataUrl = (dataUrl, max = 2560) => new Promise(resolve => {
    if (typeof Image === 'undefined' || typeof document === 'undefined') { resolve(dataUrl); return }
    const img = new Image()
    img.onload = () => {
      if (!img.naturalWidth || img.naturalWidth <= max) return resolve(dataUrl)
      const scale = max / img.naturalWidth
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.92))
    }
    img.onerror = () => resolve(dataUrl)
    img.src = dataUrl
  })

  const useImageFile = async file => {
    if (!file || isDisposed()) return
    const raw = await readAsDataUrl(file)
    if (!raw || isDisposed()) return
    const fitted = raw.length > 3_200_000 ? await shrinkDataUrl(raw) : raw
    if (isDisposed()) return
    pushSkin({ image: fitted })
  }

  // ── Gruvbox wallpaper backdrop & desktop-aligned tint (no host glass writes) ──
  const BACKDROP_STYLE = 'zephyr-glass-backdrop'
  let backdrop = ''
  try {
    const b = ctx.storage.get('glassBackdrop')
    if (typeof b === 'string' && b.startsWith('data:image/')) backdrop = b
  } catch {}
  let bx = NaN, by = NaN, trackTimer = 0, trackRaf = 0, still = 0

  const placeBackdrop = () => {
    if (typeof window === 'undefined' || !window.screen || typeof document === 'undefined') return false
    const x = (window.screenX || 0) - (window.screen.left || 0)
    const y = (window.screenY || 0) - (window.screen.top || 0)
    if (x === bx && y === by) return false
    bx = x; by = y
    const root = document.documentElement?.style
    root?.setProperty?.('--zf-bx', `${-x}px`)
    root?.setProperty?.('--zf-by', `${-y}px`)
    root?.setProperty?.('--zf-bw', `${window.screen.width}px`)
    root?.setProperty?.('--zf-bh', `${window.screen.height}px`)
    return true
  }
  const stopTracking = () => {
    clearTimeout(trackTimer)
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(trackRaf)
    trackTimer = 0
    trackRaf = 0
  }
  const trackBackdrop = () => {
    stopTracking()
    if (isDisposed() || !backdrop || !gruvboxTinted() || document.hidden || !document.hasFocus?.()) return
    if (placeBackdrop()) still = 0
    const burst = () => {
      if (isDisposed()) return
      if (placeBackdrop()) still = 0
      else still += 1
      if (still < 30 && typeof requestAnimationFrame === 'function') trackRaf = requestAnimationFrame(burst)
      else { trackRaf = 0; trackTimer = setTimeout(poll, 250) }
    }
    const poll = () => {
      if (isDisposed()) return
      if (placeBackdrop()) {
        still = 0
        if (typeof requestAnimationFrame === 'function') trackRaf = requestAnimationFrame(burst)
      } else {
        trackTimer = setTimeout(poll, 250)
      }
    }
    trackTimer = setTimeout(poll, 250)
  }

  const syncBackdrop = () => {
    if (typeof document === 'undefined') return
    const on = Boolean(backdrop) && gruvboxTinted()
    const root = document.documentElement
    if (on) root.setAttribute('data-zf-backdrop', '')
    else root.removeAttribute?.('data-zf-backdrop')
    let el = document.getElementById(BACKDROP_STYLE)
    if (!on) { el?.remove(); stopTracking(); return }
    if (!el && document.head) {
      el = document.createElement('style')
      el.id = BACKDROP_STYLE
      document.head.appendChild(el)
    }
    const css = `html:root[data-zf-backdrop] body { background: linear-gradient(rgba(var(--zf-glass-rgb), var(--zf-glass-a)), rgba(var(--zf-glass-rgb), var(--zf-glass-a))) fixed, url("${backdrop}") var(--zf-bx, 0px) var(--zf-by, 0px) / var(--zf-bw, 100vw) var(--zf-bh, 100vh) no-repeat fixed, #000 !important; }`
    if (el && el.textContent !== css) el.textContent = css
    bx = by = NaN
    placeBackdrop()
    trackBackdrop()
  }

  const onBackdropResize = () => { if (!isDisposed() && backdrop && gruvboxTinted()) { bx = NaN; placeBackdrop() } }
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', trackBackdrop)
    window.addEventListener('blur', stopTracking)
    window.addEventListener('resize', onBackdropResize)
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', trackBackdrop)
  }

  const bakeBackdrop = img => {
    const W = (typeof window !== 'undefined' && window.screen?.width) || 1440
    const H = (typeof window !== 'undefined' && window.screen?.height) || 900
    const pad = 60
    const c = document.createElement('canvas')
    c.width = W; c.height = H
    const g = c.getContext('2d')
    const nw = img.naturalWidth || 1, nh = img.naturalHeight || 1
    const k = Math.max((W + pad * 2) / nw, (H + pad * 2) / nh)
    const dw = nw * k, dh = nh * k
    g.filter = 'blur(20px)'
    g.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh)
    return c.toDataURL('image/jpeg', 0.86)
  }

  const paletteFromImage = (url, pushGlass, onDone = null) => new Promise(resolve => {
    const finish = ok => {
      try { onDone?.() } catch {}
      resolve(ok)
    }
    if (typeof Image === 'undefined' || typeof document === 'undefined') { finish(false); return }
    const img = new Image()
    img.onload = () => {
      try {
        if (isDisposed()) { finish(false); return }
        const w = 64, h = 36, c = document.createElement('canvas')
        c.width = w; c.height = h
        const g = c.getContext('2d')
        g.drawImage(img, 0, 0, w, h)
        const pal = glassPaletteFrom(g.getImageData(0, 0, w, h).data)
        const tw = 240, th = 135, tc = document.createElement('canvas')
        tc.width = tw; tc.height = th
        tc.getContext('2d').drawImage(img, 0, 0, tw, th)
        backdrop = bakeBackdrop(img)
        ctx.storage.set('glassBackdrop', backdrop)
        pushGlass({ ...pal, thumb: tc.toDataURL('image/jpeg', 0.8) })
        finish(true)
      } catch {
        fileError.set('Could not sample wallpaper pixels.')
        finish(false)
      }
    }
    img.onerror = () => {
      fileError.set('Could not load wallpaper image.')
      finish(false)
    }
    img.src = url
  })

  const useWallpaperFile = async (file, pushGlass) => {
    if (!file || isDisposed()) return false
    if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && (typeof Blob === 'undefined' || file instanceof Blob)) {
      try {
        const objUrl = URL.createObjectURL(file)
        return paletteFromImage(objUrl, pushGlass, () => {
          try { URL.revokeObjectURL?.(objUrl) } catch {}
        })
      } catch {}
    }
    const url = await readAsDataUrl(file)
    if (!url || isDisposed()) return false
    return paletteFromImage(url, pushGlass)
  }

  const clearWallpaper = pushGlass => {
    backdrop = ''
    ctx.storage.set('glassBackdrop', '')
    pushGlass({ ...GLASS_DEFAULTS, tint: GLASS.tint })
  }

  const dispose = () => {
    clearInterval(configTimer)
    stopTracking()
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', trackBackdrop)
      window.removeEventListener('blur', stopTracking)
      window.removeEventListener('resize', onBackdropResize)
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', trackBackdrop)
      document.getElementById(BACKDROP_STYLE)?.remove()
      document.documentElement?.removeAttribute?.('data-zf-backdrop')
      for (const p of ['--zf-bx', '--zf-by', '--zf-bw', '--zf-bh']) {
        document.documentElement?.style?.removeProperty?.(p)
      }
    }
    if (grantedFolder && ctx.files?.release) {
      try { ctx.files.release(grantedFolder) } catch {}
      grantedFolder = null
    }
  }

  return {
    writeConfig,
    readConfig,
    openConfig,
    importConfigText,
    exportConfigText,
    useImageFile,
    syncBackdrop,
    useWallpaperFile,
    clearWallpaper,
    hasBackdrop: () => Boolean(backdrop),
    getConfigPath: () => configPath,
    dispose,
  }
}
