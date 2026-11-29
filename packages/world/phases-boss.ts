// Boss phases: when a story boss (or a guard crew's captain) falls to half and then a quarter of its HP, the fight turns.
// The story's big names turn the way they do in the story (Lucci's leopard form, Doflamingo's Birdcage, Katakuri's
// future sight, Kaido's dragon); everyone else rallies, then makes a last stand. Numbers change; the line says how.
import type { NpcId } from '../shared/protocol.ts'
import type { Foe } from './foes.ts'

export type BossPhase = {
  /** HP share at or below which it starts (0.5 = half). */
  at: number
  /** What everyone sees, with {name} for the boss. */
  text: string
  /** Added to the boss's numbers. `heal` restores that share of its HP; `call` brings these people into the fight. */
  def?: number, attack?: number, bonus?: number, armor?: number, strikes?: number, heal?: number, call?: string[], haki?: true
}

const phase = (at: number, text: string, change: Omit<BossPhase, 'at' | 'text'>): BossPhase => ({ at, text, ...change })

export const bossPhases: Partial<Record<NpcId, BossPhase[]>> = {
  buggy: [phase(.5, '{name}放聲大笑，身體分成好幾塊在空中亂飛：「巴其分屍術！」，刀子從四面八方飛來。', { def: 2, strikes: 1 })],
  klahadore: [phase(.5, '{name}推了推眼鏡，雙手的貓爪刀閃著寒光：「杓死！」身影快得只剩殘影。', { def: 2, attack: 2, strikes: 1 })],
  wapol: [phase(.5, '{name}張開大嘴，把身邊的砲台整個吞了下去：「巴庫巴庫——大砲人間！」手臂變成了一門大砲。', { bonus: 3, attack: 2 }),
    phase(.25, '{name}把手下也吞了下去，身體腫成一座鐵皮城堡：「我才是這個國家的國王！」', { def: 2, strikes: 1 })],
  krieg: [phase(.5, '{name}拉開披風，渾身的武器全部亮了出來，毒氣彈的引線嘶嘶作響。', { bonus: 3, armor: 1 }),
    phase(.25, '{name}戴上防毒面具：「MH5！」毒霧籠罩了整個戰場。', { bonus: 2, strikes: 1 })],
  arlong: [phase(.5, '{name}的牙齒斷了又長回來，他拔出鋸齒長刀：「鯊・齒！」整個人化成旋轉的利刃。', { bonus: 3, attack: 2 }),
    phase(.25, '{name}暴怒得眼睛充血，連地板都被他咬碎：「下等種族也敢跟我作對！」', { strikes: 1 })],
  crocodile: [phase(.5, '{name}的金鉤閃出毒光：「我真正的武器，是這把毒鉤。」', { bonus: 4 }),
    phase(.25, '{name}捲起一陣巨大的沙暴：「沙漠寶刀！」', { strikes: 1, attack: 2 })],
  enel: [phase(.5, '{name}背後的雷鼓一起響起：「萬雷——二億伏特！」整個人變成了雷神。', { bonus: 5, attack: 2 }),
    phase(.25, '{name}飛上天空，雲層裡傳出轟鳴：「神之審判！」', { strikes: 1 })],
  lucci: [phase(.5, '{name}的身體鼓脹開來，變成巨大的豹人型：「這才是動物系真正的力量。」', { def: 3, attack: 3, bonus: 3 }),
    phase(.25, '{name}擺出六王槍的架勢：「六式奧義——」', { bonus: 6 })],
  moria: [phase(.5, '{name}把上千道影子塞進自己的身體，膨脹成怪物：「影子集合體！」', { heal: .25, bonus: 4, attack: 2 })],
  magellan: [phase(.5, '{name}全身流出劇毒：「毒龍！」紫色的毒液化成巨龍撲來。', { bonus: 5, strikes: 1 })],
  hody: [phase(.5, '{name}一口吞下一整把能量鋼：「我是最強的魚人！」肌肉暴漲，眼睛充血。', { attack: 3, bonus: 4, heal: .15 })],
  caesar: [phase(.5, '{name}的身體化成毒氣：「Shinokuni！」整片地區被致命的毒霧吞沒。', { bonus: 4, strikes: 1 })],
  doflamingo: [phase(.5, '{name}的笑聲迴盪在島上，天空落下無數絲線：「鳥籠！」線網正在一點一點收緊。', { bonus: 4, attack: 2, haki: true }),
    phase(.25, '{name}的能力覺醒，連地面都化成了絲線：「神誅殺！」', { strikes: 1, bonus: 3 })],
  jack: [phase(.5, '{name}化成巨大的猛瑪象，長牙掃倒了一整排樹：「我是旱災傑克！」', { def: 2, bonus: 5 })],
  katakuri: [phase(.5, '{name}解開圍巾，見聞色看穿了未來：「我已經看見你們下一步要做什麼了。」', { def: 4, attack: 2 }),
    phase(.25, '{name}覺醒了年糕果實，四周的一切都化成年糕：「斬切餅！」', { bonus: 5, strikes: 1 })],
  bigMom: [phase(.5, '{name}召喚出太陽普羅米修斯與雷雲宙斯：「生命還是死亡！」', { bonus: 6, strikes: 1, haki: true }),
    phase(.25, '{name}的眼睛發紅，暴食的饑餓讓她失去理智，連雲都在咆哮。', { attack: 3, bonus: 4 })],
  kaido: [phase(.5, '{name}化成一條巨大的青龍，龍息從天而降：「熱息！」', { def: 3, bonus: 6, haki: true }),
    phase(.25, '{name}變成人獸型，舉起八齋戒：「雷鳴八卦！」', { attack: 3, bonus: 6, strikes: 1 })],
  king: [phase(.5, '{name}脫下面具，翅膀燃起火焰：「月之民的力量。」', { def: 3, bonus: 4 })],
  queen: [phase(.5, '{name}化成腕龍，機械手臂裡射出病毒彈：「冰鬼病毒！」', { bonus: 5, strikes: 1 })],
  whitebeard: [phase(.5, '{name}一拳打碎了空氣，海嘯從兩側立了起來：「這個世界……要被我震碎了！」', { bonus: 8, haki: true }),
    phase(.25, '{name}渾身是傷依然屹立不倒，叢雲切揮出震動：「我的兒子們，不准倒下！」', { strikes: 2 })],
  akainu: [phase(.5, '{name}全身化成岩漿：「大噴火！」燃燒的拳頭如雨落下。', { bonus: 7, strikes: 1 })],
  kizaru: [phase(.5, '{name}化成光：「八尺瓊勾玉。」無數光彈從天上灑落。', { strikes: 2, bonus: 3 })],
  aokiji: [phase(.5, '{name}把整片海灣凍成冰原：「冰河時代。」', { def: 3, attack: 3 })],
  teach: [phase(.5, '{name}張開黑暗：「闇穴道！」連光都被吞了進去，惡魔果實的能力全都失效。', { bonus: 6, heal: .1 })],
}

/** Everyone else who fights as a boss: rallies at half, makes a last stand at a quarter. */
export const genericPhases: BossPhase[] = [
  phase(.5, '{name}喘著氣抹掉嘴角的血，眼神變了：「別以為這樣就贏了！」', { attack: 1, bonus: 2 }),
  phase(.25, '{name}豁出了一切，背水一戰！', { attack: 1, bonus: 2 }),
]

/** The phases a foe has: its own if the story gives it some, the common ones for bosses and guard captains, none for the rest. */
export function phasesOf(foe: Pick<Foe, 'npc' | 'tier' | 'id'>): BossPhase[] {
  if (foe.npc && bossPhases[foe.npc]) return bossPhases[foe.npc]!
  return (foe.npc && foe.tier >= 4) || foe.id === 'gate:captain' ? genericPhases : []
}
