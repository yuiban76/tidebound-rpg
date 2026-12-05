import { locations, npcs, shipModels } from '../shared/protocol.ts'
import type { Intent, IslandId, LocationId, NpcId, ShipModel, ShipPart, Weapon } from '../shared/protocol.ts'
import { goods, landmarks, meals, paths, people, shops, traderOffer } from './village.ts'
import { isTrader } from './traders.ts'
import { brokers, marineOffices, specialByLabel, specials, traderSpecials } from './market.ts'
import type { Good } from './village.ts'
import { islandAt, islands, islandStories } from './sea.ts'
import { beli } from './scale.ts'
import { models } from './ships.ts'
import { wildPlaces } from './skills.ts'
import { warGoals } from './war.ts'
import { sagaGoals } from './water7.ts'

const locationNames: Record<string, LocationId> = {
  ...Object.fromEntries(Object.entries(locations).map(([id, name]) => [name, id as LocationId])),
  廣場: 'square', 村子廣場: 'square', 風車村: 'square',
  酒館: 'tavern', 酒吧: 'tavern', 瑪琪諾的店: 'tavern', 瑪琪諾的酒吧: 'tavern', 瑪琪諾的酒館: 'tavern',
  碼頭: 'dock', 港口: 'dock', 港邊: 'dock', 風車村碼頭: 'dock',
  小路: 'road', 村道: 'road', 村外: 'road',
  科爾波山: 'hill', 山道: 'hill', 山徑: 'hill', 山上: 'hill',
  哥亞王國: 'goa', 哥亞: 'goa', 王國: 'goa', 城下町: 'goa',
  海軍基地: 'marineBase', 基地: 'marineBase', 第153分部: 'marineBase', 基地廣場: 'marineBase', 刑場: 'marineBase',
  寵物店廢墟: 'petShop', 鐵匠鋪: 'square', 鐵匠: 'square',
}
/** Generic words that mean "the one on this island", resolved against the speaker's current island. */
const portOf = Object.fromEntries(Object.entries(islands).map(([id, island]) => [id, island.port])) as Record<IslandId, LocationId>
const localAliases: Record<string, Partial<Record<IslandId, LocationId>>> = {
  港口: portOf, 碼頭: portOf, 港邊: portOf, 船邊: portOf,
  大街: { shells: 'shellsTown', orange: 'orangeStreet', loguetown: 'logueStreet' },
  鎮上: { shells: 'shellsTown', orange: 'orangeStreet', loguetown: 'logueStreet', whiskyPeak: 'whiskyTown', jaya: 'mockTown' },
  處刑台: { loguetown: 'logueSquare', marineford: 'scaffold' }, 廣場: { loguetown: 'logueSquare', marineford: 'oris' },
  第一層: { impelDown: 'impelLevel1' }, 第二層: { impelDown: 'impelLevel2' }, 第三層: { impelDown: 'impelLevel3' },
  第四層: { impelDown: 'impelLevel4' }, 第五層: { impelDown: 'impelLevel5' }, 第六層: { impelDown: 'impelLevel6' },
  海灘: { skypiea: 'angelBeach' }, 墓園: { thrillerBark: 'graveyard' }, 墓地: { whiskyPeak: 'cactusGraves', thrillerBark: 'graveyard' },
  森林: { amazonLily: 'amazonForest', thrillerBark: 'thrillerForest', jaya: 'jayaForest', littleGarden: 'gardenJungle', skypiea: 'upperYard' },
  叢林: { littleGarden: 'gardenJungle', jaya: 'jayaForest' },
  餐館: { shells: 'shellsDiner' }, 酒館: { orange: 'buggyBar', sabaody: 'shakkyBar' }, 酒吧: { orange: 'buggyBar', sabaody: 'shakkyBar' },
  避難所: { orange: 'orangeShelter' }, 斜坡: { syrup: 'syrupSlope' }, 山丘: { syrup: 'syrupHill' }, 小山丘: { syrup: 'syrupHill' },
  甲板: { baratie: 'baratieDeck' }, 船長室: { baratie: 'baratieOffice' }, 大廳: { baratie: 'baratieHall' }, 廚房: { baratie: 'baratieKitchen' },
  橘子園: { cocoyasi: 'bellemereGrove' }, 海軍基地: { loguetown: 'logueBase', cocoyasi: 'marine16', shells: 'marineBase' },
  基地: { loguetown: 'logueBase', cocoyasi: 'marine16', shells: 'marineBase' },
  燈塔: { twinCape: 'capeLighthouse' }, 峭壁: { twinCape: 'redLineCliff' }, 紅土大陸: { twinCape: 'redLineCliff' },
  火山: { littleGarden: 'gardenVolcano' }, 山壁: { drum: 'drumCliff' }, 城堡: { drum: 'drumCastle' },
  王宮: { alabasta: 'alubarna' }, 綠洲: { alabasta: 'yuba' }, 賭場: { alabasta: 'rainbase' },
  車站: { water7: 'blueStation' }, 船塢: { water7: 'galleyLa' }, 宅邸: { water7: 'iceburgMansion', syrup: 'kayaMansion', thrillerBark: 'moriaMansion' },
  前院: { eniesLobby: 'eniesFront' }, 法院: { eniesLobby: 'courthouse' }, 研究室: { thrillerBark: 'hogbackLab' },
  遊樂園: { sabaody: 'sabaodyPark' }, 拍賣所: { sabaody: 'auctionHouse' }, 村子: { amazonLily: 'kujaVillage', syrup: 'syrupVillage', cocoyasi: 'cocoyasiVillage' },
  競技場: { amazonLily: 'kujaArena' }, 包圍牆: { marineford: 'mfWall' }, 要塞: { marineford: 'hqFortress' },
}
const weaponWords: Record<string, Weapon> = {
  普通武士刀: 'sword', 武士刀: 'sword', 刀: 'sword', 普通長槍: 'spear', 長槍: 'spear', 普通火槍: 'musket', 火槍: 'musket',
  腿技: 'kick', 踢技: 'kick', 腳: 'kick', 彈弓: 'sling', 鐵棍: 'staff', 棍棒: 'staff', 棍子: 'staff', 大斧: 'heavy', 斧頭: 'heavy', 重武器: 'heavy', 長弓: 'bow', 弓: 'bow', 弓箭: 'bow',
  徒手: 'fist', 空手: 'fist', 拳頭: 'fist',
}
const npcByName = Object.fromEntries(Object.entries(npcs).map(([id, name]) => [name, id])) as Record<string, NpcId>
const npcNames = Object.values(npcs).join('|')
const namedNpc = new RegExp('^(?:問|請問)?(' + npcNames + ')[，,：:\\s]*([\\s\\S]*)$')
const talkWithNpc = new RegExp('^(?:找|問|拜訪|跟|和|向)(' + npcNames + ')(?:$|聊|講|問|詢問|打招呼|交談|說話|談話|談|關於|有沒有|是不是|[，,：「])')
const islandByName = Object.fromEntries(Object.entries(islands).map(([id, island]) => [island.name, id])) as Record<string, IslandId>
const routeName = Object.keys(islandByName).join('|')
const voteForRoute = new RegExp('^選擇航線[：:]?\\s*(' + routeName + ')(?:\\s*[（(]?(穩健|快航)[）)]?)?$')
const departFor = new RegExp('^(?:(?:出海|出航|啟航)(?:去|前往|到)?|前往|去|返航(?:回|到)?|回到?|返回)\\s*(' + routeName + ')$')
const normalizeQuestion = (input: string) => input.trim().replace(/[什甚][麼么]/g, '什麼')

