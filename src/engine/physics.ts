import { AVRS, PROJECTORS, SEATING_TIERS, SPEAKER_SUITES, SUBWOOFERS } from './catalog'
import type {
  AtmosLayout,
  CinemaConfig,
  RoomAnalysis,
  SeatPoint,
  SpeakerNode,
} from './types'

const SPEED_OF_SOUND = 343 // m/s
const M_TO_FT = 3.28084
const SQM_TO_SQFT = 10.7639

export function formatLength(meters: number, units: 'ft' | 'm'): string {
  if (units === 'm') return `${meters.toFixed(2)} m`
  const totalIn = Math.round(meters * 39.3701)
  const ft = Math.floor(totalIn / 12)
  const inch = totalIn % 12
  return inch === 0 ? `${ft}′` : `${ft}′ ${inch}″`
}

export function formatInr(amount: number): string {
  if (amount >= 100000) {
    const lakhs = amount / 100000
    return `₹${lakhs >= 10 ? lakhs.toFixed(1) : lakhs.toFixed(2)} L`
  }
  return `₹${Math.round(amount).toLocaleString('en-IN')}`
}

export function formatInrFull(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`
}

export function parseAtmosChannels(layout: AtmosLayout): {
  bed: number
  subs: number
  heights: number
  total: number
} {
  const [b, s, h] = layout.split('.').map(Number)
  return { bed: b, subs: s, heights: h, total: b + h }
}

function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

/**
 * Full real-physics CEDIA/CTA-RP22, THX, SMPTE, optical photometry,
 * Sabine RT60 acoustics, axial room modes, and BOM calculation engine.
 */
export function analyzeCinema(cfg: CinemaConfig): RoomAnalysis {
  const L = cfg.room.lengthM
  const W = cfg.room.widthM
  const H = cfg.room.heightM
  const screenWallY = cfg.room.frontBaffleM
  const usableLengthM = Math.max(2.5, L - cfg.room.frontBaffleM - cfg.room.rearBaffleM)
  const usableWidthM = W
  const volumeM3 = usableLengthM * usableWidthM * H

  // Screen geometry from diagonal inches and aspect ratio
  const aspectVal = cfg.screen.aspect === '2.35:1' ? 2.35 : 16 / 9
  const diagM = cfg.screen.diagonalIn * 0.0254
  const screenHeightM = diagM / Math.sqrt(aspectVal * aspectVal + 1)
  const screenWidthM = screenHeightM * aspectVal
  const screenAreaSqFt = screenWidthM * screenHeightM * SQM_TO_SQFT
  const screenTopM = cfg.screen.bottomHeightM + screenHeightM
  const screenCenterZM = cfg.screen.bottomHeightM + screenHeightM / 2

  // Seating layout & per-seat THX/SMPTE FOV + riser sightlines
  const seats: SeatPoint[] = []
  const rowCount = clamp(cfg.seating.rows, 1, 3)
  const rspRowIdx = clamp(cfg.seating.rspRow, 0, rowCount - 1)

  for (let r = 0; r < rowCount; r++) {
    const count = clamp(cfg.seating.seatsPerRow[r] ?? 3, 1, 6)
    const riserM = r * cfg.seating.riserHeightM
    const y = clamp(
      screenWallY + cfg.seating.frontRowDistM + r * cfg.seating.rowPitchM,
      screenWallY + 1.8,
      L - cfg.room.rearBaffleM - 0.55,
    )
    const earZ = riserM + cfg.seating.earHeightM
    const centerGap = cfg.seating.aisle === 'center' && count >= 2 ? 0.55 : 0
    const seatSpacing = cfg.seating.seatWidthM + 0.06
    const totalRowSpan = count * seatSpacing + centerGap
    const startX = -totalRowSpan / 2 + seatSpacing / 2

    // Sightline check over previous row's head (+0.13m crown above ear)
    let sightlineClearanceCm = 99
    if (r > 0) {
      const prevY = clamp(
        screenWallY + cfg.seating.frontRowDistM + (r - 1) * cfg.seating.rowPitchM,
        screenWallY + 1.8,
        L - cfg.room.rearBaffleM - 0.55,
      )
      const prevHeadZ = (r - 1) * cfg.seating.riserHeightM + cfg.seating.earHeightM + 0.13
      const distToScreen = Math.max(0.5, y - screenWallY)
      const distToPrev = Math.max(0.4, y - prevY)
      // Height of sight ray from this row's eye to screen bottom at prev row's Y
      const rayZAtPrev = earZ + ((cfg.screen.bottomHeightM - earZ) * distToPrev) / distToScreen
      sightlineClearanceCm = Math.round((rayZAtPrev - prevHeadZ) * 100)
    }

    const midCol = Math.floor((count - 1) / 2)
    for (let c = 0; c < count; c++) {
      const extraGap = cfg.seating.aisle === 'center' && c >= Math.ceil(count / 2) ? centerGap : 0
      const x = clamp(startX + c * seatSpacing + extraGap, -W / 2 + 0.42, W / 2 - 0.42)
      const distToScreen = Math.hypot(x, y - screenWallY)
      // Horizontal viewing angle (THX recommends 36°-45°; SMPTE 30°+)
      const leftAngle = Math.atan2(-screenWidthM / 2 - x, Math.max(0.5, y - screenWallY))
      const rightAngle = Math.atan2(screenWidthM / 2 - x, Math.max(0.5, y - screenWallY))
      const fovDeg = Math.abs(radToDeg(rightAngle - leftAngle))
      const sightlineOk = r === 0 || sightlineClearanceCm >= 0
      let rating: SeatPoint['rating'] = 'good'
      if (fovDeg >= 36 && fovDeg <= 48 && sightlineOk) rating = 'reference'
      else if (fovDeg >= 30 && fovDeg <= 54 && sightlineOk) rating = 'optimal'
      else if (fovDeg < 26 || fovDeg > 60 || !sightlineOk) rating = 'tight'

      seats.push({
        id: `R${r + 1}-S${c + 1}`,
        row: r,
        col: c,
        x,
        y,
        z: earZ,
        riserM,
        isRsp: r === rspRowIdx && c === midCol,
        fovDeg: Number(fovDeg.toFixed(1)),
        sightlineClearanceCm,
        sightlineOk,
        rating,
      })
    }
  }

  const rspSeat = seats.find((s) => s.isRsp) ?? seats[0]

  // Projector Throw Ratio & Photometry
  const projector = PROJECTORS.find((p) => p.id === cfg.hardware.projectorId) ?? PROJECTORS[1]
  const throwDistM = projector.isUst
    ? Math.max(0.28, screenWidthM * 0.23)
    : Math.max(2.2, L - cfg.room.rearBaffleM - 0.35 - screenWallY)
  const throwRatioRequired = Number((throwDistM / Math.max(0.8, screenWidthM)).toFixed(2))

  let throwFit: RoomAnalysis['throwFit'] = 'ok'
  if (projector.isUst) {
    throwFit = 'ust'
  } else if (throwRatioRequired < projector.minThrow) {
    throwFit = 'too-short'
  } else if (throwRatioRequired > projector.maxThrow) {
    throwFit = 'too-long'
  }

  // Anamorphic lens recovers +28% native pixel brightness on 2.35:1 CinemaScope screens
  const anamorphicBoost = cfg.screen.anamorphicLens && cfg.screen.aspect === '2.35:1' && !projector.isUst ? 1.28 : 1.0
  const calibratedLumens = Math.round(projector.lumens * projector.calFactor * anamorphicBoost)
  const effectiveGain = cfg.screen.alrMaterial ? Math.min(cfg.screen.gain, 0.9) : cfg.screen.gain
  const footLamberts = Number(((calibratedLumens / Math.max(8, screenAreaSqFt)) * effectiveGain).toFixed(1))
  const hdrNits = Math.round(footLamberts * 3.426)

  let brightnessRating: RoomAnalysis['brightnessRating'] = 'cinema-ideal'
  if (footLamberts >= 24 && footLamberts <= 60) brightnessRating = 'hdr-reference'
  else if (footLamberts >= 15 && footLamberts < 24) brightnessRating = 'cinema-ideal'
  else if (footLamberts < 15) brightnessRating = 'dim'
  else brightnessRating = 'bright'

  // Dolby Atmos Speaker Placement & Exact CEDIA RP22 Azimuth / Elevation Angles
  const { bed, heights } = parseAtmosChannels(cfg.audio.layout)
  const speakers: SpeakerNode[] = []

  const addSpk = (
    id: string,
    label: string,
    role: SpeakerNode['role'],
    x: number,
    y: number,
    z: number,
    azRange: [number, number],
    elRange: [number, number],
  ) => {
    const dx = x - rspSeat.x
    const dy = rspSeat.y - y // positive = in front of listener
    const horiz = Math.hypot(dx, dy)
    const dz = z - rspSeat.z
    const azimuthDeg = Math.round(Math.abs(radToDeg(Math.atan2(dx, dy))))
    const elevationDeg = Math.round(radToDeg(Math.atan2(dz, Math.max(0.05, horiz))))
    const inSpec =
      role === 'sub'
        ? true
        : azimuthDeg >= azRange[0] &&
          azimuthDeg <= azRange[1] &&
          elevationDeg >= elRange[0] &&
          elevationDeg <= elRange[1]
    speakers.push({ id, label, role, x, y, z, azimuthDeg, elevationDeg, inSpec })
  }

  const lcrY = cfg.screen.acousticallyTransparent ? Math.max(0.12, screenWallY - 0.16) : screenWallY + 0.18
  const lrX = cfg.screen.acousticallyTransparent
    ? Math.min(screenWidthM * 0.44, W / 2 - 0.25)
    : Math.min(screenWidthM / 2 + 0.28, W / 2 - 0.22)
  const lcrZ = cfg.screen.acousticallyTransparent
    ? clamp(cfg.audio.lcrHeightM, cfg.screen.bottomHeightM + 0.2, screenTopM - 0.2)
    : Math.max(0.45, cfg.screen.bottomHeightM - 0.18)

  addSpk('FL', 'Front Left', 'lcr', -lrX, lcrY, lcrZ, [20, 34], [-12, 18])
  addSpk('C', 'Center', 'lcr', 0, lcrY, lcrZ, [0, 5], [-15, 18])
  addSpk('FR', 'Front Right', 'lcr', lrX, lcrY, lcrZ, [20, 34], [-12, 18])

  // Side Surrounds (SL / SR) — Dolby: 90°–110° azimuth
  const sideY = clamp(rspSeat.y + 0.25, screenWallY + 1.5, L - cfg.room.rearBaffleM - 0.6)
  const earSurroundZ = clamp(rspSeat.z + 0.15, 1.0, H - 0.8)
  addSpk('SL', 'Side Surround L', 'surround', -W / 2 + 0.12, sideY, earSurroundZ, [85, 115], [-10, 22])
  addSpk('SR', 'Side Surround R', 'surround', W / 2 - 0.12, sideY, earSurroundZ, [85, 115], [-10, 22])

  // Rear Surrounds (SBL / SBR) for 7.x and 9.x — Dolby: 135°–150°
  if (bed >= 7) {
    const rearY = L - cfg.room.rearBaffleM - 0.15
    const rearX = Math.min(W * 0.28, W / 2 - 0.45)
    addSpk('SBL', 'Rear Surround L', 'surround', -rearX, rearY, earSurroundZ, [130, 158], [-10, 22])
    addSpk('SBR', 'Rear Surround R', 'surround', rearX, rearY, earSurroundZ, [130, 158], [-10, 22])
  }

  // Front Wides (FWL / FWR) for 9.x — Dolby: 50°–70°
  if (bed >= 9) {
    const wideY = clamp(rspSeat.y - (rspSeat.y - screenWallY) * 0.52, screenWallY + 0.9, sideY - 0.6)
    addSpk('FWL', 'Front Wide L', 'surround', -W / 2 + 0.12, wideY, earSurroundZ, [45, 72], [-10, 20])
    addSpk('FWR', 'Front Wide R', 'surround', W / 2 - 0.12, wideY, earSurroundZ, [45, 72], [-10, 20])
  }

  // Overhead Dolby Atmos Height Channels
  const hX = Math.min(lrX * 0.92, W * 0.32)
  const ceilZ = H - 0.06
  const elevOffset = Math.max(0.75, (H - rspSeat.z) * 0.95) // ~45 deg elevation target

  if (heights === 2) {
    const tmY = clamp(rspSeat.y - 0.35, screenWallY + 0.8, L - 0.8)
    addSpk('TML', 'Top Middle L', 'height', -hX, tmY, ceilZ, [20, 95], [55, 88])
    addSpk('TMR', 'Top Middle R', 'height', hX, tmY, ceilZ, [20, 95], [55, 88])
  } else if (heights >= 4) {
    const tfY = clamp(rspSeat.y - elevOffset, screenWallY + 0.7, rspSeat.y - 0.55)
    const trY = clamp(rspSeat.y + elevOffset, rspSeat.y + 0.55, L - cfg.room.rearBaffleM - 0.45)
    addSpk('TFL', 'Top Front L', 'height', -hX, tfY, ceilZ, [20, 68], [30, 62])
    addSpk('TFR', 'Top Front R', 'height', hX, tfY, ceilZ, [20, 68], [30, 62])
    addSpk('TRL', 'Top Rear L', 'height', -hX, trY, ceilZ, [112, 162], [30, 62])
    addSpk('TRR', 'Top Rear R', 'height', hX, trY, ceilZ, [112, 162], [30, 62])
    if (heights >= 6) {
      addSpk('TML', 'Top Middle L', 'height', -hX, rspSeat.y, ceilZ, [70, 110], [50, 88])
      addSpk('TMR', 'Top Middle R', 'height', hX, rspSeat.y, ceilZ, [70, 110], [50, 88])
    }
  }

  // Subwoofers (1: front corner; 2: front-left + rear-right opposing for modal cancellation; 4: midpoints/corners)
  const subFrontY = cfg.screen.acousticallyTransparent ? Math.max(0.22, screenWallY - 0.22) : screenWallY + 0.35
  const subRearY = L - cfg.room.rearBaffleM - 0.35
  if (cfg.audio.subwoofers === 1) {
    addSpk('SUB1', 'Subwoofer 1', 'sub', -W / 2 + 0.45, subFrontY, 0.26, [0, 180], [-90, 90])
  } else if (cfg.audio.subwoofers === 2) {
    addSpk('SUB1', 'Subwoofer Front L', 'sub', -W / 2 + 0.45, subFrontY, 0.26, [0, 180], [-90, 90])
    addSpk('SUB2', 'Subwoofer Rear R', 'sub', W / 2 - 0.45, subRearY, 0.26, [0, 180], [-90, 90])
  } else {
    addSpk('SUB1', 'Subwoofer Front L', 'sub', -W / 2 + 0.45, subFrontY, 0.26, [0, 180], [-90, 90])
    addSpk('SUB2', 'Subwoofer Front R', 'sub', W / 2 - 0.45, subFrontY, 0.26, [0, 180], [-90, 90])
    addSpk('SUB3', 'Subwoofer Rear L', 'sub', -W / 2 + 0.45, subRearY, 0.26, [0, 180], [-90, 90])
    addSpk('SUB4', 'Subwoofer Rear R', 'sub', W / 2 - 0.45, subRearY, 0.26, [0, 180], [-90, 90])
  }

  // Sabine RT60 Acoustic Analysis
  const wallArea = 2 * (usableLengthM * H + usableWidthM * H)
  const floorArea = usableLengthM * usableWidthM
  const ceilArea = floorArea
  const alphaWall = cfg.room.acousticPack === 'studio-pro' ? 0.44 : cfg.room.acousticPack === 'balanced' ? 0.26 : 0.08
  const alphaFloor = cfg.room.acousticPack === 'minimal' ? 0.14 : 0.36
  const alphaCeil = cfg.room.acousticPack === 'studio-pro' ? 0.48 : cfg.room.acousticPack === 'balanced' ? 0.24 : 0.08
  const seatsAbsorption = seats.length * 0.45
  const totalSabins = wallArea * alphaWall + floorArea * alphaFloor + ceilArea * alphaCeil + seatsAbsorption
  const rt60Sec = Number(((0.161 * volumeM3) / Math.max(4, totalSabins)).toFixed(2))

  let rt60Rating: RoomAnalysis['rt60Rating'] = 'reference'
  if (rt60Sec >= 0.22 && rt60Sec <= 0.42) rt60Rating = 'reference'
  else if (rt60Sec > 0.42 && rt60Sec <= 0.62) rt60Rating = 'good'
  else if (rt60Sec > 0.62) rt60Rating = 'live'
  else rt60Rating = 'dead'

  const schroederHz = Math.round(2000 * Math.sqrt(rt60Sec / Math.max(10, volumeM3)))
  const axialModesHz = {
    length: [1, 2, 3].map((n) => Math.round((n * SPEED_OF_SOUND) / (2 * usableLengthM))),
    width: [1, 2, 3].map((n) => Math.round((n * SPEED_OF_SOUND) / (2 * usableWidthM))),
    height: [1, 2].map((n) => Math.round((n * SPEED_OF_SOUND) / (2 * H))),
  }

  // Itemized Hardware lookup (needed for real SPL headroom, WaveForming & electrical load physics)
  const avr = AVRS.find((a) => a.id === cfg.hardware.avrId) ?? AVRS[0]
  const suite = SPEAKER_SUITES.find((s) => s.id === cfg.hardware.speakerSuiteId) ?? SPEAKER_SUITES[0]
  const sub = SUBWOOFERS.find((s) => s.id === cfg.hardware.subwooferId) ?? SUBWOOFERS[0]
  const seatTier = SEATING_TIERS.find((s) => s.id === cfg.hardware.seatingTierId) ?? SEATING_TIERS[0]

  // Real CEDIA RP22 Max Peak SPL (Inverse-Square Law at Reference Seat)
  const centerDistM = Math.max(1.5, Math.hypot(rspSeat.x, rspSeat.y - lcrY, rspSeat.z - lcrZ))
  const ampGainDb = 10 * Math.log10(Math.max(25, avr.wattsPerCh))
  const distLossDb = 20 * Math.log10(centerDistM)
  const boundaryGainDb = 3.0 // half-space baffle/wall loading
  const lcrPeakSplDb = Number((suite.sensitivityDb + ampGainDb - distLossDb + boundaryGainDb).toFixed(1))
  const lcrHeadroomDb = Number((lcrPeakSplDb - 105).toFixed(1))

  // Combined Multi-Subwoofer LFE Peak SPL (RP22 L3 = 115 dB, L4 = 118 dB)
  const baseSubSpl1m = sub.maxSpl1mDb ?? 116
  const multiSubCouplingDb = cfg.audio.subwoofers === 4 ? 9.5 : cfg.audio.subwoofers === 2 ? 5.2 : 0
  const roomCabinGainDb = clamp(6.5 - volumeM3 * 0.04, 1.8, 6.2)
  const lfePeakSplDb = Number((baseSubSpl1m + multiSubCouplingDb - distLossDb + roomCabinGainDb).toFixed(1))

  // Trinnov WaveForming / Dirac ART Active Modal Cancellation
  const waveFormingActive = cfg.audio.subwoofers === 4 && (avr.id === 'trinnov-alt16' || avr.id === 'anthem-avm70')
  const seatVarianceDb = Number(
    (waveFormingActive
      ? 0.7
      : cfg.audio.subwoofers === 4
        ? 1.4
        : cfg.audio.subwoofers === 2
          ? cfg.room.acousticPack === 'studio-pro'
            ? 2.1
            : 2.9
          : cfg.room.acousticPack === 'studio-pro'
            ? 5.2
            : 7.4
    ).toFixed(1),
  )

  // Richard Bolt Area Room Proportion Acoustic Check (W/H vs L/H)
  const wh = Number((usableWidthM / H).toFixed(2))
  const lh = Number((usableLengthM / H).toFixed(2))
  const inBoltArea = wh >= 1.15 && wh <= 2.35 && lh >= 1.45 && lh <= 3.1 && Math.abs(wh - lh) >= 0.22 && Math.abs(wh - 1) >= 0.15
  const boltRatio = {
    wh,
    lh,
    inBoltArea,
    verdict: inBoltArea
      ? 'Inside Bolt Golden Area — minimal modal stacking'
      : Math.abs(wh - lh) < 0.22
        ? 'Near-square room ratio — multi-sub EQ strongly advised'
        : 'Outside Bolt ratio — corner bass traps + DSP recommended',
  }

  // Real 60-bin Low-Frequency Room Modal Response Curve (20 Hz – 250 Hz)
  const modeList = [...axialModesHz.length, ...axialModesHz.width, ...axialModesHz.height]
  const rawDamping = cfg.room.acousticPack === 'studio-pro' ? 0.58 : cfg.room.acousticPack === 'balanced' ? 0.76 : 1.0
  const activeCancellation = waveFormingActive ? 0.1 : cfg.audio.subwoofers === 4 ? 0.22 : cfg.audio.subwoofers === 2 ? 0.42 : 0.88
  const freqCurve: RoomAnalysis['freqCurve'] = []
  for (let i = 0; i < 60; i++) {
    const hz = Math.round(20 * Math.pow(250 / 20, i / 59))
    let modalSum = 0
    for (let m = 0; m < modeList.length; m++) {
      const f0 = modeList[m]
      const bw = Math.max(4, f0 * 0.085)
      const dist = (hz - f0) / bw
      const polarity = m % 3 === 1 ? -0.82 : 1.0
      modalSum += (polarity * 6.8) / (1 + dist * dist)
    }
    // Natural sub roll-off below driver extension
    const rollOff = hz < sub.lowHz ? -12 * ((sub.lowHz - hz) / Math.max(4, sub.lowHz)) : 0
    const rawDb = Number(clamp(modalSum * rawDamping + rollOff, -14, 12).toFixed(1))
    const treatedDb = Number(clamp(modalSum * rawDamping * activeCancellation + rollOff * 0.45, -6, 5).toFixed(1))
    freqCurve.push({ hz, rawDb, treatedDb })
  }

  // Real Projector Mount Pole, Vertical Lens Shift % & Head-Clearance Beam Check
  const maxShiftPct = projector.maxVShiftPct ?? 70
  const mountDropCm = projector.isUst ? 0 : Math.round(clamp((H - (screenTopM + 0.12)) * 100, 15, 65))
  const projLensZM = projector.isUst
    ? Math.max(0.36, cfg.screen.bottomHeightM - 0.22)
    : H - mountDropCm / 100
  const verticalShiftPct = projector.isUst
    ? 0
    : Math.round((Math.abs(projLensZM - screenCenterZM) / Math.max(0.6, screenHeightM)) * 100)
  const shiftOk = projector.isUst ? true : verticalShiftPct <= maxShiftPct

  // Check if rear row seated head (ear + 14 cm) interrupts lower ray of projector beam
  const lastRowSeat = seats[seats.length - 1] ?? rspSeat
  const projZPos = screenWallY + throwDistM
  const rayFrac = clamp((projZPos - lastRowSeat.y) / Math.max(0.5, throwDistM), 0.05, 0.95)
  const lowerBeamAtRearM = projLensZM + (cfg.screen.bottomHeightM - projLensZM) * rayFrac
  const rearHeadTopM = lastRowSeat.z + 0.14
  const headClearanceCm = projector.isUst ? 95 : Math.round((lowerBeamAtRearM - rearHeadTopM) * 100)
  const beamClear = headClearanceCm >= 12
  const optics = { mountDropCm, verticalShiftPct, maxShiftPct, shiftOk, headClearanceCm, beamClear }

  // Real Electrical Load, Thermal Dissipation (BTU/hr) & Silent HVAC Sizing
  const projWatts = projector.wattsDraw ?? 310
  const avrWatts = Math.round(avr.wattsPerCh * (bed + heights) * 0.34 + 120)
  const subWatts = Math.round(sub.rmsWatts * cfg.audio.subwoofers * 0.42)
  const lightingWatts = cfg.room.starlightCeiling ? 180 : 110
  const peakWatts = projWatts + avrWatts + subWatts + lightingWatts
  const equipmentBtu = Math.round(peakWatts * 3.412)
  const occupantBtu = seats.length * 400
  const roomEnvelopeBtu = Math.round(floorArea * 215)
  const btuPerHour = equipmentBtu + occupantBtu + roomEnvelopeBtu
  const recommendedAcTons = Number((Math.ceil((btuPerHour / 12000) * 2) / 2).toFixed(1))
  const circuits16A = Math.max(2, Math.ceil((peakWatts * 1.25) / 2800))
  const noiseFloorNc = cfg.room.acousticPack === 'studio-pro' ? 20 : cfg.room.acousticPack === 'balanced' ? 25 : 30
  const facilities = { peakWatts, btuPerHour, recommendedAcTons, circuits16A, noiseFloorNc }

  // Bass uniformity across seats (multi-sub + WaveForming cancels standing waves)
  const bassUniformityScore = clamp(
    (waveFormingActive ? 98 : cfg.audio.subwoofers === 4 ? 95 : cfg.audio.subwoofers === 2 ? 84 : 62) +
      (cfg.room.acousticPack === 'studio-pro' ? 3 : cfg.room.acousticPack === 'balanced' ? 0 : -8),
    42,
    99,
  )

  // Warnings & actionable diagnostics
  const warnings: RoomAnalysis['warnings'] = []
  if (screenTopM > H - 0.14) {
    warnings.push({
      id: 'screen-ceiling',
      severity: 'error',
      title: 'Screen exceeds ceiling clearance',
      detail: `Top edge (${formatLength(screenTopM, cfg.units)}) is too close to ceiling (${formatLength(H, cfg.units)}).`,
      fixAction: 'optimize',
    })
  }
  if (screenWidthM > W - (cfg.screen.acousticallyTransparent ? 0.35 : 0.9)) {
    warnings.push({
      id: 'screen-width',
      severity: 'error',
      title: 'Screen too wide for front wall',
      detail: cfg.screen.acousticallyTransparent
        ? 'Needs at least 14 in margin for acoustic framing.'
        : 'Left & Right speakers need room beside a solid screen — or enable Sound-Through AT Screen.',
      fixAction: 'optimize',
    })
  }
  const blockedSeat = seats.find((s) => !s.sightlineOk)
  if (blockedSeat) {
    warnings.push({
      id: 'sightline',
      severity: 'warn',
      title: `Row ${blockedSeat.row + 1} sightline obstructed`,
      detail: `Increase riser step height by ${Math.abs(blockedSeat.sightlineClearanceCm) + 6} cm so rear viewers clear front heads cleanly.`,
      fixAction: 'fix-riser',
    })
  }
  if (throwFit === 'too-short' || throwFit === 'too-long') {
    warnings.push({
      id: 'throw',
      severity: 'warn',
      title: throwFit === 'too-short' ? 'Projector throw ratio too tight' : 'Projector exceeds max throw',
      detail: `Needs ${throwRatioRequired}:1 throw, while ${projector.brand} ${projector.model} supports ${projector.minThrow}–${projector.maxThrow}:1.`,
      fixAction: 'optimize',
    })
  }
  if (cfg.room.ambientLight === 'living' && !cfg.screen.alrMaterial) {
    warnings.push({
      id: 'alr',
      severity: 'info',
      title: 'Ambient Light Rejecting (ALR) screen recommended',
      detail: 'Living rooms with daylight lose black-level contrast on standard matte-white screens.',
      fixAction: 'enable-alr',
    })
  }
  if (rt60Rating === 'live') {
    warnings.push({
      id: 'rt60',
      severity: 'warn',
      title: `Room is acoustically live (${rt60Sec}s RT60)`,
      detail: 'Add acoustic slat panels and corner bass traps to hit the 0.25–0.42s cinema clarity window.',
      fixAction: 'fix-acoustics',
    })
  }

  // CEDIA RP22 Level & Composite Score
  const spkPassRatio = speakers.filter((s) => s.inSpec).length / Math.max(1, speakers.length)
  const seatPassRatio = seats.filter((s) => s.rating === 'reference' || s.rating === 'optimal').length / Math.max(1, seats.length)
  let rp22Score = Math.round(
    spkPassRatio * 30 +
      seatPassRatio * 25 +
      (brightnessRating === 'hdr-reference' ? 15 : brightnessRating === 'cinema-ideal' ? 12 : 6) +
      (rt60Rating === 'reference' ? 15 : rt60Rating === 'good' ? 10 : 4) +
      (bassUniformityScore / 100) * 15,
  )
  if (warnings.some((w) => w.severity === 'error')) rp22Score = Math.min(rp22Score, 68)
  rp22Score = clamp(rp22Score, 35, 99)

  let rp22Level: 1 | 2 | 3 | 4 = 1
  let rp22Title = 'Level 1 · Basic Media Room'
  if (rp22Score >= 90 && cfg.audio.subwoofers >= 2 && heights >= 4 && cfg.room.acousticPack === 'studio-pro') {
    rp22Level = 4
    rp22Title = 'Level 4 · Reference Mastering Cinema'
  } else if (rp22Score >= 80 && heights >= 4) {
    rp22Level = 3
    rp22Title = 'Level 3 · High-Performance Cinema'
  } else if (rp22Score >= 68) {
    rp22Level = 2
    rp22Title = 'Level 2 · Enhanced Dedicated Theater'
  }

  // Detailed CEDIA RP22 Sub-Score Breakdown for Live Lab Dashboard
  const rp22Breakdown: RoomAnalysis['rp22Breakdown'] = [
    {
      label: 'LCR Reference SPL',
      score: clamp(Math.round(((lcrPeakSplDb - 95) / 14) * 100), 30, 100),
      status: lcrPeakSplDb >= 105 ? 'pass' : lcrPeakSplDb >= 101 ? 'warn' : 'fail',
      value: `${lcrPeakSplDb} dB`,
    },
    {
      label: 'LFE Bass Headroom',
      score: clamp(Math.round(((lfePeakSplDb - 105) / 14) * 100), 30, 100),
      status: lfePeakSplDb >= 115 ? 'pass' : lfePeakSplDb >= 111 ? 'warn' : 'fail',
      value: `${lfePeakSplDb} dB`,
    },
    {
      label: 'Seat-to-Seat Bass',
      score: bassUniformityScore,
      status: seatVarianceDb <= 2.2 ? 'pass' : seatVarianceDb <= 3.5 ? 'warn' : 'fail',
      value: `±${seatVarianceDb} dB`,
    },
    {
      label: 'Room Decay RT60',
      score: rt60Rating === 'reference' ? 98 : rt60Rating === 'good' ? 76 : 45,
      status: rt60Rating === 'reference' ? 'pass' : rt60Rating === 'good' ? 'warn' : 'fail',
      value: `${rt60Sec}s`,
    },
    {
      label: 'HDR Photometry',
      score: brightnessRating === 'hdr-reference' ? 96 : brightnessRating === 'cinema-ideal' ? 82 : 52,
      status: brightnessRating === 'hdr-reference' || brightnessRating === 'cinema-ideal' ? 'pass' : 'warn',
      value: `${hdrNits} nits`,
    },
    {
      label: 'Sightlines & Optics',
      score: !blockedSeat && beamClear && shiftOk ? 98 : 62,
      status: !blockedSeat && beamClear && shiftOk ? 'pass' : 'warn',
      value: !blockedSeat ? `${rspSeat.fovDeg}° FOV` : 'Riser low',
    },
  ]

  // Itemized Bill of Materials (INR) — reuse avr, suite, sub, seatTier computed above

  const extraBedPairs = Math.max(0, (bed - 5) / 2)
  const heightPairs = heights / 2
  const speakerTotal =
    suite.base51PriceInr + extraBedPairs * suite.perExtraPairInr + heightPairs * suite.perHeightPairInr

  const screenUnitPrice = Math.round(
    (cfg.screen.diagonalIn * 1150 +
      (cfg.screen.acousticallyTransparent ? 75000 : 0) +
      (cfg.screen.alrMaterial ? 68000 : 0) +
      (cfg.screen.curvedScreen ? 85000 : 0)) /
      1000,
  ) * 1000

  const acousticAreaPrice =
    cfg.room.acousticPack === 'studio-pro'
      ? Math.round((wallArea * 4600) / 1000) * 1000
      : cfg.room.acousticPack === 'balanced'
        ? Math.round((wallArea * 2400) / 1000) * 1000
        : 45000

  const bom: RoomAnalysis['bom'] = [
    {
      category: 'Projection',
      brand: projector.brand,
      model: projector.model,
      qty: 1,
      unitInr: projector.priceInr,
      totalInr: projector.priceInr,
      spec: `${projector.lumens.toLocaleString()} lm · ${projector.resolution}`,
    },
    {
      category: 'Projection Screen',
      brand: cfg.screen.alrMaterial ? 'Elite / Screen Innovations' : 'Stewart / Grandview',
      model: `${cfg.screen.diagonalIn}″ ${cfg.screen.aspect} ${cfg.screen.acousticallyTransparent ? 'Micro-Perf AT' : cfg.screen.alrMaterial ? 'ALR CineGrey' : 'Studio Matte'}`,
      qty: 1,
      unitInr: screenUnitPrice,
      totalInr: screenUnitPrice,
      spec: `Gain ${cfg.screen.gain.toFixed(2)} · ${footLamberts} fL (${hdrNits} nits)`,
    },
    {
      category: 'AV Processing & Power',
      brand: avr.brand,
      model: avr.model,
      qty: 1,
      unitInr: avr.priceInr,
      totalInr: avr.priceInr,
      spec: `${avr.wattsPerCh}W/ch · ${avr.roomEq}`,
    },
    {
      category: `Dolby Atmos ${cfg.audio.layout}`,
      brand: suite.brand,
      model: suite.model,
      qty: bed + heights,
      unitInr: Math.round(speakerTotal / Math.max(1, bed + heights)),
      totalInr: speakerTotal,
      spec: `${bed} bed + ${heights} overhead · ${suite.sensitivityDb} dB`,
    },
    {
      category: 'Low-Frequency Bass',
      brand: sub.brand,
      model: sub.model,
      qty: cfg.audio.subwoofers,
      unitInr: sub.priceInr,
      totalInr: sub.priceInr * cfg.audio.subwoofers,
      spec: `${sub.rmsWatts}W RMS · ${sub.lowHz}Hz ext · ${bassUniformityScore}% uniform`,
    },
    {
      category: 'Acoustic Architecture',
      brand: 'Noir Acoustic Lab',
      model:
        cfg.room.acousticPack === 'studio-pro'
          ? 'Walnut Slats + Corner Bass Traps + Cloud'
          : cfg.room.acousticPack === 'balanced'
            ? 'First-Reflection Panels + Carpet'
            : 'Essential Absorption Kit',
      qty: 1,
      unitInr: acousticAreaPrice,
      totalInr: acousticAreaPrice,
      spec: `Target RT60 ${rt60Sec}s (${rt60Rating})`,
    },
    {
      category: 'Cinema Seating',
      brand: seatTier.brand,
      model: seatTier.model,
      qty: seats.length,
      unitInr: seatTier.pricePerSeatInr,
      totalInr: seatTier.pricePerSeatInr * seats.length,
      spec: `${seats.length} seats · ${rowCount} row${rowCount > 1 ? 's' : ''} · ${seatTier.material}`,
    },
  ]

  if (cfg.screen.anamorphicLens && cfg.screen.aspect === '2.35:1' && !projector.isUst) {
    bom.push({
      category: 'Anamorphic Optics',
      brand: 'Panamorph',
      model: 'Alpha / Paladin 1.33× CinemaScope Lens',
      qty: 1,
      unitInr: 425000,
      totalInr: 425000,
      spec: '+28% native HDR lumens & full 4K vertical resolution',
    })
  }
  if (cfg.hardware.automationLutron) {
    bom.push({
      category: 'Lighting & Control',
      brand: 'Lutron / Control4',
      model: 'RA2 Dimming Scenes + One-Touch Showtime',
      qty: 1,
      unitInr: 135000,
      totalInr: 135000,
      spec: cfg.room.starlightCeiling ? 'Includes fiber-optic starlight dimmer' : 'Warm cove scene automation',
    })
  }
  if (cfg.hardware.calibrationIsf) {
    bom.push({
      category: 'ISF & Dirac Calibration',
      brand: 'Atelier Engineering',
      model: 'On-Site Acoustic + 3D LUT Color Calibration',
      qty: 1,
      unitInr: 65000,
      totalInr: 65000,
      spec: 'RP22 verification report + pan-India install',
    })
  }

  const totalInr = bom.reduce((sum, item) => sum + item.totalInr, 0)

  return {
    usableLengthM,
    usableWidthM,
    volumeM3,
    screenWidthM,
    screenHeightM,
    screenAreaSqFt,
    screenTopM,
    screenCenterZM,
    screenWallYM: screenWallY,
    seats,
    rspSeat,
    speakers,
    throwDistM,
    throwRatioRequired,
    throwFit,
    calibratedLumens,
    footLamberts,
    hdrNits,
    brightnessRating,
    rt60Sec,
    rt60Rating,
    schroederHz,
    axialModesHz,
    bassUniformityScore,
    lcrPeakSplDb,
    lcrHeadroomDb,
    lfePeakSplDb,
    seatVarianceDb,
    waveFormingActive,
    boltRatio,
    freqCurve,
    optics,
    facilities,
    rp22Breakdown,
    rp22Level,
    rp22Title,
    rp22Score,
    warnings,
    bom,
    totalInr,
  }
}

/**
 * One-click CEDIA RP22 + THX optical & acoustic auto-optimizer.
 * Solves ideal screen diagonal for 40° THX FOV, proper riser height,
 * AT baffle depth, balanced acoustics, and multi-sub uniformity.
 */
export function autoOptimizeConfig(cfg: CinemaConfig): CinemaConfig {
  const next: CinemaConfig = structuredClone(cfg)
  const usableL = next.room.lengthM - (next.screen.acousticallyTransparent ? 0.45 : 0) - next.room.rearBaffleM
  const idealFrontDist =
    next.seating.rows > 1
      ? clamp(usableL - (next.seating.rows - 1) * next.seating.rowPitchM - 0.85, 2.65, 3.6)
      : clamp(usableL * 0.62, 2.6, 4.1)
  next.seating.frontRowDistM = Number(idealFrontDist.toFixed(2))

  // Target 44° THX CinemaScope/multi-row FOV at front row so Row 2 stays >31° SMPTE
  const targetHalfFovRad = ((next.seating.rows > 1 ? 22.5 : 20.5) * Math.PI) / 180
  const aspectVal = next.screen.aspect === '2.35:1' ? 2.35 : 16 / 9
  const maxWidthByWall = next.room.widthM - (next.screen.acousticallyTransparent ? 0.55 : 1.05)
  const maxHeightByCeil = next.room.heightM - Math.max(next.screen.bottomHeightM, 0.74) - 0.22
  const maxWidthByCeil = maxHeightByCeil * aspectVal
  const idealWidth = Math.min(2 * idealFrontDist * Math.tan(targetHalfFovRad), maxWidthByWall, maxWidthByCeil)
  const idealHeight = idealWidth / aspectVal
  const idealDiagIn = Math.round(Math.hypot(idealWidth, idealHeight) / 0.0254 / 5) * 5
  next.screen.diagonalIn = clamp(idealDiagIn, 95, 175)

  // Exact geometric sightline solver for multi-row risers
  if (next.seating.rows > 1) {
    next.screen.bottomHeightM = Math.max(next.screen.bottomHeightM, 0.76)
    const d1 = next.seating.frontRowDistM
    const p = next.seating.rowPitchM
    const ear = next.seating.earHeightM
    const bot = next.screen.bottomHeightM
    // Solve rayZ(row2 -> screenBottom) at row1 >= (ear + 0.13 + 0.06 clearance)
    const headClear = ear + 0.19
    const neededRiser = ((headClear - bot) * (d1 + p)) / d1 + bot - ear
    next.seating.riserHeightM = Number(clamp(Math.ceil(neededRiser * 50) / 50, 0.24, 0.48).toFixed(2))
  }
  if (next.screen.acousticallyTransparent && next.room.frontBaffleM < 0.4) {
    next.room.frontBaffleM = 0.45
  }
  if (next.room.ambientLight === 'living') {
    next.screen.alrMaterial = true
  }
  if (next.room.acousticPack === 'minimal') {
    next.room.acousticPack = 'studio-pro'
  }
  if (next.audio.subwoofers < 2 && next.room.lengthM >= 5.0) {
    next.audio.subwoofers = 2
  }
  const screenH = (next.screen.diagonalIn * 0.0254) / Math.sqrt(aspectVal * aspectVal + 1)
  next.audio.lcrHeightM = Number((next.screen.bottomHeightM + screenH * 0.5).toFixed(2))
  return next
}

export { M_TO_FT }
