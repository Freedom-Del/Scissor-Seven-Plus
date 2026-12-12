<script setup>
import { computed, inject, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { characters } from '../data/characters.js'
import { savedScenes, toggleScene } from '../data/favorites.js'
import CinemaIcon from '../components/CinemaIcon.vue'
import { gallery } from '../data/archive.js'
import { assetUrl, filmThumbnail } from '../utils/assetUrl.js'
const props = defineProps({ reduced: Boolean, quality: String })
const router = useRouter()
const scrollLock = inject('scrollLock')
const lightboxOpen = ref(false)
const selectedFrame = ref(0)
const activeFrame = computed(() => gallery[selectedFrame.value])
const activeScene = computed(() => activeFrame.value.details)
const sceneQuote = computed(() => {
  const person = characters.find(item => item.id === activeScene.value.quoteBy)
  if (person) return { name: person.name.split(' / ')[0], quote: person.quotes[activeScene.value.quoteIndex ?? 0] }
})
const filmDesk = ref(null)
const sceneStrip = ref(null)
function twoDigits(number) { return String(number).padStart(2, '0') }
const filmPlaying = ref(false)
const filmDuration = 3500
const filmElapsed = ref(0)
const filmComplete = computed(() => selectedFrame.value === gallery.length - 1 && filmElapsed.value === filmDuration)
const filmLabel = computed(() => {
  if (filmPlaying.value) return '暂停连映'
  if (filmComplete.value) return '重播六帧'
  return filmElapsed.value ? '继续连映' : '开始连映'
})
let filmTimer, filmObserver, filmStarted
function stopFilm() {
  if (filmPlaying.value) filmElapsed.value = Math.min(filmDuration, filmElapsed.value + performance.now() - filmStarted)
  clearTimeout(filmTimer)
  filmPlaying.value = false
}
function selectFrame(index) {
  stopFilm()
  selectedFrame.value = index
  filmElapsed.value = 0
}
function stepFrame(direction) { selectFrame((selectedFrame.value + direction + gallery.length) % gallery.length) }
function scheduleFrame() {
  filmStarted = performance.now()
  filmTimer = setTimeout(() => {
    if (selectedFrame.value === gallery.length - 1) {
      stopFilm()
      filmElapsed.value = filmDuration
      return
    }
    selectedFrame.value++
    filmElapsed.value = 0
    scheduleFrame()
  }, filmDuration - filmElapsed.value)
}
function toggleFilm() {
  if (filmPlaying.value) { stopFilm(); return }
  if (props.reduced || document.hidden) return
  if (filmComplete.value) selectFrame(0)
  filmPlaying.value = true
  scheduleFrame()
}
function openSavedFrame({ query: { frame } }) {
  const index = gallery.findIndex((_, number) => String(number + 1) === frame)
  if (index >= 0) selectFrame(index)
}
openSavedFrame(router.currentRoute.value)
const stopFrameNavigation = router.afterEach(openSavedFrame)
function onFilmVisibility() {
  if (document.hidden) stopFilm()
}

function showCurrentThumbnail() {
  const strip = sceneStrip.value
  const card = strip?.querySelector('[aria-pressed=true]')
  if (!card) return
  const bounds = strip.getBoundingClientRect()
  const item = card.getBoundingClientRect()
  const shift = item.left < bounds.left ? item.left - bounds.left - 8
    : item.right > bounds.right ? item.right - bounds.right + 8 : 0
  if (shift) strip.scrollBy({ left: shift, behavior: props.reduced ? 'instant' : 'smooth' })
}
watch(selectedFrame, () => {
  lightboxError.value = false
  if (lightboxOpen.value) resetZoom()
  showCurrentThumbnail()
}, { flush: 'post' })

function onCinemaKey(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input, textarea, select, [contenteditable=true]')) return
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    stepFrame(event.key === 'ArrowRight' ? 1 : -1)
  } else if (event.code === 'Space' && !props.reduced && !event.target.closest('button, a, summary')) {
    event.preventDefault()
    if (!event.repeat) toggleFilm()
  }
}

