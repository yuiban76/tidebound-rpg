// New World chapters: Fishman Island to Wano (see chapters.ts for the shape). Dressrosa and Wano also have saga
// goals (newworld.ts); choices here reach those goals too, so both systems tell the same story.
import type { IslandId } from '../shared/protocol.ts'
import type { Chapter } from './chapters.ts'

const fishmanIsland: Chapter = {
  island: 'fishmanIsland', title: '一萬公尺深的仇恨', start: 'cafe', from: [804, 8],
  marks: { prophecy: '夏莉夫人的預言', drug: '能量強化藥的祕密', royals: '救了王族', princes: '王子們的信任' },
  scenes: {
    cafe: {
      place: 'mermaidCafe', title: '夏莉夫人的預言',
      text: '人魚咖啡廳的老闆夏莉夫人會看水晶球。她叼著菸，看著你們，手上的水晶球忽然起了霧。',
      choices: [
        { label: '請她占卜', how: '調查', check: { attr: 'INT', skill: '觀察', dc: 12 },
          win: { text: '「我看見一個戴草帽的人毀了魚人島……」夏莉夫人的手在抖。水晶球裡還有另一張臉：霍迪・瓊斯，他在廣場上笑。', mark: 'prophecy', next: 'district' },
          lose: { text: '水晶球裡只有一片海。夏莉夫人把它收了起來。', next: 'district' } },
        { label: '去魚人街看看', how: '隨行', win: { text: '魚人街是島上最暗的地方。牆上畫著一個魚人的臉，下面寫著「讓人類下跪」。', next: 'district' } },
      ],
    },
    district: {
      place: 'fishmanDistrict', title: '魚人街',
      text: '霍迪・瓊斯的新魚人海賊團在這裡集結。他們不是被人類欺負過的一代——他們只是從小被教會了恨。每個人的口袋裡，都裝著一瓶紅色的藥丸。',
      choices: [
        { label: '查出那些藥丸是什麼', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 15 },
          win: { text: '藥丸叫「能量強化藥」，吃一顆力氣翻十倍，吃多了會把命也吃掉。霍迪打算吃著它去攻打龍宮城。', mark: 'drug', next: 'palace' },
          lose: { text: '你們被發現了，只好從下水道逃出魚人街。', next: 'palace' } },
        { label: '和新魚人海賊團打一架', how: '戰鬥', fight: { name: '新魚人海賊團員', faction: 'pirate', count: 3, lead: '新魚人海賊團幹部' },
          win: { text: '海賊團員倒了一地，他們罵著逃回了霍迪身邊。', next: 'palace' },
          lose: { text: '吃了藥的魚人力氣大得嚇人。你們被丟出了魚人街。', next: 'palace' } },
      ],
    },
    palace: {
      place: 'ryugu', title: '龍宮城淪陷',
      text: '新魚人海賊團攻進了龍宮城，尼普頓國王被綁走了。白星公主躲在硬殼塔裡哭，鯊星王子帶著弟弟們守在宮門前。',
      choices: [
        { label: '救出尼普頓國王', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 17 }, easier: [['drug', 2]],
          win: { text: '你們砍斷了綁著國王的鎖鏈。尼普頓摸著鬍子大笑：「好樣的！」', mark: 'royals', next: 'plaza', regard: [['neptune', 25, '把他從新魚人海賊團手裡救了出來']] },
          lose: { text: '國王被押往中央廣場，霍迪要當著全國人的面處刑。', next: 'plaza' } },
        { label: '保護白星公主', how: '戰鬥', fight: { name: '新魚人海賊團員', faction: 'pirate', count: 2, lead: '霍迪的親衛' },
          win: { text: '白星從塔裡探出頭，哭著說謝謝。她是全島最大的人魚，卻最膽小。', mark: 'royals', next: 'plaza', regard: [['shirahoshi', 30, '保護了她']] },
          lose: { text: '白星被逼出了硬殼塔。', next: 'plaza' } },
        { label: '和鯊星王子一起守城', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 15 },
          win: { text: '鯊星握住了你們的手：「母親一直說，人類和魚人可以一起活。」', mark: 'princes', next: 'plaza', regard: [['fukaboshi', 25, '和他一起守住了龍宮城']] },
          lose: { text: '王子們不相信人類，你們只好自己往廣場去。', next: 'plaza' } },
      ],
    },
    plaza: {
      place: 'fishmanPlaza', title: '中央廣場',
      text: '霍迪站在廣場上，要在全國人民面前處刑國王。頭頂上，一艘巨大的方舟「諾亞」正往魚人島砸下來。',
      choices: [
        { label: '挑戰霍迪・瓊斯', how: '戰鬥', fight: { npc: 'hody' },
          win: { text: '霍迪倒在廣場的正中間。他的牙齒碎了，藥也吃光了——只剩下一個被仇恨養大的年輕魚人。', ending: 'sun' },
          lose: { text: '霍迪又吞了一把藥，你們被打出了廣場。', ending: 'fallen' } },
        { label: '對著廣場上的人說話', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 18 }, easier: [['royals', 3], ['princes', 3], ['drug', 3], ['prophecy', 2]],
          win: { text: '你們拿出霍迪的藥丸，說出它的祕密。廣場上的人一個接一個站到了國王那邊。', ending: 'sun' },
          lose: { text: '人群只看見你們是人類。', ending: 'fallen' } },
        { label: '讓白星呼喚海王類', how: '說服', needs: 'royals', check: { attr: 'WIL', dc: 15 },
          win: { text: '白星閉上眼睛，海王類從深海游了上來，一起撐住了往下掉的諾亞。', ending: 'noah' },
          lose: { text: '白星嚇得發不出聲音。', ending: 'fallen' } },
      ],
    },
  },
  endings: {
    sun: { title: '太陽下的一步', text: '新魚人海賊團垮了。那天，有個受傷的人類需要輸血，一個魚人捲起了袖子——人類和魚人之間，跨出了一小步。',
      legend: ['在魚人島打倒了霍迪・瓊斯，保住了龍宮城', { civilian: 22, all: 8, pirate: 6 }],
      regard: [['neptune', 35, '救了魚人島'], ['fukaboshi', 30, '保住了王國'], ['shirahoshi', 30, '救了她的國家']], questDone: true, xp: 1, beli: 25 },
    noah: { title: '撐住諾亞', text: '諾亞停在了魚人島的頭頂上。海王類們聽見了白星的聲音——人們說，那是古代的「海神」。',
      legend: ['在魚人島擋下了往下砸的方舟諾亞', { civilian: 20, all: 6 }], regard: [['shirahoshi', 40, '陪她撐住了諾亞'], ['neptune', 25, '救了魚人島']], questDone: true, xp: 1, beli: 20 },
    fallen: { title: '仇恨的勝利', text: '龍宮城被霍迪佔了。廣場上的人說：看吧，人類果然靠不住。',
      legend: ['沒能阻止霍迪・瓊斯佔領龍宮城', { civilian: -6 }], regard: [['fukaboshi', -8, '沒能守住王國']], lost: true, xp: .4, beli: 0 },
  },
}

