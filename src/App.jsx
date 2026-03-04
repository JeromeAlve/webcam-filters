import { useState, useRef, useEffect, useCallback } from 'react'
import './App.css'
import { applyFilter } from './filters'

const FILTERS = [
  { id: 'none',         label: 'Normal',       category: 'basic' },
  { id: 'vintage',      label: 'Vintage',      category: 'color' },
  { id: 'warm',         label: 'Warm',         category: 'color' },
  { id: 'cool',         label: 'Cool',         category: 'color' },
  { id: 'cinematic',    label: 'Cinematic',    category: 'color' },
  { id: 'sketch',       label: 'Sketch',       category: 'artistic' },
  { id: 'pixelate',     label: 'Pixelate',     category: 'artistic' },
  { id: 'cartoon',      label: 'Cartoon',      category: 'artistic' },
  { id: 'mirror',       label: 'Mirror',       category: 'fun' },
  { id: 'glitch',       label: 'Glitch',       category: 'fun' },
  { id: 'vignette',     label: 'Vignette',     category: 'fun' },
  { id: 'kaleidoscope', label: 'Kaleidoscope', category: 'fun' },
]

const CATEGORIES = [
  { id: 'basic',    label: 'Basic' },
  { id: 'color',    label: 'Color' },
  { id: 'artistic', label: 'Artistic' },
  { id: 'fun',      label: 'Fun' },
]

export default function App() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const [activeFilter, setActiveFilter] = useState('none')
  const [status, setStatus] = useState('idle')
  const [errorMsg, setErrorMsg] = useState('')
  const [flash, setFlash] = useState(false)

  // Start camera
  useEffect(() => {
    let stream
    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setErrorMsg('Camera access is not supported in this browser.')
        setStatus('error')
        return
      }
      setStatus('requesting')
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
          audio: false,
        })
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        setStatus('active')
      } catch (err) {
        setErrorMsg(err.message)
        setStatus('error')
      }
    }
    start()
    return () => stream?.getTracks().forEach(t => t.stop())
  }, [])

  // Set canvas dimensions when video is ready
  useEffect(() => {
    if (status !== 'active') return
    const video = videoRef.current
    const canvas = canvasRef.current
    const setDims = () => {
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
    }
    video.addEventListener('loadedmetadata', setDims)
    if (video.videoWidth) setDims()
    return () => video.removeEventListener('loadedmetadata', setDims)
  }, [status])

  // Render loop
  useEffect(() => {
    if (status !== 'active') return
    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    let frameId

    const render = () => {
      if (video.readyState >= 2 && canvas.width > 0) {
        // Draw mirrored (selfie view)
        ctx.save()
        ctx.translate(canvas.width, 0)
        ctx.scale(-1, 1)
        ctx.drawImage(video, 0, 0)
        ctx.restore()

        if (activeFilter !== 'none') {
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
          const processed = applyFilter(activeFilter, imageData, canvas.width, canvas.height)
          if (processed) ctx.putImageData(processed, 0, 0)
        }
      }
      frameId = requestAnimationFrame(render)
    }

    frameId = requestAnimationFrame(render)
    return () => cancelAnimationFrame(frameId)
  }, [status, activeFilter])

  const capture = useCallback(() => {
    const canvas = canvasRef.current
    const link = document.createElement('a')
    link.download = `photo-${Date.now()}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
    setFlash(true)
    setTimeout(() => setFlash(false), 160)
  }, [])

  // Space bar to capture
  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space' && status === 'active') {
        e.preventDefault()
        capture()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [status, capture])

  const activeLabel = FILTERS.find(f => f.id === activeFilter)?.label

  return (
    <div className="app">
      <header className="app-header">
        <h1>Webcam Filters</h1>
        {status === 'active' && (
          <button className="capture-btn" onClick={capture} title="Capture (Space)">
            Capture
          </button>
        )}
      </header>

      <main className="camera-container">
        <video ref={videoRef} playsInline muted style={{ display: 'none' }} />
        <canvas ref={canvasRef} className="camera-canvas" />

        {flash && <div className="flash-overlay" />}

        {status === 'active' && activeFilter !== 'none' && (
          <div className="filter-label">{activeLabel}</div>
        )}

        {status === 'idle' && (
          <div className="overlay">Starting camera...</div>
        )}
        {status === 'requesting' && (
          <div className="overlay">Allow camera access to continue</div>
        )}
        {status === 'error' && (
          <div className="overlay error">Camera error: {errorMsg}</div>
        )}
      </main>

      {status === 'active' && (
        <div className="filter-panel">
          {CATEGORIES.map(cat => {
            const catFilters = FILTERS.filter(f => f.category === cat.id)
            return (
              <div key={cat.id} className="filter-group">
                <span className="category-label">{cat.label}</span>
                <div className="filter-chips">
                  {catFilters.map(f => (
                    <button
                      key={f.id}
                      className={`chip ${activeFilter === f.id ? 'active' : ''}`}
                      onClick={() => setActiveFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
