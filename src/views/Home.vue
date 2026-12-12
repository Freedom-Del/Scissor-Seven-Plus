<script setup>
import { computed, inject, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { characters } from '../data/characters.js'
import { savedScenes, toggleScene } from '../data/favorites.js'
import PosterGallery from '../components/PosterGallery.vue'
import ExhibitDialog from '../components/ExhibitDialog.vue'
import CharacterArchive from '../components/CharacterArchive.vue'
import CinemaIcon from '../components/CinemaIcon.vue'
import { chapters, storyActs, gallery, seasons } from '../data/archive.js'
import WeaponScene from '../components/WeaponScene.vue'
import SectionHeading from '../components/SectionHeading.vue'
import IntroBlade from '../components/IntroBlade.vue'
import CoverAsh from '../components/CoverAsh.vue'
import EmberFinale from '../components/EmberFinale.vue'
import OpeningFilm from '../components/OpeningFilm.vue'
import { assetUrl, characterSrcset, characterThumbnail, filmThumbnail, posterThumbnail } from '../utils/assetUrl.js'

const props = defineProps({ reduced: Boolean, quality: String })
const router = useRouter()
const scrollLock = inject('scrollLock')
const backToTop = inject('backToTop')
const page = ref(null)
let coverPointer
const intro = ref(false)
const openingFilm = ref(false)
const openingButton = ref(null)
const heroScenes = [
  { title: '暗影', caption: '记忆尽失，旧日的身份却没就此消失。', image: chapters[1].image, position: 'center', mobilePosition: 'center', glow: '#d86436', alt: '暗影中红眼的伍六七，周围有紫色刀光' },
  { title: '交锋', caption: '青凤与首领对峙，暗影组织从幕后走到眼前。', image: gallery[1].image, position: 'center', mobilePosition: '60% center', glow: '#806acb', alt: gallery[1].title },
  { title: '守护', caption: '小鸡岛给了伍六七一个理由，去决定自己要成为谁。', image: chapters[5].image, position: 'center', mobilePosition: '62% center', glow: '#b18c69', alt: gallery[3].title },
]
const heroShot = ref(0)
const heroScene = computed(() => heroScenes[heroShot.value])
let shotRequest = 0
let requestedShot = 0
async function selectHeroShot(index) {
  const request = ++shotRequest
  requestedShot = index
  if (index === heroShot.value) return
  const image = new Image()
  image.src = assetUrl(heroScenes[index].image)
  try { await image.decode() } catch {
    if (request === shotRequest) requestedShot = heroShot.value
    return
  }
  if (mounted && request === shotRequest) heroShot.value = index
}
function stepHeroShot(direction) {
  selectHeroShot((requestedShot + direction + heroScenes.length) % heroScenes.length)
}

const tourStops = [
  { id: 'characters', title: '人物档案', cue: '选一位角色，读他的档案与语录。' },
  { id: 'story', title: '三幕分镜', cue: '从小鸡岛开篇，沿三幕追踪伍六七的选择。' },
  { id: 'gallery', title: '静帧放映', cue: '切换或连映六张静帧，放大查看构图。' },
  { id: 'weapon', title: '魔刀展厅', cue: '旋转刀身、拖动碎裂滑杆，或播放觉醒。' },
  { id: 'seasons', title: '海报展', cue: '切换五张海报，比较人物、色彩和留白。' },
  { id: 'credits', title: '散场余烬', cue: '点亮余烬，再循线索返回你想重看的片段。' },
]
const tourIndex = ref(-1)
const tourStop = computed(() => tourStops[tourIndex.value])
const tourDock = ref(null)
const automatic = ref(false)
const presenting = ref(false)
let tourTimer
let phase = 0
let tourFullscreen = false
const cast = ref(null)
const finale = ref(null)
async function startPresentation() {
  if (presenting.value) return
  presenting.value = true
  if (!document.fullscreenElement && document.fullscreenEnabled) {
    try {
      await document.documentElement.requestFullscreen()
      tourFullscreen = true
    } catch { /* 浏览器禁用全屏时继续窗口导览 */ }
  }
  if (!mounted || !presenting.value) return leaveFullscreen()
  automatic.value = true
  goToStop(0)
}
function leaveFullscreen() {
  if (tourFullscreen && document.fullscreenElement) document.exitFullscreen().catch(() => {})
  tourFullscreen = false
}
function fullscreenChanged() {
  if (tourFullscreen && !document.fullscreenElement) closeTour()
}
function scheduleTour() {
  clearTimeout(tourTimer)
  if (!automatic.value || !tourStop.value || document.hidden) return
  function advance() {
    if (!automatic.value || !tourStop.value) return
    if (document.querySelector('dialog[open], [role="dialog"], :popover-open')) {
      automatic.value = false
      return
    }
    const section = tourStop.value.id
    phase++
    if (phase < 3 && !props.reduced) {
      if (section === 'characters') cast.value?.advance()
      if (section === 'story') activeChapter.value = storyActs[phase].start
      if (section === 'seasons') selectedSeason.value = (selectedSeason.value + 1) % seasons.length
      if (section === 'gallery') stepFrame(1)
    }
    if (phase < 3) tourTimer = setTimeout(advance, 3100)
    else if (tourIndex.value === tourStops.length - 1) closeTour()
    else goToStop(tourIndex.value + 1)
  }
  tourTimer = setTimeout(advance, 3100)
}
watch(automatic, scheduleTour)
function pauseOnInteraction(event) {
  if (automatic.value && !event.target.closest('.tour-dock, .presentation-start')) automatic.value = false
}
async function goToStop(index) {
  const stop = tourStops[index]
  if (!stop) return
  clearTimeout(tourTimer)
  const wasActive = tourIndex.value >= 0
  tourIndex.value = index
  phase = 0
  stopFilm()
  // Replace intermediate stops so a presentation does not fill the browser history.
  const destination = { path: '/', hash: `#${stop.id}` }
  const navigate = wasActive ? router.replace : router.push
  await navigate(destination)
  await nextTick()
  if (!mounted || tourIndex.value !== index) return
  const section = document.getElementById(stop.id)
  if (presenting.value) {
    // Wait for the router's anchor scroll before framing the artwork.
    requestAnimationFrame(() => {
      if (!presenting.value || tourIndex.value !== index) return
      section?.querySelector('.character-selector, .story-visual, .cinema-stage, .weapon-stage, .poster-spread, .ember-finale')
        ?.scrollIntoView({ block: 'center', behavior: 'instant' })
    })
  } else section?.scrollIntoView({ block: 'start', behavior: 'instant' })
  // Keep the same keyboard target available at both ends of the route.
  tourDock.value?.focus({ preventScroll: true })
  if (automatic.value) {
    if (stop.id === 'story') activeChapter.value = 0
    if (stop.id === 'gallery') selectFrame(0)
    if (stop.id === 'seasons') selectedSeason.value = 0
    if (stop.id === 'credits') finale.value?.illuminate()
    scheduleTour()
  }
}
function focusTourSection(scroll = false) {
  const section = document.getElementById(tourStop.value?.id)
  if (scroll) section?.scrollIntoView({ block: 'start', behavior: 'instant' })
  section?.focus({ preventScroll: true })
}
function closeTour() {
  focusTourSection()
  clearTimeout(tourTimer)
  automatic.value = false
  presenting.value = false
  leaveFullscreen()
  tourIndex.value = -1
}
async function startTourAfterOpening() {
  openingFilm.value = false
  await nextTick()
  if (mounted) goToStop(0)
}
async function closeOpening() {
  openingFilm.value = false
  await nextTick()
  openingButton.value?.focus({ preventScroll: true })
}
const activeChapter = ref(0)
const reading = ref(false)
const storyPlaying = ref(false)
const resumeChapter = ref(null)
try {
  const saved = localStorage.getItem('reading-chapter')
  resumeChapter.value = chapters.find(chapter => chapter.id === saved)
} catch { /* 当前页面仍可阅读 */ }
const chapter = computed(() => chapters[activeChapter.value])
let chapterTimer
function stepChapter(direction) {
  activeChapter.value = (activeChapter.value + direction + chapters.length) % chapters.length
}
function scheduleChapter() {
  clearTimeout(chapterTimer)
  if (!storyPlaying.value || document.hidden) return
  chapterTimer = setTimeout(() => {
    if (activeChapter.value === chapters.length - 1) storyPlaying.value = false
    else stepChapter(1)
  }, 9000)
}
function toggleStory() {
  if (!storyPlaying.value && activeChapter.value === chapters.length - 1) activeChapter.value = 0
  storyPlaying.value = !storyPlaying.value
}
watch(storyPlaying, scheduleChapter)
watch(activeChapter, () => {
  scheduleChapter()
  if (automatic.value) return
  resumeChapter.value = chapter.value
  try { localStorage.setItem('reading-chapter', chapter.value.id) } catch { /* 仅保留当前会话 */ }
})
function readStory() {
  automatic.value = false
  reading.value = true
}
function closeReading() {
  reading.value = false
  storyPlaying.value = false
}
const activeAct = computed(() => storyActs.find(act => activeChapter.value >= act.start && activeChapter.value < act.end))
const storyPages = ref(null)
watch(activeChapter, () => storyPages.value?.scrollTo({ top: 0, behavior: 'instant' }), { flush: 'post' })
const selectedSeason = ref(0)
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
  scheduleTour()
  scheduleChapter()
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
let introTimer
let motionContext
let motionRequest = 0
let mounted = false

function skipIntro() {
  intro.value = false
  try { sessionStorage.setItem('intro-seen', 'true') } catch { /* 当前会话仍可浏览 */ }
  clearTimeout(introTimer)
}
function onHeroMove(event) {
  if (props.reduced || matchMedia('(pointer: coarse)').matches) return
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--hero-x', `${((event.clientX - rect.left) / rect.width - .5) * 18}px`)
  event.currentTarget.style.setProperty('--hero-y', `${((event.clientY - rect.top) / rect.height - .5) * 12}px`)
  event.currentTarget.style.setProperty('--pointer-x', `${((event.clientX - rect.left) / rect.width) * 100}%`)
  event.currentTarget.style.setProperty('--pointer-y', `${((event.clientY - rect.top) / rect.height) * 100}%`)
}
function onHeroLeave(event) {
  for (const key of ['--hero-x', '--hero-y', '--pointer-x', '--pointer-y']) event.currentTarget.style.removeProperty(key)
}
function startCoverGesture(event) {
  if (!event.isPrimary || event.button !== 0 || event.target.closest('a, button')) return
  coverPointer = event
  event.currentTarget.setPointerCapture(event.pointerId)
}
function endCoverGesture(event) {
  const start = coverPointer
  if (start?.pointerId !== event.pointerId) return
  coverPointer = null
  const distance = event.clientX - start.clientX
  if (Math.abs(distance) >= 26 && Math.abs(distance) >= Math.abs(event.clientY - start.clientY)) {
    stepHeroShot(distance < 0 ? 1 : -1)
  }
}
async function setupMotion() {
  motionContext?.revert()
  motionContext = null
  const request = ++motionRequest
  if (props.reduced || !mounted) return
  try {
    const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')])
    if (request !== motionRequest || !mounted || props.reduced) return
    gsap.registerPlugin(ScrollTrigger)
    motionContext = gsap.context(() => {
      gsap.fromTo('.hero-word i', { yPercent: 115, opacity: 0, rotate: 5 }, { yPercent: 0, opacity: 1, rotate: 0, duration: 1.05, ease: 'power3.out', stagger: .09, delay: .14 })
      page.value.querySelectorAll('.section-heading, .weapon-copy').forEach(element => {
        gsap.fromTo(element, { opacity: 0, y: 35 }, { opacity: 1, y: 0, duration: .8, ease: 'power2.out', scrollTrigger: { trigger: element, start: 'top 90%', once: true } })
      })
    }, page.value)
  } catch {
    motionContext?.revert()
    motionContext = null
    page.value?.querySelectorAll('.hero-word i, .section-heading, .weapon-copy').forEach(element => { element.style.opacity = ''; element.style.transform = '' })
  }
}
watch(() => props.reduced, value => { if (value) { stopFilm(); if (intro.value) skipIntro() } setupMotion() })
watch(() => router.currentRoute.value.hash, hash => {
  if (tourStop.value && hash !== '#' + tourStop.value.id) closeTour()
  const chapter = chapters.findIndex(item => '#' + item.id === hash)
  const act = storyActs.find(item => '#act-' + item.id === hash)
  if (chapter >= 0) activeChapter.value = chapter
  else if (act) activeChapter.value = act.start
}, { immediate: true })
onMounted(() => {
  mounted = true
  document.title = '刺客伍六七 · 暗影之境'
  try { intro.value = !router.currentRoute.value.hash && !props.reduced && !sessionStorage.getItem('intro-seen') } catch { intro.value = false }
  if (intro.value) introTimer = setTimeout(skipIntro, 850)
  setupMotion()
  filmObserver = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && !lightboxOpen.value) stopFilm() })
  filmObserver.observe(filmDesk.value)
  showCurrentThumbnail()
  document.addEventListener('visibilitychange', onFilmVisibility)
  document.addEventListener('fullscreenchange', fullscreenChanged)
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
  clearTimeout(tourTimer)
  clearTimeout(chapterTimer)
  presenting.value = false
  document.removeEventListener('fullscreenchange', fullscreenChanged)
  leaveFullscreen()
  document.removeEventListener('visibilitychange', onFilmVisibility)
  if (lightboxOpen.value) { scrollLock.unlock(); document.querySelector('#app').inert = previousInert }
  stopFrameNavigation()
  mounted = false
  motionRequest++
  motionContext?.revert()
  clearTimeout(introTimer)
  clearTimeout(idleTimer)
})
</script>

