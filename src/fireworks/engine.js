/**
 * A hand-written canvas fireworks engine.
 * - additive ("lighter") glow rendering with cached radial sprites
 * - persistent trails via destination-out fading
 * - white-hot fading via tinted sprites
 * - 12 burst shapes: sphere, chrysanthemum, ring, double ring, willow, kamuro,
 *   palm, crossette, heart, star, crackle, saturn, plus multi-colour variants
 * - synthesized WebAudio booms / whooshes (opt-in)
 */

const TAU = Math.PI * 2
const rand = (a, b) => a + Math.random() * (b - a)
const pick = (arr) => arr[(Math.random() * arr.length) | 0]
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

const rgbCache = new Map()
function rgbOf(hex) {
  let v = rgbCache.get(hex)
  if (!v) {
    const h = hex.replace('#', '')
    const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
    v = [
      parseInt(n.slice(0, 2), 16),
      parseInt(n.slice(2, 4), 16),
      parseInt(n.slice(4, 6), 16),
    ]
    rgbCache.set(hex, v)
  }
  return v
}
function rgba(hex, a) {
  const c = rgbOf(hex)
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`
}

// mix a colour toward white, so hot cores stay tinted instead of blowing out
const tintCache = new Map()
function tint(hex, toWhite = 0.5) {
  const key = `${hex}:${toWhite}`
  let out = tintCache.get(key)
  if (out) return out
  const c = rgbOf(hex)
  const to = (v) => Math.round(v + (255 - v) * toWhite)
  out = '#' + [to(c[0]), to(c[1]), to(c[2])].map((v) => v.toString(16).padStart(2, '0')).join('')
  tintCache.set(key, out)
  return out
}

const sprites = new Map()
function sprite(color) {
  let s = sprites.get(color)
  if (s) return s
  const size = 64
  s = document.createElement('canvas')
  s.width = s.height = size
  const g = s.getContext('2d')
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grd.addColorStop(0, rgba(tint(color, 0.34), 0.97))
  grd.addColorStop(0.14, rgba(color, 0.9))
  grd.addColorStop(0.4, rgba(color, 0.2))
  grd.addColorStop(0.72, rgba(color, 0.04))
  grd.addColorStop(1, rgba(color, 0))
  g.fillStyle = grd
  g.fillRect(0, 0, size, size)
  sprites.set(color, s)
  return s
}

export const PALETTES = [
  { name: 'gold', colors: ['#FFD27A', '#FFB347', '#FFE8A3'] },
  { name: 'crimson', colors: ['#FF6B6B', '#FF2D55', '#FFB3C1'] },
  { name: 'ice', colors: ['#7FDBFF', '#4EA8FF', '#CFF6FF'] },
  { name: 'mint', colors: ['#4FFFB0', '#23F5C4', '#C9FFE6'] },
  { name: 'violet', colors: ['#C77DFF', '#9D4EDD', '#EBD1FF'] },
  { name: 'rose', colors: ['#FF7AB6', '#FF3E88', '#FFD6E8'] },
  { name: 'amber', colors: ['#FFA62B', '#FF7B00', '#FFD88A'] },
  { name: 'lime', colors: ['#C6FF3D', '#8AE234', '#EEFFB8'] },
  { name: 'silver', colors: ['#FFFFFF', '#D9E6FF', '#F2F7FF'] },
  { name: 'ocean', colors: ['#00E5FF', '#00A3FF', '#8FF7FF'] },
  { name: 'sunset', colors: ['#FF7A3D', '#FF3D6E', '#FFD166'] },
  { name: 'aurora', colors: ['#5CF2C5', '#4D8BFF', '#C084FC'] },
]

const GOLD = PALETTES[0]
const SILVER = PALETTES[8]

const SHAPE_WEIGHTS = [
  ['sphere', 3],
  ['chrysanthemum', 3],
  ['ring', 2],
  ['doubleRing', 1.5],
  ['willow', 1.8],
  ['palm', 1.2],
  ['crossette', 1.1],
  ['heart', 1],
  ['star', 1],
  ['crackle', 1.6],
  ['saturn', 1.3],
  ['kamuro', 1.4],
]
const SHAPE_TOTAL = SHAPE_WEIGHTS.reduce((a, b) => a + b[1], 0)

function pickShape() {
  let r = Math.random() * SHAPE_TOTAL
  for (const [name, w] of SHAPE_WEIGHTS) {
    r -= w
    if (r <= 0) return name
  }
  return 'sphere'
}

function heartDir(t) {
  const x = 16 * Math.pow(Math.sin(t), 3)
  const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))
  return [x / 17, y / 17]
}

// star polygon perimeter sampler (5 points), radii 1 / 0.42
function starDir(t) {
  const pts = []
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const r = i % 2 === 0 ? 1 : 0.42
    pts.push([Math.cos(a) * r, Math.sin(a) * r])
  }
  const f = ((t % TAU) / TAU) * 10
  const i0 = Math.floor(f)
  const i1 = (i0 + 1) % 10
  const k = f - i0
  const x = pts[i0][0] + (pts[i1][0] - pts[i0][0]) * k
  const y = pts[i0][1] + (pts[i1][1] - pts[i0][1]) * k
  return [x, y]
}

function makeParticle(o) {
  return {
    x: o.x,
    y: o.y,
    px: o.x,
    py: o.y,
    vx: o.vx || 0,
    vy: o.vy || 0,
    age: 0,
    life: o.life || 1,
    size: o.size || 2.4,
    color: o.color || '#FFFFFF',
    gravity: o.gravity || 0,
    damp: o.damp || 0,
    trail: o.trail || 0,
    twinkle: o.twinkle || 0,
    fadePow: o.fadePow || 1.4,
    type: o.type || 'spark',
    split: o.split || 0,
    spin: o.spin || 0,
    seed: Math.random() * 1000,
    cfg: o.cfg || null,
    emit: o.emit || 0,
    colors: o.colors || null,
  }
}

export class Fireworks {
  constructor(canvas) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.dpr = 1
    this.w = 0
    this.h = 0

    this.particles = []
    this.flashes = []
    this.queue = []

    this.max = 5200
    this.auto = false
    this.autoGap = 0
    this.soundOn = false
    this.audio = null
    this.noiseBuffer = null
    this.lastBoomAt = 0

    this.stats = { fps: 60, count: 0, shots: 0 }
    this.shots = 0
    this.onStats = null

    this._frames = 0
    this._fpsAt = 0
    this._last = 0
    this._raf = 0
    this._loop = this._loop.bind(this)
    this._onResize = this.resize.bind(this)

    this.resize()
    window.addEventListener('resize', this._onResize)
    window.addEventListener('orientationchange', this._onResize)
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    this.dpr = dpr
    this.w = this.canvas.clientWidth || window.innerWidth
    this.h = this.canvas.clientHeight || window.innerHeight
    this.canvas.width = Math.max(1, Math.floor(this.w * dpr))
    this.canvas.height = Math.max(1, Math.floor(this.h * dpr))
    this.scale = clamp(Math.min(this.w, this.h) / 820, 0.74, 1.3)
  }

  start() {
    if (this._raf) return
    this._last = performance.now()
    this._raf = requestAnimationFrame(this._loop)
  }

  stop() {
    if (this._raf) cancelAnimationFrame(this._raf)
    this._raf = 0
  }

  destroy() {
    this.stop()
    window.removeEventListener('resize', this._onResize)
    window.removeEventListener('orientationchange', this._onResize)
    if (this.audio) {
      try {
        this.audio.close()
      } catch {
        /* noop */
      }
      this.audio = null
    }
  }

  // ---------------------------------------------------------------- effects

  /** Launch one rocket that explodes at (targetX, targetY). */
  launch(targetX = this.w * rand(0.22, 0.78), targetY = this.h * rand(0.12, 0.55), conf = {}) {
    const scale = this.scale
    const sx = clamp(targetX + rand(-40, 40) * scale, this.w * 0.04, this.w * 0.96)
    const sy = this.h + 12
    const ty = clamp(targetY, this.h * 0.13, this.h * 0.78)
    const dist = sy - ty
    const t = clamp(0.62 + (dist / this.h) * 0.72, 0.55, 1.5)

    const g = 820
    const vx = (targetX - sx) / t
    const vy = (ty - sy - 0.5 * g * t * t) / t

    const cfg = {
      shape: conf.shape || pickShape(),
      palette: conf.palette || pick(PALETTES),
      scale: conf.scale || 1,
      trail: conf.trail,
    }
    if (conf.shape) cfg.shape = conf.shape

    // multi-colour: blend two palettes half/half
    if (!conf.palette && Math.random() < 0.3) {
      const a = pick(PALETTES)
      let b = pick(PALETTES)
      for (let i = 0; i < 4 && b === a; i++) b = pick(PALETTES)
      cfg.palette = a
      cfg.colors = [...a.colors, ...b.colors]
    }

    this.particles.push(
      makeParticle({
        x: sx,
        y: sy,
        vx,
        vy,
        life: t,
        gravity: g,
        size: 3,
        color: '#FFF6D8',
        type: 'rocket',
        trail: 1.1,
        emit: 0,
        cfg,
      }),
    )
    this.shots++
    if (this.soundOn) this.whoosh()
  }

  /** Big multi-rocket finale. */
  finale(n = 14) {
    for (let i = 0; i < n; i++) {
      const delay = i * rand(0.055, 0.13)
      this.queue.push({
        t: delay,
        fn: () =>
          this.launch(
            this.w * rand(0.08, 0.92),
            this.h * rand(0.14, 0.5),
            { scale: rand(0.9, 1.35) },
          ),
      })
    }
    if (this.soundOn && this.audio) this.boomAt(0.55, 1.6)
  }

  /**
   * 10x finale: a sustained barrage of `n` shells fired in waves over a few
   * seconds (instead of all at once, which would just white-out the sky).
   */
  megaFinale(n = 160) {
    const waves = 11
    const perWave = Math.max(2, Math.round(n / waves))
    const gap = 0.42
    const prevMax = this.max
    this.max = Math.max(prevMax, 7600)

    for (let w = 0; w < waves; w++) {
      this.queue.push({
        t: w * gap,
        fn: () => {
          for (let i = 0; i < perWave; i++) {
            this.launch(
              this.w * rand(0.03, 0.97),
              this.h * rand(0.1, 0.58),
              { scale: rand(0.72, 1.3) },
            )
          }
          if (this.soundOn) this.boomAt(0.3, 1.4)
        },
      })
    }
    // let the sky burn down, then restore the normal particle ceiling
    this.queue.push({
      t: waves * gap + 9,
      fn: () => {
        this.max = prevMax
      },
    })
  }

  /** Direct burst at a point, no rocket. */
  burstAt(x, y, conf = {}) {
    this.explode(x, y, {
      shape: conf.shape || pickShape(),
      palette: conf.palette || pick(PALETTES),
      scale: (conf.scale || 1) * this.scale,
    })
  }

  canLaunch() {
    return this.particles.length < this.max * 0.94
  }

  // ------------------------------------------------------------------- core

  explode(x, y, cfg) {
    const shape = cfg.shape || 'sphere'
    const scale = (cfg.scale || 1) * this.scale
    const colors = cfg.colors || (cfg.palette || GOLD).colors
    const load = this.particles.length / this.max
    const budget = load > 0.82 ? 0.45 : load > 0.6 ? 0.72 : 1
    const rnd = Math.random
    const push = (p) => {
      if (this.particles.length < this.max) this.particles.push(makeParticle(p))
    }

    const col = (i) => colors[i % colors.length]
    const mix = () => col((rnd() * colors.length) | 0)

    this.flashes.push({
      x,
      y,
      r: 165 * scale,
      age: 0,
      life: 0.22,
      color: colors[0],
    })
    if (this.soundOn) this.boomAt(0.4, 1)

    const n = (v) => Math.max(4, Math.round(v * budget))

    switch (shape) {
      case 'sphere':
      case 'chrysanthemum': {
        const dense = shape === 'chrysanthemum'
        const count = n((dense ? 170 : 130) * (0.9 + scale * 0.3))
        const lifeBase = dense ? 2.15 : 1.55
        const speedBase = dense ? 195 : 225
        for (let i = 0; i < count; i++) {
          const a = rnd() * TAU
          const sp = speedBase * scale * (0.3 + 0.7 * Math.pow(rnd(), 0.55))
          push({
            x,
            y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: lifeBase * rand(0.72, 1.15),
            size: rand(1.9, 3.1) * (0.8 + scale * 0.25),
            color: rnd() < 0.08 ? '#FFFFFF' : mix(),
            gravity: 78,
            damp: 0.45,
            trail: dense ? 1.25 : 0.9,
            fadePow: 1.6,
          })
        }
        // whiter, slower pistil that blooms just inside the outer shell
        const coreCount = n(dense ? 52 : 38)
        for (let i = 0; i < coreCount; i++) {
          const a = rnd() * TAU
          const sp = speedBase * scale * rand(0.18, 0.52)
          push({
            x,
            y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: lifeBase * rand(0.55, 0.9),
            size: rand(2.0, 2.9) * (0.8 + scale * 0.2),
            color: tint(mix(), 0.55),
            gravity: 82,
            damp: 0.55,
            trail: 0.75,
            fadePow: 1.8,
          })
        }
        break
      }

      case 'ring': {
        const count = n(120)
        const sp = 208 * scale
        // tilt and rotate the ring in 3D so each one catches a different angle
        const tilt = rand(0.55, 1)
        const rot = rnd() * TAU
        const cr = Math.cos(rot)
        const sr = Math.sin(rot)
        for (let i = 0; i < count; i++) {
          const a = (i / count) * TAU + rand(-0.02, 0.02)
          const k = sp * rand(0.94, 1.04)
          const rx = Math.cos(a) * k
          const ry = Math.sin(a) * k * tilt
          push({
            x,
            y,
            vx: rx * cr - ry * sr,
            vy: rx * sr + ry * cr,
            life: rand(1.25, 1.7),
            size: rand(2.1, 3.2) * (0.85 + scale * 0.2),
            color: rnd() < 0.1 ? '#FFFFFF' : mix(),
            gravity: 66,
            damp: 0.55,
            trail: 0.95,
            fadePow: 1.5,
          })
        }
        // occasional star cluster in the middle of the ring
        if (rnd() < 0.55) {
          const stars = n(22)
          for (let i = 0; i < stars; i++) {
            const a = rnd() * TAU
            const k = rand(28, 86) * scale
            push({
              x,
              y,
              vx: Math.cos(a) * k,
              vy: Math.sin(a) * k,
              life: rand(0.85, 1.35),
              size: rand(1.8, 2.8),
              color: rnd() < 0.5 ? tint(mix(), 0.5) : '#FFFFFF',
              gravity: 62,
              damp: 0.7,
              trail: 0.7,
              twinkle: 0.4,
              fadePow: 1.7,
            })
          }
        }
        break
      }

      case 'doubleRing': {
        const c2 = PALETTES[9]
        const rings = [
          { count: 88, sp: 238 * scale, colors, life: 1.5 },
          { count: 64, sp: 132 * scale, colors: c2.colors, life: 1.25 },
        ]
        rings.forEach((rg) => {
          for (let i = 0; i < n(rg.count); i++) {
            const a = (i / rg.count) * TAU
            push({
              x,
              y,
              vx: Math.cos(a) * rg.sp * rand(0.95, 1.03),
              vy: Math.sin(a) * rg.sp * rand(0.95, 1.03),
              life: rg.life * rand(0.85, 1.12),
              size: rand(2, 3) * (0.85 + scale * 0.2),
              color: rnd() < 0.08 ? '#FFFFFF' : rg.colors[(rnd() * rg.colors.length) | 0],
              gravity: 64,
              damp: 0.55,
              trail: 0.9,
              fadePow: 1.5,
            })
          }
        })
        break
      }

      case 'willow': {
        const count = n(100)
        const golds = Math.random() < 0.5 ? GOLD.colors : SILVER.colors
        for (let i = 0; i < count; i++) {
          const a = rnd() * TAU
          const sp = rand(52, 166) * scale
          push({
            x,
            y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 24,
            life: rand(2.3, 3.6),
            size: rand(2.2, 3.4),
            color: golds[(rnd() * golds.length) | 0],
            gravity: 162,
            damp: 1.05,
            trail: 1.8,
            fadePow: 2.1,
            twinkle: 0.35,
          })
        }
        break
      }

      case 'palm': {
        const count = n(32)
        for (let i = 0; i < count; i++) {
          const a = -Math.PI / 2 + rand(-1.15, 1.15)
          const sp = rand(158, 250) * scale
          push({
            x,
            y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: rand(1.5, 2.2),
            size: rand(3, 4.4) * (0.85 + scale * 0.2),
            color: mix(),
            gravity: 145,
            damp: 0.7,
            trail: 1.7,
            fadePow: 1.9,
          })
        }
        // small seeds inside
        for (let i = 0; i < n(40); i++) {
          const a = rnd() * TAU
          const sp = rand(40, 120) * scale
          push({
            x,
            y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: rand(0.8, 1.4),
            size: rand(1.6, 2.4),
            color: mix(),
            gravity: 100,
            damp: 0.8,
            trail: 0.6,
            fadePow: 1.6,
          })
        }
        break
      }

      case 'crossette': {
        const count = n(18)
        for (let i = 0; i < count; i++) {
          const a = (i / count) * TAU + rand(-0.06, 0.06)
          const sp = rand(190, 240) * scale
          push({
            x,
            y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: rand(0.55, 0.75),
            size: rand(2.6, 3.6),
            color: mix(),
            colors,
            gravity: 55,
            damp: 0.7,
            trail: 1.2,
            split: rand(0.5, 0.75),
            fadePow: 1.2,
          })
        }
        break
      }

      case 'heart': {
        const count = n(150)
        const sp = 205 * scale
        for (let i = 0; i < count; i++) {
          const t = (i / count) * TAU
          const [dx, dy] = heartDir(t)
          const k = sp * rand(0.72, 0.78)
          push({
            x,
            y: y + rand(-2, 2),
            vx: dx * k,
            vy: dy * k,
            life: rand(1.5, 1.9),
            size: rand(2.1, 3.2),
            color: rnd() < 0.08 ? '#FFFFFF' : mix(),
            gravity: 40,
            damp: 0.6,
            trail: 1.0,
            fadePow: 1.5,
          })
        }
        break
      }

      case 'star': {
        const count = n(150)
        const sp = 205 * scale
        for (let i = 0; i < count; i++) {
          const t = (i / count) * TAU
          const [dx, dy] = starDir(t)
          const k = sp * rand(0.92, 1.04)
          push({
            x,
            y,
            vx: dx * k,
            vy: dy * k,
            life: rand(1.4, 1.85),
            size: rand(2.1, 3.2),
            color: rnd() < 0.12 ? '#FFFFFF' : mix(),
            gravity: 45,
            damp: 0.6,
            trail: 1.0,
            fadePow: 1.5,
          })
        }
        break
      }

      case 'crackle': {
        const count = n(160)
        for (let i = 0; i < count; i++) {
          const a = rnd() * TAU
          const sp = rand(45, 175) * scale
          push({
            x,
            y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            life: rand(1.4, 2.5),
            size: rand(1.5, 2.6),
            color: rnd() < 0.4 ? '#FFFFFF' : mix(),
            gravity: 70,
            damp: 0.75,
            trail: 0.35,
            twinkle: 0.95,
            fadePow: 2.2,
          })
        }
        break
      }

      case 'saturn': {
        let c2 = PALETTES[(rnd() * PALETTES.length) | 0]
        for (let i = 0; i < 3 && c2.colors === colors; i++) {
          c2 = PALETTES[(rnd() * PALETTES.length) | 0]
        }
        const outer = c2.colors
        const tilt = rand(0.28, 0.5)
        const rot = rnd() * Math.PI
        const cr = Math.cos(rot)
        const sr = Math.sin(rot)
        const sp = 218 * scale
        const ringCount = n(110)
        for (let i = 0; i < ringCount; i++) {
          const a = (i / ringCount) * TAU + rand(-0.015, 0.015)
          const k = sp * rand(0.94, 1.03)
          const rx = Math.cos(a) * k
          const ry = Math.sin(a) * k * tilt
          push({
            x,
            y,
            vx: rx * cr - ry * sr,
            vy: rx * sr + ry * cr,
            life: rand(1.3, 1.8),
            size: rand(2.2, 3.3) * (0.85 + scale * 0.2),
            color: rnd() < 0.08 ? '#FFFFFF' : outer[(rnd() * outer.length) | 0],
            gravity: 62,
            damp: 0.5,
            trail: 1.15,
            fadePow: 1.5,
          })
        }
        const coreCount = n(85)
        for (let i = 0; i < coreCount; i++) {
          const a = rnd() * TAU
          const k = sp * 0.46 * (0.25 + 0.75 * Math.pow(rnd(), 0.55))
          push({
            x,
            y,
            vx: Math.cos(a) * k,
            vy: Math.sin(a) * k,
            life: rand(1.0, 1.55),
            size: rand(2.0, 3.1) * (0.85 + scale * 0.2),
            color: rnd() < 0.1 ? '#FFFFFF' : mix(),
            gravity: 58,
            damp: 0.55,
            trail: 0.85,
            fadePow: 1.6,
          })
        }
        break
      }

      case 'kamuro': {
        const count = n(125)
        const golds = rnd() < 0.55 ? GOLD.colors : colors
        for (let i = 0; i < count; i++) {
          const a = rnd() * TAU
          const sp = rand(45, 186) * scale
          push({
            x,
            y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 34,
            life: rand(2.4, 3.8),
            size: rand(2.0, 3.2),
            color: rnd() < 0.12 ? '#FFFFFF' : golds[(rnd() * golds.length) | 0],
            gravity: 178,
            damp: 1.15,
            trail: 1.9,
            fadePow: 2.0,
            twinkle: 0.35,
          })
        }
        // fine ember dust shed during the fall
        for (let i = 0; i < n(28); i++) {
          const a = rnd() * TAU
          const sp = rand(20, 95) * scale
          push({
            x,
            y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 10,
            life: rand(0.8, 1.5),
            size: rand(1.4, 2.2),
            color: '#FFE9B8',
            gravity: 95,
            damp: 1.3,
            trail: 0.5,
            twinkle: 0.7,
            fadePow: 2.0,
          })
        }
        break
      }

      default:
        break
    }
  }

  splitBurst(p) {
    const count = 6
    const colors = p.colors || [p.color]
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + rand(-0.1, 0.1)
      const sp = rand(60, 130) * this.scale
      if (this.particles.length >= this.max) return
      this.particles.push(
        makeParticle({
          x: p.x,
          y: p.y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: rand(0.62, 1.05),
          size: rand(1.7, 2.7),
          color: colors[(Math.random() * colors.length) | 0],
          gravity: 76,
          damp: 0.7,
          trail: 1.15,
          twinkle: 0.3,
          fadePow: 1.6,
        }),
      )
    }
    this.flashes.push({ x: p.x, y: p.y, r: 52 * this.scale, age: 0, life: 0.14, color: p.color })
  }

  // ------------------------------------------------------------------ frame

  _loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this._last) / 1000))
    this._last = now

    this.update(dt)
    this.draw(dt)

    this._frames++
    if (now - this._fpsAt > 480) {
      this.stats.fps = Math.round((this._frames * 1000) / (now - this._fpsAt))
      this.stats.count = this.particles.length
      this.stats.shots = this.shots
      this._frames = 0
      this._fpsAt = now
      if (this.onStats) this.onStats({ ...this.stats })
    }

    this._raf = requestAnimationFrame(this._loop)
  }

  update(dt) {
    // queued launches
    if (this.queue.length) {
      for (let i = this.queue.length - 1; i >= 0; i--) {
        const q = this.queue[i]
        q.t -= dt
        if (q.t <= 0) {
          this.queue.splice(i, 1)
          q.fn()
        }
      }
    }

    // auto mode
    if (this.auto) {
      this.autoGap -= dt
      if (this.autoGap <= 0) {
        if (this.canLaunch()) {
          this.launch(
            this.w * rand(0.14, 0.86),
            this.h * rand(0.08, 0.55),
            { scale: rand(0.85, 1.25) },
          )
        }
        this.autoGap = rand(0.32, 0.95)
      }
    }

    const ps = this.particles
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i]
      p.age += dt
      if (p.age >= p.life) {
        ps.splice(i, 1)
        if (p.type === 'rocket') this.explode(p.x, p.y, p.cfg)
        else if (p.split) this.splitBurst(p)
        continue
      }

      if (p.damp) {
        const k = 1 - Math.min(0.35, p.damp * dt)
        p.vx *= k
        p.vy *= k
      }
      p.vy += p.gravity * dt

      p.px = p.x
      p.py = p.y
      p.x += p.vx * dt
      p.y += p.vy * dt

      if (p.type === 'rocket') {
        p.emit += dt * 330
        const c = p.cfg.palette ? p.cfg.palette.colors : GOLD.colors
        const nSparks = Math.min(14, Math.floor(p.emit))
        p.emit -= nSparks
        // spread the sparks along the segment travelled this frame so the trail
        // stays a continuous ribbon instead of a dotted line
        for (let k = 0; k < nSparks; k++) {
          const f = (k + Math.random()) / nSparks
          const ix = p.px + (p.x - p.px) * f
          const iy = p.py + (p.y - p.py) * f
          if (ps.length < this.max) {
            ps.push(
              makeParticle({
                x: ix + rand(-1.2, 1.2),
                y: iy + rand(-1.2, 1.2),
                vx: rand(-14, 14) - p.vx * 0.05,
                vy: rand(-4, 20),
                life: rand(0.18, 0.44),
                size: rand(1.0, 1.75),
                type: 'trail',
                color: Math.random() < 0.5 ? '#FFE9A3' : c[(Math.random() * c.length) | 0],
                gravity: 145,
                damp: 1.4,
                trail: 0.6,
                twinkle: 0.2,
                fadePow: 2.2,
              }),
            )
          }
        }
      }
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i]
      f.age += dt
      if (f.age >= f.life) this.flashes.splice(i, 1)
    }
  }

  draw(dt = 1 / 60) {
    const ctx = this.ctx
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)

    // fade previous frame -> glowing trails on a transparent canvas.
    // Scale the erase by elapsed time so trails look the same at any refresh rate.
    const fade = 1 - Math.pow(1 - 0.15, dt * 60)
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = `rgba(0,0,0,${fade})`
    ctx.fillRect(0, 0, this.w, this.h)

    ctx.globalCompositeOperation = 'lighter'

    // burst flashes
    for (const f of this.flashes) {
      const k = f.age / f.life
      const r = f.r * (0.55 + 0.75 * k)
      const a = Math.pow(1 - k, 2) * 0.3
      const grd = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r)
      grd.addColorStop(0, `rgba(255,255,255,${a * 0.85})`)
      grd.addColorStop(0.25, rgba(f.color, a * 0.6))
      grd.addColorStop(1, rgba(f.color, 0))
      ctx.globalAlpha = 1
      ctx.fillStyle = grd
      ctx.beginPath()
      ctx.arc(f.x, f.y, r, 0, TAU)
      ctx.fill()
    }

    const ps = this.particles
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i]
      const k = p.age / p.life
      const fadeIn = Math.min(1, p.age / 0.045 + 0.15)
      let a = Math.pow(1 - k, p.fadePow) * fadeIn
      if (p.type === 'trail') a *= 0.62
      if (p.twinkle) {
        const f = 0.5 + 0.5 * Math.sin(p.age * 26 + p.seed)
        a *= 1 - p.twinkle + p.twinkle * (f * f)
      }
      if (a <= 0.012) continue

      // motion streak
      if (p.trail > 0) {
        const sx = p.x - p.vx * 0.028 * p.trail
        const sy = p.y - p.vy * 0.028 * p.trail
        ctx.globalAlpha = a * (p.type === 'rocket' ? 0.5 : 0.42)
        ctx.strokeStyle = p.color
        ctx.lineWidth = Math.max(0.6, p.size * 0.62)
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(p.x, p.y)
        ctx.stroke()
      }

      // glow head: starts white-hot, then settles into its saturated colour
      const s = p.size * 7.2
      const headColor = k < 0.28 ? tint(p.color, 0.55) : p.color
      ctx.globalAlpha = a * (p.type === 'rocket' ? 0.85 : 0.68)
      ctx.drawImage(sprite(headColor), p.x - s / 2, p.y - s / 2, s, s)
    }

    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  // ------------------------------------------------------------------ audio

  _ensureAudio() {
    if (!this.audio) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return null
      this.audio = new AC()
      const len = Math.floor(this.audio.sampleRate * 1.2)
      const buf = this.audio.createBuffer(1, len, this.audio.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
      this.noiseBuffer = buf
    }
    if (this.audio.state === 'suspended') this.audio.resume()
    return this.audio
  }

  setSound(on) {
    this.soundOn = on
    if (on) this._ensureAudio()
  }

  whoosh() {
    const ac = this._ensureAudio()
    if (!ac || !this.noiseBuffer) return
    const t0 = ac.currentTime
    const src = ac.createBufferSource()
    src.buffer = this.noiseBuffer
    src.playbackRate.value = 1
    const bp = ac.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 1.6
    bp.frequency.setValueAtTime(420, t0)
    bp.frequency.exponentialRampToValueAtTime(1400, t0 + 0.45)
    const g = ac.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(0.09, t0 + 0.12)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5)
    src.connect(bp).connect(g).connect(ac.destination)
    src.start(t0)
    src.stop(t0 + 0.55)
  }

  boomAt(vol = 0.4, size = 1) {
    const ac = this._ensureAudio()
    if (!ac || !this.noiseBuffer) return
    const t0 = ac.currentTime
    const now = t0
    if (now - this.lastBoomAt < 0.035) return
    this.lastBoomAt = now

    const src = ac.createBufferSource()
    src.buffer = this.noiseBuffer
    const lp = ac.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(1800 * size, t0)
    lp.frequency.exponentialRampToValueAtTime(220, t0 + 0.5)
    const g = ac.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(vol * 0.5, t0 + 0.012)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.62)
    src.connect(lp).connect(g).connect(ac.destination)
    src.start(t0)
    src.stop(t0 + 0.7)

    // low thump
    const osc = ac.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(150 * size, t0)
    osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.34)
    const og = ac.createGain()
    og.gain.setValueAtTime(0.0001, t0)
    og.gain.exponentialRampToValueAtTime(vol * 0.55, t0 + 0.02)
    og.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42)
    osc.connect(og).connect(ac.destination)
    osc.start(t0)
    osc.stop(t0 + 0.45)
  }
}
