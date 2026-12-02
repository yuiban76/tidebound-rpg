// The showmanship shared by every attack effect: how each blow is varied, the aura while it charges, the afterimage of a
// rush, the shockwave and debris where it lands, the manga sound word, the cross cut of a critical hit and the cracks
// of a finishing blow. All of it is drawn in screen space around the two names; fx.ts draws the effect itself.
import type { Effect } from '../../packages/world/strikes.ts'
import { rnd } from './fx.ts'

const TAU = Math.PI * 2
const ease = (t: number) => 1 - (1 - t) ** 3
const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
const serif = '"Noto Serif TC", "Songti TC", PMingLiU, serif'
type Point = { x: number, y: number }

export type Family = 'blade' | 'blunt' | 'shot' | 'element' | 'beast' | 'mystic'
const families: Record<Family, Effect[]> = {
  blade: ['slash', 'dual', 'threeSword', 'blackBlade', 'axe', 'airSlash', 'petalBlade', 'daggers', 'thrust', 'finger', 'whip', 'split'],
  blunt: ['punch', 'bigPunch', 'kick', 'fireKick', 'gum', 'hammer', 'tackle', 'rocketFist', 'buddha', 'diamond', 'spring', 'wax', 'munch', 'door', 'paw', 'quake', 'ballet'],
  shot: ['gun', 'rapid', 'cannon', 'arrow', 'sling', 'straw'],
  element: ['fire', 'magma', 'ice', 'lightning', 'electro', 'water', 'weather', 'light', 'dark', 'smoke', 'sand', 'phoenix', 'poison', 'shadow', 'bubble'],
  beast: ['claw', 'bite', 'beast', 'dino'],
  mystic: ['hypno', 'soul', 'room', 'magnet', 'age', 'string', 'ghost', 'hands', 'hormone', 'love'],
}
const familyByEffect = Object.fromEntries(Object.entries(families).flatMap(([family, list]) => list.map(effect => [effect, family]))) as Record<Effect, Family>
export const familyOf = (effect: Effect): Family => familyByEffect[effect] ?? 'blunt'

/** Effects that draw on the floor under the names; the rest can be mirrored so a cut comes from above or from below. */
const grounded = new Set<Effect>(['axe', 'bigPunch', 'blackBlade', 'dark', 'dino', 'fire', 'fireKick', 'hammer', 'lightning', 'quake', 'sand', 'spring', 'tackle'])

/** Manga sound words: an effect's own first, then its family's. Big blows get the loud ones. */
const sounds: Partial<Record<Effect, [string[], string[]]>> = {
  fire: [['轟！', '呼！'], ['轟轟轟！', '烈焰！']], fireKick: [['轟！', '咻轟！'], ['轟轟！']], magma: [['滋——！', '轟！'], ['轟隆隆！']], phoenix: [['呼啦！', '嗡！'], ['轟啊！']],
  lightning: [['霹靂！', '滋啪！'], ['轟隆！', '霹靂啪啦！']], electro: [['滋滋！', '啪滋！'], ['霹靂！']], water: [['嘩啦！', '潑！'], ['轟嘩——！']], bubble: [['啵！', '啵啵！'], ['啵啵啵！']],
  ice: [['喀嚓！', '嘶——'], ['喀啦啦！']], quake: [['喀啦！', '轟隆！'], ['轟隆隆隆！']], light: [['咻嗶！', '閃！'], ['嗶——轟！']], dark: [['嗡……！', '咕嚕！'], ['轟嗡——！']],
  shadow: [['嗡！', '唰！'], ['嗡嗡！']], ghost: [['嗚嗚～', '咻～'], ['嗚啊啊！']], sand: [['沙沙！', '呼——'], ['沙暴！']], smoke: [['呼——', '噗！'], ['呼轟！']],
  poison: [['滋滋！', '咕嘟！'], ['滋滋滋！']], gum: [['啵嗯！', '砰！'], ['砰砰砰！']], love: [['啾！', '咚！'], ['咚咚！']], hormone: [['啾！'], ['咻啪！']],
  string: [['咻咻！', '唰！'], ['咻咻咻！']], room: [['嗡！', '喀！'], ['嗡——！']], cannon: [['轟！', '碰！'], ['轟隆！']], rapid: [['噠噠噠！', '砰砰！'], ['噠噠噠噠！']],
  bite: [['喀！', '嘎吱！'], ['喀嚓！']], dino: [['吼！', '碰！'], ['吼喔喔！']], beast: [['吼！', '碰！'], ['吼啊！']], buddha: [['嗡——', '轟！'], ['轟————！']],
}
const familySounds: Record<Family, [string[], string[]]> = {
  blade: [['斬！', '唰！', '鏘！', '嚓！'], ['一閃！', '唰啦！', '斬——！']],
  blunt: [['砰！', '咚！', '碰！', '啪！'], ['轟！', '轟隆！', '碰——！']],
  shot: [['砰！', '咻！', '啪！'], ['轟！', '碰碰！']],
  element: [['轟！', '嘩！'], ['轟轟！']],
  beast: [['嘎！', '喀！', '吼！'], ['吼——！']],
  mystic: [['嗡！', '咻！', '啵！'], ['嗡——！']],
}
export function soundOf(effect: Effect, power: number, seed: number) {
  const [small, big] = sounds[effect] ?? familySounds[familyOf(effect)]
  const list = power >= 1.8 && big.length ? big : small
  return list[Math.floor(rnd(seed, 41) * list.length)]
}

