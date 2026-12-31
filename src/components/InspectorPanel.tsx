import {
  Activity,
  AlertTriangle,
  Armchair,
  Box,
  CheckCircle2,
  FileText,
  GitCompare,
  Monitor,
  Sliders,
  Sparkles,
  Volume2,
  Wand2,
} from 'lucide-react'
import {
  AVRS,
  LEATHER_PALETTES,
  PROJECTORS,
  ROOM_FINISH_PALETTES,
  SCREEN_SCENES,
  SEATING_TIERS,
  SPEAKER_SUITES,
  SUBWOOFERS,
} from '../engine/catalog'
import { formatInr, formatInrFull, formatLength } from '../engine/physics'
import type {
  AcousticPack,
  AisleMode,
  AmbientLightMode,
  AtmosLayout,
  CinemaConfig,
  ConfigStep,
  DoorWall,
  LeatherTone,
  RoomAnalysis,
  RoomFinish,
  ScreenScene,
} from '../engine/types'
import AcousticsLabView from './AcousticsLabView'

interface InspectorPanelProps {
  step: ConfigStep
  onStep: (s: ConfigStep) => void
  config: CinemaConfig
  analysis: RoomAnalysis
  selectedSeatId: string
  onSelectSeat: (id: string) => void
  dimmerPct: number
  onDimmerPct: (v: number) => void
  screenScene: ScreenScene
  onScreenScene: (s: ScreenScene) => void
  snapshotA: { label: string; rp22Score: number; lfePeakSplDb: number; rt60Sec: number; totalInr: number } | null
  onToggleSnapshotA: () => void
  onChange: (updater: (prev: CinemaConfig) => CinemaConfig) => void
  onOptimize: () => void
  onOpenBlueprint: () => void
  onFixAction: (action: string) => void
}

const STEPS: Array<{ id: ConfigStep; label: string; icon: typeof Box }> = [
  { id: 'room', label: 'Room', icon: Box },
  { id: 'seating', label: 'Seats', icon: Armchair },
  { id: 'screen', label: 'Screen', icon: Monitor },
  { id: 'audio', label: 'Audio', icon: Volume2 },
  { id: 'lab', label: 'Lab', icon: Activity },
  { id: 'hardware', label: 'Gear', icon: Sliders },
  { id: 'blueprint', label: 'Spec', icon: FileText },
]

const ATMOS_OPTIONS: AtmosLayout[] = ['5.1.2', '5.1.4', '7.1.4', '7.2.4', '9.2.4', '9.4.6']

