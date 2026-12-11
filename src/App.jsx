import { useCallback, useEffect, useRef, useState } from 'react'
import { Fireworks } from './fireworks/engine.js'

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
        <span className="brand-mark">✦</span>
        <span className="brand-text">
          Fireworks
          <em>烟花之夜</em>
        </span>
      </header>

      <div className="hud">
        <span className="hud-dot" />
        {stats.fps} fps · {stats.count} 粒子 · {stats.shots} 发
      </div>

      <p className={`hint ${started ? 'is-hidden' : ''}`}>
        点击任意位置，或按空格键，点亮夜空
      </p>

      <div className="dock">
        <button className="btn btn-primary" onClick={launchRandom}>
          <span className="btn-icon">🎆</span>
          放烟花
        </button>
        <button className="btn" onClick={launchFinale}>
          <span className="btn-icon">💥</span>
          齐射
        </button>
        <button className="btn btn-mega" onClick={launchMega} title="10 倍齐射（快捷键 M）">
          <span className="btn-icon">🎇</span>
          齐射 ×10
        </button>
        <button
          className={`btn ${auto ? 'is-on' : ''}`}
          onClick={toggleAuto}
          aria-pressed={auto}
        >
          <span className="btn-icon">{auto ? '⏸' : '▶'}</span>
          自动
        </button>
        <button
          className={`btn ${sound ? 'is-on' : ''}`}
          onClick={toggleSound}
          aria-pressed={sound}
        >
          <span className="btn-icon">{sound ? '🔊' : '🔇'}</span>
          音效
        </button>
      </div>

      <footer className="foot">
        React · Canvas 粒子引擎 · 零依赖特效
      </footer>
    </div>
  )
}
