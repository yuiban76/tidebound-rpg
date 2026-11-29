// Chapters of the first half of the Grand Line: from Whisky Peak to Amazon Lily (see chapters.ts for the shape).
// Water 7 and Enies Lobby are two chapters: what the party did in Water 7 carries into Enies Lobby, and their choices
// also reach the goals of the Water 7 saga (water7.ts), so the two systems tell the same story.
import type { IslandId } from '../shared/protocol.ts'
import type { Chapter } from './chapters.ts'

const whiskyPeak: Chapter = {
  island: 'whiskyPeak', title: '熱情的歡迎會', start: 'town', canon: 'whisky',
  marks: { sober: '沒有喝醉', graves: '仙人掌的真相', hunters: '打倒了賞金獵人', truth: '公主的身分' },
  scenes: {
    town: {
      place: 'whiskyTown', title: '歡迎海賊的小鎮',
      text: '一靠岸，鎮民就敲鑼打鼓迎了上來：「歡迎來到威士忌山峰！」鎮長伊卡萊姆捲著奇怪的捲髮，請你們喝個痛快。身邊的藍髮女孩叫「Miss 星期三」。',
      choices: [
        { label: '喝個痛快', how: '隨行', win: { text: '酒一杯接一杯，你們一個個趴在桌上。', next: 'night' } },
        { label: '假裝喝醉，偷偷倒掉酒', how: '潛入', check: { attr: 'CON', dc: 12 },
          win: { text: '你們把酒倒進盆栽裡，裝作醉倒。鎮民們看了看你們，交換了一個眼色。', mark: 'sober', next: 'night' },
          lose: { text: '酒太烈了，喝著喝著，你們真的醉了。', next: 'night' } },
        { label: '去鎮外的仙人掌山看看', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 12 },
          win: { text: '走近一看，山上一根根的「仙人掌」都是墓碑。上面刻著海賊的名字。', mark: 'graves', next: 'night' },
          lose: { text: '天太黑，你們只看見一片仙人掌。', next: 'night' } },
      ],
    },
    night: {
      place: 'cactusRock', title: '月光下的岩頂',
      text: '半夜，鎮民們拿起了槍。這座小鎮其實是巴洛克工作社的賞金獵人巢穴，一百個獵人正等著收你們的頭。',
      choices: [
        { label: '一個人打一百個', how: '戰鬥', fight: { name: '賞金獵人', faction: 'bandit', count: 3, lead: 'Mr.9' },
          win: { text: '月光下倒了一地的賞金獵人。岩頂上只剩下你們，和臉色發白的 Miss 星期三。', mark: 'hunters', next: 'traitor' },
          lose: { text: '你們被綁了起來。就在這時，兩個陌生人從天上落了下來。', next: 'traitor' } },
        { label: '偷聽伊卡萊姆和 Miss 星期三', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 14 }, easier: [['sober', 3]],
          win: { text: '伊卡萊姆低聲叫她「薇薇公主」。原來她是阿拉巴斯坦的公主，混進巴洛克工作社想查出幕後的老闆。', mark: 'truth', next: 'traitor' },
          lose: { text: '你們只聽見「阿拉巴斯坦」幾個字。', next: 'traitor' } },
      ],
    },
    traitor: {
      place: 'cactusRock', title: '叛徒的處刑',
      text: 'Mr.5 和 Miss 情人節奉老闆之命來到威士忌山峰：「阿拉巴斯坦的公主薇薇，還有她的護衛，今晚就得死。」',
      choices: [
        { label: '擋下 Mr.5', how: '戰鬥', fight: { npc: 'mr5' },
          win: { text: '鼻屎炸彈在 Mr.5 自己臉上炸開了。薇薇握著武器，愣愣地看著你們。', ending: 'princess' },
          lose: { text: '爆炸把岩頂炸塌了一角，薇薇被逼到了懸崖邊。', ending: 'alone' } },
        { label: '讓伊卡萊姆假扮公主引開追兵', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 15 }, easier: [['truth', 3], ['hunters', 2]],
          win: { text: '伊卡萊姆穿上了公主的衣服，駕著小船往反方向開。不久，海上傳來一聲巨響——你們只能帶著薇薇往前走。', ending: 'decoy', regard: [['igaram', 20, '答應保護公主']] },
          lose: { text: '伊卡萊姆不放心把公主交給海賊。', ending: 'alone' } },
        { label: '帶薇薇從仙人掌墓地溜走', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 15 }, easier: [['graves', 3], ['sober', 2]],
          win: { text: '你們沿著墓碑之間的小路溜回了船上，Mr.5 還在鎮上一間一間地找。', ending: 'princess' },
          lose: { text: 'Miss 情人節從天上看見了你們。', ending: 'alone' } },
      ],
    },
  },
  endings: {
    princess: { title: '護送公主', text: '薇薇說出了一切：巴洛克工作社的老闆就是王下七武海克洛克達爾。你們決定送她回阿拉巴斯坦。',
      legend: ['在威士忌山峰救下了阿拉巴斯坦的公主', { civilian: 12, tyrant: -6 }], regard: [['vivi', 35, '救了她的命'], ['igaram', 25, '保護了公主']], questDone: true, xp: .8, beli: 10 },
    decoy: { title: '伊卡萊姆的船', text: '燃燒的小船沉進了夜裡。薇薇咬著嘴唇沒有哭：「我們走吧，去阿拉巴斯坦。」',
      legend: ['在威士忌山峰護送公主突圍', { civilian: 10 }], regard: [['vivi', 30, '陪她一起走下去']], questDone: true, xp: .8, beli: 8 },
    alone: { title: '一個人的公主', text: '薇薇趁亂自己逃走了。她不知道還能相信誰。',
      legend: ['沒能保護威士忌山峰上的公主', { civilian: -3 }], regard: [['vivi', -5, '沒能保護她']], lost: true, xp: .3, beli: 0 },
  },
}

