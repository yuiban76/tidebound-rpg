// East Blue chapters: Syrup Village, the Baratie, Cocoyasi Village and Loguetown (see chapters.ts for the shape).
// Each follows the canon conflict; the party's choices decide how it ends.
import type { IslandId } from '../shared/protocol.ts'
import type { Chapter } from './chapters.ts'

const syrup: Chapter = {
  island: 'syrup', title: '管家的真面目', start: 'village', canon: 'syrup',
  marks: { trust: '騙人布的信任', overheard: '偷聽到的計畫', warned: '可雅相信了你們', kids: '孩子們躲好了' },
  scenes: {
    village: {
      place: 'syrupVillage', title: '放羊的孩子',
      text: '一大早，騙人布又在村子裡大喊「海賊來了！」，村民們笑著把他趕走。他嘴上說著謊，眼睛卻一直往海岸的方向看。',
      choices: [
        { label: '認真聽騙人布說話', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 12 },
          win: { text: '騙人布愣了一下，然後小聲說：他昨天在海岸看見可雅家的管家，跟一個怪人在密談。', mark: 'trust', next: 'coast', regard: [['usopp', 12, '願意相信他說的話']] },
          lose: { text: '騙人布又開始吹牛，說自己有八千個部下。你們只聽懂他想去海岸。', next: 'coast' } },
        { label: '去海岸邊走走', how: '隨行', win: { text: '你們沿著小路往海岸走。崖下傳來兩個人壓低的聲音。', next: 'coast' } },
        { label: '上山丘拜訪可雅', how: '隨行', win: { text: '宅邸的門口站著一位戴眼鏡的管家，他很有禮貌地請你們進去。', next: 'mansion' } },
      ],
    },
    coast: {
      place: 'syrupPort', title: '海岸邊的密談',
      text: '崖下，管家克拉哈德和一個拿著圓環的怪人——催眠師詹哥——正在說話：「明天天亮，讓黑貓海賊團上岸，可雅小姐會『意外』死去，遺產就是我的。」',
      choices: [
        { label: '躲在樹叢後聽完', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 13 },
          win: { text: '你們聽清楚了：明天天亮，海賊會從北海岸的斜坡上岸，直奔宅邸。', mark: 'overheard', next: 'mansion' },
          lose: { text: '樹枝喀嚓一聲斷了。詹哥的圓環晃了晃，你們回過神時，兩人已經不見了。', next: 'mansion' } },
        { label: '跳出來攔住詹哥', how: '戰鬥', fight: { npc: 'jango' },
          win: { text: '詹哥倒在沙灘上，懷裡掉出一張寫著上岸路線的紙條。', mark: 'overheard', next: 'mansion' },
          lose: { text: '圓環一晃，你們睡倒在沙灘上。醒來時天都黑了。', next: 'mansion' } },
      ],
    },
    mansion: {
      place: 'kayaMansion', title: '可雅的宅邸',
      text: '可雅身體不好，很少離開房間。她最信任的人，就是照顧了她三年的管家克拉哈德。',
      choices: [
        { label: '把聽到的計畫告訴可雅', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 16 }, easier: [['overheard', 3], ['trust', 2]],
          win: { text: '可雅的手在發抖，可是她看著你們，點了點頭：「我相信你們。」', mark: 'warned', next: 'slope', regard: [['kaya', 15, '冒險把真相告訴她']] },
          lose: { text: '克拉哈德推了推眼鏡：「小姐，這些人是海賊。」你們被請出了宅邸。', next: 'slope', regard: [['kaya', -5, '說她的管家是海賊']] } },
        { label: '當面揭穿克拉哈德', how: '戰鬥', fight: { npc: 'klahadore' },
          win: { text: '眼鏡碎了，管家的手上伸出了十把刀。可雅看見了他的真面目，你們也打倒了他。', ending: 'unmasked' },
          lose: { text: '克拉哈德快得看不見。他整理好袖口，說：「明天天亮，你們也一起陪葬。」', next: 'slope' } },
        { label: '去山丘叫孩子們躲好', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 11 },
          win: { text: '騙人布的三個小跟班拍著胸脯保證：今晚誰也不出門。', mark: 'kids', next: 'slope', regard: [['usoppKids', 10, '提醒他們躲好']] },
          lose: { text: '孩子們嚷著要一起打海賊，你們好不容易才把他們勸回家。', next: 'slope' } },
      ],
    },
    slope: {
      place: 'syrupSlope', title: '北海岸的斜坡',
      text: '天亮了。黑貓海賊團的船靠上了岸，一群海賊衝上斜坡。走在最後面的，是脫下管家衣服的「百計的克洛」。',
      choices: [
        { label: '守住斜坡，擋下克洛', how: '戰鬥', fight: { npc: 'klahadore' },
          win: { text: '克洛的十把刀一把一把斷掉。他跪在斜坡上，看著自己花了三年的計畫垮掉。', ending: 'saved' },
          lose: { text: '克洛從你們身邊走了過去，往宅邸的方向。', ending: 'dawn' } },
        { label: '叫醒全村一起守住村子', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 17 }, easier: [['warned', 3], ['trust', 3], ['overheard', 2]],
          win: { text: '可雅親自站出來作證，村民們拿著鋤頭和火把擋在斜坡上。海賊們看見整個村子都醒著，掉頭逃回了船上。', ending: 'saved' },
          lose: { text: '大家以為騙人布又在說謊，關上了門。', ending: 'dawn' } },
        { label: '帶可雅離開村子', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 14 }, easier: [['warned', 4], ['kids', 2]],
          win: { text: '你們從後山帶著可雅離開了。海賊在空蕩蕩的宅邸裡翻箱倒櫃。', ending: 'fled' },
          lose: { text: '貓兄弟擋住了後山的路。', ending: 'dawn' } },
      ],
    },
  },
  endings: {
    saved: { title: '騙人布沒有說謊', text: '黑貓海賊團逃走了，村子裡沒有人知道昨晚發生了什麼。騙人布第二天又在街上大喊海賊來了——這次他笑得很得意。',
      legend: ['在西羅布村擋下了黑貓海賊團', { civilian: 18, all: 5, pirate: -4 }],
      regard: [['usopp', 30, '一起守住了村子'], ['kaya', 30, '救了她的命']], questDone: true, xp: .8, beli: 12 },
    unmasked: { title: '管家的真面目', text: '克拉哈德就是三年前「被處死」的海賊克洛。他被押走的那天，可雅第一次走出了宅邸。',
      legend: ['揭穿了西羅布村的管家就是海賊「百計的克洛」', { civilian: 15, marine: 4 }],
      regard: [['kaya', 35, '揭穿了騙了她三年的管家'], ['usopp', 20, '替他證明了真相']], questDone: true, xp: .8, beli: 12 },
    fled: { title: '空蕩蕩的宅邸', text: '可雅活了下來，但宅邸被洗劫一空，管家也跟著海賊一起消失了。',
      legend: ['在西羅布村救走了可雅小姐', { civilian: 6 }], regard: [['kaya', 20, '帶她逃了出來']], xp: .5, beli: 5 },
    dawn: { title: '天亮的慘劇', text: '你們沒能擋住。宅邸的燈熄了，村子裡第一次有人相信了騙人布——已經太晚了。',
      legend: ['沒能擋住西羅布村的黑貓海賊團', { civilian: -4 }], regard: [['usopp', -10, '沒能守住村子']], lost: true, xp: .3, beli: 0 },
  },
}