<template>
  <main id="main" ref="page" class="home-page" tabindex="-1" @keydown.esc="presenting ? closeTour() : tourDock?.focus({ preventScroll: true })" @pointerdown="pauseOnInteraction">
    <IntroBlade v-if="intro" @finish="skipIntro" />
    <OpeningFilm v-if="openingFilm" :scenes="heroScenes" :reduced="reduced" @close="closeOpening" @continue="startTourAfterOpening" />
    <section class="hero scroll-cover" @pointermove="onHeroMove" @pointerleave="onHeroLeave" aria-labelledby="hero-title">
      <div class="hero-inner shell">
        <div class="hero-copy">
          <h1 id="hero-title" aria-label="刺客伍六七"><span aria-hidden="true">刺客</span><strong class="hero-word" aria-hidden="true"><i v-for="glyph in ['伍', '六', '七']" :key="glyph">{{ glyph }}</i></strong></h1>
          <p class="hero-tagline">忘了自己是谁，仍要决定为谁出手。</p>
          <div class="hero-actions"><button class="blade-button tour-start" type="button" @click="goToStop(0)">进入展厅</button><button class="presentation-start" type="button" @click="startPresentation">全屏演示</button><RouterLink class="hero-story-link" to="/#characters">人物档案</RouterLink></div>
        </div>
        <div class="cover-exhibit" @keydown.left.prevent="stepHeroShot(-1)" @keydown.right.prevent="stepHeroShot(1)">
          <div class="cover-picture" :style="{ '--shot-glow': heroScene.glow }"
            @pointerdown="startCoverGesture" @pointerup="endCoverGesture" @lostpointercapture="coverPointer = null" @dragstart.prevent>
            <Transition name="cover-shot" :css="!reduced" @before-leave="element => element.setAttribute('aria-hidden', 'true')" @leave-cancelled="element => element.removeAttribute('aria-hidden')">
              <div :key="heroShot" class="cover-frame" :data-shot="heroShot"
                :style="{ '--cover-source': `url('${assetUrl(heroScene.image)}')`, '--cover-position': heroScene.position, '--cover-mobile-position': heroScene.mobilePosition }">
                <img class="hero-image" :src="assetUrl(heroScene.image)" :alt="heroScene.alt" :fetchpriority="heroShot === 0 ? 'high' : 'auto'" draggable="false" />
              </div>
            </Transition>
            <div class="cover-haze" aria-hidden="true"></div>
            <div class="hero-shade" aria-hidden="true"></div>
            <CoverAsh :shot="heroShot" :reduced="reduced" :quality="quality" />
            <div class="cover-note" aria-live="polite"><strong>{{ heroScene.title }}</strong><span>{{ heroScene.caption }}</span></div>
          </div>
          <div class="cover-controls shell">
            <div class="hero-shots" role="group" aria-label="切换卷首画面">
              <button v-for="(scene, index) in heroScenes" :key="scene.title" type="button" :aria-pressed="heroShot === index" @click="selectHeroShot(index)">{{ scene.title }}</button>
              <button ref="openingButton" class="opening-trigger" type="button" aria-haspopup="dialog" @click="openingFilm = true">看片头</button>
            </div>
            <div class="cover-arrows" role="group" aria-label="切换镜头">
              <button type="button" aria-label="上一幅" @click="stepHeroShot(-1)">上一幅</button>
              <button type="button" aria-label="下一幅" @click="stepHeroShot(1)">下一幅</button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <CharacterArchive ref="cast" :reduced="reduced" />
    <section id="story" class="story-section" aria-labelledby="story-title" tabindex="-1">
      <div class="shell">
        <SectionHeading title="三幕分镜" description="从发廊的日常走进暗影组织，再回到伍六七想守护的人。下文含剧透。" id="story-title" />
        <div class="reading-tools">
          <button v-if="resumeChapter && resumeChapter.id !== chapter.id" type="button" @click="activeChapter = chapters.findIndex(item => item.id === resumeChapter.id)">续读《{{ resumeChapter.title }}》</button>
          <button type="button" aria-haspopup="dialog" @click="readStory">沉浸阅读</button>
        </div>
        <div class="story-atlas" :style="{ '--chapter-index': activeChapter }" :class="`act-${activeAct.id}`"
          @keydown.left.prevent="activeChapter = Math.max(0, activeChapter - 1)" @keydown.right.prevent="activeChapter = Math.min(chapters.length - 1, activeChapter + 1)">
          <nav class="story-program" aria-label="选择一幕">
            <button v-for="act in storyActs" :id="`act-${act.id}`" :key="act.id" type="button" :aria-pressed="activeAct.id === act.id" @click="activeChapter = act.start">
              <strong>{{ act.title }}</strong>
            </button>
          </nav>
          <div class="story-stage">
            <Transition name="atlas-frame">
              <figure :key="activeChapter" class="story-visual">
                <button type="button" aria-haspopup="dialog" :aria-label="'查看完整分镜：' + chapter.title" @click="readStory">
                  <img :src="assetUrl(chapter.image)" alt="" loading="lazy" decoding="async" />
                </button>
              </figure>
            </Transition>
            <div ref="storyPages" class="story-pages" data-lenis-prevent tabindex="0" role="region" aria-label="分镜文字">
              <header class="atlas-act"><p>{{ activeAct.description }}</p></header>
              <article v-for="(chapter, index) in chapters" v-show="activeChapter === index" :id="chapter.id" :key="chapter.id" class="story-chapter" :aria-labelledby="`${chapter.id}-title`">
                <div class="story-copy">
                  <h4 :id="`${chapter.id}-title`">{{ chapter.title }}</h4>
                  <div class="reading-note"><p>{{ chapter.readingNote }}</p></div>
                  <details class="chapter-original"><summary>阅读原站正文</summary><p>{{ chapter.paragraph }}</p></details>
                  <RouterLink v-if="chapter.id === 'chapter-02'" class="archive-link" to="/character/qi">翻阅伍六七档案</RouterLink>
                  <RouterLink v-else-if="chapter.id === 'chapter-05'" class="archive-link" to="/#gallery" @click="selectFrame(1)">查看青凤与首领之战</RouterLink>
                  <RouterLink v-else-if="chapter.id === 'chapter-07'" class="archive-link" to="/#seasons" @click="selectedSeason = seasons.length - 1">查看记忆碎片海报</RouterLink>
                </div>
              </article>
            </div>
          </div>
          <nav class="chapter-rail" aria-label="剧情章节">
            <button v-for="(chapter, index) in chapters" :key="chapter.id" type="button" :aria-current="activeChapter === index ? 'step' : undefined" @click="activeChapter = index">
              <span>{{ chapter.title }}</span><img class="chapter-peek" :src="assetUrl(chapter.image)" loading="lazy" alt="" />
            </button>
          </nav>
        </div>
      </div>
    </section>

    <ExhibitDialog v-if="reading" :title="chapter.title" @close="closeReading"
      @keydown.left.prevent="stepChapter(-1)" @keydown.right.prevent="stepChapter(1)">
      <div class="reading-stage">
        <img :key="chapter.id" :src="assetUrl(chapter.image)" :alt="chapter.title" />
        <article :key="'page-' + chapter.id" aria-live="polite">
          <strong>{{ activeAct.title }}</strong>
          <p>{{ chapter.paragraph }}</p>
        </article>
      </div>
      <div class="poster-buttons">
        <button type="button" @click="stepChapter(-1)">上一章</button>
        <button type="button" :aria-pressed="storyPlaying" @click="toggleStory">{{ storyPlaying ? '暂停' : '自动播放' }}</button>
        <button type="button" @click="stepChapter(1)">下一章</button>
      </div>
    </ExhibitDialog>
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
                    <RouterLink v-if="activeScene.chapter" :to="'/#' + activeScene.chapter">阅读相关分镜</RouterLink>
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

    <section id="weapon" class="weapon-section" aria-labelledby="weapon-title" tabindex="-1">
      <div class="shell">
        <SectionHeading title="魔刀千刃" description="同一把刀，完整与离散的轮廓截然不同。转到侧面再拉动碎裂滑杆，可以看清碎片之间的深度。本站概念模型。" id="weapon-title" />
        <WeaponScene :presenting="automatic && tourStop?.id === 'weapon'" :reduced="reduced" :quality="quality" />
        <div class="weapon-guide" aria-label="展厅操作建议">
          <p><strong>观察轮廓</strong> 拖动刀身或用旋转按钮，从侧面看刀刃厚度。</p>
          <p><strong>比较结构</strong> 把滑杆拉到一半，观察碎片与刀柄之间的距离。</p>
          <p><strong>观看重组</strong> 播放觉醒演出，或者手动碎裂再重组。</p>
        </div>
      </div>
    </section>

    <section id="seasons" class="seasons-section" aria-labelledby="seasons-title" tabindex="-1">
      <div class="shell"><SectionHeading title="海报里的故事" description="拖动海报切换，翻到背面读故事。" id="seasons-title" />
        <PosterGallery v-model="selectedSeason" />
      </div>
    </section>

    <section id="credits" class="credits-section" aria-labelledby="credits-title" tabindex="-1">
      <EmberFinale ref="finale" :image="assetUrl(heroScenes[1].image)" :reduced="reduced" :quality="quality" />
      <div class="shell credits-inner">
        <div class="credits-copy">
          <SectionHeading title="散场之后" description="选一张图，回到相关档案、分镜或海报。" id="credits-title" />
        </div>
        <nav class="credits-revisit" aria-label="继续探索">
          <RouterLink to="/character/qi"><img :src="characterThumbnail(characters[0].image)" :srcset="characterSrcset(characters[0].image)" sizes="(max-width: 760px) 100vw, 520px" alt="" loading="lazy" /><span>重读伍六七档案</span></RouterLink>
          <RouterLink to="/#chapter-05"><img :src="filmThumbnail(gallery[1].image)" alt="" loading="lazy" /><span>重返迷雾深处</span></RouterLink>
          <RouterLink to="/#seasons" @click="selectedSeason = seasons.length - 1"><img :src="posterThumbnail(seasons[4].image)" alt="" loading="lazy" /><span>回看记忆碎片</span></RouterLink>
        </nav>
        <div class="credits-meta"><button type="button" @click="backToTop">回到片头</button></div>
      </div>
    </section>

    <span v-if="tourStop && !reduced" :key="tourStop.id" class="tour-cut" aria-hidden="true"></span>
    <aside v-if="tourStop" ref="tourDock" class="tour-dock" aria-label="导览控制" tabindex="-1"
      @keydown.left.prevent="goToStop(tourIndex - 1)" @keydown.right.prevent="goToStop(tourIndex + 1)" @keydown.esc.stop="closeTour">
      <div class="tour-status" aria-live="polite">
        <div><span class="tour-position">第 {{ tourIndex + 1 }} 站，共 {{ tourStops.length }} 站</span> <strong>{{ tourStop.title }}</strong></div>
        <p>{{ tourStop.cue }}</p>
      </div>
      <div class="tour-controls">
        <button v-if="presenting" class="auto-toggle" type="button" :aria-pressed="automatic" @click="automatic = !automatic">{{ automatic ? '暂停' : '继续' }}</button>
        <button v-else type="button" @click="focusTourSection(true)">浏览内容</button>
        <button type="button" aria-label="上一站" :disabled="tourIndex === 0" @click="goToStop(tourIndex - 1)">上一站</button>
        <button v-if="tourIndex < tourStops.length - 1" class="tour-next" type="button" @click="goToStop(tourIndex + 1)">下一站</button>
        <button v-else class="tour-next" type="button" @click="closeTour">完成导览</button>
        <button type="button" aria-label="退出导览" @click="closeTour">退出</button>
      </div>
    </aside>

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
  </main>
</template>