const punkHazard: Chapter = {
  island: 'punkHazard', title: '燃燒與冰封之島', start: 'shore', from: [810, 12],
  marks: { law: '和羅結盟', candy: '糖果的祕密', kids: '孩子們的信任' },
  scenes: {
    shore: {
      place: 'phShore', title: '一半火、一半冰',
      text: '龐克哈薩特的一半在燃燒，另一半結著冰。一個戴著斑點帽的男人坐在雪地上——王下七武海特拉法爾加・羅。霧裡傳來孩子的哭聲。',
      choices: [
        { label: '和羅結盟', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 15 },
          win: { text: '羅看了你們很久：「目標是打倒一個四皇。先從這座島上的凱薩開始。」', mark: 'law', next: 'lab', regard: [['law', 20, '和他結盟']] },
          lose: { text: '羅站起來就走：「我不需要拖油瓶。」', next: 'lab' } },
        { label: '循著孩子的哭聲走', how: '隨行', win: { text: '哭聲來自研究所。一群比大人還高的孩子，被關在裡面。', next: 'lab' } },
      ],
    },
    lab: {
      place: 'phLab', title: '凱薩的研究所',
      text: '科學家凱薩・克朗說他在「治病」，孩子們都很喜歡他每天發的糖果。秘書莫內戴著眼鏡，笑得很溫柔。',
      choices: [
        { label: '查出糖果裡放了什麼', how: '調查', check: { attr: 'INT', skill: '醫術', dc: 15 },
          win: { text: '糖果裡有讓人上癮的藥。孩子們被做成巨人兵器的實驗品，吃不到糖就會痛得打滾。', mark: 'candy', next: 'gas' },
          lose: { text: '你們看不出糖果有什麼問題。', next: 'gas' } },
        { label: '打倒莫內', how: '戰鬥', fight: { npc: 'monet' },
          win: { text: '莫內的雪化成了水。研究所的門打開了。', next: 'gas' },
          lose: { text: '暴風雪把你們捲出了研究所。', next: 'gas' } },
        { label: '把孩子們帶出研究所', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 16 }, easier: [['candy', 3], ['law', 2]],
          win: { text: '最大的孩子牽起了你們的手：「我們想回家。」', mark: 'kids', next: 'gas', regard: [['tashigi', 15, '救了孩子們']] },
          lose: { text: '孩子們哭著說要吃糖，不肯走。', next: 'gas' } },
      ],
    },
    gas: {
      place: 'phLab', title: '死之國',
      text: '凱薩放出了毒氣「死之國」。紫色的霧從火山往下流，碰到的東西全都變成石頭。整座島只剩研究所一個出口。',
      choices: [
        { label: '挑戰凱薩・克朗', how: '戰鬥', fight: { npc: 'caesar' },
          win: { text: '凱薩被打得鼻涕直流。他按下的毒氣開關停了下來。', ending: 'cured' },
          lose: { text: '凱薩抽走了你們身邊的氧氣。', ending: 'gas' } },
        { label: '關掉毒氣的閥門', how: '調查', check: { attr: 'INT', skill: '工藝', dc: 17 }, easier: [['law', 3], ['candy', 2]],
          win: { text: '閥門鎖死了。毒氣停在研究所的門外，再也流不進來。', ending: 'cured' },
          lose: { text: '閥門卡住了。', ending: 'gas' } },
        { label: '帶著孩子們衝出隧道', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 16 }, easier: [['kids', 4], ['law', 2]],
          win: { text: '你們抱著最小的孩子，在毒氣追上之前衝出了隧道。海軍的船就在岸邊。', ending: 'tunnel' },
          lose: { text: '隧道的門關上了。', ending: 'gas' } },
      ],
    },
  },
  endings: {
    cured: { title: '回家的路', text: '凱薩被綁了起來。孩子們被海軍帶回家，維加龐克的人說，藥效可以慢慢治好。',
      legend: ['在龐克哈薩特打倒了凱薩・克朗，救出了被關的孩子', { civilian: 20, all: 6, marine: 4 }], regard: [['tashigi', 25, '救了孩子們'], ['law', 15, '一起完成了第一步']], questDone: true, xp: 1, beli: 22 },
    tunnel: { title: '隧道的盡頭', text: '孩子們全都出來了。凱薩還在研究所裡大叫，可是他的實驗品一個也不剩了。',
      legend: ['在龐克哈薩特帶著孩子們逃出了毒氣', { civilian: 18, all: 5 }], regard: [['tashigi', 30, '救了孩子們']], questDone: true, xp: .9, beli: 18 },
    gas: { title: '紫色的霧', text: '毒氣淹沒了研究所。海軍趕到時，只救出了一半的孩子。',
      legend: ['沒能擋下龐克哈薩特的毒氣', { civilian: -5 }], regard: [['tashigi', -5, '沒能救出所有孩子']], lost: true, xp: .4, beli: 0 },
  },
}