const baratie: Chapter = {
  island: 'baratie', title: '海上餐廳的客人', start: 'hall', canon: 'baratie',
  marks: { fedGin: '餵飽了吉恩', helped: '香吉士的信任', zeff: '哲夫的過去', fins: '魚鰭甲板準備好了', ginTurned: '吉恩動搖了' },
  scenes: {
    hall: {
      place: 'baratieHall', title: '餓昏的海賊',
      text: '海軍押來的一個海賊從船上逃了出來，餓得倒在餐廳門口。廚師派迪一腳把他踢了出去：「沒錢就不是客人！」',
      choices: [
        { label: '偷偷送一盤炒飯給他', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 11 },
          win: { text: '你們在門外把炒飯塞給他。他邊吃邊哭，說自己叫吉恩，是克里克海賊團的人。香吉士靠在門邊抽菸，什麼也沒說。', mark: 'fedGin', next: 'kitchen', regard: [['sanji', 10, '偷偷給餓肚子的人送飯']] },
          lose: { text: '派迪發現了，把你們連人帶盤子一起趕了出去。不過香吉士還是把飯送到了。', next: 'kitchen' } },
        { label: '進廚房幫香吉士打下手', how: '交易', check: { attr: 'INT', skill: '烹飪', dc: 13 },
          win: { text: '你們切菜的手法讓香吉士挑了挑眉：「還不錯。」', mark: 'helped', next: 'kitchen', regard: [['sanji', 12, '在廚房幫了忙']] },
          lose: { text: '你們把鹽當成糖，被哲夫用木腿踹出了廚房。', next: 'kitchen' } },
        { label: '坐下來好好吃一頓', how: '隨行', win: { text: '你們吃到一半，海面上傳來一陣騷動。', next: 'kitchen' } },
      ],
    },
    kitchen: {
      place: 'baratieKitchen', title: '五十艘船的殘骸',
      text: '一艘破爛的大帆船靠了過來。下來的是東海最強的海賊「首領」唐・克里克——他和手下在偉大航路漂了一百天，餓得站都站不穩。',
      choices: [
        { label: '勸哲夫給他們飯吃', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 13 }, easier: [['fedGin', 2], ['helped', 2]],
          win: { text: '哲夫叫人端出一百人份的飯：「在我的店裡，沒有人該餓死。」後來你們才知道，他曾經為了救一個孩子吃掉了自己的腿。', mark: 'zeff', next: 'deck', regard: [['zeff', 15, '懂得這家店的規矩']] },
          lose: { text: '廚師們吵成一團，最後還是香吉士自己端了飯出去。', next: 'deck' } },
        { label: '拒絕給海賊吃飯', how: '隨行',
          win: { text: '你們擋在門口。香吉士瞪了你們一眼，從另一邊把飯送了出去。', next: 'deck', regard: [['sanji', -12, '想讓餓肚子的人餓死']] } },
      ],
    },
    deck: {
      place: 'baratieDeck', title: '魚鰭甲板',
      text: '吃飽的克里克一把推開飯碗：「這艘船我要了！」他的手下拿著武器衝向餐廳。吉恩站在他身後，臉色很難看。',
      choices: [
        { label: '打開魚鰭甲板迎戰', how: '戰鬥', fight: { name: '克里克海賊團員', faction: 'pirate', count: 2, lead: '「鐵壁」珀爾' },
          win: { text: '魚鰭甲板從餐廳兩側張開，你們和廚師們在上面把海賊一個個踢下海。', mark: 'fins', next: 'duel', regard: [['patty', 10, '一起守住了甲板']] },
          lose: { text: '海賊們衝上了甲板，廚師們被逼退到門口。', next: 'duel' } },
        { label: '勸吉恩回頭', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 16 }, easier: [['fedGin', 5]],
          win: { text: '吉恩的手在發抖：「那盤炒飯……是我這輩子吃過最好吃的。」他放下了武器。', mark: 'ginTurned', next: 'duel' },
          lose: { text: '吉恩咬著牙：「首領的命令，我不能不聽。」', next: 'duel' } },
        { label: '擋住「鬼人」吉恩', how: '戰鬥', fight: { npc: 'gin' },
          win: { text: '吉恩倒在甲板上，喃喃地說：「我下不了手……」', mark: 'ginTurned', next: 'duel' },
          lose: { text: '吉恩的拐子打在你們身上，他別過頭，不敢看。', next: 'duel' } },
      ],
    },
    duel: {
      place: 'baratieDeck', title: '首領克里克',
      text: '唐・克里克穿上了金色的鎧甲，渾身是刺、火藥和毒氣。他站在殘破的船頭大吼：「我是最強的！」',
      choices: [
        { label: '挑戰唐・克里克', how: '戰鬥', fight: { npc: 'krieg' },
          win: { text: '鎧甲一片片碎掉，克里克倒在海面上。吉恩把他扛回船上，向餐廳深深鞠了一躬。', ending: 'saved' },
          lose: { text: '毒氣彈在甲板上炸開，你們被拖回了餐廳。', ending: 'taken' } },
        { label: '和吉恩一起逼克里克撤退', how: '說服', needs: 'ginTurned', check: { attr: 'WIL', skill: '說服', dc: 14 }, easier: [['zeff', 2], ['fins', 2]],
          win: { text: '吉恩擋在克里克面前：「首領，我們吃了人家的飯。」克里克罵了一聲，下令開船。', ending: 'saved' },
          lose: { text: '克里克一拳把吉恩打進海裡。', ending: 'taken' } },
        { label: '讓哲夫和廚師們自己守', how: '隨行', needs: 'fins',
          win: { text: '哲夫拄著木腿站上甲板，廚師們一起出腿。巴拉蒂撐了下來，只是少了一半的桌子。', ending: 'held' } },
      ],
    },
  },
  endings: {
    saved: { title: '香吉士的告別', text: '克里克海賊團走了。那天晚上，香吉士在廚房裡站了很久；哲夫背對著他說：「去吧，去找你的海。」',
      legend: ['在海上餐廳巴拉蒂打退了唐・克里克', { civilian: 15, pirate: 6, all: 4 }],
      regard: [['zeff', 30, '守住了巴拉蒂'], ['sanji', 30, '一起守住了老頭子的店'], ['gin', 15, '讓他吃了一頓飯']], questDone: true, xp: .9, beli: 14 },
    held: { title: '撐下來的餐廳', text: '巴拉蒂撐了下來，克里克帶著手下另找獵物去了。香吉士說：店還得重新開張，他走不開。',
      legend: ['和巴拉蒂的廚師們一起守住了餐廳', { civilian: 8 }], regard: [['zeff', 15, '一起守住了店']], xp: .5, beli: 6 },
    taken: { title: '被搶走的船', text: '克里克佔了巴拉蒂。廚師們被趕上了小船，香吉士咬著菸，看著自己長大的地方漂遠。',
      legend: ['沒能守住海上餐廳巴拉蒂', { civilian: -4 }], regard: [['sanji', -8, '沒能守住店']], lost: true, xp: .3, beli: 0 },
  },
}

