import { formatLength } from '../engine/physics'
import type { CinemaConfig, RoomAnalysis } from '../engine/types'

interface BlueprintCanvas2DProps {
  mode: 'plan' | 'section'
  config: CinemaConfig
  analysis: RoomAnalysis
  selectedSeatId: string
  activeSpeakerId: string | null
  showHeatmap: boolean
  onSelectSeat: (id: string) => void
  compact?: boolean
}

export default function BlueprintCanvas2D({
  mode,
  config,
  analysis,
  selectedSeatId,
  activeSpeakerId,
  showHeatmap,
  onSelectSeat,
  compact = false,
}: BlueprintCanvas2DProps) {
  const L = config.room.lengthM
  const W = config.room.widthM
  const H = config.room.heightM
  const units = config.units

  if (mode === 'plan') {
    const pad = 76
    const scale = 86
    const rw = W * scale
    const rh = L * scale
    const vbW = rw + pad * 2
    const vbH = rh + pad * 2

    const mx = (x: number) => pad + (x + W / 2) * scale
    const my = (y: number) => pad + y * scale

    const scrLeft = mx(-analysis.screenWidthM / 2)
    const scrRight = mx(analysis.screenWidthM / 2)
    const scrY = my(analysis.screenWallYM)
    const rspX = mx(analysis.rspSeat.x)
    const rspY = my(analysis.rspSeat.y)

    return (
      <div className={`atelier-cad${compact ? ' is-compact' : ''}`}>
        <svg viewBox={`0 0 ${vbW} ${vbH}`} role="img" aria-label="Architectural cinema floor plan">
          <defs>
            <linearGradient id="thxCone" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d4af6a" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#d4af6a" stopOpacity="0.03" />
            </linearGradient>
            <radialGradient id="bassSmooth" cx="50%" cy="52%" r="55%">
              <stop offset="0%" stopColor={config.audio.subwoofers === 1 ? '#ef5a5a' : '#4ec994'} stopOpacity="0.24" />
              <stop offset="65%" stopColor="#d4af6a" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#4ec994" stopOpacity="0.05" />
            </radialGradient>
          </defs>

          {/* Architectural grid */}
          <rect x={pad} y={pad} width={rw} height={rh} fill="#0c0c10" stroke="rgba(212,175,106,0.55)" strokeWidth="2" rx="4" />

          {/* Optional Bass Pressure Heatmap */}
          {showHeatmap && <rect x={pad + 2} y={pad + 2} width={rw - 4} height={rh - 4} fill="url(#bassSmooth)" />}

          {/* Front AT Baffle Wall Zone */}
          {config.room.frontBaffleM > 0.05 && (
            <rect
              x={pad}
              y={pad}
              width={rw}
              height={config.room.frontBaffleM * scale}
              fill="rgba(212,175,106,0.08)"
              stroke="rgba(212,175,106,0.3)"
              strokeDasharray="5 4"
            />
          )}

          {/* THX Viewing Angle Cone from RSP to Screen Edges */}
          <polygon points={`${rspX},${rspY} ${scrLeft},${scrY} ${scrRight},${scrY}`} fill="url(#thxCone)" />
          <line x1={rspX} y1={rspY} x2={scrLeft} y2={scrY} stroke="rgba(212,175,106,0.55)" strokeDasharray="4 4" />
          <line x1={rspX} y1={rspY} x2={scrRight} y2={scrY} stroke="rgba(212,175,106,0.55)" strokeDasharray="4 4" />

          {/* Dolby Atmos Reference Circle around RSP */}
          <circle
            cx={rspX}
            cy={rspY}
            r={Math.min(rw * 0.44, rh * 0.34)}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeDasharray="3 6"
          />

          {/* Screen Bar */}
          <line x1={scrLeft} y1={scrY} x2={scrRight} y2={scrY} stroke="#f5f4f0" strokeWidth="5" strokeLinecap="round" />
          <text x={(scrLeft + scrRight) / 2} y={scrY - 10} textAnchor="middle" fill="#e5c78b" fontSize="12" fontWeight="600">
            {config.screen.diagonalIn}″ {config.screen.aspect} ({formatLength(analysis.screenWidthM, units)})
          </text>

          {/* Seats */}
          {analysis.seats.map((seat) => {
            const sx = mx(seat.x)
            const sy = my(seat.y)
            const sw = config.seating.seatWidthM * scale * 0.78
            const sh = 40
            const isSel = seat.id === selectedSeatId
            return (
              <g key={seat.id} className="atelier-cad__seat" onClick={() => onSelectSeat(seat.id)}>
                <rect
                  x={sx - sw / 2}
                  y={sy - sh / 2}
                  width={sw}
                  height={sh}
                  rx="8"
                  fill={isSel ? 'rgba(212,175,106,0.28)' : 'rgba(255,255,255,0.06)'}
                  stroke={isSel ? '#e5c78b' : seat.sightlineOk ? 'rgba(255,255,255,0.28)' : '#f06a6a'}
                  strokeWidth={isSel ? '2' : '1.2'}
                />
                <text x={sx} y={sy + 4} textAnchor="middle" fill="#f5f4f0" fontSize="10.5" fontWeight="600">
                  {seat.fovDeg.toFixed(0)}°
                </text>
                {seat.isRsp && (
                  <circle cx={sx} cy={sy - sh / 2 - 6} r="3.5" fill="#4ec994" />
                )}
              </g>
            )
          })}

          {/* Speakers + Azimuth Vectors */}
          {analysis.speakers.map((spk) => {
            const px = mx(spk.x)
            const py = my(spk.y)
            const isActive = spk.id === activeSpeakerId
            const col =
              spk.role === 'sub' ? '#d49442' : spk.role === 'height' ? '#7fa8e8' : spk.inSpec ? '#e5c78b' : '#f06a6a'
            return (
              <g key={spk.id}>
                {isActive && <circle cx={px} cy={py} r="22" fill={col} fillOpacity="0.24" />}
                {spk.role === 'height' ? (
                  <circle cx={px} cy={py} r="9" fill="#0c0c10" stroke={col} strokeWidth="2" strokeDasharray="3 2" />
                ) : spk.role === 'sub' ? (
                  <rect x={px - 10} y={py - 10} width="20" height="20" rx="3" fill="#171412" stroke={col} strokeWidth="2" />
                ) : (
                  <circle cx={px} cy={py} r="7.5" fill={col} />
                )}
                <text x={px} y={py + 21} textAnchor="middle" fill={col} fontSize="10" fontWeight="700">
                  {spk.id}
                </text>
              </g>
            )
          })}

          {/* Dimension Callouts */}
          <text x={pad + rw / 2} y={pad - 24} textAnchor="middle" fill="#f5f4f0" fontSize="13" fontWeight="600">
            Width {formatLength(W, units)}
          </text>
          <text
            x={pad - 28}
            y={pad + rh / 2}
            textAnchor="middle"
            fill="#f5f4f0"
            fontSize="13"
            fontWeight="600"
            transform={`rotate(-90 ${pad - 28} ${pad + rh / 2})`}
          >
            Length {formatLength(L, units)}
          </text>
          <text x={rspX} y={rspY + 34} textAnchor="middle" fill="#4ec994" fontSize="11" fontWeight="600">
            RSP · {analysis.rspSeat.fovDeg}° THX FOV · {formatLength(analysis.rspSeat.y - analysis.screenWallYM, units)}
          </text>
        </svg>
      </div>
    )
  }

  // Side Elevation Section (Sightlines, Riser Steps, Throw Beam, Atmos Heights)
  const padX = 72
  const padY = 58
  const scale = 96
  const rw = L * scale
  const rh = H * scale
  const vbW = rw + padX * 2
  const vbH = rh + padY * 2

  const sx = (y: number) => padX + y * scale
  const sy = (z: number) => padY + (H - z) * scale

  const scrX = sx(analysis.screenWallYM)
  const scrTopY = sy(analysis.screenTopM)
  const scrBotY = sy(config.screen.bottomHeightM)
  const projX = sx(analysis.screenWallYM + analysis.throwDistM)
  const projY = sy(analysis.throwFit === 'ust' ? Math.max(0.32, config.screen.bottomHeightM - 0.22) : H - 0.22)

  // One representative seat per row for clean side section
  const rowReps = Array.from({ length: config.seating.rows }, (_, r) =>
    analysis.seats.find((s) => s.row === r),
  ).filter(Boolean)

  return (
    <div className={`atelier-cad${compact ? ' is-compact' : ''}`}>
      <svg viewBox={`0 0 ${vbW} ${vbH}`} role="img" aria-label="Architectural side elevation section">
        <defs>
          <linearGradient id="beamSec" x1="1" y1="0" x2="0" y2="0.5">
            <stop offset="0%" stopColor="#e5c78b" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#e5c78b" stopOpacity="0.04" />
          </linearGradient>
        </defs>

        {/* Room Cutaway Shell */}
        <rect x={padX} y={padY} width={rw} height={rh} fill="#0c0c10" stroke="rgba(212,175,106,0.55)" strokeWidth="2" rx="4" />

        {/* Projector Light Beam Cone */}
        <polygon points={`${projX},${projY} ${scrX},${scrTopY} ${scrX},${scrBotY}`} fill="url(#beamSec)" />
        <rect x={projX - 16} y={projY - 7} width="32" height="14" rx="3" fill="#23242c" stroke="#e5c78b" strokeWidth="1.5" />

        {/* Screen Edge */}
        <line x1={scrX} y1={scrTopY} x2={scrX} y2={scrBotY} stroke="#f5f4f0" strokeWidth="5" strokeLinecap="round" />

        {/* Risers + Viewers + Sightline Rays to Screen Bottom */}
        {rowReps.map((seat) => {
          if (!seat) return null
          const px = sx(seat.y)
          const earY = sy(seat.z)
          const floorY = sy(seat.riserM)
          const headY = sy(seat.z + 0.13)
          return (
            <g key={seat.id}>
              {seat.riserM > 0.02 && (
                <rect
                  x={px - 44}
                  y={floorY}
                  width={rw - (px - 44 - padX)}
                  height={sy(0) - floorY}
                  fill="rgba(255,255,255,0.06)"
                  stroke="rgba(212,175,106,0.4)"
                />
              )}
              {/* Sightline ray to screen bottom */}
              <line
                x1={px}
                y1={earY}
                x2={scrX}
                y2={scrBotY}
                stroke={seat.sightlineOk ? '#4ec994' : '#f06a6a'}
                strokeWidth="1.6"
                strokeDasharray="5 4"
              />
              {/* Stylized seated silhouette */}
              <rect x={px - 14} y={earY + 6} width="28" height={floorY - earY - 6} rx="6" fill="rgba(212,175,106,0.22)" stroke="#e5c78b" />
              <circle cx={px} cy={headY + 6} r="10" fill="#1b1c22" stroke="#e5c78b" strokeWidth="1.5" />
              <text x={px} y={sy(0) + 20} textAnchor="middle" fill="#f5f4f0" fontSize="11" fontWeight="600">
                Row {seat.row + 1} {seat.row > 0 ? (seat.sightlineOk ? `(+${seat.sightlineClearanceCm}cm)` : `(${seat.sightlineClearanceCm}cm)`) : '(Floor)'}
              </text>
            </g>
          )
        })}

        {/* Overhead Atmos Ceiling Speakers + Elevation Rays */}
        {analysis.speakers
          .filter((s) => s.role === 'height' && s.x < 0)
          .map((spk) => {
            const hx = sx(spk.y)
            const hy = sy(spk.z)
            return (
              <g key={spk.id}>
                <line
                  x1={hx}
                  y1={hy}
                  x2={sx(analysis.rspSeat.y)}
                  y2={sy(analysis.rspSeat.z)}
                  stroke="rgba(127,168,232,0.45)"
                  strokeDasharray="3 4"
                />
                <circle cx={hx} cy={hy + 4} r="6.5" fill="#7fa8e8" />
                <text x={hx} y={hy - 8} textAnchor="middle" fill="#7fa8e8" fontSize="10" fontWeight="700">
                  {spk.id} ({spk.elevationDeg}°)
                </text>
              </g>
            )
          })}

        {/* Dimensions */}
        <text x={padX + rw / 2} y={padY - 22} textAnchor="middle" fill="#f5f4f0" fontSize="13" fontWeight="600">
          Throw {formatLength(analysis.throwDistM, units)} · Ratio {analysis.throwRatioRequired}:1 · {analysis.footLamberts} fL ({analysis.hdrNits} nits)
        </text>
        <text
          x={padX - 28}
          y={padY + rh / 2}
          textAnchor="middle"
          fill="#f5f4f0"
          fontSize="13"
          fontWeight="600"
          transform={`rotate(-90 ${padX - 28} ${padY + rh / 2})`}
        >
          Ceiling {formatLength(H, units)}
        </text>
      </svg>
    </div>
  )
}
