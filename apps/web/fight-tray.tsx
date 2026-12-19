import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Fighter, Strike } from '../../packages/world/strikes.ts'
import type { Act } from '../../packages/world/fight-acts.ts'
import { bubble, conqueror, dust, guard, heal, powder, smoke, soak, splash, swell, turning } from './acts-fx.ts'
import { foeFace, sceneFor } from './fight-art.ts'
import type { Faction } from '../../packages/world/foes.ts'
import { Die, diceHold, diceTumble, toneOf, verdict } from './dice.tsx'
import effects, { glow, rnd, sparks, star } from './fx.ts'
import type { Fx, G } from './fx.ts'
import { afterimage, aura, crossCut, forgedImpact, gleam, hakiBolts, impact, shatter, soundWord, spotlight, variantOf } from './flair.ts'
import { tierColours } from '../../packages/world/forge.ts'
import { sfx } from './sfx.ts'
import type { Variant } from './flair.ts'
import './fight-tray.css'

const serif = '"Noto Serif TC", "Songti TC", PMingLiU, serif'
const ease = (t: number) => 1 - (1 - t) ** 3
const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
const settle = 520
const linger = 520
/** How long the round's sum shows after the last act (the round's number shows over the dice, costing no time). */
const summary = 950

/** What an act does to a name once it lands: its HP afterwards, and whether it falls. */
type Mark = { name: string, hp?: number, down?: boolean }
type Beat = {
  act: Act
  /** A blow, a counter or a miss, as the blow painter knows it (a miss does no damage). */
  strike?: Strike, missed: boolean
  fx: Fx, wind: number, travel: number, stop: number, after: number, start: number, combo: number, chained: boolean, v: Variant
  /** How long the act lasts, and when it lands (its marks apply and its sound plays). */
  length: number, hitAt: number
  marks: Mark[]
  /** HP a bandage gave back, worked out before the show. */
  amount?: number
  /** The name a boss's turn or words belong to, when it is on the tray. */
  who?: string
}
/** How long each act other than a blow takes, and when it lands. */
const timing: Record<Exclude<Act['kind'], 'blow' | 'counter' | 'miss'>, [number, number]> = {
  guard: [720, 200], conqueror: [2500, 1100], heal: [1000, 320], soak: [1300, 620], splash: [900, 150], phase: [2300, 320],
  talk: [2200, 0], persuade: [1400, 700], smoke: [1300, 420], blind: [950, 260], flee: [950, 320],
}
/** Where an effect is painted before it is turned to point from one name to the other. */
const origin = { x: 260, y: 220, floor: 76 }

/** A miss or a blow as the blow painter takes it. */
function asStrike(act: Act): Strike | undefined {
  if (act.kind === 'blow' || act.kind === 'counter') return act
  if (act.kind === 'miss') return { from: act.from, to: act.to, side: act.side, effect: act.effect, move: act.move, power: act.power, damage: 0, crit: false, ko: false }
}

/**
 * The acts laid out in time. More of them play faster, and a second blow on the same target needs no wind-up. `hp` is
 * everyone's HP before the round; each act's marks are worked out from it in order, so a bandage knows what it gave back.
 * With a round number the show opens on its banner.
 */
export function schedule(acts: Act[] | Strike[], hp: Map<string, number> = new Map()): { beats: Beat[], total: number } {
  const list: Act[] = acts.map(act => 'kind' in act ? act : { ...act, kind: 'blow' as const })
  const pace = list.length <= 2 ? 1 : list.length <= 4 ? .8 : .64
  const life = new Map(hp)
  let at = 0
  let combo = 0
  let previous: Strike | undefined
  const beats = list.map((act, i) => {
    const strike = asStrike(act)
    const missed = act.kind === 'miss'
    const fx = effects[strike?.effect ?? 'punch']
    const chained = !!strike && !!previous && previous.from === strike.from && previous.to === strike.to
    combo = strike && previous && previous.side === strike.side && previous.to === strike.to && !missed ? combo + 1 : strike && !missed ? 1 : combo
    previous = strike
    const marks: Mark[] = []
    let amount: number | undefined
    if ((act.kind === 'blow' || act.kind === 'counter')) marks.push({ name: act.to, hp: act.hp ?? Math.max(0, (life.get(act.to) ?? 0) - act.damage), down: act.ko })
    if (act.kind === 'splash') for (const name of act.to) marks.push({ name, hp: Math.max(0, (life.get(name) ?? 0) - act.damage), down: act.felled.includes(name) })
    if (act.kind === 'heal') { amount = Math.max(0, act.hp - (life.get(act.to) ?? act.hp)); marks.push({ name: act.to, hp: act.hp }) }
    if (act.kind === 'conqueror') for (const name of act.felled) marks.push({ name, down: true })
    for (const mark of marks) if (mark.hp !== undefined) life.set(mark.name, mark.hp)
    const seed = i * 7 + (strike?.damage ?? i * 13) % 97 + 1
    const base = { act, strike, missed, fx, start: at, combo, chained, marks, amount, v: variantOf(strike?.effect ?? 'punch', strike?.move, strike?.power ?? 1, seed) }
    let beat: Beat
    if (strike) {
      const wind = pace * (chained ? 110 : strike.power >= 1.8 ? 640 : strike.power >= 1.35 ? 380 : 240)
      const travel = pace * (fx.ranged ? 250 : 190)
      const stop = missed ? 40 : 46 + strike.power * 40 + (fx.heavy ?? 0) * 50 + (strike.crit ? 80 : 0) + (strike.ko ? 100 : 0)
      const after = missed ? pace * 300 : pace * (360 + (fx.heavy ?? 0) * 130) + (strike.ko ? 380 : 0)
      beat = { ...base, wind, travel, stop, after, length: wind + travel + stop + after, hitAt: wind + travel }
    } else {
      const [length, hitAt] = timing[act.kind as keyof typeof timing]
      const words = act.kind === 'talk' ? Math.min(3400, 1400 + act.text.length * 70) : length
      beat = { ...base, wind: 0, travel: 0, stop: 0, after: 0, length: Math.max(length, words) * (act.kind === 'conqueror' || act.kind === 'phase' ? 1 : Math.max(.75, pace)), hitAt: hitAt * (act.kind === 'conqueror' || act.kind === 'phase' ? 1 : Math.max(.75, pace)) }
    }
    at += beat.length
    return beat
  })
  return { beats, total: at }
}