/** Words in a move's name that call on haki: black lightning crackles around it. */
const hakiWords = /霸氣|霸王|武裝|流櫻|硬化|黑閃|見聞/
export const hasHaki = (move: string | undefined, effect: Effect) => effect === 'blackBlade' || !!move && hakiWords.test(move)

/** How this one blow is varied, so the same move never plays twice the same way. */
export type Variant = { mirror: boolean, hop: number, sound: string, family: Family, haki: boolean, cutAngle: number, side: number }
export function variantOf(effect: Effect, move: string | undefined, power: number, seed: number): Variant {
  const family = familyOf(effect)
  return {
    family,
    mirror: !grounded.has(effect) && rnd(seed, 3) < .5,
    // A melee rush can dash straight, leap over, or come in low.
    hop: [0, -1, .55][Math.floor(rnd(seed, 5) * 3)],
    sound: soundOf(effect, power, seed),
    haki: hasHaki(move, effect),
    cutAngle: (rnd(seed, 7) - .5) * 1.6,
    side: rnd(seed, 9) < .5 ? -1 : 1,
  }
}

function lighter(c: CanvasRenderingContext2D, alpha: number, draw: () => void) {
  if (alpha <= 0) return
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = Math.min(1, alpha)
  draw()
  c.restore()
}

/** The rest of the screen darkens around the attacker while a big move gathers. */
export function spotlight(c: CanvasRenderingContext2D, at: Point, reach: number, alpha: number) {
  if (alpha <= 0) return
  c.save()
  const paint = c.createRadialGradient(at.x, at.y, reach * .12, at.x, at.y, reach)
  paint.addColorStop(0, 'rgba(4,6,10,0)')
  paint.addColorStop(.35, 'rgba(4,6,10,' + (alpha * .55).toFixed(3) + ')')
  paint.addColorStop(1, 'rgba(4,6,10,' + (alpha * .8).toFixed(3) + ')')
  c.fillStyle = paint
  c.fillRect(at.x - reach * 3, at.y - reach * 3, reach * 6, reach * 6)
  c.restore()
}

