import { useCallback, useEffect, useRef, useState } from 'react'
import { GAME_TITLE, stages, type PlayableStageId } from './game/data'
import { MummyStage, type StageResult } from './game/MummyStage'
import { MummyReviewScreen } from './game/MummyReviewScreen'
import { mummyQuestions, pickMummyQuestion } from './game/mummyQuestions'
import { WallStage } from './game/WallStage'
import { FloorStage } from './game/FloorStage'
import { CaveStage } from './game/CaveStage'
import { readSave, recordClear, recordMummyReview, writeSave, type MummyReview, type Settings } from './game/storage'
import { soundManager } from './game/sound'
import { CueTelop, StageIntro } from './game/broadcast'

type Screen = 'title' | 'select' | 'howto' | 'settings' | 'play' | 'result' | 'study'

function App() {
  const [screen, setScreen] = useState<Screen>('title')
  const [stage, setStage] = useState<PlayableStageId>('mummy')
  const [run, setRun] = useState(0)
  const [intro, setIntro] = useState(false)
  const activeRun = useRef(0)
  const [result, setResult] = useState<StageResult | null>(null)
  const [save, setSave] = useState(readSave)
  const [mummyQuestion, setMummyQuestion] = useState(mummyQuestions[0])
  const [studyQuestionId, setStudyQuestionId] = useState<string | null>(null)
  const [studyOrigin, setStudyOrigin] = useState<'title' | 'select' | 'result'>('title')
  useEffect(() => { writeSave(save); soundManager.setVolumes(save.settings) }, [save])
  const start = (id: PlayableStageId) => {
    soundManager.play('select')
    soundManager.stopBgm()
    setIntro(true)
    if (id === 'mummy') setMummyQuestion(pickMummyQuestion(save.mummyReviews.map((review) => review.questionId)))
    setStage(id)
    setResult(null)
    activeRun.current += 1
    setRun(activeRun.current)
    setScreen('play')
  }
  const end = useCallback((next: StageResult, sourceRun: number) => {
    if (sourceRun !== activeRun.current) return
    activeRun.current += 1
    soundManager.stopBgm()
    soundManager.play(next.ending === 'clear' ? 'clear' : 'gameover')
    if (next.ending === 'clear') setSave((current) => recordClear(current, stage, next.elapsed))
    setResult(next)
    setScreen('result')
  }, [stage])
  const handleStageEnd = useCallback((next: StageResult) => end(next, run), [end, run])
  const handleMummyReview = useCallback((review: MummyReview) => {
    setSave((current) => recordMummyReview(current, review))
  }, [])
  const openStudy = (origin: typeof studyOrigin) => {
    setStudyOrigin(origin)
    setStudyQuestionId(origin === 'result' ? mummyQuestion.id : null)
    setScreen('study')
  }
  const exitStage = () => { activeRun.current += 1; soundManager.stopBgm(); setScreen('select') }
  const updateSettings = (field: keyof Settings, value: number) => {
    setSave((current) => ({ ...current, settings: { ...current.settings, [field]: value } }))
    if (field === 'seVolume') soundManager.play('select')
  }
  const stageInfo = stages.find((item) => item.id === stage)!

  if (screen === 'play' && intro) {
    return <StageIntro key={`intro-${run}`} number={stageInfo.number} name={stageInfo.name} rule={stageInfo.rule} accent={stageInfo.accent} onDone={() => { soundManager.startBgm(stage); setIntro(false) }} />
  }

  if (screen === 'play') {
    return <>{stage === 'mummy'
      ? <MummyStage key={`${stage}-${run}`} question={mummyQuestion} onEnd={handleStageEnd} onExit={exitStage} onReview={handleMummyReview} />
      : stage === 'wall'
        ? <WallStage key={`${stage}-${run}`} onEnd={handleStageEnd} onExit={exitStage} />
        : stage === 'floor'
          ? <FloorStage key={`${stage}-${run}`} onEnd={handleStageEnd} onExit={exitStage} />
          : <CaveStage key={`${stage}-${run}`} onEnd={handleStageEnd} onExit={exitStage} />}
      <CueTelop />
      <div className="broadcast-grain" aria-hidden="true" />
    </>
  }

  return (
    <main className="shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <header className="site-header"><button className="brand" onClick={() => setScreen('title')}>R<span>◆</span>S <small>{GAME_TITLE}</small></button><span>AN ORIGINAL PUZZLE ACTION GAME</span></header>
      {screen === 'study' && <MummyReviewScreen
        reviews={save.mummyReviews}
        selectedId={studyQuestionId}
        onSelect={setStudyQuestionId}
        onBack={() => setScreen(studyOrigin)}
        backLabel={{ title: 'タイトル', select: 'ステージ選択', result: '結果' }[studyOrigin]}
      />}
      {screen === 'title' && <section className="title-screen">
        <div className="title-copy"><div className="eyebrow">THE TEMPLE IS WAITING · FOUR TRIALS</div><h1>RIDDLE<br /><em>SURVIVAL</em></h1><p>謎を解け。仕掛けを越えろ。<br />古代神殿から、生きて帰れ。</p><div className="menu-actions"><button className="primary" onClick={() => setScreen('select')}>START <span>→</span></button><button onClick={() => openStudy('title')}>ミイラの間を復習</button><button onClick={() => setScreen('howto')}>HOW TO PLAY</button><button onClick={() => setScreen('settings')}>SETTINGS</button></div></div>
        <div className="hero-art" aria-hidden="true"><div className="sun" /><div className="pyramid pyramid-back" /><div className="pyramid pyramid-front" /><div className="entrance" /><div className="hero-floor" /></div>
        <div className="title-footer"><span>01 — MUMMY CHAMBER</span><span>02 — CLOSING WALLS</span><span>03 — TILTING FLOOR</span><span>04 — CAVE OF ORBS</span></div>
      </section>}
      {screen === 'select' && <section className="content-screen"><div className="eyebrow">CHOOSE YOUR TRIAL</div><h1>STAGE SELECT</h1><p className="lead">挑戦する間を選んでください。</p><button className="secondary-button study-from-select" onClick={() => openStudy('select')}>ミイラの間を復習</button><div className="stage-grid">{stages.map((item) => <button key={item.id} className="stage-card" onClick={() => start(item.id)} style={{ '--accent': item.accent } as React.CSSProperties}><span className="stage-number">{item.number}</span><span className="stage-symbol">{item.id === 'mummy' ? '◉' : item.id === 'wall' ? '▥' : item.id === 'floor' ? '◇' : '◒'}</span><strong>{item.name}</strong><small>{item.subtitle}</small><span className="stage-record">{save.records[item.id].cleared ? `CLEAR · BEST ${save.records[item.id].bestTime?.toFixed(1)}s` : '未クリア'}</span><span className="stage-action">ENTER →</span></button>)}</div><button className="text-button" onClick={() => setScreen('title')}>← TITLE</button></section>}
      {screen === 'howto' && <section className="content-screen narrow"><div className="eyebrow">SURVIVAL GUIDE</div><h1>HOW TO PLAY</h1><p className="lead">各ステージの試練を突破して脱出してください。</p><div className="info-card"><h2>基本操作</h2><dl><div><dt>W / ↑、S / ↓</dt><dd>壁の間は W / ↑ 長押しで脱出・床の間は前後移動</dd></div><div><dt>A / ←、D / →</dt><dd>壁の間の左右のレバー（二択）・鉄球操作、床の間の左右移動、洞窟の間の宝玉選び</dd></div><div><dt>同じ方向キーを２回</dt><dd>床の間で助走（ダッシュ）。対岸の足場へ届くのに必要</dd></div><div><dt>W ＋ Space</dt><dd>床の間で斜め上の足場へジャンプ。ロープの前の Space でつかまる</dd></div><div><dt>E</dt><dd>壁の間で鍵穴を開ける・洞窟の間で宝玉を台座に置く</dd></div><div><dt>H</dt><dd>洞窟の間のサポート（ヒント、1回）</dd></div><div><dt>1 / 2 / 3</dt><dd>壁の間で挑戦者を選ぶ・床の間の坂落ちで赤・青・黄の玉を選ぶ</dd></div><div><dt>Enter</dt><dd>テキスト回答を送信</dd></div></dl><p>ミイラの間は一般常識の問題に60秒で７種類回答。挑戦した問題は、結果画面やタイトルから復習できます。壁の間は残った全員分を順に回答し、全員正解３回で１人が鉄球の試練へ。30秒以内に鉄球を青い筒に落とし、鍵を回して脱出します。複数本の解錠も可能。合計３本を回して１人以上生還するとクリアです。床の間は滑る斜面の足場で２枚の絵を同じ読みで表す穴埋めに答え、対岸に出た足場へ助走をつけて跳び移ります。最後は Space でロープをつかみ、D で右の台座へ。1 / 2 / 3 で玉を選び、A ＋ S で左下の金色の足場に降りて E で答えます。洞窟の間は狭い横穴にうつぶせで閉じ込められ、三択の正解の色の宝玉を台座に置きます。間違えると３秒後に床が開きます。三つの洞窟を越えたら外の石版の間で、90秒以内に３文字の熟語を３つ作ります。</p></div><button className="text-button" onClick={() => setScreen('title')}>← TITLE</button></section>}
      {screen === 'settings' && <section className="content-screen narrow"><div className="eyebrow">OPTIONS</div><h1>SETTINGS</h1><div className="info-card"><h2>サウンド</h2><label className="volume-control"><span>BGM 音量 <b>{Math.round(save.settings.bgmVolume * 100)}%</b></span><input type="range" min="0" max="1" step="0.01" value={save.settings.bgmVolume} onChange={(event) => updateSettings('bgmVolume', Number(event.target.value))} /></label><label className="volume-control"><span>効果音 音量 <b>{Math.round(save.settings.seVolume * 100)}%</b></span><input type="range" min="0" max="1" step="0.01" value={save.settings.seVolume} onChange={(event) => updateSettings('seVolume', Number(event.target.value))} /></label><p>設定・クリア記録・ミイラの間の学習履歴は、このブラウザに保存されます。</p><button className="secondary-button" onClick={() => soundManager.play('correct')}>効果音を試す</button><button className="secondary-button" onClick={() => setScreen('howto')}>操作説明を見る</button></div><button className="text-button" onClick={() => setScreen('title')}>← TITLE</button></section>}
      {screen === 'result' && result && <section className={`result-screen ${result.ending}`}><div className="result-glow" /><div className="eyebrow">{stageInfo.name} · RESULT</div><div className={`verdict ${result.ending === 'clear' ? 'clear' : 'failed'}`}>{result.ending === 'clear' ? '脱出成功' : '脱落'}</div><h1 className={result.ending === 'clear' ? 'clear' : 'failed'}>{result.ending === 'clear' ? 'STAGE CLEAR' : 'GAME OVER'}</h1><p>{result.reason}</p><div className="result-stats"><div><small>TIME</small><strong>{result.elapsed.toFixed(1)}<span>s</span></strong></div><div><small>CORRECT</small><strong>{result.correct}</strong></div><div><small>MISSES</small><strong>{result.misses}</strong></div></div>{save.records[stage].cleared && <p className="best-time">BEST TIME · {save.records[stage].bestTime?.toFixed(1)}s</p>}<div className="result-actions"><button className="primary" onClick={() => start(stage)}>RETRY <span>↺</span></button>{stage === 'mummy' && <button onClick={() => openStudy('result')}>この問題を復習</button>}<button onClick={() => setScreen('select')}>STAGE SELECT</button><button onClick={() => setScreen('title')}>TITLE</button></div></section>}
      <CueTelop />
      <footer className="site-footer">© RIDDLE SURVIVAL · ORIGINAL FAN-MADE GAME</footer>
    </main>
  )
}

export default App
