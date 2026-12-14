export const GAME_TITLE = 'RIDDLE SURVIVAL'

export type StageId = 'mummy' | 'wall' | 'floor' | 'cave'
export type PlayableStageId = StageId
export type Ending = 'clear' | 'gameover'

export const stages = [
  { id: 'mummy', rule: '60秒以内に、お題の答えを7種類。間に合わなければ全身を包帯に巻かれ、棺に封印される。', number: '01', name: 'ミイラの間', subtitle: '一般常識に答えて包帯装置を止めろ', available: true, accent: '#dab579' },
  { id: 'wall', rule: '残った全員が二択に正解すると1点。3点で1人が鉄球の試練へ。30秒で鍵を回して脱出！ 合計3本の解錠と1人以上の生還を目指せ。', number: '02', name: '壁の間', subtitle: '全員正解で鉄球の試練へ', available: true, accent: '#7fcdd2' },
  { id: 'floor', rule: '平らな床が30°まで傾いたら、10分以内にスタート台から登れ。滑る斜面の足場で、２枚の絵を同じ読みで表し、３問・２問・１問と突破せよ。最後はロープで右の玉を取り、下にせり出す足場で答えろ。不正解でも残りの挑戦者が２分以内なら挑み直せる。', number: '03', name: '傾く床の間', subtitle: '足場を跳び移り、坂落ちの試練へ', available: true, accent: '#ca9b7b' },
  { id: 'cave', rule: '挑戦者は3人、制限時間は10分。三つの洞窟で、正解の色の宝玉を台座へ。間違えた人は床が開いて落ち、次の人が同じ問題に挑む。最後は石版の試練。', number: '04', name: '洞窟の間', subtitle: '宝玉を置き、石版を揃えろ', available: true, accent: '#9fb88a' },
] as const

export type ChoiceQuestion = {
  prompt: string
  options: readonly [string, string]
  answer: 0 | 1
  explanation: string
}

export const wallQuestions: readonly ChoiceQuestion[] = [
  { prompt: '塗りつぶした丸が多いのは？', options: ['●○●○●', '○●○●○'], answer: 0, explanation: '左は3個、右は2個。' },
  { prompt: '「森」が1つだけあるのは？', options: ['林林森林森', '林森林林林'], answer: 1, explanation: '右の2文字目だけが森。' },
  { prompt: '「↗」を時計回りに90度回すと？', options: ['↖', '↘'], answer: 1, explanation: '右上から右下を向く。' },
  { prompt: '左右対称に並んでいるのは？', options: ['○△□△○', '○△□○△'], answer: 0, explanation: '左は中央の四角を挟んで左右が同じ。' },
  { prompt: '仲間外れの数字があるのは？', options: ['888888', '888688'], answer: 1, explanation: '右の4桁目だけが6。' },
  { prompt: '「大」の中に点を打った漢字は？', options: ['太', '犬'], answer: 0, explanation: '太は内側、犬は右上に点がある。' },
  { prompt: '「↑ → ↓ ←」の次に来る矢印は？', options: ['↑', '↓'], answer: 0, explanation: '時計回りに一周する。' },
  { prompt: '○と●が交互に並ぶのは？', options: ['●○●●○', '○●○●○'], answer: 1, explanation: '左は●が2つ続く。' },
  { prompt: '「73215」を逆から読んだのは？', options: ['51237', '51327'], answer: 0, explanation: '末尾から5、1、2、3、7。' },
  { prompt: '「土」が混じっているのは？', options: ['士士士士', '士士土士'], answer: 1, explanation: '土は下の横棒が長い。' },
  { prompt: '角の数の合計が多いのは？', options: ['△△△', '□□○'], answer: 0, explanation: '三角形3個で9、四角形2個で8。' },
  { prompt: '「→↑←」を左右反転すると？', options: ['←↑→', '→↑←'], answer: 1, explanation: '両端の矢印は反転しても内向き。' },
]

export type ThreeChoiceQuestion = {
  prompt: string
  options: readonly [string, string, string]
  answer: 0 | 1 | 2
  explanation: string
}

// 横4列。floor-clues.png は5段、floor-pairs.png は4段。左右2枚で1問。□はかな1文字。
export type PictureWordQuestion = {
  pair: number
  sheet?: 'pairs'
  split?: readonly [number, number]
  zone: number
  mask: string
  reading: string
  meanings: readonly [string, string]
  descriptions: readonly [string, string]
}