const littleGarden: Chapter = {
  island: 'littleGarden', title: '巨人的百年決鬥', start: 'arena', canon: 'littleGarden',
  marks: { barrel: '酒桶裡的炸藥', respect: '尊重了戰士的決鬥', trail: '蠟的足跡', fire: '準備好的火種' },
  scenes: {
    arena: {
      place: 'giantsArena', title: '一百年的決鬥',
      text: '火山一噴發，兩個巨人就舉起武器。艾爾巴夫的戰士東利和布洛基為了一件早就忘記的小事，在這座島上決鬥了一百年。',
      choices: [
        { label: '坐下來看完這一場', how: '隨行',
          win: { text: '斧頭和劍撞在一起，整座島都在搖。打完了，兩個巨人坐下來喝酒大笑。你們也跟著笑了。', mark: 'respect', next: 'jungle', regard: [['dorry', 10, '懂得戰士的決鬥'], ['brogy', 10, '懂得戰士的決鬥']] } },
        { label: '檢查有人送來的酒桶', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 13 },
          win: { text: '酒桶底下藏著一顆炸彈。有人想讓東利在決鬥前受傷，好讓這場一百年的決鬥輸得不明不白。', mark: 'barrel', next: 'jungle', regard: [['dorry', 20, '替他找出了酒桶裡的炸藥']] },
          lose: { text: '東利喝了一口，酒桶在他嘴裡炸開。他還是拿著劍走上了決鬥場。', next: 'jungle', regard: [['brogy', -5, '沒注意到有人搞鬼']] } },
      ],
    },
    jungle: {
      place: 'gardenJungle', title: '叢林裡的蠟',
      text: '叢林裡的樹幹上沾著一點一點的白蠟，還有幾個小小的畫畫用的顏料瓶。有人在這座島上，躲著巨人做事。',
      choices: [
        { label: '跟著蠟的痕跡走', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 13 },
          win: { text: '痕跡通往一座用蠟做的怪房子。裡面有人在得意地哼著歌。', mark: 'trail', next: 'wax' },
          lose: { text: '你們在叢林裡繞了一大圈，最後是被一頭恐龍追到蠟燭屋前面的。', next: 'wax' } },
        { label: '撿些乾柴做火種', how: '調查', check: { attr: 'INT', skill: '採集', dc: 11 },
          win: { text: '火山邊的木頭很乾，一點就著。蠟最怕的就是火。', mark: 'fire', next: 'wax' },
          lose: { text: '叢林太潮濕，你們只撿到幾根濕木頭。', next: 'wax' } },
        { label: '跟恐龍打一架', how: '戰鬥', fight: { name: '小花園的恐龍', faction: 'beast', count: 1 },
          win: { text: '恐龍倒在樹叢裡。你們順著牠逃來的方向，找到了一座蠟做的房子。', next: 'wax' },
          lose: { text: '恐龍把你們甩進了樹叢。等你們爬出來，已經在蠟燭屋門口了。', next: 'wax' } },
      ],
    },
    wax: {
      place: 'waxHouse', title: '蠟燭屋',
      text: '巴洛克工作社的 Mr.3 把抓來的人放在一座巨大的蠟燭台上，蠟一點一點往上爬：「再過一會兒，你們就是最美的蠟像了！」',
      choices: [
        { label: '點火燒掉蠟燭台', how: '調查', check: { attr: 'INT', skill: '工藝', dc: 15 }, easier: [['fire', 4], ['trail', 2]],
          win: { text: '火一碰到蠟，整座燭台都燒了起來。被困的人掙脫了，Mr.3 抱著頭逃進了叢林。', ending: 'melted' },
          lose: { text: '火沒點著，蠟已經爬到了你們的膝蓋。', ending: 'statues' } },
        { label: '打倒 Mr.3', how: '戰鬥', fight: { name: '巴洛克工作社社員', faction: 'bandit', count: 1, lead: 'Mr.3' },
          win: { text: 'Mr.3 的蠟盾被打碎了，他一邊尖叫一邊逃走。蠟燭台跟著停了下來。', ending: 'melted' },
          lose: { text: '蠟封住了你們的手腳。', ending: 'statues' } },
        { label: '請巨人們一起來', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 16 }, easier: [['barrel', 4], ['respect', 3]],
          win: { text: '布洛基聽說有人在決鬥裡動手腳，氣得一斧頭劈開了蠟燭屋。東利扛著受傷的身體跟在後面。', ending: 'giants' },
          lose: { text: '巨人們不肯為了外人離開決鬥場。', ending: 'statues' } },
      ],
    },
  },
  endings: {
    melted: { title: '融化的蠟燭', text: '蠟燭屋燒成了一灘白蠟。火山又噴發了，遠處傳來東利和布洛基武器相撞的聲音。',
      legend: ['在小花園破壞了巴洛克工作社的蠟燭陷阱', { civilian: 8, tyrant: -4 }], regard: [['dorry', 15, '趕走了搞鬼的人'], ['brogy', 15, '趕走了搞鬼的人']], questDone: true, xp: .8, beli: 10 },
    giants: { title: '艾爾巴夫的戰士', text: '兩個巨人一起把巴洛克工作社趕下了海。他們說，決鬥明天繼續——這是戰士之間的事。',
      legend: ['和小花園的兩位巨人一起趕走了巴洛克工作社', { civilian: 10, pirate: 6 }], regard: [['dorry', 30, '守住了決鬥的榮耀'], ['brogy', 30, '守住了決鬥的榮耀']], questDone: true, xp: .9, beli: 12 },
    statues: { title: '半天的蠟像', text: '你們被蠟封了大半天，等巨人們把你們敲出來時，Mr.3 早就逃了。東利帶著傷繼續決鬥。',
      legend: ['在小花園被做成了蠟像', { pirate: -3 }], lost: true, xp: .3, beli: 0 },
  },
}

const drum: Chapter = {
  island: 'drum', title: '櫻花之國', start: 'town', canon: 'drum',
  marks: { dalton: '多爾頓的信任', hiriluk: '西爾爾克的故事', avalanche: '從雪崩裡救了人', climbed: '爬上了磁鼓山', kureha: '古蕾娃的指點', chopper: '喬巴的心意' },
  scenes: {
    town: {
      place: 'bighorn', title: '舉槍的村民',
      text: '你們一上岸，就有一排村民舉著槍對著你們。帶頭的多爾頓說，這個國家的國王瓦波爾丟下國民逃走了，他們再也不相信海賊。',
      choices: [
        { label: '放下武器，說明來意', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 12 },
          win: { text: '多爾頓收起槍：「我相信你們。」他說，全國唯一的醫生古蕾娃住在山頂的城堡裡。', mark: 'dalton', next: 'weed', regard: [['dalton', 15, '放下武器說話']] },
          lose: { text: '村民還是不肯放下槍，你們只好自己往山的方向走。', next: 'weed' } },
        { label: '直接往山上走', how: '隨行', win: { text: '雪越下越大。你們經過一座叫可可亞威德的小村子。', next: 'weed' } },
      ],
    },
    weed: {
      place: 'cocoaWeed', title: '可可亞威德的雪',
      text: '村裡的老人說，以前有個庸醫西爾爾克，一輩子想治好這個國家的心。他收留了一頭藍鼻子的馴鹿，教牠當醫生。山上忽然傳來轟隆一聲——是雪崩！',
      choices: [
        { label: '聽老人說完西爾爾克的故事', how: '隨行',
          win: { text: '西爾爾克死前在山頂種下了一個夢：讓這個國家下一場櫻花雪。那頭馴鹿，現在跟著古蕾娃學醫。', mark: 'hiriluk', next: 'cliff' } },
        { label: '衝進雪裡救人', how: '戰鬥', check: { attr: 'CON', dc: 14 },
          win: { text: '你們從雪堆裡挖出了多爾頓和兩個村民。多爾頓咳著雪說：「我欠你們一條命。」', mark: 'avalanche', next: 'cliff', regard: [['dalton', 25, '從雪崩裡把他挖了出來']] },
          lose: { text: '雪太深了，你們自己也差點被埋住。', next: 'cliff' } },
      ],
    },
    cliff: {
      place: 'drumCliff', title: '磁鼓山的山壁',
      text: '城堡在五千公尺高的山頂上，四周是筆直的冰壁。雪地裡跳出一群兇猛的雪兔「拉邦」。',
      choices: [
        { label: '徒手爬上冰壁', how: '戰鬥', check: { attr: 'STR', dc: 15 },
          win: { text: '手指凍得沒有感覺，你們還是爬上了山頂。', mark: 'climbed', next: 'castle' },
          lose: { text: '爬到一半滑了下來，一頭會說話的馴鹿把你們拖上了雪橇。', next: 'castle' } },
        { label: '擊退拉邦群', how: '戰鬥', fight: { name: '拉邦', faction: 'beast', count: 2 },
          win: { text: '拉邦逃回了雪地裡。你們沿著牠們踩出的路上了山。', next: 'castle' },
          lose: { text: '拉邦把你們逼回了山腳，你們繞了一大圈才上山。', next: 'castle' } },
        { label: '走醫生的纜繩', how: '隨行', needs: 'dalton',
          win: { text: '多爾頓告訴過你們，古蕾娃下山看病時走的是一條纜繩。你們順著它上了山頂。', mark: 'climbed', next: 'castle' } },
      ],
    },
    castle: {
      place: 'drumCastle', title: '山頂的魔女',
      text: '城堡裡住著一百多歲還精神十足的古蕾娃醫生，還有一頭戴著粉紅帽子、會說話的馴鹿喬巴。牠一看見你們就躲到門後面——卻露出了大半個身子。',
      choices: [
        { label: '跟喬巴說話', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 15 }, easier: [['hiriluk', 4], ['climbed', 2]],
          win: { text: '喬巴扭扭捏捏地說：「你們……不怕我嗎？」你們說，會說話的馴鹿很酷。牠高興得手舞足蹈，嘴上卻罵著「混蛋，誇我也不會高興的」。', mark: 'chopper', next: 'wapol', regard: [['chopper', 25, '不怕他的樣子']] },
          lose: { text: '喬巴嚇得逃走了，你們只看見門後的半個身子。', next: 'wapol' } },
        { label: '向古蕾娃請教醫術', how: '調查', check: { attr: 'INT', skill: '醫術', dc: 13 },
          win: { text: '古蕾娃喝了一口酒，教了你們兩招：「醫生的工作，不只是治病。」', mark: 'kureha', next: 'wapol', regard: [['kureha', 15, '肯虛心學醫']] },
          lose: { text: '「問這種蠢問題，你是想活到我這把年紀嗎？」古蕾娃把你們趕了出去。', next: 'wapol' } },
      ],
    },
    wapol: {
      place: 'drumCastle', title: '瓦波爾回來了',
      text: '逃走的國王瓦波爾帶著手下西洋棋和克洛馬利莫回來了，要奪回城堡。他一腳踢倒了城頂上那面骷髏旗——那是西爾爾克留下的旗子。',
      choices: [
        { label: '挑戰瓦波爾', how: '戰鬥', fight: { npc: 'wapol' },
          win: { text: '瓦波爾被打飛到天邊。古蕾娃點燃了西爾爾克留下的粉末，山頂的雪變成了粉紅色。', ending: 'blossom' },
          lose: { text: '瓦波爾大口一張，把城門也吃了下去。', ending: 'tyrant' } },
        { label: '和多爾頓帶村民奪回城堡', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 16 }, easier: [['dalton', 3], ['avalanche', 3]],
          win: { text: '多爾頓帶著村民衝上了山。瓦波爾看見自己的國民拿著武器對著他，哇哇大叫地逃回了船上。', ending: 'nation' },
          lose: { text: '村民們害怕國王，不敢上山。', ending: 'tyrant' } },
        { label: '和喬巴一起守住旗子', how: '戰鬥', needs: 'chopper', fight: { name: '瓦波爾的士兵', faction: 'tyrant', count: 2, lead: '西洋棋＆克洛馬利莫' },
          win: { text: '旗子重新立了起來。喬巴哭著說：「這是醫生的旗子，誰都不准碰！」瓦波爾一看手下都倒了，連滾帶爬地跑了。', ending: 'blossom' },
          lose: { text: '旗子被扯了下來。', ending: 'tyrant' } },
      ],
    },
  },
  endings: {
    blossom: { title: '櫻花雪', text: '那天晚上，磁鼓島的天空落下了粉紅色的雪，像一整片櫻花。喬巴哭得停不下來——醫生的夢實現了。',
      legend: ['在磁鼓島打退了暴君瓦波爾，讓雪國下了一場櫻花雪', { civilian: 22, all: 6, tyrant: -12 }],
      regard: [['chopper', 40, '守住了醫生的旗子'], ['kureha', 30, '趕走了瓦波爾'], ['dalton', 30, '救了這個國家']], questDone: true, xp: 1, beli: 16 },
    nation: { title: '新的國家', text: '多爾頓被村民推舉出來，帶著大家重建這個國家。他說，新國家不需要國王，只需要醫生。',
      legend: ['在磁鼓島幫國民趕走了瓦波爾', { civilian: 20, all: 4, tyrant: -10 }], regard: [['dalton', 40, '讓國民站了起來'], ['kureha', 20, '趕走了瓦波爾']], questDone: true, xp: .9, beli: 12 },
    tyrant: { title: '暴君回朝', text: '瓦波爾坐回了王座。城頂的旗子不見了，喬巴躲在城堡的角落裡發抖。',
      legend: ['沒能阻止瓦波爾奪回磁鼓島', { civilian: -5, tyrant: 4 }], regard: [['dalton', -8, '沒能阻止瓦波爾']], lost: true, xp: .3, beli: 0 },
  },
}

