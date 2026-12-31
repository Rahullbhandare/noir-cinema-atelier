import { Cpu, Flame, Gauge, Radio, ShieldCheck, Wind, Zap } from 'lucide-react'
import type { CinemaConfig, RoomAnalysis } from '../engine/types'

interface AcousticsLabViewProps {
  config: CinemaConfig
  analysis: RoomAnalysis
}

/**
 * Real-Time Acoustics, SPL, Optics & Facilities Engineering Lab:
 * 1. Live 20–250 Hz Room Modal Frequency Response Curve (Uncorrected vs Active Multi-Sub / WaveForming)
 * 2. Richard Bolt Golden-Ratio Room Proportion Plot (W/H vs L/H)
 * 3. CEDIA/CTA-RP22 6-Pillar Compliance Bars (SPL, LFE, Seat Variance, RT60, HDR, Optics)
 * 4. Projector Mount Drop, Vertical Lens Shift & Beam Head-Shadow Verification
 * 5. Electrical Circuits (16A), Thermal Load (BTU/hr), Silent AC Tonnage & Noise Floor (NC)
 */
export default function AcousticsLabView({ config, analysis }: AcousticsLabViewProps) {
  // Build SVG path for 20-250 Hz frequency response chart
  const cw = 340
  const ch = 128
  const padL = 28
  const padR = 10
  const padT = 14
  const padB = 22
  const plotW = cw - padL - padR
  const plotH = ch - padT - padB

  const xForHz = (hz: number) => {
    const t = Math.log(hz / 20) / Math.log(250 / 20)
    return padL + t * plotW
  }
  const yForDb = (db: number) => {
    // +12 dB at top, -14 dB at bottom
    const t = (12 - db) / 26
    return padT + Math.max(0, Math.min(1, t)) * plotH
  }

  const rawPath = analysis.freqCurve
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xForHz(p.hz).toFixed(1)},${yForDb(p.rawDb).toFixed(1)}`)
    .join(' ')

  const treatedPath = analysis.freqCurve
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${xForHz(p.hz).toFixed(1)},${yForDb(p.treatedDb).toFixed(1)}`)
    .join(' ')

  const treatedFill = `${treatedPath} L${xForHz(250).toFixed(1)},${yForDb(0).toFixed(1)} L${xForHz(20).toFixed(1)},${yForDb(0).toFixed(1)} Z`

  // Bolt Area chart mapping: X = W/H (0.8..2.8), Y = L/H (1.0..3.6)
  const bw = 340
  const bh = 112
  const bx = (wh: number) => 30 + ((Math.max(0.8, Math.min(2.8, wh)) - 0.8) / 2.0) * (bw - 46)
  const by = (lh: number) => bh - 20 - ((Math.max(1.0, Math.min(3.6, lh)) - 1.0) / 2.6) * (bh - 30)
  const boltPoly = [
    [1.15, 1.45],
    [1.4, 2.35],
    [1.95, 2.95],
    [2.35, 2.75],
    [2.2, 2.1],
    [1.6, 1.55],
  ]
    .map(([w, l]) => `${bx(w).toFixed(1)},${by(l).toFixed(1)}`)
    .join(' ')

  return (
    <div className="atelier-sec">
      <div className="atelier-sec__head">
        <h2>Acoustics &amp; SPL Lab</h2>
        <span className="atelier-meta">
          {analysis.waveFormingActive ? 'WaveForming' : `RP22 L${analysis.rp22Level}`}
        </span>
      </div>

      {/* 1. CEDIA RP22 Live SPL & Bass Headroom Telemetry */}
      <div className="atelier-telemetry">
        <div>
          <small>LCR Peak @ RSP</small>
          <strong className={analysis.lcrPeakSplDb >= 105 ? 'ok-text' : 'warn-text'}>
            {analysis.lcrPeakSplDb} dB
          </strong>
        </div>
        <div>
          <small>LFE Peak Output</small>
          <strong className={analysis.lfePeakSplDb >= 115 ? 'ok-text' : 'warn-text'}>
            {analysis.lfePeakSplDb} dB
          </strong>
        </div>
        <div>
          <small>Seat Variance</small>
          <strong className={analysis.seatVarianceDb <= 2.2 ? 'ok-text' : 'warn-text'}>
            ±{analysis.seatVarianceDb} dB
          </strong>
        </div>
      </div>

      {/* 2. Real 20–250 Hz Modal Frequency Response Chart */}
      <div className="atelier-labcard">
        <div className="atelier-labcard__head">
          <div>
            <Radio size={14} />
            <strong>Low-Frequency Room Modes (20–250 Hz)</strong>
          </div>
          <span className="atelier-labcard__tag">
            {analysis.waveFormingActive
              ? 'Active WaveForming'
              : `${config.audio.subwoofers}× Sub + DSP`}
          </span>
        </div>

        <svg className="atelier-chart" viewBox={`0 0 ${cw} ${ch}`} role="img" aria-label="20 to 250 Hz room response curve">
          <defs>
            <linearGradient id="noirCurveFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e8cd96" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#e8cd96" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* 0 dB reference line + ±6 dB gridlines */}
          {[-6, 0, 6].map((db) => (
            <g key={db}>
              <line
                x1={padL}
                y1={yForDb(db)}
                x2={cw - padR}
                y2={yForDb(db)}
                stroke={db === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.07)'}
                strokeDasharray={db === 0 ? '3 3' : undefined}
              />
              <text x={padL - 5} y={yForDb(db) + 3} textAnchor="end" fill="#85837c" fontSize="8.5">
                {db > 0 ? `+${db}` : db}
              </text>
            </g>
          ))}

          {/* Frequency tick marks */}
          {[20, 40, 80, 120, 200].map((hz) => (
            <g key={hz}>
              <line x1={xForHz(hz)} y1={padT} x2={xForHz(hz)} y2={ch - padB} stroke="rgba(255,255,255,0.05)" />
              <text x={xForHz(hz)} y={ch - 6} textAnchor="middle" fill="#85837c" fontSize="8.5">
                {hz}Hz
              </text>
            </g>
          ))}

          {/* Raw single-sub standing-wave response (dashed crimson) */}
          <path d={rawPath} fill="none" stroke="rgba(240, 106, 106, 0.52)" strokeWidth="1.35" strokeDasharray="3 2.5" />

          {/* Active Multi-Sub / WaveForming response (champagne gold) */}
          <path d={treatedFill} fill="url(#noirCurveFill)" />
          <path d={treatedPath} fill="none" stroke="#f0d394" strokeWidth="2" />
        </svg>

        <div className="atelier-labcard__legend">
          <span>
            <i className="leg-raw" /> Uncorrected Room Modes
          </span>
          <span>
            <i className="leg-active" /> Active System (±{analysis.seatVarianceDb} dB)
          </span>
        </div>
      </div>

      {/* 3. Richard Bolt Golden Proportion Plot */}
      <div className="atelier-labcard">
        <div className="atelier-labcard__head">
          <div>
            <Gauge size={14} />
            <strong>Bolt Acoustic Ratio (W/H × L/H)</strong>
          </div>
          <span className={`atelier-labcard__tag ${analysis.boltRatio.inBoltArea ? 'is-ok' : 'is-warn'}`}>
            {analysis.boltRatio.wh} : {analysis.boltRatio.lh}
          </span>
        </div>

        <svg className="atelier-chart" viewBox={`0 0 ${bw} ${bh}`} role="img" aria-label="Bolt acoustic room proportion chart">
          <rect x="30" y="10" width={bw - 46} height={bh - 30} fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.08)" />
          <polygon points={boltPoly} fill="rgba(78, 201, 148, 0.14)" stroke="rgba(78, 201, 148, 0.65)" strokeWidth="1.4" />
          <text x={bx(1.75)} y={by(2.25)} textAnchor="middle" fill="rgba(78,201,148,0.8)" fontSize="9" fontWeight="600">
            BOLT SWEET SPOT
          </text>

          {/* Current room dot */}
          <circle
            cx={bx(analysis.boltRatio.wh)}
            cy={by(analysis.boltRatio.lh)}
            r="6"
            fill={analysis.boltRatio.inBoltArea ? '#4ec994' : '#ebb558'}
            fillOpacity="0.26"
          />
          <circle
            cx={bx(analysis.boltRatio.wh)}
            cy={by(analysis.boltRatio.lh)}
            r="3.2"
            fill={analysis.boltRatio.inBoltArea ? '#4ec994' : '#f2d9a0'}
          />

          <text x={bw / 2 + 8} y={bh - 5} textAnchor="middle" fill="#85837c" fontSize="8.5">
            Width / Height ({analysis.boltRatio.wh})  ·  Length / Height ({analysis.boltRatio.lh})
          </text>
        </svg>
        <p className="atelier-labcard__note">{analysis.boltRatio.verdict}</p>
      </div>

      {/* 4. CEDIA RP22 6-Pillar Compliance Matrix */}
      <div className="atelier-labcard">
        <div className="atelier-labcard__head">
          <div>
            <ShieldCheck size={14} />
            <strong>CEDIA / CTA-RP22 Verification</strong>
          </div>
          <span className="atelier-labcard__tag is-ok">{analysis.rp22Score}/100</span>
        </div>
        <div className="atelier-bars">
          {analysis.rp22Breakdown.map((item) => (
            <div key={item.label} className="atelier-barrow">
              <div className="atelier-barrow__top">
                <span>{item.label}</span>
                <b className={`st-${item.status}`}>{item.value}</b>
              </div>
              <div className="atelier-barrow__track">
                <span className={`st-${item.status}`} style={{ width: `${item.score}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Projector Optics & Ceiling Mount Engineering */}
      <div className="atelier-labcard">
        <div className="atelier-labcard__head">
          <div>
            <Cpu size={14} />
            <strong>Optical Rig &amp; Beam Clearance</strong>
          </div>
          <span className={`atelier-labcard__tag ${analysis.optics.shiftOk && analysis.optics.beamClear ? 'is-ok' : 'is-warn'}`}>
            {analysis.optics.beamClear ? 'Beam Clear' : 'Shadow Risk'}
          </span>
        </div>
        <div className="atelier-telemetry atelier-telemetry--flat">
          <div>
            <small>Ceiling Pole Drop</small>
            <strong>{analysis.optics.mountDropCm === 0 ? 'UST Desk' : `${analysis.optics.mountDropCm} cm`}</strong>
          </div>
          <div>
            <small>Vertical Lens Shift</small>
            <strong className={analysis.optics.shiftOk ? 'ok-text' : 'warn-text'}>
              {analysis.optics.verticalShiftPct}% / {analysis.optics.maxShiftPct}%
            </strong>
          </div>
          <div>
            <small>Rear Head Clearance</small>
            <strong className={analysis.optics.beamClear ? 'ok-text' : 'warn-text'}>
              +{analysis.optics.headClearanceCm} cm
            </strong>
          </div>
        </div>
      </div>

      {/* 6. Electrical Circuits, Thermal Load & Silent HVAC Engineering */}
      <div className="atelier-labcard">
        <div className="atelier-labcard__head">
          <div>
            <Zap size={14} />
            <strong>Electrical, Thermal &amp; Silent HVAC</strong>
          </div>
          <span className="atelier-labcard__tag">NC-{analysis.facilities.noiseFloorNc}</span>
        </div>
        <div className="atelier-facgrid">
          <div>
            <Zap size={13} />
            <span>Peak Load</span>
            <b>{analysis.facilities.peakWatts.toLocaleString()} W</b>
          </div>
          <div>
            <ShieldCheck size={13} />
            <span>Dedicated 16A</span>
            <b>{analysis.facilities.circuits16A} Circuits</b>
          </div>
          <div>
            <Flame size={13} />
            <span>Heat Output</span>
            <b>{analysis.facilities.btuPerHour.toLocaleString()} BTU/h</b>
          </div>
          <div>
            <Wind size={13} />
            <span>Silent AC</span>
            <b>{analysis.facilities.recommendedAcTons} Ton</b>
          </div>
        </div>
      </div>
    </div>
  )
}
