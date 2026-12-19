// Sound effects made on the spot with the Web Audio API (no sound files), and short vibrations on phones.
// Both can be switched off in 「動畫與語音」; the choice is kept in this browser.

type Wave = OscillatorType
let context: AudioContext | undefined
let master: GainNode | undefined
let noiseBuffer: AudioBuffer | undefined

const read = (key: string) => { try { return localStorage.getItem(key) !== 'off' } catch { return true } }
const write = (key: string, on: boolean) => { try { localStorage.setItem(key, on ? 'on' : 'off') } catch { /* Lasts for this visit only. */ } }
export const feel = { sound: read('tide-sfx'), buzz: read('tide-buzz') }
export function setSound(on: boolean) { feel.sound = on; write('tide-sfx', on); if (on) blip() }
export function setBuzz(on: boolean) { feel.buzz = on; write('tide-buzz', on); if (on) buzz(40) }

/** The audio graph, made on first use. A browser only lets it play after the page has been touched, which every action is. */
function audio() {
  if (!feel.sound || typeof AudioContext === 'undefined') return undefined
  if (!context) {
    context = new AudioContext()
    master = context.createGain()
    master.gain.value = .32
    // A gentle limiter so a pile of hits never clips.
    const limit = context.createDynamicsCompressor()
    limit.threshold.value = -14
    limit.ratio.value = 6
    master.connect(limit).connect(context.destination)
    noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (context.state === 'suspended') void context.resume()
  return context
}

/** One note: a wave that may slide in pitch, with a quick attack and an exponential fall. */
function tone(freq: number, length: number, { wave = 'sine' as Wave, volume = .5, slide, delay = 0, attack = .005 }: { wave?: Wave, volume?: number, slide?: number, delay?: number, attack?: number } = {}) {
  const ac = audio()
  if (!ac || !master) return
  const at = ac.currentTime + delay
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = wave
  osc.frequency.setValueAtTime(freq, at)
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), at + length)
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(volume, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(gain).connect(master)
  osc.start(at)
  osc.stop(at + length + .02)
}