export const floorQuestions: readonly PictureWordQuestion[] = [
  { pair: 0, zone: 1, mask: '□みを□る', reading: 'かみをきる', meanings: ['紙を切る', '髪を切る'], descriptions: ['はさみで白い紙を切る男の子', '美容師が髪を切っている'] },
  { pair: 1, zone: 1, mask: '□なを□□', reading: 'はなをかく', meanings: ['花を描く', '鼻をかく'], descriptions: ['赤い花を描く子', '鼻がかゆい子'] },
  { pair: 2, zone: 1, mask: '□□が□る', reading: 'あめがふる', meanings: ['雨が降る', '飴が降る'], descriptions: ['傘の上に降る雨粒', '傘の上に降るキャンディー'] },
  { pair: 3, zone: 1, mask: '□□に□る', reading: 'くもにのる', meanings: ['雲に乗る', '蜘蛛に乗る'], descriptions: ['白い雲にまたがる子', '大きなクモにまたがる子'] },
  { pair: 4, zone: 2, mask: '□□を□□す', reading: 'はしをわたす', meanings: ['箸を渡す', '橋を渡す'], descriptions: ['食事用の箸を手渡す子', 'クレーンで川に橋を架ける様子'] },
  { pair: 6, split: [3, 2], zone: 2, mask: 'く□□で□□', reading: 'くるまでまつ', meanings: ['車で待つ', '来るまで待つ'], descriptions: ['自動車の中で時計を見る人', 'バスの到着を待っている人'] },
  { pair: 7, split: [2, 3], zone: 2, mask: 'ぱ□□く□□', reading: 'ぱんつくった', meanings: ['パン作った', 'パンツ食った'], descriptions: ['焼きたてのパンを見せるパン職人', 'しま模様のパンツを食べるヤギ'] },
  { pair: 8, split: [4, 3], zone: 3, mask: 'に□□□に□', reading: 'にわにはにわ', meanings: ['庭には二羽', '庭に埴輪'], descriptions: ['庭にいる二羽のニワトリ', '庭に置かれた埴輪'] },
  { sheet: 'pairs', pair: 0, zone: 1, mask: '□□を□る', reading: 'ふくをきる', meanings: ['服を着る', '服を切る'], descriptions: ['赤いシャツを頭からかぶる子', '赤いシャツにはさみを入れる様子'] },
  { sheet: 'pairs', pair: 1, zone: 1, mask: '□□が□か□', reading: 'はながたかい', meanings: ['鼻が高い', '花が高い'], descriptions: ['鼻が長く突き出た少女', '花の値札に驚く客'] },
  { sheet: 'pairs', pair: 2, zone: 2, mask: '□つ□□を□□', reading: 'くつしたをはく', meanings: ['靴下を履く', '靴下を掃く'], descriptions: ['足にしま模様の靴下を通す子', 'ほうきで靴下を集める子'] },
  { sheet: 'pairs', pair: 3, zone: 2, mask: '□□の□□ゃ', reading: 'しかのいしゃ', meanings: ['鹿の医者', '歯科の医者'], descriptions: ['聴診器を首にかけた鹿', '患者の歯を診る人'] },
  { sheet: 'pairs', pair: 4, zone: 3, split: [5, 4], mask: 'お□□□じ□□', reading: 'おしょくじけん', meanings: ['お食事券', '汚職事件'], descriptions: ['ナイフとフォークと料理が描かれたチケット', '机の下で現金をこっそり受け取る政治家'] },
  { sheet: 'pairs', pair: 5, zone: 3, split: [3, 4], mask: 'ここ□□□も□□□ぐ', reading: 'ここではきものをぬぐ', meanings: ['ここで履物を脱ぐ', 'ここでは着物を脱ぐ'], descriptions: ['玄関で靴を脱ぐ少年', '花柄の着物を肩から外す女性'] },
  { sheet: 'pairs', pair: 6, zone: 3, split: [4, 3], mask: 'き□□□の□□しる', reading: 'きょうふのみそしる', meanings: ['恐怖の味噌汁', '今日、麩の味噌汁'], descriptions: ['お椀から出たお化けに驚く人', 'カレンダーの前で汁の中の麩を食べる人'] },
  { sheet: 'pairs', pair: 7, zone: 1, mask: '□□を□げ□', reading: 'たこをあげる', meanings: ['凧を揚げる', 'タコを揚げる'], descriptions: ['糸を持ち空を見上げる子', '油の鍋にタコを入れる料理人'] },
]

export function floorKana(value: string) {
  return normalizeAnswer(value).replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96))
}

export function matchesFloorAnswer(q: PictureWordQuestion, input: string) {
  const value = floorKana(input).replace(/[、。]/g, '')
  const blanks = [...q.reading].filter((_, i) => q.mask[i] === '□').join('')
  return value === blanks || value === q.reading ||
    q.meanings.some(m => floorKana(m).replace(/、/g, '') === value)
}