type Point = { x: number, y: number }
type Box = { x: number, y: number, w: number, h: number }

/** Manga focus lines pointing at (x, y). */
function focusLines(c: CanvasRenderingContext2D, x: number, y: number, reach: number, inner: number, color: string, alpha: number, seed: number) {
  c.save()
  c.globalAlpha = alpha
  c.fillStyle = color
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * Math.PI * 2 + rnd(seed, i) * .08
    const r = inner * (1 + rnd(seed, i + 70) * .9)
    const w = .006 + rnd(seed, i + 140) * .022
    c.beginPath()
    c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
    c.lineTo(x + Math.cos(a - w) * reach, y + Math.sin(a - w) * reach)
    c.lineTo(x + Math.cos(a + w) * reach, y + Math.sin(a + w) * reach)
    c.fill()
  }
  c.restore()
}
function speedLines(c: CanvasRenderingContext2D, box: Box, now: number, alpha: number) {
  c.save()
  c.globalAlpha = alpha
  c.fillStyle = '#ffffff'
  for (let i = 0; i < 26; i++) {
    const span = box.w * 1.5
    const x = box.x + ((rnd(11, i) * span - now * (1.2 + rnd(13, i) * 1.4)) % span + span) % span - box.w * .25
    c.fillRect(x, box.y + rnd(17, i) * box.h, 90 + rnd(19, i) * 150, 1.5 + rnd(23, i) * 2.5)
  }
  c.restore()
}
function lettering(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, edge: string, tilt = 0, alpha = 1, room = 0) {
  if (alpha <= 0) return
  c.save()
  c.globalAlpha = Math.min(1, alpha)
  c.translate(x, y)
  c.rotate(tilt)
  c.font = `900 ${size}px ${serif}`
  // Long names shrink rather than run off the tray.
  const width = c.measureText(text).width
  if (room && width > room) c.scale(room / width, room / width)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.lineWidth = size * .24
  c.strokeStyle = edge
  c.strokeText(text, 0, 0)
  c.fillStyle = color
  c.fillText(text, 0, 0)
  c.restore()
}

/** Where a name's card goes and how it looks this frame: acting, hit, aimed at, guarding, healed, stunned or stepped back. */
export type Pose = { offset?: Point, role: 'act' | 'hit' | 'aim' | 'dim' | 'guard' | 'heal' | 'awed', spin?: number }
export type Frame = {
  beat?: Beat, landed: boolean
  poses: Map<string, Pose>
  /** How hard the tray shakes, how far it punches in on a big hit, and whether it flashes to a negative impact frame. */
  shake: Point, zoom: number, invert: boolean
}

/** The round's sum once it is over: what the party dealt and took. */
function roundSum(c: CanvasRenderingContext2D, dealt: number, taken: number, time: number, tray: Box) {
  const k = swell(time / summary, .18, .25)
  if (k <= 0 || (!dealt && !taken)) return
  const small = tray.w < 460
  const y = tray.y + tray.h - (small ? 24 : 28)
  const parts = [dealt > 0 && '造成 ' + dealt.toLocaleString('en-US'), taken > 0 && '受到 ' + taken.toLocaleString('en-US')].filter(Boolean).join('　·　')
  c.save()
  c.globalAlpha = k * .85
  c.fillStyle = '#0c1418'
  const w = Math.min(tray.w - 40, (small ? 230 : 330))
  c.beginPath(); c.roundRect(tray.x + tray.w / 2 - w / 2, y - (small ? 17 : 21), w, small ? 34 : 42, 20); c.fill()
  c.restore()
  lettering(c, parts, tray.x + tray.w / 2, y, small ? 17 : 22, '#ffffff', '#14181c', 0, k, w - 20)
}

/**
 * Paints the show at `time`: each act (a blow flying from name to name, or one of the other acts), then the round's sum.
 * Says where every card should be.
 */
