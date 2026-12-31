import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { LEATHER_PALETTES, PROJECTORS, ROOM_FINISH_PALETTES } from '../engine/catalog'
import { createCinemaTextureSet, type MaterialTextureSet } from '../engine/proceduralTextures'
import type { CinemaConfig, LightingMood, RoomAnalysis, ScreenScene, ViewMode } from '../engine/types'

interface CinemaViewport3DProps {
  config: CinemaConfig
  analysis: RoomAnalysis
  viewMode: ViewMode
  lightingMood: LightingMood
  dimmerPct: number
  screenScene: ScreenScene
  showHeatmap: boolean
  showSightlines: boolean
  showAtmosRays: boolean
  cutaway: boolean
  selectedSeatId: string
  activeSpeakerId: string | null
  onSelectSeat: (seatId: string) => void
}

/**
 * Film-grade animated 2.35:1 / 16:9 CinemaScope projection canvas.
 * In Showtime & Lounge moods: renders a rich deep-space planetary eclipse with atmospheric
 * corona, slow orbital drift, anamorphic optical streak, and subtle 35mm cinema grading.
 * In Studio mode: renders a crisp reference THX/CEDIA optical calibration screen.
 */
function paintCinemaScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  mood: LightingMood,
  sceneId: ScreenScene,
  aspect: string,
  diagInches: number,
  fovDeg: number,
) {
  ctx.clearRect(0, 0, w, h)

  if (sceneId === 'thx-grid' || (mood === 'studio' && sceneId === 'eclipse')) {
    // Crisp reference architectural optical framing pattern
    const bg = ctx.createLinearGradient(0, 0, w, h)
    bg.addColorStop(0, '#0a0c12')
    bg.addColorStop(0.5, '#111622')
    bg.addColorStop(1, '#1a1510')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)

    // Subtle geometric optical grid
    ctx.strokeStyle = 'rgba(212, 175, 106, 0.11)'
    ctx.lineWidth = 1
    const cols = 12
    const rows = 6
    for (let i = 1; i < cols; i++) {
      ctx.beginPath()
      ctx.moveTo((w / cols) * i, 18)
      ctx.lineTo((w / cols) * i, h - 18)
      ctx.stroke()
    }
    for (let j = 1; j < rows; j++) {
      ctx.beginPath()
      ctx.moveTo(18, (h / rows) * j)
      ctx.lineTo(w - 18, (h / rows) * j)
      ctx.stroke()
    }

    // Center focus reticle circles
    const cx = w / 2
    const cy = h / 2
    ctx.strokeStyle = 'rgba(232, 205, 150, 0.32)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(cx, cy, h * 0.28, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(cx, cy, h * 0.12, 0, Math.PI * 2)
    ctx.stroke()

    // Corner framing brackets
    ctx.strokeStyle = 'rgba(232, 205, 150, 0.65)'
    ctx.lineWidth = 2.5
    const pad = 26
    const len = 34
    for (const [sx, sy, dx, dy] of [
      [pad, pad, 1, 1],
      [w - pad, pad, -1, 1],
      [pad, h - pad, 1, -1],
      [w - pad, h - pad, -1, -1],
    ]) {
      ctx.beginPath()
      ctx.moveTo(sx + dx * len, sy)
      ctx.lineTo(sx, sy)
      ctx.lineTo(sx, sy + dy * len)
      ctx.stroke()
    }

    // Subtle SMPTE luminance calibration chips at bottom
    const swatches = ['#f5f4f0', '#d4af6a', '#6ea4d8', '#4ec994', '#c96f55', '#5a5f70', '#1e2028']
    const swW = 28
    const totalW = swatches.length * (swW + 4)
    swatches.forEach((col, i) => {
      ctx.fillStyle = col
      ctx.fillRect(cx - totalW / 2 + i * (swW + 4), h - 42, swW, 6)
    })

    ctx.fillStyle = 'rgba(245, 244, 240, 0.92)'
    ctx.font = '500 28px "Cormorant Garamond", Georgia, serif'
    ctx.textAlign = 'center'
    ctx.fillText('NOIR  CINEMA  ATELIER', cx, cy - 6)

    ctx.fillStyle = 'rgba(212, 175, 106, 0.85)'
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif'
    ctx.fillText(`${diagInches}"  ·  ${aspect} REFERENCE PROJECTION  ·  ${fovDeg}° HORIZONTAL FOV`, cx, cy + 20)
    return
  }

  // Scene 2: Cyberpunk Neon Noir (vivid HDR color gamut & dark rain speculars)
  if (sceneId === 'neon-noir') {
    const bg = ctx.createLinearGradient(0, 0, 0, h)
    bg.addColorStop(0, '#070916')
    bg.addColorStop(0.52, '#131128')
    bg.addColorStop(0.75, '#1d1424')
    bg.addColorStop(1, '#08070f')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)

    // Distant futuristic megastructure skyline
    for (let i = 0; i < 28; i++) {
      const bx = (i / 28) * w
      const bw = w / 26
      const bh = h * (0.22 + ((Math.sin(i * 4.7) * 0.5 + 0.5) * 0.36))
      ctx.fillStyle = i % 3 === 0 ? '#0d1122' : '#090b16'
      ctx.fillRect(bx, h * 0.72 - bh, bw - 3, bh)
      // Neon accent vertical strips
      const pulse = 0.55 + 0.45 * Math.sin(t * 1.8 + i)
      ctx.fillStyle = i % 2 === 0 ? `rgba(66, 214, 232, ${(0.55 * pulse).toFixed(2)})` : `rgba(244, 152, 72, ${(0.6 * pulse).toFixed(2)})`
      ctx.fillRect(bx + bw * 0.35, h * 0.72 - bh + 12, 2.5, bh * 0.65)
    }

    // Wet neon street reflection plane
    const refGrad = ctx.createLinearGradient(0, h * 0.72, 0, h)
    refGrad.addColorStop(0, 'rgba(244, 152, 72, 0.28)')
    refGrad.addColorStop(0.5, 'rgba(66, 214, 232, 0.14)')
    refGrad.addColorStop(1, 'rgba(4, 5, 10, 0.92)')
    ctx.fillStyle = refGrad
    ctx.fillRect(0, h * 0.72, w, h * 0.28)

    // Sweeping light trail across horizon
    const lx = ((t * 140) % (w + 300)) - 150
    const trail = ctx.createLinearGradient(lx - 140, h * 0.71, lx + 40, h * 0.71)
    trail.addColorStop(0, 'rgba(255, 100, 80, 0)')
    trail.addColorStop(0.8, 'rgba(255, 195, 120, 0.9)')
    trail.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.fillStyle = trail
    ctx.fillRect(0, h * 0.71, w, 3)
    return
  }

  // Scene 3: Alpine Golden Hour (High-APL bright HDR specular luminance test)
  if (sceneId === 'alpine-hdr') {
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#182742')
    sky.addColorStop(0.42, '#5a434c')
    sky.addColorStop(0.66, '#d98e54')
    sky.addColorStop(0.82, '#f5d29c')
    sky.addColorStop(1, '#1a1514')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)

    const sunX = w * (0.64 + 0.04 * Math.sin(t * 0.25))
    const sunY = h * 0.62
    const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, w * 0.36)
    glow.addColorStop(0, 'rgba(255, 252, 236, 0.98)')
    glow.addColorStop(0.25, 'rgba(255, 212, 138, 0.65)')
    glow.addColorStop(1, 'rgba(255, 180, 90, 0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)

    // Layered alpine mountain silhouettes
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath()
      ctx.moveTo(0, h)
      const base = h * (0.66 + layer * 0.08)
      for (let x = 0; x <= w; x += 18) {
        const nx = x / w
        const peak =
          Math.sin(nx * Math.PI * (2.6 + layer * 1.4) + layer * 1.7) * (h * (0.14 - layer * 0.03)) +
          Math.cos(nx * Math.PI * (7.2 + layer * 2.1)) * (h * 0.03)
        ctx.lineTo(x, base - Math.abs(peak))
      }
      ctx.lineTo(w, h)
      ctx.closePath()
      ctx.fillStyle = layer === 0 ? 'rgba(38, 34, 48, 0.72)' : layer === 1 ? 'rgba(22, 20, 28, 0.86)' : 'rgba(10, 10, 14, 0.96)'
      ctx.fill()
    }
    return
  }

  // Scene 1 (default): Photorealistic Deep-Space CinemaScope Eclipse Film Frame
  const sky = ctx.createRadialGradient(w * 0.56, h * 0.48, 18, w * 0.5, h * 0.5, w * 0.72)
  if (mood === 'showtime') {
    sky.addColorStop(0, '#2c1d13')
    sky.addColorStop(0.28, '#171522')
    sky.addColorStop(0.65, '#090b14')
    sky.addColorStop(1, '#040508')
  } else {
    sky.addColorStop(0, '#251a12')
    sky.addColorStop(0.32, '#14131d')
    sky.addColorStop(0.7, '#0a0b11')
    sky.addColorStop(1, '#050608')
  }
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  // Deep starfield
  for (let i = 0; i < 95; i++) {
    const sx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * w
    const sy = ((Math.sin(i * 78.233) * 24634.6345) % 1 + 1) % 1 * h
    const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.4 + i * 2.1))
    const r = i % 7 === 0 ? 1.5 : 0.85
    ctx.fillStyle = `rgba(255, 246, 228, ${(twinkle * 0.7).toFixed(2)})`
    ctx.beginPath()
    ctx.arc(sx, sy, r, 0, Math.PI * 2)
    ctx.fill()
  }

  // Slow orbital solar corona behind planet limb
  const drift = Math.sin(t * 0.22) * w * 0.035
  const sunX = w * 0.58 + drift
  const sunY = h * 0.44
  const corona = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, w * 0.34)
  corona.addColorStop(0, 'rgba(255, 245, 215, 0.96)')
  corona.addColorStop(0.14, 'rgba(245, 198, 122, 0.78)')
  corona.addColorStop(0.34, 'rgba(196, 114, 54, 0.34)')
  corona.addColorStop(0.65, 'rgba(72, 92, 148, 0.12)')
  corona.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = corona
  ctx.fillRect(0, 0, w, h)

  // Sweeping planetary curvature (cinematic IMAX / Interstellar atmosphere limb)
  const planetX = w * 0.47 - drift * 0.4
  const planetY = h * 1.52
  const planetR = h * 1.24

  // Atmospheric rim glow
  ctx.save()
  ctx.beginPath()
  ctx.arc(planetX, planetY, planetR + 12, 0, Math.PI * 2)
  const rimGrad = ctx.createRadialGradient(sunX, sunY, 20, sunX, sunY, w * 0.48)
  rimGrad.addColorStop(0, 'rgba(255, 236, 188, 0.95)')
  rimGrad.addColorStop(0.35, 'rgba(224, 158, 76, 0.58)')
  rimGrad.addColorStop(0.7, 'rgba(78, 118, 185, 0.22)')
  rimGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.strokeStyle = rimGrad
  ctx.lineWidth = 10
  ctx.stroke()
  ctx.restore()

  // Dark silhouetted planet sphere
  ctx.beginPath()
  ctx.arc(planetX, planetY, planetR, 0, Math.PI * 2)
  const pGrad = ctx.createRadialGradient(sunX, sunY, 30, planetX, planetY - planetR * 0.3, planetR)
  pGrad.addColorStop(0, '#1c1816')
  pGrad.addColorStop(0.3, '#0a0b10')
  pGrad.addColorStop(1, '#040407')
  ctx.fillStyle = pGrad
  ctx.fill()

  // Anamorphic horizontal lens flare streak
  const streak = ctx.createLinearGradient(sunX - w * 0.45, sunY, sunX + w * 0.45, sunY)
  streak.addColorStop(0, 'rgba(255, 220, 155, 0)')
  streak.addColorStop(0.35, 'rgba(130, 175, 245, 0.16)')
  streak.addColorStop(0.5, 'rgba(255, 244, 212, 0.85)')
  streak.addColorStop(0.65, 'rgba(232, 185, 112, 0.22)')
  streak.addColorStop(1, 'rgba(255, 220, 155, 0)')
  ctx.fillStyle = streak
  ctx.fillRect(0, sunY - 1.5, w, 3)

  // Subtle warm cinema vignette
  const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.65)
  vig.addColorStop(0, 'rgba(0,0,0,0)')
  vig.addColorStop(1, 'rgba(0,0,0,0.48)')
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, w, h)
}