const cocoyasi: Chapter = {
  island: 'cocoyasi', title: '惡龍樂園的八年', start: 'village', canon: 'arlong',
  marks: { secret: '娜美的祕密', tribute: '收貢金的路線', united: '村民團結了', money: '守住了娜美的錢', exposed: '老鼠上校收賄的證據', officers: '打倒了魚人幹部' },
  scenes: {
    village: {
      place: 'cocoyasiVillage', title: '沉默的村子',
      text: '可可亞西村的人每個月都要向惡龍繳「人頭稅」，繳不出來的人會被殺。駐警阿健的帽子上插著一支風車，他說，那是答應過一個死去的朋友要守住的笑容。',
      choices: [
        { label: '去橘子園找諾琪高', how: '隨行', win: { text: '村外的山坡上種滿了橘子樹。一個刺著刺青的女孩正在摘橘子。', next: 'grove' } },
        { label: '跟蹤收貢金的魚人', how: '潛入', check: { attr: 'AGI', skill: '閃避', dc: 13 },
          win: { text: '收完錢的魚人沒有回樂園，而是繞到了海軍第16分部的後門，把一袋錢塞給了裡面的人。', mark: 'tribute', next: 'marine' },
          lose: { text: '魚人回頭看了一眼，你們只好躲進巷子。他往海軍分部的方向去了。', next: 'marine' } },
        { label: '直接闖進惡龍樂園', how: '戰鬥', fight: { name: '魚人海賊', faction: 'pirate', count: 2, lead: '魚人幹部克羅歐比' },
          win: { text: '門口的魚人倒了一地，樂園裡傳來惡龍的怒吼。', mark: 'officers', next: 'park' },
          lose: { text: '你們被丟回了海裡。阿健把你們拉上岸，說：「先去橘子園，聽諾琪高說完再決定。」', next: 'grove' } },
      ],
    },
    grove: {
      place: 'bellemereGrove', title: '貝爾梅爾的橘子園',
      text: '諾琪高說，娜美八年前跟惡龍做了交易：只要湊滿一億貝里，惡龍就把村子還給大家。她替惡龍畫海圖、偷海賊的錢，被全村的人誤會，一個人撐了八年。',
      choices: [
        { label: '答應替娜美保密，暗中幫她', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 12 },
          win: { text: '諾琪高看了你們很久，才把娜美藏錢的地方告訴你們：「她就快湊齊了。」', mark: 'secret', next: 'marine', regard: [['nojiko', 15, '願意替娜美保守祕密']] },
          lose: { text: '諾琪高搖搖頭：「你們是外人，不懂。」', next: 'marine' } },
        { label: '把真相告訴村民', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 15 },
          win: { text: '阿健聽完，帽子上的風車轉了起來。村民們一個接一個拿起了武器：「八年了，夠了。」', mark: 'united', next: 'park', regard: [['genzo', 15, '讓村子團結起來']] },
          lose: { text: '村民們半信半疑。有人說，娜美是魚人那邊的人。', next: 'park' } },
        { label: '守住橘子樹下的錢', how: '戰鬥', fight: { npc: 'nezumi' },
          win: { text: '老鼠上校帶著士兵來「沒收贓款」，被你們打得抱頭鼠竄。一億貝里還在土裡。', mark: 'money', next: 'park', regard: [['nojiko', 20, '守住了娜美的錢']] },
          lose: { text: '老鼠上校吱吱地笑著，把裝錢的箱子搬上了海軍的車。', next: 'park' } },
      ],
    },
    marine: {
      place: 'marine16', title: '海軍第16分部',
      text: '分部的老鼠上校留著鬍子、說話吱吱作響。他說惡龍樂園是「合法經營」，從來不派一個兵去管。',
      choices: [
        { label: '找出他收賄的證據', how: '調查', check: { attr: 'INT', skill: '觀察', dc: 15 }, easier: [['tribute', 4]],
          win: { text: '你們在辦公室的抽屜裡找到一本帳：惡龍每個月付的錢，連日期都記得清清楚楚。', mark: 'exposed', next: 'park',
            legend: ['揭穿了海軍第16分部的老鼠上校收惡龍的錢', { civilian: 10, marine: -3 }], regard: [['nezumi', -15, '翻了他的抽屜']] },
          lose: { text: '老鼠上校把你們轟了出去：「再來搗亂就抓起來！」', next: 'park' } },
        { label: '把老鼠上校打一頓', how: '戰鬥', fight: { npc: 'nezumi' },
          win: { text: '老鼠上校躺在地上，哭著說他再也不敢了。他今天本來打算去橘子園「沒收」一筆錢。', mark: 'money', next: 'park' },
          lose: { text: '士兵們把你們押出了分部。', next: 'park' } },
        { label: '不管海軍，直奔惡龍樂園', how: '隨行', win: { text: '你們離開了分部。惡龍樂園的牆在遠處閃著光。', next: 'park' } },
      ],
    },
    park: {
      place: 'arlongPark', title: '惡龍樂園',
      text: '惡龍坐在樂園中間的椅子上，張著鋸子一樣的鼻子笑：「下等人類，想來送死嗎？」娜美站在他身後，指甲深深地掐進手臂上的刺青。',
      choices: [
        { label: '正面挑戰惡龍', how: '戰鬥', fight: { npc: 'arlong' },
          win: { text: '惡龍倒進了自己的水池裡。娜美看著他，哭著笑了出來。', ending: 'free' },
          lose: { text: '惡龍一口咬斷了你們的武器。村民們衝了進來，戰況越來越慘。', ending: 'uprising' } },
        { label: '把惡龍樂園拆掉', how: '戰鬥', check: { attr: 'STR', skill: '格鬥', dc: 18 }, easier: [['officers', 3], ['united', 3], ['exposed', 2]],
          win: { text: '牆一面一面倒下，惡龍的海圖室也跟著塌了。村民和你們一起把魚人們趕上了海，惡龍罵著逃走了。', ending: 'broken' },
          lose: { text: '牆太厚，惡龍的手下太多。', ending: 'uprising' } },
        { label: '帶娜美和村民連夜出海', how: '潛入', check: { attr: 'AGI', skill: '航海', dc: 14 }, easier: [['secret', 3], ['money', 2]],
          win: { text: '你們趁夜把船開出了海灣。村子空了，但所有人都活著。', ending: 'escape' },
          lose: { text: '巡邏的魚人發現了船隊。', ending: 'uprising' } },
      ],
    },
  },
  endings: {
    free: { title: '自由的風車', text: '八年的統治結束了。村子辦了三天三夜的宴會，阿健帽子上的風車轉個不停；娜美抹掉了手臂上的刺青，說要出海畫一張全世界的地圖。',
      legend: ['在可可亞西村打倒了魚人惡龍', { civilian: 25, all: 8, pirate: 5, marine: -2 }],
      regard: [['genzo', 40, '把村子從惡龍手裡救了出來'], ['nojiko', 40, '救了娜美'], ['nami', 40, '打倒了惡龍']], questDone: true, xp: 1, beli: 20 },
    broken: { title: '倒塌的惡龍樂園', text: '惡龍樂園成了一堆瓦礫，魚人們逃到了海上。村子自由了，只是大家都知道，惡龍也許還會回來。',
      legend: ['在可可亞西村拆了惡龍樂園，把魚人海賊趕下了海', { civilian: 20, all: 5 }],
      regard: [['genzo', 30, '和村民一起趕走了惡龍'], ['nojiko', 25, '讓娜美自由了']], questDone: true, xp: .8, beli: 14 },
    escape: { title: '離開故鄉的船', text: '可可亞西村的人們在別的島上重新開始。娜美望著越來越遠的橘子園，什麼也沒說。',
      legend: ['帶著可可亞西村的村民逃離了惡龍', { civilian: 8 }], regard: [['nojiko', 15, '帶大家逃了出來']], xp: .5, beli: 5 },
    uprising: { title: '慘烈的起義', text: '村民們拿著鋤頭衝進樂園，很多人沒有回來。惡龍還坐在他的椅子上。',
      legend: ['沒能救下可可亞西村', { civilian: -5 }], regard: [['genzo', -8, '沒能救下村子']], lost: true, xp: .3, beli: 0 },
  },
}