export function paint(c: CanvasRenderingContext2D, beats: Beat[], time: number, at: (name: string) => Point, tray: Box, calm = false, sum?: { dealt: number, taken: number, end: number }): Frame {
  const still: Frame = { landed: false, poses: new Map(), shake: { x: 0, y: 0 }, zoom: 1, invert: false }
  if (sum && time >= sum.end) { roundSum(c, sum.dealt, sum.taken, time - sum.end, tray); return still }
  const index = Math.max(0, beats.findLastIndex(beat => beat.start <= time))
  const beat = beats[index]
  if (!beat) return still
  if (!beat.strike) return paintAct(c, beat, time - beat.start, at, tray, calm, index)
  const { fx, v } = beat
  const strike = beat.strike
  const missed = beat.missed
  const a = at(strike.from)
  const b = at(strike.to)
  const t = time - beat.start
  const hitAt = beat.wind + beat.travel
  const wind = clamp01(t / beat.wind)
  const travel = clamp01((t - beat.wind) / beat.travel)
  const landed = t >= hitAt
  const frozen = landed && t < hitAt + beat.stop
  const q = clamp01((t - hitAt - beat.stop) / beat.after)
  const { power } = strike
  const heavy = fx.heavy ?? 0
  const seed = index * 7 + strike.damage % 97 + 1
  const jitter = Math.floor(time / (frozen ? 22 : 30))
  const [dx, dy] = [b.x - a.x, b.y - a.y]
  const far = Math.max(60, Math.hypot(dx, dy))
  const scale = Math.max(.42, Math.min(1, far / 400, tray.w / 620))
  const length = far / scale
  const dramatic = power >= 1.35 || heavy >= .8

  // The attacker's name itself rushes the target (or kicks back from a shot); the target is thrown the same way.
  const unit = { x: dx / far, y: dy / far }
  const rush = fx.ranged ? (landed ? 0 : -10 * Math.sin(travel * Math.PI)) : landed ? far * .42 * (1 - ease(clamp01(q * 1.6))) * (frozen ? 1 : 1) : far * .42 * travel ** 2 - 14 * Math.sin(wind * Math.PI) * (travel ? 0 : 1)
  const thrown = landed && !missed ? (strike.ko ? 34 : 12 + 9 * power + 8 * heavy) * (frozen ? 1 : (1 - q) ** 2) : 0
  const force = landed && !missed ? (frozen ? 1 : (1 - q) ** 3) * (3 + 4.5 * power + 7 * heavy + (strike.crit ? 5 : 0)) : 0
  const rock = (n: number) => (rnd(jitter, n) - .5) * 2
  // A melee rush may leap over or come in low instead of dashing straight.
  const hop = !fx.ranged && !landed ? v.hop * 34 * Math.sin(travel * Math.PI) : 0
  const from = { x: unit.x * rush - unit.y * hop, y: unit.y * rush + unit.x * hop }
  const self = { x: a.x + from.x, y: a.y + from.y }
  // A miss: the target steps aside just as the blow arrives, and back again.
  const dodge = missed ? Math.sin(clamp01((t - hitAt + 120) / (beat.stop + beat.after * .7 + 120)) * Math.PI) * 30 * (beat.v.side) : 0
  const to = { x: unit.x * thrown + rock(3) * force * .8 - unit.y * dodge, y: unit.y * thrown + rock(4) * force * .8 + unit.x * dodge }

  // Colour and lines fill the tray only; the blows themselves may burst out of it.
  c.save()
  c.beginPath(); c.roundRect(tray.x, tray.y, tray.w, tray.h, 12); c.clip()
  if (dramatic && !landed) focusLines(c, a.x, a.y, tray.w + tray.h, 70 * scale + 40, '#ffffff', .05 + .12 * wind, jitter % 5)
  if (fx.flood && landed && !missed && q < .5) { c.globalAlpha = .34 * (frozen ? 1 : 1 - q * 2); c.fillStyle = fx.flood; c.fillRect(tray.x, tray.y, tray.w, tray.h); c.globalAlpha = 1 }
  if (frozen && !missed && (dramatic || strike.crit)) focusLines(c, b.x, b.y, tray.w + tray.h, 80 * scale + 30, power >= 1.8 || strike.ko ? '#05070a' : '#ffffff', .6, jitter % 4)
  c.restore()

  // The build-up: the screen dims around a big move, power gathers on the attacker, a rush leaves an afterimage.
  const span = scale * .6 + .4
  if (power >= 1.8 && !landed) spotlight(c, self, Math.max(tray.w, tray.h) * .55, ease(clamp01(t / (beat.wind * .5))) * (t < beat.wind ? 1 : 1 - travel))
  if (!landed && !beat.chained && (power >= 1.35 || v.haki)) aura(c, self, t < beat.wind ? wind : 1 - travel, fx.hue, power, span, seed, time)
  if (v.haki && (!landed || frozen)) hakiBolts(c, landed ? b : self, 130 * span, landed ? 1 : wind, seed, time)
  if (!fx.ranged && (travel > 0 || landed)) afterimage(c, a, self, fx.hue, span, landed ? frozen ? .8 : (1 - q) * .8 : travel)
  // A forged weapon shines as the blow gathers, in the colour of its grade.
  const forged = strike.forged
  const shine = forged ? tierColours[Math.min(forged.tier, tierColours.length - 1)] : ''
  if (forged && !landed && !beat.chained) gleam(c, self, t < beat.wind ? wind : 1, forged.tier, shine, span, time)

  // Effects are drawn left to right around `origin`, then turned to point from one name to the other.
  const g: G = {
    c, W: origin.x * 2 + length, H: 440, ground: origin.y + origin.floor, power, seed, now: time,
    sx: origin.x - 8, sy: origin.y, ax: origin.x + 10, ay: origin.y, tx: origin.x + length, ty: origin.y,
  }
  if (!fx.ranged && (travel > 0 || landed)) { const reach = landed ? 1 : travel ** 1.6; g.ax = origin.x + 10 + (length - 54) * reach; g.sx = g.ax - 18 }
  c.save()
  c.translate(a.x, a.y)
  if (dx < 0) c.scale(-1, 1)
  c.rotate(Math.atan2(dy, Math.abs(dx)))
  c.scale(scale, scale)
  c.translate(-origin.x, -origin.y)
  // Half the blows come from the other side: a cut from below instead of above.
  if (v.mirror) { c.translate(0, origin.y * 2); c.scale(1, -1) }
  if (!landed && t < beat.wind) { c.save(); glow(c, origin.x, origin.y, (46 + 42 * power) * wind, fx.hue[1], .6); fx.charge?.(g, wind); c.restore() }
  if (t >= beat.wind && !landed) { c.save(); glow(c, g.ax, g.ay, 30 + 18 * power, fx.hue[1], .5); fx.travel?.(g, travel); c.restore() }
  if (landed && !missed) {
    c.save(); fx.burst?.(g, Math.max(.001, q)); c.restore()
    if (q < .5) {
      const k = frozen ? 1 : 1 - q * 2
      const size = (50 + 24 * power + 18 * heavy) * (frozen ? 1 + rnd(jitter, 5) * .12 : 1)
      c.save(); c.globalAlpha = k
      star(c, g.tx, g.ty, size * 1.25, 11, fx.hue[1], seed + jitter % 3, fx.hue[2])
      star(c, g.tx, g.ty, size * .8, 9, fx.hue[0], seed + 3 + jitter % 3)
      c.restore()
    }
    c.save(); sparks(g, Math.max(.02, q), g.tx, g.ty, fx.hue as unknown as string[], 12 + Math.round(power * 8), 120 + power * 40, 4 + power); c.restore()
  }
  c.restore()
  // One white flash over the target on the very moment of the hit.
  const flash = t - hitAt
  if (landed && !missed && flash < 50) glow(c, b.x, b.y, 170 * scale + 60 * power, '#ffffff', 1 - flash / 60)
  // A miss leaves a pale copy of the target where it stood, as it slips away.
  if (landed && missed) afterimage(c, b, { x: b.x + to.x, y: b.y + to.y }, ['#ffffff', '#cfe6ff', '#7fa3c0'], span, (1 - q) * .9)
  // A counter comes from a guard: the shield flashes as the blow sets off.
  if (beat.act.kind === 'counter' && !landed) guard(c, self, clamp01(t / (hitAt || 1)) * .6 + .2, span, Math.sign(unit.x || 1))
  if (landed && !missed) {
    // Time after the hit, crawling while the blow hangs and running once it is let go.
    const k = flash < beat.stop ? flash / beat.stop * .12 : .12 + .88 * q
    impact(c, b, k, v, fx.hue, power, span, seed, unit, time)
    if (forged) forgedImpact(c, b, k, forged.tier, shine, span, seed)
    if (strike.crit) crossCut(c, b, k, span)
    if (strike.ko) shatter(c, b, k, span, seed)
  }

  // --- Lettering ---------------------------------------------------------------------------------------------------
  const small = tray.w < 460
  const inside = (x: number, pad: number) => Math.max(tray.x + pad, Math.min(tray.x + tray.w - pad, x))
  const foe = strike.side === 'foe'
  if (strike.move && !beat.chained && t < hitAt + beat.stop + beat.after * .35) {
    const slam = clamp01(t / Math.min(170, beat.wind * .7))
    const out = landed ? clamp01((t - hitAt - beat.stop) / (beat.after * .35)) : 0
    if (power >= 1.8) {
      // A slanted band across the tray announces the big ones.
      const open = t < beat.wind ? ease(clamp01(wind * 2.6)) * (wind > .84 ? 1 - (wind - .84) / .16 : 1) : 0
      const middle = tray.y + tray.h / 2
      if (open > 0) {
        c.save()
        c.beginPath(); c.roundRect(tray.x, tray.y, tray.w, tray.h, 12); c.clip()
        const half = Math.min(62, tray.h * .2) * open
        c.beginPath(); c.moveTo(tray.x, middle - half + 18); c.lineTo(tray.x + tray.w, middle - half - 18); c.lineTo(tray.x + tray.w, middle + half - 18); c.lineTo(tray.x, middle + half + 18); c.closePath(); c.clip()
        const band = c.createLinearGradient(tray.x, 0, tray.x + tray.w, 0)
        band.addColorStop(foe ? 1 : 0, fx.hue[2]); band.addColorStop(.5, fx.hue[1]); band.addColorStop(foe ? 0 : 1, '#0c1014')
        c.fillStyle = band
        c.fillRect(tray.x, tray.y, tray.w, tray.h)
        speedLines(c, tray, time * 1.6, .45)
        c.restore()
        lettering(c, strike.from, tray.x + tray.w * (foe ? .8 : .2), middle - half * .1 + (foe ? -14 : 14), small ? 17 : 24, '#ffffff', '#14181c', -.04, open, tray.w * .3)
      }
      lettering(c, strike.move, tray.x + tray.w * (t < beat.wind ? foe ? .36 : .64 : .5), t < beat.wind ? middle : tray.y + (small ? 30 : 36), (small ? 34 : 52) * (2.1 - 1.1 * ease(slam)) * (t < beat.wind ? 1 : .7), '#ffffff', '#14181c', -.06, slam * (1 - out), tray.w * (t < beat.wind ? .56 : .9))
    } else lettering(c, strike.move, inside(a.x, 60), a.y - (small ? 30 : 38) - 12 * ease(slam), (small ? 19 : 27) * (2.1 - 1.1 * ease(slam)), fx.hue[0], '#14181c', foe ? .05 : -.05, slam * (1 - out), tray.w * .46)
  }
  // The weapon's name under the attacker while the blow gathers.
  if (forged && !beat.chained && !landed) lettering(c, forged.label, inside(self.x, 60), self.y + (small ? 26 : 34), small ? 14 : 18, shine, '#14181c', 0,
    clamp01(t / 120) * (t < beat.wind ? 1 : 1 - travel), tray.w * .4)
  if (landed && missed) {
    const pop = clamp01((t - hitAt) / 130)
    const fadeOut = 1 - clamp01((t - hitAt - beat.stop) / beat.after)
    lettering(c, '閃！', inside(b.x - unit.y * dodge * 2, 50), b.y - 30 - pop * 16, (small ? 26 : 34) * (1.5 - .5 * ease(pop)), '#cfe6ff', '#14181c', v.side * .12, fadeOut)
  }
  if (landed && !missed) {
    const pop = clamp01((t - hitAt) / 130)
    const rise = clamp01((t - hitAt - beat.stop) / beat.after)
    const fadeOut = rise > .78 ? 1 - (rise - .78) / .22 : 1
    const size = (small ? 28 : 38) + 9 * power + (strike.crit ? 12 : 0)
    lettering(c, '−' + strike.damage, inside(b.x, 50), b.y - 6 - rise * 34, size * (1 + 1.1 * (1 - ease(pop))), strike.crit ? '#ffe14a' : foe ? '#ff8a7a' : '#ffffff', strike.crit ? '#a0350f' : '#14181c', (rnd(seed, 3) - .5) * .16, fadeOut)
    // The sound of it, off to one side of the target and above.
    const sound = beat.chained ? .62 : power >= 1.8 || strike.ko ? 1.25 : 1
    soundWord(c, v.sound, { x: inside(b.x + v.side * 96 * span, 70), y: Math.max(tray.y - 40, b.y - 96 * span - 10) }, (small ? 30 : 44) * sound * span, pop, fadeOut,
      v.side * -.16 + (rnd(seed, 13) - .5) * .12, fx.hue, frozen ? 1 : 0)
    if (strike.crit) lettering(c, '會心一擊！', inside(b.x, 60), b.y + 30 - rise * 20, small ? 19 : 25, '#fff3b0', '#a0350f', -.06, clamp01(pop) * fadeOut)
    if (beat.combo > 1 && !foe) lettering(c, beat.combo + ' 連擊', tray.x + tray.w / 2, tray.y + (small ? 24 : 30), (small ? 20 : 28) * (1.6 - .6 * ease(pop)), '#ffd24a', '#14181c', -.08, fadeOut)
    if (strike.ko) {
      const stamp = clamp01((rise - .12) * 6)
      if (stamp > 0) lettering(c, '擊倒', inside(b.x, 60), b.y + 34, (small ? 34 : 48) * (2.4 - 1.4 * ease(stamp)), foe ? '#e04a3a' : '#ffffff', foe ? '#14181c' : '#b5261c', -.14, stamp * fadeOut)
    }
  }
  // A big hit punches the view in and flashes one negative frame, the way a manga panel does.
  const punch = calm || !landed || missed ? 0 : power >= 1.8 || strike.ko ? .05 : strike.crit ? .035 : power >= 1.35 ? .018 : 0
  const zoom = 1 + punch * (frozen ? 1 : (1 - ease(clamp01(q * 3))))
  const invert = !calm && landed && !missed && (power >= 1.8 || strike.crit || strike.ko) && (flash < 55 || (flash > 95 && flash < 130))
  const spin = landed && strike.ko && !calm ? Math.sign(unit.x || 1) * 16 * ease(clamp01((t - hitAt) / (beat.stop + beat.after * .4))) : 0
  const shake = calm ? { x: 0, y: 0 } : { x: rock(1) * force, y: rock(2) * force }
  const poses = new Map<string, Pose>([[strike.from, { offset: from, role: beat.act.kind === 'counter' && !landed ? 'guard' : 'act' }],
    [strike.to, { offset: to, role: landed && !missed ? 'hit' : 'aim', spin: spin || undefined }]])
  return { beat, landed, poses, shake, zoom, invert }
}