const jaya: Chapter = {
  island: 'jaya', title: '嘲笑夢想的城鎮', start: 'tavern', canon: 'jaya',
  marks: { endured: '忍下了嘲笑', rumor: '大鬍子的話', story: '諾蘭德的故事', ship: '修好的船', bird: '南方鳥' },
  scenes: {
    tavern: {
      place: 'mockTown', title: '莫克鎮的酒館',
      text: '你們問起空島，整間酒館的人都笑翻了。「鬣狗」貝拉米把酒潑在你們臉上：「作夢的人，就該被現實打醒！」',
      choices: [
        { label: '忍下來，不還手', how: '隨行', check: { attr: 'WIL', dc: 13 },
          win: { text: '你們站起來，一句話也沒說就走了。背後的笑聲很刺耳，但有個大鬍子的男人沒有笑。', mark: 'endured', next: 'cricket' },
          lose: { text: '你們忍不住吵了起來，被一群海賊轟出了酒館。', next: 'cricket' } },
        { label: '當場還手', how: '戰鬥', fight: { npc: 'bellamy' },
          win: { text: '貝拉米倒在吧台上，酒館一下子安靜了。', next: 'cricket', legend: ['在莫克鎮的酒館打倒了「鬣狗」貝拉米', { pirate: 6 }] },
          lose: { text: '貝拉米的彈簧拳把你們打出了門外。', next: 'cricket' } },
        { label: '聽角落的大鬍子說話', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 12 },
          win: { text: '大鬍子的男人一邊吃櫻桃派一邊說：「人的夢想是不會結束的！」他告訴你們，島的另一頭住著一個相信黃金鄉的男人。', mark: 'rumor', next: 'cricket' },
          lose: { text: '大鬍子吃完派就走了。你們在路上聽說，島的另一頭住著一個怪老頭。', next: 'cricket' } },
      ],
    },
    cricket: {
      place: 'cricketHouse', title: '庫力克斯的黃金',
      text: '海邊有一棟只有前半邊的房子。庫力克斯是四百年前的探險家諾蘭德的後代，他每天潛進海底，找那座「黃金之鄉」的證據。',
      choices: [
        { label: '聽完諾蘭德的故事', how: '隨行',
          win: { text: '諾蘭德說他看過一座黃金之鄉，回國後卻被當成騙子處死。庫力克斯說，黃金之鄉不在海底——而是被衝天海流打上了天空。', mark: 'story', next: 'forest', regard: [['cricket', 15, '沒有笑他的夢']] } },
        { label: '幫猩猩兄弟補強船身', how: '調查', check: { attr: 'INT', skill: '工藝', dc: 13 },
          win: { text: '猩猩兄弟拍著胸口吼了兩聲，替你們的船裝上了鳥形的船頭和翅膀。', mark: 'ship', next: 'forest' },
          lose: { text: '釘子釘歪了，猩猩兄弟只好自己來。', next: 'forest' } },
      ],
    },
    forest: {
      place: 'jayaForest', title: '南方鳥',
      text: '衝天海流明天中午就會來。要找到它，得有一隻永遠朝南叫的「南方鳥」，牠就住在加亞的森林裡。',
      choices: [
        { label: '找到南方鳥', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 15 }, easier: [['story', 2], ['rumor', 2]],
          win: { text: '你們跟著「啾啊——」的叫聲，抓到了一隻頭總是朝南的大鳥。', mark: 'bird', next: 'raid' },
          lose: { text: '南方鳥飛走了，森林裡的蟲咬得你們滿身包。', next: 'raid' } },
        { label: '在森林裡過夜等牠', how: '隨行', check: { attr: 'CON', dc: 13 },
          win: { text: '天快亮時，南方鳥停在你們頭上的樹枝。你們一把抓住了牠。', mark: 'bird', next: 'raid' },
          lose: { text: '你們睡著了，醒來只看見地上的一根羽毛。', next: 'raid' } },
      ],
    },
    raid: {
      place: 'cricketHouse', title: '貝拉米的襲擊',
      text: '回到海邊，庫力克斯和猩猩兄弟倒在血泊裡。貝拉米的人把他辛苦找到的金塊全搶走了。',
      choices: [
        { label: '去莫克鎮找貝拉米算帳', how: '戰鬥', fight: { npc: 'bellamy' },
          win: { text: '這一次，你們沒有忍。貝拉米倒在莫克鎮的大街上，金塊回到了庫力克斯手裡。', ending: 'onePunch' },
          lose: { text: '貝拉米帶著金塊揚長而去。海流的時間快到了。', ending: 'stream' } },
        { label: '照顧受傷的庫力克斯', how: '調查', check: { attr: 'INT', skill: '醫術', dc: 12 },
          win: { text: '庫力克斯醒過來，第一句話是：「別管我，海流要來了！」', ending: 'stream', regard: [['cricket', 15, '替他包紮了傷口']] },
          lose: { text: '你們手忙腳亂，最後還是猩猩兄弟把他扛回了屋裡。', ending: 'stream' } },
      ],
    },
  },
  endings: {
    onePunch: { title: '一拳的答案', text: '你們把金塊放回庫力克斯手裡，然後駕著鳥形的船衝向南方。海面隆起一根通天的水柱——衝天海流。',
      legend: ['在莫克鎮打倒了貝拉米，替相信黃金鄉的人出了一口氣', { civilian: 10, pirate: 8 }], regard: [['cricket', 35, '替他搶回了金塊'], ['bellamy', -15, '在大街上打倒了他']], questDone: true, xp: .9, beli: 14 },
    stream: { title: '衝天海流', text: '庫力克斯在岸上大喊：「去吧！去證明諾蘭德沒有說謊！」水柱把船推上了雲端。',
      legend: ['在加亞乘上了衝天海流，往空島去了', { pirate: 4, civilian: 4 }], regard: [['cricket', 25, '帶著他的夢上了天']], questDone: true, xp: .8, beli: 10 },
  },
}

