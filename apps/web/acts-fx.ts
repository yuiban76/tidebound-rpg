// How the fight tray draws everything that is not a blow landing (packages/world/fight-acts.ts): a guard going up,
// Conqueror's haki sweeping the field, a bandage's green light, water or a dial making a logia body solid, a blow's
// splash, a boss turning, a boss's words, persuasion, smoke, a face full of star powder, and running away.
// Each takes the canvas, where the names are, and p running 0→1 over the act.
import { glow, rnd } from './fx.ts'
import { hakiBolts } from './flair.ts'

type Point = { x: number, y: number }
type Box = { x: number, y: number, w: number, h: number }
const TAU = Math.PI * 2
const ease = (t: number) => 1 - (1 - t) ** 3
const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
/** Rises over the first part of an act, holds, and falls over the last. */
export const swell = (p: number, rise = .15, fall = .2) => clamp01(p / rise) * clamp01((1 - p) / fall)

function lighter(c: CanvasRenderingContext2D, alpha: number, draw: () => void) {
  if (alpha <= 0) return
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = Math.min(1, alpha)
  draw()
  c.restore()
}

/** A shield of light in front of whoever stands guard. */
export function guard(c: CanvasRenderingContext2D, at: Point, p: number, size: number, toward = 1) {
  const k = swell(p, .25, .3)
  if (k <= 0) return
  const r = 46 * size * (.8 + .2 * ease(clamp01(p * 3)))
  const x = at.x + toward * 30 * size
  c.save()
  c.translate(x, at.y)
  c.globalAlpha = k
  const paint = c.createRadialGradient(0, 0, r * .2, 0, 0, r)
  paint.addColorStop(0, '#9fe0ff44')
  paint.addColorStop(1, '#4fa8ff00')
  c.fillStyle = paint
  c.beginPath()
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6; c.lineTo(Math.cos(a) * r * .62, Math.sin(a) * r) }
  c.closePath()
  c.fill()
  c.lineWidth = 3 * size
  c.strokeStyle = '#bfeaff'
  c.stroke()
  // A ripple running over it.
  c.globalAlpha = k * (1 - (p * 3) % 1)
  c.lineWidth = 1.5 * size
  c.beginPath()
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6; const s = .4 + ((p * 3) % 1) * .6; c.lineTo(Math.cos(a) * r * .62 * s, Math.sin(a) * r * s) }
  c.closePath()
  c.stroke()
  c.restore()
}

/**
 * Conqueror's haki: black-red power gathers on the user (first third), then bursts out across the whole screen in rings
 * and crackling lines (the rest). Returns how far the burst has gone, so the tray can drop the foes it fells.
 */
