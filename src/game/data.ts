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
  level: 1 | 2 | 3
  prompt: string
  options: readonly [string, string]
  answer: 0 | 1
  explanation: string
}

export const wallQuestions: readonly ChoiceQuestion[] = [
  { level: 1, prompt: '「↑↗→↘」と同じ回し方は？', options: ['←↖↑↗', '←↙↓↘'], answer: 0, explanation: '時計回りに45度ずつ回す。' },
  { level: 1, prompt: '折り返しても同じ並びになるのは？', options: ['●○○●○○●', '●○●○○○●'], answer: 0, explanation: '中央の●から左右に○○●。' },
  { level: 1, prompt: '「ねこがねころぶ」に「ねこ」は何匹隠れている？', options: ['２匹', '１匹'], answer: 0, explanation: '「ねこ」が「ねこ」ろぶ。２か所にある。' },
  { level: 1, prompt: '「雨」の下に「田」を置くと？', options: ['雷', '雪'], answer: 0, explanation: '上に雨、下に田で「雷」。' },
  { level: 1, prompt: '時計の長針が半周。何秒たった？', options: ['1800秒', '180秒'], answer: 0, explanation: '半周は30分。30×60＝1800秒。' },
  { level: 1, prompt: '「たぬき」の暗号。たみたかたん は？', options: ['みかん', 'みたん'], answer: 0, explanation: '「た」を抜くと「み・か・ん」。' },
  { level: 1, prompt: '「あさって」の２日前は？', options: ['今日', '昨日'], answer: 0, explanation: '２日先から２日戻ると今日。' },
  { level: 1, prompt: '「日」に横棒を１本足してできるのは？', options: ['目', '田'], answer: 0, explanation: '田にするには縦棒を足す。' },
  { level: 1, prompt: '「門」に耳を入れると？', options: ['聞', '問'], answer: 0, explanation: '耳を入れると聞、口なら問。' },
  { level: 1, prompt: '「しか」の前に１文字足して海の動物に。足すのは？', options: ['あ', 'い'], answer: 0, explanation: '「あ」＋「しか」でアシカ。' },
  { level: 1, prompt: '「くま」の間に１文字足すと乗り物に。足すのは？', options: ['る', 'ろ'], answer: 0, explanation: '「く・る・ま」で車になる。' },
  { level: 1, prompt: '「朝」に隠れた天体は月ともう１つ、どっち？', options: ['日', '星'], answer: 0, explanation: '左の十と十の間に日がある。' },
  { level: 1, prompt: '「明・暗・晴」に共通して隠れている字は？', options: ['日', '月'], answer: 0, explanation: '３文字とも左側は日へん。' },
  { level: 1, prompt: '「さかさま」を逆から読むと？', options: ['まさかさ', 'まかささ'], answer: 0, explanation: '最後から、ま・さ・か・さ。' },
  { level: 2, prompt: '「↗ ↓ ←」を鏡に映すと？（左右反転）', options: ['→ ↓ ↖', '↖ ↓ →'], answer: 0, explanation: '向きも順番も左右が入れ替わる。' },
  { level: 2, prompt: '●が２つずつ移動。●○○○○ → ○○●○○ → ○○○○● → ？（右端の次は左端）', options: ['○●○○○', '○○●○○'], answer: 0, explanation: '５番目から１番目、２番目へ。' },
  { level: 2, prompt: '「□車・□話・□池」に共通する字は？', options: ['電', '自'], answer: 0, explanation: '電車・電話・電池。' },
  { level: 2, prompt: '「一、十、百、千」合計の画数は？', options: ['12画', '11画'], answer: 0, explanation: '１＋２＋６＋３で12画。' },
  { level: 2, prompt: '10人の列で前から４人目。後ろからは？', options: ['７人目', '６人目'], answer: 0, explanation: '後ろに６人。自分を入れて７人目。' },
  { level: 2, prompt: '月曜から数えて10日目。月曜を１日目とする。', options: ['水曜', '木曜'], answer: 0, explanation: '８日目も月曜。あと２日で水曜。' },
  { level: 2, prompt: '北を向き、右に270度回ると？', options: ['西', '東'], answer: 0, explanation: '右に３回、東・南・西の順。' },
  { level: 2, prompt: '鏡の時計が８時ちょうど。実際は？', options: ['４時', '５時'], answer: 0, explanation: '12と６を結ぶ線で折り返すと４時。' },
  { level: 2, prompt: '２位の走者だけを抜いた。今は？', options: ['２位', '１位'], answer: 0, explanation: '抜いた相手の順位に入る。' },
  { level: 2, prompt: '「空港・空腹・空箱」で読み方が違う「空」は？', options: ['空箱', '空腹'], answer: 0, explanation: '空箱は「から」。ほかは「くう」。' },
  { level: 2, prompt: '５本の棒を１列につなぐ。継ぎ目はいくつ？', options: ['４か所', '５か所'], answer: 0, explanation: '最初の１本に残り４本をつなぐ。' },
  { level: 2, prompt: '「東京→京都→都市」。同じつなぎ方で次は？', options: ['市場', '場所'], answer: 0, explanation: '最後の字を次の先頭に使う。' },
  { level: 2, prompt: '「カラス」に濁点を付けて窓の材料に。どこに付ける？', options: ['１文字目', '３文字目'], answer: 0, explanation: '「カ」を「ガ」に変えてガラス。' },
  { level: 2, prompt: '「大雨」と「大」の読みが違うのは？', options: ['大豆', '大声'], answer: 0, explanation: '大豆は「だいず」。ほかは「おお」。' },
  { level: 3, prompt: '△＋□＝９　□＋□＝８　△×□は？', options: ['20', '18'], answer: 0, explanation: '□は４、△は５。５×４＝20。' },
  { level: 3, prompt: '「↑ → ↙」全体を180度回すと？', options: ['↗ ← ↓', '↓ ← ↗'], answer: 0, explanation: '順番を逆にして、全て逆向きに。' },
  { level: 3, prompt: '１から30まで書くと「２」は何回？', options: ['13回', '12回'], answer: 0, explanation: '十の位に10回、一の位に３回。' },
  { level: 3, prompt: '正方形の紙の角を１つだけ直線で切り落とす。残る角は？', options: ['５つ', '３つ'], answer: 0, explanation: '１つ消えて、切り口に２つ増える。' },
  { level: 3, prompt: '１時間に３分進む時計を正午に合わせた。４時間後の表示は？', options: ['４時12分', '４時９分'], answer: 0, explanation: '４時間で３分×４＝12分進む。' },
  { level: 3, prompt: '鐘の１打目から３打目まで４秒。等間隔で５打目まで何秒？', options: ['８秒', '10秒'], answer: 0, explanation: '間隔は２秒。５回なら間は４つ。' },
  { level: 3, prompt: '「きのうの明日」の３日後が金曜。今日は？', options: ['火曜', '水曜'], answer: 0, explanation: 'きのうの明日は今日。金曜の３日前。' },
  { level: 3, prompt: '３人で総当たり。全組が２試合ずつ戦うと？', options: ['６試合', '９試合'], answer: 0, explanation: '組は３通り。３×２で６試合。' },
  { level: 3, prompt: '「□道・下□・□面・手□」に共通する字は？', options: ['水', '地'], answer: 0, explanation: '水道・下水・水面・手水。' },
  { level: 3, prompt: '７時半。短針は７と８の真ん中を過ぎた？', options: ['真ん中', '過ぎた'], answer: 0, explanation: '30分で短針はちょうど中間。' },
  { level: 3, prompt: '100円の品を２割引き。その値段を２割増しにすると？', options: ['96円', '100円'], answer: 0, explanation: '80円の２割は16円。足して96円。' },
  { level: 3, prompt: '「口→回→品」。囲まれた空間が次に１つ増えるのは？', options: ['田', '日'], answer: 0, explanation: '空間が１、２、３、４個と増える。' },
  { level: 3, prompt: '「えき→きえ」「くすり→りくす」。では「たけのこ」は？', options: ['こたけの', 'このけた'], answer: 0, explanation: '最後の１文字だけを先頭へ。' },
  { level: 3, prompt: '「かさ→きし」「あい→いう」。では「たこ」は？', options: ['ちさ', 'ちな'], answer: 0, explanation: '五十音順で１つ先。た→ち、こ→さ。' },
]