/** Every act other than a blow: drawn by apps/web/acts-fx.ts, with its words, and where the cards go. */
function paintAct(c: CanvasRenderingContext2D, beat: Beat, t: number, at: (name: string) => Point, tray: Box, calm: boolean, index: number): Frame {
  const { act } = beat
  const p = clamp01(t / beat.length)
  const landed = t >= beat.hitAt
  const small = tray.w < 460
  const size = Math.max(.55, Math.min(1, tray.w / 620))
  const seed = index * 11 + 5
  const now = t
  const inside = (x: number, pad: number) => Math.max(tray.x + pad, Math.min(tray.x + tray.w - pad, x))
  const poses = new Map<string, Pose>()
  let shake = { x: 0, y: 0 }
  let invert = false
  let zoom = 1
  const rattle = (force: number) => ({ x: (rnd(Math.floor(now / 30), 1) - .5) * 2 * force, y: (rnd(Math.floor(now / 30), 2) - .5) * 2 * force })
  const word = (text: string, x: number, y: number, size: number, colour: string, edge = '#14181c', tilt = -.05, from = 0, to = 1) =>
    lettering(c, text, x, y, size * (1.6 - .6 * ease(clamp01((p - from) / .12))), colour, edge, tilt, swell((p - from) / (to - from), .1, .2), tray.w * .8)
  const centre = { x: tray.x + tray.w / 2, y: tray.y + tray.h / 2 }
  switch (act.kind) {
    case 'guard': {
      const a = at(act.from)
      guard(c, a, p, size, a.x < centre.x ? 1 : -1)
      word('防守', inside(a.x, 50), a.y - 44 * size, small ? 20 : 26, '#bfeaff')
      poses.set(act.from, { role: 'guard' })
      break
    }
    case 'conqueror': {
      const a = at(act.from)
      const burst = conqueror(c, a, p, size, seed, now, tray)
      poses.set(act.from, { role: 'act' })
      for (const name of [...act.felled, ...act.awed, ...act.held]) {
        const reached = burst > 0
        const felled = act.felled.includes(name)
        poses.set(name, { role: reached ? felled ? 'hit' : act.awed.includes(name) ? 'awed' : 'aim' : 'aim',
          offset: reached && !calm ? { x: (rnd(Math.floor(now / 40), name.length) - .5) * (felled ? 10 : 6), y: felled ? 8 * ease(burst) : 0 } : undefined,
          spin: felled && reached && !calm ? 12 * ease(burst) * (rnd(seed, name.length) < .5 ? -1 : 1) : undefined })
      }
      if (burst > 0) {
        if (!calm) shake = rattle(14 * (1 - burst) + 2)
        invert = !calm && burst < .06
        zoom = calm ? 1 : 1 + .05 * (1 - ease(clamp01(burst * 2)))
      }
      lettering(c, '霸王色', centre.x, tray.y + (small ? 40 : 54), (small ? 40 : 64) * (burst > 0 ? 1.5 - .5 * ease(clamp01(burst * 3)) : .9), burst > 0 ? '#ffffff' : '#ff9aa2', '#2a0408', -.05, swell(p, .1, .15), tray.w * .9)
      if (burst > .2) for (const name of act.felled) { const b = at(name); word('昏倒', inside(b.x, 40), b.y + 30, small ? 18 : 24, '#ff8a92', '#14181c', -.1, .45, 1) }
      if (burst > .2) for (const name of act.awed) { const b = at(name); word('動彈不得', inside(b.x, 50), b.y + 30, small ? 15 : 19, '#ffd27a', '#14181c', .06, .45, 1) }
      break
    }
    case 'heal': {
      const b = at(act.to)
      heal(c, b, p, size, seed)
      poses.set(act.from, { role: 'act' })
      poses.set(act.to, { role: 'heal' })
      if (landed && beat.amount) word('+' + beat.amount.toLocaleString('en-US'), inside(b.x, 50), b.y - 10 - p * 30, small ? 26 : 34, '#8ff0a8', '#0c3a1a', -.04, .3, 1)
      word('包紮', inside(at(act.from).x, 50), at(act.from).y - 44 * size, small ? 18 : 22, '#d8ffe4', '#14181c', -.05, 0, .5)
      break
    }
    case 'soak': {
      const a = at(act.from), b = at(act.to)
      soak(c, a, b, p, size, act.tool, act.worked, seed)
      poses.set(act.from, { role: 'act' })
      poses.set(act.to, { role: landed ? act.worked ? 'hit' : 'aim' : 'aim', offset: landed && act.worked && !calm ? rattle(4 * (1 - p)) : undefined })
      if (landed) word(act.worked ? '現形！' : '沒有效果', inside(b.x, 50), b.y - 36 * size, small ? 22 : 30, act.worked ? '#ffffff' : '#b9c4cc', '#14181c', -.06, .48, 1)
      break
    }
    case 'splash': {
      for (const name of act.to) {
        const b = at(name)
        splash(c, b, p, size, seed + name.length)
        poses.set(name, { role: landed ? 'hit' : 'aim', offset: landed && !calm ? rattle(5 * (1 - p)) : undefined })
        if (landed) word('−' + act.damage.toLocaleString('en-US'), inside(b.x, 40), b.y - 8 - p * 24, small ? 22 : 28, '#ffd27a', '#14181c', .05, .15, 1)
      }
      break
    }
    case 'phase': {
      const who = beat.who ? at(beat.who) : undefined
      turning(c, who, p, size, seed, now, tray)
      if (beat.who) poses.set(beat.who, { role: 'act', offset: !calm ? rattle(3) : undefined })
      if (!calm && p < .4) shake = rattle(4)
      word('轉折', centre.x, tray.y + (small ? 44 : 60), small ? 42 : 66, '#ff6a5a', '#14181c', -.06, 0, 1)
      lettering(c, act.text, centre.x, tray.y + tray.h - (small ? 46 : 60), small ? 15 : 19, '#ffe0d8', '#14181c', 0, swell(p, .2, .2), tray.w * .92)
      break
    }
    case 'talk': {
      const who = beat.who ? at(beat.who) : { x: centre.x, y: tray.y + 80 }
      bubble(c, who, act.text, p, size, tray, serif, 'boss')
      if (beat.who) poses.set(beat.who, { role: 'act' })
      break
    }
    case 'persuade': {
      const a = at(act.from), b = at(act.to)
      bubble(c, a, '住手吧！', clamp01(p / .55), size, tray, serif, 'ours')
      poses.set(act.from, { role: 'act' })
      poses.set(act.to, { role: 'aim' })
      if (landed) word(act.worked ? '收手了' : '不肯罷休', inside(b.x, 50), b.y - 36 * size, small ? 20 : 26, act.worked ? '#ffffff' : '#ff8a7a', '#14181c', .05, .5, 1)
      break
    }
    case 'smoke': {
      smoke(c, tray, p, seed)
      poses.set(act.from, { role: 'act' })
      word('煙霧彈！', centre.x, tray.y + tray.h / 2, small ? 30 : 44, '#ffffff', '#14181c', -.05, 0, .7)
      break
    }
    case 'blind': {
      const b = at(act.to)
      if (landed) powder(c, b, clamp01((t - beat.hitAt) / (beat.length - beat.hitAt)), size, seed)
      poses.set(act.from, { role: 'act' })
      poses.set(act.to, { role: landed ? 'awed' : 'aim' })
      if (landed) word('睜不開眼！', inside(b.x, 50), b.y - 36 * size, small ? 18 : 24, '#fff3a0', '#14181c', .06, .3, 1)
      break
    }
    case 'flee': {
      const a = at(act.from)
      const away = a.x < centre.x ? 1 : -1
      dust(c, a, p, size, seed, away)
      poses.set(act.from, { role: 'act', offset: { x: -away * 80 * ease(p), y: 0 } })
      word('撤退', inside(a.x, 50), a.y - 40 * size, small ? 20 : 26, '#e8eef0', '#14181c', 0, 0, .8)
      break
    }
  }
  return { beat, landed, poses, shake, zoom, invert }
}

