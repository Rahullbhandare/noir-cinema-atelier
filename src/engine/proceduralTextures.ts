import * as THREE from 'three'

export interface MaterialTextureSet {
  woodColor: THREE.CanvasTexture
  woodBump: THREE.CanvasTexture
  carpetColor: THREE.CanvasTexture
  carpetBump: THREE.CanvasTexture
  leatherColor: THREE.CanvasTexture
  leatherBump: THREE.CanvasTexture
  acousticColor: THREE.CanvasTexture
  acousticBump: THREE.CanvasTexture
  dispose: () => void
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  return [c, ctx]
}

function configureTexture(tex: THREE.CanvasTexture, rx: number, ry: number, isColor: boolean): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(rx, ry)
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

/**
 * Generates high-craft procedural PBR CanvasTextures (albedo + bump)
 * for walnut wood slats, plush bouclé carpet, quilted Italian leather, and woven acoustic fabric.
 */
export function createCinemaTextureSet(palette: {
  slatHex: string
  floorHex: string
  seatHex: string
  wallHex: string
}): MaterialTextureSet {
  // 1. Fluted Walnut / Smoked Oak Wood Grain
  const [wc, wctx] = makeCanvas(256, 512)
  const [wb, wbctx] = makeCanvas(256, 512)
  wctx.fillStyle = palette.slatHex
  wctx.fillRect(0, 0, 256, 512)
  wbctx.fillStyle = '#808080'
  wbctx.fillRect(0, 0, 256, 512)

  for (let x = 0; x < 256; x++) {
    const wave = Math.sin(x * 0.14) * 0.5 + Math.sin(x * 0.41 + 1.3) * 0.3 + Math.cos(x * 0.07) * 0.2
    const shade = wave > 0 ? `rgba(255,228,195,${(wave * 0.09).toFixed(3)})` : `rgba(8,5,3,${(-wave * 0.22).toFixed(3)})`
    wctx.fillStyle = shade
    wctx.fillRect(x, 0, 1, 512)

    const bVal = Math.round(128 + wave * 34)
    wbctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`
    wbctx.fillRect(x, 0, 1, 512)
  }
  // Organic grain streaks
  for (let i = 0; i < 160; i++) {
    const gx = (Math.sin(i * 19.31) * 0.5 + 0.5) * 256
    const gy = (Math.sin(i * 73.17) * 0.5 + 0.5) * 512
    const gh = 60 + ((i * 37) % 140)
    wctx.fillStyle = i % 3 === 0 ? 'rgba(255,220,180,0.06)' : 'rgba(6,4,2,0.16)'
    wctx.fillRect(gx, gy, 1.4, gh)
    wbctx.fillStyle = i % 3 === 0 ? 'rgba(175,175,175,0.22)' : 'rgba(85,85,85,0.25)'
    wbctx.fillRect(gx, gy, 1.4, gh)
  }

  // 2. Plush Acoustic Bouclé Carpet (fine woven cinema flooring)
  const [cc, cctx] = makeCanvas(256, 256)
  const [cb, cbctx] = makeCanvas(256, 256)
  cctx.fillStyle = palette.floorHex
  cctx.fillRect(0, 0, 256, 256)
  cbctx.fillStyle = '#7c7c7c'
  cbctx.fillRect(0, 0, 256, 256)

  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
      const r = n - Math.floor(n)
      const weave = ((x + y) % 4 === 0 ? 0.05 : -0.04) + (r - 0.5) * 0.1
      cctx.fillStyle = weave > 0 ? `rgba(255,255,255,${weave.toFixed(3)})` : `rgba(0,0,0,${(-weave * 1.4).toFixed(3)})`
      cctx.fillRect(x, y, 2, 2)
      const bv = Math.max(40, Math.min(220, Math.round(128 + weave * 240)))
      cbctx.fillStyle = `rgb(${bv},${bv},${bv})`
      cbctx.fillRect(x, y, 2, 2)
    }
  }

  // 3. Full-Grain Quilted Italian Nappa Leather
  const [lc, lctx] = makeCanvas(256, 256)
  const [lb, lbctx] = makeCanvas(256, 256)
  lctx.fillStyle = palette.seatHex
  lctx.fillRect(0, 0, 256, 256)
  lbctx.fillStyle = '#929292'
  lbctx.fillRect(0, 0, 256, 256)

  // Subtle leather pebble grain
  for (let i = 0; i < 2400; i++) {
    const px = ((Math.sin(i * 12.7) * 43758.54) % 1 + 1) % 1 * 256
    const py = ((Math.sin(i * 91.3) * 24634.63) % 1 + 1) % 1 * 256
    lctx.fillStyle = i % 2 === 0 ? 'rgba(255,244,230,0.032)' : 'rgba(0,0,0,0.065)'
    lctx.fillRect(px, py, 2.2, 2.2)
    lbctx.fillStyle = i % 2 === 0 ? 'rgba(170,170,170,0.22)' : 'rgba(95,95,95,0.25)'
    lbctx.fillRect(px, py, 2, 2)
  }
  // Luxury diamond quilt stitch lines
  lctx.strokeStyle = 'rgba(0,0,0,0.24)'
  lctx.lineWidth = 1.5
  lbctx.strokeStyle = '#383838'
  lbctx.lineWidth = 2.4
  const step = 42.666
  for (let o = -256; o < 512; o += step) {
    lctx.beginPath()
    lctx.moveTo(o, 0)
    lctx.lineTo(o + 256, 256)
    lctx.moveTo(o + 256, 0)
    lctx.lineTo(o, 256)
    lctx.stroke()

    lbctx.beginPath()
    lbctx.moveTo(o, 0)
    lbctx.lineTo(o + 256, 256)
    lbctx.moveTo(o + 256, 0)
    lbctx.lineTo(o, 256)
    lbctx.stroke()
  }

  // 4. Micro-Weave Acoustic Wall Fabric
  const [ac, actx] = makeCanvas(128, 128)
  const [ab, abctx] = makeCanvas(128, 128)
  actx.fillStyle = palette.wallHex
  actx.fillRect(0, 0, 128, 128)
  abctx.fillStyle = '#808080'
  abctx.fillRect(0, 0, 128, 128)
  for (let y = 0; y < 128; y += 3) {
    actx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.09)'
    actx.fillRect(0, y, 128, 1.5)
    abctx.fillStyle = y % 6 === 0 ? '#9e9e9e' : '#646464'
    abctx.fillRect(0, y, 128, 1.5)
  }
  for (let x = 0; x < 128; x += 4) {
    actx.fillStyle = 'rgba(0,0,0,0.055)'
    actx.fillRect(x, 0, 1, 128)
    abctx.fillStyle = '#6f6f6f'
    abctx.fillRect(x, 0, 1, 128)
  }

  const woodColor = configureTexture(new THREE.CanvasTexture(wc), 1, 2, true)
  const woodBump = configureTexture(new THREE.CanvasTexture(wb), 1, 2, false)
  const carpetColor = configureTexture(new THREE.CanvasTexture(cc), 5, 7, true)
  const carpetBump = configureTexture(new THREE.CanvasTexture(cb), 5, 7, false)
  const leatherColor = configureTexture(new THREE.CanvasTexture(lc), 1.4, 1.4, true)
  const leatherBump = configureTexture(new THREE.CanvasTexture(lb), 1.4, 1.4, false)
  const acousticColor = configureTexture(new THREE.CanvasTexture(ac), 4, 3, true)
  const acousticBump = configureTexture(new THREE.CanvasTexture(ab), 4, 3, false)

  return {
    woodColor,
    woodBump,
    carpetColor,
    carpetBump,
    leatherColor,
    leatherBump,
    acousticColor,
    acousticBump,
    dispose: () => {
      woodColor.dispose()
      woodBump.dispose()
      carpetColor.dispose()
      carpetBump.dispose()
      leatherColor.dispose()
      leatherBump.dispose()
      acousticColor.dispose()
      acousticBump.dispose()
    },
  }
}