/** Energy gathering at the attacker: rising streaks, sparks drawn inward and a pulsing ring at their feet. */
export function aura(c: CanvasRenderingContext2D, at: Point, p: number, hue: readonly string[], power: number, size: number, seed: number, now: number) {
  const k = ease(p)
  const r = size * (60 + 30 * power)
  lighter(c, .9 * k, () => {
    // Rising flames of light.
    for (let i = 0; i < 18; i++) {
      const phase = (now / (380 + rnd(seed, i) * 260) + rnd(seed, i + 20)) % 1
      const x = at.x + (rnd(seed, i + 40) - .5) * r * 1.3
      const y = at.y + r * .35 - phase * r * 1.2
      const h = size * (14 + rnd(seed, i + 60) * 30)
      c.globalAlpha = .8 * k * Math.sin(phase * Math.PI)
      const paint = c.createLinearGradient(x, y + h, x, y)
      paint.addColorStop(0, 'transparent')
      paint.addColorStop(1, hue[i % 2])
      c.fillStyle = paint
      c.fillRect(x - 1.5 * size, y, 3 * size, h)
    }
    // Sparks pulled in from all around.
    if (power >= 1.35) for (let i = 0; i < 14; i++) {
      const phase = (now / 520 + rnd(seed, i + 80)) % 1
      const a = rnd(seed, i + 100) * TAU
      const d = r * 1.6 * (1 - phase)
      c.globalAlpha = k * phase
      c.fillStyle = hue[0]
      c.beginPath(); c.arc(at.x + Math.cos(a) * d, at.y + Math.sin(a) * d, 2.4 * size, 0, TAU); c.fill()
    }
  })
  // A ring at the feet that pulses outward.
  c.save()
  for (let i = 0; i < 2; i++) {
    const phase = (now / 460 + i / 2) % 1
    c.globalAlpha = k * (1 - phase) * .8
    c.strokeStyle = hue[1]
    c.lineWidth = 3 * size
    c.beginPath(); c.ellipse(at.x, at.y + r * .32, r * (.4 + phase * .8), r * (.4 + phase * .8) * .28, 0, 0, TAU); c.stroke()
  }
  c.restore()
}

/** Black lightning of haki crackling around a point. */
export function hakiBolts(c: CanvasRenderingContext2D, at: Point, r: number, alpha: number, seed: number, now: number) {
  if (alpha <= 0) return
  const tick = Math.floor(now / 55)
  c.save()
  // A coat of black and red around the one wielding it.
  const coat = c.createRadialGradient(at.x, at.y, 0, at.x, at.y, r * .8)
  coat.addColorStop(0, 'rgba(10,6,10,0)')
  coat.addColorStop(.55, 'rgba(10,6,10,' + (.55 * alpha).toFixed(3) + ')')
  coat.addColorStop(.8, 'rgba(160,20,40,' + (.35 * alpha).toFixed(3) + ')')
  coat.addColorStop(1, 'rgba(160,20,40,0)')
  c.fillStyle = coat
  c.fillRect(at.x - r, at.y - r, r * 2, r * 2)
  c.lineJoin = 'round'
  for (let n = 0; n < 8; n++) {
    if (rnd(seed + tick, n) < .25) continue
    const a = rnd(seed + tick, n + 10) * TAU
    let [x, y] = [at.x + Math.cos(a) * r * .3, at.y + Math.sin(a) * r * .3]
    const points: [number, number][] = [[x, y]]
    for (let i = 0; i < 6; i++) {
      const turn = a + (rnd(seed + tick, n * 9 + i) - .5) * 2.2
      x += Math.cos(turn) * r * .19; y += Math.sin(turn) * r * .19
      points.push([x, y])
    }
    for (const [w, color, k] of [[7, '#ff2a3a', .45], [3.2, '#0a0a0e', 1], [1, '#ff6a72', .8]] as const) {
      c.globalAlpha = alpha * k
      c.lineWidth = w
      c.strokeStyle = color
      c.beginPath(); points.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke()
    }
  }
  c.restore()
}

