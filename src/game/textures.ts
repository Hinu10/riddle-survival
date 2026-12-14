import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture } from 'three'

// 画像ファイルを使わず、起動時にキャンバスで石・亜麻布・岩肌などの質感を描く。
// どれもタイル状に繰り返せるよう、ノイズは周期的に作る。

export type SurfaceMaps = { map: Texture; bumpMap: Texture; roughnessMap: Texture }
type RGB = [number, number, number]

const cache = new Map<string, SurfaceMaps>()

function random(seed: number) {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

function hash(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// 周期 period の格子で補間するバリューノイズ。fbm で重ねて自然なむらにする。
function fbm(x: number, y: number, period: number, seed: number, octaves = 4) {
  let sum = 0
  let amplitude = 0.5
  let p = period
  let fx = x
  let fy = y
  for (let o = 0; o < octaves; o++) {
    const x0 = Math.floor(fx)
    const y0 = Math.floor(fy)
    const tx = fx - x0
    const ty = fy - y0
    const sx = tx * tx * (3 - 2 * tx)
    const sy = ty * ty * (3 - 2 * ty)
    const w = (a: number, b: number) => hash(((a % p) + p) % p, ((b % p) + p) % p, seed + o * 17)
    const top = w(x0, y0) + (w(x0 + 1, y0) - w(x0, y0)) * sx
    const bottom = w(x0, y0 + 1) + (w(x0 + 1, y0 + 1) - w(x0, y0 + 1)) * sx
    sum += (top + (bottom - top) * sy) * amplitude
    amplitude *= 0.5
    fx *= 2
    fy *= 2
    p *= 2
  }
  return sum / (1 - Math.pow(0.5, octaves))
}

function toTexture(canvas: HTMLCanvasElement, color: boolean, repeat: [number, number]) {
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(repeat[0], repeat[1])
  texture.colorSpace = color ? SRGBColorSpace : NoColorSpace
  texture.anisotropy = 8
  return texture
}

function paint(size: number, fill: (x: number, y: number) => { color: RGB; height: number; rough: number }, repeat: [number, number]): SurfaceMaps {
  const layers = [0, 1, 2].map(() => {
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')!
    return { canvas, context, image: context.createImageData(size, size) }
  })
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const { color, height, rough } = fill(x, y)
      const i = (y * size + x) * 4
      const h = Math.max(0, Math.min(255, height * 255))
      const r = Math.max(0, Math.min(255, rough * 255))
      layers[0].image.data.set([color[0], color[1], color[2], 255], i)
      layers[1].image.data.set([h, h, h, 255], i)
      layers[2].image.data.set([r, r, r, 255], i)
    }
  }
  layers.forEach((layer) => layer.context.putImageData(layer.image, 0, 0))
  return {
    map: toTexture(layers[0].canvas, true, repeat),
    bumpMap: toTexture(layers[1].canvas, false, repeat),
    roughnessMap: toTexture(layers[2].canvas, false, repeat),
  }
}

function cached(key: string, build: () => SurfaceMaps, repeat: [number, number]): SurfaceMaps {
  const full = `${key}:${repeat.join('x')}`
  let maps = cache.get(full)
  if (!maps) { maps = build(); cache.set(full, maps) }
  return maps
}

const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const scale = (c: RGB, s: number): RGB => [c[0] * s, c[1] * s, c[2] * s]