const dressrosa: Chapter = {
  island: 'dressrosa', title: '謊言王國', start: 'acacia', from: [813, 8],
  marks: { viola: '薇歐拉的眼睛', tontatta: '小人族的戰友', rebecca: '保護了蕾貝卡', spell: '解開了砂糖的詛咒', palace: '攻上了王宮' },
  scenes: {
    acacia: {
      place: 'acacia', title: '玩具與人的國家',
      text: '德雷斯羅薩的街上，玩具和人一起生活：會走路的士兵、會說話的布偶。可是大家都說，從來沒有人記得玩具是從哪裡來的。',
      choices: [
        { label: '聽薇歐拉說這個國家的祕密', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 15 },
          win: { text: '薇歐拉能看穿很遠的地方：「玩具都是被變成玩具的人。他們的家人，連他們的名字都忘了。」', mark: 'viola', next: 'green', regard: [['viola', 15, '聽她說出了真相']] },
          lose: { text: '薇歐拉笑著跳完一支舞，什麼也沒說。', next: 'green' } },
        { label: '去綠地', how: '隨行', win: { text: '綠地的森林裡，有很多拇指大的小人在跑來跑去。', next: 'green' } },
        { label: '去科羅西姆競技場', how: '隨行', win: { text: '競技場的獎品是燒燒果實，全世界的鬥士都來了。', next: 'corrida' } },
      ],
    },
    green: {
      place: 'greenBit', title: '綠地的小人族',
      text: '小人族的戰士雷歐說，他們的公主被國王騙進了玩具之家。他們打算今天把所有被變成玩具的人救出來。',
      choices: [
        { label: '護送小人族的戰士', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 16 },
          win: { text: '你們帶著小人族穿過守衛的眼線，一個也沒被抓到。', mark: 'tontatta', next: 'toys', flags: ['saga:dr.tontatta'], regard: [['leo', 20, '一起作戰']] },
          lose: { text: '守衛太多了，你們只好先退回綠地。', next: 'toys' } },
        { label: '答應和雷歐一起作戰', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 13 },
          win: { text: '雷歐用針線在你們的袖子上縫了一個記號：「戰友！」', mark: 'tontatta', next: 'toys', regard: [['leo', 15, '答應一起作戰']] },
          lose: { text: '小人族很容易相信人，卻怕你們是國王的人。', next: 'toys' } },
      ],
    },
    corrida: {
      place: 'corrida', title: '科羅西姆競技場',
      text: '競技場的蕾貝卡穿著破爛的盔甲，只用刀背打人。觀眾都在噓她——她是前國王力庫的孫女。陪她作戰的，只有一個獨腳的玩具士兵。',
      choices: [
        { label: '保護蕾貝卡', how: '戰鬥', fight: { name: '競技場的鬥士', faction: 'pirate', count: 3, lead: '競技場的冠軍鬥士' },
          win: { text: '你們擋下了衝向蕾貝卡的每一把刀。她第一次在競技場上沒有受傷。', mark: 'rebecca', next: 'toys', flags: ['saga:dr.rebecca'], regard: [['rebecca', 25, '在競技場保護了她']] },
          lose: { text: '鬥士太多了，你們被擠出了擂台。', next: 'toys' } },
        { label: '挑戰迪亞曼帝', how: '戰鬥', fight: { npc: 'diamante' },
          win: { text: '競技場的英雄迪亞曼帝倒在沙地上，觀眾鴉雀無聲。', next: 'toys' },
          lose: { text: '迪亞曼帝的披風變成了鐵，把你們掃出了場外。', next: 'toys' } },
      ],
    },
    toys: {
      place: 'toyHouse', title: '玩具之家',
      text: '玩具之家的地下，一個吃著葡萄的小女孩——砂糖——只要碰一下，就能把人變成玩具，再讓所有人忘記那個人。',
      choices: [
        { label: '搶先嚇昏砂糖', how: '潛入', check: { attr: 'PER', skill: '觀察', dc: 17 }, easier: [['tontatta', 3], ['viola', 2]],
          win: { text: '你們把一顆辣到不行的東西塞進了她的葡萄裡。砂糖尖叫一聲昏了過去，整個國家的玩具一起變回了人。', mark: 'spell', next: 'palace', flags: ['saga:dr.toys'] },
          lose: { text: '砂糖的手碰到了你們身邊的小人族戰士。他變成了玩具。', next: 'palace' } },
        { label: '打倒砂糖', how: '戰鬥', fight: { npc: 'sugar' },
          win: { text: '砂糖昏了過去。玩具們一個個變回了人，大家忽然想起了被忘記的家人。', mark: 'spell', next: 'palace', flags: ['saga:dr.toys'] },
          lose: { text: '你們差點也被變成玩具。', next: 'palace' } },
      ],
    },
    palace: {
      place: 'drPalace', title: '王宮的高台',
      text: '國王多佛朗明哥坐在高台上，笑著看底下亂成一團。石頭巨人皮卡擋住了上王宮的路。',
      choices: [
        { label: '攻上王宮的高台', how: '戰鬥', check: { attr: 'STR', skill: '格鬥', dc: 19 }, easier: [['spell', 3], ['rebecca', 2], ['tontatta', 2]],
          win: { text: '你們一路殺上王宮的高台，多佛朗明哥第一次收起了笑容。', mark: 'palace', next: 'cage', flags: ['saga:dr.palace'] },
          lose: { text: '石頭巨人擋住了階梯，你們被打了下來。', next: 'cage' } },
        { label: '挑戰托雷波爾', how: '戰鬥', fight: { npc: 'trebol' },
          win: { text: '黏糊糊的托雷波爾倒下了。階梯上再也沒有人擋路。', mark: 'palace', next: 'cage' },
          lose: { text: '黏液把你們黏在了台階上。', next: 'cage' } },
      ],
    },
    cage: {
      place: 'acacia', title: '鳥籠',
      text: '多佛朗明哥的線從天上落下，把整個國家關進了一個巨大的「鳥籠」。籠子在慢慢收緊，碰到線的東西都會被切開。',
      choices: [
        { label: '挑戰多佛朗明哥', how: '戰鬥', fight: { npc: 'doflamingo' },
          win: { text: '天夜叉倒下了，鳥籠的線一根根斷掉，飄進了風裡。', ending: 'freed' },
          lose: { text: '線越收越緊。', ending: 'cage' } },
        { label: '撐住鳥籠下的居民', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 17 }, easier: [['spell', 3], ['viola', 2], ['rebecca', 2]],
          win: { text: '你們帶著居民往鳥籠的中心退，一路上沒有人被線碰到。籠子停下的時候，大家都還活著。', ending: 'held', flags: ['saga:dr.birdcage'] },
          lose: { text: '人群慌成一團。', ending: 'cage' } },
        { label: '把真相傳遍全國', how: '說服', needs: 'spell', check: { attr: 'WIL', skill: '說服', dc: 15 }, easier: [['palace', 3]],
          win: { text: '變回人的人們站在街上，大聲說出自己的名字。國王的謊言在一天之內垮了，家族的人一個個被自己的國民圍住。', ending: 'truth' },
          lose: { text: '大家還在害怕國王的線。', ending: 'cage' } },
      ],
    },
  },
  endings: {
    freed: { title: '鳥籠落下', text: '多佛朗明哥被押走了。力庫王回到了王宮，國民們在雨裡哭著唱歌。',
      legend: ['在德雷斯羅薩打倒了天夜叉多佛朗明哥', { civilian: 25, all: 10, pirate: 12, government: -10 }],
      regard: [['riku', 40, '把國家還給了他'], ['rebecca', 35, '救了她的國家'], ['viola', 30, '救了她的國家'], ['leo', 30, '救出了小人族的公主']], questDone: true, xp: 1, beli: 30 },
    held: { title: '籠中的人們', text: '鳥籠收到了最後一刻才停住。犧牲很多，但活下來的人比誰都多。',
      legend: ['在德雷斯羅薩的鳥籠下保住了居民', { civilian: 22, all: 6 }], regard: [['riku', 25, '保住了國民'], ['viola', 20, '保住了國民']], questDone: true, xp: .9, beli: 22 },
    truth: { title: '被想起的名字', text: '整個國家想起了被忘記的人。唐吉訶德家族在自己的國民面前抬不起頭，倉皇逃出了德雷斯羅薩。',
      legend: ['在德雷斯羅薩揭穿了國王的謊言', { civilian: 22, all: 6, tyrant: -10 }], regard: [['leo', 30, '救出了小人族'], ['riku', 30, '讓大家想起了真相']], questDone: true, xp: .9, beli: 22 },
    cage: { title: '收緊的鳥籠', text: '鳥籠收緊了。德雷斯羅薩的人們，到最後都沒能看見籠子外面的天空。',
      legend: ['沒能阻止德雷斯羅薩的鳥籠', { civilian: -6 }], regard: [['riku', -8, '沒能救下國家']], lost: true, xp: .4, beli: 0 },
  },
}