/** The blur a rush leaves: a tapered ribbon and fading copies of the attacker's name plate. */
export function afterimage(c: CanvasRenderingContext2D, start: Point, now: Point, hue: readonly string[], size: number, alpha: number) {
  const [dx, dy] = [now.x - start.x, now.y - start.y]
  const far = Math.hypot(dx, dy)
  if (far < 8 || alpha <= 0) return
  const [nx, ny] = [-dy / far, dx / far]
  const w = 16 * size
  lighter(c, alpha * .75, () => {
    const paint = c.createLinearGradient(start.x, start.y, now.x, now.y)
    paint.addColorStop(0, 'transparent')
    paint.addColorStop(1, hue[1])
    c.fillStyle = paint
    c.beginPath()
    c.moveTo(start.x, start.y)
    c.lineTo(now.x + nx * w, now.y + ny * w)
    c.lineTo(now.x - nx * w, now.y - ny * w)
    c.closePath()
    c.fill()
  })
  c.save()
  for (let i = 1; i <= 3; i++) {
    const t = 1 - i * .22
    c.globalAlpha = alpha * (.5 - i * .12)
    c.strokeStyle = hue[0]
    c.lineWidth = 2
    c.beginPath(); c.roundRect(start.x + dx * t - 46 * size, start.y + dy * t - 14 * size, 92 * size, 28 * size, 8 * size); c.stroke()
  }
  c.restore()
}

