export const GAME_TITLE = 'RIDDLE SURVIVAL'

export type StageId = 'mummy' | 'wall' | 'floor' | 'cave'
export type PlayableStageId = StageId
export type Ending = 'clear' | 'gameover'

export const stages = [
  { id: 'mummy', number: '01', name: 'ミイラの間', subtitle: '包帯装置を止めろ', available: true, accent: '#dab579' },
  { id: 'wall', number: '02', name: '迫る壁の間', subtitle: '三つの試練を越えろ', available: true, accent: '#7fcdd2' },
  { id: 'floor', number: '03', name: '傾く床の間', subtitle: '坂を登り、色の試練を越えろ', available: true, accent: '#ca9b7b' },
  { id: 'cave', number: '04', name: '洞窟の間', subtitle: '宝玉を置き、石版を揃えろ', available: true, accent: '#9fb88a' },
] as const

export type ChoiceQuestion = {
  prompt: string
  options: readonly [string, string]
  answer: 0 | 1
  explanation: string
}

export const wallQuestions: readonly ChoiceQuestion[] = [
  { prompt: '月の光が差す方角は、夜明けの空よりもいつも明るい？', options: ['A  はい', 'B  いいえ'], answer: 1, explanation: '月の位置と明るさは時刻によって変わる。' },
  { prompt: '石の橋が左右対称なら、中央の印までの距離は両端から等しい？', options: ['A  はい', 'B  いいえ'], answer: 0, explanation: '対称な橋の中央は両端から同じ距離。' },
  { prompt: '砂時計を逆さにすると、すでに落ちた砂が再び上になる？', options: ['A  はい', 'B  いいえ'], answer: 0, explanation: '上下が入れ替わり、落ちた砂が上側に来る。' },
  { prompt: '北を向いて右に曲がると、東を向く？', options: ['A  はい', 'B  いいえ'], answer: 0, explanation: '北から右へ90度回ると東。' },
  { prompt: '一辺が同じ正方形を二つ並べると、周の長さは必ず元の二倍？', options: ['A  はい', 'B  いいえ'], answer: 1, explanation: '接した辺は外周に含まれない。' },
  { prompt: '水を凍らせても、水を作る分子の種類は変わらない？', options: ['A  はい', 'B  いいえ'], answer: 0, explanation: '氷も水も H₂O。' },
  { prompt: '鏡に映る右手は、鏡の中の人物の左側に見える？', options: ['A  はい', 'B  いいえ'], answer: 0, explanation: '向かい合う像では左右が逆に見える。' },
  { prompt: '同じ速さで同じ時間歩けば、進む距離も同じ？', options: ['A  はい', 'B  いいえ'], answer: 0, explanation: '距離は速さと時間の積。' },
  { prompt: '三角形には対角線が一本ある？', options: ['A  はい', 'B  いいえ'], answer: 1, explanation: '三角形に対角線はない。' },
]

export type ThreeChoiceQuestion = {
  prompt: string
  options: readonly [string, string, string]
  answer: 0 | 1 | 2
  explanation: string
}

export type PictureWordQuestion = { pictures: readonly [string, string]; hints: readonly [string, string]; answer: string; aliases: readonly string[] }

// 番組の出題画像・問題文は使わず、二つの絵に共通する読みを探す形式だけを採用する。
export const floorQuestions: readonly PictureWordQuestion[] = [
  { pictures: ['🥢', '🌉'], hints: ['食事で使う二本の道具', '川を渡るための構造物'], answer: 'はし', aliases: ['箸', '橋'] },
  { pictures: ['🐢', '🏺'], hints: ['ゆっくり歩く生き物', '水を入れる器'], answer: 'かめ', aliases: ['亀', '瓶'] },
  { pictures: ['🌸', '👃'], hints: ['春に咲く植物の部分', '匂いを感じる顔の部分'], answer: 'はな', aliases: ['花', '鼻'] },
]

export const floorFinalQuestion: ThreeChoiceQuestion = {
  prompt: '赤と緑の光を合わせると、光の三原色では何色になる？',
  options: ['RED · 赤', 'BLUE · 青', 'YELLOW · 黄'],
  answer: 2,
  explanation: '黄色の着地点が安全地帯。',
}