const skypiea: Chapter = {
  island: 'skypiea', title: '神之島的四百年', start: 'gate', canon: 'skypiea',
  marks: { toll: '付了入境費', illegal: '非法入境', history: '四百年的歷史', ganfall: '甘・佛爾的信任', shandia: '香迪亞的戰友', priests: '打倒了神官', bell: '黃金鐘的位置' },
  scenes: {
    gate: {
      place: 'heavenGate', title: '天國之門',
      text: '雲上的白海飄著一扇大門。守門的老婆婆阿瑪佐尼亞拿著相機：「入境費一人十億艾克斯特爾。不付也行，就是了。」',
      choices: [
        { label: '付入境費', how: '交易', cost: 50_000,
          win: { text: '老婆婆收了錢，大門打開了。一隻巨大的蝦把你們的船推上了天國之門。', mark: 'toll', next: 'beach' } },
        { label: '不付錢，直接闖進去', how: '隨行',
          win: { text: '老婆婆按下了快門：「你們是非法入境者了。」船沿著雲的瀑布被推了進去。', mark: 'illegal', next: 'beach', legend: ['沒付入境費就闖進了空島', { government: -2 }] } },
      ],
    },
    beach: {
      place: 'angelBeach', title: '天使海灘',
      text: '前任的神甘・佛爾騎著一匹會飛的天馬，他說：上層雲本來是香迪亞人的故鄉，四百年前被衝天海流打上天，被空島的人搶走了。六年前，艾涅爾帶著神官打倒了他，自稱為神。',
      choices: [
        { label: '聽他說四百年的歷史', how: '隨行',
          win: { text: '香迪亞的人為了奪回故鄉，打了四百年的仗。他們世世代代都在找一口黃金鐘——戰士卡爾加拉想敲給一個從青海來的朋友聽。', mark: 'history', next: 'village' } },
        { label: '替受傷的甘・佛爾包紮', how: '調查', check: { attr: 'INT', skill: '醫術', dc: 12 },
          win: { text: '甘・佛爾的傷是被雷打的：「艾涅爾的『心網』聽得見空島上所有人的聲音。小心說話。」', mark: 'ganfall', next: 'village', regard: [['ganfall', 20, '替他治了傷']] },
          lose: { text: '你們包得太緊，甘・佛爾苦笑著自己重綁了一次。', next: 'village' } },
      ],
    },
    village: {
      place: 'shandiaVillage', title: '香迪亞的戰士',
      text: '香迪亞的戰士瓦伊巴扛著火箭筒，臉上畫著戰紋：「青海人也好，空島人也好，擋在上層雲前面的都是敵人。」',
      choices: [
        { label: '說服瓦伊巴一起對付艾涅爾', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 16 }, easier: [['history', 3], ['ganfall', 2]],
          win: { text: '瓦伊巴沉默了很久：「……艾涅爾倒下之前，我們不打你們。」', mark: 'shandia', next: 'yard', regard: [['wyper', 20, '懂得香迪亞的四百年']] },
          lose: { text: '「青海人懂什麼！」瓦伊巴扛著火箭筒走了。', next: 'yard' } },
        { label: '接下瓦伊巴的挑戰', how: '戰鬥', fight: { npc: 'wyper' },
          win: { text: '瓦伊巴擦掉嘴角的血，笑了：「你們夠格上上層雲。」', mark: 'shandia', next: 'yard' },
          lose: { text: '火箭筒把你們轟回了雲海。', next: 'yard' } },
      ],
    },
    yard: {
      place: 'upperYard', title: '上層雲的生存遊戲',
      text: '艾涅爾宣布了一場「生存遊戲」：上層雲裡的人，三小時後只會剩下五個。神官歐姆拿著鐵雲劍，守著森林的深處。',
      choices: [
        { label: '挑戰神官歐姆', how: '戰鬥', fight: { npc: 'ohm' },
          win: { text: '歐姆和他的狗一起倒在雲上。森林深處的路打開了。', mark: 'priests', next: 'shandora' },
          lose: { text: '鐵雲的刀刃把你們逼出了森林。你們遠遠看見一片金色的廢墟。', next: 'shandora' } },
        { label: '穿過森林找黃金鄉', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 15 }, easier: [['history', 3]],
          win: { text: '大樹的根底下，埋著一座黃金的城市。牆上刻著：黃金鐘曾經掛在最高的大樹上。', mark: 'bell', next: 'shandora' },
          lose: { text: '你們迷了路，被一陣雷聲嚇得跑出了森林。', next: 'shandora' } },
        { label: '和香迪亞並肩作戰', how: '戰鬥', needs: 'shandia', fight: { name: '神兵', faction: 'tyrant', count: 2, lead: '神官修拉' },
          win: { text: '修拉從巨鳥背上摔了下來。瓦伊巴朝你們點了點頭。', mark: 'priests', next: 'shandora', regard: [['wyper', 15, '和香迪亞一起作戰']] },
          lose: { text: '神兵太多，你們和香迪亞的戰士一起退到了廢墟裡。', next: 'shandora' } },
      ],
    },
    shandora: {
      place: 'shandora', title: '黃金鄉香朵拉',
      text: '艾涅爾的方舟「馬克西姆」升上了天空，頭頂的雲越積越黑。他要把整座空島用雷打下去，然後到「無盡之地」——月亮——去。',
      choices: [
        { label: '挑戰艾涅爾', how: '戰鬥', fight: { npc: 'enel' },
          win: { text: '「神」被打倒了。你們抓著方舟上的金子，把黃金鐘敲響了。', ending: 'bell' },
          lose: { text: '雷打在你們身上。方舟越升越高。', ending: 'thunder' } },
        { label: '爬上大樹敲響黃金鐘', how: '戰鬥', check: { attr: 'STR', skill: '格鬥', dc: 17 }, easier: [['bell', 4], ['priests', 2]],
          win: { text: '黃金鐘的聲音穿過雲層，傳遍了空島，也傳到了青海。香迪亞的人和空島的人一起抬起頭，哭了。', ending: 'bell' },
          lose: { text: '一道雷劈斷了大樹的藤蔓。', ending: 'thunder' } },
        { label: '讓兩族的人一起撤離', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 16 }, easier: [['shandia', 3], ['ganfall', 3]],
          win: { text: '甘・佛爾和瓦伊巴第一次站在一起，帶著所有人離開了上層雲。雷落下時，島上已經沒有人了。艾涅爾的方舟飛向了月亮。', ending: 'ark' },
          lose: { text: '兩族的人不肯走在一起。', ending: 'thunder' } },
      ],
    },
  },
  endings: {
    bell: { title: '香朵拉的燈火', text: '鐘聲響了四百年後，終於有人聽見了。那天晚上，香迪亞的人和空島的人圍著營火，跳了一整夜的舞。',
      legend: ['在空島打倒了「神」艾涅爾，敲響了黃金鐘', { civilian: 25, all: 8, tyrant: -15 }],
      regard: [['ganfall', 40, '把空島從艾涅爾手裡救了出來'], ['wyper', 35, '替香迪亞敲響了黃金鐘']], questDone: true, xp: 1, beli: 25 },
    ark: { title: '飛向月亮的方舟', text: '上層雲被雷打出了一個大洞，可是沒有人死。艾涅爾的方舟消失在月亮的方向，再也沒有回來。',
      legend: ['在空島帶著兩族的人避開了艾涅爾的雷', { civilian: 18, all: 4 }], regard: [['ganfall', 25, '救了空島的人'], ['wyper', 20, '保住了香迪亞的人']], xp: .8, beli: 12 },
    thunder: { title: '雷擊', text: '雷像雨一樣落下，上層雲燒了起來。艾涅爾笑著飛向了月亮。',
      legend: ['沒能阻止艾涅爾的雷擊', { civilian: -5 }], regard: [['ganfall', -5, '沒能阻止艾涅爾']], lost: true, xp: .3, beli: 0 },
  },
}