// 切石積み（布積み）。テーベ周辺の墓に多い石灰岩と、神殿の砂岩の色合いを想定。
export function masonry(kind: 'limestone' | 'sandstone' | 'granite' = 'limestone', repeat: [number, number] = [1, 1]) {
  return cached(`masonry-${kind}`, () => {
    const size = 512
    const rows = 4
    const cols = kind === 'granite' ? 2 : 3
    const base: RGB = kind === 'limestone' ? [196, 178, 145] : kind === 'sandstone' ? [184, 146, 102] : [112, 108, 104]
    const mortar: RGB = kind === 'granite' ? [52, 50, 48] : [96, 82, 64]
    const seed = kind === 'limestone' ? 11 : kind === 'sandstone' ? 23 : 37
    const rowH = size / rows
    const colW = size / cols
    return paint(size, (x, y) => {
      const row = Math.floor(y / rowH)
      const shift = (row % 2) * colW * 0.5
      const xs = (x + shift) % size
      const col = Math.floor(xs / colW)
      const dx = xs - col * colW
      const dy = y - row * rowH
      const jitter = fbm(x / 32, y / 32, size / 32, seed + 5, 2) * 4
      const edge = Math.min(dx, colW - dx, dy, rowH - dy) - jitter
      const grain = fbm(x / 64, y / 64, size / 64, seed, 5)
      const fine = hash(x, y, seed) * 0.08
      const tint = 0.86 + hash(row, col, seed + 3) * 0.22
      const stain = Math.max(0, fbm(x / 128, y / 128, size / 128, seed + 9, 3) - 0.55) * 1.6
      if (edge < 3) {
        return { color: scale(mortar, 0.85 + grain * 0.3), height: 0.05 + grain * 0.1, rough: 0.98 }
      }
      const bevel = Math.min(1, (edge - 3) / 9)
      let color = scale(base, tint * (0.82 + grain * 0.3 + fine))
      if (kind === 'granite') color = mix(color, [150, 140, 132], hash(x >> 1, y >> 1, seed) > 0.93 ? 0.6 : 0)
      color = mix(color, [74, 60, 44], stain * 0.35 + (1 - bevel) * 0.25)
      const pit = hash(x >> 2, y >> 2, seed + 1) > 0.985 ? -0.25 : 0
      return { color, height: 0.35 + bevel * 0.45 + grain * 0.2 + pit, rough: 0.82 + grain * 0.15 - (kind === 'granite' ? 0.25 : 0) }
    }, repeat)
  }, repeat)
}

// 漆喰を塗った壁に、色あせた顔料で帯状の装飾を描く（オリジナルの意匠）。
export function paintedFrieze(repeat: [number, number] = [1, 1]) {
  return cached('frieze', () => {
    const size = 512
    const plaster: RGB = [206, 190, 156]
    const ochre: RGB = [176, 108, 48]
    const blue: RGB = [62, 108, 128]
    const red: RGB = [150, 62, 44]
    return paint(size, (x, y) => {
      const grain = fbm(x / 48, y / 48, size / 48, 41, 4)
      let color = scale(plaster, 0.88 + grain * 0.18)
      let height = 0.6 + grain * 0.15
      const v = y / size
      const u = x / size
      const cell = (u * 8) % 1
      // 上下の縁取りの帯
      if (v < 0.06 || v > 0.94) color = mix(color, blue, 0.75)
      else if (v < 0.1 || v > 0.9) color = mix(color, ochre, 0.7)
      else if (v > 0.16 && v < 0.84) {
        // 区画ごとに、円盤・波線・柱状の記号を順番に刻む（浮き彫りなので高さも下げる）
        const index = Math.floor(u * 8) % 4
        const cy = (v - 0.5) / 0.34
        const cx = (cell - 0.5) * 2
        let inside = false
        if (index === 0) inside = Math.hypot(cx, cy + 0.25) < 0.45 || (Math.abs(cx) < 0.08 && cy > 0.2 && cy < 0.95)
        else if (index === 1) inside = [-0.5, 0, 0.5].some((o) => Math.abs(cy - o - Math.sin(cx * 9) * 0.08) < 0.06) && Math.abs(cx) < 0.7
        else if (index === 2) inside = (Math.abs(cx) < 0.18 && Math.abs(cy) < 0.9) || (Math.abs(cy + 0.75) < 0.12 && Math.abs(cx) < 0.5)
        else inside = Math.abs(cx) + Math.abs(cy * 0.8) < 0.55 && Math.abs(cx) + Math.abs(cy * 0.8) > 0.32
        if (inside) {
          const pigment = index === 0 ? ochre : index === 1 ? blue : index === 2 ? red : ochre
          color = mix(color, pigment, 0.55 + grain * 0.25)
          height = 0.35
        }
        if (cell < 0.015 || cell > 0.985) { color = scale(color, 0.7); height = 0.4 }
      }
      // 長い年月の剥落とすす
      const flake = fbm(x / 20, y / 20, size / 20, 43, 3)
      if (flake > 0.72) { color = mix(color, [150, 130, 100], 0.7); height -= 0.2 }
      color = mix(color, [40, 32, 26], Math.max(0, fbm(x / 160, y / 160, size / 160, 47, 2) - 0.6))
      return { color, height, rough: 0.9 }
    }, repeat)
  }, repeat)
}