const zou: Chapter = {
  island: 'zou', title: '巨象背上的國家', start: 'foot', from: [819, 18],
  marks: { lift: '哨兵的升降梯', healed: '治好了中毒的人', story: '那天的事' },
  scenes: {
    foot: {
      place: 'zouFoot', title: '巨象的腳',
      text: '佐烏是一頭走了一千年的巨象，國家就在牠的背上。你們抬頭看，象腿高得看不到頂。',
      choices: [
        { label: '徒手爬上象腿', how: '戰鬥', check: { attr: 'STR', dc: 14 },
          win: { text: '爬了大半天，你們終於翻上了象背。', next: 'mokomo' },
          lose: { text: '爬到一半滑了下來，毛皮族的哨兵放下了一條繩子。', next: 'mokomo' } },
        { label: '請毛皮族的哨兵放下升降梯', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 13 },
          win: { text: '哨兵看了看你們，放下了升降梯：「你們不是那些人。」', mark: 'lift', next: 'mokomo' },
          lose: { text: '哨兵舉起了武器，你們只好自己爬。', next: 'mokomo' } },
      ],
    },
    mokomo: {
      place: 'mokomo', title: '受傷的莫可莫公國',
      text: '莫可莫公國到處是傷兵。半個月前，百獸海賊團的「旱災」傑克來找一個叫雷藏的忍者，放了毒氣，把城打成了廢墟。犬嵐公爵少了一條腿。',
      choices: [
        { label: '照顧中毒的毛皮族', how: '調查', check: { attr: 'INT', skill: '醫術', dc: 15 },
          win: { text: '你們熬了一整夜的藥。天亮時，卡洛特從床上坐了起來，兔耳朵抖了抖。', mark: 'healed', next: 'forest', regard: [['carrot', 25, '治好了她'], ['wanda', 20, '救了她的同伴']] },
          lose: { text: '毒太深了，你們只能讓大家好過一點。', next: 'forest' } },
        { label: '聽犬嵐公爵說那天的事', how: '隨行',
          win: { text: '「傑克問了五天，我們一個字也沒說。」犬嵐說，雷藏是光月家的家臣，是他們的朋友。毛皮族寧可死，也不出賣朋友。', mark: 'story', next: 'forest' } },
      ],
    },
    forest: {
      place: 'whaleForest', title: '鯨之森',
      text: '鯨之森的深處，忍者雷藏被藏在一塊紅色的大石頭旁邊——那是記載著通往最後之島的路標歷史本文。海平線上，傑克的艦隊回來了。',
      choices: [
        { label: '挑戰傑克', how: '戰鬥', fight: { npc: 'jack' },
          win: { text: '傑克從象腿上摔進了海裡。毛皮族的戰士們在城牆上吼了起來。', ending: 'drought' },
          lose: { text: '傑克的毒氣彈落在了城裡。', ending: 'gas' } },
        { label: '請巨象把傑克的船打下去', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 18 }, easier: [['story', 3], ['healed', 2], ['lift', 1]],
          win: { text: '巨象聽見了。牠抬起長鼻子，一下就把傑克的艦隊打沉了。', ending: 'zunesha' },
          lose: { text: '巨象沒有回應。', ending: 'gas' } },
        { label: '說出雷藏的下落，換大家平安', how: '交易',
          win: { text: '你們把雷藏的下落告訴了傑克。艦隊停止了砲擊——毛皮族的人看著你們，再也沒有說一句話。', ending: 'betray' } },
      ],
    },
  },
  endings: {
    drought: { title: '旱災落海', text: '傑克的艦隊退走了。犬嵐公爵和貓蝮蛇老大一起向你們行禮，雷藏帶你們去看了那塊紅色的石頭。',
      legend: ['在佐烏打退了百獸海賊團的傑克', { civilian: 18, pirate: 10, tyrant: -10 }], regard: [['inuarashi', 35, '守住了佐烏'], ['nekomamushi', 35, '守住了佐烏'], ['raizo', 30, '守住了他']], questDone: true, xp: 1, beli: 25 },
    zunesha: { title: '巨象的長鼻', text: '一千年來，巨象第一次出手。毛皮族說，牠聽得見你們的聲音。',
      legend: ['在佐烏讓巨象出手打沉了傑克的艦隊', { civilian: 18, all: 5 }], regard: [['inuarashi', 30, '守住了佐烏'], ['raizo', 25, '守住了他']], questDone: true, xp: 1, beli: 22 },
    betray: { title: '出賣', text: '傑克找到了鯨之森，可是雷藏早就換了地方。毛皮族的人把你們送下了象腿：「我們的國家不歡迎出賣朋友的人。」',
      legend: ['在佐烏向百獸海賊團出賣了毛皮族的朋友', { civilian: -15, pirate: -8, tyrant: 8 }],
      regard: [['inuarashi', -70, '出賣了朋友'], ['nekomamushi', -70, '出賣了朋友'], ['carrot', -50, '出賣了朋友'], ['wanda', -50, '出賣了朋友']], lost: true, xp: .3, beli: 0 },
    gas: { title: '毒氣', text: '毒氣又一次落在了莫可莫公國。毛皮族撐了下來，可是城牆塌了一半。',
      legend: ['沒能擋下傑克的第二次襲擊', { civilian: -4 }], regard: [['inuarashi', -5, '沒能守住佐烏']], lost: true, xp: .4, beli: 0 },
  },
}

