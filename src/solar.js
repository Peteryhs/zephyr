// The sky is INTERPOLATED, not switched. Each anchor is the palette at one hour;
// the sky at any moment is a blend of the two anchors around it, with a
// smoothstep so there is no visible kink as it passes an anchor.

export let liveSolar = null
export const setLiveSolar = next => { liveSolar = next }

export const TIMEZONE_COORDS = {
  'America/Toronto': [43.65, -79.38],
  'America/Montreal': [45.50, -73.57],
  'America/Vancouver': [49.28, -123.12],
  'America/New_York': [40.71, -74.01],
  'America/Chicago': [41.88, -87.63],
  'America/Denver': [39.74, -104.99],
  'America/Los_Angeles': [34.05, -118.24],
  'America/Phoenix': [33.45, -112.07],
  'America/Anchorage': [61.22, -149.90],
  'America/Halifax': [44.65, -63.58],
  'Europe/London': [51.51, -0.13],
  'Europe/Paris': [48.86, 2.35],
  'Europe/Berlin': [52.52, 13.40],
  'Europe/Rome': [41.90, 12.50],
  'Asia/Tokyo': [35.68, 139.77],
  'Asia/Singapore': [1.35, 103.82],
  'Australia/Sydney': [-33.87, 151.21]
}

export const getApproxCoords = () => {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Toronto'
    if (TIMEZONE_COORDS[tz]) return TIMEZONE_COORDS[tz]
  } catch {}
  return [43.65, -79.38]
}

export const calcSolarTimes = (date = new Date(), lat = 43.65, lng = -79.38) => {
  try {
    const rad = Math.PI / 180
    const dayOfYear = Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000)
    const lngHour = lng / 15
    const calcTime = isSunrise => {
      const t = dayOfYear + ((isSunrise ? 6 : 18) - lngHour) / 24
      const M = 0.9856 * t - 3.289
      const L = M + 1.916 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 282.634
      const normL = ((L % 360) + 360) % 360
      let RA = (Math.atan(0.91764 * Math.tan(normL * rad)) / rad) % 360
      if (RA < 0) RA += 360
      const Lquadrant = Math.floor(normL / 90) * 90
      const RAquadrant = Math.floor(RA / 90) * 90
      RA = (RA + (Lquadrant - RAquadrant)) / 15
      const sinDec = 0.39782 * Math.sin(normL * rad)
      const cosDec = Math.cos(Math.asin(sinDec))
      const cosH = (Math.cos(90.833 * rad) - sinDec * Math.sin(lat * rad)) / (cosDec * Math.cos(lat * rad))
      if (cosH > 1 || cosH < -1) return null
      const H = (isSunrise ? 360 - Math.acos(cosH) / rad : Math.acos(cosH) / rad) / 15
      const T = H + RA - 0.06571 * t - 6.622
      return (((T - lngHour) % 24) + 24) % 24
    }
    const tzOffset = -date.getTimezoneOffset() / 60
    const riseUT = calcTime(true)
    const setUT = calcTime(false)
    if (riseUT != null && setUT != null) {
      return {
        rise: (((riseUT + tzOffset) % 24) + 24) % 24,
        set: (((setUT + tzOffset) % 24) + 24) % 24
      }
    }
  } catch {}
  return { rise: 7.38, set: 18.75 }
}

export const getSolar = (date = new Date()) => {
  if (liveSolar && Number.isFinite(liveSolar.rise) && Number.isFinite(liveSolar.set) && liveSolar.rise < liveSolar.set) return liveSolar
  const [lat, lng] = getApproxCoords()
  return calcSolarTimes(date, lat, lng)
}