const loguetown: Chapter = {
  island: 'loguetown', title: '開始與結束的城鎮', start: 'street', canon: 'loguetown',
  marks: { storm: '暴風雨的預兆', route: '港口的退路', crowd: '散開的人群', lightning: '落在處刑台上的雷' },
  scenes: {
    street: {
      place: 'logueStreet', title: '最後的城鎮',
      text: '羅格鎮是海賊王羅傑出生、也是被處決的地方。進偉大航路前，所有海賊都會在這裡停一下。今天鎮上的海軍特別多，聽說坐鎮的上校斯摩格最討厭海賊。',
      choices: [
        { label: '去一本松的武器店', how: '隨行', win: { text: '武器店的老闆一本松戴著眼鏡，店裡擺滿了刀。', next: 'shop' } },
        { label: '先去港口找好退路', how: '調查', check: { attr: 'INT', skill: '航海', dc: 12 },
          win: { text: '你們找到一處海軍看不到的小碼頭，船隨時可以從這裡出去。', mark: 'route', next: 'square' },
          lose: { text: '每個碼頭都有海軍站崗。', next: 'square' } },
        { label: '去處刑台廣場看看', how: '隨行', win: { text: '廣場中間立著當年處決海賊王的處刑台。台上好像有人在吵鬧。', next: 'square' } },
      ],
    },
    shop: {
      place: 'logueShop', title: '一本松的武器店',
      text: '一本松說，今天天色不對，他年輕時跑過船，這種悶熱是暴風雨要來的前兆。',
      choices: [
        { label: '請他說說天氣', how: '調查', check: { attr: 'PER', skill: '觀察', dc: 11 },
          win: { text: '一本松指著西邊的雲：「傍晚會有雷雨。要出海就趁那時候，海軍的船追不上。」', mark: 'storm', next: 'square', regard: [['ipponmatsu', 8, '肯聽老人家說話']] },
          lose: { text: '一本松嘆了口氣：「年輕人都不聽老人說話。」', next: 'square' } },
        { label: '買一把刀再走', how: '交易', cost: 50_000,
          win: { text: '一本松包好了刀，還多說了一句：「傍晚會打雷，別待在高的地方。」', mark: 'storm', next: 'square', regard: [['ipponmatsu', 12, '照顧他的生意']] } },
      ],
    },
    square: {
      place: 'logueSquare', title: '處刑台廣場',
      text: '「小丑」巴其帶著手下佔領了處刑台，把一個路過的旅人綁上了台：「就在海賊王死掉的地方，送你上路！」圍觀的人越來越多。',
      choices: [
        { label: '衝上處刑台救人', how: '戰鬥', fight: { npc: 'buggy' },
          win: { text: '巴其的身體散成了好幾塊，你們把旅人從台上解了下來。遠處傳來海軍的哨聲。', next: 'escape' },
          lose: { text: '巴其的刀高高舉起——一道落雷劈中了處刑台。台子燒了起來，巴其和旅人都滾了下來。', next: 'escape', mark: 'lightning' } },
        { label: '疏散圍觀的人群', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 13 },
          win: { text: '人群散開了。巴其的手下找不到人掩護，慌成一團。旅人趁亂掙脫了繩子。', mark: 'crowd', next: 'escape', legend: ['在羅格鎮的處刑台前疏散了人群', { civilian: 6 }] },
          lose: { text: '人太多了，推擠中有人跌倒。', next: 'escape' } },
        { label: '等那道雷', how: '隨行', needs: 'storm',
          win: { text: '你們抬頭看著越來越暗的天。一道雷正好落在處刑台上，繩子斷了，旅人跳下了台。', mark: 'lightning', next: 'escape' } },
      ],
    },
    escape: {
      place: 'loguePort', title: '白獵人的封鎖',
      text: '大雨落了下來。斯摩格上校站在通往港口的大街上，整條街都被他的白煙封住：「從這裡過去的海賊，一個也別想出海。」',
      choices: [
        { label: '正面突破斯摩格', how: '戰鬥', fight: { npc: 'smoker' },
          win: { text: '白煙散了。斯摩格躺在雨裡，看著你們的船開出港口。', ending: 'whiteHunter' },
          lose: { text: '煙抓住了你們的脖子——一陣怪風突然把所有人吹散。斯摩格瞪著街角一個披著斗篷的男人。', ending: 'wind' } },
        { label: '趁雷雨從小碼頭出港', how: '潛入', check: { attr: 'INT', skill: '航海', dc: 15 }, easier: [['storm', 3], ['route', 3], ['lightning', 2]],
          win: { text: '海軍的船在暴風雨裡追不上來。燈塔的光在身後越來越小。', ending: 'storm' },
          lose: { text: '小碼頭也有人守著。你們被趕回了大街。', ending: 'caught' } },
        { label: '說服塔希吉讓路', how: '說服', check: { attr: 'WIL', skill: '說服', dc: 17 }, easier: [['crowd', 4]],
          win: { text: '塔希吉握著刀看了你們很久：「你們救了廣場上的人……這次就當沒看見。」', ending: 'storm', regard: [['tashigi', 15, '救了廣場上的人']] },
          lose: { text: '「海賊就是海賊。」塔希吉拔出了刀。', ending: 'caught' } },
      ],
    },
  },
  endings: {
    storm: { title: '暴風雨的出航', text: '船穿過雷雨衝出了港口。前方就是顛倒山，偉大航路的入口。',
      legend: ['在羅格鎮甩開了斯摩格的封鎖，衝進了偉大航路', { pirate: 8, marine: -4, civilian: 3 }], regard: [['smoker', -10, '從他的封鎖裡溜走']], questDone: true, xp: .8, beli: 10 },
    whiteHunter: { title: '打倒白獵人', text: '「白獵人」斯摩格敗了的消息，比你們的船還快傳到偉大航路。',
      legend: ['在羅格鎮正面打倒了海軍上校斯摩格', { pirate: 15, marine: -12 }, ], regard: [['smoker', -10, '在大街上打倒了他'], ['tashigi', -5, '打倒了她的上司']], questDone: true, xp: 1, beli: 14 },
    wind: { title: '奇怪的風', text: '那陣風來得莫名其妙，斯摩格什麼也沒說，只是盯著空蕩蕩的街角。你們趁機離開了羅格鎮。',
      legend: ['在羅格鎮被一陣怪風救了出來', { pirate: 3 }], xp: .5, beli: 4 },
    caught: { title: '被扣下的船', text: '你們被趕回了大街，在海軍的看守下過了一夜。第二天，斯摩格收走了一半的貨物才放人。',
      legend: ['在羅格鎮被海軍扣了一夜', { marine: 3, pirate: -3 }], lost: true, xp: .3, beli: 0 },
  },
}

export const eastChapters: Partial<Record<IslandId, Chapter>> = { syrup, baratie, cocoyasi, loguetown }