export type ThreeChoiceQuestion = {
  prompt: string
  options: readonly [string, string, string]
  answer: 0 | 1 | 2
  explanation: string
}

// 横4列。floor-clues.png は5段、floor-pairs.png は4段。左右2枚で1問。
// 番組と同じく、枠には最後のかな1文字だけを見せる（mask の□はかな1文字）。
type PictureWordSource = Omit<PictureWordQuestion, 'mask'>
export type PictureWordQuestion = {
  hint: string
  pair: number
  sheet?: 'pairs'
  split?: readonly [number, number]
  zone: number
  mask: string
  reading: string
  meanings: readonly [string, string]
  descriptions: readonly [string, string]
}

const floorQuestionSource: readonly PictureWordSource[] = [
  { pair: 0, zone: 1, reading: 'かみをきる', hint: 'はさみは同じ。切られているものを、どちらも２文字で。', meanings: ['紙を切る', '髪を切る'], descriptions: ['はさみで白い紙を切る男の子', '美容師が髪を切っている'] },
  { pair: 1, zone: 1, reading: 'はなをかく', hint: '左は絵の具、右は指。手の動きを同じ動詞で言うと？', meanings: ['花を描く', '鼻をかく'], descriptions: ['赤い花を描く子', '鼻がかゆい子'] },
  { pair: 2, zone: 1, reading: 'あめがふる', hint: '傘に当たるものは、左は冷たく、右は甘い。', meanings: ['雨が降る', '飴が降る'], descriptions: ['傘の上に降る雨粒', '傘の上に降るキャンディー'] },
  { pair: 3, zone: 1, reading: 'くもにのる', hint: '空に浮かぶものと、糸を出す生き物。どちらも２文字。', meanings: ['雲に乗る', '蜘蛛に乗る'], descriptions: ['白い雲にまたがる子', '大きなクモにまたがる子'] },
  { pair: 4, zone: 2, reading: 'はしをわたす', hint: '食卓では相手の手へ、川では向こう岸へ。', meanings: ['箸を渡す', '橋を渡す'], descriptions: ['食事用の箸を手渡す子', 'クレーンで川に橋を架ける様子'] },
  { pair: 6, split: [3, 2], zone: 2, reading: 'くるまでまつ', hint: '左は乗り物の中。右は「いつまで？」に注目。', meanings: ['車で待つ', '来るまで待つ'], descriptions: ['自動車の中で時計を見る人', 'バスの到着を待っている人'] },
  { pair: 7, split: [2, 3], zone: 2, reading: 'ぱんつくった', hint: '左は焼いたもの、右はヤギが食べたもの。右の名詞は１文字長い。', meanings: ['パン作った', 'パンツ食った'], descriptions: ['焼きたてのパンを見せるパン職人', 'しま模様のパンツを食べるヤギ'] },
  { pair: 8, split: [4, 3], zone: 3, reading: 'にわにはにわ', hint: '左は鳥の数、右は古墳に並ぶ焼き物。最後の３文字に注目。', meanings: ['庭には二羽', '庭に埴輪'], descriptions: ['庭にいる二羽のニワトリ', '庭に置かれた埴輪'] },
  { sheet: 'pairs', pair: 0, zone: 1, reading: 'ふくをきる', hint: '左は身につける、右ははさみを使う。動詞の音が同じ。', meanings: ['服を着る', '服を切る'], descriptions: ['赤いシャツを頭からかぶる子', '赤いシャツにはさみを入れる様子'] },
  { sheet: 'pairs', pair: 1, zone: 1, reading: 'はながたかい', hint: '鼻の長さと、花の値段を同じ形容詞で。', meanings: ['鼻が高い', '花が高い'], descriptions: ['鼻が長く突き出た少女', '花の値札に驚く客'] },
  { sheet: 'pairs', pair: 2, zone: 2, reading: 'くつしたをはく', hint: '足に通す動作と、ほうきを使う動作は同じ音。', meanings: ['靴下を履く', '靴下を掃く'], descriptions: ['足にしま模様の靴下を通す子', 'ほうきで靴下を集める子'] },
  { sheet: 'pairs', pair: 3, zone: 2, reading: 'しかのいしゃ', hint: '左は角のある動物。右は病院の診療科。', meanings: ['鹿の医者', '歯科の医者'], descriptions: ['聴診器を首にかけた鹿', '患者の歯を診る人'] },
  { sheet: 'pairs', pair: 4, zone: 3, split: [5, 4], reading: 'おしょくじけん', hint: '左はレストランで使えるもの。右はニュースになる不正。', meanings: ['お食事券', '汚職事件'], descriptions: ['ナイフとフォークと料理が描かれたチケット', '机の下で現金をこっそり受け取る政治家'] },
  { sheet: 'pairs', pair: 5, zone: 3, split: [3, 4], reading: 'ここではきものをぬぐ', hint: '左は靴、右は和服。「は」をどちらの言葉に付ける？', meanings: ['ここで履物を脱ぐ', 'ここでは着物を脱ぐ'], descriptions: ['玄関で靴を脱ぐ少年', '花柄の着物を肩から外す女性'] },
  { sheet: 'pairs', pair: 6, zone: 3, split: [4, 3], reading: 'きょうふのみそしる', hint: '左は怖い気持ち。右は「きょう」のあとに、お椀の具を１文字で。', meanings: ['恐怖の味噌汁', '今日、麩の味噌汁'], descriptions: ['お椀から出たお化けに驚く人', 'カレンダーの前で汁の中の麩を食べる人'] },
  { sheet: 'pairs', pair: 7, zone: 1, reading: 'たこをあげる', hint: '左は空へ、右は油の中へ。お正月の遊びと料理に共通する動詞。', meanings: ['凧を揚げる', 'タコを揚げる'], descriptions: ['糸を持ち空を見上げる子', '油の鍋にタコを入れる料理人'] },
]

