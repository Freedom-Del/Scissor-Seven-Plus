<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps({ image: String, reduced: Boolean, quality: String })
const glowing = ref(false)
const available = ref(false)
const stage = ref(null)
const seal = ref(null)
const canvas = ref(null)
const palette = ['#ef773b', '#ffb661', '#ffe5ab', '#fff0ce']
const ribbonStrokes = [[17, .13, '#dc4a21'], [5.2, .47, '#ff9755'], [1.45, .94, '#ffe3a8']]
const bursts = []
const burstDuration = 2.85
const showDuration = 4.1
let context, halo, resizeObserver, visibilityObserver
let width = 0, height = 0, frame = 0

function createHalo() {
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = 64
  const brush = sprite.getContext('2d')
  if (!brush) return null
  const glow = brush.createRadialGradient(32, 32, 0, 32, 32, 32)
  glow.addColorStop(0, '#fff1be')
  glow.addColorStop(.15, '#ffb55ee8')
  glow.addColorStop(.38, '#f4772c78')
  glow.addColorStop(.72, '#bc3f2322')
  glow.addColorStop(1, '#bd442000')
  brush.fillStyle = glow
  brush.fillRect(0, 0, 64, 64)
  return sprite
}

function position(spark, time, burst) {
  return {
    x: burst.x + spark.vx * (1 - Math.exp(-time * 1.22)) / 1.22
      + Math.sin(spark.bend + time * 4) * (14 * time),
    y: burst.y + spark.vy * time + spark.drag * time * time,
  }
}

function spiralPoint(burst, progress, angle) {
  const spread = Math.min(width * .43, height * 1.07)
  const rise = Math.min(burst.y * .86, height * .62)
  const radius = Math.sin(Math.PI * progress * .88) ** .8
  const turn = angle + progress * Math.PI * 2.6
  return {
    x: burst.x + Math.cos(turn) * spread * radius,
    y: burst.y - rise * progress + Math.sin(turn) * height * .135 * radius,
  }
}

function paintIgnition(burst, age) {
  const progress = Math.min(1, Math.max(0, (age - .12) / 2.15))
  const fade = 1 - Math.min(1, Math.max(0, (age - 2.16) / 1.55))
  const strength = Math.min(1, progress * 6) * fade ** 1.7
  if (progress <= 0 || strength <= 0) return
  const ring = Math.min(1, age / 1.34)
  if (ring < 1) {
    const reach = Math.min(width * .48, height * 1.16)
    const spread = 1 - (1 - ring) ** 2
    context.globalAlpha = .56 * (1 - ring) * Math.min(1, age * 15)
    context.strokeStyle = '#ffb463'
    context.lineWidth = 1.6
    context.beginPath()
    context.ellipse(burst.x, burst.y, Math.max(1, reach * spread), Math.max(1, height * .24 * spread), -.08, 0, Math.PI * 2)
    context.stroke()
  }

  const tail = Math.max(0, progress - .74)
  const samples = props.quality === 'light' ? 24 : 40
  for (let ribbon = 0; ribbon < 2; ribbon++) {
    const angle = age * 1.02 + ribbon * Math.PI
    const path = Array.from({ length: samples + 1 }, (_, index) => spiralPoint(burst, tail + (progress - tail) * index / samples, angle))
    const head = path[samples]
    const start = path[0]
    context.beginPath()
    context.moveTo(start.x, start.y)
    for (let index = 1; index < samples; index++) {
      const point = path[index]
      const next = path[index + 1]
      context.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2)
    }
    context.lineTo(head.x, head.y)
    for (const [size, opacity, color] of ribbonStrokes) {
      const gradient = context.createLinearGradient(start.x, start.y, head.x, head.y)
      gradient.addColorStop(0, color + '24')
      gradient.addColorStop(.4, color + 'bd')
      gradient.addColorStop(1, color)
      context.globalAlpha = strength * opacity
      context.strokeStyle = gradient
      context.lineWidth = size * burst.scale
      context.stroke()
    }
    for (let index = 4; index < samples; index += 4) {
      const point = path[index]
      const drift = Math.sin(index * 7.13 + age * 3)
      const size = (9 + (index * 3.73 % 1) * 15) * burst.scale
      context.globalAlpha = strength * (.33 + .22 * drift)
      context.drawImage(halo, point.x + drift * 32 - size / 2, point.y - index % 9 * 4 - size / 2, size, size)
    }
    const radius = 24 * burst.scale
    context.globalAlpha = strength * .8
    context.drawImage(halo, head.x - radius, head.y - radius, radius * 2, radius * 2)
  }
}

