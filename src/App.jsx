import { useCallback, useEffect, useRef, useState } from 'react'
import { Fireworks } from './fireworks/engine.js'

const ICON_PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
}

/** Minimal line icons so every button speaks the same visual language. */
function Icon({ name }) {
  switch (name) {
    case 'burst':
      return (
        <svg {...ICON_PROPS}>
          <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
          <path d="M16.7 12h4.9M15.3 15.3l3.5 3.5M12 16.7v4.9M8.7 15.3l-3.5 3.5M7.3 12H2.4M8.7 8.7L5.2 5.2M12 7.3V2.4M15.3 8.7l3.5-3.5" />
        </svg>
      )
    case 'sparkle':
      return (
        <svg {...ICON_PROPS}>
          <path d="M9.5 3.6l1.7 4.6 4.6 1.7-4.6 1.7-1.7 4.6-1.7-4.6L3.2 9.9l4.6-1.7z" />
          <path d="M17.6 13.8l1 2.8 2.8 1-2.8 1-1 2.8-1-2.8-2.8-1 2.8-1z" />
        </svg>
      )
    case 'volley':
      return (
        <svg {...ICON_PROPS}>
          <path d="M8.8 2.9l1.6 4.3 4.3 1.6-4.3 1.6-1.6 4.3-1.6-4.3L2.9 8.8l4.3-1.6z" />
          <path d="M16.2 12.6l1.4 3.8 3.8 1.4-3.8 1.4-1.4 3.8-1.4-3.8-3.8-1.4 3.8-1.4z" />
          <circle cx="19.4" cy="4.6" r="1" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'play':
      return (
        <svg {...ICON_PROPS}>
          <path d="M8.5 5.8l9 6.2-9 6.2z" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'pause':
      return (
        <svg {...ICON_PROPS}>
          <rect x="8.2" y="5.5" width="2.6" height="13" rx="1.3" fill="currentColor" stroke="none" />
          <rect x="13.2" y="5.5" width="2.6" height="13" rx="1.3" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'sound':
      return (
        <svg {...ICON_PROPS}>
          <path d="M4 9.4h3l4-3.1v11.4l-4-3.1H4z" />
          <path d="M15 8.6a4.6 4.6 0 010 6.8M17.6 6.2a8 8 0 010 11.6" />
        </svg>
      )
    case 'mute':
      return (
        <svg {...ICON_PROPS}>
          <path d="M4 9.4h3l4-3.1v11.4l-4-3.1H4z" />
          <path d="M15.4 9.6l4.4 4.8M19.8 9.6l-4.4 4.8" />
        </svg>
      )
    default:
      return null
  }
}

export default function App() {
  const canvasRef = useRef(null)
  const engineRef = useRef(null)
  const [auto, setAuto] = useState(false)
  const [sound, setSound] = useState(false)
  const [stats, setStats] = useState({ fps: 60, count: 0, shots: 0 })
  const [started, setStarted] = useState(false)

  useEffect(() => {
    const engine = new Fireworks(canvasRef.current)
    engineRef.current = engine
    engine.onStats = setStats
    engine.start()
    // handy for tinkering from the devtools console: __fireworks.launch()
    window.__fireworks = engine

    // opening: a gentle welcome volley
    const t1 = setTimeout(() => engine.launch(undefined, undefined, { shape: 'sphere' }), 420)
    const t2 = setTimeout(() => engine.launch(undefined, undefined, { shape: 'ring' }), 900)

    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      engine.destroy()
      engineRef.current = null
      if (window.__fireworks === engine) delete window.__fireworks
    }
  }, [])

  const launchRandom = useCallback(() => {
    const e = engineRef.current
    if (!e) return
    setStarted(true)
    e.launch()
  }, [])

  const launchFinale = useCallback(() => {
    const e = engineRef.current
    if (!e) return
    setStarted(true)
    e.finale(16)
  }, [])

  const launchMega = useCallback(() => {
    const e = engineRef.current
    if (!e) return
    setStarted(true)
    e.megaFinale(160)
  }, [])

  const toggleAuto = useCallback(() => {
    const e = engineRef.current
    if (!e) return
    setAuto((prev) => {
      const next = !prev
      e.auto = next
      e.autoGap = 0
      if (next) setStarted(true)
      return next
    })
  }, [])

  const toggleSound = useCallback(() => {
    const e = engineRef.current
    if (!e) return
    setSound((prev) => {
      const next = !prev
      e.setSound(next)
      return next
    })
  }, [])

  // click / tap on the sky -> fly a rocket to that spot
  const handlePointer = useCallback((ev) => {
    const e = engineRef.current
    if (!e) return
    setStarted(true)
    const rect = e.canvas.getBoundingClientRect()
    e.launch(ev.clientX - rect.left, ev.clientY - rect.top)
  }, [])

  // keyboard: space = launch, F = finale
  useEffect(() => {
    const onKey = (ev) => {
      if (ev.code === 'Space' || ev.code === 'Enter') {
        ev.preventDefault()
        launchRandom()
      } else if (ev.key === 'f' || ev.key === 'F') {
        launchFinale()
      } else if (ev.key === 'm' || ev.key === 'M') {
        launchMega()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [launchRandom, launchFinale, launchMega])

  return (
    <div className="app">
      <div className="sky" aria-hidden="true" />
      <canvas ref={canvasRef} className="fx" onPointerDown={handlePointer} />

      <header className="brand">
        <span className="brand-mark" aria-hidden="true">
          <Icon name="burst" />
        </span>
        <span className="brand-text">
          <span className="brand-word">Fireworks</span>
          <span className="brand-sub">烟花之夜</span>
        </span>
      </header>

      <div className="hud">
        <span className="hud-dot" />
        {stats.fps} fps · {stats.count} 粒子 · {stats.shots} 发
      </div>

      <p className={`hint ${started ? 'is-hidden' : ''}`}>
        点击任意位置，或按空格键，点亮夜空
      </p>

      <nav className="actions" aria-label="烟花操作">
        <button className="btn btn-primary" onClick={launchRandom}>
          <span className="btn-icon">
            <Icon name="burst" />
          </span>
          放烟花
        </button>
        <button className="btn" onClick={launchFinale}>
          <span className="btn-icon">
            <Icon name="sparkle" />
          </span>
          齐射
        </button>
        <button className="btn btn-mega" onClick={launchMega} title="10 倍齐射（快捷键 M）">
          <span className="btn-icon">
            <Icon name="volley" />
          </span>
          齐射 ×10
        </button>
        <button
          className={`btn ${auto ? 'is-on' : ''}`}
          onClick={toggleAuto}
          aria-pressed={auto}
        >
          <span className="btn-icon">
            <Icon name={auto ? 'pause' : 'play'} />
          </span>
          自动
        </button>
        <button
          className={`btn ${sound ? 'is-on' : ''}`}
          onClick={toggleSound}
          aria-pressed={sound}
        >
          <span className="btn-icon">
            <Icon name={sound ? 'sound' : 'mute'} />
          </span>
          音效
        </button>
      </nav>

      <footer className="foot">
        React · Canvas 粒子引擎 · 零依赖特效
      </footer>
    </div>
  )
}