export function sceneQuestion(input: string): 'guide' | 'location' | undefined {
  const text = normalizeQuestion(input)
    .replace(/^請問(?:一下)?[\s，,：:]*/, '')
    .replace(/[?？。!！]+$/, '')
    .replace(/[呢嗎呀啊吧]$/, '')
    .trim()
  const topic = text.replace(/^(?:(?:我們?|大家|目前|現在|接下來|下一步|先|還|在?[這这][裡里邊边]|在?附近)[\s，,]*)+/, '')
  // Task-specific questions like 「去哪買船」 belong in conversation.
  if (/^(?:能|可以|該|應該|要)?去(?:哪[裡里邊边兒儿]?|什麼地方)$/.test(topic) ||
      /^(?:(?:能|可以)做(?:些|點)?什麼|要?怎麼(?:玩|走)|有(?:誰|什麼(?:可以做)?|哪些(?:人|地方(?:可以去|能去)?))|看看(?:附近|四周)|查看附近)$/.test(topic))
    return 'guide'
  if (/^(?:請問)?(?:(?:我(?:們|人)?(?:現在|目前)?|現在|目前)?在(?:哪[裡里]?|什麼地方)|(?:我(?:的)?|現在|目前)?位置)[?？。!！\s]*$/.test(text))
    return 'location'
}

export function routeBetween(from: LocationId, to: LocationId, hillClosed = false): LocationId[] {
  const queue: LocationId[][] = [[from]]
  const visited = new Set<LocationId>([from])
  for (const route of queue) {
    const place = route.at(-1)!
    if (place === to) return route
    for (const next of paths[place]) {
      if (visited.has(next) || (hillClosed && next === 'hill')) continue
      visited.add(next)
      queue.push([...route, next])
    }
  }
  return []
}