export const getAnchors = (solar = getSolar()) => {
  const rise = solar.rise
  const set = solar.set
  const hDawn = Math.min(Math.max(rise - 1.25, 3.5), 6.5)
  const hMorning = Math.max(rise + 0.75, hDawn + 0.5)
  const hGolden = set - 0.75
  const hSunset = set
  const hDusk = hSunset + 0.75
  const hLateDusk = hDusk + 1.0
  const hNight = Math.max(hLateDusk + 1.25, 22.5)
  const hNoon = Math.min(Math.max((rise + set) / 2, hMorning + 0.5), hGolden - 1.0)
  const hAfternoon = Math.min(Math.max(hGolden - 1.5, hNoon + 0.5), hGolden - 0.25)

  const list = [
    { hour: hDawn, top: [36, 30, 58], mid: [68, 58, 92], low: [121, 84, 102], horizon: [168, 115, 95], base: [51, 41, 74], orb: [255, 196, 150], orbAlpha: 0.22, exposure: 0.25 },
    { hour: hMorning, top: [32, 55, 79], mid: [47, 83, 117], low: [79, 126, 164], horizon: [140, 180, 205], base: [49, 85, 111], orb: [255, 250, 230], orbAlpha: 0.16, exposure: 0.72 },
    { hour: hNoon, top: [28, 52, 76], mid: [43, 79, 112], low: [74, 121, 158], horizon: [150, 190, 214], base: [45, 80, 106], orb: [255, 252, 240], orbAlpha: 0.18, exposure: 1 },
    { hour: hAfternoon, top: [22, 40, 64], mid: [36, 62, 94], low: [62, 96, 130], horizon: [152, 118, 98], base: [32, 54, 78], orb: [255, 216, 172], orbAlpha: 0.18, exposure: 0.82 },
    { hour: hGolden, top: [17, 29, 48], mid: [29, 48, 72], low: [52, 80, 106], horizon: [168, 106, 78], base: [27, 41, 58], orb: [255, 176, 108], orbAlpha: 0.2, exposure: 0.64 },
    { hour: hSunset, top: [15, 17, 33], mid: [30, 27, 46], low: [62, 40, 60], horizon: [186, 84, 52], base: [32, 23, 38], orb: [255, 122, 62], orbAlpha: 0.26, exposure: 0.42 },
    { hour: hDusk, top: [11, 13, 28], mid: [22, 21, 40], low: [46, 31, 52], horizon: [108, 50, 50], base: [20, 17, 28], orb: [198, 104, 62], orbAlpha: 0.2, exposure: 0.3 },
    { hour: hLateDusk, top: [8, 11, 26], mid: [14, 19, 42], low: [23, 31, 60], horizon: [38, 44, 86], base: [11, 17, 34], orb: [188, 148, 108], orbAlpha: 0.14, exposure: 0.2 },
    { hour: hNight, top: [10, 20, 48], mid: [15, 30, 68], low: [22, 42, 92], horizon: [30, 56, 115], base: [12, 22, 50], orb: [210, 228, 255], orbAlpha: 0.18, exposure: 0.18 }
  ]

  for (let i = 1; i < list.length; i += 1) {
    if (list[i].hour <= list[i - 1].hour) list[i].hour = list[i - 1].hour + 0.1
  }
  const last = list[list.length - 1]
  if (last.hour >= list[0].hour + 24) last.hour = list[0].hour + 23.9

  return list
}

export const lerp = (a, b, t) => a + (b - a) * t
export const blendRgb = (a, b, t) => a.map((value, index) => Math.round(lerp(value, b[index], t)))
export const cssRgb = ([r, g, b]) => `rgb(${r} ${g} ${b})`
export const cssRgba = ([r, g, b], alpha) => `rgba(${r}, ${g}, ${b}, ${alpha})`

