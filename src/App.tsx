import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  Box,
  ChevronDown,
  Compass,
  Crosshair,
  Eye,
  Film,
  Layers,
  Lamp,
  Radio,
  Ruler,
  Sparkles,
  Sun,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { ROOM_PRESETS } from './engine/catalog'
import { analyzeCinema, autoOptimizeConfig } from './engine/physics'
import { AtmosAudioDemo } from './engine/spatialAudio'
import type { CinemaConfig, ConfigStep, LightingMood, ScreenScene, ViewMode } from './engine/types'
import BlueprintCanvas2D from './components/BlueprintCanvas2D'
import BlueprintModal from './components/BlueprintModal'
import BrandLogo from './components/BrandLogo'
import CinemaViewport3D from './components/CinemaViewport3D'
import InspectorPanel from './components/InspectorPanel'

const STORAGE_KEY = 'noir_cinema_atelier_cfg_v1'

function loadInitialConfig(): CinemaConfig {
  try {
    const hash = window.location.hash
    if (hash.startsWith('#cfg=')) {
      const json = atob(decodeURIComponent(hash.slice(5)))
      const parsed = JSON.parse(json) as CinemaConfig
      if (parsed && parsed.room && parsed.screen && parsed.audio) return parsed
    }
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as CinemaConfig
      if (parsed && parsed.room && parsed.screen && parsed.audio) return parsed
    }
  } catch {
    // Fallback cleanly to default flagship vault preset
  }
  return structuredClone(ROOM_PRESETS[0].config)
}