const lightboxOriginal = ref(false)
const lightboxError = ref(false)
const zoom = ref(1)
const viewerIdle = ref(false)
let idleTimer
let panStart
function wakeViewer() {
  clearTimeout(idleTimer)
  viewerIdle.value = false
  if (!props.reduced && matchMedia('(hover: hover)').matches) {
    idleTimer = setTimeout(() => { viewerIdle.value = true }, 2700)
  }
}
function resetZoom() {
  zoom.value = 1
  lightboxOriginal.value = false
  panStart = null
}
function zoomFrame(event) {
  if (event.ctrlKey || event.metaKey) return
  event.preventDefault()
  stopFilm()
  lightboxOriginal.value = false
  zoom.value = Math.min(4, Math.max(1, zoom.value - event.deltaY * .002))
  wakeViewer()
}
function beginPan(event) {
  if (zoom.value === 1 || event.button !== 0) return
  const box = event.currentTarget
  panStart = { x: event.clientX + box.scrollLeft, y: event.clientY + box.scrollTop }
  box.setPointerCapture(event.pointerId)
}
function panFrame(event) {
  if (panStart) event.currentTarget.scrollTo(panStart.x - event.clientX, panStart.y - event.clientY)
}
const imageRetry = ref(0)
const lightbox = ref(null)
let previousFocus
let previousInert = false
let touchStartX = 0
watch(() => props.reduced, value => { if (value) stopFilm() })
onMounted(() => {
  filmObserver = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && !lightboxOpen.value) stopFilm() })
  filmObserver.observe(filmDesk.value)
  showCurrentThumbnail()
  document.addEventListener('visibilitychange', onFilmVisibility)
})
async function openLightbox() {
  stopFilm()
  previousFocus = document.activeElement
  previousInert = document.querySelector('#app').inert
  lightboxOpen.value = true
  resetZoom()
  wakeViewer()
  lightboxError.value = false
  scrollLock.lock()
  await nextTick()
  document.querySelector('#app').inert = true
  lightbox.value?.focus()
}
function closeLightbox() {
  stopFilm()
  lightboxOpen.value = false
  clearTimeout(idleTimer)
  scrollLock.unlock()
  document.querySelector('#app').inert = previousInert
  previousFocus?.focus({ preventScroll: true })
}
function onLightboxKey(event) {
  if (event.key === 'Escape') closeLightbox()
  else if (event.key === 'Tab') {
    const buttons = [...event.currentTarget.querySelectorAll('button')]
    const index = buttons.indexOf(document.activeElement)
    const next = index < 0 ? (event.shiftKey ? buttons.length - 1 : 0)
      : (index + (event.shiftKey ? buttons.length - 1 : 1)) % buttons.length
    event.preventDefault()
    buttons[next].focus()
  } else onCinemaKey(event)
}
function onTouchEnd(event) {
  if (lightboxOriginal.value || zoom.value > 1 || !event.target.closest('.cinema-lightbox-image')) return
  const distance = event.changedTouches[0].screenX - touchStartX
  if (Math.abs(distance) > 40) stepFrame(distance < 0 ? 1 : -1)
}
onUnmounted(() => {
  stopFilm()
  filmObserver?.disconnect()
  document.removeEventListener('visibilitychange', onFilmVisibility)
  if (lightboxOpen.value) { scrollLock.unlock(); document.querySelector('#app').inert = previousInert }
  stopFrameNavigation()
  clearTimeout(idleTimer)
})
defineExpose({ advance() { stepFrame(1) } })
</script>