const water7: Chapter = {
  island: 'water7', title: '造船之都的暗殺', start: 'port', from: [40, 10],
  marks: { gold: '守住了黃金', merry: '整修過的梅利號', pigeon: '路基的鴿子', franky: '佛朗基的話', guard: '守住了冰山', cp9: 'CP9 的真面目', robin: '羅賓的心意' },
  scenes: {
    port: {
      place: 'water7Port', title: '兩億貝里',
      text: '七水之都的水道裡划著水上牛「布魯」。你們帶著從空島帶回來的兩億貝里黃金上岸，想找最好的船匠修船。街角，戴著墨鏡的「佛朗基一家」正盯著你們的錢袋。',
      choices: [
        { label: '守住黃金', how: '戰鬥', fight: { name: '佛朗基一家的小弟', faction: 'bandit', count: 2, lead: '佛朗基一家的札姆巴' },
          win: { text: '佛朗基一家的小弟被你們打進了水道。黃金一塊也沒少。', mark: 'gold', next: 'galley', flags: ['saga:w7.gold'] },
          lose: { text: '錢袋被搶走了，他們往佛朗基之家的方向逃了。', next: 'galley' } },
        { label: '先去船塢找船匠', how: '隨行', win: { text: '你們把船開到卡雷拉公司的一號船塢。', next: 'galley' } },
      ],
    },
    galley: {
      place: 'galleyLa', title: '卡雷拉公司',
      text: '市長冰山是卡雷拉公司的社長，他身邊的船匠個個身手不凡：叼著雪茄的保利、鼻子長長的卡庫、肩上停著鴿子的路基。他看了看梅利號，搖了搖頭：「龍骨裂了，修不好了。」',
      choices: [
        { label: '和船匠們一起替梅利號做最後的整修', how: '調查', check: { attr: 'INT', skill: '工藝', dc: 14 },
          win: { text: '你們陪著梅利號過了最後一夜。半夜裡，好像有人在船上敲敲打打——是一個披著斗篷的小小身影。', mark: 'merry', next: 'franky', flags: ['saga:w7.merry'] },
          lose: { text: '補一塊，裂一塊。梅利號已經撐不住了。', next: 'franky' } },
        { label: '留意市長身邊的人', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 16 },
          win: { text: '路基從來不開口說話，都是肩上的鴿子在說。可是鴿子看你們的眼神，比人還冷。', mark: 'pigeon', next: 'franky' },
          lose: { text: '船匠們都忙得很，沒有人理你們。', next: 'franky' } },
      ],
    },
    franky: {
      place: 'frankyHouse', title: '解體屋',
      text: '佛朗基穿著海灘褲，頭髮豎得像飛機頭。他是冰山的師弟，手上握著一份比黃金還危險的東西——古代兵器「冥王」的設計圖。',
      choices: [
        { label: '跟佛朗基談', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 15 }, easier: [['gold', 3]],
          win: { text: '佛朗基拍著胸口哭著說他最受不了義氣這兩個字。他告訴你們：最近有政府的人在找冥王的設計圖。', mark: 'franky', next: 'mansion', regard: [['franky', 15, '講義氣']], flags: ['ch.w7.franky'] },
          lose: { text: '「超——不爽！」佛朗基把你們轟了出去。', next: 'mansion' } },
        { label: '挑戰佛朗基', how: '戰鬥', fight: { npc: 'franky' },
          win: { text: '佛朗基躺在地上大笑：「超——厲害！」他答應把黃金還給你們。', mark: 'franky', next: 'mansion', flags: ['ch.w7.franky'] },
          lose: { text: '一發「風來砲」把你們轟出了解體屋。', next: 'mansion' } },
      ],
    },
    mansion: {
      place: 'iceburgMansion', title: '月夜的暗殺',
      text: '水之大浪要來的前一夜，冰山的宅邸被一群戴面具的人闖進來。人群裡，有一個身影很像你們認識的妮可・羅賓。',
      choices: [
        { label: '守住冰山的宅邸', how: '戰鬥', fight: { name: '戴面具的刺客', faction: 'government', count: 2, lead: '戴面具的刺客首領' },
          win: { text: '刺客退走了，冰山捂著傷口活了下來：「那些人……是世界政府的 CP9。」', mark: 'guard', next: 'station', flags: ['saga:w7.guard'], regard: [['iceburg', 25, '保住了他的命']] },
          lose: { text: '冰山倒在血泊裡，刺客們從窗口離開了。', next: 'station' } },
        { label: '揭下刺客的面具', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 17 }, easier: [['pigeon', 4]],
          win: { text: '面具底下是路基的臉，旁邊是卡庫和卡莉法。他們開口說話了：「我們是世界政府的諜報機關 CP9。」', mark: 'cp9', next: 'station', flags: ['ch.w7.cp9'],
            legend: ['在七水之都揭穿了卡雷拉公司裡的 CP9', { civilian: 10, government: -8 }] },
          lose: { text: '刺客們動作太快，你們什麼也沒看清。', next: 'station' } },
        { label: '追上羅賓問清楚', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 16 },
          win: { text: '羅賓沒有回頭：「我自己決定跟他們走的。」可是她握著拳頭——好像在保護什麼人。', mark: 'robin', next: 'station', flags: ['ch.w7.robin'] },
          lose: { text: '羅賓消失在夜裡。', next: 'station' } },
      ],
    },
    station: {
      place: 'blueStation', title: '海列車出發',
      text: '水之大浪捲上了七水之都。藍色車站裡，海列車「帕芬托姆號」正要出發，車上押著羅賓和佛朗基，開往司法島。',
      choices: [
        { label: '趕在發車前跳上海列車', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 17 }, easier: [['robin', 3], ['cp9', 2], ['franky', 2]],
          win: { text: '你們在車門關上的前一刻跳了上去。羅賓在前面的車廂裡。', ending: 'board', flags: ['saga:w7.board'] },
          lose: { text: '車門在眼前關上了，列車開進了大浪裡。', ending: 'laguna' } },
        { label: '坐可可蘿婆婆的火箭人號追', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 13 }, easier: [['merry', 2], ['guard', 2]],
          win: { text: '可可蘿婆婆灌了一口酒：「這台車剎不住的，抓好！」火箭人號衝進了水之大浪。', ending: 'rocket' },
          lose: { text: '婆婆說火箭人號太危險，不肯借。', ending: 'laguna' } },
        { label: '先疏散後街的居民', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 14 },
          win: { text: '大浪打上來之前，後街的人都上了高處。你們看著海列車開走了。', ending: 'shelter', flags: ['saga:w7.laguna'] },
          lose: { text: '居民不肯離開自己的家。', ending: 'laguna' } },
      ],
    },
  },
  endings: {
    board: { title: '同一班列車', text: '帕芬托姆號穿過大浪，開往司法島。你們和羅賓在同一班車上——這一次，不會讓她一個人走。',
      legend: ['在七水之都追上了押走羅賓的海上列車', { civilian: 8, government: -6 }], regard: [['iceburg', 20, '追上去救人']], questDone: true, flags: ['ch.w7.board'], xp: .9, beli: 14 },
    rocket: { title: '火箭人號', text: '火箭人號衝出了水之大浪，卡雷拉公司的船匠和佛朗基一家也跟了上來：「去把人搶回來！」',
      legend: ['在七水之都坐上火箭人號追向司法島', { civilian: 8, government: -6 }], regard: [['kokoro', 20, '有膽量坐她的車'], ['iceburg', 20, '追上去救人']], questDone: true, flags: ['ch.w7.rocket'], xp: .9, beli: 14 },
    shelter: { title: '水之大浪', text: '後街的人都活了下來。海列車已經開遠了，可是冰山說：「去司法島的路，我們卡雷拉公司幫你們開。」',
      legend: ['在水之大浪來襲前疏散了七水之都的後街', { civilian: 18, all: 4 }], regard: [['iceburg', 25, '救了後街的居民']], questDone: true, xp: .8, beli: 10 },
    laguna: { title: '被浪捲走', text: '水之大浪把你們捲進了水道。等浪退了，海列車早就到了司法島。',
      legend: ['在七水之都被水之大浪捲走', { civilian: -2 }], lost: true, xp: .3, beli: 0 },
  },
}