export type ManyAnswerQuestion = {
  prompt: string
  noun: string
  required: number
  answers: readonly { label: string; aliases: readonly string[] }[]
}

// 「栃木」「栃木県」「とちぎ」「とちぎけん」のように、接尾辞の有無と読みのどちらでも受け付ける。
const place = (name: string, reading: string, [suffix, suffixReading]: readonly [string, string]) => ({
  label: name + suffix,
  aliases: [name, name + suffix, reading, reading + suffixReading],
})
const CITY = ['市', 'し'] as const
const PREFECTURE = ['県', 'けん'] as const

export const mummyQuestions: readonly ManyAnswerQuestion[] = [
  {
    prompt: '日本の国民の祝日を７つ答えよ',
    noun: '祝日',
    required: 7,
    answers: [
      { label: '元日', aliases: ['元日', 'がんじつ', '元旦', 'がんたん'] },
      { label: '成人の日', aliases: ['成人の日', 'せいじんのひ'] },
      { label: '建国記念の日', aliases: ['建国記念の日', 'けんこくきねんのひ', '建国記念日'] },
      { label: '天皇誕生日', aliases: ['天皇誕生日', 'てんのうたんじょうび'] },
      { label: '春分の日', aliases: ['春分の日', 'しゅんぶんのひ'] },
      { label: '昭和の日', aliases: ['昭和の日', 'しょうわのひ'] },
      { label: '憲法記念日', aliases: ['憲法記念日', 'けんぽうきねんび'] },
      { label: 'みどりの日', aliases: ['みどりの日', '緑の日', 'みどりのひ'] },
      { label: 'こどもの日', aliases: ['こどもの日', '子供の日', '子どもの日', 'こどものひ'] },
      { label: '海の日', aliases: ['海の日', 'うみのひ'] },
      { label: '山の日', aliases: ['山の日', 'やまのひ'] },
      { label: '敬老の日', aliases: ['敬老の日', 'けいろうのひ'] },
      { label: '秋分の日', aliases: ['秋分の日', 'しゅうぶんのひ'] },
      { label: 'スポーツの日', aliases: ['スポーツの日', 'すぽーつのひ'] },
      { label: '文化の日', aliases: ['文化の日', 'ぶんかのひ'] },
      { label: '勤労感謝の日', aliases: ['勤労感謝の日', 'きんろうかんしゃのひ'] },
    ],
  },
  {
    prompt: '夏季オリンピックの歴代開催都市を７つ答えよ',
    noun: '都市',
    required: 7,
    answers: [
      { label: 'アテネ', aliases: ['アテネ'] },
      { label: 'パリ', aliases: ['パリ'] },
      { label: 'セントルイス', aliases: ['セントルイス'] },
      { label: 'ロンドン', aliases: ['ロンドン'] },
      { label: 'ストックホルム', aliases: ['ストックホルム'] },
      { label: 'アントワープ', aliases: ['アントワープ', 'アントウェルペン'] },
      { label: 'アムステルダム', aliases: ['アムステルダム'] },
      { label: 'ロサンゼルス', aliases: ['ロサンゼルス', 'ロサンジェルス', 'ロス'] },
      { label: 'ベルリン', aliases: ['ベルリン'] },
      { label: 'ヘルシンキ', aliases: ['ヘルシンキ'] },
      { label: 'メルボルン', aliases: ['メルボルン'] },
      { label: 'ローマ', aliases: ['ローマ'] },
      { label: '東京', aliases: ['東京', 'とうきょう'] },
      { label: 'メキシコシティ', aliases: ['メキシコシティ', 'メキシコシティー', 'メキシコ'] },
      { label: 'ミュンヘン', aliases: ['ミュンヘン'] },
      { label: 'モントリオール', aliases: ['モントリオール'] },
      { label: 'モスクワ', aliases: ['モスクワ'] },
      { label: 'ソウル', aliases: ['ソウル'] },
      { label: 'バルセロナ', aliases: ['バルセロナ'] },
      { label: 'アトランタ', aliases: ['アトランタ'] },
      { label: 'シドニー', aliases: ['シドニー'] },
      { label: '北京', aliases: ['北京', 'ぺきん', 'ペキン'] },
      { label: 'リオデジャネイロ', aliases: ['リオデジャネイロ', 'リオ'] },
    ],
  },
  {
    prompt: '都道府県名と名前が違う県庁所在地を７つ答えよ',
    noun: '都市',
    required: 7,
    answers: [
      place('札幌', 'さっぽろ', CITY),
      place('盛岡', 'もりおか', CITY),
      place('仙台', 'せんだい', CITY),
      place('水戸', 'みと', CITY),
      place('宇都宮', 'うつのみや', CITY),
      place('前橋', 'まえばし', CITY),
      place('さいたま', 'さいたま', CITY),
      place('横浜', 'よこはま', CITY),
      place('金沢', 'かなざわ', CITY),
      place('甲府', 'こうふ', CITY),
      place('名古屋', 'なごや', CITY),
      place('津', 'つ', CITY),
      place('大津', 'おおつ', CITY),
      place('神戸', 'こうべ', CITY),
      place('松江', 'まつえ', CITY),
      place('高松', 'たかまつ', CITY),
      place('松山', 'まつやま', CITY),
      place('那覇', 'なは', CITY),
    ],
  },
  {
    prompt: '海に面していない県を７つ答えよ',
    noun: '県',
    required: 7,
    answers: [
      place('栃木', 'とちぎ', PREFECTURE),
      place('群馬', 'ぐんま', PREFECTURE),
      place('埼玉', 'さいたま', PREFECTURE),
      place('山梨', 'やまなし', PREFECTURE),
      place('長野', 'ながの', PREFECTURE),
      place('岐阜', 'ぎふ', PREFECTURE),
      place('滋賀', 'しが', PREFECTURE),
      place('奈良', 'なら', PREFECTURE),
    ],
  },
  {
    prompt: '元素記号がアルファベット１文字の元素を７つ答えよ',
    noun: '元素',
    required: 7,
    answers: [
      { label: '水素', aliases: ['水素', 'すいそ'] },
      { label: 'ホウ素', aliases: ['ホウ素', 'ほう素', '硼素', 'ほうそ'] },
      { label: '炭素', aliases: ['炭素', 'たんそ'] },
      { label: '窒素', aliases: ['窒素', 'ちっそ'] },
      { label: '酸素', aliases: ['酸素', 'さんそ'] },
      { label: 'フッ素', aliases: ['フッ素', 'ふっ素', '弗素', 'ふっそ'] },
      { label: 'リン', aliases: ['リン', '燐', 'りん'] },
      { label: '硫黄', aliases: ['硫黄', 'いおう'] },
      { label: 'カリウム', aliases: ['カリウム'] },
      { label: 'バナジウム', aliases: ['バナジウム'] },
      { label: 'イットリウム', aliases: ['イットリウム'] },
      { label: 'ヨウ素', aliases: ['ヨウ素', 'よう素', '沃素', 'ようそ'] },
      { label: 'タングステン', aliases: ['タングステン'] },
      { label: 'ウラン', aliases: ['ウラン', 'ウラニウム'] },
    ],
  },
  {
    prompt: '夏目漱石の小説を７つ答えよ',
    noun: '作品',
    required: 7,
    answers: [
      { label: '吾輩は猫である', aliases: ['吾輩は猫である', 'わがはいはねこである'] },
      { label: '坊っちゃん', aliases: ['坊っちゃん', '坊ちゃん', 'ぼっちゃん'] },
      { label: '草枕', aliases: ['草枕', 'くさまくら'] },
      { label: '二百十日', aliases: ['二百十日', 'にひゃくとおか'] },
      { label: '野分', aliases: ['野分', 'のわき'] },
      { label: '虞美人草', aliases: ['虞美人草', 'ぐびじんそう'] },
      { label: '坑夫', aliases: ['坑夫', 'こうふ'] },
      { label: '夢十夜', aliases: ['夢十夜', 'ゆめじゅうや'] },
      { label: '三四郎', aliases: ['三四郎', 'さんしろう'] },
      { label: 'それから', aliases: ['それから'] },
      { label: '門', aliases: ['門', 'もん'] },
      { label: '彼岸過迄', aliases: ['彼岸過迄', '彼岸過ぎまで', 'ひがんすぎまで'] },
      { label: '行人', aliases: ['行人', 'こうじん'] },
      { label: 'こころ', aliases: ['こころ', '心'] },
      { label: '道草', aliases: ['道草', 'みちくさ'] },
      { label: '明暗', aliases: ['明暗', 'めいあん'] },
    ],
  },
]