export const skyAt = date => {
  const hour = date.getHours() + date.getMinutes() / 60
  const solar = getSolar(date)
  const anchorsList = getAnchors(solar)
  const firstHour = anchorsList[0].hour
  const wrapped = hour < firstHour ? hour + 24 : hour
  const anchors = [...anchorsList, { ...anchorsList[0], hour: anchorsList[0].hour + 24 }]

  let index = 0
  while (index < anchors.length - 2 && wrapped >= anchors[index + 1].hour) index += 1

  const from = anchors[index]
  const to = anchors[index + 1]
  const raw = (wrapped - from.hour) / (to.hour - from.hour)
  const t = Math.min(Math.max(raw, 0), 1)
  const eased = t * t * (3 - 2 * t)

  return {
    top: blendRgb(from.top, to.top, eased),
    mid: blendRgb(from.mid, to.mid, eased),
    low: blendRgb(from.low, to.low, eased),
    horizon: blendRgb(from.horizon, to.horizon, eased),
    base: blendRgb(from.base, to.base, eased),
    orb: blendRgb(from.orb, to.orb, eased),
    orbAlpha: lerp(from.orbAlpha, to.orbAlpha, eased),
    exposure: lerp(from.exposure, to.exposure, eased)
  }
}

export const horizonNoiseAt = (date = new Date()) => {
  const d = Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000)
  const h = date.getHours() + date.getMinutes() / 60
  const n1 = Math.sin(d * 7.13 + h * 0.52)
  const n2 = Math.cos(d * 13.37 + h * 1.05)
  const n3 = Math.sin(h * 2.1 - d * 1.7)
  return {
    wobbleAngle: n1 * 1.8 + n2 * 1.1,
    driftX: n2 * 6.5,
    undulationY: n3 * 2.5,
    secondaryX: Math.min(Math.max(68 + n1 * 10, 52), 84),
    secondaryY: 96 + n2 * 2.0,
    ambientX: Math.min(Math.max(16 + n3 * 8, 8), 28),
    streakAngle: 168 + n1 * 5.0
  }
}

export const horizonTiltAt = (date = new Date()) => {
  const hour = date.getHours() + date.getMinutes() / 60
  const solar = getSolar(date)
  const noon = (solar.rise + solar.set) / 2
  const noise = horizonNoiseAt(date)

  let baseAngle = 180
  let focalX = 28
  let focalY = 98

  if (hour < solar.rise) {
    const t = Math.max(0, (hour - 4) / Math.max(solar.rise - 4, 1))
    baseAngle = lerp(177.5, 176.2, t)
    focalX = lerp(35, 30, t)
    focalY = 97
  } else if (hour < noon) {
    const t = (hour - solar.rise) / (noon - solar.rise)
    baseAngle = lerp(176.2, 179.4, t)
    focalX = lerp(30, 46, t)
    focalY = 98
  } else if (hour < solar.set + 1) {
    const t = (hour - noon) / (solar.set + 1 - noon)
    baseAngle = lerp(179.4, 184.2, t)
    focalX = lerp(46, 22, t)
    focalY = lerp(98, 96, t)
  } else if (hour < 22) {
    const t = (hour - (solar.set + 1)) / (22 - (solar.set + 1))
    baseAngle = lerp(184.2, 181.8, t)
    focalX = lerp(22, 32, t)
    focalY = 97
  } else {
    baseAngle = 177.8
    focalX = 35
    focalY = 98
  }

  const angle = baseAngle + noise.wobbleAngle
  return {
    angle,
    focalX: focalX + noise.driftX,
    focalY: focalY + noise.undulationY,
    secondaryX: noise.secondaryX,
    secondaryY: noise.secondaryY,
    ambientX: noise.ambientX,
    streakAngle: noise.streakAngle
  }
}

export function phaseAt(date) {
  const d = date instanceof Date ? date : new Date()
  const hour = d.getHours() + d.getMinutes() / 60
  const solar = getSolar(d)
  const dawnStart = Math.min(5, solar.rise - 1)
  const duskStart = solar.set + 0.25
  const duskEnd = Math.max(21, duskStart + 1.25)

  if (hour >= dawnStart && hour < solar.rise) return 'dawn'
  if (hour >= solar.rise && hour < duskStart) return 'day'
  if (hour >= duskStart && hour < duskEnd) return 'dusk'
  return 'night'
}