export function directions(place: LocationId, { hillClosed = false, inCombat = false, down = false, present = undefined as NpcId[] | undefined, role = (id: NpcId) => people[id].role } = {}) {
  const nearby = paths[place].filter(id => !hillClosed || id !== 'hill')
  const local = present ?? Object.keys(people).filter(id => people[id as NpcId].place === place) as NpcId[]
  if (down) return { text: '你倒在' + locations[place] + '。可以原地「睡覺」恢復，或請同伴用繃帶包紮。', suggestions: place === 'hill' ? [] : ['睡覺'] }
  if (inCombat) return {
    text: '你在' + locations[place] + '的戰鬥中。可以攻擊、防守、撤退或交涉。',
    suggestions: ['防守', '撤退'],
  }
  const wares = (Object.keys(goods) as Good[]).filter(id => goods[id].shop === place)
  const text = [
    '你在' + locations[place] + '。',
    ...nearby.map(id => '可以去' + locations[id] + '，' + landmarks[id] + '。'),
    ...local.map(id => '這裡有' + npcs[id] + '（' + role(id) + '），可以找對方交談。'),
    ...(place === 'tavern' ? ['酒吧有烤麵包 ' + beli(meals.bread.price) + '、燉肉飯 ' + beli(meals.rice.price) + '。'] : []),
    ...(wares.length ? [shops[place] + '販售' + wares.map(id => goods[id].label + ' ' + beli(goods[id].price)).join('、') + '。'] : []),
    ...local.filter(isTrader).map(id => npcs[id] + '販售' + traderOffer +
      (traderSpecials[id].length ? '；特產：' + traderSpecials[id].map(ware => specials[ware].label + ' ' + beli(specials[ware].price)).join('、') : '') +
      '。輸入「買普通武士刀」這類指令就能購買，「賣掉某樣東西」用半價收購。'),
    ...local.filter(id => brokers[id]).map(id => npcs[id] + '私下收購賞金單（' + Math.round(brokers[id]! * 100) + '%），輸入「兌換賞金單」。'),
    ...(marineOffices.includes(place) ? ['這裡的海軍會兌換賞金單，付全額，但不付給有懸賞金的人。'] : []),
    ...(hillClosed && place === 'road' ? ['山道目前有正在結算的遭遇。'] : []),
    ...(wildPlaces.includes(place) ? ['這裡可以「採集」草藥和木料（每天一次）。'] : []),
  ].join('\n')
  const suggestions = [
    ...nearby.map(id => '前往' + locations[id]),
    ...local.map(id => '找' + npcs[id] + '聊聊'),
    ...(place === 'tavern' ? ['點烤麵包'] : place === 'hill' ? ['查看山道上的痕跡'] : []),
    ...(place === 'goa' ? ['買普通武士刀', '買普通火槍', '強化武器'] : []),
    ...(place === 'square' ? ['買傷藥', '強化武器'] : []),
    ...(wildPlaces.includes(place) ? ['採集'] : []),
  ]
  return { text, suggestions }
}

export function dialogueQuestion(input: string) {
  const text = normalizeQuestion(input)
  if (/^(?:我們?)?(?:想要|想|要|打算|先)?\s*(?:觀察|查看|察看|檢查|調查|搜索|打量|眺望|看向|試著)/.test(text)) return false
  return /^(?:請問|說明|說說|告訴我|想請教|我想知道|能否告訴我|能不能告訴我)|(?:是誰|有誰|誰在|載了誰|哪些人|什麼|怎麼|怎樣|如何|為什麼|為何|多少|幾個人|在哪|去哪|哪[裡里邊边兒儿]買|有賣|嗎[？?。]*$)|[？?]$/.test(text)
}

export function asksAboutBoatCrew(text: string) {
  return dialogueQuestion(text) && /小艇|船/.test(text) && /誰|人員|乘客|船員|搭乘|哪些人|幾人|幾個人|多少人/.test(text)
}

export function asksAboutShipPurchase(input: string) {
  return dialogueQuestion(input) &&
    /(?:[買买賣卖]|[購购][買买置]|出售)(?:一?[艘條条])?(?:小艇|帆船|船[隻只]?)(?![上票員员長长])|(?:小艇|帆船|船[隻只]?)(?![上票員员長长]).{0,5}(?:哪[裡里邊边兒儿]?)?[買买賣卖]/.test(input)
}

/** The NPC a line turns to on purpose (「問可雅…」「跟可雅說」「可雅，…」); merely naming someone does not count. */
export function addressedNpc(input: string): NpcId | undefined {
  const text = input.trim()
  const vocative = new RegExp('^(' + npcNames + ')\s*[，,：:]').exec(text)
  return talkIntent(text)?.npc ?? (vocative ? npcByName[vocative[1]] : undefined)
}

function talkIntent(text: string) {
  const namedQuestion = namedNpc.exec(text)
  if (namedQuestion && (!namedQuestion[2].trim() || dialogueQuestion(namedQuestion[2])))
    return { kind: 'talk', npc: npcByName[namedQuestion[1]] } as const
  const talk = talkWithNpc.exec(text)
  if (talk) return { kind: 'talk', npc: npcByName[talk[1]] } as const
}

const inviteWords = '(?:加入|入夥|入伙|入團|同行|跟(?:著)?(?:我們?|我)(?:走|一起|出海|航行|冒險)|當(?:我(?:們)?的)?(?:夥伴|同伴|船員|隊友)|成為(?:我(?:們)?的)?(?:夥伴|同伴|船員|隊友)|一起(?:出海|冒險|航行|走))'
const askingAbout = /為什麼|為何|怎麼|什麼|誰|哪[裡里]|多少|是不是|有沒有|是否|曾經|以前|之前|了嗎|了沒/
const inviteNpc = new RegExp('(' + npcNames + ')')
const leaveWords = '(?:離隊|離開(?:隊伍|船團|海賊團|我們|這裡)?|退出(?:隊伍|船團|海賊團)?|下船|留在這裡|留下來?|不用跟(?:著)?(?:我們?|我)?了?)'