export default function InspectorPanel({
  step,
  onStep,
  config,
  analysis,
  selectedSeatId,
  onSelectSeat,
  dimmerPct,
  onDimmerPct,
  screenScene,
  onScreenScene,
  snapshotA,
  onToggleSnapshotA,
  onChange,
  onOptimize,
  onOpenBlueprint,
  onFixAction,
}: InspectorPanelProps) {
  const u = config.units
  const selectedSeat = analysis.seats.find((s) => s.id === selectedSeatId) ?? analysis.rspSeat

  return (
    <aside className="atelier-panel" aria-label="Cinema configuration controls">
      {/* Connected architectural step tabs */}
      <nav className="atelier-steptabs" role="tablist" aria-label="Configuration sections">
        {STEPS.map((s) => {
          const Icon = s.icon
          const active = step === s.id
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`atelier-steptab${active ? ' is-on' : ''}`}
              onClick={() => onStep(s.id)}
            >
              <Icon size={15} />
              <span>{s.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Scrollable Precision Inspector Body */}
      <div className="atelier-panel__scroll">
        {/* Live Diagnostics Strip (only when actionable engineering alerts exist) */}
        {analysis.warnings.length > 0 && (
          <div className="atelier-alerts" role="status">
            {analysis.warnings.slice(0, 2).map((w) => (
              <div key={w.id} className={`atelier-alert atelier-alert--${w.severity}`}>
                <AlertTriangle size={14} />
                <div className="atelier-alert__copy">
                  <strong>{w.title}</strong>
                  <span>{w.detail}</span>
                </div>
                {w.fixAction && (
                  <button type="button" className="atelier-alert__fix" onClick={() => onFixAction(w.fixAction!)}>
                    Fix
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* STEP 1: ROOM ARCHITECTURE */}
        {step === 'room' && (
          <div className="atelier-sec">
            <div className="atelier-sec__head">
              <h2>Room architecture</h2>
              <div className="atelier-seg" role="group" aria-label="Measurement units">
                <button
                  type="button"
                  className={u === 'ft' ? 'is-on' : ''}
                  onClick={() => onChange((c) => ({ ...c, units: 'ft' }))}
                >
                  Feet
                </button>
                <button
                  type="button"
                  className={u === 'm' ? 'is-on' : ''}
                  onClick={() => onChange((c) => ({ ...c, units: 'm' }))}
                >
                  Meters
                </button>
              </div>
            </div>

            <div className="atelier-sliders">
              <label className="atelier-field">
                <div className="atelier-field__row">
                  <span>Room length</span>
                  <b>{formatLength(config.room.lengthM, u)}</b>
                </div>
                <input
                  type="range"
                  min={3.6}
                  max={10.5}
                  step={0.1}
                  value={config.room.lengthM}
                  onChange={(e) =>
                    onChange((c) => ({ ...c, room: { ...c.room, lengthM: Number(e.target.value) } }))
                  }
                />
              </label>

              <label className="atelier-field">
                <div className="atelier-field__row">
                  <span>Room width</span>
                  <b>{formatLength(config.room.widthM, u)}</b>
                </div>
                <input
                  type="range"
                  min={2.8}
                  max={7.5}
                  step={0.1}
                  value={config.room.widthM}
                  onChange={(e) =>
                    onChange((c) => ({ ...c, room: { ...c.room, widthM: Number(e.target.value) } }))
                  }
                />
              </label>

              <label className="atelier-field">
                <div className="atelier-field__row">
                  <span>Ceiling height</span>
                  <b>{formatLength(config.room.heightM, u)}</b>
                </div>
                <input
                  type="range"
                  min={2.45}
                  max={4.4}
                  step={0.05}
                  value={config.room.heightM}
                  onChange={(e) =>
                    onChange((c) => ({ ...c, room: { ...c.room, heightM: Number(e.target.value) } }))
                  }
                />
              </label>

              <label className="atelier-field">
                <div className="atelier-field__row">
                  <span>Front baffle wall depth</span>
                  <b>{config.room.frontBaffleM === 0 ? 'Flush' : formatLength(config.room.frontBaffleM, u)}</b>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.05}
                  value={config.room.frontBaffleM}
                  onChange={(e) =>
                    onChange((c) => ({ ...c, room: { ...c.room, frontBaffleM: Number(e.target.value) } }))
                  }
                />
              </label>
            </div>

            <div className="atelier-group">
              <span className="atelier-group__label">Interior palette</span>
              <div className="atelier-swatches">
                {(Object.keys(ROOM_FINISH_PALETTES) as RoomFinish[]).map((key) => {
                  const p = ROOM_FINISH_PALETTES[key]
                  const active = config.room.finish === key
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`atelier-swatch${active ? ' is-on' : ''}`}
                      onClick={() => onChange((c) => ({ ...c, room: { ...c.room, finish: key } }))}
                    >
                      <span
                        className="atelier-swatch__dot"
                        style={{ background: `linear-gradient(135deg, ${p.slatHex} 0%, ${p.wallHex} 65%, ${p.accentHex} 100%)` }}
                      />
                      <span>{p.name.split(' & ')[0]}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="atelier-group">
              <span className="atelier-group__label">Ambient light environment</span>
              <div className="atelier-seg atelier-seg--full">
                {(['blackout', 'dimmed', 'living'] as AmbientLightMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={config.room.ambientLight === m ? 'is-on' : ''}
                    onClick={() => onChange((c) => ({ ...c, room: { ...c.room, ambientLight: m } }))}
                  >
                    {m === 'blackout' ? 'Blackout' : m === 'dimmed' ? 'Dimmed' : 'Living room'}
                  </button>
                ))}
              </div>
            </div>

            <div className="atelier-group">
              <div className="atelier-field__row">
                <span className="atelier-group__label">Acoustic treatment · RT60 {analysis.rt60Sec}s</span>
                <b className={`atelier-grade atelier-grade--${analysis.rt60Rating}`}>{analysis.rt60Rating}</b>
              </div>
              <div className="atelier-seg atelier-seg--full">
                {(['minimal', 'balanced', 'studio-pro'] as AcousticPack[]).map((pk) => (
                  <button
                    key={pk}
                    type="button"
                    className={config.room.acousticPack === pk ? 'is-on' : ''}
                    onClick={() => onChange((c) => ({ ...c, room: { ...c.room, acousticPack: pk } }))}
                  >
                    {pk === 'minimal' ? 'Minimal' : pk === 'balanced' ? 'Balanced' : 'Studio Pro'}
                  </button>
                ))}
              </div>
            </div>

            <div className="atelier-group">
              <span className="atelier-group__label">Acoustic entry door wall</span>
              <div className="atelier-seg atelier-seg--full">
                {(['rear', 'left', 'right'] as DoorWall[]).map((dw) => (
                  <button
                    key={dw}
                    type="button"
                    className={config.room.doorWall === dw ? 'is-on' : ''}
                    onClick={() => onChange((c) => ({ ...c, room: { ...c.room, doorWall: dw } }))}
                  >
                    {dw === 'rear' ? 'Rear wall' : dw === 'left' ? 'Left wall' : 'Right wall'}
                  </button>
                ))}
              </div>
            </div>

            <div className="atelier-sliders">
              <label className="atelier-field">
                <div className="atelier-field__row">
                  <span>Motorized cove &amp; sconce dimmer</span>
                  <b>{dimmerPct}%</b>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={dimmerPct}
                  onChange={(e) => onDimmerPct(Number(e.target.value))}
                />
              </label>
            </div>

            <label className="atelier-toggle">
              <span>Fiber-optic starlight ceiling</span>
              <input
                type="checkbox"
                checked={config.room.starlightCeiling}
                onChange={(e) =>
                  onChange((c) => ({ ...c, room: { ...c.room, starlightCeiling: e.target.checked } }))
                }
              />
            </label>
          </div>
        )}

        {/* STEP 2: SEATING & SIGHTLINES */}
        {step === 'seating' && (
          <div className="atelier-sec">
            <div className="atelier-sec__head">
              <h2>Seating & sightlines</h2>
              <span className="atelier-meta">{analysis.seats.length} recliners</span>
            </div>

            <div className="atelier-group">
              <span className="atelier-group__label">Tiered rows</span>
              <div className="atelier-seg atelier-seg--full">
                {[1, 2, 3].map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={config.seating.rows === r ? 'is-on' : ''}
                    onClick={() =>
                      onChange((c) => ({
                        ...c,
                        seating: {
                          ...c.seating,
                          rows: r,
                          seatsPerRow: Array.from({ length: r }, (_, idx) => c.seating.seatsPerRow[idx] ?? 3),
                          riserHeightM: r > 1 && c.seating.riserHeightM === 0 ? 0.32 : c.seating.riserHeightM,
                          rspRow: Math.min(c.seating.rspRow, r - 1),
                        },
                      }))
                    }
                  >
                    {r} {r === 1 ? 'Row' : 'Rows'}
                  </button>
                ))}
              </div>
            </div>

            {Array.from({ length: config.seating.rows }, (_, idx) => (
              <div key={idx} className="atelier-rowcount">
                <span>Row {idx + 1} seats</span>
                <div className="atelier-stepper">
                  <button
                    type="button"
                    onClick={() =>
                      onChange((c) => {
                        const arr = [...c.seating.seatsPerRow]
                        arr[idx] = Math.max(1, (arr[idx] ?? 3) - 1)
                        return { ...c, seating: { ...c.seating, seatsPerRow: arr } }
                      })
                    }
                  >
                    −
                  </button>
                  <b>{config.seating.seatsPerRow[idx] ?? 3}</b>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((c) => {
                        const arr = [...c.seating.seatsPerRow]
                        arr[idx] = Math.min(6, (arr[idx] ?? 3) + 1)
                        return { ...c, seating: { ...c.seating, seatsPerRow: arr } }
                      })
                    }
                  >
                    +
                  </button>
                </div>
              </div>
            ))}

            <div className="atelier-sliders">
              <label className="atelier-field">
                <div className="atelier-field__row">
                  <span>Front row distance</span>
                  <b>{formatLength(config.seating.frontRowDistM, u)}</b>
                </div>
                <input
                  type="range"
                  min={2.0}
                  max={Math.max(3.2, config.room.lengthM - 1.4)}
                  step={0.05}
                  value={config.seating.frontRowDistM}
                  onChange={(e) =>
                    onChange((c) => ({ ...c, seating: { ...c.seating, frontRowDistM: Number(e.target.value) } }))
                  }
                />
              </label>

              {config.seating.rows > 1 && (
                <>
                  <label className="atelier-field">
                    <div className="atelier-field__row">
                      <span>Row spacing (pitch)</span>
                      <b>{formatLength(config.seating.rowPitchM, u)}</b>
                    </div>
                    <input
                      type="range"
                      min={1.25}
                      max={2.0}
                      step={0.05}
                      value={config.seating.rowPitchM}
                      onChange={(e) =>
                        onChange((c) => ({ ...c, seating: { ...c.seating, rowPitchM: Number(e.target.value) } }))
                      }
                    />
                  </label>

                  <label className="atelier-field">
                    <div className="atelier-field__row">
                      <span>Riser step height</span>
                      <b>{Math.round(config.seating.riserHeightM * 100)} cm</b>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.48}
                      step={0.02}
                      value={config.seating.riserHeightM}
                      onChange={(e) =>
                        onChange((c) => ({ ...c, seating: { ...c.seating, riserHeightM: Number(e.target.value) } }))
                      }
                    />
                  </label>
                </>
              )}
            </div>

            <div className="atelier-group">
              <span className="atelier-group__label">Italian leather upholstery</span>
              <div className="atelier-leather-row">
                {(Object.keys(LEATHER_PALETTES) as LeatherTone[]).map((tone) => {
                  const lp = LEATHER_PALETTES[tone]
                  const active = (config.seating.leatherTone ?? 'espresso') === tone
                  return (
                    <button
                      key={tone}
                      type="button"
                      className={`atelier-leather-chip${active ? ' is-on' : ''}`}
                      onClick={() => onChange((c) => ({ ...c, seating: { ...c.seating, leatherTone: tone } }))}
                      title={lp.name}
                    >
                      <span style={{ background: `radial-gradient(circle at 30% 30%, ${lp.sheen}, ${lp.hex})` }} />
                      <small>{lp.name.split(' ')[0]}</small>
                    </button>
                  )
                })}
              </div>
            </div>

            <label className="atelier-toggle">
              <div>
                <span>Curved stadium rows</span>
                <small>Outer recliners toe-in cleanly toward screen center</small>
              </div>
              <input
                type="checkbox"
                checked={Boolean(config.seating.curvedRows)}
                onChange={(e) =>
                  onChange((c) => ({ ...c, seating: { ...c.seating, curvedRows: e.target.checked } }))
                }
              />
            </label>

            <div className="atelier-group">
              <span className="atelier-group__label">Aisle layout</span>
              <div className="atelier-seg atelier-seg--full">
                {(['sides', 'center', 'none'] as AisleMode[]).map((a) => (
                  <button
                    key={a}
                    type="button"
                    className={config.seating.aisle === a ? 'is-on' : ''}
                    onClick={() => onChange((c) => ({ ...c, seating: { ...c.seating, aisle: a } }))}
                  >
                    {a === 'sides' ? 'Side aisles' : a === 'center' ? 'Center aisle' : 'Joined'}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive Seat Telemetry Inspector */}
            <div className="atelier-seatcard">
              <div className="atelier-field__row">
                <span>Inspecting seat {selectedSeat.id}</span>
                <b className={`atelier-grade atelier-grade--${selectedSeat.rating}`}>{selectedSeat.rating}</b>
              </div>
              <div className="atelier-seatcard__grid">
                <div>
                  <small>Viewing angle</small>
                  <strong>{selectedSeat.fovDeg}° FOV</strong>
                </div>
                <div>
                  <small>Distance</small>
                  <strong>{formatLength(selectedSeat.y - analysis.screenWallYM, u)}</strong>
                </div>
                <div>
                  <small>Sightline</small>
                  <strong>
                    {selectedSeat.row === 0
                      ? 'Unobstructed'
                      : `${selectedSeat.sightlineClearanceCm >= 0 ? '+' : ''}${selectedSeat.sightlineClearanceCm} cm`}
                  </strong>
                </div>
              </div>
              <div className="atelier-seatpills">
                {analysis.seats.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={s.id === selectedSeat.id ? 'is-on' : ''}
                    onClick={() => onSelectSeat(s.id)}
                  >
                    {s.id}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: SCREEN & OPTICAL PHOTOMETRY */}
        {step === 'screen' && (
          <div className="atelier-sec">
            <div className="atelier-sec__head">
              <h2>Screen & optics</h2>
              <span className="atelier-meta">
                {analysis.footLamberts} fL · {analysis.hdrNits} nits
              </span>
            </div>

            <div className="atelier-group">
              <span className="atelier-group__label">Cinema aspect ratio</span>
              <div className="atelier-seg atelier-seg--full">
                <button
                  type="button"
                  className={config.screen.aspect === '16:9' ? 'is-on' : ''}
                  onClick={() => onChange((c) => ({ ...c, screen: { ...c.screen, aspect: '16:9' } }))}
                >
                  16:9 Standard
                </button>
                <button
                  type="button"
                  className={config.screen.aspect === '2.35:1' ? 'is-on' : ''}
                  onClick={() => onChange((c) => ({ ...c, screen: { ...c.screen, aspect: '2.35:1' } }))}
                >
                  2.35:1 CinemaScope
                </button>
              </div>
            </div>

            <div className="atelier-sliders">
              <label className="atelier-field">
                <div className="atelier-field__row">
                  <span>Screen diagonal</span>
                  <b>
                    {config.screen.diagonalIn}″ ({formatLength(analysis.screenWidthM, u)} wide)
                  </b>
                </div>
                <input
                  type="range"
                  min={85}
                  max={185}
                  step={5}
                  value={config.screen.diagonalIn}
                  onChange={(e) =>
                    onChange((c) => ({ ...c, screen: { ...c.screen, diagonalIn: Number(e.target.value) } }))
                  }
                />
              </label>

              <label className="atelier-field">
                <div className="atelier-field__row">
                  <span>Bottom edge height</span>
                  <b>{formatLength(config.screen.bottomHeightM, u)}</b>
                </div>
                <input
                  type="range"
                  min={0.45}
                  max={1.15}
                  step={0.02}
                  value={config.screen.bottomHeightM}
                  onChange={(e) =>
                    onChange((c) => ({ ...c, screen: { ...c.screen, bottomHeightM: Number(e.target.value) } }))
                  }
                />
              </label>

              <label className="atelier-field">
                <div className="atelier-field__row">
                  <span>Screen surface gain</span>
                  <b>{config.screen.gain.toFixed(2)}</b>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={1.4}
                  step={0.05}
                  value={config.screen.gain}
                  onChange={(e) =>
                    onChange((c) => ({ ...c, screen: { ...c.screen, gain: Number(e.target.value) } }))
                  }
                />
              </label>
            </div>

            <div className="atelier-group">
              <span className="atelier-group__label">Live 4K projection scene</span>
              <div className="atelier-swatches">
                {SCREEN_SCENES.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    className={`atelier-swatch${screenScene === sc.id ? ' is-on' : ''}`}
                    onClick={() => onScreenScene(sc.id)}
                  >
                    <span>{sc.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="atelier-toggle">
              <div>
                <span>Curved CinemaScope screen</span>
                <small>Architectural cylindrical arc for peripheral immersion</small>
              </div>
              <input
                type="checkbox"
                checked={Boolean(config.screen.curvedScreen)}
                onChange={(e) =>
                  onChange((c) => ({ ...c, screen: { ...c.screen, curvedScreen: e.target.checked } }))
                }
              />
            </label>

            <label className="atelier-toggle">
              <div>
                <span>Panamorph 1.33× anamorphic lens</span>
                <small>Unlocks +28% native HDR luminance on 2.35:1 Scope</small>
              </div>
              <input
                type="checkbox"
                checked={Boolean(config.screen.anamorphicLens)}
                onChange={(e) =>
                  onChange((c) => ({ ...c, screen: { ...c.screen, anamorphicLens: e.target.checked } }))
                }
              />
            </label>

            <label className="atelier-toggle">
              <div>
                <span>Acoustically transparent screen</span>
                <small>Conceals Front L/C/R speakers behind the image</small>
              </div>
              <input
                type="checkbox"
                checked={config.screen.acousticallyTransparent}
                onChange={(e) =>
                  onChange((c) => ({
                    ...c,
                    room: {
                      ...c.room,
                      frontBaffleM: e.target.checked ? Math.max(c.room.frontBaffleM, 0.45) : c.room.frontBaffleM,
                    },
                    screen: { ...c.screen, acousticallyTransparent: e.target.checked },
                  }))
                }
              />
            </label>

            <label className="atelier-toggle">
              <div>
                <span>Ambient Light Rejecting (ALR)</span>
                <small>Preserves black levels in dimmed or living spaces</small>
              </div>
              <input
                type="checkbox"
                checked={config.screen.alrMaterial}
                onChange={(e) =>
                  onChange((c) => ({ ...c, screen: { ...c.screen, alrMaterial: e.target.checked } }))
                }
              />
            </label>

            <div className="atelier-telemetry">
              <div>
                <small>Throw distance</small>
                <strong>{formatLength(analysis.throwDistM, u)}</strong>
              </div>
              <div>
                <small>Throw ratio</small>
                <strong>{analysis.throwRatioRequired}:1</strong>
              </div>
              <div>
                <small>HDR luminance</small>
                <strong>{analysis.footLamberts} fL</strong>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: DOLBY ATMOS & BASS ACOUSTICS */}
        {step === 'audio' && (
          <div className="atelier-sec">
            <div className="atelier-sec__head">
              <h2>Dolby Atmos & bass</h2>
              <span className="atelier-meta">CEDIA RP22 Lv.{analysis.rp22Level}</span>
            </div>

            <div className="atelier-group">
              <span className="atelier-group__label">Immersive channel array</span>
              <div className="atelier-atmos-grid">
                {ATMOS_OPTIONS.map((lay) => (
                  <button
                    key={lay}
                    type="button"
                    className={config.audio.layout === lay ? 'is-on' : ''}
                    onClick={() => {
                      const subs = Number(lay.split('.')[1]) as 1 | 2 | 4
                      onChange((c) => ({
                        ...c,
                        audio: {
                          ...c.audio,
                          layout: lay,
                          subwoofers: subs >= 4 ? 4 : subs >= 2 ? 2 : c.audio.subwoofers,
                        },
                      }))
                    }}
                  >
                    <strong>{lay}</strong>
                    <small>{lay.endsWith('6') ? '6 Overhead' : lay.endsWith('4') ? '4 Overhead' : '2 Overhead'}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="atelier-group">
              <div className="atelier-field__row">
                <span className="atelier-group__label">Subwoofer array</span>
                <b>{analysis.bassUniformityScore}% seat-to-seat bass evenness</b>
              </div>
              <div className="atelier-seg atelier-seg--full">
                {([1, 2, 4] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    className={config.audio.subwoofers === cnt ? 'is-on' : ''}
                    onClick={() => onChange((c) => ({ ...c, audio: { ...c.audio, subwoofers: cnt } }))}
                  >
                    {cnt === 1 ? '1 Sub' : cnt === 2 ? 'Dual Opposed' : 'Quad Array'}
                  </button>
                ))}
              </div>
            </div>

            <div className="atelier-telemetry">
              <div>
                <small>Sabine RT60</small>
                <strong>{analysis.rt60Sec} sec</strong>
              </div>
              <div>
                <small>Schroeder</small>
                <strong>{analysis.schroederHz} Hz</strong>
              </div>
              <div>
                <small>1st Room Mode</small>
                <strong>{analysis.axialModesHz.length[0]} Hz</strong>
              </div>
            </div>

            <div className="atelier-spklist">
              {analysis.speakers.map((s) => (
                <div key={s.id} className="atelier-spkrow">
                  <span className={`atelier-spkdot atelier-spkdot--${s.role}`} />
                  <strong>{s.id}</strong>
                  <span className="atelier-spkrow__name">{s.label}</span>
                  <span className="atelier-spkrow__ang">
                    {s.role === 'sub' ? 'LFE' : `${s.azimuthDeg}° / ${s.elevationDeg}°`}
                  </span>
                  <CheckCircle2 size={14} className={s.inSpec ? 'ok' : 'warn'} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STEP 5: ACOUSTICS, SPL & POWER ENGINEERING LAB */}
        {step === 'lab' && <AcousticsLabView config={config} analysis={analysis} />}

        {/* STEP 6: CURATED FLAGSHIP HARDWARE */}
        {step === 'hardware' && (
          <div className="atelier-sec">
            <div className="atelier-sec__head">
              <h2>Curated hardware</h2>
              <span className="atelier-meta">{formatInr(analysis.totalInr)}</span>
            </div>

            <div className="atelier-group">
              <span className="atelier-group__label">4K Laser Projection</span>
              <div className="atelier-cards">
                {PROJECTORS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`atelier-hwcard${config.hardware.projectorId === p.id ? ' is-on' : ''}`}
                    onClick={() => onChange((c) => ({ ...c, hardware: { ...c.hardware, projectorId: p.id } }))}
                  >
                    <div>
                      <strong>
                        {p.brand} {p.model}
                      </strong>
                      <small>
                        {p.lumens.toLocaleString()} lm · {p.isUst ? 'Ultra-Short Throw' : `Throw ${p.minThrow}–${p.maxThrow}:1`}
                      </small>
                    </div>
                    <b>{formatInr(p.priceInr)}</b>
                  </button>
                ))}
              </div>
            </div>

            <div className="atelier-group">
              <span className="atelier-group__label">AV Processing & Amplification</span>
              <div className="atelier-cards">
                {AVRS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={`atelier-hwcard${config.hardware.avrId === a.id ? ' is-on' : ''}`}
                    onClick={() => onChange((c) => ({ ...c, hardware: { ...c.hardware, avrId: a.id } }))}
                  >
                    <div>
                      <strong>
                        {a.brand} {a.model}
                      </strong>
                      <small>{a.roomEq}</small>
                    </div>
                    <b>{formatInr(a.priceInr)}</b>
                  </button>
                ))}
              </div>
            </div>

            <div className="atelier-group">
              <span className="atelier-group__label">Dolby Atmos Speaker Suite</span>
              <div className="atelier-cards">
                {SPEAKER_SUITES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`atelier-hwcard${config.hardware.speakerSuiteId === s.id ? ' is-on' : ''}`}
                    onClick={() => onChange((c) => ({ ...c, hardware: { ...c.hardware, speakerSuiteId: s.id } }))}
                  >
                    <div>
                      <strong>
                        {s.brand} {s.model}
                      </strong>
                      <small>{s.finishNote}</small>
                    </div>
                    <b>{formatInr(s.base51PriceInr)}+</b>
                  </button>
                ))}
              </div>
            </div>

            <div className="atelier-group">
              <span className="atelier-group__label">Subwoofers (×{config.audio.subwoofers})</span>
              <div className="atelier-cards">
                {SUBWOOFERS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`atelier-hwcard${config.hardware.subwooferId === s.id ? ' is-on' : ''}`}
                    onClick={() => onChange((c) => ({ ...c, hardware: { ...c.hardware, subwooferId: s.id } }))}
                  >
                    <div>
                      <strong>
                        {s.brand} {s.model}
                      </strong>
                      <small>
                        {s.rmsWatts}W RMS · Down to {s.lowHz} Hz
                      </small>
                    </div>
                    <b>{formatInr(s.priceInr * config.audio.subwoofers)}</b>
                  </button>
                ))}
              </div>
            </div>

            <div className="atelier-group">
              <span className="atelier-group__label">Cinema Seating (×{analysis.seats.length})</span>
              <div className="atelier-cards">
                {SEATING_TIERS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`atelier-hwcard${config.hardware.seatingTierId === s.id ? ' is-on' : ''}`}
                    onClick={() => onChange((c) => ({ ...c, hardware: { ...c.hardware, seatingTierId: s.id } }))}
                  >
                    <div>
                      <strong>{s.model}</strong>
                      <small>{s.material}</small>
                    </div>
                    <b>{formatInr(s.pricePerSeatInr * analysis.seats.length)}</b>
                  </button>
                ))}
              </div>
            </div>

            <label className="atelier-toggle">
              <span>Lutron scene lighting & Showtime automation</span>
              <input
                type="checkbox"
                checked={config.hardware.automationLutron}
                onChange={(e) =>
                  onChange((c) => ({ ...c, hardware: { ...c.hardware, automationLutron: e.target.checked } }))
                }
              />
            </label>
            <label className="atelier-toggle">
              <span>On-site ISF video & Dirac acoustic calibration</span>
              <input
                type="checkbox"
                checked={config.hardware.calibrationIsf}
                onChange={(e) =>
                  onChange((c) => ({ ...c, hardware: { ...c.hardware, calibrationIsf: e.target.checked } }))
                }
              />
            </label>
          </div>
        )}

        {/* STEP 6: BLUEPRINT & INVESTMENT SUMMARY */}
        {step === 'blueprint' && (
          <div className="atelier-sec">
            <div className="atelier-sec__head">
              <h2>Cinema blueprint</h2>
              <span className="atelier-meta">RP22 {analysis.rp22Score}/100</span>
            </div>

            <div className="atelier-rp22-card">
              <div className="atelier-rp22-card__score">
                <span>CEDIA/CTA-RP22</span>
                <strong>Level {analysis.rp22Level}</strong>
              </div>
              <p>{analysis.rp22Title}</p>
            </div>

            <div className="atelier-bomlist">
              {analysis.bom.map((row) => (
                <div key={row.category} className="atelier-bomrow">
                  <div>
                    <strong>{row.category}</strong>
                    <small>
                      {row.brand} {row.model} ×{row.qty}
                    </small>
                  </div>
                  <b>{formatInrFull(row.totalInr)}</b>
                </div>
              ))}
            </div>

            <div className="atelier-totalbox">
              <span>Turnkey estimated investment</span>
              <strong>{formatInrFull(analysis.totalInr)}</strong>
            </div>

            <button type="button" className="atelier-btn-gold atelier-btn-gold--wide" onClick={onOpenBlueprint}>
              <FileText size={16} />
              <span>Open Printable Cinema Blueprint PDF</span>
            </button>
          </div>
        )}
      </div>

      {/* Optional Live A/B Configuration Comparison Bar */}
      {snapshotA && (
        <div className="atelier-abbar" role="status">
          <div className="atelier-abbar__title">
            <GitCompare size={13} />
            <span>vs {snapshotA.label}</span>
          </div>
          <div className="atelier-abbar__deltas">
            <b className={analysis.rp22Score - snapshotA.rp22Score >= 0 ? 'ok-text' : 'warn-text'}>
              RP22 {analysis.rp22Score - snapshotA.rp22Score >= 0 ? '+' : ''}
              {analysis.rp22Score - snapshotA.rp22Score}
            </b>
            <b className={analysis.lfePeakSplDb - snapshotA.lfePeakSplDb >= 0 ? 'ok-text' : 'warn-text'}>
              LFE {analysis.lfePeakSplDb - snapshotA.lfePeakSplDb >= 0 ? '+' : ''}
              {(analysis.lfePeakSplDb - snapshotA.lfePeakSplDb).toFixed(1)}dB
            </b>
            <span>
              {analysis.totalInr - snapshotA.totalInr >= 0 ? '+' : ''}
              {formatInr(analysis.totalInr - snapshotA.totalInr)}
            </span>
          </div>
          <button type="button" onClick={onToggleSnapshotA} title="Clear A/B snapshot">
            Clear
          </button>
        </div>
      )}

      {/* Sticky Footer Action Bar */}
      <footer className="atelier-panel__foot">
        <div className="atelier-panel__price">
          <span>Turnkey estimate</span>
          <strong>{formatInr(analysis.totalInr)}</strong>
        </div>
        <div className="atelier-panel__cta">
          <button
            type="button"
            className={`atelier-icon-btn${snapshotA ? ' is-gold-outline' : ''}`}
            onClick={onToggleSnapshotA}
            title={snapshotA ? 'Update or clear Snapshot A comparison' : 'Save Snapshot A for live A/B comparison'}
          >
            <GitCompare size={15} />
          </button>
          <button type="button" className="atelier-btn-ghost" onClick={onOptimize} title="Auto-tune screen, riser, and acoustics to CEDIA RP22">
            <Wand2 size={14} />
            <span>Auto-tune</span>
          </button>
          <button type="button" className="atelier-btn-gold" onClick={onOpenBlueprint}>
            <Sparkles size={14} />
            <span>Blueprint</span>
          </button>
        </div>
      </footer>
    </aside>
  )
}