function paintBurst(burst, age) {
  if (burst.ignition) paintIgnition(burst, age)
  const lift = Math.min(1, age * 9)
  const flare = lift * Math.max(0, 1 - age / .94) ** 1.6
  if (flare > 0) {
    const radius = (38 + age * 142) * burst.scale
    context.globalAlpha = flare * .69
    context.drawImage(halo, burst.x - radius, burst.y - radius, radius * 2, radius * 2)
    context.globalAlpha = flare * .84
    context.strokeStyle = '#ffd29a'
    context.lineWidth = Math.max(.5, 2.2 - age * 3)
    context.beginPath()
    context.ellipse(burst.x, burst.y, radius * .82, radius * .42, -.13, 0, Math.PI * 2)
    context.stroke()
  }
  for (const spark of burst.sparks) {
    const time = age - spark.delay
    if (time <= 0 || time > spark.life) continue
    const alpha = Math.min(time * 14, 1) * (1 - time / spark.life) ** .76
    const end = position(spark, time, burst)
    const start = position(spark, Math.max(0, time - spark.tail), burst)
    if (spark.glow) {
      const radius = spark.size * (6 + alpha * 2)
      context.globalAlpha = alpha * .48
      context.drawImage(halo, end.x - radius, end.y - radius, radius * 2, radius * 2)
    }
    context.globalAlpha = alpha * .9
    context.strokeStyle = spark.color
    context.lineWidth = Math.max(.45, spark.size * alpha)
    context.beginPath()
    context.moveTo(start.x, start.y)
    context.lineTo(end.x, end.y)
    context.stroke()
  }
}

function draw(now) {
  frame = 0
  context.clearRect(0, 0, width, height)
  context.globalCompositeOperation = 'lighter'
  context.lineCap = 'round'
  for (let index = bursts.length - 1; index >= 0; index--) {
    const burst = bursts[index]
    const age = (now - burst.start) / 1000
    if (age >= (burst.ignition ? showDuration : burstDuration)) bursts.splice(index, 1)
    else paintBurst(burst, age)
  }
  if (bursts.length) frame = requestAnimationFrame(draw)
}

function releaseEmbers(event, ignition = false) {
  if (props.reduced || !available.value || document.hidden) return
  const bounds = canvas.value.getBoundingClientRect()
  if (!width || !height) return
  const center = seal.value.getBoundingClientRect()
  const x = (event?.detail ? event.clientX : center.left + center.width / 2) - bounds.left
  const y = (event?.detail ? event.clientY : center.top + center.height / 2) - bounds.top
  const scale = Math.min(1.16, height / 420)
  const count = props.quality === 'light' ? 40 : width < 640 ? 54 : 83
  bursts.push({
    x, y, scale, start: performance.now(), ignition,
    sparks: Array.from({ length: count }, (_, index) => {
      const angle = (Math.random() - .5) * 2.6
      const speed = (72 + Math.random() ** .87 * 277) * scale
      return {
        vx: Math.sin(angle) * speed * 1.55, vy: -Math.cos(angle) * speed,
        drag: (index % 4 === 0 ? -16 : 39) * scale,
        life: .69 + Math.random() * 1.71,
        delay: Math.random() ** 2 * .40,
        bend: Math.random() * Math.PI * 2,
        size: .7 + Math.random() ** 2 * 2.4,
        tail: .024 + Math.random() ** 2 * .14,
        glow: index % 3 === 0,
        color: palette[index % palette.length],
      }
    }),
  })
  if (bursts.length > 3) bursts.splice(bursts.findIndex(burst => !burst.ignition), 1)
  if (!frame) frame = requestAnimationFrame(draw)
}

function stop() {
  cancelAnimationFrame(frame)
  frame = 0
  bursts.length = 0
  context?.clearRect(0, 0, width, height)
}

function toggleGlow() {
  glowing.value = !glowing.value
  if (glowing.value) releaseEmbers(undefined, true)
  else stop()
}
function resize() {
  stop()
  width = canvas.value.clientWidth
  height = canvas.value.clientHeight
  const ratio = Math.min(devicePixelRatio || 1, props.quality === 'light' ? 1 : 1.5)
  canvas.value.width = Math.round(width * ratio)
  canvas.value.height = Math.round(height * ratio)
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
}
function onVisibility() { if (document.hidden) stop() }

watch(() => props.reduced, () => { glowing.value = false; stop() })
watch(() => props.quality, () => { if (context) resize() })
onMounted(() => {
  context = canvas.value.getContext('2d')
  if (!context) return
  halo = createHalo()
  if (!halo) return
  available.value = true
  resize()
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas.value)
  visibilityObserver = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) stop() })
  visibilityObserver.observe(stage.value)
  document.addEventListener('visibilitychange', onVisibility)
})
onUnmounted(() => {
  stop()
  resizeObserver?.disconnect()
  visibilityObserver?.disconnect()
  document.removeEventListener('visibilitychange', onVisibility)
})
defineExpose({ illuminate() { if (!glowing.value) toggleGlow() } })
</script>

<template>
  <div ref="stage" class="ember-finale" :class="{ 'ember-lit': glowing }">
    <img :src="image" alt="" loading="lazy" decoding="async" />
    <canvas ref="canvas" class="ember-sparks" aria-hidden="true"></canvas>
    <span ref="seal" class="ember-seal" aria-hidden="true">七</span>
    <button class="ember-trigger" type="button" :aria-pressed="glowing" @click="toggleGlow">
      {{ glowing ? '收起余烬' : '点亮余烬' }}
    </button>
    <button v-if="glowing && !reduced && available" type="button" class="ember-surface" aria-label="再放一簇余烬" @click="releaseEmbers"></button>
    <small v-if="glowing" class="ember-instruction">{{ reduced || !available ? '当前为静态光效' : '点击画面任意位置，再放一簇余烬' }}</small>
  </div>
</template>