/** A burst of filtered noise: whooshes, cuts, thuds and crowds. */
function noise(length: number, { volume = .5, freq = 1200, q = 1, kind = 'bandpass' as BiquadFilterType, sweep, delay = 0, attack = .004 }: { volume?: number, freq?: number, q?: number, kind?: BiquadFilterType, sweep?: number, delay?: number, attack?: number } = {}) {
  const ac = audio()
  if (!ac || !master || !noiseBuffer) return
  const at = ac.currentTime + delay
  const source = ac.createBufferSource()
  source.buffer = noiseBuffer
  const filter = ac.createBiquadFilter()
  filter.type = kind
  filter.frequency.setValueAtTime(freq, at)
  if (sweep) filter.frequency.exponentialRampToValueAtTime(sweep, at + length)
  filter.Q.value = q
  const gain = ac.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(volume, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  source.connect(filter).connect(gain).connect(master)
  source.start(at, Math.random() * .5)
  source.stop(at + length + .02)
}

/** A short vibration on phones that have it. */
export function buzz(pattern: number | number[]) {
  if (feel.buzz && 'vibrate' in navigator) try { navigator.vibrate(pattern) } catch { /* Not allowed here. */ }
}

const blip = () => tone(880, .08, { wave: 'triangle', volume: .3 })

/** What kind of blow it is, for its sound. */
export type BlowSound = 'blade' | 'blunt' | 'shot' | 'element' | 'beast' | 'mystic'

export const sfx = {
  /** The air moving as a blow is thrown. */
  swing(power: number) { noise(.18 + power * .06, { volume: .22, freq: 600, sweep: 2600, q: .8 }) },
  /** A big move gathering: a rising hum. */
  charge(power: number) { tone(110, .55 + power * .1, { wave: 'sawtooth', volume: .08, slide: 330, attack: .2 }); noise(.6, { volume: .06, freq: 300, sweep: 1800, q: 2, attack: .3 }) },
  /** A blow landing, heavier with power; a critical rings out, a finishing blow booms. */
  hit(family: BlowSound, power: number, crit = false, ko = false) {
    const weight = Math.min(1.6, power)
    if (family === 'blade') { noise(.12, { volume: .45, freq: 4200, q: 3, kind: 'highpass' }); tone(1800, .18, { wave: 'triangle', volume: .12, slide: 1200 }) }
    else if (family === 'shot') { noise(.16, { volume: .6, freq: 900, sweep: 200, kind: 'lowpass' }); tone(140, .12, { wave: 'square', volume: .12, slide: 60 }) }
    else if (family === 'element') { noise(.4 + weight * .1, { volume: .4, freq: 1500, sweep: 300, q: .7 }); tone(90, .3, { wave: 'sawtooth', volume: .1, slide: 45 }) }
    else if (family === 'mystic') { tone(660, .35, { wave: 'sine', volume: .18, slide: 1320 }); tone(990, .3, { wave: 'triangle', volume: .1, delay: .04 }) }
    else { noise(.14, { volume: .5, freq: 700, q: 1.2 }); tone(120 - weight * 20, .22, { wave: 'sine', volume: .55, slide: 45 }) }
    if (weight >= 1.35) tone(55, .4 * weight, { wave: 'sine', volume: .5, slide: 30 })
    if (crit) { tone(1568, .35, { wave: 'triangle', volume: .2, delay: .03 }); tone(2093, .4, { wave: 'sine', volume: .14, delay: .08 }) }
    if (ko) { tone(70, .9, { wave: 'sine', volume: .6, slide: 28, delay: .05 }); noise(.7, { volume: .3, freq: 400, sweep: 80, kind: 'lowpass', delay: .05 }) }
    buzz(ko ? [40, 30, 90] : crit ? [30, 20, 50] : weight >= 1.35 ? 35 : 18)
  },
  /** A swing that finds nothing: air, and a light step aside. */
  whiff() { noise(.22, { volume: .2, freq: 1800, sweep: 600, q: .7 }); noise(.08, { volume: .12, freq: 400, kind: 'lowpass', delay: .12 }) },
  /** A guard going up: a ringing clang. */
  guard() { tone(660, .35, { wave: 'triangle', volume: .16 }); tone(990, .3, { wave: 'sine', volume: .1, delay: .02 }); noise(.06, { volume: .2, freq: 3000, q: 4 }) },
  /** Conqueror's haki: a rising rumble, then a crack that shakes the room. */
  conqueror(atRelease: boolean) {
    if (!atRelease) { tone(45, 1.1, { wave: 'sawtooth', volume: .14, slide: 90, attack: .4 }); noise(1, { volume: .1, freq: 200, sweep: 900, attack: .5 }); return }
    tone(38, 1.4, { wave: 'sine', volume: .8, slide: 24 }); noise(.9, { volume: .45, freq: 900, sweep: 90, kind: 'lowpass' }); noise(.15, { volume: .4, freq: 4000, q: 2 })
    buzz([80, 40, 120])
  },
  /** Bandaging: a soft rising chime. */
  heal() { ;[784, 988, 1318].forEach((f, i) => tone(f, .4, { wave: 'sine', volume: .12, delay: i * .08 })) },
  /** Water thrown, or a dial's thump. */
  splashWater() { noise(.5, { volume: .3, freq: 1200, sweep: 400, q: .6 }) },
  dial() { tone(70, .35, { wave: 'sine', volume: .5, slide: 40 }); noise(.2, { volume: .3, freq: 500, kind: 'lowpass' }) },
  /** A boss turning: a low ominous swell. */
  turn() { ;[73, 110, 147].forEach((f, i) => tone(f, 1.6, { wave: 'sawtooth', volume: .07, attack: .3, delay: i * .05 })); tone(55, 1.4, { wave: 'sine', volume: .45, slide: 40, attack: .2 }) },
  /** Someone speaks. */
  talk() { tone(520, .06, { wave: 'square', volume: .05 }); tone(620, .06, { wave: 'square', volume: .05, delay: .08 }) },
  /** Smoke and running feet. */
  smoke() { noise(1.1, { volume: .25, freq: 600, sweep: 1400, attack: .2 }) },
  /** Being hit: a dull thump. */
  hurt() { tone(90, .2, { wave: 'sine', volume: .4, slide: 50 }); buzz(30) },
  /** Dice rattling, and the clack as they settle. */
  roll() { for (let i = 0; i < 6; i++) noise(.04, { volume: .18, freq: 2500 + Math.random() * 2000, q: 4, delay: i * .07 + Math.random() * .03 }) },
  settle() { noise(.05, { volume: .3, freq: 1800, q: 5 }); tone(320, .06, { wave: 'triangle', volume: .12 }) },
  /** Coins: more for more money; a falling pair when money goes. */
  coins(gain: boolean, size = 1) {
    if (!gain) { tone(660, .08, { wave: 'square', volume: .06 }); tone(440, .12, { wave: 'square', volume: .06, delay: .07 }); return }
    const n = Math.min(5, 1 + Math.round(size))
    for (let i = 0; i < n; i++) { tone(1318, .09, { wave: 'square', volume: .07, delay: i * .07 }); tone(1975, .16, { wave: 'square', volume: .06, delay: i * .07 + .05 }) }
  },
  /** Something new in the bag. */
  item() { tone(784, .1, { wave: 'triangle', volume: .2 }); tone(1175, .16, { wave: 'triangle', volume: .18, delay: .08 }) },
  /** XP ticking in. */
  xp() { tone(1046, .06, { wave: 'sine', volume: .12 }); tone(1318, .08, { wave: 'sine', volume: .1, delay: .05 }) },
  /** A level gained: a bright rising arpeggio and a held chord. */
  level() {
    ;[523, 659, 784, 1046].forEach((f, i) => tone(f, .22, { wave: 'triangle', volume: .22, delay: i * .09 }))
    ;[523, 659, 784].forEach(f => tone(f * 2, .9, { wave: 'sine', volume: .1, delay: .38, attack: .03 }))
    buzz([20, 40, 20, 40, 60])
  },
  /** A fight won: a short fanfare. */
  victory() {
    ;[[392, 0], [392, .12], [392, .24], [523, .36], [659, .6], [784, .78]].forEach(([f, d], i) => tone(f, i > 3 ? .5 : .14, { wave: 'square', volume: .09, delay: d }))
    tone(196, 1.1, { wave: 'triangle', volume: .16, delay: .36 })
  },
  /** A fight lost: a falling minor line. */
  defeat() { ;[392, 349, 311, 262].forEach((f, i) => tone(f, .35, { wave: 'triangle', volume: .16, delay: i * .22 })) },
  /** The wanted poster: paper, then a heavy stamp. */
  poster() { noise(.35, { volume: .2, freq: 3000, q: .5, kind: 'highpass' }); tone(80, .5, { wave: 'sine', volume: .7, slide: 35, delay: .9 }); noise(.2, { volume: .45, freq: 500, kind: 'lowpass', delay: .9 }); buzz([0, 900, 70]) },
  /** Making land: a ship's horn over a soft swell. */
  island() { tone(147, 1.1, { wave: 'sawtooth', volume: .08, attack: .15 }); tone(220, 1.1, { wave: 'sawtooth', volume: .06, attack: .15 }); noise(1.6, { volume: .12, freq: 400, sweep: 900, kind: 'lowpass', attack: .5 }) },
  /** A new companion: a warm chime. */
  join() { ;[659, 784, 988, 1318].forEach((f, i) => tone(f, .5, { wave: 'sine', volume: .16, delay: i * .11, attack: .01 })) },
  /** A chapter or a sea behind the party: a held, broad chord. */
  milestone() { ;[262, 330, 392, 523].forEach((f, i) => tone(f, 1.4, { wave: 'triangle', volume: .12, delay: i * .05, attack: .06 })); tone(65, 1.2, { wave: 'sine', volume: .4, slide: 55 }) },
}