const eniesLobby: Chapter = {
  island: 'eniesLobby', title: '司法島攻防', start: 'gate', from: [48, 1],
  marks: { train: '同一班列車', rocket: '火箭人號', cp9: 'CP9 的真面目', franky: '佛朗基的話', giants: '巨人們讓開了', war: '向世界政府宣戰', live: '羅賓說出了真心話', key: '海樓石手銬的鑰匙' },
  carry: [['ch.w7.board', 'train'], ['ch.w7.rocket', 'rocket'], ['ch.w7.cp9', 'cp9'], ['ch.w7.franky', 'franky']],
  scenes: {
    gate: {
      place: 'eniesGate', title: '正門的巨人',
      text: '司法島永遠是白天。正門前站著兩個巨人——歐伊摩和卡西。他們說，只要守住這扇門，世界政府就會放了他們被抓的船長。',
      choices: [
        { label: '告訴巨人們真相', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 16 }, easier: [['cp9', 3]],
          win: { text: '「你們的船長早就……」巨人們聽完，舉起的拳頭放了下來。他們轉身，一拳打在司法島的城牆上。', mark: 'giants', next: 'front', flags: ['saga:en.giants'], regard: [['oimo', 20, '告訴他們真相'], ['kashii', 20, '告訴他們真相']] },
          lose: { text: '巨人們不相信，你們只好從旁邊的牆爬了過去。', next: 'front' } },
        { label: '跟著佛朗基一家衝進去', how: '戰鬥', fight: { name: '司法島衛兵', faction: 'government', count: 3, lead: '司法島衛兵隊長' },
          win: { text: '衛兵倒了一地，你們衝過了正門。', next: 'front' },
          lose: { text: '衛兵太多了，你們被擠到了前院的角落。', next: 'front' } },
        { label: '讓火箭人號直接衝過去', how: '隨行', needs: 'rocket',
          win: { text: '火箭人號沒有剎車，一路撞開了正門、衝上了前院。', mark: 'giants', next: 'front' } },
      ],
    },
    front: {
      place: 'eniesFront', title: '宣戰',
      text: '司法塔的屋頂上，羅賓被押著站在高處。她大喊：「為什麼要來救我！我不想活了！」',
      choices: [
        { label: '燒掉世界政府的旗子', how: '隨行',
          win: { text: '一發火彈打穿了司法塔上的旗子。整座司法島都安靜了——你們剛剛向全世界宣戰了。', mark: 'war', next: 'tower',
            legend: ['在司法島燒掉了世界政府的旗子', { government: -30, marine: -15, pirate: 15, civilian: 3 }, true] } },
        { label: '叫羅賓說出真心話', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 14 }, easier: [['train', 2]],
          win: { text: '羅賓哭著喊了出來：「我想活下去！帶我去海上！」', mark: 'live', next: 'tower', regard: [['robin', 25, '讓她說出了想活下去']] },
          lose: { text: '羅賓別過頭，被押進了塔裡。', next: 'tower' } },
      ],
    },
    tower: {
      place: 'justiceTower', title: 'CP9 的鑰匙',
      text: '羅賓的手上銬著海樓石手銬。鑰匙在 CP9 的人身上——五個人，五把鑰匙，只有一把是真的。',
      choices: [
        { label: '挑戰賈布拉', how: '戰鬥', fight: { npc: 'jabra' },
          win: { text: '狼一樣的賈布拉倒下了，他懷裡掉出一把鑰匙。', mark: 'key', next: 'gate2', flags: ['saga:en.keys'] },
          lose: { text: '賈布拉咬著鑰匙跑了。', next: 'gate2' } },
        { label: '挑戰羅布・路基', how: '戰鬥', fight: { npc: 'lucci' },
          win: { text: 'CP9 最強的男人倒在司法塔的地上。他身上的鑰匙，是真的。', mark: 'key', next: 'gate2', flags: ['saga:en.keys'] },
          lose: { text: '指槍穿過了你們的肩膀。路基轉身往正義之門走去。', next: 'gate2' } },
        { label: '從斯潘達姆身上偷鑰匙', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 16 }, easier: [['train', 3], ['cp9', 2]],
          win: { text: '斯潘達姆忙著大吼大叫，沒發現口袋裡的鑰匙少了一把。', mark: 'key', next: 'gate2', flags: ['saga:en.keys'] },
          lose: { text: '斯潘達姆尖叫著揮舞他的大象劍。', next: 'gate2' } },
      ],
    },
    gate2: {
      place: 'gateOfJustice', title: '正義之門',
      text: '斯潘達姆拖著羅賓走上了通往正義之門的橋。他按下了一個金色的電話蟲——「屠魔令」發動了，十艘軍艦開始砲轟整座司法島。',
      choices: [
        { label: '解開羅賓的手銬', how: '隨行', needs: 'key',
          win: { text: '喀嚓一聲，手銬開了。羅賓的手臂從橋上長出來，把押著她的人全扭倒了。', ending: 'rescued' } },
        { label: '打倒斯潘達姆', how: '戰鬥', fight: { npc: 'spandam' },
          win: { text: '斯潘達姆被打飛到橋下，羅賓跪在橋上，手還銬著，人卻自由了。', ending: 'rescued' },
          lose: { text: '海軍的增援擋在了橋上。', ending: 'gate' } },
        { label: '在屠魔令的砲火裡搶人', how: '戰鬥', check: { attr: 'STR', skill: '格鬥', dc: 18 }, easier: [['live', 3], ['giants', 2], ['war', 2], ['franky', 2]],
          win: { text: '砲彈一顆顆落在身邊，你們抓住羅賓的手，跳下了橋。', ending: 'rescued' },
          lose: { text: '一顆砲彈把橋炸斷了，羅賓被拖進了正義之門。', ending: 'gate' } },
      ],
    },
  },
  endings: {
    rescued: { title: '我想活下去', text: '砲火裡，一艘熟悉的小船從海上開了過來——是梅利號。它把所有人載出司法島，然後在海上燒成了灰。羅賓說：「謝謝。」',
      legend: ['攻破了司法島，從世界政府手裡搶回了妮可・羅賓', { government: -25, marine: -12, pirate: 15, civilian: 5 }],
      regard: [['robin', 45, '從司法島把她救了出來'], ['franky', 25, '一起攻進了司法島'], ['iceburg', 20, '攻破了司法島']], questDone: true, xp: 1, beli: 20 },
    gate: { title: '關上的正義之門', text: '正義之門在你們面前關上了。羅賓被押往推進城，司法島在屠魔令的砲火裡燒成了廢墟。',
      legend: ['在司法島沒能救回妮可・羅賓', { government: 5, civilian: -3 }], regard: [['robin', -5, '沒能救她出來']], lost: true, xp: .4, beli: 0 },
  },
}