export type Vital = { hp: number, max: number, /** HP once the whole round is over. */ end: number }

/** A round of fighting: everyone's dice roll under their names, then each blow that landed flies from name to name. */
export function FightTray({ ours, foes, more, strikes, acts, round, scene, looks, vitals, faces, showDice, onDone }: {
  ours: Fighter[], foes: Fighter[], more: number, strikes: Strike[], vitals: Record<string, Vital>, /** Players' portraits by name. */ faces: Record<string, string | undefined>, showDice: boolean, onDone: () => void,
  /** Everything the round's text says happened (packages/world/fight-acts.ts); without it only the strikes play. */ acts?: Act[]
  /** The round's number for its banner, where the fight is (a biome of the sea chart, or 'sea'), and how each foe looks. */
  round?: number, scene?: string, looks?: Record<string, { faction: Faction, boss: boolean }>
}) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [phase, setPhase] = useState<'roll' | 'read' | 'strike'>(showDice && !still ? 'roll' : 'read')
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const done = useRef(onDone)
  done.current = onDone
  // The acts whose names are on the tray: a blow between two names that are not shown has nowhere to fly.
  const shown = new Set([...ours, ...foes].map(f => f.name))
  const playable = (acts ?? strikes.map(strike => ({ ...strike, kind: 'blow' as const }))).flatMap((act): Act[] => {
    switch (act.kind) {
      case 'blow': case 'counter': case 'miss': case 'heal': case 'soak': case 'persuade': case 'blind': return shown.has(act.from) && shown.has(act.to) ? [act] : []
      case 'guard': case 'smoke': case 'flee': return shown.has(act.from) ? [act] : []
      case 'conqueror': return shown.has(act.from) ? [{ ...act, felled: act.felled.filter(n => shown.has(n)), awed: act.awed.filter(n => shown.has(n)), held: act.held.filter(n => shown.has(n)) }] : []
      case 'splash': { const to = act.to.filter(n => shown.has(n)); return to.length ? [{ ...act, to, felled: act.felled.filter(n => shown.has(n)) }] : [] }
      default: return [act]
    }
  })
  const plan = useRef({ strikes: playable, vitals })
  const busy = playable.length > 0

  useEffect(() => {
    if (phase === 'roll') sfx.roll()
    if (phase === 'read' && showDice) sfx.settle()
    if (phase === 'strike') return
    const wait = phase === 'roll' ? diceTumble : busy ? (showDice ? settle : 160) : diceHold(ours.length + foes.length)
    const timer = setTimeout(() => phase === 'roll' ? setPhase('read') : busy ? setPhase('strike') : done.current(), wait)
    return () => clearTimeout(timer)
  }, [phase])
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') done.current() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  useEffect(() => {
    if (phase !== 'strike') return
    const tray = root.current!
    const layer = canvas.current!
    const c = layer.getContext('2d')
    if (!c) { done.current(); return }
    const cards = new Map([...tray.querySelectorAll<HTMLElement>('.fighter')].map(card => [card.dataset.name!, card]))
    const hp = new Map(Object.entries(plan.current.vitals).map(([name, vital]) => [name, vital.hp]))
    const { beats, total: acted } = schedule(plan.current.strikes, hp)
    // A boss's turn or words belong to the foe the text names.
    for (const beat of beats) if (beat.act.kind === 'phase' || beat.act.kind === 'talk') {
      const text = beat.act.kind === 'talk' ? beat.act.from : beat.act.text
      beat.who = [...shown].filter(name => text.includes(name)).sort((a, b) => b.length - a.length)[0]
    }
    // The round's sum: blows by our side against blows by theirs. One blow's number already says it all.
    const ourSide = new Set(ours.map(f => f.name))
    let dealt = 0, taken = 0, hits = 0
    for (const beat of beats) {
      const act = beat.act
      if (act.kind === 'blow' || act.kind === 'counter') { hits++; if (ourSide.has(act.from)) dealt += act.damage; else taken += act.damage }
      if (act.kind === 'splash') { hits++; dealt += act.damage * act.to.length }
    }
    const sum = hits >= 2 ? { dealt, taken, end: acted } : undefined
    const total = acted + (sum ? summary : 0)
    const hit = new Set<number>()
    const started = new Set<number>()
    let summed = false
    let places = new Map<string, Point>()
    let box: Box = { x: 0, y: 0, w: 0, h: 0 }
    const bar = (name: string) => {
      const vital = plan.current.vitals[name]
      const fill = cards.get(name)?.querySelector<HTMLElement>('.fighter-hp i')
      if (vital && fill) fill.style.width = clamp01((hp.get(name) ?? 0) / vital.max) * 100 + '%'
    }
    // Where the names sit while nothing is moving.
    const measure = () => {
      for (const element of [tray, ...cards.values()]) { element.style.translate = ''; element.style.rotate = ''; element.style.scale = '' }
      const rect = tray.getBoundingClientRect()
      box = { x: rect.left, y: rect.top, w: rect.width, h: rect.height }
      places = new Map([...cards].map(([name, card]) => {
        const r = card.querySelector('.fighter-name')!.getBoundingClientRect()
        return [name, { x: r.left + r.width / 2, y: r.top + r.height / 2 }]
      }))
      const ratio = Math.min(1.6, window.devicePixelRatio || 1)
      layer.width = Math.round(window.innerWidth * ratio)
      layer.height = Math.round(window.innerHeight * ratio)
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    measure()
    window.addEventListener('resize', measure)
    const centre = (name: string) => places.get(name) ?? { x: box.x + box.w / 2, y: box.y + box.h / 2 }
    const move = (element: HTMLElement | undefined, p: Point) => { if (element) element.style.translate = p.x || p.y ? p.x.toFixed(1) + 'px ' + p.y.toFixed(1) + 'px' : '' }
    let frame = 0
    const start = performance.now()
    const step = (now: number) => {
      const time = now - start
      c.clearRect(0, 0, window.innerWidth, window.innerHeight)
      if (time >= total) {
        for (const [name, card] of cards) { card.style.translate = ''; card.style.rotate = ''; card.dataset.state = ''; const vital = plan.current.vitals[name]; if (vital) { hp.set(name, vital.end); bar(name) } }
        tray.style.translate = ''
        tray.style.scale = ''
        delete tray.dataset.impact
        if (time >= total + linger) { done.current(); return }
      } else {
        const frame = paint(c, beats, time, centre, box, still, sum)
        const quiet = !frame.beat
        for (const [name, card] of cards) {
          const pose = quiet ? undefined : frame.poses.get(name)
          const role = quiet ? '' : pose?.role ?? 'dim'
          if (card.dataset.state !== role) card.dataset.state = role
          move(card, pose?.offset ?? { x: 0, y: 0 })
          // A felled name stays tilted where it fell.
          if (pose?.spin) card.style.rotate = pose.spin.toFixed(1) + 'deg'
        }
        move(tray, frame.shake)
        tray.style.scale = frame.zoom === 1 ? '' : frame.zoom.toFixed(3)
        if (frame.invert) tray.dataset.impact = ''
        else delete tray.dataset.impact
        const beat = frame.beat
        if (beat && !quiet) {
          const strike = beat.strike
          // The sound of each act: a big blow gathers, every blow swings; the others have their own as they begin.
          if (!started.has(beat.start)) {
            started.add(beat.start)
            if (strike && strike.power >= 1.8 && !beat.chained) sfx.charge(strike.power)
            else if (strike) sfx.swing(strike.power)
            else if (beat.act.kind === 'conqueror') sfx.conqueror(false)
            else if (beat.act.kind === 'phase') sfx.turn()
            else if (beat.act.kind === 'talk' || beat.act.kind === 'persuade') sfx.talk()
            else if (beat.act.kind === 'smoke' || beat.act.kind === 'flee') sfx.smoke()
          }
          if (time - beat.start >= beat.hitAt && !hit.has(beat.start)) {
            hit.add(beat.start)
            const act = beat.act
            if (strike && !beat.missed) sfx.hit(beat.v.family, strike.power, strike.crit, strike.ko)
            else if (beat.missed) sfx.whiff()
            else if (act.kind === 'guard') sfx.guard()
            else if (act.kind === 'conqueror') sfx.conqueror(true)
            else if (act.kind === 'heal') sfx.heal()
            else if (act.kind === 'soak') act.tool === 'water' ? sfx.splashWater() : sfx.dial()
            else if (act.kind === 'splash') sfx.hit('blunt', 1)
            else if (act.kind === 'blind') sfx.hit('mystic', 1)
            for (const mark of beat.marks) {
              if (mark.hp !== undefined) { hp.set(mark.name, mark.hp); bar(mark.name) }
              if (mark.down) { const card = cards.get(mark.name); if (card) card.dataset.down = 'true' }
            }
          }
        }
        if (sum && time >= sum.end && !summed) { summed = true; sfx.settle() }
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    // A background tab gets no frames; the show must still end.
    const fallback = setTimeout(() => done.current(), total + linger + 1500)
    return () => { cancelAnimationFrame(frame); clearTimeout(fallback); window.removeEventListener('resize', measure) }
  }, [phase])

  const narrow = window.innerWidth <= 560
  // Each side sizes its own dice: a lone fighter's die gets the room a crowd would share. On a phone a side of three or
  // more stands in two columns and takes the wider half of the tray (fight-tray.css), so the round fits on the screen.
  const sizeFor = (crowd: number) => narrow ? crowd <= 1 ? 100 : crowd <= 2 ? 84 : 70 : crowd <= 2 ? 140 : crowd <= 4 ? 120 : 108
  const settled = phase !== 'roll'
  const side = (fighters: Fighter[], id: 'ours' | 'foe', size = sizeFor(fighters.length)) => <section className="fight-side" data-side={id} data-many={fighters.length >= 3 || undefined}>
    <h4>{id === 'foe' ? '敵方' : '我方'}</h4>
    <ul>{fighters.map((fighter, n) => {
      const vital = vitals[fighter.name]
      return <li key={fighter.name} className="fighter" data-name={fighter.name}>
        {id === 'ours' && faces[fighter.name] && <img className="fighter-face" src={faces[fighter.name]} alt=""/>}
        {id === 'foe' && looks?.[fighter.name] && <img className="fighter-face foe-face" data-boss={looks[fighter.name].boss || undefined} src={foeFace(looks[fighter.name].faction)} alt=""/>}
        <span className="fighter-name">{fighter.name}</span>
        {vital && <span className="fighter-hp"><i style={{ width: clamp01(vital.hp / vital.max) * 100 + '%' }}/></span>}
        {showDice && fighter.rolls.length > 0 && <div className="fighter-dice">{fighter.rolls.map((roll, i) => {
          const target = roll.label.split(' → ')[1]
          return <div key={i} data-tone={settled ? toneOf(roll, id) : 'rolling'}>
            <Die roll={roll} side={id} index={n + i} size={fighter.rolls.length > 1 ? Math.round(size * (narrow && fighters.length >= 3 ? .65 : .8)) : size} settled={settled} still={still}/>
            <strong>{settled ? roll.total === undefined ? roll.natural : roll.total + (roll.target === undefined ? '' : '／' + roll.target) : '…'}</strong>
            <span className="fighter-verdict">{settled ? verdict(roll) : '擲骰中'}</span>
            {target && <small>→ {target}</small>}
          </div>
        })}</div>}
      </li>
    })}</ul>
  </section>
  // The log announces the same result in words, so all of this is decoration to a screen reader.
  return <>
    <div ref={root} className="fight-tray" aria-hidden="true" data-scene={scene || undefined}
      style={scene ? { '--scene': 'url("' + sceneFor(scene) + '")' } as CSSProperties : undefined}
      onClick={() => phase === 'roll' ? setPhase('read') : done.current()}>
      {round && <p className="fight-round" aria-hidden="true">第 {round} 回合</p>}
      <div className="fight-sides" data-crowd={foes.length >= 3 && ours.length <= 2 ? 'foe' : ours.length >= 3 && foes.length <= 2 ? 'ours' : undefined}>{side(ours, 'ours')}{side(foes, 'foe')}</div>
      <p>{more > 0 && '另外還有 ' + more + ' 次擲骰，見紀錄 · '}點一下跳過</p>
    </div>
    {phase === 'strike' && <canvas ref={canvas} className="fight-fx" aria-hidden="true"/>}
  </>
}