// 坂落ちの試練：言葉の本来の意味を、赤・青・黄の玉で答える。選択肢の順は挑戦ごとに並べ替える。
export const floorFinalQuestions: readonly ThreeChoiceQuestion[] = [
  { prompt: '「姑息」の本来の意味は？', options: ['その場しのぎ', 'ひきょうなこと', 'けちなこと'], answer: 0, explanation: '「姑」はしばらく、「息」は休む。一時の間に合わせのこと。' },
  { prompt: '「役不足」の本来の意味は？', options: ['力量に対して役目が軽すぎる', '役目に対して力量が足りない', '役者の人数が足りない'], answer: 0, explanation: '力が足りないのは「力不足」。' },
  { prompt: '「御の字」の本来の意味は？', options: ['大いにありがたいこと', 'いちおう納得できること', 'まあまあ満足なこと'], answer: 0, explanation: '「御」の字を付けたいほど、ありがたいもの。' },
  { prompt: '「煮詰まる」の本来の意味は？', options: ['議論が出つくして結論が近づく', '行き詰まって先へ進めない', '話がこじれて険悪になる'], answer: 0, explanation: '十分に検討され、結論を出す段階に来ること。' },
  { prompt: '話の「さわり」の本来の意味は？', options: ['いちばんの聞かせどころ', '話の最初の部分', '触れてはいけない話題'], answer: 0, explanation: 'もとは浄瑠璃で最も聞きどころの部分。' },
  { prompt: '「檄を飛ばす」の本来の意味は？', options: ['考えを広く知らせ同意を求める', '元気のない人を叱って励ます', '大声で怒鳴りつける'], answer: 0, explanation: '「檄」は人々を集めるための文書。' },
  { prompt: '「なし崩し」の本来の意味は？', options: ['物事を少しずつ片付ける', 'うやむやのまま済ませる', '一気に台無しにする'], answer: 0, explanation: '借金を少しずつ返す「済し崩し」から。' },
  { prompt: '「割愛」の本来の意味は？', options: ['惜しいと思いながら省く', '不要なものを切り捨てる', '愛情を分け与える'], answer: 0, explanation: '愛着を断ち切って手放すこと。' },
]

export type CaveQuestion = ThreeChoiceQuestion & { hint: string }