const wholeCake: Chapter = {
  island: 'wholeCake', title: '四皇的茶會', start: 'woods', from: [829, 8],
  marks: { path: '森林的近路', pudding: '布丁的計畫', bege: '和培基結盟', photo: '卡門媽媽的照片', groom: '救出了新郎' },
  scenes: {
    woods: {
      place: 'seducingWoods', title: '誘惑之森',
      text: '蛋糕島的森林會說話。樹木、花和雲都有靈魂，是夏洛特・玲玲用自己的壽命分給它們的。森林只會讓你們迷路。',
      choices: [
        { label: '找出森林的近路', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 15 },
          win: { text: '你們發現每一棵樹都在偷看你們。只要對著樹說「我要往回走」，它們就會指向城裡。', mark: 'path', next: 'city' },
          lose: { text: '你們在森林裡繞了一天，最後被一朵花指了路。', next: 'city' } },
        { label: '挑戰夏洛特・克力架', how: '戰鬥', fight: { npc: 'cracker' },
          win: { text: '一千條手臂的餅乾兵碎了一地。克力架的本人終於從盔甲裡走了出來，然後倒下了。', next: 'city' },
          lose: { text: '餅乾兵怎麼打都打不完，你們只好往城裡逃。', next: 'city' } },
      ],
    },
    city: {
      place: 'sweetCity', title: '甜點之城',
      text: '城裡的牆是餅乾，河裡流的是果汁。明天的茶會上，夏洛特・布丁要嫁給杰爾馬王國的王子。所有人都說，她是全家最溫柔的女兒。',
      choices: [
        { label: '偷聽布丁說話', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 16 },
          win: { text: '布丁對著電話蟲大笑：「婚禮上親吻的那一刻，媽媽會一槍打爆新郎的頭。」她額頭上，有一隻第三隻眼睛。', mark: 'pudding', next: 'chateau' },
          lose: { text: '布丁回頭看了你們一眼，笑得很甜。', next: 'chateau' } },
        { label: '和卡彭・培基秘密結盟', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 16 },
          win: { text: '培基點了根雪茄：「我要殺的是玲玲。你們要救的人，我順便帶走。」', mark: 'bege', next: 'chateau', regard: [['bege', 15, '和他結盟']] },
          lose: { text: '培基笑著搖頭：「你們還不夠格。」', next: 'chateau' } },
      ],
    },
    chateau: {
      place: 'wcChateau', title: '茶會',
      text: '茶會開始了。四皇夏洛特・玲玲坐在最高的位子上，牆上掛著一張照片——卡門媽媽，她小時候唯一的親人。',
      choices: [
        { label: '打碎卡門媽媽的照片', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 18 }, easier: [['bege', 3], ['pudding', 2]],
          win: { text: '照片碎了。玲玲發出一聲讓整座島都在晃的尖叫，所有孩子都倒在了地上。', mark: 'photo', next: 'escape' },
          lose: { text: '你們被佩洛斯佩洛的糖果困住了。', next: 'escape' } },
        { label: '在婚禮上救出新郎', how: '戰鬥', fight: { npc: 'perospero' },
          win: { text: '佩洛斯佩洛的糖果碎了。新郎抱起了新娘就跑——這場婚禮誰也沒死。', mark: 'groom', next: 'escape' },
          lose: { text: '糖果把你們黏在了地上。', next: 'escape' } },
        { label: '直接挑戰四皇', how: '戰鬥', fight: { npc: 'bigMom' },
          win: { text: '四皇夏洛特・玲玲倒在自己的茶會上。整座蛋糕島都安靜了。', ending: 'emperor' },
          lose: { text: '「生命或是壽命？」——你們的壽命被搶走了好幾年。', ending: 'caught' } },
      ],
    },
    escape: {
      place: 'wcPort', title: '逃出托特蘭',
      text: '整個夏洛特家都在追你們。港口前，有一個圍著圍巾的高大男人擋住了路——夏洛特・卡塔克利，能看見未來的人。',
      choices: [
        { label: '和卡塔克利一對一', how: '戰鬥', fight: { npc: 'katakuri' },
          win: { text: '卡塔克利單膝跪地，他第一次看不見下一秒會發生什麼。他沒有再站起來擋你們。', ending: 'escape' },
          lose: { text: '麻糬像海浪一樣把你們推回了城裡。', ending: 'caught' } },
        { label: '搭上培基的船突圍', how: '潛入', needs: 'bege', check: { attr: 'INT', skill: '航海', dc: 16 }, easier: [['photo', 3]],
          win: { text: '培基的城堡變回了船。你們衝出了港口，後面追來的船被海浪打翻了。', ending: 'escape' },
          lose: { text: '港口被封住了。', ending: 'caught' } },
        { label: '請布丁烤一個新的婚禮蛋糕', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 17 }, easier: [['pudding', 3], ['groom', 3]],
          win: { text: '布丁咬著嘴唇，答應了。玲玲餓得發狂，追在你們身後——只要蛋糕送到，她就會停下來。蛋糕送到了。', ending: 'cake' },
          lose: { text: '布丁哭著跑走了。', ending: 'caught' } },
      ],
    },
  },
  endings: {
    escape: { title: '突破托特蘭', text: '蛋糕島在身後越來越小。夏洛特家的懸賞令，明天就會貼遍新世界。',
      legend: ['從四皇夏洛特・玲玲的茶會上闖了出來', { pirate: 18, tyrant: -12, marine: -4 }], regard: [['bege', 15, '一起逃了出來'], ['katakuri', 10, '在他面前站著不倒']], questDone: true, xp: 1, beli: 30 },
    cake: { title: '婚禮蛋糕', text: '玲玲吃到了蛋糕，終於安靜下來。布丁站在岸上，看著你們的船走遠，沒有說話。',
      legend: ['在蛋糕島用一個蛋糕讓四皇停了下來', { pirate: 12, civilian: 6 }], regard: [['pudding', 30, '讓她做了一件好事']], questDone: true, xp: 1, beli: 25 },
    emperor: { title: '四皇倒下', text: '夏洛特・玲玲倒在自己的茶會上。這件事登上了全世界的報紙——你們的懸賞金跟著翻了好幾倍。',
      legend: ['在蛋糕島打倒了四皇夏洛特・玲玲', { pirate: 30, tyrant: -25, marine: -10, government: -10 }], regard: [['bege', 25, '打倒了玲玲']], questDone: true, xp: 1.2, beli: 40 },
    caught: { title: '被抓住的人', text: '你們被關進了蛋糕島的牢房。過了一夜，培基的人才把你們偷偷放了出來。',
      legend: ['在蛋糕島被夏洛特家抓住了', { tyrant: 6, pirate: -4 }], lost: true, xp: .4, beli: 0 },
  },
}