const thrillerBark: Chapter = {
  island: 'thrillerBark', title: '被奪走的影子', start: 'graveyard', canon: 'thriller',
  marks: { brook: '布魯克的約定', salt: '鹽的祕密', lab: '研究室的祕密', ghost: '識破了幽靈' },
  scenes: {
    graveyard: {
      place: 'graveyard', title: '會說話的骷髏',
      text: '魔之三角地帶的霧裡，一具穿著西裝、拿著小提琴的骷髏向你們鞠躬：「請問，可以讓我看看你們的內褲嗎？」他叫布魯克，影子被奪走了，在太陽底下會消失。',
      choices: [
        { label: '聽布魯克說他的故事', how: '隨行',
          win: { text: '五十年前，他的夥伴全死在這片海上。他答應過雙子岬的一頭小鯨魚要回去。為了這個約定，他一個人在霧裡漂了五十年。', mark: 'brook', next: 'forest', regard: [['brook', 20, '聽完了他的故事']] } },
        { label: '跟墳裡爬出來的殭屍打一架', how: '戰鬥', fight: { name: '殭屍', faction: 'beast', count: 2, lead: '殭屍將軍' },
          win: { text: '殭屍倒了又站起來。你們發現，打不死他們——他們身上的影子不是自己的。', next: 'forest' },
          lose: { text: '殭屍們把你們拖進了森林。', next: 'forest' } },
      ],
    },
    forest: {
      place: 'thrillerForest', title: '魔之森林',
      text: '森林裡的樹會說話，蜘蛛和老鼠都縫成了殭屍。一群會穿過牆的小幽靈飄過來，被碰到的人就會跪在地上說：「我是蛞蝓，對不起我出生了。」',
      choices: [
        { label: '研究殭屍的弱點', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 13 },
          win: { text: '一個殭屍吃了你們打翻的鹽，影子從嘴裡飛了出來，身體倒下就不動了。', mark: 'salt', next: 'lab' },
          lose: { text: '殭屍越打越多，你們只好往研究室的方向跑。', next: 'lab' } },
        { label: '對付幽靈公主佩羅娜', how: '戰鬥', fight: { npc: 'perona' },
          win: { text: '佩羅娜抱著熊布偶逃走了。她的幽靈對心裡夠樂觀的人沒有用。', mark: 'ghost', next: 'lab' },
          lose: { text: '幽靈穿過你們的身體，你們跪在地上懷疑人生。', next: 'lab' } },
        { label: '抓住看不見的阿布薩羅姆', how: '戰鬥', fight: { npc: 'absalom' },
          win: { text: '看不見的人被你們撲倒了，他的獅子頭髮亂成一團。', next: 'lab' },
          lose: { text: '有人在你們耳邊笑，你們什麼也抓不到。', next: 'lab' } },
      ],
    },
    lab: {
      place: 'hogbackLab', title: '霍古巴克的研究室',
      text: '天才外科醫生霍古巴克把屍體縫起來，摩利亞再把搶來的影子塞進去，一具殭屍就做好了。研究室的冰櫃裡，還躺著一個比山還大的巨人——歐斯。',
      choices: [
        { label: '潛進研究室找出影子的祕密', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 15 },
          win: { text: '霍古巴克的筆記寫著：影子的主人打倒摩利亞，或是讓殭屍吃鹽，影子就會回去。', mark: 'lab', next: 'mansion' },
          lose: { text: '殭屍守衛發現了你們，你們從天窗逃了出去。', next: 'mansion' } },
        { label: '打倒霍古巴克', how: '戰鬥', fight: { npc: 'hogback' },
          win: { text: '霍古巴克躲在桌子底下，把影子的祕密全說了出來。', mark: 'lab', next: 'mansion' },
          lose: { text: '霍古巴克尖叫著叫來了殭屍。', next: 'mansion' } },
      ],
    },
    mansion: {
      place: 'moriaMansion', title: '摩利亞與巨人歐斯',
      text: '王下七武海月光・摩利亞坐在宅邸的大廳，身邊站著塞了別人影子的巨人殭屍歐斯：「我不需要夥伴，影子替我打仗就夠了。」離天亮只剩一個小時。',
      choices: [
        { label: '挑戰月光・摩利亞', how: '戰鬥', fight: { npc: 'moria' },
          win: { text: '摩利亞倒下的那一刻，一千個影子像黑色的鳥一樣，飛回了主人身上。', ending: 'dawn' },
          lose: { text: '摩利亞的影子把你們拖進了黑暗裡。太陽快出來了。', ending: 'sunrise' } },
        { label: '用鹽淨化殭屍，奪回影子', how: '調查', needs: 'salt', check: { attr: 'INT', skill: '觀察', dc: 16 }, easier: [['lab', 3], ['brook', 2]],
          win: { text: '你們把鹽撒向殭屍軍團。影子一個接一個從殭屍嘴裡飛出來，摩利亞的軍隊垮了。', ending: 'dawn' },
          lose: { text: '鹽不夠了，殭屍還有好幾百個。', ending: 'sunrise' } },
        { label: '先救回布魯克的影子就撤', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 15 }, easier: [['lab', 3], ['brook', 2]],
          win: { text: '你們找到了布魯克影子所在的那具殭屍，餵了它一把鹽。布魯克的腳下，又有了影子。', ending: 'brook' },
          lose: { text: '殭屍們擋住了去路。', ending: 'sunrise' } },
      ],
    },
  },
  endings: {
    dawn: { title: '天亮了', text: '太陽升起來了，每個人腳下都有自己的影子。布魯克站在陽光裡拉著小提琴。宅邸外，一個抱著聖經的巨大男人——巴索羅繆・大熊——看了你們一眼，轉身走了。',
      legend: ['在恐怖三桅帆船打倒了王下七武海月光・摩利亞', { civilian: 15, pirate: 12, government: -8 }],
      regard: [['brook', 40, '替他奪回了影子']], questDone: true, xp: 1, beli: 20 },
    brook: { title: '五十年後的影子', text: '布魯克在陽光下流著淚（雖然他沒有眼睛）。摩利亞還在宅邸裡，可是布魯克可以回去找那頭鯨魚了。',
      legend: ['在恐怖三桅帆船替一具骷髏奪回了影子', { civilian: 8 }], regard: [['brook', 35, '替他奪回了影子']], questDone: true, xp: .8, beli: 12 },
    sunrise: { title: '日出', text: '太陽出來了。沒有影子的人在陽光下一點一點化成了霧，布魯克躲回了陰影裡。',
      legend: ['沒能在恐怖三桅帆船奪回影子', { civilian: -4 }], regard: [['brook', -5, '沒能奪回他的影子']], lost: true, xp: .3, beli: 0 },
  },
}

const sabaody: Chapter = {
  island: 'sabaody', title: '天龍人的拍賣會', start: 'grove', canon: 'sabaody', from: [57, 8],
  marks: { track: '被抓走的人魚', rayleigh: '雷利的幫忙', punched: '揍了天龍人', freed: '放走了奴隸', bought: '買下了凱米' },
  scenes: {
    grove: {
      place: 'sabaodyGrove', title: '泡泡飄浮的樹',
      text: '夏波帝的大樹根會冒出泡泡，人們坐著泡泡在島間移動。人魚凱米的朋友哭著說：她被人口販子抓走了，今天下午就要被賣掉。',
      choices: [
        { label: '打聽凱米被帶到了哪裡', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 13 },
          win: { text: '飛魚騎士團把她賣給了拍賣所的迪士可。她會在今天最後一個上台。', mark: 'track', next: 'bar' },
          lose: { text: '人口販子到處都是，誰也不肯開口。', next: 'bar' } },
        { label: '先去找鍍膜師傅', how: '隨行', win: { text: '人們說，最好的鍍膜師傅在一間叫「夏琪的敲竹槓酒吧」的店裡。', next: 'bar' } },
      ],
    },
    bar: {
      place: 'shakkyBar', title: '冥王雷利',
      text: '酒吧裡坐著一個戴眼鏡的白鬍子老人。他叫雷利，是海賊王羅傑的副船長「冥王」。他笑著喝了一口酒：「船要鍍膜，得花三天。」',
      choices: [
        { label: '請雷利幫船鍍膜', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 15 }, easier: [['track', 2]],
          win: { text: '雷利看著你們：「你們的眼睛跟他很像。」他答應了。', mark: 'rayleigh', next: 'auction', regard: [['rayleigh', 20, '讓他想起了老朋友']] },
          lose: { text: '雷利笑著說：先去把你們的事辦完再說。', next: 'auction' } },
        { label: '付錢請他鍍膜', how: '交易', cost: 200_000,
          win: { text: '夏琪收了錢：「這老頭最近手頭緊。」雷利聳聳肩，答應了。', mark: 'rayleigh', next: 'auction' } },
      ],
    },
    auction: {
      place: 'auctionHouse', title: '人口拍賣會',
      text: '拍賣台上，凱米被關在魚缸裡。前排坐著戴著泡泡頭罩的天龍人查爾羅斯聖，他舉起牌子：「五億！」台下沒有人敢再出價。',
      choices: [
        { label: '揍那個天龍人', how: '戰鬥', fight: { name: '天龍人的護衛', faction: 'government', count: 2, lead: '天龍人的護衛隊長' },
          win: { text: '一拳打在查爾羅斯聖的臉上，他飛過了半個會場。全場都嚇呆了——揍了天龍人，海軍大將就會來。', mark: 'punched', next: 'escape',
            legend: ['在夏波帝的拍賣會上揍了天龍人', { government: -40, marine: -20, pirate: 15, civilian: 10 }, true] },
          lose: { text: '護衛把你們壓在地上，查爾羅斯聖拿著槍走了過來。雷利從門口走了進來，所有人都倒下了。', mark: 'punched', next: 'escape' } },
        { label: '在台後偷偷放人', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 17 }, easier: [['track', 3]],
          win: { text: '你們摸到了後台，打開了凱米的魚缸和其他奴隸的鎖。等迪士可發現，人已經不見了。', mark: 'freed', next: 'escape', regard: [['camie', 30, '救了她出來']] },
          lose: { text: '警衛發現了你們，拍賣會亂成一團。', next: 'escape' } },
        { label: '出價買下凱米', how: '交易', cost: 2_000_000,
          win: { text: '查爾羅斯聖瞪著你們：「竟然敢跟我搶？」可是槌子已經落下了。凱米是自由的了。', mark: 'bought', next: 'escape', regard: [['camie', 25, '把她買了下來']] } },
      ],
    },
    escape: {
      place: 'coatingYard', title: '大將來了',
      text: '海軍大將黃猿帶著巨大的「和平主義者」登陸了夏波帝。雷射從天上射下來，每一棵樹都在燒。',
      choices: [
        { label: '跟和平主義者硬碰', how: '戰鬥', fight: { name: '和平主義者', faction: 'government', count: 1, lead: '戰斧的戰桃丸' },
          win: { text: '和平主義者倒在冒煙的樹根上。你們趁亂把船開進了鍍膜工坊。', ending: 'coated' },
          lose: { text: '雷射穿過了你們的身邊，夥伴們被打散到群島各處。', ending: 'scattered' } },
        { label: '讓雷利擋住黃猿，趁機出港', how: '隨行', needs: 'rayleigh',
          win: { text: '雷利一腳踢開了黃猿的光：「去吧，年輕人。」鍍好膜的船沉進了海裡，往魚人島去了。', ending: 'coated' } },
        { label: '躲進遊樂園等風頭過去', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 15 }, easier: [['freed', 3], ['bought', 3]],
          win: { text: '你們在遊樂園的人群裡躲了一整天。海軍找的是揍天龍人的人，不是你們。', ending: 'quiet' },
          lose: { text: '黃猿在高處看見了你們：「哎呀，好可怕。」', ending: 'scattered' } },
      ],
    },
  },
  endings: {
    coated: { title: '往海底去', text: '船罩著一層透明的泡泡，沉進了一萬公尺深的海底。前方是魚人島，再過去就是新世界。',
      legend: ['在夏波帝從海軍大將眼前出了港', { pirate: 12, marine: -8, government: -6 }], regard: [['rayleigh', 20, '撐過了夏波帝的那一天'], ['camie', 20, '沒有丟下她']], questDone: true, xp: 1, beli: 18 },
    quiet: { title: '平安的一天', text: '凱米和她的朋友們回到了海底。夏波帝的人說，那天有人在拍賣所救了好多人，可是沒有人知道是誰。',
      legend: ['在夏波帝的拍賣會上悄悄救走了人', { civilian: 15, all: 4 }], regard: [['camie', 25, '悄悄救了她']], questDone: true, xp: .8, beli: 12 },
    scattered: { title: '四散', text: '光和火裡，夥伴們被打散到了群島各處。你們花了一整天才重新聚在一起。',
      legend: ['在夏波帝被海軍大將打得四散', { marine: 4, pirate: -2 }], lost: true, xp: .4, beli: 0 },
  },
}

