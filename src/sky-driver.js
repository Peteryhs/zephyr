import { QUALITY, SKY_DISPLAY_BRIGHTNESS, SYNTH_SEQUENCE, WEATHER_PRESETS } from './constants.js'
import { clamp01 } from './material.js'
import { replyMean } from './reply-legibility.js'
import { getApproxCoords, liveSolar, setLiveSolar } from './solar.js'

// ══ §6b SKY DRIVER, SOLAR & WEATHER ADAPTERS ═══════════════════════════════

export const skyFrameHooks = new Set()

// Live weather (open-meteo `current`) -> weights. Uses low/mid/high cloud
// fractions and WMO weather code to decide convective vs stratiform decks.
export const weatherFromLive = live => {
  const L = (live.cloud_cover_low ?? live.cloud_cover ?? 0) / 100
  const M = (live.cloud_cover_mid ?? 0) / 100
  const H = (live.cloud_cover_high ?? 0) / 100
  const code = live.weather_code ?? 0
  const vis = live.visibility ?? 24000
  const w = { cu: 0, sc: 0, st: 0, dark: 0, ac: 0, as: 0, ci: 0, cc: 0, cs: 0, haze: 0.06, rain: 0 }
  const stormy = code >= 95
  const showers = (code >= 80 && code <= 86) || stormy
  const precip = (code >= 51 && code <= 67) || (code >= 71 && code <= 77) || showers
  const fog = code === 45 || code === 48
  if (stormy) Object.assign(w, { cu: Math.max(L, 0.8), sc: 0.5, st: 0.6, dark: 1, rain: 1 })
  else if (showers) Object.assign(w, { cu: Math.max(L, 0.7), sc: 0.5, st: 0.3, dark: 0.7, rain: 0.7 })
  else if (precip) Object.assign(w, { cu: 0.1, sc: L * 0.5, st: Math.max(L, 0.85), dark: 0.7, rain: 0.8 })
  else if (fog) Object.assign(w, { st: 1, sc: 0.1, haze: 0.75 })
  else if (code >= 3 || L > 0.75) Object.assign(w, { sc: L, st: Math.max(0, L - 0.55) * 1.6, cu: L * 0.25, dark: L * 0.4 })
  else Object.assign(w, { cu: L * 1.05, sc: L * 0.35, dark: L * 0.15 })
  w.ac = M * (precip ? 0.15 : 0.45)
  w.as = M * (precip || code >= 3 ? 0.85 : 0.45)
  w.ci = H * 0.9
  w.cc = H * 0.3
  w.cs = H > 0.6 ? (H - 0.6) * 1.5 : 0
  w.haze = Math.max(w.haze, Math.min(0.8, 1 - Math.min(vis, 30000) / 30000) * 0.9)
  return w
}

export const WEATHER_TTL_MS = 30 * 60 * 1000

const netSignal = externalSignal => {
  const timeoutSig = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined
  if (!externalSignal) return timeoutSig
  if (timeoutSig && typeof AbortSignal !== 'undefined' && AbortSignal.any) {
    return AbortSignal.any([externalSignal, timeoutSig])
  }
  return externalSignal
}

export const weatherStatus = {
  source: 'fallback',   // 'live' | 'cached' | 'fallback'
  place: '',
  at: 0,
}

export const resetWeatherStatus = () => {
  weatherStatus.source = 'fallback'
  weatherStatus.place = ''
  weatherStatus.at = 0
}

export const syncSolar = async (ctx, opts = {}) => {
  if (typeof fetch === 'undefined') return
  const signal = opts.signal
  if (signal?.aborted || opts.isDisposed?.()) return
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Toronto'
    const cached = ctx.storage.get('solar', null)
    if (cached && cached.date === new Date().toDateString() && cached.tz === tz) {
      setLiveSolar(cached)
      return
    }
    const city = tz.split('/').pop()?.replace(/_/g, ' ') || 'Toronto'
    const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`, { signal: netSignal(signal) })
    if (!geoRes.ok || signal?.aborted || opts.isDisposed?.()) return
    const geoData = await geoRes.json()
    const loc = geoData.results?.[0]
    if (!loc || signal?.aborted || opts.isDisposed?.()) return
    const weatherRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&daily=sunrise,sunset&timezone=auto`,
      { signal: netSignal(signal) }
    )
    if (!weatherRes.ok || signal?.aborted || opts.isDisposed?.()) return
    const weatherData = await weatherRes.json()
    const todaySunrise = weatherData.daily?.sunrise?.[0]
    const todaySunset = weatherData.daily?.sunset?.[0]
    if (todaySunrise && todaySunset) {
      const riseD = new Date(todaySunrise)
      const setD = new Date(todaySunset)
      const rise = riseD.getHours() + riseD.getMinutes() / 60
      const set = setD.getHours() + setD.getMinutes() / 60
      if (!(Number.isFinite(rise) && Number.isFinite(set) && rise < set)) return
      if (signal?.aborted || opts.isDisposed?.()) return
      const nextSolar = { rise, set, tz, lat: loc.latitude, lng: loc.longitude, place: loc.name || city, date: new Date().toDateString() }
      setLiveSolar(nextSolar)
      ctx.storage.set('solar', nextSolar)
    }
  } catch {
    // Keep baseline solar times if network unavailable or aborted
  }
}

