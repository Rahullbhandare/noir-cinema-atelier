import { describe, expect, it } from 'vitest'
import { ROOM_PRESETS } from './catalog'
import { analyzeCinema, autoOptimizeConfig } from './physics'

describe('Noir Cinema Atelier Physics & CEDIA RP22 Engine', () => {
  it('computes accurate THX viewing FOV, HDR photometry, Sabine RT60, and RP22 Level for Signature Atmos Vault', () => {
    const preset = ROOM_PRESETS[0].config
    const res = analyzeCinema(preset)

    expect(res.seats.length).toBe(7)
    expect(res.rspSeat.fovDeg).toBeGreaterThanOrEqual(36)
    expect(res.rspSeat.fovDeg).toBeLessThanOrEqual(52)
    expect(res.footLamberts).toBeGreaterThan(14)
    expect(res.hdrNits).toBeGreaterThan(45)
    expect(res.rt60Sec).toBeGreaterThan(0.18)
    expect(res.rt60Sec).toBeLessThan(0.55)
    expect(res.rp22Level).toBeGreaterThanOrEqual(3)
    expect(res.speakers.filter((s) => s.role === 'height').length).toBe(4)
    expect(res.speakers.filter((s) => s.role === 'sub').length).toBe(2)
    expect(res.totalInr).toBeGreaterThan(1000000)
  })

  it('detects blocked Row 2 sightline when riser height is 0 and fixes it via autoOptimizeConfig', () => {
    const broken = structuredClone(ROOM_PRESETS[0].config)
    broken.seating.riserHeightM = 0
    broken.screen.bottomHeightM = 0.52

    const before = analyzeCinema(broken)
    expect(before.warnings.some((w) => w.id === 'sightline')).toBe(true)

    const fixed = autoOptimizeConfig(broken)
    const after = analyzeCinema(fixed)
    expect(after.warnings.some((w) => w.id === 'sightline')).toBe(false)
    expect(after.rp22Score).toBeGreaterThanOrEqual(before.rp22Score)
  })

  it('improves bass uniformity significantly from 1 subwoofer to 2 and 4 subwoofers', () => {
    const base = structuredClone(ROOM_PRESETS[0].config)
    base.audio.subwoofers = 1
    const s1 = analyzeCinema(base).bassUniformityScore
    base.audio.subwoofers = 2
    const s2 = analyzeCinema(base).bassUniformityScore
    base.audio.subwoofers = 4
    const s4 = analyzeCinema(base).bassUniformityScore

    expect(s2).toBeGreaterThan(s1)
    expect(s4).toBeGreaterThan(s2)
  })

  it('flags living-room daylight without ALR and handles UST throw geometry cleanly', () => {
    const lounge = structuredClone(ROOM_PRESETS[1].config)
    lounge.room.ambientLight = 'living'
    lounge.screen.alrMaterial = false
    const res = analyzeCinema(lounge)
    expect(res.throwFit).toBe('ust')
    expect(res.warnings.some((w) => w.id === 'alr')).toBe(true)
  })

  it('computes RP22 SPL headroom, Trinnov WaveForming ±0.7 dB variance, 60-bin freq curve, Bolt ratio, optics & HVAC', () => {
    const flagship = structuredClone(ROOM_PRESETS[0].config)
    flagship.audio.subwoofers = 4
    flagship.hardware.avrId = 'trinnov-alt16'
    flagship.hardware.subwooferId = 'perlisten-d15s'
    flagship.screen.anamorphicLens = true

    const res = analyzeCinema(flagship)
    expect(res.waveFormingActive).toBe(true)
    expect(res.seatVarianceDb).toBeLessThanOrEqual(1.0)
    expect(res.lcrPeakSplDb).toBeGreaterThanOrEqual(104)
    expect(res.lfePeakSplDb).toBeGreaterThanOrEqual(118)
    expect(res.freqCurve.length).toBe(60)
    expect(res.boltRatio.wh).toBeGreaterThan(1.0)
    expect(res.optics.mountDropCm).toBeGreaterThan(0)
    expect(res.facilities.peakWatts).toBeGreaterThan(1000)
    expect(res.facilities.recommendedAcTons).toBeGreaterThanOrEqual(1.0)
    expect(res.rp22Breakdown.length).toBe(6)
    expect(res.bom.some((b) => b.category === 'Anamorphic Optics')).toBe(true)
  })
})
