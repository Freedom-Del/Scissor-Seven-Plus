<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps({ reduced: Boolean, quality: String, shot: Number })
const canvas = ref(null)
const flecks = Array.from({ length: 72 }, (_, index) => ({
  x: (index * .618034) % 1,
  y: (index * .381967 + .23 * Math.sin(index * 2.39996) + 1) % 1,
  speed: .045 + (index * .4759 % 1) * .14,
  size: .46 + (index * .7295 % 1) ** 2 * 1.7,
  ember: index % 3 !== 1,
  phase: index * 2.39996,
}))
let context, observer, resizeObserver
let width = 0, height = 0, visible = false, frame = 0, last = 0, elapsed = 0, gust = 0

function draw(now) {
  frame = 0
  const dt = last ? Math.min((now - last) / 1000, .05) : 0
  last = now
  elapsed += dt
  gust *= Math.exp(-dt * 2.6)
  context.clearRect(0, 0, width, height)
  const count = props.quality === 'light' ? 22 : width < 720 ? 34 : props.quality === 'high' ? 72 : 57
  for (let index = 0; index < count; index++) {
    const fleck = flecks[index]
    const drift = elapsed * fleck.speed + .015 * Math.sin(elapsed * 1.8 + fleck.phase)
    const u = (fleck.x + drift + 1) % 1
    const v = (fleck.y - drift * .48 + 1000) % 1
    const fade = Math.min(1, u * 6, (1 - u) * 9, v * 9, (1 - v) * 9)
    const x = width * (.24 + .8 * u) + Math.sin(fleck.phase + elapsed * 1.4) * (11 + gust * 15)
    const y = height * (.06 + v * .97)
    const light = (.66 + .34 * Math.sin(elapsed * 3.3 + fleck.phase))
    const alpha = fade * light * (fleck.ember ? .8 : .34) * (.4 + u * .6)
    context.globalAlpha = alpha
    context.strokeStyle = fleck.ember ? (index % 5 === 0 ? '#ffac73' : '#f06942') : '#c6bdba'
    context.lineWidth = fleck.size
    context.lineCap = 'round'
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x - fleck.size * (fleck.ember ? 2.9 + gust * 2 : 1), y + fleck.size * .75)
    context.stroke()
  }
  sync()
}

function sync() {
  const running = visible && !document.hidden && !props.reduced && props.quality !== 'static'
  if (running && !frame) frame = requestAnimationFrame(draw)
  if (!running) {
    cancelAnimationFrame(frame)
    frame = last = 0
    context?.clearRect(0, 0, width, height)
  }
}

function resize() {
  const element = canvas.value
  const ratio = Math.min(devicePixelRatio || 1, props.quality === 'high' ? 2 : 1.35)
  width = element.clientWidth
  height = element.clientHeight
  element.width = Math.round(width * ratio)
  element.height = Math.round(height * ratio)
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
}

watch(() => props.shot, () => { gust = 1 })
watch(() => [props.reduced, props.quality], () => {
  if (context) resize()
  sync()
})
onMounted(() => {
  context = canvas.value.getContext('2d')
  if (!context) return
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas.value)
  observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  })
  observer.observe(canvas.value)
  document.addEventListener('visibilitychange', sync)
})
onUnmounted(() => {
  cancelAnimationFrame(frame)
  observer?.disconnect()
  resizeObserver?.disconnect()
  document.removeEventListener('visibilitychange', sync)
})
</script>

<template><canvas ref="canvas" class="cover-ash" aria-hidden="true"></canvas></template>