/** Where a blow lands: a shockwave, then what each family leaves behind. `k` runs 0→1 from the hit to the end of the beat. */
export function impact(c: CanvasRenderingContext2D, at: Point, k: number, v: Variant, hue: readonly string[], power: number, size: number, seed: number, toward: Point, now: number) {
  const fadeOut = 1 - k
  const big = power >= 1.8
  const r = size * (70 + 40 * power)
  // Shockwave: one ring, two for heavy blows, squashed so it reads as a wave on the ground.
  c.save()
  for (let i = 0; i < (power >= 1.35 ? 2 : 1); i++) {
    const s = ease(clamp01(k * 1.8 - i * .18))
    if (s <= 0) continue
    c.globalAlpha = (1 - s) * .9
    c.strokeStyle = i ? hue[1] : '#ffffff'
    c.lineWidth = (10 - i * 4) * size * (1 - s) + 1
    c.beginPath(); c.ellipse(at.x, at.y, r * (.3 + s * 1.5), r * (.3 + s * 1.5) * (v.family === 'blunt' ? .45 : .8), 0, 0, TAU); c.stroke()
  }
  c.restore()
  // Speed streaks thrown out the far side of the target, in the blow's direction.
  if (power >= 1.35) lighter(c, fadeOut * .9, () => {
    const base = Math.atan2(toward.y, toward.x)
    for (let i = 0; i < 9; i++) {
      const a = base + (rnd(seed, i + 200) - .5) * 1.3
      const d0 = r * (.3 + ease(k) * .9)
      const d1 = d0 + r * (.5 + rnd(seed, i + 220) * .9) * (1 - k * .6)
      const w = (2 + rnd(seed, i + 240) * 3) * size
      c.fillStyle = i % 3 ? '#ffffff' : hue[1]
      c.beginPath()
      c.moveTo(at.x + Math.cos(a) * d0, at.y + Math.sin(a) * d0)
      c.lineTo(at.x + Math.cos(a) * d1 - Math.sin(a) * w, at.y + Math.sin(a) * d1 + Math.cos(a) * w)
      c.lineTo(at.x + Math.cos(a) * d1 + Math.sin(a) * w, at.y + Math.sin(a) * d1 - Math.cos(a) * w)
      c.fill()
    }
  })
  switch (v.family) {
    case 'blade': {
      // One clean line through the target that flashes, then splits apart.
      const grow = clamp01(k * 6)
      const len = r * (1.6 + (big ? .8 : 0)) * grow
      const a = v.cutAngle
      lighter(c, fadeOut, () => {
        for (const [w, color] of [[7 * size, hue[1]], [2.4 * size, '#ffffff']] as const) {
          c.save(); c.translate(at.x, at.y); c.rotate(a)
          c.fillStyle = color
          c.beginPath(); c.moveTo(-len, 0); c.quadraticCurveTo(0, -w, len, 0); c.quadraticCurveTo(0, w, -len, 0); c.fill()
          c.restore()
        }
      })
      break
    }
    case 'blunt': case 'beast': {
      // Chunks and dust thrown up and falling back.
      c.save()
      for (let i = 0; i < (big ? 16 : 10); i++) {
        const a = -Math.PI / 2 + (rnd(seed, i + 300) - .5) * 2.6
        const speed = r * (.8 + rnd(seed, i + 320) * 1.1)
        const x = at.x + Math.cos(a) * speed * k
        const y = at.y + Math.sin(a) * speed * k + r * 2.2 * k * k
        const s = (3 + rnd(seed, i + 340) * 6) * size
        c.save()
        c.globalAlpha = fadeOut
        c.fillStyle = i % 3 ? '#3a2e24' : '#cbb89a'
        c.translate(x, y); c.rotate(k * 8 + i)
        c.fillRect(-s / 2, -s / 2, s, s * .7)
        c.restore()
      }
      c.restore()
      break
    }
    case 'shot': {
      // Ricochet sparks and a puff of smoke.
      lighter(c, fadeOut, () => {
        for (let i = 0; i < 10; i++) {
          const a = Math.atan2(-toward.y, -toward.x) + (rnd(seed, i + 400) - .5) * 2.4
          const d = r * (.2 + ease(k) * (.6 + rnd(seed, i + 420)))
          c.strokeStyle = hue[0]; c.lineWidth = 2 * size
          c.beginPath(); c.moveTo(at.x + Math.cos(a) * d, at.y + Math.sin(a) * d); c.lineTo(at.x + Math.cos(a) * (d + 14 * size), at.y + Math.sin(a) * (d + 14 * size)); c.stroke()
        }
      })
      c.save()
      for (let i = 0; i < 6; i++) {
        c.globalAlpha = fadeOut * .45
        c.fillStyle = '#c9ccd0'
        const a = rnd(seed, i + 440) * TAU
        c.beginPath(); c.arc(at.x + Math.cos(a) * r * .5 * k, at.y + Math.sin(a) * r * .3 * k - r * .4 * k, size * (10 + 16 * k), 0, TAU); c.fill()
      }
      c.restore()
      break
    }
    case 'element': {
      // Embers or droplets of the element drift up and away.
      lighter(c, fadeOut, () => {
        for (let i = 0; i < 22; i++) {
          const a = rnd(seed, i + 500) * TAU
          const d = r * ease(k) * (.4 + rnd(seed, i + 520) * 1.2)
          const x = at.x + Math.cos(a) * d + Math.sin(now / 160 + i) * 6 * size
          const y = at.y + Math.sin(a) * d * .7 - r * .8 * k
          c.fillStyle = hue[i % 3]
          c.beginPath(); c.arc(x, y, size * (2 + rnd(seed, i + 540) * 3.5) * (1 - k * .5), 0, TAU); c.fill()
        }
      })
      break
    }
    case 'mystic': {
      // A turning seal: two rings and a star polygon.
      const s = ease(clamp01(k * 2.5))
      c.save()
      c.translate(at.x, at.y)
      c.rotate(now / 600 * v.side)
      c.scale(1, .55)
      c.globalAlpha = fadeOut * .85
      c.strokeStyle = hue[1]
      c.lineWidth = 2.5 * size
      const R = r * .9 * s
      c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke()
      c.beginPath(); c.arc(0, 0, R * .78, 0, TAU); c.stroke()
      c.beginPath()
      for (let i = 0; i <= 6; i++) { const a = i * TAU * 2 / 6 + Math.PI / 2; c.lineTo(Math.cos(a) * R * .78, Math.sin(a) * R * .78) }
      c.stroke()
      c.restore()
      break
    }
  }
}