export function conqueror(c: CanvasRenderingContext2D, at: Point, p: number, size: number, seed: number, now: number, box: Box) {
  const gather = clamp01(p / .34)
  const burst = clamp01((p - .34) / .5)
  const fade = 1 - clamp01((p - .84) / .16)
  // The screen goes dark around the user.
  c.save()
  c.globalAlpha = (gather * .6 + (burst > 0 ? .25 : 0)) * fade
  const dark = c.createRadialGradient(at.x, at.y, 30, at.x, at.y, Math.max(box.w, box.h))
  dark.addColorStop(0, '#00000000')
  dark.addColorStop(.3, '#0a020488')
  dark.addColorStop(1, '#000000ee')
  c.fillStyle = dark
  c.fillRect(box.x - box.w, box.y - box.h, box.w * 3, box.h * 3)
  c.restore()
  if (burst === 0) {
    hakiBolts(c, at, 110 * size, gather, seed, now)
    glow(c, at.x, at.y, (60 + 60 * gather) * size, '#ff2a3a', .4 * gather)
    return 0
  }
  // Rings of black with a red edge, racing out past the edge of the tray.
  const reach = Math.hypot(box.w, box.h)
  for (let i = 0; i < 3; i++) {
    const s = ease(clamp01(burst * 1.3 - i * .15))
    if (s <= 0) continue
    c.save()
    c.globalAlpha = (1 - s) * fade
    c.lineWidth = (26 - i * 6) * size * (1 - s * .6)
    c.strokeStyle = '#0a0508'
    c.beginPath(); c.arc(at.x, at.y, reach * s, 0, TAU); c.stroke()
    c.lineWidth = 4 * size
    c.strokeStyle = '#ff3045'
    c.beginPath(); c.arc(at.x, at.y, reach * s + 12 * size, 0, TAU); c.stroke()
    c.restore()
  }
  // Lightning running out along the ground.
  const tick = Math.floor(now / 60)
  c.save()
  c.lineJoin = 'round'
  for (let n = 0; n < 14; n++) {
    const a = n / 14 * TAU + rnd(seed, n) * .3
    let [x, y] = [at.x, at.y]
    const len = reach * ease(burst) * (.4 + rnd(seed + tick, n) * .5)
    const points: [number, number][] = [[x, y]]
    for (let i = 0; i < 7; i++) {
      const turn = a + (rnd(seed + tick, n * 7 + i) - .5) * 1.2
      x += Math.cos(turn) * len / 7; y += Math.sin(turn) * len / 7
      points.push([x, y])
    }
    for (const [w, colour, alpha] of [[8, '#ff2030', .35], [3, '#08040a', 1], [1, '#ff8a92', .9]] as const) {
      c.globalAlpha = alpha * fade * (1 - burst * .5)
      c.lineWidth = w * size
      c.strokeStyle = colour
      c.beginPath(); points.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke()
    }
  }
  c.restore()
  return burst
}

/** Green light and little crosses rising: someone patched up. */
export function heal(c: CanvasRenderingContext2D, at: Point, p: number, size: number, seed: number) {
  const k = swell(p, .2, .3)
  glow(c, at.x, at.y, 90 * size, '#5fe08a', .5 * k)
  lighter(c, k, () => {
    for (let i = 0; i < 14; i++) {
      const phase = (p * 1.6 + rnd(seed, i)) % 1
      const x = at.x + (rnd(seed, i + 20) - .5) * 90 * size
      const y = at.y + 30 * size - phase * 90 * size
      const s = (5 + rnd(seed, i + 40) * 5) * size
      c.globalAlpha = k * Math.sin(phase * Math.PI)
      c.fillStyle = i % 3 ? '#8ff0a8' : '#e8fff0'
      c.fillRect(x - s / 2, y - s / 6, s, s / 3)
      c.fillRect(x - s / 6, y - s / 2, s / 3, s)
    }
  })
}

/** Water thrown or a dial's blast reaching a logia user; when it works, their body flashes solid. */
export function soak(c: CanvasRenderingContext2D, from: Point, to: Point, p: number, size: number, tool: 'water' | 'dial', worked: boolean, seed: number) {
  const fly = clamp01(p / .45)
  const land = clamp01((p - .45) / .55)
  if (tool === 'water') {
    // An arc of droplets.
    lighter(c, 1 - land * .8, () => {
      for (let i = 0; i < 22; i++) {
        const t = clamp01(fly * 1.2 - i * .02)
        if (t <= 0) continue
        const x = from.x + (to.x - from.x) * t + (rnd(seed, i) - .5) * 12 * size
        const y = from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 70 * size + (rnd(seed, i + 30) - .5) * 10 * size
        c.fillStyle = i % 3 ? '#8fd8ff' : '#e6f8ff'
        c.beginPath(); c.ellipse(x, y, 4 * size, 6 * size, 0, 0, TAU); c.fill()
      }
    })
    if (land > 0) lighter(c, 1 - land, () => {
      for (let i = 0; i < 16; i++) {
        const a = -Math.PI / 2 + (rnd(seed, i + 60) - .5) * 2.4
        const d = 70 * size * ease(land) * (.4 + rnd(seed, i + 80) * .6)
        c.fillStyle = '#bfeaff'
        c.beginPath(); c.arc(to.x + Math.cos(a) * d, to.y + Math.sin(a) * d + 40 * size * land * land, 3.5 * size, 0, TAU); c.fill()
      }
    })
  } else {
    // A dial's shock: rings from the user to the target.
    for (let i = 0; i < 3; i++) {
      const t = clamp01(fly * 1.4 - i * .18)
      if (t <= 0 || t >= 1) continue
      c.save()
      c.globalAlpha = 1 - t * .6
      c.strokeStyle = '#ffe9b0'
      c.lineWidth = 4 * size
      c.beginPath(); c.arc(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t, (14 + 24 * t) * size, 0, TAU); c.stroke()
      c.restore()
    }
  }
  if (land > 0 && worked) {
    // The body made solid: a hard white outline flashing around the target.
    c.save()
    c.globalAlpha = swell(land, .1, .5)
    c.strokeStyle = '#ffffff'
    c.lineWidth = 4 * size
    c.setLineDash([10 * size, 6 * size])
    c.lineDashOffset = -land * 60
    c.beginPath(); c.ellipse(to.x, to.y, 62 * size, 30 * size, 0, 0, TAU); c.stroke()
    c.restore()
    glow(c, to.x, to.y, 120 * size, '#bfeaff', .6 * (1 - land))
  }
}

