import { shuffle, wallQuestions, type ChoiceQuestion } from './data'
import { BALL_RADIUS, G, RAIL_LENGTH, RAIL_MAX, RAIL_MIN, TUBE_MOUTH_Y, TUBE_RADIUS, TUBE_Z, railPoint } from './physics'
import { pressed } from './useKeys'
import { soundManager } from './sound'

export type Choice = 0 | 1
type Phase = 'quiz' | 'reveal' | 'select' | 'rail' | 'escape' | 'closed' | 'safe'
export const colors = ['赤', '青', '黄']
export const paint = ['#f96756', '#58baff', '#ffd55a']
const startWidth = 0.021
const freshBall = () => ({ mode: 'wait' as 'wait' | 'roll' | 'drop' | 'out', s: 0, v: 0,
  ...railPoint(0, startWidth), vy: 0, spin: 0, t: 0 })
export type Ball = ReturnType<typeof freshBall>

export class WallGame {
  phase: Phase = 'quiz'
  team = [0, 1, 2]
  active = 0
  answers: Choice[] = []
  private pools: ChoiceQuestion[][] = [[], [], []]
  question = this.drawQuestion(1)

  points = 0
  correct = 0
  misses = 0
  elapsed = 0
  quizLeft = 180
  trialLeft = 30
  delay = 0
  unlocked = 0
  held = 0
  turned = 0
  saved = 0
  playerZ = 0
  walk = 0
  width = startWidth
  ball = freshBall()
  feedback = ''
  result?: { ending: 'clear' | 'gameover'; reason: string }

  get gap() { return this.quizLeft * 0.02 }
  get inQuiz() { return this.phase === 'quiz' || this.phase === 'reveal' || this.phase === 'select' }
  get remaining() { return this.inQuiz ? this.quizLeft : this.trialLeft }
  get needed() { return Math.max(1, 3 - this.unlocked - this.team.length) }
  get closing() { return this.phase === 'closed' ? Math.min(1, (1.8 - this.delay) * 2) : 0 }

  private drawQuestion(level: number): ChoiceQuestion {
    const pool = this.pools[level - 1]
    if (!pool.length) pool.push(...shuffle(wallQuestions.filter(q => q.level === level)))
    const q = pool.pop()!
    return Math.random() < 0.5 ? q : { ...q, options: [q.options[1], q.options[0]], answer: q.answer === 0 ? 1 : 0 }
  }

  input(code: string) {
    if (this.result) return
    if (this.phase === 'quiz') {
      if (code === 'KeyA' || code === 'ArrowLeft') this.answers.push(0)
      else if (code === 'KeyD' || code === 'ArrowRight') this.answers.push(1)
      if (this.answers.length !== this.team.length) return
      const good = this.answers.every(a => a === this.question.answer)
      if (good) { this.points++; this.correct++ }
      else this.misses++
      soundManager.play(good ? 'correct' : 'wrong')
      this.feedback = (good ? '全員正解！ ＋1点　' : '不正解　') + this.question.explanation
      this.phase = 'reveal'
      this.delay = 2.3
    } else if (this.phase === 'select') {
      const id = Number(code.replace(/^(Digit|Numpad)/, '')) - 1
      if (!this.team.includes(id)) return
      this.active = id
      this.team = this.team.filter(i => i !== id)
      this.phase = 'rail'
      this.trialLeft = 30
      this.playerZ = this.walk = this.held = this.turned = 0
      this.resetBall()
      this.feedback = '青い筒の少し手前でレールを開き切ろう'
      soundManager.play('go')
    } else if (this.phase === 'rail' && code === 'KeyE' && this.held) {
      this.held--
      this.turned++
      this.unlocked++
      soundManager.play('key')
      this.feedback = this.unlocked === 3 ? '3本解錠！ W で安全地帯へ走ろう' :
        this.held ? 'もう1本の鍵も E で回せる' : '解錠成功！ W で脱出、または次の鍵を狙おう'
    } else if (this.phase === 'rail' && this.turned && (code === 'KeyW' || code === 'ArrowUp')) {
      this.phase = 'escape'
    }
  }

  resetBall() {
    this.ball = freshBall()
    this.width = startWidth
  }