/**
 * Generates a soft feathered architectural proscenium backlight halo texture
 * so the CinemaScope frame casts a smooth warm LED wash onto the acoustic baffle wall.
 */
function createScreenHaloTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, 512, 256)
  ctx.save()
  ctx.filter = 'blur(26px)'
  ctx.fillStyle = 'rgba(242, 198, 120, 0.78)'
  ctx.fillRect(46, 36, 420, 184)
  ctx.restore()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/**
 * Generates a soft volumetric wall-sconce light wash texture (up + down warm cone).
 */
function createSconceGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, 128, 256)

  // Upper warm wash cone
  const up = ctx.createRadialGradient(64, 122, 4, 64, 68, 72)
  up.addColorStop(0, 'rgba(255, 224, 166, 0.85)')
  up.addColorStop(0.38, 'rgba(226, 174, 96, 0.32)')
  up.addColorStop(1, 'rgba(212, 155, 72, 0)')
  ctx.fillStyle = up
  ctx.fillRect(0, 0, 128, 128)

  // Lower warm wash cone
  const down = ctx.createRadialGradient(64, 134, 4, 64, 188, 72)
  down.addColorStop(0, 'rgba(255, 224, 166, 0.78)')
  down.addColorStop(0.38, 'rgba(226, 174, 96, 0.28)')
  down.addColorStop(1, 'rgba(212, 155, 72, 0)')
  ctx.fillStyle = down
  ctx.fillRect(0, 128, 128, 128)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

/**
 * Low-frequency standing-wave acoustic heatmap across floor plane.
 */
function createBassHeatmapTexture(subCount: 1 | 2 | 4): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 160
  c.height = 200
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(c.width, c.height)
  for (let y = 0; y < c.height; y++) {
    const ny = y / c.height
    for (let x = 0; x < c.width; x++) {
      const nx = x / c.width
      let pressure = 0
      if (subCount === 1) {
        const m1 = Math.cos(Math.PI * ny)
        const m2 = Math.cos(Math.PI * nx) * 0.65
        pressure = 0.5 + 0.5 * Math.abs(m1 * 0.7 + m2 * 0.3)
      } else if (subCount === 2) {
        const m2 = Math.cos(2 * Math.PI * ny) * 0.22
        const m1 = Math.cos(2 * Math.PI * nx) * 0.15
        pressure = 0.78 + m2 + m1
      } else {
        const ripple = Math.cos(4 * Math.PI * ny) * 0.055 + Math.cos(4 * Math.PI * nx) * 0.045
        pressure = 0.91 + ripple
      }
      const p = Math.max(0, Math.min(1, pressure))
      const idx = (y * c.width + x) * 4
      if (p < 0.48) {
        img.data[idx] = 228
        img.data[idx + 1] = 74
        img.data[idx + 2] = 74
        img.data[idx + 3] = 140
      } else if (p < 0.74) {
        img.data[idx] = 224
        img.data[idx + 1] = 172
        img.data[idx + 2] = 82
        img.data[idx + 3] = 118
      } else {
        img.data[idx] = 68
        img.data[idx + 1] = 204
        img.data[idx + 2] = 152
        img.data[idx + 3] = 112
      }
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(c)
  tex.needsUpdate = true
  return tex
}

function disposeObjectTree(root: THREE.Object3D, protectedTextures: Set<THREE.Texture>) {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).geometry) {
      ;(obj as THREE.Mesh).geometry.dispose()
    }
    const mat = (obj as THREE.Mesh).material
    if (mat) {
      const mats = Array.isArray(mat) ? mat : [mat]
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial
        if (std.map && !protectedTextures.has(std.map)) std.map.dispose()
        if (std.bumpMap && !protectedTextures.has(std.bumpMap)) std.bumpMap.dispose()
        m.dispose()
      }
    }
  })
}