let lastMummyQuestion: ManyAnswerQuestion | null = null

// リトライで同じお題が続かないよう、直前のお題を除いて選ぶ。
export function pickMummyQuestion(): ManyAnswerQuestion {
  const candidates = mummyQuestions.filter((question) => question !== lastMummyQuestion)
  lastMummyQuestion = candidates[Math.floor(Math.random() * candidates.length)]
  return lastMummyQuestion
}

export type CaveQuestion = ThreeChoiceQuestion & { hint: string }

// 祭壇の宝玉は左から赤・青・黄。options の順番がそのまま宝玉の色に対応する。
export const caveQuestions: readonly CaveQuestion[] = [
  { prompt: '鍾乳洞をつくる主な岩石はどれ？', options: ['石灰岩', '花崗岩', '玄武岩'], answer: 0, hint: 'セメントの原料にもなる岩石。', explanation: '雨水が石灰岩を溶かして鍾乳洞ができる。' },
  { prompt: '鍾乳洞の天井から垂れ下がる石の名前は？', options: ['石筍', 'つらら石', '石柱'], answer: 1, hint: '冬の軒下にできる氷と同じ形。', explanation: '床から伸びるのが石筍、つながると石柱。' },
  { prompt: 'コウモリは何の仲間？', options: ['鳥類', '爬虫類', '哺乳類'], answer: 2, hint: '赤ちゃんを母乳で育てる。', explanation: '空を飛ぶが哺乳類。' },
  { prompt: 'ラスコー洞窟の壁画がある国はどこ？', options: ['スペイン', 'フランス', 'イタリア'], answer: 1, hint: 'スペインにあるのはアルタミラ洞窟。', explanation: 'ラスコーはフランス南西部の洞窟。' },
  { prompt: '「洞窟」の「窟」と同じ部首の漢字はどれ？', options: ['空', '宙', '客'], answer: 0, hint: '部首は「あなかんむり」。', explanation: '宙と客は「うかんむり」。' },
  { prompt: '日本三大鍾乳洞に含まれないのはどれ？', options: ['龍泉洞', '秋芳洞', '鳴沢氷穴'], answer: 2, hint: '残る一つは高知県の龍河洞。', explanation: '鳴沢氷穴は富士山麓の溶岩洞窟。' },
  { prompt: '水晶の主な成分はどれ？', options: ['炭酸カルシウム', '二酸化ケイ素', '酸化アルミニウム'], answer: 1, hint: 'ガラスの主な原料と同じ。', explanation: '水晶は二酸化ケイ素の結晶。' },
  { prompt: '地球の表面のうち、陸地が占める割合はおよそ？', options: ['３割', '５割', '７割'], answer: 0, hint: '海の方がずっと広い。', explanation: '陸は約３割、海は約７割。' },
  { prompt: '光が１秒間に進む距離は、地球およそ何周分？', options: ['３周半', '７周半', '15周'], answer: 1, hint: '秒速およそ30万km、地球一周は約４万km。', explanation: '30万 ÷ ４万 ≒ 7.5。' },
]

export type TabletSet = { words: readonly [string, string, string]; dummy: string }

// 10 枚（熟語 3 つ分の 9 枚 + ダミー 1 枚）で、ほかの 3 文字熟語ができない組み合わせにしてある。
export const tabletSets: readonly TabletSet[] = [
  { words: ['地下道', '宝石箱', '探検家'], dummy: '雪' },
  { words: ['天文台', '金字塔', '地図帳'], dummy: '風' },
  { words: ['砂時計', '火山灰', '案内図'], dummy: '星' },
]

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

export function judgeManyAnswer(question: ManyAnswerQuestion, input: string, found: readonly string[]) {
  const normalized = normalizeAnswer(input)
  const match = question.answers.find((answer) => answer.aliases.some((alias) => normalizeAnswer(alias) === normalized))
  if (!normalized || !match) return { kind: 'incorrect' as const }
  if (found.includes(match.label)) return { kind: 'duplicate' as const, label: match.label }
  return { kind: 'correct' as const, label: match.label }
}