// 祭壇の宝玉は左から赤・青・黄。選択肢は挑戦ごとに並べ替えてから色に割り当てる。
export const caveQuestions: readonly CaveQuestion[] = [
  { prompt: '石灰岩の主成分「炭酸カルシウム」の化学式は？', options: ['CaCO₃', 'CaSO₄', 'Ca(OH)₂'], answer: 0, hint: '「炭酸」は CO₃ で表す。', explanation: 'CaSO₄ は硫酸カルシウム（石膏）、Ca(OH)₂ は消石灰。' },
  { prompt: '二酸化炭素を含む雨水が石灰岩を溶かすとき、水に溶けて運ばれる物質は？', options: ['炭酸水素カルシウム', '硫酸カルシウム', '水酸化カルシウム'], answer: 0, hint: '水が蒸発して CO₂ が抜けると、また炭酸カルシウムに戻る。', explanation: 'CaCO₃ + H₂O + CO₂ → Ca(HCO₃)₂。逆向きの反応で鍾乳石が育つ。' },
  { prompt: '石灰岩は、もともと主に何が海底に積もってできた？', options: ['サンゴや貝殻', '火山灰', '砂漠の砂'], answer: 0, hint: '生き物が殻や骨格に炭酸カルシウムを使う。', explanation: 'サンゴ・貝・有孔虫などの殻が積もって固まった。' },
  { prompt: '鍾乳洞の奥の気温は、一年を通してほぼ何に近い？', options: ['その土地の年平均気温', '真夏の最高気温', '0 ℃'], answer: 0, hint: '夏は涼しく、冬は暖かく感じる。', explanation: '地中は外気の変化が届きにくく、年平均気温に近いまま保たれる。' },
  { prompt: '日本で総延長がいちばん長い洞窟はどれ？', options: ['安家洞', '秋芳洞', '龍泉洞'], answer: 0, hint: '「あっか」と読む。', explanation: '岩手県岩泉町の安家洞で、総延長は 20 km を超える。' },
  { prompt: '日本三大鍾乳洞に含まれないのはどれ？', options: ['龍泉洞', '秋芳洞', '鳴沢氷穴'], answer: 2, hint: '残る一つは高知県の龍河洞。', explanation: '鳴沢氷穴は富士山麓の溶岩洞窟。' },
  { prompt: '秋芳洞がある都道府県は？', options: ['山口県', '岩手県', '高知県'], answer: 0, hint: '真上には日本最大級のカルスト台地「秋吉台」が広がる。', explanation: '秋芳洞は山口県美祢市にある。' },
  { prompt: '総延長が世界一長い洞窟「マンモス・ケーブ」がある国は？', options: ['アメリカ', 'メキシコ', '中国'], answer: 0, hint: 'ケンタッキー州の国立公園にある。', explanation: '調査済みの通路は 600 km を超え、世界遺産にもなっている。' },
  { prompt: '内部にジャングルがあるほど巨大な「ソンドン洞」がある国は？', options: ['ベトナム', 'タイ', 'ラオス'], answer: 0, hint: 'フォンニャ・ケバン国立公園にある。', explanation: '通路の大きさで世界最大級とされる洞窟で、ベトナム中部にある。' },
  { prompt: 'コウモリの種類数は、哺乳類全体のおよそ何分の 1？', options: ['５分の１', '10分の１', '50分の１'], answer: 0, hint: 'ネズミの仲間に次いで種類が多いグループ。', explanation: '約 1400 種で、哺乳類のおよそ２割を占める。' },
  { prompt: 'ニュージーランドのワイトモ洞窟の天井で青く光る生き物は？', options: ['キノコバエの幼虫', 'ホタルの幼虫', '夜光虫'], answer: 0, hint: '「ツチボタル」と呼ばれるが、ホタルではない。', explanation: 'ヒカリキノコバエの幼虫が光で虫をおびき寄せ、粘る糸で捕まえる。' },
  { prompt: '水晶のモース硬度はいくつ？', options: ['５', '７', '９'], answer: 1, hint: '９はルビーやサファイア（コランダム）。', explanation: '水晶（石英）は硬度７。ガラスに傷をつけられる。' },
  { prompt: 'ラスコー洞窟の壁画が描かれたのは、およそ何年前？', options: ['約２千年前', '約２万年前', '約20万年前'], answer: 1, hint: 'クロマニョン人が描いた。', explanation: '後期旧石器時代、およそ１万７千年前とされる。' },
  { prompt: '「洞」の訓読みはどれ？', options: ['ほら', 'あな', 'くら'], answer: 0, hint: '日和見を意味する「〇〇が峠」。', explanation: '洞穴（ほらあな）、洞ヶ峠（ほらがとうげ）と読む。' },
  { prompt: '「洞窟」の「窟」と同じ部首の漢字はどれ？', options: ['空', '宙', '客'], answer: 0, hint: '部首は「あなかんむり」。', explanation: '宙と客は「うかんむり」。' },
  { prompt: '波が崖を削ってできる、カプリ島「青の洞窟」のような洞窟は？', options: ['海食洞', '溶岩洞', '鍾乳洞'], answer: 0, hint: '「食」は削り取る意味。', explanation: '波の浸食でできる海食洞。' },
  { prompt: 'プラトンの「洞窟の比喩」で、縛られた囚人が見ているものは？', options: ['壁に映った影', '鏡に映った自分', '天井の星'], answer: 0, hint: '囚人の背後では火が燃えている。', explanation: '影を本物だと思い込む囚人で、真の実在（イデア）を知らない人間をたとえた。' },
  { prompt: '「虎穴に入らずんば虎子を得ず」の意味に近いのは？', options: ['危険を冒さねば成果は得られない', '用心するに越したことはない', '弱い者ほどよく吠える'], answer: 0, hint: '虎の子を手に入れるには、どこへ入る必要がある？', explanation: '後漢の班超の言葉とされる。' },
]

export type TabletSet = { words: readonly [string, string, string]; dummy: string; decoys: readonly string[] }

// 10 枚（熟語 3 つ分の 9 枚 + ダミー 1 枚）。番組と同じく、正解以外の 3 文字熟語（decoys）も
// わざと作れるようにしてある。罠の熟語はダミーと、別々の正解から 1 字ずつを使うので、
// それを組むと残りの熟語が作れなくなる。正解の組み合わせは 1 通りだけ。
export const tabletSets: readonly TabletSet[] = [
  { words: ['不注意', '大自然', '一番星'], dummy: '事', decoys: ['不自然', '一大事'] },
  { words: ['天気図', '新記録', '出発点'], dummy: '地', decoys: ['新天地'] },
  { words: ['小学生', '運動会', '自転車'], dummy: '手', decoys: ['運転手'] },
  { words: ['入学式', '運動場', '青信号'], dummy: '券', decoys: ['入場券'] },
  { words: ['水族館', '平均点', '宇宙人'], dummy: '線', decoys: ['水平線'] },
]

// 三択の選択肢を並べ替え、正解の位置も付け替える。
export function shuffleOptions<T extends ThreeChoiceQuestion>(question: T): T {
  const order = shuffle([0, 1, 2] as const)
  return { ...question, options: order.map((i) => question.options[i]) as unknown as T['options'], answer: order.indexOf(question.answer) as T['answer'] }
}

export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function normalizeAnswer(value: string): string {
  return value.normalize('NFKC').trim().replace(/\s+/g, '').toLocaleLowerCase('ja-JP')
}