/** Someone is being invited to join the crew: 「叫騙人布加入我的海賊團」「邀請索隆入夥」「騙人布要不要跟我們走」. */
export function recruitRequest(input: string): NpcId | undefined {
  const text = input.trim().replace(/[。！!?？，,]+/g, ' ')
  if (askingAbout.test(text) && !/要不要|願不願意|想不想|肯不肯/.test(text)) return undefined
  const named = inviteNpc.exec(text)
  if (!named) return undefined
  const after = text.slice(named.index + named[1].length)
  // 「招募香吉士」 is already an invitation; otherwise the line must say what they are being invited to do.
  const bare = !after.trim() && /^(?:邀請|招募|拉攏|邀)$/.test(text.slice(0, named.index).trim())
  if (!bare && !new RegExp(inviteWords).test(after)) return undefined
  if (/^(?:問|請問|向|跟|和)/.test(text)) return undefined
  return npcByName[named[1]]
}

/** A companion is handed to another player: 「把騙人布交給娜美」「騙人布改跟娜美」. */
export function handoverRequest(input: string): { npc: NpcId, to: string } | undefined {
  const text = input.trim().replace(/[。！!?？，,]+/g, ' ').trim()
  const given = new RegExp('^(?:把|將|請)?\\s*(' + npcNames + ')\\s*(?:轉交給|交給|轉給|託付給|改跟(?:著)?|改由)\\s*(.+?)\\s*(?:帶著?|照顧|負責|帶領|行動)?$').exec(text)
  if (!given) return undefined
  return { npc: npcByName[given[1]], to: given[2].trim() }
}

/** Someone in the party is being asked to leave: 「請騙人布離隊」「索隆下船」. */
export function dismissRequest(input: string): NpcId | undefined {
  const text = input.trim().replace(/[。！!?？，,]+/g, ' ')
  const named = inviteNpc.exec(text)
  if (!named || askingAbout.test(text)) return undefined
  const rest = text.slice(named.index + named[1].length).trim()
  if (new RegExp('^(?:先|可以|要)?' + leaveWords + '(?:吧|了)?$').test(rest) || /^(?:不要|別|不用)?(?:再)?跟(?:著)?(?:我們?|我)了$/.test(rest)) return npcByName[named[1]]
}

const shipWords = '(?:我們的|我們這艘|這艘|咱們的|我的)?(?:主船|船隻|帆船|船)'
const partWords: Record<string, ShipPart> = {
  裝甲: 'armor', 船體: 'armor', 船身: 'armor', 船殼: 'armor', 船帆: 'sail', 帆: 'sail', 風帆: 'sail', 船砲: 'cannon', 大砲: 'cannon', 砲: 'cannon', 船炮: 'cannon', 大炮: 'cannon',
  瞭望台: 'lookout', 瞭望: 'lookout', 船室: 'cabin', 船艙房間: 'cabin', 房間: 'cabin',
}
const modelWords = Object.fromEntries(shipModels.flatMap(id => [[models[id].label, id]])) as Record<string, ShipModel>