export const syncWeather = async (ctx, opts = {}) => {
  const signal = opts.signal
  const place = liveSolar?.place || (Intl.DateTimeFormat?.().resolvedOptions?.().timeZone || '').split('/').pop()?.replace(/_/g, ' ') || ''
  const cached = ctx.storage.get('liveWeather', null)
  if (cached && Date.now() - cached.at < WEATHER_TTL_MS && cached.current) {
    weatherStatus.source = 'cached'
    weatherStatus.at = cached.at
    weatherStatus.place = cached.place || place
    return cached.current
  }
  if (typeof fetch === 'undefined' || signal?.aborted || opts.isDisposed?.()) {
    if (cached?.current) {
      weatherStatus.source = 'cached'
      weatherStatus.at = cached.at || 0
      weatherStatus.place = cached.place || place
      return cached.current
    }
    weatherStatus.source = 'fallback'
    weatherStatus.place = place
    return null
  }
  try {
    const [lat, lng] = liveSolar?.lat != null ? [liveSolar.lat, liveSolar.lng] : getApproxCoords()
    const fields = 'weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,wind_direction_10m,visibility'
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=${fields}&timezone=auto`, { signal: netSignal(signal) })
    if (!res.ok || signal?.aborted || opts.isDisposed?.()) {
      weatherStatus.source = cached?.current ? 'cached' : 'fallback'
      weatherStatus.at = cached?.at || 0
      weatherStatus.place = cached?.place || place
      return cached?.current || null
    }
    const data = await res.json()
    if (!data.current || signal?.aborted || opts.isDisposed?.()) {
      weatherStatus.source = cached?.current ? 'cached' : 'fallback'
      weatherStatus.at = cached?.at || 0
      weatherStatus.place = cached?.place || place
      return cached?.current || null
    }
    const at = Date.now()
    ctx.storage.set('liveWeather', { at, place, current: data.current })
    weatherStatus.source = 'live'
    weatherStatus.at = at
    weatherStatus.place = place
    return data.current
  } catch {
    weatherStatus.source = cached?.current ? 'cached' : 'fallback'
    weatherStatus.at = cached?.at || 0
    weatherStatus.place = cached?.place || place
    return cached?.current || null
  }
}

export const synthWeather = date => {
  const block = Math.floor(date.getTime() / (3 * 3600 * 1000))
  const h = Math.imul(block ^ 0x9e3779b9, 2654435761) >>> 0
  return SYNTH_SEQUENCE[h % SYNTH_SEQUENCE.length]
}

// ── Live GL Sky (one fullscreen non-interactive canvas behind the app) ──────
export function createSky(opts = {}) {
  if (typeof document === 'undefined' || !document.body) return null
  const HS = SKY_ENGINE
  const quality = QUALITY[opts.quality] || QUALITY.balanced
  const BUILD_TTL_MS = 4000
  const BLUR_FADE_MS = 1400
  const BLUR_MAX = 24
  const id = opts.id || 'zephyr-gl-sky'

  const canvas = document.createElement('canvas')
  let gl = null
  try {
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' })
      || canvas.getContext('experimental-webgl')
  } catch { gl = null }
  if (!gl) {
    opts.onError?.('[zephyr] WebGL unavailable, no sky')
    return null
  }

  const FIELD_T = 4
  const DRIFT_SWAPS = [[/-.018\*t\*uDrift/g, '-.018*uDriftOff'], [/-.007\*t\*uDrift/g, '-.007*uDriftOff']]
  const WARP_START = '  vec2 q=vec2(field(A+t*vec2(.010,.006))'
  const WARP_END = '  float f=mix(field(1.1*A+.8*uWarp*r),.5,.35);'
  let fieldSrc = null
  {
    let frag = HS.FRAG
    for (const [re, to] of DRIFT_SWAPS) frag = frag.replace(re, to)
    const a = frag.indexOf(WARP_START)
    const b = frag.indexOf(WARP_END, a)
    const u = frag.indexOf('void main(){')
    if (a > 0 && b > a && u > 0) {
      const warp = frag.slice(a, b + WARP_END.length)
      const decl = 'uniform vec2 uFieldOrg; uniform vec2 uFieldSize; uniform vec2 uFieldRes;\n' +
        'uniform sampler2D uFieldA; uniform sampler2D uFieldB;\n' +
        'uniform vec4 uFieldBoxA; uniform vec4 uFieldBoxB; uniform float uFieldMix;\n' +
        'uniform vec2 uDriftOff;\n'
      const body =
        '#ifdef ZF_FIELD\n' +
        '  A = uFieldOrg + (gl_FragCoord.xy / uFieldRes) * uFieldSize;\n' +
        warp + '\n' +
        '  float fq = clamp(f, 0.0, 0.999);\n' +
        '  float fhi = floor(fq * 255.0) / 255.0;\n' +
        '  gl_FragColor = vec4(fhi, (fq - fhi) * 255.0, clamp(r.y, 0.0, 1.0), 1.0);\n' +
        '  return;\n' +
        '#else\n' +
        '  vec3 fsA = texture2D(uFieldA, (A - uFieldBoxA.xy) / uFieldBoxA.zw).rgb;\n' +
        '  vec3 fsB = texture2D(uFieldB, (A - uFieldBoxB.xy) / uFieldBoxB.zw).rgb;\n' +
        '  vec3 fs = mix(fsA, fsB, uFieldMix);\n' +
        '  float f = fs.r + fs.g / 255.0;\n' +
        '  vec2 r = vec2(0.0, fs.b);\n' +
        '#endif\n'
      fieldSrc = frag.slice(0, u) + decl + frag.slice(u, a) + body + frag.slice(b + WARP_END.length)
    }
  }

  let program = null
  let fieldProg = null
  let curtains = null
  try {
    const shader = (type, src) => {
      const s = gl.createShader(type)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(String(gl.getShaderInfoLog(s)))
      return s
    }
    const link = frag => {
      const pr = gl.createProgram()
      gl.attachShader(pr, shader(gl.VERTEX_SHADER, HS.VERT))
      gl.attachShader(pr, shader(gl.FRAGMENT_SHADER, frag))
      gl.bindAttribLocation(pr, 0, HS.ATTRIB)
      gl.linkProgram(pr)
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(String(gl.getProgramInfoLog(pr)))
      return pr
    }
    // Five RGBA32F rows, one per curtain. Probe actual renderability before
    // linking the lookup variant. Older drivers use the same equations inline.
    if (opts.curtainCache !== false && gl.getExtension?.('OES_texture_float') && gl.getExtension('WEBGL_color_buffer_float')) {
      const tex = gl.createTexture(), fb = gl.createFramebuffer()
      try {
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, QUALITY.balanced.maxSide, 5, 0, gl.RGBA, gl.FLOAT, null)
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) {
          const prog = link(HS.CURTAIN_FRAG)
          curtains = { tex, fb, prog, res: gl.getUniformLocation(prog, 'uRes'), time: gl.getUniformLocation(prog, 'uTime') }
        }
      } catch (err) {
        opts.onError?.('[zephyr] curtain cache off: ' + err.message)
      } finally {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        gl.bindTexture(gl.TEXTURE_2D, null)
        if (!curtains) { gl.deleteTexture(tex); gl.deleteFramebuffer(fb) }
      }
    }
    const linkSky = src => {
      if (curtains) {
        try { return link('#define ZF_CURTAIN_CACHE 1\n#define ZF_CURTAIN_WIDTH ' + QUALITY.balanced.maxSide + '.0\n' + src) }
        catch (err) {
          gl.deleteProgram(curtains.prog)
          gl.deleteTexture(curtains.tex)
          gl.deleteFramebuffer(curtains.fb)
          curtains = null
          opts.onError?.('[zephyr] using direct curtains: ' + err.message)
        }
      }
      return link(src)
    }
    if (fieldSrc && opts.fieldCache !== false) {
      try {
        program = linkSky(fieldSrc)
        fieldProg = link('#define ZF_FIELD 1\n' + fieldSrc)
      } catch (err) {
        opts.onError?.('[zephyr] field cache off: ' + err.message)
        program = null
        fieldProg = null
      }
    }
    if (!program) program = linkSky(HS.FRAG)
  } catch (err) {
    opts.onError?.('[zephyr] sky shader failed: ' + err.message)
    return null
  }
  gl.useProgram(program)
  console.info?.('[zephyr] sky engine up: ' + gl.getParameter(gl.VERSION) + ', ' + quality.fps + 'fps, ' + quality.res + 'x css px')

  const U = {}
  for (const name of HS.UNIFORM_NAMES) U[name] = gl.getUniformLocation(program, name)
  const UF = {}
  if (fieldProg) {
    for (const name of ['uTime', 'uWarp', 'uFieldOrg', 'uFieldSize', 'uFieldRes']) UF[name] = gl.getUniformLocation(fieldProg, name)
    for (const name of ['uFieldA', 'uFieldB', 'uFieldBoxA', 'uFieldBoxB', 'uFieldMix']) U[name] = gl.getUniformLocation(program, name)
    gl.uniform1i(U.uFieldA, 2)
    gl.uniform1i(U.uFieldB, 3)
    const fieldLut = gl.getUniformLocation(fieldProg, 'uLut')
    if (fieldLut) {
      gl.useProgram(fieldProg)
      gl.uniform1i(fieldLut, 1)
      gl.useProgram(program)
    }
  }

  if (curtains) {
    gl.activeTexture(gl.TEXTURE4)
    gl.bindTexture(gl.TEXTURE_2D, curtains.tex)
    gl.uniform1i(gl.getUniformLocation(program, 'uCurtains'), 4)
  }
  const texel = gl.createTexture()
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, texel)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255]))
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.uniform1i(U.uLut, 1)
  gl.uniform1f(U.uAlpha, 1)
  gl.activeTexture(gl.TEXTURE0)

  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const aPos = gl.getAttribLocation(program, HS.ATTRIB || 'aPos')
  if (aPos < 0) {
    opts.onError?.('[zephyr] sky vertex attribute "' + (HS.ATTRIB || 'aPos') + '" not found, no sky')
    return null
  }
  gl.enableVertexAttribArray(aPos)
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)

  let blurProg = null
  try {
    const sh = (type, src) => {
      const o = gl.createShader(type)
      gl.shaderSource(o, src)
      gl.compileShader(o)
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(String(gl.getShaderInfoLog(o)))
      return o
    }
    blurProg = gl.createProgram()
    gl.bindAttribLocation(blurProg, aPos, 'aPos')
    gl.attachShader(blurProg, sh(gl.VERTEX_SHADER,
      'attribute vec2 aPos; varying vec2 vUv; void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }'))
    gl.attachShader(blurProg, sh(gl.FRAGMENT_SHADER, [
      'precision mediump float;',
      'uniform sampler2D uTex; uniform vec2 uStep; uniform float uDim; varying vec2 vUv;',
      'void main() {',
      '  vec3 c = texture2D(uTex, vUv).rgb;',
      '  c += (texture2D(uTex, vUv + uStep * 1.4073).rgb + texture2D(uTex, vUv - uStep * 1.4073).rgb) * 1.4890;',
      '  c += (texture2D(uTex, vUv + uStep * 3.2941).rgb + texture2D(uTex, vUv - uStep * 3.2941).rgb) * 0.4600;',
      '  gl_FragColor = vec4(c * (uDim / 4.898), 1.0);',
      '}'].join('\n')))
    gl.linkProgram(blurProg)
    if (!gl.getProgramParameter(blurProg, gl.LINK_STATUS)) throw new Error(String(gl.getProgramInfoLog(blurProg)))
  } catch (err) {
    opts.onError?.('[zephyr] sky blur unavailable: ' + err.message)
    blurProg = null
  }
  const uTex = blurProg && gl.getUniformLocation(blurProg, 'uTex')
  const uStep = blurProg && gl.getUniformLocation(blurProg, 'uStep')
  const uDim = blurProg && gl.getUniformLocation(blurProg, 'uDim')
  const target = () => {
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const fb = gl.createFramebuffer()
    return { tex, fb, w: 0, h: 0 }
  }
  const fit = (t, w, h) => {
    if (t.w === w && t.h === h) return
    gl.bindTexture(gl.TEXTURE_2D, t.tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    t.w = w
    t.h = h
  }
  const rtSky = blurProg ? target() : null
  const rtMid = blurProg ? target() : null

  let fieldA = fieldProg ? target() : null
  let fieldB = fieldProg ? target() : null
  if (fieldA) { fieldA.t = -1e9; fieldA.box = [0, 0, 1, 1]; fieldB.t = -1e9; fieldB.box = [0, 0, 1, 1] }
  let fieldStale = true
  const DRIFT_PW = 0.018
  const screenBox = s => {
    const det = HS.detUnit(canvas.width, canvas.height)
    const kx = canvas.width / det
    const ky = canvas.height / det
    const d = run.frame ? run.frame.drift : [0, 0]
    const ox = run.driftOff[0] + d[0] * (s - run.slowT)
    const oy = run.driftOff[1] + d[1] * (s - run.slowT)
    return { cx: -ox * DRIFT_PW, cy: -oy * DRIFT_PW, hw: kx / 2, hh: ky / 2, det }
  }
  const renderField = (t, s) => {
    const sb = screenBox(s)
    const d = run.frame ? run.frame.drift : [0, 0]
    const m = Math.hypot(d[0], d[1]) * DRIFT_PW * FIELD_T * 1.15 + 3 / sb.det
    const w = 2 * (sb.hw + m)
    const h = 2 * (sb.hh + m)
    const cap = 1.5
    const fw = Math.max(2, Math.min(Math.round(w * sb.det), Math.round(canvas.width * cap)))
    const fh = Math.max(2, Math.min(Math.round(h * sb.det), Math.round(canvas.height * cap)))
    fit(t, fw, fh)
    t.box = [sb.cx - w / 2, sb.cy - h / 2, w, h]
    t.t = s
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb)
    gl.viewport(0, 0, fw, fh)
    gl.useProgram(fieldProg)
    gl.uniform2f(UF.uFieldOrg, t.box[0], t.box[1])
    gl.uniform2f(UF.uFieldSize, w, h)
    gl.uniform2f(UF.uFieldRes, fw, fh)
    gl.uniform1f(UF.uTime, s)
    gl.uniform1f(UF.uWarp, run.frame.look.warp)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }
  const covers = (t, s) => {
    const sb = screenBox(s)
    const [x, y, w, h] = t.box
    return sb.cx - sb.hw >= x && sb.cx + sb.hw <= x + w && sb.cy - sb.hh >= y && sb.cy + sb.hh <= y + h
  }
  const updateField = () => {
    if (!fieldA || !run.frame) return
    const s = run.slowT
    if (fieldStale || s < fieldA.t || s > fieldB.t + FIELD_T) {
      renderField(fieldA, s)
      renderField(fieldB, s + FIELD_T)
      fieldStale = false
      return
    }
    if (s >= fieldB.t) {
      const swap = fieldA
      fieldA = fieldB
      fieldB = swap
      renderField(fieldB, fieldA.t + FIELD_T)
    }
    if (!covers(fieldA, s)) renderField(fieldA, fieldA.t)
    if (!covers(fieldB, s)) renderField(fieldB, fieldB.t)
  }

  const root = document.createElement('div')
  root.id = id
  root.setAttribute('aria-hidden', 'true')
  const style = document.createElement('style')
  style.id = id + '-style'
  style.textContent =
    '#' + id + ' { position: fixed; inset: 0; z-index: -1; pointer-events: none; overflow: hidden; background: #05070d; contain: strict; }' +
    '#' + id + ' canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }'
  root.appendChild(canvas)
  document.head.appendChild(style)
  document.body.appendChild(root)

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

  let liftNow = Object.assign({}, HS.LIFT_BASE, opts.lift || {})
  const scene = { cover: 30, low: 30, mid: 0, high: 0, code: 2, aod: null, wind: 9, windDir: 250 }
  const want = { ...scene }
  const live = {
    lat: opts.lat ?? 43.65,
    lng: opts.lng ?? -79.38,
    hold: null,
    fast: false,
    clock: null,
    fade: 0,
  }
  const run = {
    on: false,
    disposed: false,
    contextLost: false,
    dirty: true,
    aurora: 0,
    fps: quality.fps,
    dim: SKY_DISPLAY_BRIGHTNESS,
    blur: 0,
    blurFrom: 0,
    blurTo: 0,
    blurT0: 0,
    skyInRt: false,
    slowT: 0, // cloud clock, shared by the field cache and the uncached shader
    elapsed: 0,
    curtainOffset: 0,
    activity: 0,
    targetActivity: 0,
    driftOff: [0, 0],
    last: 0,
    lastSky: 0,
    builtAt: 0,
    frame: null,
    timer: 0,
  }

  const layersFrom = w => {
    const low = clamp(Math.max(w.cu || 0, w.sc || 0, w.st || 0), 0, 1)
    const mid = clamp(Math.max(w.ac || 0, w.as || 0), 0, 1)
    const high = clamp(Math.max(w.ci || 0, w.cc || 0, w.cs || 0), 0, 1)
    const total = clamp(1 - (1 - low) * (1 - mid * 0.65) * (1 - high * 0.35), 0, 1)
    return { low, mid, high, total }
  }
  const codeFrom = (w, l) => {
    if ((w.rain || 0) >= 0.9) return 95
    if ((w.rain || 0) >= 0.45) return 63
    if ((w.haze || 0) >= 0.6) return 45
    if (l.total >= 0.85) return 3
    if (l.total >= 0.35) return 2
    if (l.total >= 0.12) return 1
    return 0
  }
  const dateKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const stepScene = dt => {
    if (live.fade <= 0) return
    const k = clamp(dt / live.fade, 0, 1)
    live.fade = Math.max(0, live.fade - dt)
    let moved = false
    for (const key of ['cover', 'low', 'mid', 'high', 'wind', 'windDir']) {
      if (Math.abs(want[key] - scene[key]) > 0.05) {
        scene[key] += (want[key] - scene[key]) * k
        moved = true
      } else {
        if (scene[key] !== want[key]) moved = true
        scene[key] = want[key]
      }
    }
    scene.aod = want.aod
    const code = Math.abs(scene.cover - want.cover) < 1.5 ? want.code : scene.code
    if (code !== scene.code) moved = true
    scene.code = code
    if (moved) run.dirty = true
  }

  const build = t => {
    const d = live.clock ? live.clock() : live.hold ? new Date(live.hold) : new Date()
    HS.applyScene({
      hourly: false,
      hour: d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600,
      date: dateKey(d),
      lat: live.lat, lon: live.lng,
      lift: liftNow,
      cloud: scene.cover, code: scene.code, aod: scene.aod,
      cloudLow: scene.low, cloudMid: scene.mid, cloudHigh: scene.high,
      wind: scene.wind, windDir: scene.windDir,
    })
    run.frame = HS.frameAt()
    run.builtAt = t
    run.dirty = false
  }

  let uploadedLook = null
  const drawSky = fb => {
    if (curtains && run.aurora) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, curtains.fb)
      gl.viewport(0, 0, Math.max(canvas.width, canvas.height), 5)
      gl.useProgram(curtains.prog)
      gl.uniform2f(curtains.res, canvas.width, canvas.height)
      gl.uniform1f(curtains.time, Math.fround(run.elapsed) + Math.fround(run.curtainOffset))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.useProgram(program)
    if (fieldA) {
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, fieldA.tex)
      gl.activeTexture(gl.TEXTURE3)
      gl.bindTexture(gl.TEXTURE_2D, fieldB.tex)
      gl.activeTexture(gl.TEXTURE0)
      gl.uniform4f(U.uFieldBoxA, fieldA.box[0], fieldA.box[1], fieldA.box[2], fieldA.box[3])
      gl.uniform4f(U.uFieldBoxB, fieldB.box[0], fieldB.box[1], fieldB.box[2], fieldB.box[3])
      gl.uniform1f(U.uFieldMix, clamp((run.slowT - fieldA.t) / Math.max(1e-3, fieldB.t - fieldA.t), 0, 1))
    }
    if (uploadedLook !== run.frame) {
      HS.uploadLook(gl, U, run.frame)
      uploadedLook = run.frame
    }
    gl.uniform2f(U.uRes, canvas.width, canvas.height)
    gl.uniform1f(U.uDet, HS.detUnit(canvas.width, canvas.height))
    gl.uniform1f(U.uTime, run.elapsed)
    gl.uniform2f(U.uSceneOffset, run.slowT - run.elapsed, run.curtainOffset)
    gl.uniform2f(U.uDriftOff, run.driftOff[0], run.driftOff[1])
    gl.uniform1f(U.uAurora, run.aurora || 0)
    // The floating-point curtain lookup must be written without blending.
    if (!fb && run.dim < 1) {
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.CONSTANT_COLOR, gl.ZERO)
      gl.blendColor(run.dim, run.dim, run.dim, 1)
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  const paint = (skyFresh = true) => {
    if (!run.frame || document.hidden || run.contextLost) return
    if (fieldA && fieldStale) updateField()
    const sigma = run.blur * canvas.width / Math.max(1, window.innerWidth)
    if (!blurProg || sigma < 0.35) {
      drawSky(null)
      gl.disable(gl.BLEND)
      run.skyInRt = false
      return
    }
    fit(rtSky, canvas.width, canvas.height)
    fit(rtMid, canvas.width, canvas.height)
    if (skyFresh || !run.skyInRt) drawSky(rtSky.fb)
    run.skyInRt = true
    const step = sigma / 2
    gl.useProgram(blurProg)
    gl.uniform1i(uTex, 0)
    gl.uniform1f(uDim, 1)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtMid.fb)
    gl.bindTexture(gl.TEXTURE_2D, rtSky.tex)
    gl.uniform2f(uStep, step / canvas.width, 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.bindTexture(gl.TEXTURE_2D, rtMid.tex)
    gl.uniform1f(uDim, run.dim)
    gl.uniform2f(uStep, 0, step / canvas.height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const resize = () => {
    const blurK = 1 - 0.5 * clamp((run.blurTo - 4) / 12, 0, 1)
    const res = run.aurora ? Math.min(quality.res, QUALITY.balanced.res) : quality.res
    const maxSide = run.aurora ? Math.min(quality.maxSide, QUALITY.balanced.maxSide) : quality.maxSide
    const k = res * blurK
    const cw = window.innerWidth
    const ch = window.innerHeight
    const s = Math.min(k, maxSide / Math.max(cw, ch))
    const w = Math.max(2, Math.round(cw * s))
    const h = Math.max(2, Math.round(ch * s))
    if (canvas.width === w && canvas.height === h) return false
    canvas.width = w
    canvas.height = h
    run.skyInRt = false
    fieldStale = true
    return true
  }

  const fading = () => run.blur !== run.blurTo
  const curFps = () => run.fps < 1 ? run.fps : live.fast ? Math.max(run.fps, 15) : run.fps
  const asleep = () => run.contextLost || document.hidden || (typeof document.hasFocus === 'function' && !document.hasFocus())
  const stepBlur = t => {
    if (!fading()) return
    const k = clamp((t - run.blurT0) / BLUR_FADE_MS, 0, 1)
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
    run.blur = k >= 1 ? run.blurTo : run.blurFrom + (run.blurTo - run.blurFrom) * e
  }

  const frame = () => {
    run.timer = 0
    if (run.disposed || !run.on || run.contextLost) return
    const t = now()
    if (asleep()) {
      run.last = t
      run.lastSky = t
      return
    }
    {
      const fps = curFps()
      const skyDue = t - run.lastSky >= 1000 / fps - 4
      const wasFading = fading()
      stepBlur(t)
      const resized = resize()
      if (skyDue) {
        const dt = clamp((t - run.last) / 1000, 0, 2)
        run.last = t
        run.lastSky = t
        const adv = dt * (HS.skyState.speed || 1)
        // Integrate velocity, never multiply total elapsed time by a changing
        // speed. A reply can end or the scene can switch at any point in a fold.
        const tau = run.targetActivity > run.activity ? 0.65 : 1.1
        run.activity += (run.targetActivity - run.activity) * (1 - Math.exp(-dt / tau))
        const boost = run.fps < 1 ? 0 : run.activity
        const cloudStep = adv * (1 + (run.aurora ? 0 : 2.5 * boost))
        run.elapsed += adv
        run.slowT += cloudStep
        if (run.aurora) run.curtainOffset += adv * 3.5 * boost
        if (run.frame) {
          run.driftOff[0] += run.frame.drift[0] * cloudStep
          run.driftOff[1] += run.frame.drift[1] * cloudStep
        }
        stepScene(dt)
        // A pinned sun has no time-dependent CPU changes. Its clouds and
        // curtains still animate on the GPU, and weather updates mark it dirty.
        if (live.fast || run.dirty || !run.frame || (!live.hold && t - run.builtAt > BUILD_TTL_MS)) build(t)
        updateField()
      }
      if (resized) paint(true)
      else if (skyDue || wasFading) paint(skyDue)
      if (skyDue) for (const hook of skyFrameHooks) { try { hook() } catch {} }
    }
    schedule()
  }

  const schedule = () => {
    if (run.timer || !run.on || run.disposed || asleep()) return
    const fps = curFps()
    const wait = fading() ? 1000 / 30 : Math.max(0, run.lastSky + 1000 / fps - now())
    run.timer = setTimeout(frame, wait)
  }
  const reschedule = () => { clearTimeout(run.timer); run.timer = 0; schedule() }
  const onVisible = () => {
    if (!asleep()) run.last = now()
    reschedule()
  }
  const onResize = () => { if (!document.hidden && resize()) paint(true) }
  const onContextLost = event => {
    event?.preventDefault?.()
    if (run.disposed) return
    run.contextLost = true
    clearTimeout(run.timer)
    run.timer = 0
    root.style.display = 'none'
    opts.onContextLost?.()
  }
  const onContextRestored = () => {
    if (run.disposed) return
    run.contextLost = false
    opts.onContextRestored?.()
  }
  canvas.addEventListener?.('webglcontextlost', onContextLost)
  canvas.addEventListener?.('webglcontextrestored', onContextRestored)
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('resize', onResize)
  window.addEventListener('focus', onVisible)
  window.addEventListener('blur', reschedule)

  if (!opts.deferFirstFrame) {
    resize()
    build(now())
    paint(true)
  }

  return {
    canvas: root,
    isContextLost: () => run.contextLost,
    backdrop(bounds = { left: 0, top: 0, right: 1, bottom: 1 }) {
      if (run.dirty || run.contextLost) return null
      if (!(bounds.right > bounds.left) || !(bounds.bottom > bounds.top)) return null
      if (!rtSky?.w || !run.skyInRt || !gl.readPixels) {
        return run.frame ? [replyMean(run.frame.cols.map(c => c.map(v => clamp01(v * run.dim) * 255)))] : null
      }
      const x = Math.floor(clamp01(bounds.left) * rtSky.w)
      const y = Math.floor((1 - clamp01(bounds.bottom)) * rtSky.h)
      const w = Math.max(1, Math.min(rtSky.w - x, Math.ceil((bounds.right - bounds.left) * rtSky.w)))
      const h = Math.max(1, Math.min(rtSky.h - y, Math.ceil((bounds.bottom - bounds.top) * rtSky.h)))
      const pixels = new Uint8Array(w * h * 4)
      gl.bindFramebuffer(gl.FRAMEBUFFER, rtSky.fb)
      try {
        gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      } catch {
        return null
      } finally { gl.bindFramebuffer(gl.FRAMEBUFFER, null) }
      if (!pixels[3]) return null
      let red = 0, green = 0, blue = 0
      for (let i = 0; i < pixels.length; i += 4) {
        red += pixels[i]
        green += pixels[i + 1]
        blue += pixels[i + 2]
      }
      const scale = run.dim / (w * h)
      return [[red * scale, green * scale, blue * scale]]
    },
    start() {
      if (run.disposed || run.contextLost) return
      run.on = true
      run.last = now()
      if (!run.frame && !run.timer && !document.hidden) frame()
      else schedule()
    },
    stop() {
      run.on = false
      clearTimeout(run.timer)
      run.timer = 0
    },
    dispose() {
      run.disposed = true
      run.on = false
      clearTimeout(run.timer)
      run.timer = 0
      canvas.removeEventListener?.('webglcontextlost', onContextLost)
      canvas.removeEventListener?.('webglcontextrestored', onContextRestored)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('focus', onVisible)
      window.removeEventListener('blur', reschedule)
      root.remove()
      style.remove()
      run.frame = null
      if (!run.contextLost) {
        const lose = gl.getExtension?.('WEBGL_lose_context')
        for (const t of [rtSky, rtMid, fieldA, fieldB, curtains]) if (t) { gl.deleteFramebuffer?.(t.fb); gl.deleteTexture?.(t.tex) }
        if (curtains) gl.deleteProgram(curtains.prog)
        gl.deleteProgram?.(blurProg)
        if (fieldProg) gl.deleteProgram?.(fieldProg)
        gl.deleteBuffer?.(buffer)
        gl.deleteTexture?.(texel)
        gl.deleteProgram?.(program)
        lose?.loseContext?.()
      }
    },
    setWeather(weights, fadeSeconds = 25, instant = false) {
      const w = weights || {}
      const l = layersFrom(w)
      want.cover = clamp(l.total * 100, 7, 100)
      want.low = l.low * 100
      want.mid = l.mid * 100
      want.high = l.high * 100
      want.code = codeFrom(w, l)
      want.aod = clamp(0.03 + 1.6 * (w.haze || 0), 0.03, 1.2)
      if (typeof w.wind === 'number') want.wind = w.wind
      live.fade = instant ? 0 : clamp(Number(fadeSeconds) || 0, 0, 900)
      if (instant) { Object.assign(scene, want); fieldStale = true }
      run.dirty = true
    },
    setWind(dir, speed) {
      if (typeof dir === 'number') want.windDir = dir
      if (typeof speed === 'number') want.wind = speed
      run.dirty = true
    },
    setActivity(amount, immediate = false) {
      run.targetActivity = clamp(Number(amount) || 0, 0, 1)
      if (immediate) run.activity = run.targetActivity
    },
    setAurora(on) {
      const v = on ? 1 : 0
      if (v === run.aurora) return
      run.aurora = v
      run.dirty = true
      resize()
      reschedule()
    },
    setLocation(lat, lng) {
      if (typeof lat === 'number' && typeof lng === 'number') {
        live.lat = lat
        live.lng = lng
        run.dirty = true
      }
    },
    setHold(date) {
      const next = date instanceof Date && !Number.isNaN(date.getTime()) ? date.getTime() : null
      if (next === live.hold) return
      live.hold = next
      run.dirty = true
      reschedule()
    },
    setClock(fn, fast = false) {
      live.fast = Boolean(fast) && typeof fn === 'function'
      live.clock = live.fast ? fn : null
      run.dirty = true
      reschedule()
    },
    setLift(lift) {
      liftNow = Object.assign({}, HS.LIFT_BASE, lift)
      run.dirty = true
    },
    setDim(k) {
      run.dim = clamp(Number(k) || 1, 0.5, 1)
      paint(false)
    },
    setFps(n) {
      run.fps = clamp(Number(n) || quality.fps, 0.2, 30)
      reschedule()
    },
    setBlur(px, fadeMs = BLUR_FADE_MS) {
      const b = Math.round(clamp(Number(px) || 0, 0, BLUR_MAX) * 10) / 10
      if (b === run.blurTo) return
      const instant = !run.on || !(fadeMs > 0) ||
        (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
      run.blurFrom = run.blur
      run.blurTo = b
      run.blurT0 = now()
      if (instant) run.blur = b
      if (resize() || instant) paint(true)
      reschedule()
    },
  }
}