  advance() {
    if (!this.team.length || this.unlocked === 3) {
      const win = this.unlocked === 3 && this.saved > 0
      this.result = { ending: win ? 'clear' : 'gameover',
        reason: win ? `宝箱を解錠！ 生還${this.saved}人・秘宝${this.saved}体獲得` :
          this.unlocked < 3 ? `解錠は${this.unlocked}本。宝箱を開けられなかった` : '鍵は揃ったが全員脱落した' }
      return
    }
    this.phase = 'quiz'
    this.points = 0
  }

  tick(dt: number, keys: Set<string>) {
    this.elapsed += dt
    if (this.phase === 'quiz' || (this.phase === 'reveal' && this.points < 3)) {
      this.quizLeft = Math.max(0, this.quizLeft - dt)
      if (!this.quizLeft) {
        soundManager.play('boom')
        this.result = { ending: 'gameover', reason: 'クイズゾーンの壁が閉じた' }
        return
      }
    }
    if (this.phase === 'reveal' || this.phase === 'safe' || this.phase === 'closed') {
      this.delay -= dt
      if (this.delay > 0) return
      if (this.phase === 'reveal') {
        this.question = this.drawQuestion(this.points === 3 ? 1 : this.points + 1)
        this.answers = []
        this.phase = this.points === 3 ? 'select' : 'quiz'
      } else this.advance()
      return
    }
    if (this.inQuiz) return
    if (this.trialLeft > 5 && this.trialLeft - dt <= 5) soundManager.play('warning')
    this.trialLeft = Math.max(0, this.trialLeft - dt)
    if (!this.trialLeft) {
      this.phase = 'closed'
      this.delay = 1.8
      this.walk = 0
      soundManager.play('timeup')
      return
    }
    if (this.phase === 'rail' && this.turned && pressed(keys, 'KeyW', 'ArrowUp')) this.phase = 'escape'
    if (this.phase === 'escape') {
      this.walk = pressed(keys, 'KeyW', 'ArrowUp') ? 4 : 0
      this.playerZ -= this.walk * dt
      if (this.playerZ <= -10) {
        this.saved++
        this.walk = 0
        this.phase = 'safe'
        this.delay = 1.4
        soundManager.play('correct')
      }
    } else if (this.unlocked + this.held < 3) {
      const dir = Number(pressed(keys, 'KeyD', 'ArrowRight')) - Number(pressed(keys, 'KeyA', 'ArrowLeft'))
      // 細かく分割して筒の縁での判定をフレームレートに依存させない。
      for (let t = Math.min(dt, 0.25); t > 0; t -= 1 / 120) this.roll(Math.min(t, 1 / 120), dir)
    }
  }

  roll(dt: number, dir: number) {
    const b = this.ball
    b.t += dt
    this.width = Math.max(RAIL_MIN, Math.min(RAIL_MAX, this.width + dir * dt * 0.028))
    if (b.mode === 'wait' && b.t >= 0.6) b.mode = 'roll'
    if (b.mode === 'roll') {
      // 手前を開くと球が沈んで前進し、閉じると傾斜で奥へ戻る。
      const acceleration = 12 * (this.width - 0.03) - 0.24 * b.v
      b.v = Math.max(-0.6, b.v + acceleration * dt)
      b.s = Math.max(0, b.s + b.v * dt)
      if (!b.s) b.v = 0
      b.spin += b.v * dt / BALL_RADIUS
      const point = railPoint(b.s, this.width)
      b.y = point.y
      b.z = point.z
      if (point.gap >= BALL_RADIUS || b.s >= RAIL_LENGTH) b.mode = 'drop'
    } else if (b.mode === 'drop') {
      b.vy -= G * dt
      b.y += b.vy * dt
      b.z += b.v * dt
      if (b.y > TUBE_MOUTH_Y) return
      const offset = b.z - TUBE_Z
      if (Math.abs(offset) <= TUBE_RADIUS - BALL_RADIUS) {
        this.held++
        soundManager.play('key')
        this.feedback = '鍵を獲得！ E で1本ずつ回そう'
      } else {
        this.misses++
        soundManager.play('miss')
        this.feedback = offset < 0 ? '手前に落下。もう少し待って開こう' : '通り過ぎた！ もう少し早く開こう'
      }
      b.mode = 'out'
      b.t = 0
    } else if (b.mode === 'out' && b.t >= 0.6) this.resetBall()
  }
}