export const floorQuestions: readonly PictureWordQuestion[] = floorQuestionSource.map(q =>
  ({ ...q, mask: '□'.repeat(q.reading.length - 1) + q.reading.slice(-1) }))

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
  { prompt: '「彼の独壇場だった」。どんな場面？', options: ['彼だけが大活躍した', '彼だけが孤立した', '彼だけが舞台に残った'], answer: 0, explanation: 'その人だけが思う存分に力を発揮する場面。' },
  { prompt: '「彼女の説明に舌を巻いた」。聞き手の気持ちは？', options: ['見事だと感心した', '難しくて困り果てた', 'あきれて言葉を失った'], answer: 0, explanation: '驚くほど優れていると感じ、感心すること。' },
  { prompt: '「あの二人は気が置けない仲だ」。どんな仲？', options: ['遠慮せずに話せる', '油断すると裏切られる', '互いの顔色をうかがう'], answer: 0, explanation: '気を遣う必要がないほど親しい間柄。' },
  { prompt: '「交渉で相手に花を持たせた」。何をした？', options: ['相手に手柄を譲った', '相手に贈り物をした', '相手に期待を抱かせた'], answer: 0, explanation: '相手を立て、名誉や手柄を譲ること。' },
  { prompt: '「それでは姑息な対策だ」。姑息の本来の意味は？', options: ['その場しのぎ', 'ひきょうなこと', 'けちなこと'], answer: 0, explanation: '「姑」はしばらく、「息」は休む。一時の間に合わせのこと。' },
  { prompt: '「彼にこの仕事は役不足だ」。役不足の本来の意味は？', options: ['力量に対して役目が軽すぎる', '役目に対して力量が足りない', '役者の人数が足りない'], answer: 0, explanation: '力が足りないのは「力不足」。' },
  { prompt: '「３位なら御の字だ」。御の字の本来の意味は？', options: ['大いにありがたいこと', 'いちおう納得できること', 'まあまあ満足なこと'], answer: 0, explanation: '「御」の字を付けたいほど、ありがたいもの。' },
  { prompt: '「議論が煮詰まった」。煮詰まるの本来の意味は？', options: ['議論が出つくして結論が近づく', '行き詰まって先へ進めない', '話がこじれて険悪になる'], answer: 0, explanation: '十分に検討され、結論を出す段階に来ること。' },
  { prompt: '「落語のさわりを聞かせて」。さわりの本来の意味は？', options: ['いちばんの聞かせどころ', '話の最初の部分', '触れてはいけない話題'], answer: 0, explanation: 'もとは浄瑠璃で最も聞きどころの部分。' },
  { prompt: '「仲間に檄を飛ばした」。檄を飛ばすの本来の意味は？', options: ['考えを広く知らせ同意を求める', '元気のない人を叱って励ます', '大声で怒鳴りつける'], answer: 0, explanation: '「檄」は人々を集めるための文書。' },
  { prompt: '「なし崩しに進める」。なし崩しの本来の意味は？', options: ['物事を少しずつ片付ける', 'うやむやのまま済ませる', '一気に台無しにする'], answer: 0, explanation: '借金を少しずつ返す「済し崩し」から。' },
  { prompt: '「時間の都合で割愛します」。割愛の本来の意味は？', options: ['惜しいと思いながら省く', '不要なものを切り捨てる', '愛情を分け与える'], answer: 0, explanation: '愛着を断ち切って手放すこと。' },
]

