import { findMummyQuestion } from './mummyQuestions'
import type { MummyReview } from './storage'

const outcomes: Record<MummyReview['outcome'], string> = {
  clear: 'クリア',
  gameover: '時間切れ',
  exit: '途中退出',
}

export function MummyReviewScreen({ reviews, selectedId, onSelect, onBack, backLabel }: {
  reviews: readonly MummyReview[]
  selectedId: string | null
  onSelect: (id: string) => void
  onBack: () => void
  backLabel: string
}) {
  const review = reviews.find((item) => item.questionId === selectedId) ?? reviews[0]
  const question = findMummyQuestion(review?.questionId)

  return (
    <section className="content-screen narrow study-screen">
      <div className="eyebrow">ミイラの間</div>
      <h1>学習・復習</h1>
      {review && question ? (
        <>
          <label className="study-picker">
            <span>出題された問題（{reviews.length}問）</span>
            <select value={review.questionId} onChange={(event) => onSelect(event.target.value)}>
              {reviews.map((item) => {
                const entry = findMummyQuestion(item.questionId)
                return entry && <option key={entry.id} value={entry.id}>{entry.category} · {entry.prompt}</option>
              })}
            </select>
          </label>
          <article className="info-card study-card">
            <p className="study-meta">前回の挑戦 · {outcomes[review.outcome]} · {review.found.length} / {question.required} 正解</p>
            <h2>{question.prompt}</h2>
            <div className="study-explanation">
              <h3>解説</h3>
              <p>{question.explanation}</p>
            </div>
            {review.mistakes.length > 0 && <div className="study-mistakes">
              <h3>前回の不正解</h3>
              <p>{review.mistakes.join('、')}</p>
            </div>}
            <h3>正解として入力できる答え</h3>
            <ul className="study-answers">
              {question.answers.map((answer) => {
                const found = review.found.includes(answer.label)
                return <li key={answer.label} className={found ? 'study-found' : undefined}>
                  <strong>{answer.label}</strong>
                  {answer.note && <span>{answer.note}</span>}
                  {found && <small>✓ 前回正解</small>}
                </li>
              })}
            </ul>
          </article>
        </>
      ) : <p className="lead">ミイラの間に挑戦すると、ここで答えと解説を見返せます。</p>}
      <button className="text-button" onClick={onBack}>← {backLabel}</button>
    </section>
  )
}