export default function CinemaViewport3D({
  config,
  analysis,
  viewMode,
  lightingMood,
  dimmerPct,
  screenScene,
  showHeatmap,
  showSightlines,
  showAtmosRays,
  cutaway,
  selectedSeatId,
  activeSpeakerId,
  onSelectSeat,
}: CinemaViewport3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const stateRef = useRef({
    renderer: null as THREE.WebGLRenderer | null,
    scene: null as THREE.Scene | null,
    camera: null as THREE.PerspectiveCamera | null,
    controls: null as OrbitControls | null,
    roomGroup: null as THREE.Group | null,
    screenCanvas: null as HTMLCanvasElement | null,
    screenTexture: null as THREE.CanvasTexture | null,
    sconceGlowTex: null as THREE.CanvasTexture | null,
    screenHaloTex: null as THREE.CanvasTexture | null,
    textureSet: null as MaterialTextureSet | null,
    textureKey: '',
    speakerMeshes: new Map<string, { mesh: THREE.Object3D; ring: THREE.Mesh }>(),
    seatHitMeshes: [] as Array<{ mesh: THREE.Object3D; seatId: string }>,
    starPoints: null as THREE.Points | null,
    targetCamPos: new THREE.Vector3(4.8, 3.45, 7.8),
    targetLookAt: new THREE.Vector3(-0.15, 1.25, 2.8),
    transitioning: false,
    lightingMood: 'lounge' as LightingMood,
    screenScene: 'eclipse' as ScreenScene,
    aspect: '2.35:1',
    diagInches: 130,
    fovDeg: 44,
    activeSpeakerId: null as string | null,
  })

  stateRef.current.lightingMood = lightingMood
  stateRef.current.screenScene = screenScene
  stateRef.current.aspect = config.screen.aspect
  stateRef.current.diagInches = config.screen.diagonalIn
  stateRef.current.fovDeg = analysis.rspSeat.fovDeg
  stateRef.current.activeSpeakerId = activeSpeakerId

  // Initialize Three.js WebGL stage + PMREM RoomEnvironment once
  useEffect(() => {
    const el = hostRef.current
    if (!el) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#060609')
    scene.fog = new THREE.FogExp2('#060609', 0.022)

    const camera = new THREE.PerspectiveCamera(44, el.clientWidth / Math.max(1, el.clientHeight), 0.1, 65)
    camera.position.set(4.8, 3.45, 7.8)

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(el.clientWidth, el.clientHeight)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.18
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    el.appendChild(renderer.domElement)

    // Physical IBL environment map so brushed brass, lenses, and leather gleam realistically
    const pmrem = new THREE.PMREMGenerator(renderer)
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04)
    scene.environment = envRT.texture
    scene.environmentIntensity = 0.34
    pmrem.dispose()

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.065
    controls.maxDistance = 16
    controls.minDistance = 1.2
    controls.maxPolarAngle = Math.PI * 0.51
    controls.addEventListener('start', () => {
      stateRef.current.transitioning = false
    })

    const roomGroup = new THREE.Group()
    scene.add(roomGroup)

    // High-res 1024x436 cinema projection surface
    const screenCanvas = document.createElement('canvas')
    screenCanvas.width = 1024
    screenCanvas.height = 436
    const screenTexture = new THREE.CanvasTexture(screenCanvas)
    screenTexture.colorSpace = THREE.SRGBColorSpace
    screenTexture.anisotropy = 8

    const sconceGlowTex = createSconceGlowTexture()
    const screenHaloTex = createScreenHaloTexture()

    stateRef.current.renderer = renderer
    stateRef.current.scene = scene
    stateRef.current.camera = camera
    stateRef.current.controls = controls
    stateRef.current.roomGroup = roomGroup
    stateRef.current.screenCanvas = screenCanvas
    stateRef.current.screenTexture = screenTexture
    stateRef.current.sconceGlowTex = sconceGlowTex
    stateRef.current.screenHaloTex = screenHaloTex

    // Click any 3D recliner to glide into its exact eye-level POV
    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    let downX = 0
    let downY = 0
    const onDown = (e: PointerEvent) => {
      downX = e.clientX
      downY = e.clientY
    }
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObjects(
        stateRef.current.seatHitMeshes.map((s) => s.mesh),
        true,
      )
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object
        while (obj) {
          const found = stateRef.current.seatHitMeshes.find((s) => s.mesh === obj)
          if (found) {
            onSelectSeat(found.seatId)
            return
          }
          obj = obj.parent
        }
      }
    }
    renderer.domElement.addEventListener('pointerdown', onDown)
    renderer.domElement.addEventListener('pointerup', onUp)

    const onResize = () => {
      if (!el) return
      camera.aspect = el.clientWidth / Math.max(1, el.clientHeight)
      camera.updateProjectionMatrix()
      renderer.setSize(el.clientWidth, el.clientHeight)
    }
    const ro = new ResizeObserver(onResize)
    ro.observe(el)

    let raf = 0
    let frame = 0
    const clock = new THREE.Clock()
    const animate = () => {
      raf = requestAnimationFrame(animate)
      const t = clock.getElapsedTime()
      frame++

      // Repaint high-res cinema projection smoothly every 2nd frame
      if (frame % 2 === 0 || frame < 4) {
        const sctx = screenCanvas.getContext('2d')
        if (sctx) {
          paintCinemaScreen(
            sctx,
            screenCanvas.width,
            screenCanvas.height,
            t,
            stateRef.current.lightingMood,
            stateRef.current.screenScene,
            stateRef.current.aspect,
            stateRef.current.diagInches,
            stateRef.current.fovDeg,
          )
          screenTexture.needsUpdate = true
        }
      }

      // Subtle starlight shimmer
      if (stateRef.current.starPoints) {
        const sm = stateRef.current.starPoints.material as THREE.PointsMaterial
        const baseOp = stateRef.current.lightingMood === 'showtime' ? 0.92 : stateRef.current.lightingMood === 'lounge' ? 0.68 : 0.28
        sm.opacity = baseOp * (0.88 + 0.12 * Math.sin(t * 2.1))
      }

      // Smooth cinematic camera glide
      if (stateRef.current.transitioning) {
        camera.position.lerp(stateRef.current.targetCamPos, 0.085)
        controls.target.lerp(stateRef.current.targetLookAt, 0.085)
        if (
          camera.position.distanceTo(stateRef.current.targetCamPos) < 0.015 &&
          controls.target.distanceTo(stateRef.current.targetLookAt) < 0.015
        ) {
          stateRef.current.transitioning = false
        }
      }

      // Active spatial speaker pulse ring
      const activeId = stateRef.current.activeSpeakerId
      stateRef.current.speakerMeshes.forEach(({ ring }, id) => {
        if (id === activeId) {
          ring.visible = true
          const pulse = 1 + 1.15 * ((t * 2.2) % 1)
          ring.scale.setScalar(pulse)
          const mat = ring.material as THREE.MeshBasicMaterial
          mat.opacity = 1 - ((t * 2.2) % 1)
        } else {
          ring.visible = false
        }
      })

      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      renderer.domElement.removeEventListener('pointerdown', onDown)
      renderer.domElement.removeEventListener('pointerup', onUp)
      controls.dispose()
      screenTexture.dispose()
      sconceGlowTex.dispose()
      screenHaloTex.dispose()
      stateRef.current.textureSet?.dispose()
      envRT.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [onSelectSeat])

  // Rebuild luxury architectural theater geometry on state changes
  useEffect(() => {
    const { roomGroup, screenTexture, sconceGlowTex, screenHaloTex, scene } = stateRef.current
    if (!roomGroup || !screenTexture || !sconceGlowTex || !screenHaloTex || !scene) return

    const pal = ROOM_FINISH_PALETTES[config.room.finish]
    const leatherTone = config.seating.leatherTone ?? 'espresso'
    const leatherHex = LEATHER_PALETTES[leatherTone]?.hex ?? pal.seatHex
    const texKey = `${config.room.finish}:${leatherTone}`

    // Cache procedural PBR textures per finish + leather combination
    if (stateRef.current.textureKey !== texKey || !stateRef.current.textureSet) {
      stateRef.current.textureSet?.dispose()
      stateRef.current.textureSet = createCinemaTextureSet({ ...pal, seatHex: leatherHex })
      stateRef.current.textureKey = texKey
    }
    const tex = stateRef.current.textureSet!
    const protectedTex = new Set<THREE.Texture>([
      screenTexture,
      sconceGlowTex,
      screenHaloTex,
      tex.woodColor,
      tex.woodBump,
      tex.carpetColor,
      tex.carpetBump,
      tex.leatherColor,
      tex.leatherBump,
      tex.acousticColor,
      tex.acousticBump,
    ])

    // Dispose old room tree cleanly
    disposeObjectTree(roomGroup, protectedTex)
    while (roomGroup.children.length > 0) roomGroup.remove(roomGroup.children[0])
    stateRef.current.speakerMeshes.clear()
    stateRef.current.seatHitMeshes = []
    stateRef.current.starPoints = null

    const L = config.room.lengthM
    const W = config.room.widthM
    const H = config.room.heightM
    const isShowtime = lightingMood === 'showtime'
    const isStudio = lightingMood === 'studio'
    const isLounge = lightingMood === 'lounge'

    // Adjust environment intensity per lighting mood
    scene.environmentIntensity = isShowtime ? 0.14 : isLounge ? 0.36 : 0.62

    // =========================================================================
    // 1. ARCHITECTURAL THREE-POINT + COVE + SCREEN BOUNCE LIGHTING
    // =========================================================================
    const hemi = new THREE.HemisphereLight(
      isStudio ? '#f6efe4' : isLounge ? '#ffdca8' : '#262b42',
      '#0c0b0e',
      isStudio ? 0.92 : isLounge ? 0.42 : 0.16,
    )
    roomGroup.add(hemi)

    const key = new THREE.DirectionalLight(
      isStudio ? '#fff4e3' : '#ffdfb2',
      isStudio ? 1.15 : isLounge ? 0.55 : 0.12,
    )
    key.position.set(W * 0.72, H * 1.55, L * 0.38)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.bias = -0.0006
    roomGroup.add(key)

    // Warm architectural perimeter cove + sconce point lights scaled by motorized dimmer
    const dimScale = Math.max(0.08, dimmerPct / 100)
    const covePower = (isShowtime ? 0.32 : isLounge ? 1.65 : 1.05) * dimScale
    for (const side of [-1, 1]) {
      for (const frac of [0.28, 0.68]) {
        const pl = new THREE.PointLight('#f2be72', covePower, 5.2, 1.75)
        pl.position.set(side * (W / 2 - 0.32), H * 0.72, L * frac)
        roomGroup.add(pl)
      }
    }

    // Dynamic CinemaScope screen light bounce illuminating headrests & walnut walls
    const screenBounce = new THREE.PointLight(
      isStudio ? '#b8d0ee' : '#f4b96e',
      isShowtime ? 2.25 : isLounge ? 1.45 : 0.65,
      7.2,
      1.55,
    )
    screenBounce.position.set(0, analysis.screenCenterZM, analysis.screenWallYM + 0.58)
    roomGroup.add(screenBounce)

    // =========================================================================
    // 2. PBR ARCHITECTURAL MATERIALS
    // =========================================================================
    const carpetMat = new THREE.MeshStandardMaterial({
      map: tex.carpetColor,
      bumpMap: tex.carpetBump,
      bumpScale: 0.018,
      roughness: 0.94,
      metalness: 0.02,
    })

    const wallFabricMat = new THREE.MeshStandardMaterial({
      map: tex.acousticColor,
      bumpMap: tex.acousticBump,
      bumpScale: 0.012,
      roughness: 0.88,
      metalness: 0.04,
    })

    const walnutMat = new THREE.MeshStandardMaterial({
      map: tex.woodColor,
      bumpMap: tex.woodBump,
      bumpScale: 0.015,
      roughness: 0.44,
      metalness: 0.08,
    })

    const brassMat = new THREE.MeshStandardMaterial({
      color: '#dfc07c',
      roughness: 0.24,
      metalness: 0.9,
    })

    const ledStripMat = new THREE.MeshStandardMaterial({
      color: '#ffe5b4',
      emissive: '#f5c26b',
      emissiveIntensity: isShowtime ? 0.55 : isLounge ? 1.85 : 1.1,
      roughness: 0.2,
    })

    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#17181f',
      roughness: 0.34,
      metalness: 0.72,
    })

    // =========================================================================
    // 3. ARCHITECTURAL SHELL: CARPET FLOOR, STAGE PLINTH & ACOUSTIC WALL BAYS
    // =========================================================================
    // Subtle dark architectural exhibition plinth underneath room
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.42, 0.12, L + 0.42),
      new THREE.MeshStandardMaterial({ color: '#0c0c10', roughness: 0.6, metalness: 0.25 }),
    )
    plinth.position.set(0, -0.1, L / 2)
    roomGroup.add(plinth)

    // Plush bouclé cinema carpet floor
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.08, L), carpetMat)
    floor.position.set(0, -0.04, L / 2)
    floor.receiveShadow = true
    roomGroup.add(floor)

    // Subtle brass floor perimeter baseboard trim along left & front
    const leftBase = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.06, L), brassMat)
    leftBase.position.set(-W / 2 + 0.014, 0.03, L / 2)
    roomGroup.add(leftBase)

    // Front wall & Acoustically Transparent Baffle Wall
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, H, 0.12), wallFabricMat)
    frontWall.position.set(0, H / 2, -0.06)
    frontWall.receiveShadow = true
    roomGroup.add(frontWall)

    if (config.room.frontBaffleM > 0.05) {
      const baffleMat = new THREE.MeshStandardMaterial({
        map: tex.acousticColor,
        roughness: 0.92,
        transparent: config.screen.acousticallyTransparent,
        opacity: config.screen.acousticallyTransparent ? 0.56 : 0.96,
      })
      const baffle = new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, H - 0.02, config.room.frontBaffleM), baffleMat)
      baffle.position.set(0, H / 2, config.room.frontBaffleM / 2)
      roomGroup.add(baffle)
    }

    // Sleek Proscenium Stage Step in front of screen with recessed warm LED under-glow
    const stageH = 0.14
    const stageD = 0.62
    const stageMesh = new THREE.Mesh(
      new RoundedBoxGeometry(W - 0.14, stageH, stageD, 3, 0.015),
      new THREE.MeshStandardMaterial({ color: '#111116', roughness: 0.72, metalness: 0.15 }),
    )
    stageMesh.position.set(0, stageH / 2, analysis.screenWallYM + stageD / 2)
    stageMesh.receiveShadow = true
    roomGroup.add(stageMesh)

    const stageLed = new THREE.Mesh(new THREE.BoxGeometry(W - 0.36, 0.014, 0.016), ledStripMat)
    stageLed.position.set(0, 0.018, analysis.screenWallYM + stageD + 0.004)
    roomGroup.add(stageLed)

    // Left Wall + Architectural Acoustic Bays (Walnut Slats + Framed Fabric Panels + Brass Sconces)
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, H, L), wallFabricMat)
    leftWall.position.set(-W / 2 - 0.06, H / 2, L / 2)
    leftWall.receiveShadow = true
    roomGroup.add(leftWall)

    const encloseRoom = !cutaway || viewMode === 'seat' || viewMode === 'loft' || isShowtime
    const wallSides = encloseRoom ? [-1, 1] : [-1]

    const bayStart = analysis.screenWallYM + 0.55
    const bayEnd = L - 0.45
    const usableLen = Math.max(1.8, bayEnd - bayStart)
    const bayCount = Math.max(2, Math.min(4, Math.round(usableLen / 1.45)))
    const bayLen = usableLen / bayCount

    const sconceGlowMat = new THREE.MeshBasicMaterial({
      map: sconceGlowTex,
      transparent: true,
      opacity: isShowtime ? 0.22 : isLounge ? 0.72 : 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })

    for (const side of wallSides) {
      const innerX = side * (W / 2 - 0.01)

      // Upper recessed LED cove moulding along wall
      const coveTrim = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, L - 0.12), darkMetalMat)
      coveTrim.position.set(side * (W / 2 - 0.05), H - 0.12, L / 2)
      roomGroup.add(coveTrim)

      const coveLed = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, L - 0.28), ledStripMat)
      coveLed.position.set(side * (W / 2 - 0.065), H - 0.075, L / 2)
      roomGroup.add(coveLed)

      // Alternating fluted walnut slat bays + framed acoustic panels + brass sconces
      for (let b = 0; b < bayCount; b++) {
        const z0 = bayStart + b * bayLen
        const zCenter = z0 + bayLen / 2

        // Brushed brass pilaster divider + architectural cylinder wall sconce
        const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.045, H - 0.24, 0.055), walnutMat)
        pilaster.position.set(side * (W / 2 - 0.024), H * 0.48, z0)
        roomGroup.add(pilaster)

        const sconceBody = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.32, 18), brassMat)
        sconceBody.position.set(side * (W / 2 - 0.062), H * 0.62, z0)
        roomGroup.add(sconceBody)

        // Glowing top & bottom sconce lenses
        for (const dy of [-0.165, 0.165]) {
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 16), ledStripMat)
          cap.position.set(side * (W / 2 - 0.062), H * 0.62 + dy, z0)
          roomGroup.add(cap)
        }

        // Volumetric warm up/down sconce light wash plane on wall
        const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.55), sconceGlowMat)
        glowPlane.position.set(side * (W / 2 - 0.025), H * 0.62, z0)
        glowPlane.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2
        roomGroup.add(glowPlane)

        // Inside each bay: either fluted walnut acoustic slats or brass-framed acoustic absorption panel
        const isWoodBay = b % 2 === 0 || config.room.acousticPack === 'minimal'
        if (isWoodBay) {
          const numSlats = Math.max(5, Math.floor((bayLen - 0.18) / 0.085))
          const slatGeo = new THREE.BoxGeometry(0.032, H * 0.78, 0.044)
          for (let s = 0; s < numSlats; s++) {
            const sz = z0 + 0.11 + (s / Math.max(1, numSlats - 1)) * (bayLen - 0.22)
            const slat = new THREE.Mesh(slatGeo, walnutMat)
            slat.position.set(side * (W / 2 - 0.02), H * 0.48, sz)
            slat.castShadow = true
            roomGroup.add(slat)
          }
        } else {
          // Brass-framed acoustic fabric panel
          const panelW = bayLen - 0.22
          const panelH = H * 0.68
          const brassFrame = new THREE.Mesh(new THREE.BoxGeometry(0.028, panelH + 0.032, panelW + 0.032), brassMat)
          brassFrame.position.set(innerX - side * 0.015, H * 0.49, zCenter)
          roomGroup.add(brassFrame)

          const fabricInset = new THREE.Mesh(
            new RoundedBoxGeometry(0.038, panelH, panelW, 2, 0.008),
            new THREE.MeshStandardMaterial({
              map: tex.acousticColor,
              bumpMap: tex.acousticBump,
              bumpScale: 0.022,
              roughness: 0.94,
            }),
          )
          fabricInset.position.set(innerX - side * 0.024, H * 0.49, zCenter)
          roomGroup.add(fabricInset)
        }
      }
    }

    // Right wall, Rear wall & Coffered Tray Ceiling (solid when enclosed)
    if (encloseRoom) {
      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, H, L), wallFabricMat)
      rightWall.position.set(W / 2 + 0.06, H / 2, L / 2)
      rightWall.receiveShadow = true
      roomGroup.add(rightWall)

      const rightBase = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.06, L), brassMat)
      rightBase.position.set(W / 2 - 0.014, 0.03, L / 2)
      roomGroup.add(rightBase)

      const rearWall = new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, H, 0.12), wallFabricMat)
      rearWall.position.set(0, H / 2, L + 0.06)
      roomGroup.add(rearWall)

      // Rear walnut acoustic diffuser wall panels
      const rearSlats = Math.floor((W - 0.6) / 0.11)
      const rearSlatGeo = new THREE.BoxGeometry(0.048, H * 0.74, 0.038)
      for (let i = 0; i < rearSlats; i++) {
        const rx = -W / 2 + 0.34 + (i / Math.max(1, rearSlats - 1)) * (W - 0.68)
        const rs = new THREE.Mesh(rearSlatGeo, walnutMat)
        rs.position.set(rx, H * 0.48, L - 0.02)
        roomGroup.add(rs)
      }

      // Coffered Tray Ceiling with glowing warm perimeter LED recess
      const ceilMat = new THREE.MeshStandardMaterial({ color: pal.ceilingHex, roughness: 0.92 })
      const ceil = new THREE.Mesh(new THREE.BoxGeometry(W + 0.12, 0.1, L + 0.12), ceilMat)
      ceil.position.set(0, H + 0.05, L / 2)
      roomGroup.add(ceil)

      // Recessed floating acoustic ceiling cloud island
      const cloud = new THREE.Mesh(
        new RoundedBoxGeometry(W - 0.75, 0.08, L - 0.95, 2, 0.015),
        new THREE.MeshStandardMaterial({ color: '#0c0c10', roughness: 0.94 }),
      )
      cloud.position.set(0, H - 0.04, L / 2)
      roomGroup.add(cloud)

      // Perimeter ceiling LED strip hugging the acoustic cloud
      const cloudEdge = new THREE.EdgesGeometry(new THREE.BoxGeometry(W - 0.73, 0.012, L - 0.93))
      const cloudGlow = new THREE.LineSegments(
        cloudEdge,
        new THREE.LineBasicMaterial({ color: '#f5c774', transparent: true, opacity: isShowtime ? 0.35 : 0.8 }),
      )
      cloudGlow.position.set(0, H - 0.06, L / 2)
      roomGroup.add(cloudGlow)
    } else {
      // Crisp architectural cutaway brass reference frame
      const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, L))
      const wire = new THREE.LineSegments(
        boxEdges,
        new THREE.LineBasicMaterial({ color: '#d4af6a', transparent: true, opacity: 0.18 }),
      )
      wire.position.set(0, H / 2, L / 2)
      roomGroup.add(wire)
    }

    // =========================================================================
    // 4. TWINKLING FIBER-OPTIC STARLIGHT CEILING
    // =========================================================================
    if (config.room.starlightCeiling) {
      const count = 320
      const positions = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) {
        const sx = Math.sin(i * 12.9898) * 43758.5453
        const sz = Math.sin(i * 78.233) * 43758.5453
        const rx = sx - Math.floor(sx)
        const rz = sz - Math.floor(sz)
        positions[i * 3] = (rx - 0.5) * (W - 0.65)
        positions[i * 3 + 1] = H - 0.085
        positions[i * 3 + 2] = 0.5 + rz * (L - 1.0)
      }
      const starGeo = new THREE.BufferGeometry()
      starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
      const stars = new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({
          color: '#fff4da',
          size: isShowtime ? 0.042 : 0.028,
          transparent: true,
          opacity: isShowtime ? 0.92 : isLounge ? 0.65 : 0.28,
        }),
      )
      roomGroup.add(stars)
      stateRef.current.starPoints = stars
    }

    // =========================================================================
    // 5. ZERO-EDGE VELVET CINEMASCOPE SCREEN + ARCHITECTURAL BACKLIGHT HALO
    // =========================================================================
    const frameW = analysis.screenWidthM + 0.14
    const frameH = analysis.screenHeightM + 0.14

    // Soft feathered warm backlit architectural proscenium halo behind screen frame
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(frameW + 0.56, frameH + 0.52),
      new THREE.MeshBasicMaterial({
        map: screenHaloTex,
        transparent: true,
        opacity: isShowtime ? 0.14 : isLounge ? 0.44 : 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    halo.position.set(0, analysis.screenCenterZM, analysis.screenWallYM + 0.008)
    roomGroup.add(halo)

    // Deep velvet-wrapped beveled screen bezel
    const frame = new THREE.Mesh(
      new RoundedBoxGeometry(frameW, frameH, 0.065, 3, 0.012),
      new THREE.MeshStandardMaterial({ color: '#050507', roughness: 0.98, metalness: 0.04 }),
    )
    frame.position.set(0, analysis.screenCenterZM, analysis.screenWallYM + 0.036)
    roomGroup.add(frame)

    // Micro champagne hairline trim framing the velvet bezel
    const screenTrim = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(frameW + 0.008, frameH + 0.008, 0.066)),
      new THREE.LineBasicMaterial({ color: '#d4af6a', transparent: true, opacity: isShowtime ? 0.14 : 0.45 }),
    )
    screenTrim.position.copy(frame.position)
    roomGroup.add(screenTrim)

    // Active CinemaScope projection canvas (supports Flat or Curved architectural screen)
    let screenGeo: THREE.BufferGeometry
    if (config.screen.curvedScreen) {
      const segs = 28
      const g = new THREE.PlaneGeometry(analysis.screenWidthM, analysis.screenHeightM, segs, 1)
      const pos = g.attributes.position
      const curveDepth = Math.min(0.16, analysis.screenWidthM * 0.045)
      for (let i = 0; i < pos.count; i++) {
        const nx = pos.getX(i) / (analysis.screenWidthM / 2)
        pos.setZ(i, nx * nx * curveDepth)
      }
      g.computeVertexNormals()
      screenGeo = g
    } else {
      screenGeo = new THREE.PlaneGeometry(analysis.screenWidthM, analysis.screenHeightM)
    }
    const screenMesh = new THREE.Mesh(
      screenGeo,
      new THREE.MeshBasicMaterial({ map: screenTexture }),
    )
    screenMesh.position.set(0, analysis.screenCenterZM, analysis.screenWallYM + 0.072)
    roomGroup.add(screenMesh)

    // Architectural Acoustic Sound-Lock Entry Door on configured wall
    const doorW = 0.92
    const doorH = 2.12
    const doorGroup = new THREE.Group()
    const doorPanel = new THREE.Mesh(new RoundedBoxGeometry(doorW, doorH, 0.055, 2, 0.01), walnutMat)
    doorGroup.add(doorPanel)
    const doorFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(doorW + 0.05, doorH + 0.04, 0.06)),
      new THREE.LineBasicMaterial({ color: '#d4af6a', transparent: true, opacity: 0.52 }),
    )
    doorGroup.add(doorFrame)
    const doorHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.36, 12), brassMat)
    doorHandle.position.set(doorW * 0.36, -0.05, 0.045)
    doorGroup.add(doorHandle)
    if (config.room.doorWall === 'left') {
      doorGroup.position.set(-W / 2 + 0.03, doorH / 2, L - 0.82)
      doorGroup.rotation.y = Math.PI / 2
      roomGroup.add(doorGroup)
    } else if (config.room.doorWall === 'right' && encloseRoom) {
      doorGroup.position.set(W / 2 - 0.03, doorH / 2, L - 0.82)
      doorGroup.rotation.y = -Math.PI / 2
      roomGroup.add(doorGroup)
    } else if (config.room.doorWall === 'rear' && encloseRoom) {
      doorGroup.position.set(-W / 2 + 0.78, doorH / 2, L - 0.04)
      doorGroup.rotation.y = Math.PI
      roomGroup.add(doorGroup)
    }

    // =========================================================================
    // 6. FLAGSHIP SCULPTED LASER PROJECTOR + VOLUMETRIC OPTICAL BEAM
    // =========================================================================
    const projSpec = PROJECTORS.find((p) => p.id === config.hardware.projectorId) ?? PROJECTORS[1]
    const projGroup = new THREE.Group()
    let projPos = new THREE.Vector3(0, H - 0.28, analysis.screenWallYM + analysis.throwDistM)

    if (projSpec.isUst) {
      projPos = new THREE.Vector3(0, Math.max(0.38, config.screen.bottomHeightM - 0.22), analysis.screenWallYM + 0.42)
      // Bespoke fluted-walnut floating AV credenza with brass accent band
      const credW = Math.min(W - 0.7, analysis.screenWidthM * 0.82)
      const credH = Math.max(0.24, projPos.y - 0.1)
      const cred = new THREE.Mesh(new RoundedBoxGeometry(credW, credH, 0.52, 3, 0.018), walnutMat)
      cred.position.set(0, credH / 2 + stageH, analysis.screenWallYM + 0.34)
      cred.castShadow = true
      roomGroup.add(cred)

      const credTop = new THREE.Mesh(new THREE.BoxGeometry(credW + 0.02, 0.018, 0.54), darkMetalMat)
      credTop.position.set(0, credH + stageH + 0.008, analysis.screenWallYM + 0.34)
      roomGroup.add(credTop)
    } else {
      // Ceiling telescopic anodized mount rod + ceiling flange
      const rodH = Math.max(0.14, H - projPos.y)
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, rodH, 16), darkMetalMat)
      rod.position.set(projPos.x, projPos.y + rodH / 2, projPos.z)
      roomGroup.add(rod)
    }

    projGroup.position.copy(projPos)
    const projChassis = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.17, 0.46, 4, 0.032), darkMetalMat)
    projGroup.add(projChassis)

    // Brushed gold signature lens ring + deep multi-element glass optics
    const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.009, 14, 32), brassMat)
    lensRing.position.set(0, -0.005, -0.232)
    projGroup.add(lensRing)

    const lensGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.052, 0.03, 24),
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: isStudio ? '#a2c6ff' : '#ffdfa8',
        emissiveIntensity: isShowtime ? 2.6 : 1.4,
        roughness: 0.1,
        metalness: 0.2,
      }),
    )
    lensGlass.rotation.x = Math.PI / 2
    lensGlass.position.set(0, -0.005, -0.222)
    projGroup.add(lensGlass)
    roomGroup.add(projGroup)

    // Soft volumetric light beam cone (only visible in dark Showtime mode so Lounge/Studio stays crisp)
    if (isShowtime) {
      const beamTarget = new THREE.Vector3(0, analysis.screenCenterZM, analysis.screenWallYM + 0.08)
      const beamStart = new THREE.Vector3(projPos.x, projPos.y, projPos.z - 0.24)
      const beamLen = beamStart.distanceTo(beamTarget)
      const beamGeo = new THREE.ConeGeometry(analysis.screenWidthM * 0.42, beamLen, 24, 1, true)
      beamGeo.rotateX(Math.PI / 2)
      const beamMat = new THREE.MeshBasicMaterial({
        color: '#f7d89c',
        transparent: true,
        opacity: 0.032,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
      const beam = new THREE.Mesh(beamGeo, beamMat)
      beam.position.copy(beamStart.clone().lerp(beamTarget, 0.5))
      beam.lookAt(beamTarget)
      roomGroup.add(beam)
    }

    // =========================================================================
    // 7. MULTI-TIER STEPPED RISERS WITH RECESSED WARM LED STEP NOSING
    // =========================================================================
    for (let r = 1; r < config.seating.rows; r++) {
      const rowSeats = analysis.seats.filter((s) => s.row === r)
      if (!rowSeats.length) continue
      const rowY = rowSeats[0].y
      const riserH = r * config.seating.riserHeightM
      const riserStartZ = Math.max(analysis.screenWallYM + 1.4, rowY - config.seating.rowPitchM * 0.56)
      const riserDepth = Math.max(1.2, L - riserStartZ)

      const riserMesh = new THREE.Mesh(
        new RoundedBoxGeometry(W - 0.06, riserH, riserDepth, 2, 0.012),
        carpetMat,
      )
      riserMesh.position.set(0, riserH / 2, riserStartZ + riserDepth / 2)
      riserMesh.receiveShadow = true
      roomGroup.add(riserMesh)

      // Brass lip + warm glowing recessed step nosing
      const brassLip = new THREE.Mesh(new THREE.BoxGeometry(W - 0.12, 0.022, 0.024), brassMat)
      brassLip.position.set(0, riserH - 0.012, riserStartZ - 0.004)
      roomGroup.add(brassLip)

      const nosingLed = new THREE.Mesh(new THREE.BoxGeometry(W - 0.24, 0.012, 0.016), ledStripMat)
      nosingLed.position.set(0, riserH - 0.028, riserStartZ - 0.008)
      roomGroup.add(nosingLed)
    }

    // =========================================================================
    // 8. SCULPTED ITALIAN NAPPA LEATHER CINEMA RECLINERS (ROUNDED + CUPHOLDERS)
    // =========================================================================
    const leatherMat = new THREE.MeshStandardMaterial({
      map: tex.leatherColor,
      bumpMap: tex.leatherBump,
      bumpScale: 0.014,
      roughness: 0.46,
      metalness: 0.08,
    })

    const leatherActiveMat = new THREE.MeshStandardMaterial({
      map: tex.leatherColor,
      bumpMap: tex.leatherBump,
      bumpScale: 0.014,
      color: '#d8b786',
      roughness: 0.38,
      metalness: 0.12,
      emissive: '#a87d38',
      emissiveIntensity: 0.16,
    })

    for (const seat of analysis.seats) {
      const group = new THREE.Group()
      // Optional Curved Stadium Seating: outer seats recess slightly and toe-in toward screen center
      const curveOffsetZ = config.seating.curvedRows ? Math.min(0.24, Math.abs(seat.x) * Math.abs(seat.x) * 0.09) : 0
      group.position.set(seat.x, seat.riserM, seat.y + curveOffsetZ)
      if (config.seating.curvedRows && Math.abs(seat.x) > 0.25) {
        group.rotation.y = Math.atan2(seat.x, Math.max(1.8, seat.y - analysis.screenWallYM)) * 0.42
      }
      const isSelected = seat.id === selectedSeatId
      const mat = isSelected ? leatherActiveMat : leatherMat
      const sw = config.seating.seatWidthM * 0.72

      // Recessed dark steel plinth base
      const plinthBase = new THREE.Mesh(new RoundedBoxGeometry(sw + 0.18, 0.14, 0.68, 2, 0.02), darkMetalMat)
      plinthBase.position.set(0, 0.07, 0.02)
      group.add(plinthBase)

      // Plush contoured seat cushion
      const cushion = new THREE.Mesh(new RoundedBoxGeometry(sw, 0.2, 0.62, 4, 0.055), mat)
      cushion.position.set(0, 0.26, -0.02)
      cushion.castShadow = true
      cushion.receiveShadow = true
      group.add(cushion)

      // Sculpted ergonomic lumbar lower backrest
      const lumbar = new THREE.Mesh(new RoundedBoxGeometry(sw * 0.98, 0.36, 0.19, 4, 0.065), mat)
      lumbar.position.set(0, 0.54, 0.23)
      lumbar.rotation.x = -0.18
      lumbar.castShadow = true
      group.add(lumbar)

      // Upper thoracic backrest cushion
      const upperBack = new THREE.Mesh(new RoundedBoxGeometry(sw * 0.96, 0.34, 0.18, 4, 0.065), mat)
      upperBack.position.set(0, 0.82, 0.29)
      upperBack.rotation.x = -0.14
      upperBack.castShadow = true
      group.add(upperBack)

      // Plush winged headrest bolster
      const head = new THREE.Mesh(new RoundedBoxGeometry(sw * 0.76, 0.19, 0.15, 4, 0.055), mat)
      head.position.set(0, 1.05, 0.28)
      head.rotation.x = 0.08
      head.castShadow = true
      group.add(head)

      // Upholstered rounded wide armrests + recessed illuminated brass cupholders
      for (const s of [-1, 1]) {
        const arm = new THREE.Mesh(new RoundedBoxGeometry(0.145, 0.38, 0.72, 4, 0.048), mat)
        arm.position.set(s * (sw / 2 + 0.072), 0.34, 0.01)
        arm.castShadow = true
        group.add(arm)

        // Recessed brushed-brass cupholder collar on front of armrest
        const cupRim = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 10, 22), brassMat)
        cupRim.rotation.x = Math.PI / 2
        cupRim.position.set(s * (sw / 2 + 0.072), 0.533, -0.23)
        group.add(cupRim)

        const cupWell = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.03, 0.012, 18), darkMetalMat)
        cupWell.position.set(s * (sw / 2 + 0.072), 0.529, -0.23)
        group.add(cupWell)
      }

      // Extended curved padded footrest ottoman
      const foot = new THREE.Mesh(new RoundedBoxGeometry(sw * 0.9, 0.13, 0.32, 4, 0.042), mat)
      foot.position.set(0, 0.18, -0.44)
      foot.rotation.x = 0.32
      foot.castShadow = true
      group.add(foot)

      // Elegant floor halo under Selected / Reference Seat
      if (isSelected || seat.isRsp) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(sw * 0.54, sw * 0.6, 40),
          new THREE.MeshBasicMaterial({
            color: isSelected ? '#e8cd96' : '#4ec994',
            side: THREE.DoubleSide,
            transparent: true,
            opacity: isShowtime ? 0.25 : 0.78,
          }),
        )
        ring.rotation.x = -Math.PI / 2
        ring.position.set(0, 0.014, -0.02)
        group.add(ring)
      }

      roomGroup.add(group)
      stateRef.current.seatHitMeshes.push({ mesh: group, seatId: seat.id })
    }

    // =========================================================================
    // 9. DETAILED DOLBY ATMOS SPEAKERS, HORNS & SUBWOOFERS
    // =========================================================================
    const copperConeMat = new THREE.MeshStandardMaterial({
      color: '#c9934c',
      roughness: 0.32,
      metalness: 0.78,
    })

    for (const spk of analysis.speakers) {
      const isActive = spk.id === activeSpeakerId
      // In open architectural cutaway mode, hide right-wall & rear-wall surround cabinets
      // (unless currently pulsing in spatial audio test) so nothing floats in front of recliners.
      if (!encloseRoom && !isActive) {
        if (spk.role === 'surround' && (spk.x > W * 0.3 || spk.y > L - 0.45)) continue
        if (spk.role === 'height') continue
      }

      const spkGroup = new THREE.Group()
      spkGroup.position.set(spk.x, spk.z, spk.y)

      const accentColor =
        spk.role === 'sub'
          ? '#d4a156'
          : spk.role === 'height'
            ? '#7fa8e8'
            : spk.inSpec
              ? '#e5c78b'
              : '#f06a6a'

      const cabMat = new THREE.MeshStandardMaterial({
        color: '#14151b',
        roughness: 0.34,
        metalness: 0.45,
        emissive: isActive ? accentColor : '#000000',
        emissiveIntensity: isActive ? 0.45 : 0,
      })

      if (spk.role === 'sub') {
        // SVS / Perlisten flagship rounded subwoofer cube + recessed woofer cone
        const cab = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.5, 0.48, 3, 0.03), cabMat)
        cab.castShadow = true
        spkGroup.add(cab)

        const wooferRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.018, 12, 28), darkMetalMat)
        wooferRing.position.set(0, 0, 0.242)
        spkGroup.add(wooferRing)

        const wooferCone = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.15, 0.04, 24), copperConeMat)
        wooferCone.rotation.x = Math.PI / 2
        wooferCone.position.set(0, 0, 0.23)
        spkGroup.add(wooferCone)
      } else if (spk.role === 'height') {
        // Flush architectural in-ceiling Dolby Atmos speaker with micro trim ring
        const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.024, 28), darkMetalMat)
        spkGroup.add(bezel)
        const trim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.006, 10, 28), brassMat)
        trim.rotation.x = Math.PI / 2
        trim.position.y = -0.012
        spkGroup.add(trim)
      } else {
        // Reference cinema monitor / tower with dual metallic drivers & horn tweeter
        const cab = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.44, 0.2, 3, 0.022), cabMat)
        cab.castShadow = true
        spkGroup.add(cab)

        // Face toward RSP center seat
        spkGroup.lookAt(analysis.rspSeat.x, spk.z, analysis.rspSeat.y)

        for (const dy of [-0.1, 0.04]) {
          const driver = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.012, 20), copperConeMat)
          driver.rotation.x = Math.PI / 2
          driver.position.set(0, dy, 0.102)
          spkGroup.add(driver)
        }
        const tweeter = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.014, 18), brassMat)
        tweeter.rotation.x = Math.PI / 2
        tweeter.position.set(0, 0.145, 0.102)
        spkGroup.add(tweeter)
      }

      roomGroup.add(spkGroup)

      // Glowing acoustic wave ring for "Hear Room" spatial HRTF sweep
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.18, 0.25, 36),
        new THREE.MeshBasicMaterial({
          color: accentColor,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
        }),
      )
      ring.position.set(spk.x, spk.z, spk.y)
      if (spk.role === 'height') ring.rotation.x = Math.PI / 2
      else ring.lookAt(analysis.rspSeat.x, spk.z, analysis.rspSeat.y)
      ring.visible = isActive
      roomGroup.add(ring)

      stateRef.current.speakerMeshes.set(spk.id, { mesh: spkGroup, ring })
    }

    // =========================================================================
    // 10. OPTIONAL LOW-FREQUENCY BASS STANDING-WAVE HEATMAP OVERLAY
    // =========================================================================
    if (showHeatmap) {
      const heatTex = createBassHeatmapTexture(config.audio.subwoofers)
      const heatPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(W - 0.14, L - 0.14),
        new THREE.MeshBasicMaterial({ map: heatTex, transparent: true, opacity: 0.52, depthWrite: false }),
      )
      heatPlane.rotation.x = -Math.PI / 2
      heatPlane.position.set(0, 0.028, L / 2)
      roomGroup.add(heatPlane)
    }

    // =========================================================================
    // 11. 3D LASER SIGHTLINE RAYS & THX HORIZONTAL VIEWING CONE OVERLAY
    // =========================================================================
    if (showSightlines) {
      const screenLeft = new THREE.Vector3(-analysis.screenWidthM / 2, analysis.screenCenterZM, analysis.screenWallYM + 0.08)
      const screenRight = new THREE.Vector3(analysis.screenWidthM / 2, analysis.screenCenterZM, analysis.screenWallYM + 0.08)
      const screenBottom = new THREE.Vector3(0, config.screen.bottomHeightM, analysis.screenWallYM + 0.08)
      const screenTop = new THREE.Vector3(0, analysis.screenTopM, analysis.screenWallYM + 0.08)
      const rspEye = new THREE.Vector3(analysis.rspSeat.x, analysis.rspSeat.z, analysis.rspSeat.y)

      // Golden THX horizontal viewing angle fan from RSP
      const fanGeo = new THREE.BufferGeometry().setFromPoints([rspEye, screenLeft, screenRight])
      const fanMesh = new THREE.Mesh(
        fanGeo,
        new THREE.MeshBasicMaterial({
          color: '#e5c78b',
          transparent: true,
          opacity: 0.12,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      )
      roomGroup.add(fanMesh)

      const edgeMat = new THREE.LineBasicMaterial({ color: '#f2d9a0', transparent: true, opacity: 0.78 })
      roomGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([screenLeft, rspEye, screenRight]), edgeMat))

      // Vertical sightline laser rays from center seat of every row (emerald = clear, crimson = obstructed)
      const seenRows = new Set<number>()
      for (const s of analysis.seats) {
        if (seenRows.has(s.row)) continue
        seenRows.add(s.row)
        const eye = new THREE.Vector3(0, s.z, s.y)
        const rayMat = new THREE.LineBasicMaterial({
          color: s.sightlineOk ? '#4ec994' : '#f06a6a',
          transparent: true,
          opacity: 0.85,
        })
        roomGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([eye, screenBottom]), rayMat))
        roomGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([eye, screenTop]), rayMat))
      }
    }

    // =========================================================================
    // 12. 3D DOLBY ATMOS ACOUSTIC DISPERSION RAY CONES
    // =========================================================================
    if (showAtmosRays) {
      const rspTarget = new THREE.Vector3(analysis.rspSeat.x, analysis.rspSeat.z, analysis.rspSeat.y)
      for (const spk of analysis.speakers) {
        if (spk.role === 'sub') continue
        const origin = new THREE.Vector3(spk.x, spk.z, spk.y)
        const dist = origin.distanceTo(rspTarget)
        const coneGeo = new THREE.ConeGeometry(Math.min(0.65, dist * 0.16), dist, 18, 1, true)
        coneGeo.rotateX(Math.PI / 2)
        const coneColor = spk.role === 'height' ? '#7fa8e8' : spk.inSpec ? '#e5c78b' : '#f06a6a'
        const cone = new THREE.Mesh(
          coneGeo,
          new THREE.MeshBasicMaterial({
            color: coneColor,
            transparent: true,
            opacity: 0.085,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        )
        cone.position.copy(origin.clone().lerp(rspTarget, 0.5))
        cone.lookAt(rspTarget)
        roomGroup.add(cone)
      }
    }
  }, [
    config,
    analysis,
    cutaway,
    lightingMood,
    dimmerPct,
    showHeatmap,
    showSightlines,
    showAtmosRays,
    selectedSeatId,
    viewMode,
    activeSpeakerId,
  ])

  // Smooth cinematic camera director for Hero 3/4, Sit-in-Seat POV, and Rear Loft
  useEffect(() => {
    const { controls } = stateRef.current
    if (!controls) return
    const L = config.room.lengthM
    const W = config.room.widthM
    const H = config.room.heightM

    if (viewMode === 'seat') {
      const seat = analysis.seats.find((s) => s.id === selectedSeatId) ?? analysis.rspSeat
      stateRef.current.targetCamPos.set(seat.x, seat.z + 0.04, seat.y - 0.06)
      stateRef.current.targetLookAt.set(0, analysis.screenCenterZM, analysis.screenWallYM + 0.08)
      stateRef.current.transitioning = true
    } else if (viewMode === 'loft') {
      // Dramatic interior rear corner overlooking recliners toward the CinemaScope screen
      stateRef.current.targetCamPos.set(W * 0.38, H * 0.78, L - 0.42)
      stateRef.current.targetLookAt.set(0, analysis.screenCenterZM * 0.92, analysis.screenWallYM + 0.25)
      stateRef.current.transitioning = true
    } else {
      // Flagship architectural hero 3/4 framing showing full room, both recliner rows & CinemaScope screen
      stateRef.current.targetCamPos.set(W * 1.12, H * 1.14, L * 1.32)
      stateRef.current.targetLookAt.set(-0.15, H * 0.4, L * 0.46)
      stateRef.current.transitioning = true
    }
  }, [
    viewMode,
    selectedSeatId,
    config.room.lengthM,
    config.room.widthM,
    config.room.heightM,
    analysis.rspSeat,
    analysis.screenCenterZM,
    analysis.screenWallYM,
    analysis.seats,
  ])

  return <div ref={hostRef} className="atelier-canvas3d" aria-label="Interactive 3D home cinema viewport" />
}