const wano: Chapter = {
  island: 'wano', title: '和之國開國', start: 'kuri', from: [834, 10],
  marks: { allies: '九里的同伴', oden: '光月御田的故事', capital: '守住了花之都', denjiro: '狂死郎的真面目', udon: '兔丼的囚犯們', orochi: '抓到了大蛇', calamity: '打倒了大看板', yamato: '大和的劍' },
  scenes: {
    kuri: {
      place: 'kuri', title: '九里的荒野',
      text: '九里的河水被工廠的毒染黑了，田裡長不出米。二十年前，這裡的大名光月御田被黑炭大蛇和凱多燒死在油鍋裡。他死前說：「二十年後，和之國會開國。」',
      choices: [
        { label: '在九里集結同伴', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 17 },
          win: { text: '你們走遍九里的村子，說服了一個又一個不敢抬頭的人。火祭之夜，他們都會來。', mark: 'allies', next: 'capital', flags: ['saga:wn.allies'] },
          lose: { text: '村民說二十年前也有人這麼說過，最後什麼都沒變。', next: 'capital' } },
        { label: '聽菊之丞說二十年前的事', how: '隨行',
          win: { text: '菊之丞說，御田在油鍋裡撐了一個小時，把九個家臣舉在頭上。他們穿越了二十年的時間，就是為了今天。', mark: 'oden', next: 'capital', regard: [['kiku', 20, '聽完了光月家的故事']] } },
      ],
    },
    capital: {
      place: 'flowerCapital', title: '花之都',
      text: '花之都的燈籠很亮，城外的人卻在餓肚子。將軍黑炭大蛇住在城裡，守衛他的是一個叫狂死郎的劍客。',
      choices: [
        { label: '保護花之都的居民', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 16 },
          win: { text: '你們把花之都的居民帶到了安全的地方，火祭之夜不會有人被牽連。', mark: 'capital', next: 'udon', flags: ['saga:wn.capital'] },
          lose: { text: '居民不相信外國人，你們只勸動了幾戶人家。', next: 'udon' } },
        { label: '看穿狂死郎的真面目', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 18 }, easier: [['oden', 3]],
          win: { text: '狂死郎的刀法裡，有光月家的影子。他把面具摘下來：「我是傳次郎，御田大人的家臣。這二十年，我一直在等。」', mark: 'denjiro', next: 'udon', regard: [['denjiro', 20, '看穿了他的二十年']] },
          lose: { text: '狂死郎的笑容什麼也看不出來。', next: 'udon' } },
      ],
    },
    udon: {
      place: 'udon', title: '兔丼監獄',
      text: '兔丼的採石場裡關著幾千個囚犯，看守是百獸海賊團。犯人們吃不到飯，有一個餓得只剩骨頭的河童武士——河松——還是挺直了背坐在牢裡。',
      choices: [
        { label: '攻佔兔丼監獄', how: '戰鬥', fight: { name: '百獸海賊團的 Gifters', faction: 'tyrant', count: 3, lead: '兔丼的典獄長' },
          win: { text: '你們打倒了採石場的看守，囚犯們扛起石頭，跟著你們一起喊了出來。', mark: 'udon', next: 'raid', flags: ['saga:wn.udon'] },
          lose: { text: '看守太多，你們被逼回了礦坑。', next: 'raid' } },
        { label: '偷偷救出河松', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 17 },
          win: { text: '河松拿到了你們塞給他的飯糰，大口吃完，拔出了刀：「這份恩情，在火祭之夜還。」', mark: 'udon', next: 'raid', regard: [['kawamatsu', 25, '在牢裡給了他飯糰']] },
          lose: { text: '看守發現了，你們只好先離開。', next: 'raid' } },
      ],
    },
    raid: {
      place: 'onigashima', title: '火祭之夜',
      text: '火祭之夜，鬼島上開著盛大的宴會。百獸海賊團喝得爛醉，凱多的三個大看板——燼、奎因、傑克——在宴會的三個角落。大蛇也在這裡。',
      choices: [
        { label: '找出躲起來的大蛇', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 18 }, easier: [['denjiro', 3]],
          win: { text: '你們在倉庫的箱子後面找到了發抖的大蛇，把他交給了光月家的家臣。', mark: 'orochi', next: 'roof', flags: ['saga:wn.orochi'] },
          lose: { text: '鬼島太大了，大蛇像蛇一樣不見了。', next: 'roof' } },
        { label: '挑戰大看板傑克', how: '戰鬥', fight: { npc: 'jack' },
          win: { text: '「旱災」傑克倒在宴會廳的地板上。百獸海賊團的人看著你們，不敢再上前。', mark: 'calamity', next: 'roof' },
          lose: { text: '傑克的象牙把你們撞出了宴會廳。', next: 'roof' } },
        { label: '和大和並肩作戰', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 17 }, easier: [['oden', 3]],
          win: { text: '凱多的孩子大和握著御田的日記：「我是光月御田！」他站到了你們這邊。', mark: 'yamato', next: 'roof', regard: [['yamato', 30, '讓他站到了御田那一邊']] },
          lose: { text: '大和說他只想跟真正像御田的人走。', next: 'roof' } },
      ],
    },
    roof: {
      place: 'onigashima', title: '鬼島的屋頂',
      text: '鬼島的屋頂上，四皇凱多拿著酒壺，背後是著火的天空：「誰能打倒我，誰就是這個時代的主角。」',
      choices: [
        { label: '挑戰凱多', how: '戰鬥', fight: { npc: 'kaido' },
          win: { text: '凱多從屋頂上掉了下去，鬼島的火也跟著熄了。天亮了。', ending: 'dawn' },
          lose: { text: '雷鳴八卦把你們從屋頂打了下去。', ending: 'fallen' } },
        { label: '和所有人一起攻上屋頂', how: '戰鬥', check: { attr: 'STR', skill: '格鬥', dc: 21 }, easier: [['udon', 3], ['allies', 3], ['calamity', 2], ['yamato', 2]],
          win: { text: '你們和五位船長一起站上了屋頂，凱多的酒壺第一次掉在地上。', ending: 'dawn', flags: ['saga:wn.roof'] },
          lose: { text: '凱多的狼牙棒把你們從屋頂打了下去。', ending: 'fallen' } },
        { label: '押著大蛇讓他在全國面前認罪', how: '說服', needs: 'orochi', check: { attr: 'WIL', skill: '說服', dc: 16 }, easier: [['capital', 3]],
          win: { text: '大蛇跪在鬼島的城門前，把二十年的事全說了出來。和之國的人們終於知道，該恨的人是誰。', ending: 'orochi' },
          lose: { text: '大蛇的八個頭咬斷了繩子。', ending: 'fallen' } },
      ],
    },
  },
  endings: {
    dawn: { title: '開國', text: '和之國的天亮了。桃之助站在花之都的城牆上，宣布這個國家從今天起，向全世界打開大門。九里的河，又流著乾淨的水。',
      legend: ['在和之國打倒了四皇凱多，讓這個國家迎來了開國', { civilian: 30, all: 10, pirate: 20, tyrant: -30, government: -10 }],
      regard: [['kiku', 40, '實現了御田的話'], ['kawamatsu', 35, '一起打下了鬼島'], ['denjiro', 35, '一起等到了這一天'], ['yamato', 35, '讓他成為了御田']], questDone: true, xp: 1.2, beli: 45 },
    orochi: { title: '大蛇倒台', text: '黑炭大蛇被廢了。可是凱多還坐在鬼島上，和之國的開國，還要再等等。',
      legend: ['在和之國讓黑炭大蛇當眾認罪下台', { civilian: 20, all: 5 }], regard: [['kiku', 25, '讓大蛇認了罪'], ['denjiro', 25, '終於讓大蛇下台']], xp: .9, beli: 25 },
    fallen: { title: '起義失敗', text: '火祭之夜過去了，百獸海賊團還是統治著和之國。家臣們被抓的被抓，逃的逃。御田的話，還沒有實現。',
      legend: ['在和之國的起義失敗了', { civilian: -6, tyrant: 8 }], regard: [['kiku', -8, '起義失敗了']], lost: true, xp: .4, beli: 0 },
  },
}

export const newWorldChapters: Partial<Record<IslandId, Chapter>> = { fishmanIsland, punkHazard, dressrosa, zou, wholeCake, wano }