/** A blow's force reaching other foes: a burst at each. */
export function splash(c: CanvasRenderingContext2D, at: Point, p: number, size: number, seed: number) {
  const s = ease(clamp01(p * 1.6))
  c.save()
  c.globalAlpha = 1 - clamp01(p * 1.3)
  c.strokeStyle = '#ffd27a'
  c.lineWidth = 5 * size * (1 - s)
  c.beginPath(); c.arc(at.x, at.y, 80 * size * s, 0, TAU); c.stroke()
  c.restore()
  lighter(c, 1 - p, () => {
    for (let i = 0; i < 10; i++) {
      const a = rnd(seed, i) * TAU
      const d = 70 * size * s * (.5 + rnd(seed, i + 9) * .6)
      c.fillStyle = i % 2 ? '#ffffff' : '#ffb44a'
      c.beginPath(); c.arc(at.x + Math.cos(a) * d, at.y + Math.sin(a) * d, 3 * size, 0, TAU); c.fill()
    }
  })
}

/** A boss turning: the tray goes dark and red, flames rise around the boss. */
export function turning(c: CanvasRenderingContext2D, at: Point | undefined, p: number, size: number, seed: number, now: number, box: Box) {
  const k = swell(p, .15, .25)
  c.save()
  c.globalAlpha = .7 * k
  const shade = c.createLinearGradient(0, box.y, 0, box.y + box.h)
  shade.addColorStop(0, '#2a0408')
  shade.addColorStop(.5, '#0a0204')
  shade.addColorStop(1, '#3a0608')
  c.fillStyle = shade
  c.beginPath(); c.roundRect(box.x, box.y, box.w, box.h, 12); c.fill()
  c.restore()
  if (!at) return
  lighter(c, k, () => {
    for (let i = 0; i < 26; i++) {
      const phase = (now / (420 + rnd(seed, i) * 300) + rnd(seed, i + 30)) % 1
      const x = at.x + (rnd(seed, i + 60) - .5) * 120 * size
      const y = at.y + 40 * size - phase * 150 * size
      const r = (10 + rnd(seed, i + 90) * 14) * size * (1 - phase)
      const flame = c.createRadialGradient(x, y, 0, x, y, r)
      flame.addColorStop(0, '#ffe08a')
      flame.addColorStop(.5, '#ff5a2a')
      flame.addColorStop(1, '#ff1a1a00')
      c.fillStyle = flame
      c.fillRect(x - r, y - r, r * 2, r * 2)
    }
  })
  glow(c, at.x, at.y, 140 * size, '#ff3a2a', .45 * k)
}