/** Orders about the ship herself: 「替船取名 黎明號」「升級船帆」「換成卡拉維爾帆船」「把繃帶放進船艙」. */
function shipIntent(text: string): Intent | undefined {
  const named = new RegExp('^(?:替|幫|給|為|把|將)?' + shipWords + '(?:的名字)?(?:取名字|取名|取個名字|命名|改名|改叫|取做|叫做|就叫|叫)(?:為|做|成|叫做|叫)?[:：\\s]*(.+)$').exec(text) ??
    /^(?:船名|船的名字)(?:就)?(?:改成|改為|叫做|叫|是|用)[:：\s]*(.+)$/.exec(text)
  if (new RegExp('^(?:替|幫|給|為)?' + shipWords + '(?:取名字|取名|取個名字|命名|改名)$').test(text)) return { kind: 'ship', order: 'name' }
  const name = named?.[1].trim().replace(/^[「『"“]+|[」』"”]+$/g, '').trim()
  if (name && !/^(?:什麼|甚麼|啥|哪)|(?:嗎|呢|吧)$/.test(name)) return { kind: 'ship', order: 'name', name: [...name].slice(0, 24).join('') }
  if (/^(?:替船|幫船|給船|把船)?(?:鍍膜|鍍上膜|做鍍膜|上鍍膜)$/.test(text)) return { kind: 'ship', order: 'coat' }
  const upgraded = /^(?:升級|強化|加裝|改裝|加強|安裝|裝上)(?:我們的|船的|這艘船的|船上的)?(.+)$/.exec(text)
  if (upgraded && Object.hasOwn(partWords, upgraded[1].trim())) return { kind: 'ship', order: 'upgrade', part: partWords[upgraded[1].trim()] }
  if (/^(?:升級|強化|改裝|改造)(?:我們的|這艘)?(?:主船|船隻|帆船|船)$/.test(text)) return { kind: 'ship', order: 'upgrade' }
  const refit = /^(?:換成|換船|換一艘|改買|買|購買|買一艘|訂造|打造)(?:一艘)?\s*(.+)$/.exec(text)
  if (refit && Object.hasOwn(modelWords, refit[1].trim()) && modelWords[refit[1].trim()] !== 'boat') return { kind: 'ship', order: 'refit', model: modelWords[refit[1].trim()] }
  if (/^(?:換船|換大船|買大船|買新船|換一艘船|換新船)$/.test(text)) return { kind: 'ship', order: 'refit' }
  const spot = '(?:船艙|船上|船上的金庫|船的金庫|金庫|船艙裡|船上的船艙|貨艙)'
  const money = (digits: string) => Number(digits.replaceAll(',', ''))
  const saved = new RegExp('^(?:把|將)?\\s*([\\d,]+)\\s*貝里\\s*(?:放進|放到|放在|存進|存到|收進|存入)' + spot + '(?:裡)?$').exec(text) ?? /^存\s*([\d,]+)\s*貝里(?:到|進)?(?:船上|金庫|船上的金庫|船上金庫)?$/.exec(text)
  if (saved && money(saved[1]) > 0) return { kind: 'ship', order: 'store', money: money(saved[1]) }
  const drawn = new RegExp('^從' + spot + '(?:裡)?(?:拿出|拿|取出|領出|提出|拿走)\\s*([\\d,]+)\\s*貝里$').exec(text)
  if (drawn && money(drawn[1]) > 0) return { kind: 'ship', order: 'take', money: money(drawn[1]) }
  const amount = '(?:(\\d+)\\s*(?:個|份|把|捲|發|件|本|瓶|張|塊)?\\s*)?'
  const stored = new RegExp('^(?:把|將)\\s*' + amount + '(.+?)\\s*(?:放進|放到|放在|存進|收進|搬進|搬到)' + spot + '(?:裡)?$').exec(text)
  if (stored) return { kind: 'ship', order: 'store', item: stored[2].trim(), ...(stored[1] && { count: Math.min(99, Math.max(1, Number(stored[1]))) }) }
  const taken = new RegExp('^從' + spot + '(?:裡)?(?:拿出|拿|取出|搬出|拿走)\\s*' + amount + '(.+)$').exec(text)
  if (taken) return { kind: 'ship', order: 'take', item: taken[2].trim(), ...(taken[1] && { count: Math.min(99, Math.max(1, Number(taken[1]))) }) }
  const fired = /^(?:開砲|開炮|砲擊|炮擊|用船砲攻擊|用大砲攻擊|用船砲打|對)\s*(.*?)(?:開砲|開炮)?$/.exec(text)
  if (fired && /開砲|開炮|砲擊|炮擊|船砲|大砲/.test(text)) return { kind: 'cannon', ...(fired[1].trim() && { target: fired[1].trim() }) }
}

function seaIntent(text: string): Intent | undefined {
  if (/^(?:買|購買)(?:一艘)?(?:船|小艇|帆船|小帆船)$/.test(text)) return { kind: 'sail', order: 'buy' }
  if (/^買(?:一份)?木料$/.test(text)) return { kind: 'sail', order: 'materials' }
  if (/^(?:修船|維修船隻|修理(?:小)?帆船)$/.test(text)) return { kind: 'sail', order: 'repair' }
  if (/^準備出航$/.test(text)) return { kind: 'sail', order: 'ready' }
  if (/^取消出航準備$/.test(text)) return { kind: 'sail', order: 'unready' }
  const vote = voteForRoute.exec(text)
  if (vote) return { kind: 'sail', order: 'vote', destination: islandByName[vote[1]], pace: vote[2] === '快航' ? 'fast' : 'steady' }
  const depart = departFor.exec(text)
  if (depart) return { kind: 'sail', order: 'depart', destination: islandByName[depart[1]] }
  if (text === '返航') return { kind: 'sail', order: 'depart', destination: 'wind' }
  if (/^(?:出海|出航|啟航|開船)$/.test(text)) return { kind: 'sail', order: 'depart' }
}


/**
 * 「買 N 單位 名稱」, 「買 名稱 N 單位」, 「買 名稱 x N」 or 「買 名稱 N」: groups 1/3/4/5 hold the count, group 2 the name.
 * Counts are digits or Chinese numerals; units are the measure words people put after them (個、捲、發、瓶…).
 */