export default function App() {
  const [config, setConfig] = useState<CinemaConfig>(loadInitialConfig)
  const [step, setStep] = useState<ConfigStep>('room')
  const [viewMode, setViewMode] = useState<ViewMode>('3d')
  const [lightingMood, setLightingMood] = useState<LightingMood>('lounge')
  const [dimmerPct, setDimmerPct] = useState(85)
  const [screenScene, setScreenScene] = useState<ScreenScene>('eclipse')
  const [cutaway, setCutaway] = useState(true)
  const [showHeatmap, setShowHeatmap] = useState(false)
  const [showSightlines, setShowSightlines] = useState(false)
  const [showAtmosRays, setShowAtmosRays] = useState(false)
  const [snapshotA, setSnapshotA] = useState<{
    label: string
    rp22Score: number
    lfePeakSplDb: number
    rt60Sec: number
    totalInr: number
  } | null>(null)
  const [selectedSeatId, setSelectedSeatId] = useState('R1-S2')
  const [blueprintOpen, setBlueprintOpen] = useState(false)
  const [audioPlaying, setAudioPlaying] = useState(false)
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null)
  const [audioBanner, setAudioBanner] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const audioRef = useRef<AtmosAudioDemo | null>(null)
  if (!audioRef.current) audioRef.current = new AtmosAudioDemo()

  const analysis = useMemo(() => analyzeCinema(config), [config])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
    } catch {
      /* ignore quota errors */
    }
  }, [config])

  useEffect(() => {
    if (!analysis.seats.some((s) => s.id === selectedSeatId)) {
      setSelectedSeatId(analysis.rspSeat.id)
    }
  }, [analysis.seats, analysis.rspSeat.id, selectedSeatId])

  const notify = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800)
  }, [])

  const handleToggleAudio = useCallback(() => {
    const demo = audioRef.current
    if (!demo) return
    if (demo.isPlaying()) {
      demo.stop(() => {
        setActiveSpeakerId(null)
        setAudioBanner(null)
      })
      setAudioPlaying(false)
      return
    }
    setAudioPlaying(true)
    demo.start(
      analysis,
      (id, label) => {
        setActiveSpeakerId(id)
        setAudioBanner(label ?? null)
      },
      () => {
        setAudioPlaying(false)
        setActiveSpeakerId(null)
        setAudioBanner(null)
      },
    )
  }, [analysis])

  useEffect(() => {
    return () => {
      audioRef.current?.stop()
    }
  }, [])

  const handleOptimize = useCallback(() => {
    setConfig((prev) => autoOptimizeConfig(prev))
    notify('Auto-tuned FOV, riser sightlines & acoustics to CEDIA RP22')
  }, [notify])

  const handleFixAction = useCallback(
    (action: string) => {
      if (action === 'fix-riser') {
        setConfig((c) => ({ ...c, seating: { ...c.seating, riserHeightM: Math.min(0.46, c.seating.riserHeightM + 0.1) } }))
        notify('Increased riser step height for clear rear sightline')
      } else if (action === 'enable-alr') {
        setConfig((c) => ({ ...c, screen: { ...c.screen, alrMaterial: true } }))
        notify('Switched to Ambient Light Rejecting (ALR) screen fabric')
      } else if (action === 'fix-acoustics') {
        setConfig((c) => ({ ...c, room: { ...c.room, acousticPack: 'studio-pro' } }))
        notify('Upgraded room to Studio Pro acoustic treatment')
      } else {
        handleOptimize()
      }
    },
    [handleOptimize, notify],
  )

  const handleSelectSeat = useCallback((seatId: string) => {
    setSelectedSeatId(seatId)
    setViewMode('seat')
  }, [])

  const handleCopyShareLink = useCallback(async () => {
    try {
      const encoded = encodeURIComponent(btoa(JSON.stringify(config)))
      const shareUrl = `${window.location.origin}${window.location.pathname}#cfg=${encoded}`
      window.history.replaceState(null, '', `#cfg=${encoded}`)
      await navigator.clipboard.writeText(shareUrl)
      notify('Shareable cinema link copied to clipboard')
      return true
    } catch {
      return false
    }
  }, [config, notify])

  const handleToggleSnapshotA = useCallback(() => {
    if (snapshotA) {
      setSnapshotA(null)
      notify('Cleared A/B design snapshot')
    } else {
      setSnapshotA({
        label: config.audio.layout,
        rp22Score: analysis.rp22Score,
        lfePeakSplDb: analysis.lfePeakSplDb,
        rt60Sec: analysis.rt60Sec,
        totalInr: analysis.totalInr,
      })
      notify('Saved Snapshot A — tweak room, subs, or gear to compare live deltas')
    }
  }, [snapshotA, config.audio.layout, analysis.rp22Score, analysis.lfePeakSplDb, analysis.rt60Sec, analysis.totalInr, notify])

  // Radial ring math for CEDIA RP22 compliance meter
  const ringR = 13
  const ringCirc = 2 * Math.PI * ringR
  const ringOffset = ringCirc * (1 - Math.max(0, Math.min(100, analysis.rp22Score)) / 100)

  const isShowtime = lightingMood === 'showtime'

  return (
    <div className={`atelier-shell${isShowtime ? ' is-showtime' : ''}`}>
      {/* Full-Bleed Architectural Stage (3D WebGL or CAD 2D) */}
      <main className="atelier-stage">
        {viewMode === 'plan' || viewMode === 'section' ? (
          <BlueprintCanvas2D
            mode={viewMode}
            config={config}
            analysis={analysis}
            selectedSeatId={selectedSeatId}
            activeSpeakerId={activeSpeakerId}
            showHeatmap={showHeatmap}
            onSelectSeat={handleSelectSeat}
          />
        ) : (
          <CinemaViewport3D
            config={config}
            analysis={analysis}
            viewMode={viewMode}
            lightingMood={lightingMood}
            dimmerPct={dimmerPct}
            screenScene={screenScene}
            showHeatmap={showHeatmap}
            showSightlines={showSightlines}
            showAtmosRays={showAtmosRays}
            cutaway={cutaway}
            selectedSeatId={selectedSeatId}
            activeSpeakerId={activeSpeakerId}
            onSelectSeat={handleSelectSeat}
          />
        )}

        {/* Translucent Floating Architectural Top Bar */}
        <header className="atelier-topbar">
          <div className="atelier-topbar__left">
            <BrandLogo />
            <span className="atelier-topbar__divider" aria-hidden="true" />
            <div className="atelier-preset-select">
              <select
                aria-label="Choose room architecture preset"
                value={ROOM_PRESETS.find((p) => p.config.projectName === config.projectName)?.id ?? 'custom'}
                onChange={(e) => {
                  const found = ROOM_PRESETS.find((p) => p.id === e.target.value)
                  if (found) {
                    setConfig(structuredClone(found.config))
                    notify(`Loaded ${found.name}`)
                  }
                }}
              >
                {ROOM_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
                {!ROOM_PRESETS.some((p) => p.config.projectName === config.projectName) && (
                  <option value="custom">{config.projectName}</option>
                )}
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </div>
          </div>

          <div className="atelier-topbar__right">
            {/* 3-Mode Architectural Lighting Mood Switch */}
            <div className="atelier-mood" role="group" aria-label="Theater lighting mood">
              <button
                type="button"
                className={lightingMood === 'lounge' ? 'is-on' : ''}
                onClick={() => setLightingMood('lounge')}
                title="Warm architectural sconces & cove glow"
              >
                <Lamp size={13} />
                <span>Lounge</span>
              </button>
              <button
                type="button"
                className={lightingMood === 'studio' ? 'is-on' : ''}
                onClick={() => setLightingMood('studio')}
                title="Bright architectural studio lighting"
              >
                <Sun size={13} />
                <span>Studio</span>
              </button>
              <button
                type="button"
                className={lightingMood === 'showtime' ? 'is-gold' : ''}
                onClick={() => {
                  setLightingMood('showtime')
                  if (viewMode === 'plan' || viewMode === 'section') setViewMode('seat')
                }}
                title="Lights dimmed for cinema projection"
              >
                <Film size={13} />
                <span>Showtime</span>
              </button>
            </div>

            {/* Live CEDIA RP22 Circular Score Gauge */}
            <button
              type="button"
              className="atelier-rp22-pill"
              onClick={() => setStep('blueprint')}
              title="View CEDIA RP22 compliance breakdown"
            >
              <svg className="atelier-ring" viewBox="0 0 34 34" aria-hidden="true">
                <circle className="atelier-ring__bg" cx="17" cy="17" r={ringR} />
                <circle
                  className="atelier-ring__val"
                  cx="17"
                  cy="17"
                  r={ringR}
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <div className="atelier-rp22-pill__meta">
                <span>RP22 L{analysis.rp22Level}</span>
                <strong>{analysis.rp22Score}</strong>
              </div>
            </button>
          </div>
        </header>

        {/* Subtle Live Stage Spec Telemetry Pill (bottom-left above dock) */}
        <div className="atelier-specbar" aria-live="polite">
          <span>
            <b>{config.screen.diagonalIn}&quot;</b> {config.screen.aspect}
          </span>
          <i aria-hidden="true" />
          <span>
            <b>{analysis.rspSeat.fovDeg}°</b> FOV
          </span>
          <i aria-hidden="true" />
          <span>
            <b>{analysis.lcrPeakSplDb} dB</b> SPL
          </span>
          <i aria-hidden="true" />
          <span>
            <b>{analysis.rt60Sec}s</b> RT60
          </span>
          <i aria-hidden="true" />
          <span>
            <b>{config.audio.layout}</b> {analysis.waveFormingActive ? 'WaveForming' : 'Atmos'}
          </span>
          <i aria-hidden="true" />
          <span className="atelier-specbar__hint">
            {viewMode === 'seat' ? `Seat ${selectedSeatId}` : 'Click any recliner to sit'}
          </span>
        </div>

        {/* Live Spatial Audio Channel Readout */}
        {audioBanner && (
          <div className="atelier-audiobanner" role="status">
            <Volume2 size={15} />
            <span>Spatial HRTF Sweep · {audioBanner}</span>
          </div>
        )}

        {/* Floating Toast Feedback */}
        {toast && (
          <div className="atelier-toast" role="status">
            <Sparkles size={14} />
            <span>{toast}</span>
          </div>
        )}

        {/* Floating Bottom Camera Director & Simulation Dock */}
        <div className="atelier-dock" role="toolbar" aria-label="Viewport camera and simulation controls">
          <div className="atelier-dock__group">
            <button
              type="button"
              className={viewMode === '3d' ? 'is-on' : ''}
              onClick={() => setViewMode('3d')}
            >
              <Box size={14} />
              <span>Hero 3D</span>
            </button>
            <button
              type="button"
              className={viewMode === 'loft' ? 'is-on' : ''}
              onClick={() => setViewMode('loft')}
            >
              <Video size={14} />
              <span>Rear Loft</span>
            </button>
            <button
              type="button"
              className={viewMode === 'seat' ? 'is-on' : ''}
              onClick={() => setViewMode('seat')}
            >
              <Eye size={14} />
              <span>Sit in Seat</span>
            </button>
            <button
              type="button"
              className={viewMode === 'plan' ? 'is-on' : ''}
              onClick={() => setViewMode('plan')}
            >
              <Compass size={14} />
              <span>Floor Plan</span>
            </button>
            <button
              type="button"
              className={viewMode === 'section' ? 'is-on' : ''}
              onClick={() => setViewMode('section')}
            >
              <Ruler size={14} />
              <span>Elevation</span>
            </button>
          </div>

          <span className="atelier-dock__sep" aria-hidden="true" />

          <div className="atelier-dock__group">
            {viewMode === '3d' && (
              <button type="button" className={cutaway ? 'is-on' : ''} onClick={() => setCutaway((v) => !v)}>
                <Layers size={14} />
                <span>Cutaway</span>
              </button>
            )}
            <button
              type="button"
              className={showSightlines ? 'is-on' : ''}
              onClick={() => setShowSightlines((v) => !v)}
              title="3D laser sightline & THX viewing cone overlay"
            >
              <Crosshair size={14} />
              <span>Sightlines</span>
            </button>
            <button
              type="button"
              className={showAtmosRays ? 'is-on' : ''}
              onClick={() => setShowAtmosRays((v) => !v)}
              title="3D Dolby Atmos acoustic dispersion cones"
            >
              <Radio size={14} />
              <span>Atmos Rays</span>
            </button>
            <button type="button" className={showHeatmap ? 'is-on' : ''} onClick={() => setShowHeatmap((v) => !v)}>
              <Activity size={14} />
              <span>Bass Map</span>
            </button>
            <button type="button" className={audioPlaying ? 'is-gold' : ''} onClick={handleToggleAudio}>
              {audioPlaying ? <VolumeX size={14} /> : <Volume2 size={14} />}
              <span>{audioPlaying ? 'Stop' : 'Hear Room'}</span>
            </button>
          </div>
        </div>
      </main>

      {/* Floating Right Architectural Inspector */}
      <InspectorPanel
        step={step}
        onStep={setStep}
        config={config}
        analysis={analysis}
        selectedSeatId={selectedSeatId}
        onSelectSeat={handleSelectSeat}
        dimmerPct={dimmerPct}
        onDimmerPct={setDimmerPct}
        screenScene={screenScene}
        onScreenScene={setScreenScene}
        snapshotA={snapshotA}
        onToggleSnapshotA={handleToggleSnapshotA}
        onChange={setConfig}
        onOptimize={handleOptimize}
        onOpenBlueprint={() => setBlueprintOpen(true)}
        onFixAction={handleFixAction}
      />

      {/* Full Printable Architectural Blueprint Dossier */}
      <BlueprintModal
        open={blueprintOpen}
        config={config}
        analysis={analysis}
        onClose={() => setBlueprintOpen(false)}
        onCopyShareLink={handleCopyShareLink}
      />
    </div>
  )
}