/** A critical hit: a golden X cut over the target and a glint. */
export function crossCut(c: CanvasRenderingContext2D, at: Point, k: number, size: number) {
  const r = size * 120
  lighter(c, 1 - k, () => {
    for (const [i, a] of [[0, -.78], [1, .78]] as const) {
      const grow = clamp01(k * 8 - i * .6)
      if (grow <= 0) continue
      const len = r * grow
      c.save(); c.translate(at.x, at.y); c.rotate(a)
      for (const [w, color] of [[9 * size, '#ffb02e'], [3 * size, '#fff6c0']] as const) {
        c.fillStyle = color
        c.beginPath(); c.moveTo(-len, 0); c.quadraticCurveTo(0, -w, len, 0); c.quadraticCurveTo(0, w, -len, 0); c.fill()
      }
      c.restore()
    }
    // Four-point glint.
    const g = r * .5 * Math.sin(Math.min(1, k * 3) * Math.PI)
    c.fillStyle = '#ffffff'
    c.beginPath()
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const d = i % 2 ? g * .12 : g; c.lineTo(at.x + Math.cos(a) * d, at.y + Math.sin(a) * d) }
    c.fill()
  })
}

/** A finishing blow: the air itself cracks like glass around the target, and the shards fall. */
export function shatter(c: CanvasRenderingContext2D, at: Point, k: number, size: number, seed: number) {
  const r = size * 170
  const grow = ease(clamp01(k * 5))
  const out = k > .7 ? 1 - (k - .7) / .3 : 1
  c.save()
  c.lineJoin = 'round'
  for (let n = 0; n < 9; n++) {
    const a = n / 9 * TAU + rnd(seed, n + 600) * .5
    let [x, y] = [at.x, at.y]
    c.beginPath(); c.moveTo(x, y)
    const steps = 5
    for (let i = 1; i <= steps; i++) {
      const turn = a + (rnd(seed, n * 13 + i + 620) - .5) * .7
      const d = r * grow / steps * (.7 + rnd(seed, n * 7 + i + 640) * .6)
      x += Math.cos(turn) * d; y += Math.sin(turn) * d
      c.lineTo(x, y)
    }
    for (const [w, color, alpha] of [[5 * size, '#05070a', .7], [1.6 * size, '#ffffff', 1]] as const) {
      c.globalAlpha = alpha * out
      c.lineWidth = w
      c.strokeStyle = color
      c.stroke()
    }
  }
  // Shards falling away.
  for (let i = 0; i < 12; i++) {
    const a = rnd(seed, i + 700) * TAU
    const d = r * (.3 + rnd(seed, i + 720) * .7) * grow
    const fall = k * k * r * 1.4
    const s = (6 + rnd(seed, i + 740) * 10) * size
    const x = at.x + Math.cos(a) * d
    const y = at.y + Math.sin(a) * d + fall
    c.globalAlpha = .85 * out
    c.fillStyle = i % 2 ? '#e9f4ff' : '#9fb8d0'
    c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * .6, y + s * .3); c.lineTo(x - s * .4, y + s * .5); c.closePath(); c.fill()
  }
  c.restore()
}

/** A manga sound word: slams in large, settles, shudders while the blow hangs. */
export function soundWord(c: CanvasRenderingContext2D, text: string, at: Point, size: number, pop: number, alpha: number, tilt: number, hue: readonly string[], shudder: number) {
  if (alpha <= 0) return
  c.save()
  c.globalAlpha = Math.min(1, alpha)
  c.translate(at.x + shudder * (Math.random() - .5) * 4, at.y + shudder * (Math.random() - .5) * 4)
  c.rotate(tilt)
  const s = size * (1.9 - .9 * ease(pop))
  c.font = `900 ${s}px ${serif}`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  // Thick black edge, coloured fill fading from the core colour to the main one, and a pale inner line.
  c.lineWidth = s * .3
  c.strokeStyle = '#0a0c10'
  c.strokeText(text, 0, 0)
  const paint = c.createLinearGradient(0, -s / 2, 0, s / 2)
  paint.addColorStop(0, hue[0])
  paint.addColorStop(1, hue[1])
  c.fillStyle = paint
  c.fillText(text, 0, 0)
  c.lineWidth = Math.max(1, s * .04)
  c.strokeStyle = hue[2]
  c.strokeText(text, 0, 0)
  c.restore()
}