const buying = /^(?:買|購買)\s*([一兩二三四五六七八九十百\d]+)?\s*(?:個|份|捲|把|瓶|罐|支|只|包|發|盒|組|顆|塊|件|袋|箱)?\s*(.+?)\s*(?:[x×*＊]\s*(\d+)|([一兩二三四五六七八九十百\d]+)\s*(?:個|份|捲|把|瓶|罐|支|只|包|發|盒|組|顆|塊|件|袋|箱)|\s(\d+))?$/
/** A count as people write it: digits, or Chinese up to the hundreds (「十二」 12, 「兩」 2, 「二十五」 25). */
export function countOf(text: string): number | undefined {
  if (!text) return undefined
  if (/^\d+$/.test(text)) return Number(text)
  const digit: Record<string, number> = { 一: 1, 兩: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }
  let total = 0, current = 0
  for (const ch of text) {
    if (ch in digit) current = digit[ch]
    else if (ch === '十') { total += (current || 1) * 10; current = 0 }
    else if (ch === '百') { total += (current || 1) * 100; current = 0 }
    else return undefined
  }
  return total + current || undefined
}
export function familiarIntent(input: string, here?: LocationId): Intent | undefined {
  const question = sceneQuestion(input)
  if (question) return { kind: question }
  const text = input.trim().replace(/[。！!?？]+$/, '')
    .replace(/^(?:我們?|大家)?(?:想要|打算|想|要|先)?(?:先)?\s*/, '')
  const aboard = shipIntent(text)
  if (aboard) return aboard
  const sailing = seaIntent(text)
  // 「前往西羅布村」 on Syrup island means the village spot, not a voyage to the island you are already on.
  const sameIsland = sailing?.kind === 'sail' && sailing.order === 'depart' && here &&
    sailing.destination === islandAt(here)
  if (sailing && !sameIsland) return sailing
  for (const story of Object.values(islandStories)) {
    const step = story.samples.indexOf(text)
    if (step !== -1) return { kind: 'islandTask', step: (['accept', 'search', 'deliver'] as const)[step] }
  }
  if (/^(?:找[^，。]{1,24}(?:一起)?|和[^，。]{1,24}(?:一起)?|跟[^，。]{1,24}(?:一起)?)?(?:想|要|來)?(?:成立|組建|組成)(?:一個|一支)?(?:海賊團|船團)$/.test(text)) return { kind: 'crew' }
  const handed = handoverRequest(text)
  if (handed) return { kind: 'handover', ...handed }
  const invited = recruitRequest(text)
  if (invited) return { kind: 'recruit', npc: invited }
  const dismissed = dismissRequest(text)
  if (dismissed) return { kind: 'dismiss', npc: dismissed }
  if (/^(?:吃|點|點一份|買|來一份|來份)(?:一個|一份|一片)?(?:烤)?麵包$/.test(text)) return { kind: 'meal', dish: 'bread' }
  if (/^(?:吃|點|買|來一份|來份)(?:一碗|一份)?(?:爌肉飯|控肉飯|燉肉飯|滷肉飯)$/.test(text)) return { kind: 'meal', dish: 'rice' }
  const parley = /^(?:和|跟|向)(.+?)(?:交涉|談判|講和)$/.exec(text)
  if (parley) return { kind: 'negotiate', target: parley[1].trim() }
  const technique = /^(?:用|使出|施展)(?:招式)?「(.+?)」(?:攻擊)?\s*(.*)$/.exec(text)
  if (technique) return { kind: 'attack', technique: technique[1], ...(technique[2].trim() && { target: technique[2].trim() }) }
  const styled = /^(強力攻擊|特殊招式|進階招式|連續攻擊|連擊)\s*(.*)$/.exec(text)
  if (styled) {
    const style = ({ 強力攻擊: 'power', 特殊招式: 'special', 進階招式: 'advanced', 連續攻擊: 'flurry', 連擊: 'flurry' } as const)[styled[1] as '強力攻擊']
    return { kind: 'attack', style, ...(styled[2].trim() && { target: styled[2].trim() }) }
  }
  const strike = /^(?:攻擊|揍|砍|踢|射擊|開槍打|偷襲|出手打)\s*(.+)$/.exec(text)
  if (strike) return { kind: 'attack', target: strike[1].trim() }
  if (/^(?:攻擊|出手)$/.test(text)) return { kind: 'attack' }
  if (/^(?:逃跑|逃走|撤離)$/.test(text)) return { kind: 'flee' }
  const bandage = /^(?:使用|用)(繃帶|草藥)(?:給|替|幫)?\s*(.*)$/.exec(text)
  if (bandage) return { kind: 'useItem', item: bandage[1], ...(bandage[2].trim() && { target: bandage[2].trim() }) }
  if (/^(?:採集|採草藥|採藥|撿木料|找草藥|蒐集木料|收集木料)$/.test(text)) return { kind: 'gather' }
  if (/^(?:挑戰|打|找)?(?:守關|守島|守門)(?:的)?(?:海賊團|海賊|敵人|對手)?$|^挑戰守關/.test(text)) return { kind: 'challenge' }
  if (/^(?:四處|到處|去)?(?:找架打|找人打架|找怪打|打怪|練等|練功|狩獵|打小怪)$/.test(text)) return { kind: 'hunt' }
  const pick = /^(?:選|選擇)\s*(?:第)?\s*([一二三123])\s*(?:個|項)?$/.exec(text)
  if (pick) return { kind: 'seaChoice', option: '一二三'.includes(pick[1]) ? '一二三'.indexOf(pick[1]) + 1 : Number(pick[1]) }
  if (/^(?:看|查看|讀)?(?:賞金)?(?:任務板|懸賞板)$/.test(text)) return { kind: 'board' }
  const wanted = /^接(?:下)?(?:懸賞|賞金任務)\s*[：:]?\s*(.+)$/.exec(text)
  if (wanted) return { kind: 'board', target: wanted[1] }
  if (/^(?:站在|加入|協助|幫助|支援)(?:白鬍子|白鬍子海賊團)(?:這邊|那邊|一方)?$/.test(text)) return { kind: 'war', side: 'whitebeard' }
  if (/^(?:站在|加入|協助|幫助|支援)海軍(?:這邊|那邊|一方)?$/.test(text)) return { kind: 'war', side: 'marine' }
  if (/^(?:只)?(?:旁觀|觀戰|在一旁觀戰)$/.test(text)) return { kind: 'war', side: 'none' }
  const warGoal = warGoals.find(goal => text === goal.title || text === '執行' + goal.title)
  if (warGoal) return { kind: 'war', goal: warGoal.id }
  const sagaGoal = sagaGoals.find(goal => text === goal.title || text === '執行' + goal.title)
  if (sagaGoal) return { kind: 'goal', goal: sagaGoal.id }
  if (/^(?:搭|搭乘|坐|搭上|跳上)(?:海列車|火箭人|火車)(?:去司法島|到司法島)?$/.test(text)) return { kind: 'train' }
  // 「把沙沙果實交給娜美」「果實給阿浪」: a dropped fruit goes to a teammate to decide.
  const pass = /^(?:把|將)?(?:那顆|這顆|該顆)?(.{0,12}果實)(?:交給|轉交給|送給|讓給|給)(.{1,24}?)(?:吃|決定|處理)?$/.exec(text)
  if (pass) return { kind: 'passFruit', to: pass[2].trim(), ...(!/^(?:惡魔)?果實$/.test(pass[1]) && { fruit: pass[1] }) }
  if (/^(?:吸收|吃下|吃掉|吞下)(?:那顆|這顆|該顆)?(?:惡魔)?果實$/.test(text)) return { kind: 'fruit', take: true }
  if (/^(?:放走|放棄|不吸收|不吃|丟掉|放生)(?:那顆|這顆|該顆)?(?:惡魔)?果實$/.test(text)) return { kind: 'fruit', take: false }
  const absorb = /^(?:吸收|吃下|吃掉|吞下)(.{1,12}果實.*)$/.exec(text)
  if (absorb) return { kind: 'fruit', take: true, fruit: absorb[1] }
  const auction = /^(?:買|購買|標下|競標)(?:一顆)?(.{0,12}果實.*|惡魔果實)$/.exec(text)
  if (auction) return { kind: 'buyFruit', ...(auction[1] !== '惡魔果實' && { fruit: auction[1] }) }
  const soak = /^(?:用|使用)(水壺|衝擊貝)(?:對|向|朝|攻擊|潑|淋|打)?\s*(.*)$/.exec(text) ?? /^()潑水(?:給|到|在)?\s*(.*)$/.exec(text)
  if (soak) return { kind: 'useItem', item: soak[1] || '水壺', ...(soak[2].trim() && { target: soak[2].trim() }) }
  if (/^(?:查看|觀察|調查)(?:山徑|山道|山路)上的(?:痕跡|鞋印)$/.test(text)) return { kind: 'check', method: 'observe' }
  if (/^(?:強化|升級|鍛造|重新鍛打|打磨|精煉)(?:我的|目前的|手上的)?(?:武器|刀|槍|長槍|火槍|武士刀|拳套|護手)?$/.test(text)) return { kind: 'upgrade' }
  const potion = /^(?:使用|用|喝|喝下|服用)(?:一瓶|一罐)?傷藥$/.exec(text)
  if (potion) return { kind: 'use', item: '傷藥' }
  // Specialty food and medicine by name ("吃帶骨肉", "服用櫻花藥", "使用亞當木"); the bag offers exactly these.
  const supply = specialByLabel(/^(?:吃掉|吃下|吃|喝下|喝|服用|使用)(?:一[個份塊顆瓶])?\s*(.+)$/.exec(text)?.[1] ?? '')
  if (supply && ['food', 'heal', 'ship'].includes(specials[supply].kind)) return { kind: 'use', item: specials[supply].label }
  if (/^(?:買|購買)(?:一把)?(?:普通)?火槍$/.test(text)) return { kind: 'buy', item: 'musket' }
  if (/^(?:買|購買)(?:一瓶|一罐|一份)?傷藥$/.test(text)) return { kind: 'buy', item: 'tonic' }
  if (/^(?:買|購買)(?:一把)?(?:普通)?武士刀$/.test(text)) return { kind: 'buy', item: 'sword' }
  if (/^(?:買|購買)(?:一個)?(?:記錄指針|永久指針|指針)$/.test(text)) return { kind: 'buy', item: 'logPose' }
  // Any shop item by its name, one or a lot ("買繃帶", "買十捲繃帶", "買 20 發火槍彈藥", "買繃帶x5"), so buying never depends on the AI.
  const shopping = buying.exec(text)
  const lot = shopping && countOf(shopping[1] ?? shopping[3] ?? shopping[4] ?? shopping[5] ?? '')
  const amount = lot && lot > 1 ? { count: Math.min(99, lot) } : {}
  const ware = shopping && (Object.keys(goods) as Good[]).find(id => goods[id].label === shopping[2].trim())
  if (ware) return { kind: 'buy', item: ware, ...amount }
  const specialty = shopping && specialByLabel(shopping[2].trim())
  if (specialty) return { kind: 'buy', item: specialty, ...amount }
  if (/^(?:兌換|兑換|換)?賞金單$|^(?:領|領取)賞金$|^(?:兌換|賣掉?)賞金單$/.test(text)) return { kind: 'bounty' }
  const selling = /^(?:賣掉?|出售|變賣)(?:[一兩二三四五六七八九十\d]+)?(?:個|份|捲|把|瓶|罐|支|只|包|件|塊)?\s*(.+)$/.exec(text)
  if (selling && !/船/.test(selling[1])) return { kind: 'sell', item: selling[1].trim() }
  const gear = /^(?:買|購買)(?:一個|一把|一顆|一個)?(水壺|海樓石十手|海樓石|衝擊貝)$/.exec(text)
  if (gear) return { kind: 'buy', item: gear[1] === '水壺' ? 'waterskin' : gear[1] === '衝擊貝' ? 'dial' : 'seastone' }
  if (/^(?:睡覺|睡一覺|睡一晚|睡一下覺|過夜|休息一晚|好好睡一覺|去睡覺)$/.test(text)) return { kind: 'rest', sleep: true }
  if (/^(?:休息|休息一下|休息一會兒?|歇一歇|歇息|小憩|小睡|喘口氣|稍作休息|恢復體力|回復體力)$/.test(text)) return { kind: 'rest', sleep: false }
  const wait = /^(?:等待|等|待|休息|原地等待)\s*(\d+)\s*(?:個)?(小時|天)$/.exec(text)
  if (wait) return { kind: 'wait', hours: Math.min(240, Math.max(1, Number(wait[1]) * (wait[2] === '天' ? 24 : 1))) }
  const equip = /^(?:裝備|改用|換成|換上|拿起|使用)\s*(\S+)$/.exec(text)
  if (equip && Object.hasOwn(weaponWords, equip[1])) return { kind: 'equip', weapon: weaponWords[equip[1]] }
  if (/^收起武器$/.test(text)) return { kind: 'equip', weapon: 'fist' }
  const moneyFirst = /^(?:把|將)\s*([\d,]+)\s*貝里\s*(?:交給|轉給|送給|給)\s*(.+)$/.exec(text)
  if (moneyFirst) return { kind: 'give', to: moneyFirst[2].trim(), money: Number(moneyFirst[1].replaceAll(',', '')) }
  const nameFirst = /^(?:給|交給|轉給|送給)\s*(.+?)\s*([\d,]+)\s*貝里$/.exec(text)
  if (nameFirst) return { kind: 'give', to: nameFirst[1].trim(), money: Number(nameFirst[2].replaceAll(',', '')) }
  // Getting something out of someone (rules/storyteller.ts): 「跟托賓殺價」「向瑪琪諾打聽消息」「請村長幫忙」.
  const asking = /^(?:跟|向|找|請|拜託)\s*(.+?)\s*(殺價|講價|算便宜一點|打聽(?:消息|情報|內幕|祕密|秘密|線索)?|探聽(?:消息|情報)?|幫(?:個)?忙|幫幫忙|要點東西)$/.exec(text)
  if (asking && npcByName[asking[1]]) {
    const ask = /殺價|講價|便宜/.test(asking[2]) ? 'discount' : /打聽|探聽/.test(asking[2]) ? 'secret' : 'favor'
    return { kind: 'talk', npc: npcByName[asking[1]], ask }
  }
  const giveItem = /^(?:把|將)\s*(?:(\d+)\s*(?:個|份|把|捲|發|件|本)\s*)?(.+?)\s*(?:轉交給|交給|送給|給)\s*(.+)$/.exec(text)
  // Handing things to NPCs is a story action (e.g. returning the log), so only teammates get the give shortcut.
  if (giveItem && !Object.hasOwn(npcByName, giveItem[3].trim())) return { kind: 'give', to: giveItem[3].trim(), item: giveItem[2].trim(), ...(giveItem[1] ? { count: Number(giveItem[1]) } : {}) }
  if (text === '防守') return { kind: 'guard' }
  if (/^(?:放出|釋放|使出|發動|用)?霸王色(?:霸氣)?$/.test(text)) return { kind: 'conqueror' }
  if (text === '撤退') return { kind: 'flee' }
  const movement = /^(?:前往|走到|走去|走向|走進|進入|移動到|跑到|回到|返回|去|到|回)\s*([^，,。\s]+?)(?:\s*[，,、]?\s*(?:再|然後)?\s*(找|問|拜訪|跟|和|向)([^，,。]+))?$/.exec(text)
  const local = movement && here ? localAliases[movement[1]]?.[islandAt(here)] : undefined
  if (movement && (local || Object.hasOwn(locationNames, movement[1]))) {
    const destination = local ?? locationNames[movement[1]]
    const next = movement[2] && talkIntent(movement[2] + movement[3])
    if (next) return { kind: 'move', to: destination, talkTo: next.npc }
    return { kind: 'move', to: destination }
  }
  return talkIntent(text)
}
