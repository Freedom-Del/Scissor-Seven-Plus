<script setup>
// shortcut: 程序几何仅是概念刀刃，有授权模型时再替换。
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
const props = defineProps({ reduced: Boolean, quality: String, presenting: Boolean })
const holder = ref(null)
const stage = ref(null)
const fullscreen = ref(false)
function updateFullscreen() { fullscreen.value = document.fullscreenElement === stage.value }
async function toggleFullscreen() {
  try {
    if (fullscreen.value) await document.exitFullscreen()
    else await stage.value.requestFullscreen()
  } catch { updateFullscreen() }
}
const canExpand = document.fullscreenEnabled
const status = ref('idle')
const ready = computed(() => status.value === 'ready' || status.value === 'paused')
const failed = computed(() => status.value === 'error')
const exploded = ref(false)
const spreadAmount = ref(0)
const showActive = ref(false)
const showProgress = ref(0)
const showLength = 6
const showPhases = [
  { title: '点亮', end: .8 },
  { title: '碎裂', end: 2 },
  { title: '环绕', end: 3.7 },
  { title: '归刃', end: showLength },
]
const showPhase = ref(0)
const fallbackExploded = ref(false)
let showTime = 0
let lastProgressUpdate = 0
let observer, preloadObserver, renderer, scene, camera, group, grain, fragments = [], frame = 0, resizeObserver, THREE, isDragging = false, lastX = 0, lastY = 0, targetRotation = { x: 0, y: -.3 }, rotation = { x: 0, y: -.3 }
let alive = false
let inView = false
let generation = 0
let initPromise
let modulePromise
let lastTime = 0
function onPointerDown(e) { if (!ready.value) return; isDragging = true; lastX = e.clientX; lastY = e.clientY; holder.value?.setPointerCapture(e.pointerId) }
function onPointerMove(e) { if (!isDragging) return; targetRotation.y += (e.clientX - lastX) * .008; targetRotation.x += (e.clientY - lastY) * .006; targetRotation.x = Math.max(-.8, Math.min(.8, targetRotation.x)); lastX = e.clientX; lastY = e.clientY; wake() }
function onPointerUp() { isDragging = false }
function rotate(direction) { if (!ready.value || showActive.value) return; targetRotation.y += direction * .25; wake() }
function setSpread(value) { cancelShow(); spreadAmount.value = Number(value); exploded.value = spreadAmount.value >= .99; wake() }
function startShow() { if (!ready.value || props.reduced) return; showTime = 0; showProgress.value = 0; showPhase.value = 0; showActive.value = true; wake() }
function cancelShow() { showActive.value = false; showTime = 0; showProgress.value = 0; showPhase.value = 0; wake() }
function spreadAt(time) {
  const [ignite, breakApart, orbit, finish] = showPhases
  if (time <= ignite.end) return 0
  if (time < breakApart.end) return THREE.MathUtils.smoothstep(time, ignite.end, breakApart.end)
  if (time <= orbit.end) return 1
  return 1 - THREE.MathUtils.smoothstep(time, orbit.end, finish.end - .3)
}
function reset() { cancelShow(); targetRotation = { x: 0, y: -.3 }; spreadAmount.value = 0; exploded.value = false; wake() }
function preload() { return modulePromise ||= import('three').catch(error => { modulePromise = null; throw error }) }
function init() {
  if (initPromise || ready.value || failed.value || props.reduced || !alive || !inView) return
  const token = ++generation
  status.value = 'loading'
  initPromise = create(token).finally(() => {
    initPromise = null
    if (status.value === 'idle' && alive && inView && !props.reduced) init()
  })
}
async function create(token) {
  try {
    THREE = await preload()
    if (token !== generation || !alive || props.reduced || !inView || !holder.value) return
    const width = holder.value.clientWidth, height = holder.value.clientHeight
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, props.quality === 'light' ? 1 : props.quality === 'high' ? 2 : innerWidth < 900 ? 1.25 : 1.5)); renderer.setSize(width, height)
    renderer.domElement.addEventListener('webglcontextlost', onContextLost)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.35
    holder.value.appendChild(renderer.domElement)
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(32, width / height, .1, 100); camera.position.set(0, 0, 10.5)
    scene.add(new THREE.AmbientLight(0x8daaff, 1.4))
    const key = new THREE.DirectionalLight(0xe0f6ff, 4); key.position.set(-3, 5, 7); scene.add(key)
    const rim = new THREE.DirectionalLight(0x426eff, 3); rim.position.set(3, -1, -4); scene.add(rim)
    const glint = new THREE.PointLight(0x9fe5ff, 42); glint.position.set(1, 2, 4); scene.add(glint)
    const aura = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uEnergy: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying vec2 vUv; uniform float uTime, uEnergy; void main(){ vec2 p=(vUv-.5)*vec2(1.0,1.3); float r=length(p); float flow=sin(r*22.0-uTime*2.8+sin(p.x*8.0+uTime)*.5)*.5+.5; float halo=(1.0-smoothstep(.08,.66,r))*(.07+flow*(.08+uEnergy*.29)); gl_FragColor=vec4(mix(vec3(.7,.24,.17),vec3(.25,.46,1.0),uEnergy),halo); }'
    }))
    aura.position.z = -1.8; scene.add(aura)
    const orbitGeometry = new THREE.BufferGeometry()
    const orbitSeeds = new Float32Array(192 * 3)
    for (let i = 0; i < orbitSeeds.length; i += 3) {
      orbitSeeds[i] = (i / 3 * .618034) % 1
      orbitSeeds[i + 1] = i % 4
      orbitSeeds[i + 2] = (i * .173205) % 1
    }
    orbitGeometry.setAttribute('position', new THREE.BufferAttribute(orbitSeeds, 3))
    const sparks = new THREE.Points(orbitGeometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { time: { value: 0 }, spread: { value: 0 }, energy: { value: 0 }, widthScale: { value: 1 }, pixelRatio: { value: 1 } },
      vertexShader: `
        uniform float time, spread, energy, widthScale, pixelRatio;
        varying float glow, heat;
        void main() {
          float band = position.y;
          float phase = position.x * 6.283 + time * (1.6 + band * .29) * (mod(band, 2.0) * 2.0 - 1.0);
          float radius = (.95 + band * .22 + position.z * .25) * (1.0 + spread * .69);
          vec2 orbit = vec2(cos(phase) * radius, sin(phase) * radius * .56);
          vec2 turn = vec2(cos(.58 + band * .74), sin(.58 + band * .74));
          vec2 p = vec2(dot(orbit, turn), dot(orbit, vec2(-turn.y, turn.x)));
          vec4 view = modelViewMatrix * vec4(p.x * widthScale, p.y + .15, sin(phase) * .7, 1.0);
          gl_Position = projectionMatrix * view;
          gl_PointSize = (4.0 + position.z * 8.0) * pixelRatio * 10.0 / -view.z;
          glow = energy * (.3 + .7 * pow(.5 + .5 * sin(phase * 2.0 + band), 2.0));
          heat = band / 3.0;
        }
      `,
      fragmentShader: `
        varying float glow, heat;
        void main() {
          vec2 p = gl_PointCoord - .5;
          float d = length(vec2((p.x + p.y) * .65, (p.x - p.y) * 2.5));
          float alpha = 1.0 - smoothstep(.04, .45, d);
          vec3 color = mix(vec3(.36, .68, 1.0), vec3(1.0, .48, .19), heat);
          gl_FragColor = vec4(mix(color, vec3(1.0, .94, .8), alpha * .6), alpha * glow);
        }
      `
    }))
    sparks.frustumCulled = false
    sparks.visible = false
    scene.add(sparks)
    group = new THREE.Group(); scene.add(group)
    const canvas = document.createElement('canvas')
    canvas.width = 512; canvas.height = 1024
    const ctx = canvas.getContext('2d')
    const polish = ctx.createLinearGradient(0, 0, 512, 0)
    for (const [stop, color] of [[0, '#5c86ce'], [.1, '#d7f0ff'], [.32, '#86b9fa'], [.54, '#f3ffff'], [.68, '#a7ddff'], [.9, '#6e9cd8'], [1, '#d6f4ff']]) polish.addColorStop(stop, color)
    ctx.fillStyle = polish; ctx.fillRect(0, 0, 512, 1024)
    let random = 97
    const rand = () => ((random = (random * 1664525 + 1013904223) >>> 0) / 4294967296)
    for (let i = 0; i < 650; i++) {
      const x = rand() * 512, y = rand() * 1024
      ctx.strokeStyle = rand() > .35 ? `rgba(255,255,255,${rand() * .2})` : `rgba(16,42,98,${rand() * .12})`
      ctx.lineWidth = rand() * 1.2 + .2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rand() - .5) * 3, y + 12 + rand() * 170); ctx.stroke()
    }
    for (let i = 0; i < 75; i++) {
      const x = rand() * 512, y = rand() * 1024
      ctx.strokeStyle = `rgba(239,247,255,${.08 + rand() * .2})`
      ctx.lineWidth = .4 + rand() * .7; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 12 + rand() * 58, y - 4 - rand() * 18); ctx.stroke()
    }
    grain = new THREE.CanvasTexture(canvas); grain.colorSpace = THREE.SRGBColorSpace; grain.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    const steel = [0xffffff, 0xc5dcff, 0xe9f6ff, 0x9dc5ff].map(color => new THREE.MeshPhysicalMaterial({ color, map: grain, emissive: 0x244a9a, emissiveIntensity: .85, metalness: .42, roughness: .18, clearcoat: .8, clearcoatRoughness: .08, flatShading: true }))
    const edge = new THREE.MeshStandardMaterial({ color: 0x234d9b, emissive: 0x173b85, emissiveIntensity: .55, metalness: .52, roughness: .22, flatShading: true })
    const dark = new THREE.MeshPhysicalMaterial({ color: 0x0d1931, metalness: .55, roughness: .26, clearcoat: .5 })
    const leftAt = y => y < 3.45 ? -.072 + .01 * (y + .35) / 3.8 : -.062 + .167 * ((y - 3.45) / .7) ** 1.7
    const rightAt = y => y < 3.45 ? .072 + .01 * (y + .35) / 3.8 : .082 + .023 * ((y - 3.45) / .7)
    const cuttingEdge = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 37 }, (_, i) => { const y = .55 + i * .1; return new THREE.Vector3(leftAt(y), y, .03) })), 80, .003, 4, false),
      new THREE.MeshBasicMaterial({ color: 0xd7f8ff })
    ); group.add(cuttingEdge)
    function shard(points, material, z = 0) {
      const x = points.reduce((sum, p) => sum + p[0], 0) / points.length
      const y = points.reduce((sum, p) => sum + p[1], 0) / points.length
      const shape = new THREE.Shape()
      shape.moveTo(points[0][0] - x, points[0][1] - y)
      points.slice(1).forEach(([px, py]) => shape.lineTo(px - x, py - y))
      shape.closePath()
      const uv = {
        generateTopUV: (_geo, vertices, a, b, c) => [a, b, c].map(i => new THREE.Vector2((vertices[i * 3] + x + .1) / .23, (vertices[i * 3 + 1] + y - .55) / 3.6)),
        generateSideWallUV: (_geo, vertices, a, b, c, d) => [a, b, c, d].map(i => new THREE.Vector2((vertices[i * 3] + x + .1) / .23, (vertices[i * 3 + 1] + y - .55) / 3.6))
      }
      const geo = new THREE.ExtrudeGeometry(shape, { depth: .018, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 1, curveSegments: 1, UVGenerator: uv })
      const mesh = new THREE.Mesh(geo, [material, edge])
      mesh.position.set(x, y, z); group.add(mesh)
      fragments.push({ mesh, x, y, z, seed: x * 5 + y * 3 })
    }
    const point = (row, col) => {
      const y = .55 + row * .15 + (row === 0 || row === 23 ? 0 : Math.sin(row * 3.4 + col * 2.1) * .026)
      const left = leftAt(y), right = rightAt(y)
      return [left + (right - left) * col / 4 + (col === 0 || col === 4 ? 0 : Math.sin(row * 2.17 + col * 3.7) * .004), y]
    }
    for (let row = 0; row < 23; row++) {
      for (let col = 0; col < 4; col++) {
        const corners = [point(row, col), point(row, col + 1), point(row + 1, col + 1), point(row + 1, col)]
        const pieces = (row + col) % 3 === 0
          ? [[corners[0], corners[1], corners[2]], [corners[0], corners[2], corners[3]]]
          : [corners]
        for (const piece of pieces) {
          const cx = piece.reduce((sum, p) => sum + p[0], 0) / piece.length
          const cy = piece.reduce((sum, p) => sum + p[1], 0) / piece.length
          shard(piece.map(([px, py]) => [cx + (px - cx) * .965, cy + (py - cy) * .97]), steel[(row * 7 + col * 3) % steel.length], col === 2 ? .005 : 0)
        }
      }
    }
    const tipX = leftAt(4.15), midX = (leftAt(4) + rightAt(4)) / 2
    shard([[leftAt(4), 4], [tipX, 4.15], [midX, 4]], steel[2])
    shard([[midX, 4], [tipX, 4.15], [rightAt(4), 4]], steel[0])
    const base = new THREE.Shape()
    base.moveTo(-.09, -.35); base.lineTo(.09, -.35); base.lineTo(.09, .35); base.lineTo(.05, .5); base.lineTo(.02, .62); base.lineTo(-.03, .5); base.lineTo(-.08, .38); base.closePath()
    const collar = new THREE.Mesh(new THREE.ExtrudeGeometry(base, { depth: .035, bevelEnabled: true, bevelThickness: .008, bevelSize: .006, bevelSegments: 1 }), dark)
    collar.position.z = .02; group.add(collar)
    const etch = new THREE.MeshBasicMaterial({ color: 0x83dcff })
    for (const path of [
      [[-.13, -.18], [-.09, .06], [.02, .17], [.1, .4], [.03, .68]],
      [[-.09, .06], [-.22, .19], [-.14, .33], [-.22, .49]],
      [[.02, .17], [.22, .21], [.14, .35], [.25, .48]],
      [[-.02, .35], [.06, .46], [-.04, .59], [.03, .68]]
    ]) {
      const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x * .28, y * .75 - .05, .07)))
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, .008, 4, false), etch))
    }
    const guard = new THREE.Mesh(new THREE.BoxGeometry(.21, .07, .1), dark); guard.position.y = -.42; group.add(guard)
    const grip = new THREE.MeshStandardMaterial({ color: 0x22232d, metalness: 0, roughness: .96 })
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.055, .06, .95, 12), grip); handle.position.y = -.94; group.add(handle)
    const wrapMaterial = new THREE.MeshStandardMaterial({ color: 0x39343f, metalness: 0, roughness: 1 })
    const wrapPath = new THREE.CatmullRomCurve3(Array.from({ length: 100 }, (_, i) => { const t = i / 99, a = t * Math.PI * 14; return new THREE.Vector3(Math.cos(a) * .063, -1.37 + t * .86, Math.sin(a) * .063) }))
    group.add(new THREE.Mesh(new THREE.TubeGeometry(wrapPath, 120, .006, 4, false), wrapMaterial))
    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(.085, .085, .09, 10), dark); pommel.position.y = -1.46; group.add(pommel)
    let bladeAngle = 1, bladeScale = 1.3, framedSpread = 0
    function resize() { if (!holder.value || !renderer) return; const w=holder.value.clientWidth,h=holder.value.clientHeight; camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h); bladeAngle = w / h < 1 ? .5 : 1; bladeScale = w / h < 1 ? .78 : 1.3; wake() }
    resizeObserver = new ResizeObserver(resize); resizeObserver.observe(holder.value); resize()
    status.value = 'ready'
    function animate(time) {
      frame = 0
      if (status.value !== 'ready' || !inView || document.hidden || props.reduced) return
      const delta = Math.min((time - (lastTime || time)) / 1000, .05)
      lastTime = time
      const blend = 1 - Math.exp(-8 * delta)
      rotation.x += (targetRotation.x - rotation.x) * blend; rotation.y += (targetRotation.y - rotation.y) * blend
      let moving = Math.abs(targetRotation.x - rotation.x) + Math.abs(targetRotation.y - rotation.y) > .001
      if (showActive.value) {
        showTime = Math.min(showLength, showTime + delta)
        if (time - lastProgressUpdate > 80 || showTime === showLength) {
          showProgress.value = Math.round(showTime / showLength * 100)
          showPhase.value = showPhases.findIndex(phase => showTime <= phase.end)
          lastProgressUpdate = time
        }
        if (showTime === showLength) { showActive.value = false; showTime = 0; spreadAmount.value = 0; exploded.value = false }
      }
      const showSpread = showActive.value ? spreadAt(showTime) : spreadAmount.value
      framedSpread += (showSpread - framedSpread) * blend
      const framing = (1.2 + framedSpread * .6) * bladeScale
      group.scale.setScalar(bladeScale * (1 - framedSpread * .16))
      group.position.set(Math.sin(bladeAngle) * framing, -Math.cos(bladeAngle) * framing, 0)
      aura.visible = props.quality !== 'light'; aura.material.uniforms.uTime.value = time * .001
      const energy = showActive.value ? Math.min(showTime * 2, 1, (showLength - showTime) * 1.5) : showSpread * .68
      aura.material.uniforms.uEnergy.value = energy
      glint.intensity = 42 + energy * 75
      sparks.visible = energy > 0 && props.quality !== 'light'
      if (sparks.visible) {
        const uniforms = sparks.material.uniforms
        uniforms.time.value = showActive.value ? showTime : 0
        uniforms.spread.value = showSpread
        uniforms.energy.value = energy
        uniforms.widthScale.value = Math.min(1, camera.aspect * 1.08)
        uniforms.pixelRatio.value = renderer.getPixelRatio()
      }
      group.rotation.set(rotation.x, rotation.y + (showActive.value ? Math.sin(showTime * 1.5) * .09 : 0), bladeAngle)
      cuttingEdge.visible = showSpread === 0
      cuttingEdge.material.color.setRGB(.72 + energy * .28, .87 + energy * .13, 1)
      fragments.forEach((p, i) => { const a = p.seed + i * 2.4; const float = showActive.value && showTime > showPhases[1].end && showTime < showPhases[2].end ? Math.sin(showTime * 4 + a) * .08 : 0; const destX = p.x + Math.sin(a) * showSpread * (.25 + p.y * .14) + float, destY = p.y + showSpread * (.25 + p.y * .38), destZ = p.z + Math.sin(a * 1.5) * showSpread * .75; p.mesh.position.x += (destX-p.mesh.position.x)*blend; p.mesh.position.y += (destY-p.mesh.position.y)*blend; p.mesh.position.z += (destZ-p.mesh.position.z)*blend; if (Math.abs(destX-p.mesh.position.x)+Math.abs(destY-p.mesh.position.y)+Math.abs(destZ-p.mesh.position.z) > .002) moving = true })
      renderer.render(scene, camera)
      if (moving || showActive.value) wake()
    }
    drawFrame = animate
    wake()
  } catch { if (token === generation) { cleanup(); status.value = 'error' } }
}
let drawFrame
function wake() { if (!frame && drawFrame && status.value === 'ready' && inView && !document.hidden && !props.reduced) frame = requestAnimationFrame(drawFrame) }
function pause() { cancelAnimationFrame(frame); frame = 0; lastTime = 0; if (status.value === 'ready') status.value = 'paused' }
function resume() { if (status.value === 'paused' && inView && !document.hidden && !props.reduced) { status.value = 'ready'; wake() } }
function onVisibility() { if (document.hidden) pause(); else if (inView) { if (status.value === 'idle') init(); else resume() } }
function onContextLost(event) { event.preventDefault(); cleanup(); status.value = 'error' }
function retry() { if (!failed.value) return; status.value = 'idle'; init() }
function cleanup() {
  generation++
  showActive.value = false; showTime = 0; showProgress.value = 0
  cancelAnimationFrame(frame); frame = 0; lastTime = 0; drawFrame = null
  resizeObserver?.disconnect(); resizeObserver = null
  const geometries = new Set(), materials = new Set(), textures = new Set()
  scene?.traverse(object => { if (object.geometry) geometries.add(object.geometry); for (const material of (Array.isArray(object.material) ? object.material : object.material ? [object.material] : [])) materials.add(material) })
  for (const material of materials) for (const value of Object.values(material)) if (value?.isTexture) textures.add(value)
  for (const geometry of geometries) geometry.dispose()
  for (const material of materials) material.dispose()
  for (const texture of textures) texture.dispose()
  if (grain && !textures.has(grain)) grain.dispose()
  renderer?.domElement.removeEventListener('webglcontextlost', onContextLost)
  renderer?.dispose(); renderer?.domElement?.remove()
  renderer = scene = camera = group = grain = THREE = null
  fragments = []; isDragging = false; status.value = 'idle'
}
watch(exploded, wake)
watch(() => props.quality, value => { if (renderer) { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, value === 'light' ? 1 : value === 'high' ? 2 : innerWidth < 900 ? 1.25 : 1.5)); wake() } })
watch(() => props.reduced, value => { if (value) cleanup(); else if (inView) init() })
onUnmounted(() => document.removeEventListener('fullscreenchange', updateFullscreen))
onMounted(() => {
  document.addEventListener('fullscreenchange', updateFullscreen)
  alive = true
  preloadObserver = new IntersectionObserver(([entry]) => { if (entry.isIntersecting && !props.reduced) { preload().catch(() => {}); preloadObserver.disconnect() } }, { rootMargin: '300px' })
  preloadObserver.observe(holder.value)
  observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; if (inView) { if (status.value === 'idle') init(); else resume() } else pause() })
  observer.observe(holder.value)
  document.addEventListener('visibilitychange', onVisibility)
})
onUnmounted(() => { alive = false; observer?.disconnect(); preloadObserver?.disconnect(); document.removeEventListener('visibilitychange', onVisibility); cleanup() })
watch([() => props.presenting, ready], ([presenting, loaded], [wasPresenting]) => {
  if (presenting && loaded) startShow()
  else if (wasPresenting && showActive.value) cancelShow()
})
</script>
<template>
  <div class="weapon-layout">
    <div ref="stage" class="weapon-stage">
      <button v-if="canExpand" type="button" class="stage-expand" @click="toggleFullscreen">{{ fullscreen ? '退出全屏' : '全屏观赏' }}</button>
      <div ref="holder" class="weapon-frame" :data-status="status" :data-show="showActive"
        @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerUp">
        <div v-if="!ready" class="weapon-fallback">
          <span class="fallback-blade" :class="{ 'fallback-blade-exploded': fallbackExploded }"></span>
          <span role="status">{{ failed ? '三维展示不可用，可继续浏览其他内容' : reduced ? '已开启减少动态效果' : '加载概念刀刃…' }}</span>
          <div v-if="reduced || failed" class="fallback-controls">
            <button type="button" @click="fallbackExploded = !fallbackExploded">{{ fallbackExploded ? '显示完整示意' : '显示碎裂示意' }}</button>
            <button v-if="failed && !reduced" type="button" @click="retry">重试三维展示</button>
          </div>
        </div>

      </div>
      <div v-if="!reduced && !failed" class="weapon-launch">
        <button type="button" :disabled="!ready" @click="showActive ? cancelShow() : startShow()"
          @keydown.esc.stop="showActive && cancelShow()">{{ showActive ? '取消演出' : showProgress === 100 ? '重播觉醒' : '启动觉醒' }}</button>
        <div class="weapon-cues" aria-hidden="true">
          <span v-for="(phase, index) in showPhases" :key="phase.title"
            :class="{ 'cue-current': showActive && index === showPhase, 'cue-complete': showProgress === 100 || showActive && index < showPhase }">{{ phase.title }}</span>
        </div>
      </div>
    </div>
    <div class="weapon-copy">
      <h3>千片碎刃<br><em>聚散由心</em></h3>
      <p>拖动旋转，或播放完整的觉醒演出。</p>
      <div class="weapon-controls">
        <button type="button" @click="setSpread(1)" :disabled="!ready || showActive || exploded">碎裂</button>
        <button type="button" @click="setSpread(0)" :disabled="!ready || showActive || spreadAmount === 0">重组</button>
        <button class="weapon-reset" type="button" @click="reset" :disabled="!ready">重置视角</button>
        <button type="button" @click="rotate(-1)" :disabled="!ready || showActive">向左旋转</button>
        <button type="button" @click="rotate(1)" :disabled="!ready || showActive">向右旋转</button>
      </div>
      <label class="weapon-spread">碎裂程度
        <input type="range" min="0" max="100" :value="Math.round(spreadAmount * 100)" :disabled="!ready || showActive" @input="setSpread($event.target.value / 100)" />
        <output>{{ Math.round(spreadAmount * 100) }}%</output>
      </label>
      <div class="weapon-progress">
        <div role="status">{{ showActive ? '觉醒演出 · ' + showPhases[showPhase].title : showProgress === 100 ? '演出结束 · 刀刃已重组' : '静止待命' }}</div>
        <small v-if="showActive" aria-hidden="true">{{ showProgress }}%</small>
        <span :style="{ width: showProgress + '%' }"></span>
      </div>
    </div>
  </div>
</template>