/**
 * A forged weapon catching the light while the blow gathers: a shine sweeps across it and ends in a glint. Finer tiers
 * (業物 and up) draw sparkles circling the wielder, and the finest a halo of their colour.
 */
export function gleam(c: CanvasRenderingContext2D, at: Point, p: number, tier: number, colour: string, size: number, now: number) {
  const r = size * (34 + 4 * tier)
  const k = ease(clamp01(p * 1.4))
  if (tier >= 6) lighter(c, .5 * k, () => {
    const halo = c.createRadialGradient(at.x, at.y, r * .2, at.x, at.y, r * 1.6)
    halo.addColorStop(0, colour)
    halo.addColorStop(1, 'transparent')
    c.fillStyle = halo
    c.fillRect(at.x - r * 1.6, at.y - r * 1.6, r * 3.2, r * 3.2)
  })
  lighter(c, k, () => {
    // The shine: a thin bright bar crossing a diagonal edge.
    const t = clamp01(p * 1.3)
    const [x0, y0, x1, y1] = [at.x - r, at.y + r * .55, at.x + r, at.y - r * .55]
    const [sx, sy] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]
    c.strokeStyle = colour
    c.lineCap = 'round'
    c.lineWidth = 2.2 * size
    c.globalAlpha = k * .55
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(sx, sy); c.stroke()
    c.globalAlpha = k
    c.lineWidth = 5 * size
    c.beginPath(); c.moveTo(sx - (x1 - x0) * .08, sy - (y1 - y0) * .08); c.lineTo(sx, sy); c.stroke()
    // The glint at the tip.
    const g = size * (10 + 3 * tier) * Math.sin(Math.min(1, t * 1.2) * Math.PI / 2)
    c.fillStyle = '#ffffff'
    c.beginPath()
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + now / 400; const d = i % 2 ? g * .16 : g; c.lineTo(sx + Math.cos(a) * d, sy + Math.sin(a) * d) }
    c.fill()
    // Sparkles circling the wielder.
    if (tier >= 4) for (let i = 0; i < tier * 2; i++) {
      const a = i / (tier * 2) * TAU + now / 700
      const d = r * (1.05 + .12 * Math.sin(now / 200 + i))
      c.fillStyle = i % 2 ? colour : '#ffffff'
      c.globalAlpha = k * (.6 + .4 * Math.sin(now / 120 + i * 1.7))
      c.beginPath(); c.arc(at.x + Math.cos(a) * d, at.y + Math.sin(a) * d * .6, size * (1.6 + tier * .25), 0, TAU); c.fill()
    }
  })
}

/** Where a forged blow lands: a ring in the weapon's colour and fine cuts of light, more of both the better the weapon. */
export function forgedImpact(c: CanvasRenderingContext2D, at: Point, k: number, tier: number, colour: string, size: number, seed: number) {
  const r = size * (60 + 12 * tier)
  const s = ease(clamp01(k * 2.2))
  lighter(c, (1 - k) * .95, () => {
    c.strokeStyle = colour
    c.lineWidth = size * (2 + tier * .6) * (1 - s * .7)
    c.beginPath(); c.arc(at.x, at.y, r * (.25 + s), 0, TAU); c.stroke()
    // Fine cuts of light through the target.
    for (let i = 0; i < 2 + tier; i++) {
      const a = rnd(seed, i + 800) * Math.PI
      const len = r * (.6 + rnd(seed, i + 820) * .7) * clamp01(k * 7)
      const off = (rnd(seed, i + 840) - .5) * r * .5
      const [nx, ny] = [-Math.sin(a) * off, Math.cos(a) * off]
      c.lineWidth = size * (1 + rnd(seed, i + 860) * 1.6)
      c.strokeStyle = i % 2 ? '#ffffff' : colour
      c.beginPath(); c.moveTo(at.x + nx - Math.cos(a) * len, at.y + ny - Math.sin(a) * len); c.lineTo(at.x + nx + Math.cos(a) * len, at.y + ny + Math.sin(a) * len); c.stroke()
    }
  })
}
