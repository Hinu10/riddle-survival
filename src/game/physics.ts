// ステージの仕掛けを、実際の力学に近い式で動かすための定数と関数。
// 単位はメートル・秒・ラジアン。

export const G = 9.81

// ---- 鉄球とレール ----
// 奥で固定し、手前を開閉するレール。球の中心は接点から √(R²−w²) 上にある。
export const BALL_RADIUS = 0.06
export const RAIL_LENGTH = 1.6
export const RAIL_START_Z = -0.8
export const RAIL_TOP = 1.1
export const RAIL_MIN = 0.007
export const RAIL_MAX = 0.093
export const TUBE_MOUTH_Y = 1
export const TUBE_RADIUS = 0.21
export const TUBE_Z = 0.54

export function railPoint(s: number, width: number) {
  const gap = 0.02 + (width - 0.02) * s / RAIL_LENGTH
  return {
    gap,
    y: RAIL_TOP + 0.025 * s + Math.sqrt(Math.max(0, BALL_RADIUS ** 2 - gap ** 2)),
    z: RAIL_START_Z + s,
  }
}

// ---- 傾く床 ----
// 靴底（ゴム）と乾いた粗い石の摩擦係数は、乾いたコンクリート（0.6〜0.85）と同程度と見なす。
// 静止摩擦角 atan(μs) を超えると滑り始め、a = g (sinθ − μk cosθ) で加速する。
export const SHOE_STATIC = 0.8
export const SHOE_KINETIC = 0.68
export const SLIP_ANGLE = Math.atan(SHOE_STATIC) * 180 / Math.PI

// クイズ中は取っ手を握っており、腕で体重の 12% ほどを斜面方向に支えられる。
export const HANDHOLD_GRIP = 0.12

export function slopeSlideAcceleration(tiltDeg: number, grip = 0) {
  const t = tiltDeg * Math.PI / 180
  return Math.max(0, G * (Math.sin(t) - SHOE_KINETIC * Math.cos(t) - grip))
}

// 静止摩擦と握力を合わせても支えきれなくなる角度（sinθ − μs cosθ = grip を解く）。
export function holdLimitAngle(grip: number) {
  let lo = 0
  let hi = 89
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    const t = mid * Math.PI / 180
    if (Math.sin(t) - SHOE_STATIC * Math.cos(t) > grip) hi = mid
    else lo = mid
  }
  return lo
}
export const HANDHOLD_ANGLE = holdLimitAngle(HANDHOLD_GRIP)

// 傾斜を登る歩行は、重力に逆らう分だけ遅くなる。
export function walkSpeed(tiltDeg: number, uphill: boolean) {
  const t = tiltDeg * Math.PI / 180
  return uphill ? 2.6 * (1 - 0.95 * Math.sin(t)) : 2.2
}

// ---- 滑車つきロープ（ジップライン） ----
// 斜めに張ったロープを滑車で降りる。a = g (sinα − μ cosα) − k v²（滑車の摩擦と空気抵抗）。
// 人はロープの下にぶら下がる振り子で、加速の向きと逆へ遅れて傾く。
export const ZIP_FRICTION = 0.06
export const ZIP_DRAG = 0.11
export const HANG_LENGTH = 1.15

export function zipAcceleration(slope: number, speed: number) {
  return G * (Math.sin(slope) - ZIP_FRICTION * Math.cos(slope)) - ZIP_DRAG * speed * Math.abs(speed)
}

// ---- 蝶番の落とし戸 ----
// 一端を軸にした一様な板が水平から倒れるとき、角加速度 α = (3g / 2L) cosφ。
export function hingeAcceleration(length: number, angle: number) {
  return 3 * G / (2 * length) * Math.cos(angle)
}

// ---- 重い扉・壁 ----
// モーターで動く重い石の壁は、すぐには最高速に達しない。目標に向かって加速と減速をする。
export function approach(position: number, velocity: number, target: number, maxSpeed: number, accel: number, dt: number) {
  const distance = target - position
  const stopping = velocity * velocity / (2 * accel)
  const direction = Math.sign(distance)
  let next = velocity
  if (Math.abs(distance) < 1e-4 && Math.abs(velocity) < 0.02) return { position: target, velocity: 0 }
  if (Math.abs(distance) <= stopping && Math.sign(velocity) === direction) next -= Math.sign(velocity) * accel * dt
  else next += direction * accel * dt
  next = Math.max(-maxSpeed, Math.min(maxSpeed, next))
  let moved = position + next * dt
  if ((target - moved) * direction < 0) { moved = target; next = 0 }
  return { position: moved, velocity: next }
}