// 包帯に使う平織りの亜麻布。古いものは樹脂で黄ばみ、しみがある。
export function linen(repeat: [number, number] = [1, 1]) {
  return cached('linen', () => {
    const size = 256
    const base: RGB = [222, 208, 176]
    return paint(size, (x, y) => {
      const warp = Math.sin(x * Math.PI / 2) * 0.5 + 0.5
      const weft = Math.sin(y * Math.PI / 2) * 0.5 + 0.5
      const over = ((x >> 1) + (y >> 1)) % 2 ? warp : weft
      const slub = fbm(x / 6, y / 40, size / 6, 51, 2)
      const stain = Math.max(0, fbm(x / 128, y / 128, size / 128, 53, 3) - 0.62) * 0.9
      const color = mix(scale(base, 0.9 + over * 0.1 + slub * 0.05), [170, 132, 84], stain)
      return { color, height: 0.3 + over * 0.6, rough: 0.95 }
    }, repeat)
  }, repeat)
}

// 洞窟の石灰岩の岩肌。尾根状のノイズで割れ目と鉱物のすじを作る。
export function caveRock(repeat: [number, number] = [1, 1]) {
  return cached('cave', () => {
    const size = 512
    return paint(size, (x, y) => {
      const n = fbm(x / 64, y / 64, size / 64, 61, 6)
      const ridge = 1 - Math.abs(fbm(x / 96, y / 48, size / 96, 63, 4) * 2 - 1)
      const crack = ridge > 0.93 ? (ridge - 0.93) / 0.07 : 0
      const streak = Math.max(0, Math.sin(y / 9 + n * 6) - 0.85) * 3
      let color: RGB = mix([92, 80, 66], [138, 124, 104], n)
      color = mix(color, [168, 150, 120], streak * 0.4)
      color = mix(color, [52, 44, 36], crack * 0.6)
      const wet = Math.max(0, fbm(x / 80, y / 30, size / 80, 67, 3) - 0.58) * 2.2
      return { color, height: n * 0.8 - crack * 0.5 + 0.2, rough: 0.95 - wet * 0.55 }
    }, repeat)
  }, repeat)
}

// 鋳鉄の球。点さびと鋳肌のむら。回転が見えるよう、極に印を入れる。
export function castIron(repeat: [number, number] = [1, 1]) {
  return cached('iron', () => {
    const size = 256
    return paint(size, (x, y) => {
      const n = fbm(x / 24, y / 24, size / 24, 71, 4)
      const rust = Math.max(0, fbm(x / 40, y / 40, size / 40, 73, 4) - 0.56) * 2.4
      const seam = Math.abs(y - size / 2) < 2 || Math.abs(x % (size / 4)) < 1.5 ? 1 : 0
      let color: RGB = mix([62, 64, 66], [92, 94, 96], n)
      color = mix(color, [116, 62, 34], rust)
      color = mix(color, [34, 34, 36], seam * 0.8)
      return { color, height: 0.5 + n * 0.3 - seam * 0.3, rough: 0.45 + rust * 0.4 + n * 0.1 }
    }, repeat)
  }, repeat)
}

// 漆を塗った木の棺材。木目に沿ったむら。
export function woodGrain(repeat: [number, number] = [1, 1]) {
  return cached('wood', () => {
    const size = 256
    return paint(size, (x, y) => {
      const n = fbm(x / 16, y / 128, size / 16, 81, 4)
      const ring = Math.sin((x + n * 40) / 3) * 0.5 + 0.5
      const color = mix([92, 60, 34], [140, 98, 56], ring * 0.6 + n * 0.4)
      return { color, height: 0.4 + ring * 0.3, rough: 0.7 + n * 0.2 }
    }, repeat)
  }, repeat)
}

export function seededRandom(seed: number) { return random(seed) }
