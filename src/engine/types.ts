export type UnitSystem = 'ft' | 'm'
export type AspectRatio = '16:9' | '2.35:1'
export type AmbientLightMode = 'blackout' | 'dimmed' | 'living'
export type AtmosLayout = '5.1.2' | '5.1.4' | '7.1.4' | '7.2.4' | '9.2.4' | '9.4.6'
export type RoomFinish = 'walnut-noir' | 'charcoal-velvet' | 'travertine-bronze' | 'midnight-slate'
export type AcousticPack = 'minimal' | 'balanced' | 'studio-pro'
export type DoorWall = 'rear' | 'left' | 'right'
export type AisleMode = 'none' | 'center' | 'sides'
export type ViewMode = '3d' | 'seat' | 'loft' | 'plan' | 'section'
export type LightingMood = 'lounge' | 'studio' | 'showtime'
export type LeatherTone = 'espresso' | 'cognac' | 'obsidian' | 'bordeaux' | 'ivory'
export type ScreenScene = 'eclipse' | 'neon-noir' | 'alpine-hdr' | 'thx-grid'
export type ConfigStep = 'room' | 'seating' | 'screen' | 'audio' | 'lab' | 'hardware' | 'blueprint'

export interface CinemaConfig {
  projectName: string
  units: UnitSystem
  room: {
    lengthM: number
    widthM: number
    heightM: number
    frontBaffleM: number
    rearBaffleM: number
    doorWall: DoorWall
    ambientLight: AmbientLightMode
    finish: RoomFinish
    acousticPack: AcousticPack
    starlightCeiling: boolean
  }
  seating: {
    rows: number
    seatsPerRow: number[]
    frontRowDistM: number
    rowPitchM: number
    riserHeightM: number
    aisle: AisleMode
    seatWidthM: number
    earHeightM: number
    rspRow: number
    curvedRows?: boolean
    leatherTone?: LeatherTone
  }
  screen: {
    diagonalIn: number
    aspect: AspectRatio
    bottomHeightM: number
    gain: number
    acousticallyTransparent: boolean
    alrMaterial: boolean
    curvedScreen?: boolean
    anamorphicLens?: boolean
  }
  audio: {
    layout: AtmosLayout
    subwoofers: 1 | 2 | 4
    lcrHeightM: number
  }
  hardware: {
    projectorId: string
    avrId: string
    speakerSuiteId: string
    subwooferId: string
    seatingTierId: string
    automationLutron: boolean
    calibrationIsf: boolean
  }
}

export interface SpeakerNode {
  id: string
  label: string
  role: 'lcr' | 'surround' | 'height' | 'sub'
  x: number // meters from room center (-W/2 .. +W/2)
  y: number // meters from front screen wall (0 .. L)
  z: number // meters from floor (0 .. H)
  azimuthDeg: number // angle from straight ahead at RSP
  elevationDeg: number // elevation from ear level at RSP
  inSpec: boolean
}

export interface SeatPoint {
  id: string
  row: number
  col: number
  x: number
  y: number
  z: number // ear height including riser
  riserM: number
  isRsp: boolean
  fovDeg: number
  sightlineClearanceCm: number
  sightlineOk: boolean
  rating: 'reference' | 'optimal' | 'good' | 'tight'
}

export interface RoomAnalysis {
  usableLengthM: number
  usableWidthM: number
  volumeM3: number
  screenWidthM: number
  screenHeightM: number
  screenAreaSqFt: number
  screenTopM: number
  screenCenterZM: number
  screenWallYM: number
  seats: SeatPoint[]
  rspSeat: SeatPoint
  speakers: SpeakerNode[]
  // Optical / Photometry
  throwDistM: number
  throwRatioRequired: number
  throwFit: 'ok' | 'too-short' | 'too-long' | 'ust'
  calibratedLumens: number
  footLamberts: number
  hdrNits: number
  brightnessRating: 'hdr-reference' | 'cinema-ideal' | 'dim' | 'bright'
  // Acoustics
  rt60Sec: number
  rt60Rating: 'reference' | 'good' | 'live' | 'dead'
  schroederHz: number
  axialModesHz: { length: number[]; width: number[]; height: number[] }
  bassUniformityScore: number // 0..100
  // Advanced Engineering Lab (CEDIA RP22 SPL, WaveForming, Bolt Area, Optics, Electrical/HVAC)
  lcrPeakSplDb: number
  lcrHeadroomDb: number
  lfePeakSplDb: number
  seatVarianceDb: number
  waveFormingActive: boolean
  boltRatio: { wh: number; lh: number; inBoltArea: boolean; verdict: string }
  freqCurve: Array<{ hz: number; rawDb: number; treatedDb: number }>
  optics: {
    mountDropCm: number
    verticalShiftPct: number
    maxShiftPct: number
    shiftOk: boolean
    headClearanceCm: number
    beamClear: boolean
  }
  facilities: {
    peakWatts: number
    btuPerHour: number
    recommendedAcTons: number
    circuits16A: number
    noiseFloorNc: number
  }
  rp22Breakdown: Array<{ label: string; score: number; status: 'pass' | 'warn' | 'fail'; value: string }>
  // CEDIA RP22
  rp22Level: 1 | 2 | 3 | 4
  rp22Title: string
  rp22Score: number // 0..100
  warnings: Array<{ id: string; severity: 'warn' | 'error' | 'info'; title: string; detail: string; fixAction?: string }>
  // BOM
  bom: Array<{ category: string; brand: string; model: string; qty: number; unitInr: number; totalInr: number; spec: string }>
  totalInr: number
}

export interface ProjectorSpec {
  id: string
  brand: string
  model: string
  tier: 'lounge' | 'signature' | 'reference' | 'flagship'
  lumens: number
  calFactor: number
  minThrow: number
  maxThrow: number
  maxVShiftPct?: number
  wattsDraw?: number
  isUst?: boolean
  resolution: string
  contrast: string
  priceInr: number
}

export interface AvrSpec {
  id: string
  brand: string
  model: string
  tier: 'lounge' | 'signature' | 'reference' | 'flagship'
  maxChannels: number
  wattsPerCh: number
  roomEq: string
  priceInr: number
}

export interface SpeakerSuiteSpec {
  id: string
  brand: string
  model: string
  tier: 'lounge' | 'signature' | 'reference' | 'flagship'
  sensitivityDb: number
  inWallCapable: boolean
  base51PriceInr: number
  perExtraPairInr: number
  perHeightPairInr: number
  finishNote: string
}

export interface SubwooferSpec {
  id: string
  brand: string
  model: string
  tier: 'lounge' | 'signature' | 'reference' | 'flagship'
  rmsWatts: number
  lowHz: number
  driverIn: number
  maxSpl1mDb?: number
  priceInr: number
}

export interface SeatingTierSpec {
  id: string
  brand: string
  model: string
  material: string
  pricePerSeatInr: number
}

export interface RoomPreset {
  id: string
  name: string
  tagline: string
  badge: string
  config: CinemaConfig
}