export type CaveQuestion = ThreeChoiceQuestion & { level: 1 | 2 | 3; clue: string; hint: string }

export const caveQuestions: readonly CaveQuestion[] = [
  { level: 1, clue: '朝□　祝□　□焼け　□食', prompt: '４つの□に同じ字を刻め。', options: ['日', '空', '月'], answer: 0,
    hint: '最後の熟語は太陽が隠れる現象。', explanation: '朝日・祝日・日焼け・日食。前後どちらにも「日」が入る。' },
  { level: 1, clue: '石・砂・岩・砕・研', prompt: '「石」の形は全部でいくつ隠れている？', options: ['５つ', '４つ', '６つ'], answer: 0,
    hint: '左側だけでなく、下も見よう。', explanation: '石が１つ、石へんが３つ、岩の下にもう１つ。' },
  { level: 1, clue: '子 → 丑 → 寅 → 卯 → 辰 → □', prompt: '次の動物が通った跡はどれ？', options: ['足跡がない', 'ひづめの跡', '鳥の足跡'], answer: 0,
    hint: '年賀状の動物を順に思い出そう。', explanation: '辰の次は巳。ヘビには足がない。' },
  { level: 1, clue: '一 → 二 → 三 → 五 → 八 → □', prompt: '直前の２枚を足して次の札を作る。□は？', options: ['十三', '十一', '十六'], answer: 0,
    hint: '三と五を合わせて八。次はどの２枚？', explanation: '五と八で十三。増えた分だけ足すと十一になってしまう。' },
  { level: 1, clue: 'さくら → らくだ → □ → ごりら', prompt: 'しりとりの鎖をつなぐ、食べ物の札は？', options: ['だんご', 'たまご', 'だいこん'], answer: 0,
    hint: '前の最後と、次の最初を両方見よう。', explanation: '「だ」で始まり「ご」で終わるのは「だんご」。' },
  { level: 1, clue: '池 → 也　海 → 毎　波 → 皮', prompt: '同じように「油」から水を抜くと何が残る？', options: ['由', '田', '甲'], answer: 0,
    hint: '３つの点を一緒に取り除こう。', explanation: 'さんずいを取ると「由」。縦棒が上に突き出す。' },
  { level: 2, clue: '金貨３枚＝銀貨６枚　銀貨２枚＝銅貨８枚', prompt: '同じ交換所で金貨２枚を全部銅貨にすると？', options: ['16枚', '12枚', '24枚'], answer: 0,
    hint: '金貨１枚を銀貨に替えてから考えよう。', explanation: '金２枚は銀４枚。銀２枚分の銅８枚を２組もらえる。' },
  { level: 2, clue: 'あいす → い　くるま → る　きって → っ', prompt: '「あかり・おたま・みちる」の３枚から浮かぶ言葉は？', options: ['かたち', 'あおみ', 'りまる'], answer: 0,
    hint: '小さい「っ」も１文字として数える。', explanation: '中央の１文字ずつを拾うと「か・た・ち」。' },
  { level: 2, clue: '北へ３歩　東へ２歩　南へ５歩', prompt: '出発点へ一直線に戻りたい。どちらを向く？', options: ['北西', '南東', '北東'], answer: 0,
    hint: '今いる場所から見た出発点を探そう。', explanation: '今は出発点の東２歩、南２歩。戻る向きは北西。' },
  { level: 2, clue: '赤・青・黄・赤・青・黄・…', prompt: '同じ順に並ぶ石。左から数えて50番目と同じ色は何番目？', options: ['８番目', '９番目', '10番目'], answer: 0,
    hint: '３個ずつの組に分けて、余りを見よう。', explanation: '50も８も３で割ると２余る。どちらも組の２番目の青。' },
  { level: 2, clue: '□　→　□□　→　□□□', prompt: '正方形を横一列にすき間なく並べた。１辺が１cmなら３枚の外周は？', options: ['８cm', '10cm', '12cm'], answer: 0,
    hint: 'くっついた辺は外側から見えない。', explanation: '縦１cm、横３cmの長方形。１＋３＋１＋３で８cm。' },
  { level: 2, clue: '「い」＝12　「か」＝21　「す」＝33　「と」＝45', prompt: '五十音表で「ねこ」を表す石版は？', options: ['54・25', '45・52', '54・52'], answer: 0,
    hint: '最初の数字が行。あ行が１、か行が２。', explanation: 'ねは、な行の４番目で54。こは、か行の５番目で25。' },
  { level: 3, clue: '赤「ここに宝はない」　青「赤にある」　黄「青にはない」', prompt: '宝は１箱だけ。３枚の札のうち本当は１枚だけ。宝はどこ？', options: ['青の箱', '赤の箱', '黄の箱'], answer: 0,
    hint: '赤と青の札は、必ず一方だけが本当になる。', explanation: '赤と青で本当が１枚。黄がうそなので、宝は青にある。' },
  { level: 3, clue: '４分計と７分計を同時に開始。空になったらすぐ返す。', prompt: '４分計が２度目に空になったときだけ、両方を返す。７分計が２度目に空になるのは開始から？', options: ['９分後', '11分後', '14分後'], answer: 0,
    hint: '８分時点で７分計の下には何分ぶんの砂がある？', explanation: '７分から８分までに落ちた砂は１分ぶん。返して１分後、開始９分で空になる。' },
  { level: 3, clue: '２桁の暗証番号。十の位と一の位の和は11。', prompt: '数字を逆にすると元の番号より27小さい。元の番号の十の位は？', options: ['７', '８', '４'], answer: 0,
    hint: '十の位が１大きいごとに、逆にした数との差は９増える。', explanation: '２つの数字の差は27÷９＝３。和が11なので７と４。74−47＝27。' },
  { level: 3, clue: '９個の石のうち１個だけ重い。残りは同じ重さ。', prompt: '分銅のない天びんで必ず特定するには、最少で何回？', options: ['２回', '３回', '４回'], answer: 0,
    hint: '天びんの結果は左、右、つり合いの３通り。', explanation: '３個ずつ比べ、重い側か残りの３個に絞る。その中の２個を比べれば決まる。' },
  { level: 3, clue: '立方体の各辺を３等分し、同じ大きさの立方体27個に切る。', prompt: '切る前に外側６面を金色に塗った。ちょうど２面が金色の小立方体は？', options: ['12個', '８個', '６個'], answer: 0,
    hint: '角の小立方体には３面、面の中央には１面だけ色が付く。', explanation: '２面が塗られるのは辺の真ん中だけ。辺は上４本、下４本、縦４本。' },
  { level: 3, clue: 'ＡはＢより先。ＣはＡより後。ＤはＢより先。', prompt: '４人が１列で門を通った。２番目がＣなら、３番目は誰？', options: ['Ｄ', 'Ｂ', 'Ａ'], answer: 0,
    hint: 'Ｃより先に通れるのは１人しかいない。', explanation: 'Ａが１番、Ｃが２番。ＤはＢより先なので３番はＤ。' },
]

export function drawCaveQuestions() {
  return [1, 2, 3].map(level => shuffleOptions(shuffle(caveQuestions.filter(q => q.level === level))[0]))
}

export type TabletSet = { words: readonly [string, string, string]; dummy: string; decoys: readonly string[] }

// 10 枚（熟語 3 つ分の 9 枚 + ダミー 1 枚）。番組と同じく、正解以外の 3 文字熟語（decoys）も
// わざと作れるようにしてある。罠の熟語は複数の正解に必要な字を使うので、
// それを組むと残りの熟語が作れなくなる。正解の組み合わせは 1 通りだけ。
export const tabletSets: readonly TabletSet[] = [
  { words: ['図書館', '地下鉄', '音楽室'], dummy: '上', decoys: ['地下室', '図書室'] },
  { words: ['雪景色', '外国語', '人気者'], dummy: '天', decoys: ['外国人'] },
  { words: ['飛行機', '時計台', '運動場'], dummy: '車', decoys: ['飛行場'] },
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
