import type { Ending, StageId } from './data'
import { findMummyQuestion } from './mummyQuestions'

const KEY = 'riddle-survival-save-v1'
export const stageIds: readonly StageId[] = ['mummy', 'wall', 'floor', 'cave']

export type Settings = { bgmVolume: number; seVolume: number }
export type StageRecord = { cleared: boolean; bestTime: number | null }
export type MummyReview = {
  questionId: string
  found: readonly string[]
  mistakes: readonly string[]
  outcome: Ending | 'exit'
}
export type SaveData = {
  version: 1
  settings: Settings
  records: Record<StageId, StageRecord>
  mummyReviews: readonly MummyReview[]
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    settings: { bgmVolume: 0.35, seVolume: 0.65 },
    mummyReviews: [],
    records: {
      mummy: { cleared: false, bestTime: null },
      wall: { cleared: false, bestTime: null },
      floor: { cleared: false, bestTime: null },
      cave: { cleared: false, bestTime: null },
    },
  }
}

function volume(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1 ? value : fallback
}

function parseMummyReviews(value: unknown): MummyReview[] {
  if (!Array.isArray(value)) return []
  const reviews = new Map<string, MummyReview>()
  for (const item of value as unknown[]) {
    if (!item || typeof item !== 'object') continue
    const { questionId, found, mistakes, outcome } = item as Partial<MummyReview>
    const question = findMummyQuestion(questionId)
    if (!question || reviews.has(question.id) || (outcome !== 'clear' && outcome !== 'gameover' && outcome !== 'exit')) continue
    const validFound = Array.isArray(found) ? [...new Set(found.filter((label) => question.answers.some((answer) => answer.label === label)))] : []
    const validMistakes = Array.isArray(mistakes)
      ? [...new Set(mistakes.filter((input) => typeof input === 'string' && input.trim() && input.length <= 30))].slice(0, 30)
      : []
    reviews.set(question.id, { questionId: question.id, found: validFound, mistakes: validMistakes, outcome })
  }
  return [...reviews.values()]
}

export function parseSave(value: unknown): SaveData {
  const fallback = defaultSave()
  if (!value || typeof value !== 'object' || (value as { version?: unknown }).version !== 1) return fallback
  const source = value as Partial<SaveData>
  const settings = source.settings && typeof source.settings === 'object' ? source.settings : fallback.settings
  const records = source.records && typeof source.records === 'object' ? source.records : fallback.records
  return {
    version: 1,
    mummyReviews: parseMummyReviews(source.mummyReviews),
    settings: {
      bgmVolume: volume(settings.bgmVolume, fallback.settings.bgmVolume),
      seVolume: volume(settings.seVolume, fallback.settings.seVolume),
    },
    records: Object.fromEntries(stageIds.map((id) => {
      const item = records[id]
      const valid = item && typeof item === 'object'
      const bestTime = valid && typeof item.bestTime === 'number' && Number.isFinite(item.bestTime) && item.bestTime >= 0 && item.bestTime <= 3600 ? item.bestTime : null
      return [id, { cleared: Boolean(valid && item.cleared === true && bestTime !== null), bestTime }]
    })) as Record<StageId, StageRecord>,
  }
}

export function readSave(): SaveData {
  try {
    const stored = localStorage.getItem(KEY)
    return stored ? parseSave(JSON.parse(stored) as unknown) : defaultSave()
  } catch {
    return defaultSave()
  }
}

export function writeSave(data: SaveData): void {
  try { localStorage.setItem(KEY, JSON.stringify(data)) } catch { /* private mode or storage disabled */ }
}

export function recordClear(data: SaveData, stage: StageId, elapsed: number): SaveData {
  const previous = data.records[stage]
  const bestTime = previous.bestTime === null ? elapsed : Math.min(previous.bestTime, elapsed)
  return { ...data, records: { ...data.records, [stage]: { cleared: true, bestTime } } }
}

export function recordMummyReview(data: SaveData, review: MummyReview): SaveData {
  return {
    ...data,
    mummyReviews: [review, ...data.mummyReviews.filter((item) => item.questionId !== review.questionId)],
  }
}
