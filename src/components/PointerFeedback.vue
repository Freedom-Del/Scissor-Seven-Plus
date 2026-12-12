<script setup>
import { onMounted, onUnmounted, ref } from 'vue'

const halo = ref(null)
const fine = matchMedia('(hover: hover) and (pointer: fine)')
let frame, idle, active, lastSpark = 0
function hide() {
  cancelAnimationFrame(frame)
  clearTimeout(idle)
  halo.value.style.opacity = 0
  active?.removeAttribute('data-lit')
  active = null
}
function move(event) {
  if (event.pointerType !== 'mouse' || !fine.matches) return
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    const { target, clientX: x, clientY: y } = event
    const next = target.closest('[data-person], .poster-sheet[data-side="0"], .story-visual button, .hero-actions > *, .cinema-image')
    if (next !== active) {
      active?.removeAttribute('data-lit')
      active = next
    }
    if (next) {
      const rect = next.getBoundingClientRect()
      next.style.setProperty('--mx', (x - rect.left) / rect.width - .5)
      next.style.setProperty('--my', (y - rect.top) / rect.height - .5)
      next.setAttribute('data-lit', '')
    }
    const ring = halo.value
    ring.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
    ring.style.opacity = 1
    ring.classList.toggle('over', !!target.closest('button,a,input,select,summary'))
    ring.style.color = next?.style.getPropertyValue('--portrait-accent') || ''
    if (event.timeStamp - lastSpark > 58 && Math.hypot(event.movementX, event.movementY) > 16 && target.closest('.scroll-cover')) {
      lastSpark = event.timeStamp
      mark(x, y, 'spark')
    }
    clearTimeout(idle)
    idle = setTimeout(() => {
      ring.style.opacity = 0
      active?.closest('.cinema-image')?.removeAttribute('data-lit')
    }, 1600)
  })
}
function mark(x, y, kind) {
  const el = document.createElement('span')
  el.ariaHidden = 'true'
  el.className = 'pointer-mark ' + kind
  el.style.left = x + 'px'
  el.style.top = y + 'px'
  halo.value.parentNode.append(el)
  setTimeout(() => el.remove(), 760)
}
function feedback(event) {
  const button = event.target.closest('button,a,summary')
  if (!button || button.closest('dialog,[popover]')) return
  if (button.matches('.favorite-button, .cinema-save')) {
    const rect = button.getBoundingClientRect()
    mark(rect.left + rect.width / 2, rect.top + rect.height / 2, button.matches('[aria-pressed=true]') ? 'unseal' : 'seal')
  } else if (event.detail) mark(event.clientX, event.clientY, 'ripple')
}
onMounted(() => {
  document.addEventListener('pointermove', move, { passive: true })
  document.addEventListener('pointerleave', hide)
  document.addEventListener('click', feedback, true)
  window.addEventListener('blur', hide)
})
onUnmounted(() => {
  cancelAnimationFrame(frame)
  clearTimeout(idle)
  active?.removeAttribute('data-lit')
  document.removeEventListener('pointermove', move)
  document.removeEventListener('pointerleave', hide)
  document.removeEventListener('click', feedback, true)
  window.removeEventListener('blur', hide)
})
</script>
<template>
  <div class="pointer-layer" aria-hidden="true"><i ref="halo" class="pointer-halo"></i></div>
</template>