const amazonLily: Chapter = {
  island: 'amazonLily', title: '男人禁地', start: 'village',
  marks: { village: '九蛇村的好感', nyon: '尼歐魯的指點', secret: '守住了背上的祕密', arena: '競技場的勝利' },
  scenes: {
    village: {
      place: 'kujaVillage', title: '九蛇村',
      text: '女兒島只住著女人，戰士們個個會用霸氣。瑪格麗特舉著弓，好奇地打量著你們：「外面的人，長得都跟你們一樣嗎？」',
      choices: [
        { label: '老實說明來意', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 13 },
          win: { text: '瑪格麗特偷偷把你們藏進了她家：「被女帝發現的話，你們會被變成石頭的。」', mark: 'village', next: 'forest', regard: [['marguerite', 15, '老實說了來意']] },
          lose: { text: '戰士們拉滿了弓，你們只好逃進了森林。', next: 'forest' } },
        { label: '躲進森林', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 13 },
          win: { text: '你們躲過了巡邏，在森林深處遇見了一個矮小的老婆婆。', next: 'forest' },
          lose: { text: '巨蟒發現了你們，一路追進了森林。', next: 'forest' } },
      ],
    },
    forest: {
      place: 'amazonForest', title: '尼歐魯皇太后',
      text: '前任皇帝尼歐魯說，女帝漢考克和她的兩個妹妹，小時候被抓去當天龍人的奴隸。背上被烙了天龍人的印記。這件事，整座島只有她知道。',
      choices: [
        { label: '答應絕不說出去', how: '說服', check: { attr: 'WIL', dc: 11 },
          win: { text: '尼歐魯點點頭：「女帝不是壞人。她只是怕，怕別人看見她背上的東西。」', mark: 'nyon', next: 'arena', regard: [['nyon', 15, '答應守住祕密']] },
          lose: { text: '尼歐魯看了你們一眼，沒再說下去。', next: 'arena' } },
      ],
    },
    arena: {
      place: 'kujaArena', title: '九蛇競技場',
      text: '你們還是被抓到了競技場。漢考克的妹妹桑達索尼亞和馬里哥爾特變成了巨蛇，衝了上來。打著打著，其中一人背上的衣服被扯破了——',
      choices: [
        { label: '打倒桑達索尼亞', how: '戰鬥', fight: { npc: 'sandersonia' },
          win: { text: '巨蛇倒在場上，觀眾席一片譁然。', mark: 'arena', next: 'castle' },
          lose: { text: '蛇尾把你們甩到了場邊。', next: 'castle' } },
        { label: '擋住大家的視線，蓋住她背上的印記', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 15 }, easier: [['nyon', 4]],
          win: { text: '你們擋在她背後，抓起地上的布蓋住了她。觀眾什麼也沒看見。漢考克在高台上，第一次露出了驚訝的表情。', mark: 'secret', next: 'castle', regard: [['hancock', 30, '替妹妹守住了祕密']] },
          lose: { text: '你們慢了一步，可是觀眾的注意力都在別處。', next: 'castle' } },
      ],
    },
    castle: {
      place: 'kujaCastle', title: '女帝的房間',
      text: '漢考克把你們叫進了房間。她背對著你們，聲音在發抖：「你們看見了吧？」',
      choices: [
        { label: '答應永遠守住這個祕密', how: '說服', needs: 'secret',
          win: { text: '漢考克轉過身，臉紅得像要燒起來。她說，你們想去哪裡，九蛇的船都會送你們去——就算是推進城。', ending: 'trust' } },
        { label: '請女帝幫忙', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 17 }, easier: [['arena', 3], ['village', 2], ['nyon', 2]],
          win: { text: '漢考克哼了一聲：「這只是一時心血來潮。」可是她已經叫人準備好了船。', ending: 'trust' },
          lose: { text: '「看了不該看的東西，就變成石頭吧。」', ending: 'stone' } },
        { label: '挑戰女帝', how: '戰鬥', fight: { npc: 'hancock' },
          win: { text: '漢考克單膝跪在地上，戰士們都不敢出聲。她擦掉嘴角的血：「……說吧，你們要什麼。」', ending: 'respect' },
          lose: { text: '「甜甜的誘惑」——你們變成了石像。', ending: 'stone' } },
      ],
    },
  },
  endings: {
    trust: { title: '女帝的信任', text: '九蛇海賊團的船駛向無風帶。漢考克站在船頭，說這只是順路。',
      legend: ['在女兒島得到了女帝漢考克的信任', { pirate: 10, civilian: 4 }], regard: [['hancock', 40, '守住了她的祕密'], ['nyon', 20, '沒有辜負她']], questDone: true, xp: 1, beli: 16 },
    respect: { title: '戰士的敬意', text: '九蛇的戰士們服了你們。女帝雖然氣得咬牙，還是派了船送你們離開。',
      legend: ['在女兒島正面打倒了女帝漢考克', { pirate: 14, government: -4 }], regard: [['hancock', 10, '在她面前站著不倒'], ['marguerite', 15, '是真正的戰士']], questDone: true, xp: 1, beli: 16 },
    stone: { title: '石像', text: '你們變成了石像，過了半天才被尼歐魯偷偷解開，丟上了一條小船。',
      legend: ['在女兒島被女帝變成了石像', { pirate: -3 }], regard: [['hancock', -10, '看了不該看的東西']], lost: true, xp: .3, beli: 0 },
  },
}

export const grandChapters: Partial<Record<IslandId, Chapter>> = {
  whiskyPeak, littleGarden, drum, jaya, skypiea, water7, eniesLobby, thrillerBark, sabaody, amazonLily,
}