/** A speech bubble over someone, its text wrapped to fit. */
export function bubble(c: CanvasRenderingContext2D, at: Point, text: string, p: number, size: number, box: Box, font: string, tone: 'boss' | 'ours' | 'foe' = 'foe') {
  const k = swell(p, .1, .15)
  if (k <= 0) return
  const pad = 12 * size
  const fontSize = Math.round(17 * Math.max(.8, size))
  c.save()
  c.font = `800 ${fontSize}px ${font}`
  const width = Math.min(box.w * .7, 340 * size)
  // Wrap by characters (Chinese has no spaces to break on).
  const lines: string[] = []
  let line = ''
  for (const ch of text) {
    if (c.measureText(line + ch).width > width - pad * 2 && line) { lines.push(line); line = '' }
    line += ch
  }
  if (line) lines.push(line)
  const shown = lines.slice(0, 3)
  const w = Math.min(width, Math.max(...shown.map(l => c.measureText(l).width)) + pad * 2)
  const h = shown.length * fontSize * 1.35 + pad * 1.4
  const x = Math.max(box.x + 8, Math.min(box.x + box.w - w - 8, at.x - w / 2))
  const y = Math.max(box.y + 6, at.y - 46 * size - h)
  c.globalAlpha = k
  c.translate(0, (1 - ease(clamp01(p / .1))) * 10)
  c.fillStyle = tone === 'boss' ? '#1a0a10f0' : '#fffdf6f2'
  c.strokeStyle = tone === 'boss' ? '#ff5a5a' : '#14181c'
  c.lineWidth = 2.5
  c.beginPath()
  c.roundRect(x, y, w, h, 12)
  c.moveTo(at.x - 8, y + h); c.lineTo(at.x, y + h + 12); c.lineTo(at.x + 8, y + h)
  c.fill(); c.stroke()
  c.fillStyle = tone === 'boss' ? '#ffe0e0' : '#14181c'
  c.textBaseline = 'top'
  shown.forEach((l, i) => c.fillText(l, x + pad, y + pad * .7 + i * fontSize * 1.35))
  c.restore()
}

/** Smoke rolling over the field. */
export function smoke(c: CanvasRenderingContext2D, box: Box, p: number, seed: number) {
  const k = swell(p, .3, .35)
  c.save()
  for (let i = 0; i < 30; i++) {
    const x = box.x + rnd(seed, i) * box.w + (p - .5) * 60 * (rnd(seed, i + 9) - .5)
    const y = box.y + box.h * (.3 + rnd(seed, i + 20) * .7) - p * 40
    const r = (40 + rnd(seed, i + 40) * 70) * (.4 + p)
    c.globalAlpha = k * .5
    const puff = c.createRadialGradient(x, y, 0, x, y, r)
    puff.addColorStop(0, '#f4f4f2')
    puff.addColorStop(1, '#f4f4f200')
    c.fillStyle = puff
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  c.restore()
}

/** Star powder bursting in someone's face. */
export function powder(c: CanvasRenderingContext2D, at: Point, p: number, size: number, seed: number) {
  lighter(c, 1 - p, () => {
    for (let i = 0; i < 24; i++) {
      const a = rnd(seed, i) * TAU
      const d = 80 * size * ease(clamp01(p * 1.5)) * (.3 + rnd(seed, i + 9) * .7)
      const s = (3 + rnd(seed, i + 19) * 4) * size
      const [x, y] = [at.x + Math.cos(a) * d, at.y + Math.sin(a) * d]
      c.fillStyle = i % 2 ? '#ffe46a' : '#fff6c8'
      c.beginPath()
      for (let j = 0; j < 8; j++) { const b = j / 8 * TAU; const r = j % 2 ? s * .35 : s; c.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r) }
      c.fill()
    }
  })
}

/** Dust kicked up by someone running for it. */
export function dust(c: CanvasRenderingContext2D, at: Point, p: number, size: number, seed: number, away: number) {
  c.save()
  for (let i = 0; i < 10; i++) {
    const t = clamp01(p * 1.4 - i * .04)
    const x = at.x - away * (20 + i * 9) * size * t
    const y = at.y + 18 * size - rnd(seed, i) * 14 * size * t
    c.globalAlpha = (1 - p) * .6
    c.fillStyle = '#d8ccb4'
    c.beginPath(); c.arc(x, y, (6 + i) * size * t, 0, TAU); c.fill()
  }
  c.restore()
}