<template>
    <section id="gallery" class="gallery-section" aria-labelledby="gallery-title" tabindex="-1" @keydown="onCinemaKey">
      <div class="shell cinema-shell">
        <header class="cinema-heading">
          <div>
            <h2 id="gallery-title">逐帧看名场面</h2>
            <p class="cinema-kicker" lang="en">Cinematic Moments</p>
            <p class="cinema-intro">定格交锋，重看刀光落下前的那一瞬。</p>
          </div>
          <div class="cinema-index">
            <span>放映进度</span>
            <p><strong>{{ twoDigits(selectedFrame + 1) }}</strong><span> / {{ twoDigits(gallery.length) }}</span></p>
          </div>
        </header>
        <div ref="filmDesk" class="cinema-desk" :class="{ 'cinema-playing': filmPlaying }"
          :style="{ '--film-duration': filmDuration + 'ms', '--film-elapsed': filmElapsed + 'ms', '--film-fraction': filmElapsed / filmDuration }">
          <div class="cinema-stage">
            <div class="cinema-image" tabindex="0" role="group" aria-label="主画面，按左右方向键切换，空格控制连映">
              <Transition name="cinema-shot">
                <div :key="selectedFrame" class="cinema-shot" @dblclick="openLightbox">
                  <img class="cinema-blur" :src="filmThumbnail(activeFrame.image)" alt="" aria-hidden="true" loading="lazy" decoding="async" />
                  <img class="cinema-original" :src="assetUrl(activeFrame.image)" :alt="activeFrame.title" loading="lazy" decoding="async" />
                </div>
              </Transition>
              <div class="cinema-overlay" aria-label="放映操作">
                <button v-if="!reduced" type="button" :aria-label="filmLabel" :aria-pressed="filmPlaying" @click="toggleFilm"><CinemaIcon :name="filmPlaying ? 'pause' : 'play'" /></button>
                <button type="button" aria-label="全屏放大静帧" aria-haspopup="dialog" @click="openLightbox"><CinemaIcon name="expand" /></button>
              </div>
              <div class="film-meter" role="group" aria-label="跳转到镜头">
                <button v-for="(shot, index) in gallery" :key="shot.image" type="button" :aria-label="'镜头 ' + (index + 1) + '：' + shot.title"
                  :aria-current="index === selectedFrame ? 'step' : undefined" :class="{ 'film-past': index < selectedFrame, 'film-current': index === selectedFrame }" @click="selectFrame(index)">
                  <span class="film-track" aria-hidden="true"><b v-if="index === selectedFrame"></b></span>
                </button>
              </div>
            </div>
            <div class="cinema-info">
              <button class="cinema-save" type="button" :aria-pressed="savedScenes.includes(activeFrame.image)" :aria-label="savedScenes.includes(activeFrame.image) ? '取消收藏名场面' : '收藏名场面'" :title="savedScenes.includes(activeFrame.image) ? '取消收藏' : '收藏名场面'" @click="toggleScene(activeFrame.image)"><CinemaIcon name="bookmark" /></button>
              <div :aria-live="filmPlaying ? 'off' : 'polite'">
                <div :key="selectedFrame" class="cinema-copy">
                  <p class="cinema-meta">{{ activeScene.shot }}<span v-if="activeScene.season">第 {{ activeScene.season }} 季</span></p>
                  <h3 v-if="activeFrame.title === '伍六七与斯特国王子之战'">伍六七与<wbr><span>斯特国王子之战</span></h3>
                  <h3 v-else>{{ activeFrame.title }}</h3>
                  <p lang="en" class="cinema-frame-english">{{ activeScene.english }}</p>
                  <p class="cinema-context">{{ activeScene.context }}</p>
                  <ul class="cinema-cast" aria-label="出场人物">
                    <li v-for="person in activeScene.cast" :key="person.name">
                      <RouterLink v-if="person.id" :to="'/character/' + person.id">{{ person.name }}</RouterLink>
                      <span v-else>{{ person.name }}</span>
                    </li>
                  </ul>
                  <figure v-if="sceneQuote" class="cinema-quote">
                    <blockquote>{{ sceneQuote.quote }}</blockquote>
                    <figcaption>{{ sceneQuote.name }}的角色语录</figcaption>
                  </figure>
                  <details class="cinema-reading" :open="!sceneQuote">
                    <summary>画面解读</summary>
                    <p>{{ activeFrame.visualNote }}</p>
                    <RouterLink v-if="activeScene.chapter" :to="'/story#' + activeScene.chapter">阅读相关分镜</RouterLink>
                  </details>
                </div>
              </div>
              <div class="cinema-controls">
                <button type="button" aria-label="上一张静帧" title="上一张" aria-keyshortcuts="ArrowLeft" @click="stepFrame(-1)"><CinemaIcon name="previous" /></button>
                <button type="button" aria-label="下一张静帧" title="下一张" aria-keyshortcuts="ArrowRight" @click="stepFrame(1)"><CinemaIcon name="next" /></button>
                <button v-if="!reduced" class="film-play" type="button" :aria-pressed="filmPlaying" aria-label="静帧连映" aria-keyshortcuts="Space" @click="toggleFilm"><CinemaIcon :name="filmPlaying ? 'pause' : 'play'" />{{ filmLabel }}</button>
                <button class="cinema-open" type="button" aria-haspopup="dialog" @click="openLightbox"><CinemaIcon name="expand" />放大查看</button>
              </div>
            </div>
          </div>
          <div ref="sceneStrip" class="gallery-grid" aria-label="选择名场面静帧">
            <button v-for="(item, index) in gallery" :key="item.image" type="button" class="gallery-item"
              :aria-label="'查看静帧：' + item.title" :aria-pressed="selectedFrame === index" @click="selectFrame(index)">
              <img :src="filmThumbnail(item.image)" alt="" loading="lazy" decoding="async" />
              <CinemaIcon v-if="savedScenes.includes(item.image)" class="cinema-saved-mark" name="bookmark" />
              <span class="gallery-caption"><strong>{{ item.title }}</strong></span>
              <span v-if="selectedFrame === index" class="cinema-thumb-progress" aria-hidden="true"></span>
            </button>
          </div>
        </div>
      </div>
    </section>
    <Teleport to="body">
      <div v-if="lightboxOpen" ref="lightbox" class="lightbox cinema-lightbox" role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="cinema-lightbox-title"
        :class="{ 'viewer-idle': viewerIdle }" @pointermove="wakeViewer" @pointerdown="wakeViewer" @keydown="wakeViewer(); onLightboxKey($event)" @click.self="closeLightbox" @touchstart="touchStartX = $event.changedTouches[0].screenX" @touchend="onTouchEnd">
        <header class="cinema-lightbox-bar">
          <p id="cinema-lightbox-title"><span>{{ twoDigits(selectedFrame + 1) }} / {{ twoDigits(gallery.length) }}</span>{{ activeFrame.title }}</p>
          <button class="lightbox-close" type="button" aria-label="关闭图片" @click="closeLightbox">退出全屏</button>
        </header>
        <figure class="cinema-lightbox-image" :class="{ 'lightbox-original': lightboxOriginal, zoomed: zoom > 1 }"
          :style="{ '--zoom': zoom }" @wheel="zoomFrame" @pointerdown="beginPan" @pointermove="panFrame"
          @lostpointercapture="panStart = null" @dblclick="resetZoom" @dragstart.prevent>
          <img v-if="!lightboxError" :key="selectedFrame + '-' + imageRetry" :src="assetUrl(activeFrame.image)" :alt="activeFrame.title" @error="lightboxError = true" />
          <div v-else class="lightbox-error">图片加载失败。<button type="button" @click="imageRetry++; lightboxError = false">重试</button></div>
        </figure>
        <div class="cinema-lightbox-controls">
          <button class="lightbox-prev" type="button" aria-label="上一张" @click="stepFrame(-1)"><CinemaIcon name="previous" /></button>
          <button v-if="!reduced" class="film-play" type="button" :aria-pressed="filmPlaying" @click="toggleFilm"><CinemaIcon :name="filmPlaying ? 'pause' : 'play'" />{{ filmLabel }}</button>
          <button class="lightbox-next" type="button" aria-label="下一张" @click="stepFrame(1)"><CinemaIcon name="next" /></button>
          <button class="lightbox-fit" type="button" :aria-pressed="lightboxOriginal || zoom > 1" @click="zoom > 1 ? resetZoom() : lightboxOriginal = !lightboxOriginal">{{ lightboxOriginal || zoom > 1 ? '适应窗口' : '查看原图比例' }}</button>
        </div>
        <div class="lightbox-thumbs" aria-label="选择图片">
          <button v-for="(item, index) in gallery" :key="item.image" type="button" :aria-label="'查看：' + item.title"
            :aria-pressed="selectedFrame === index" @click="selectFrame(index)"><img :src="filmThumbnail(item.image)" alt="" loading="lazy" /></button>
        </div>
      </div>
    </Teleport>
</template>
