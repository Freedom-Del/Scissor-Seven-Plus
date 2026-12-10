<script setup>
import { computed, inject, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { characters } from '../data/characters.js'
import { favorites, toggleFavorite } from '../data/favorites.js'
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
async function goToStop(index) {
  const stop = tourStops[index]
  if (!stop) return
  const wasActive = tourIndex.value >= 0
  tourIndex.value = index
  stopFilm()
  // Replace intermediate stops so a presentation does not fill the browser history.
  const destination = { path: '/', hash: `#${stop.id}` }
  const navigate = wasActive ? router.replace : router.push
  await navigate(destination)
  await nextTick()
  if (!mounted || tourIndex.value !== index) return
  document.getElementById(stop.id)?.scrollIntoView({ block: 'start', behavior: 'instant' })
  // Keep the same keyboard target available at both ends of the route.
  tourDock.value?.focus({ preventScroll: true })
}
function focusTourSection(scroll = false) {
  const section = document.getElementById(tourStop.value?.id)
  if (scroll) section?.scrollIntoView({ block: 'start', behavior: 'instant' })
  section?.focus({ preventScroll: true })
}
function closeTour() {
  focusTourSection()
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
const selectedCharacter = ref(0)
const activeCharacter = computed(() => characters[selectedCharacter.value])
const showFavorites = ref(false)
const visibleCharacters = computed(() => showFavorites.value ? characters.filter(person => favorites.value.includes(person.id)) : characters)
const activeChapter = ref(0)
const activeAct = computed(() => storyActs.find(act => activeChapter.value >= act.start && activeChapter.value < act.end))
const castImageSizes = '(max-width: 760px) 36vw, 26vw'
let selectionRequest = 0
async function selectCharacter(index) {
  const request = ++selectionRequest
  const image = new Image()
  image.sizes = castImageSizes
  image.srcset = characterSrcset(characters[index].image)
  image.src = assetUrl(characters[index].image)
  try { await image.decode() } catch { /* 原图失败时仍允许进入文字档案 */ }
  if (request !== selectionRequest) return
  selectedCharacter.value = index
  try { sessionStorage.setItem('selected-character', characters[index].id) } catch { /* 当前页面仍可使用 */ }
  await nextTick()
  const button = page.value?.querySelector(`.character-selector [data-index="${index}"]`)
  const selector = button?.parentElement
  if (selector && selector.scrollWidth > selector.clientWidth) {
    selector.scrollLeft += button.getBoundingClientRect().left - selector.getBoundingClientRect().left - 8
  }
}
function onSelectorKey(event, index) {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
  event.preventDefault()
  const position = visibleCharacters.value.findIndex(person => person.id === characters[index].id)
  const next = visibleCharacters.value[(position + (event.key === 'ArrowRight' ? 1 : -1) + visibleCharacters.value.length) % visibleCharacters.value.length]
  if (!next) return
  const nextIndex = characters.indexOf(next)
  page.value?.querySelector(`.character-selector [data-index="${nextIndex}"]`)?.focus()
  selectCharacter(nextIndex)
}
watch(visibleCharacters, list => {
  if (list.length && !list.includes(activeCharacter.value)) selectCharacter(characters.indexOf(list[0]))
})
const selectedSeason = ref(0)
const activeSeason = computed(() => seasons[selectedSeason.value])
function stepSeason(direction) { selectedSeason.value = (selectedSeason.value + direction + seasons.length) % seasons.length }
function onSeasonKey(event) { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); stepSeason(event.key === 'ArrowRight' ? 1 : -1) } }
const lightboxIndex = ref(-1)
const selectedFrame = ref(0)
const shotTypes = ['远景', '纵深', '对峙', '腾空', '运动', '特写']
const activeFrame = computed(() => gallery[selectedFrame.value])
const filmDesk = ref(null)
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
function onFilmVisibility() { if (document.hidden) stopFilm() }
const lightboxOriginal = ref(false)
const lightboxError = ref(false)
const imageRetry = ref(0)
const closeButton = ref(null)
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
function onTilt(event) {
  if (props.reduced || matchMedia('(pointer: coarse)').matches) return
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--tilt-x', `${((event.clientY - rect.top) / rect.height - .5) * -4}deg`)
  event.currentTarget.style.setProperty('--tilt-y', `${((event.clientX - rect.left) / rect.width - .5) * 4}deg`)
}
function resetTilt(event) {
  event.currentTarget.style.removeProperty('--tilt-x')
  event.currentTarget.style.removeProperty('--tilt-y')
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
  if (tourIndex.value >= 0 && !hash) tourIndex.value = -1
  const chapter = chapters.findIndex(item => '#' + item.id === hash)
  const act = storyActs.find(item => '#act-' + item.id === hash)
  if (chapter >= 0) activeChapter.value = chapter
  else if (act) activeChapter.value = act.start
}, { immediate: true })
onMounted(() => {
  mounted = true
  document.title = '刺客伍六七 · 暗影之境'
  try { const saved = characters.findIndex(character => character.id === sessionStorage.getItem('selected-character')); if (saved >= 0) selectedCharacter.value = saved } catch { /* 默认首位 */ }
  try { intro.value = !router.currentRoute.value.hash && !props.reduced && !sessionStorage.getItem('intro-seen') } catch { intro.value = false }
  if (intro.value) introTimer = setTimeout(skipIntro, 850)
  setupMotion()
  filmObserver = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) stopFilm() })
  filmObserver.observe(filmDesk.value)
  document.addEventListener('visibilitychange', onFilmVisibility)
})

async function openLightbox(index) {
  stopFilm()
  previousFocus = document.activeElement
  previousInert = document.querySelector('#app').inert
  lightboxIndex.value = index
  lightboxError.value = false
  scrollLock.lock()
  await nextTick()
  document.querySelector('#app').inert = true
  closeButton.value?.focus()
}
function closeLightbox() {
  lightboxIndex.value = -1
  scrollLock.unlock()
  document.querySelector('#app').inert = previousInert
  previousFocus?.focus()
}
function stepLightbox(direction) {
  lightboxIndex.value = (lightboxIndex.value + direction + gallery.length) % gallery.length
  lightboxError.value = false
}
function onLightboxKey(event) {
  if (event.key === 'Escape') closeLightbox()
  if (event.key === 'ArrowRight') stepLightbox(1)
  if (event.key === 'ArrowLeft') stepLightbox(-1)
  if (event.key === 'Tab') {
    const buttons = [...event.currentTarget.querySelectorAll('button')]
    const index = buttons.indexOf(document.activeElement)
    event.preventDefault()
    buttons[(index + (event.shiftKey ? buttons.length - 1 : 1)) % buttons.length].focus()
  }
}
function onTouchEnd(event) {
  const distance = event.changedTouches[0].screenX - touchStartX
  if (Math.abs(distance) > 40) stepLightbox(distance < 0 ? 1 : -1)
}
onUnmounted(() => {
  stopFilm()
  filmObserver?.disconnect()
  document.removeEventListener('visibilitychange', onFilmVisibility)
  if (lightboxIndex.value >= 0) { scrollLock.unlock(); document.querySelector('#app').inert = previousInert }
  mounted = false
  motionRequest++
  motionContext?.revert()
  clearTimeout(introTimer)
})
</script>

<template>
  <main id="main" ref="page" class="home-page" tabindex="-1" @keydown.esc="tourDock?.focus({ preventScroll: true })">
    <IntroBlade v-if="intro" @finish="skipIntro" />
    <OpeningFilm v-if="openingFilm" :scenes="heroScenes" :reduced="reduced" @close="closeOpening" @continue="startTourAfterOpening" />
    <section class="hero scroll-cover" aria-labelledby="hero-title">
      <div class="hero-inner shell">
        <div class="hero-copy">
          <span class="cover-imprint">暗影之境</span>
          <h1 id="hero-title" aria-label="刺客伍六七"><span aria-hidden="true">刺客</span><strong class="hero-word" aria-hidden="true"><i v-for="glyph in ['伍', '六', '七']" :key="glyph">{{ glyph }}</i></strong></h1>
          <p class="hero-tagline">忘了自己是谁，仍要决定为谁出手。</p>
          <div class="hero-actions"><button class="blade-button tour-start" type="button" @click="goToStop(0)">进入展厅 <span aria-hidden="true">↗</span></button><RouterLink class="hero-story-link" to="/#characters">人物档案 ↓</RouterLink></div>
        </div>
        <div class="cover-exhibit" @keydown.left.prevent="stepHeroShot(-1)" @keydown.right.prevent="stepHeroShot(1)">
          <div class="cover-picture" @pointermove="onHeroMove" @pointerleave="onHeroLeave"
            @pointerdown="startCoverGesture" @pointerup="endCoverGesture" @lostpointercapture="coverPointer = null" @dragstart.prevent>
            <Transition name="cover-shot" :css="!reduced" @before-leave="element => element.setAttribute('aria-hidden', 'true')" @leave-cancelled="element => element.removeAttribute('aria-hidden')">
              <div :key="heroShot" class="cover-frame" :data-shot="heroShot"
                :style="{ '--cover-source': `url('${assetUrl(heroScene.image)}')`, '--cover-position': heroScene.position, '--cover-mobile-position': heroScene.mobilePosition }">
                <img class="hero-image" :src="assetUrl(heroScene.image)" :alt="heroScene.alt" :fetchpriority="heroShot === 0 ? 'high' : 'auto'" draggable="false" />
              </div>
            </Transition>
            <div class="hero-shade" aria-hidden="true"></div>
            <CoverAsh :shot="heroShot" :reduced="reduced" :quality="quality" />
            <div class="cover-note" aria-live="polite"><small>0{{ heroShot + 1 }} / 03</small><strong>{{ heroScene.title }}</strong><span>{{ heroScene.caption }}</span></div>
          </div>
          <div class="cover-controls shell">
            <div class="hero-shots" role="group" aria-label="切换卷首画面">
              <button v-for="(scene, index) in heroScenes" :key="scene.title" type="button" :aria-pressed="heroShot === index" @click="selectHeroShot(index)"><small>0{{ index + 1 }}</small>{{ scene.title }}</button>
              <button ref="openingButton" class="opening-trigger" type="button" aria-haspopup="dialog" @click="openingFilm = true"><span aria-hidden="true">▶</span> 看片头</button>
            </div>
            <div class="cover-arrows" role="group" aria-label="切换镜头">
              <button type="button" aria-label="上一幅" @click="stepHeroShot(-1)">←</button>
              <button type="button" aria-label="下一幅" @click="stepHeroShot(1)">→</button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="characters" class="characters-section" aria-labelledby="characters-title" tabindex="-1">
      <div class="shell">
      <SectionHeading number="01" label="THE ASSASSINS" title="暗影人物档案" description="从伍六七到青凤，翻看七位角色在原站留下的肖像、语录与回顾。" id="characters-title" />
      <div class="cast-archive">
        <div class="cast-index">
          <div class="character-filters" role="group" aria-label="筛选刺客档案"><button type="button" :aria-pressed="!showFavorites" @click="showFavorites = false">全部 {{ characters.length }}</button><button type="button" :aria-pressed="showFavorites" @click="showFavorites = true">已收藏 {{ favorites.length }}</button></div>
          <div class="character-selector" role="group" aria-label="选择刺客">
            <button v-for="person in visibleCharacters" :key="person.id" :data-index="characters.indexOf(person)" type="button" :aria-pressed="activeCharacter === person" :style="{ '--portrait-accent': person.accent }" @click="selectCharacter(characters.indexOf(person))" @keydown="onSelectorKey($event, characters.indexOf(person))">
              <img :src="characterThumbnail(person.image)" :srcset="characterSrcset(person.image)" :sizes="activeCharacter === person ? castImageSizes : '110px'" alt="" loading="lazy" decoding="async" />
              <span>{{ String(person.index).padStart(2, '0') }} <span v-if="favorites.includes(person.id)" class="favorite-mark" aria-label="已收藏">★</span></span><strong>{{ person.name }}</strong>
            </button>
          </div>
          <p v-if="showFavorites && !visibleCharacters.length" class="character-empty">还没有收藏的角色。<button type="button" @click="showFavorites = false">查看全部档案</button></p>
        </div>
      <div class="character-showcase" :data-character="activeCharacter.id" :style="{ '--accent': activeCharacter.accent }" @pointermove="onTilt" @pointerleave="resetTilt">
        <div class="character-showcase-copy">
          <div aria-live="polite"><span class="eyebrow">{{ activeCharacter.en }}</span><h3>{{ activeCharacter.name }}</h3></div>
          <p>{{ activeCharacter.archiveLead }}</p>
          <figure class="cast-quote"><blockquote>{{ activeCharacter.quotes[0] }}</blockquote><figcaption>原站收录语录</figcaption></figure>
          <div class="character-actions"><RouterLink class="blade-button" :to="`/character/${activeCharacter.id}`">查看完整档案 <span aria-hidden="true">↗</span></RouterLink><button class="favorite-button" type="button" :aria-pressed="favorites.includes(activeCharacter.id)" @click="toggleFavorite(activeCharacter.id)">{{ favorites.includes(activeCharacter.id) ? '★ 已收藏' : '☆ 收藏角色' }}</button><RouterLink class="cast-story-link" to="/#story">进入剧情 ↗</RouterLink></div>
        </div>
      </div>
      </div>
      </div>
    </section>

    <section id="story" class="story-section" aria-labelledby="story-title" tabindex="-1">
      <div class="shell">
        <SectionHeading number="02" label="THE STORY" title="三幕分镜" description="从发廊的日常走进暗影组织，再回到伍六七想守护的人。下文含剧透。" id="story-title" />
        <div class="story-atlas" :class="`act-${activeAct.id}`"
          @keydown.left.prevent="activeChapter = Math.max(0, activeChapter - 1)" @keydown.right.prevent="activeChapter = Math.min(chapters.length - 1, activeChapter + 1)">
          <nav class="story-program" aria-label="选择一幕">
            <button v-for="(act, index) in storyActs" :id="`act-${act.id}`" :key="act.id" type="button" :aria-pressed="activeAct.id === act.id" @click="activeChapter = act.start">
              <small>第 {{ index + 1 }} 幕</small><strong>{{ act.title }}</strong>
            </button>
          </nav>
          <div class="story-stage">
            <Transition name="atlas-frame">
              <figure :key="activeChapter" class="story-visual"><img :src="assetUrl(chapters[activeChapter].image)" alt="" loading="lazy" decoding="async" /></figure>
            </Transition>
            <div class="story-pages">
              <header class="atlas-act"><span> {{ activeAct.title }}</span><p>{{ activeAct.description }}</p></header>
              <article v-for="(chapter, index) in chapters" v-show="activeChapter === index" :id="chapter.id" :key="chapter.id" class="story-chapter" :aria-labelledby="`${chapter.id}-title`">
                <div class="story-copy">
                  <span class="eyebrow">第 {{ index + 1 }} 章 / {{ chapters.length }}</span>
                  <h4 :id="`${chapter.id}-title`">{{ chapter.title }}</h4>
                  <div class="reading-note"><p>{{ chapter.readingNote }}</p></div>
                  <details class="chapter-original"><summary>阅读原站正文</summary><p>{{ chapter.paragraph }}</p></details>
                  <RouterLink v-if="chapter.id === 'chapter-02'" class="archive-link" to="/character/qi">翻阅伍六七档案 ↗</RouterLink>
                  <RouterLink v-else-if="chapter.id === 'chapter-05'" class="archive-link" to="/#gallery" @click="selectFrame(1)">看静帧 · 青凤与首领之战 ↗</RouterLink>
                  <RouterLink v-else-if="chapter.id === 'chapter-07'" class="archive-link" to="/#seasons" @click="selectedSeason = seasons.length - 1">看海报 · 记忆碎片 ↗</RouterLink>
                </div>
              </article>
            </div>
          </div>
          <nav class="chapter-rail" aria-label="剧情章节">
            <button v-for="(chapter, index) in chapters" :key="chapter.id" type="button" :aria-current="activeChapter === index ? 'step' : undefined" @click="activeChapter = index">
              <small>{{ String(index + 1).padStart(2, '0') }}</small><span>{{ chapter.title }}</span>
            </button>
          </nav>
        </div>
      </div>
    </section>

    <section id="gallery" class="gallery-section" aria-labelledby="gallery-title" tabindex="-1">
      <div class="shell">
      <SectionHeading number="03" label="BATTLE ARCHIVE" title="逐帧看名场面" description="从远景对峙到近身特写，沿着镜头读这六张原站静帧。" id="gallery-title" />
      <div ref="filmDesk" class="cinema-desk" :class="{ 'cinema-playing': filmPlaying }" @keydown.left.prevent="stepFrame(-1)" @keydown.right.prevent="stepFrame(1)">
      <div class="cinema-stage">
        <div class="cinema-image">
          <img :key="selectedFrame" :src="assetUrl(activeFrame.image)" :alt="activeFrame.title" loading="lazy" decoding="async" />
          <span :key="'cut-' + selectedFrame" class="film-flare" aria-hidden="true"></span>
          <div class="film-meter" role="group" aria-label="跳转到镜头" :style="{ '--film-duration': filmDuration + 'ms', '--film-elapsed': filmElapsed + 'ms', '--film-fraction': filmElapsed / filmDuration }">
            <button v-for="(shot, index) in gallery" :key="shot.image" type="button" :aria-label="`镜头 ${index + 1}：${shot.title}`" :aria-current="index === selectedFrame ? 'step' : undefined" :class="{ 'film-past': index < selectedFrame, 'film-current': index === selectedFrame }" @click="selectFrame(index)">
              <span class="film-track" aria-hidden="true"><b v-if="index === selectedFrame"></b></span>
            </button>
          </div>
        </div>
        <div class="cinema-info">
          <div :aria-live="filmPlaying ? 'off' : 'polite'"><span class="eyebrow">{{ shotTypes[selectedFrame] }} · 镜头 {{ selectedFrame + 1 }} / {{ gallery.length }}</span><h3>{{ activeFrame.title }}</h3><p>{{ activeFrame.visualNote }}</p></div>
          <div class="cinema-controls"><button type="button" aria-label="上一张静帧" @click="stepFrame(-1)">←</button><button type="button" aria-label="下一张静帧" @click="stepFrame(1)">→</button><button v-if="!reduced" class="film-play" type="button" :aria-pressed="filmPlaying" aria-label="静帧连映" @click="toggleFilm">{{ filmLabel }}</button><button class="cinema-open" type="button" @click="openLightbox(selectedFrame)">放大查看 ↗</button></div>
        </div>
      </div>
      <div class="gallery-grid" aria-label="选择名场面静帧"><button v-for="(item, index) in gallery" :key="item.image" type="button" class="gallery-item" :aria-label="`查看静帧：${item.title}`" :aria-pressed="selectedFrame === index" @click="selectFrame(index)"><img :src="filmThumbnail(item.image)" :alt="item.title" loading="lazy" decoding="async" /><span class="gallery-caption"><small>{{ String(index + 1).padStart(2, '0') }} / 06</small><strong>{{ item.title }}</strong></span></button></div>
      </div>
      </div>
    </section>

    <section id="weapon" class="weapon-section" aria-labelledby="weapon-title" tabindex="-1">
      <div class="shell">
        <SectionHeading number="04" label="CONCEPT WEAPON" title="魔刀千刃" accent=" · 碎刃实验室" description="同一把刀，完整与离散的轮廓截然不同。转到侧面再拉动碎裂滑杆，可以看清碎片之间的深度。本站概念模型。" id="weapon-title" />
        <WeaponScene :reduced="reduced" :quality="quality" />
        <div class="weapon-guide" aria-label="展厅操作建议">
          <p><strong>观察轮廓</strong> 拖动刀身或用旋转按钮，从侧面看刀刃厚度。</p>
          <p><strong>比较结构</strong> 把滑杆拉到一半，观察碎片与刀柄之间的距离。</p>
          <p><strong>观看重组</strong> 播放觉醒演出，或者手动碎裂再重组。</p>
        </div>
      </div>
    </section>

    <section id="seasons" class="seasons-section" aria-labelledby="seasons-title" tabindex="-1">
      <div class="shell"><SectionHeading number="05" label="POSTER TIMELINE" title="海报里的故事" description="五张海报沿用原站收录顺序。逐张比较它们怎样用色彩、人物和留白改变叙事气氛。" id="seasons-title" />
        <div class="poster-exhibit" @keydown="onSeasonKey">
          <div class="poster-main"><button type="button" aria-label="上一张海报" @click="stepSeason(-1)">←</button><img :key="activeSeason.image" :src="assetUrl(activeSeason.image)" :alt="`${activeSeason.title} 原站海报`" loading="lazy" decoding="async" /><button type="button" aria-label="下一张海报" @click="stepSeason(1)">→</button></div>
          <div class="poster-copy">
            <div aria-live="polite"><span class="eyebrow">原站海报 {{ selectedSeason + 1 }} / {{ seasons.length }}</span><h3>{{ activeSeason.title }}</h3><p>{{ activeSeason.visualNote }}</p></div>
            <div class="season-track" role="group" aria-label="选择海报"><button v-for="(item, index) in seasons" :key="item.image" type="button" class="season-tab" :class="{ 'season-tab-active': selectedSeason === index }" :aria-label="`第 ${index + 1} 张：${item.title}`" :aria-pressed="selectedSeason === index" @click="selectedSeason = index"><img :src="posterThumbnail(item.image)" alt="" loading="lazy" decoding="async" /><span>{{ String(index + 1).padStart(2, '0') }}</span></button></div>
            <small>展示顺序取自原站，年份与官方季数尚未核实。</small>
          </div>
        </div>
      </div>
    </section>

    <section id="credits" class="credits-section" aria-labelledby="credits-title" tabindex="-1">
      <EmberFinale :image="assetUrl(heroScenes[1].image)" :reduced="reduced" :quality="quality" />
      <div class="shell credits-inner">
        <div class="credits-copy">
          <SectionHeading number="06" label="AFTER THE SHOW" title="散场之后" description="选一张图，回到相关档案、分镜或海报。" id="credits-title" />
        </div>
        <nav class="credits-revisit" aria-label="继续探索">
          <RouterLink to="/character/qi"><img :src="characterThumbnail(characters[0].image)" :srcset="characterSrcset(characters[0].image)" sizes="(max-width: 760px) 100vw, 520px" alt="" loading="lazy" /><span>重读伍六七档案 ↗</span></RouterLink>
          <RouterLink to="/#chapter-05"><img :src="filmThumbnail(gallery[1].image)" alt="" loading="lazy" /><span>重返迷雾深处 ↗</span></RouterLink>
          <RouterLink to="/#seasons" @click="selectedSeason = seasons.length - 1"><img :src="posterThumbnail(seasons[4].image)" alt="" loading="lazy" /><span>回看记忆碎片 ↗</span></RouterLink>
        </nav>
        <div class="credits-meta"><small>原站署名：heyunjian © 2024.12.17 My Html<br>人物、剧情与语录沿用原站文案。导读与画面解读为本站撰写。<br>非官方粉丝作品 · 图片公开发布许可待核实</small><button type="button" @click="backToTop">回到片头 ↑</button></div>
      </div>
    </section>

    <span v-if="tourStop && !reduced" :key="tourStop.id" class="tour-cut" aria-hidden="true"></span>
    <aside v-if="tourStop" ref="tourDock" class="tour-dock" aria-label="导览控制" tabindex="-1"
      @keydown.left.prevent="goToStop(tourIndex - 1)" @keydown.right.prevent="goToStop(tourIndex + 1)" @keydown.esc.stop="closeTour">
      <div class="tour-status" aria-live="polite">
        <div><small>{{ tourIndex + 1 }} / {{ tourStops.length }}</small> <strong>{{ tourStop.title }}</strong></div>
        <p>{{ tourStop.cue }}</p>
      </div>
      <div class="tour-controls">
        <button type="button" @click="focusTourSection(true)">浏览内容</button>
        <button type="button" aria-label="上一站" :disabled="tourIndex === 0" @click="goToStop(tourIndex - 1)">←</button>
        <button v-if="tourIndex < tourStops.length - 1" class="tour-next" type="button" @click="goToStop(tourIndex + 1)">下一站 →</button>
        <button v-else class="tour-next" type="button" @click="closeTour">完成导览</button>
        <button type="button" aria-label="退出导览" @click="closeTour">×</button>
      </div>
    </aside>

    <Teleport to="body"><div v-if="lightboxIndex >= 0" class="lightbox" role="dialog" aria-modal="true" :aria-label="`图片查看：${gallery[lightboxIndex].title}`" @click.self="closeLightbox" @keydown="onLightboxKey" @touchstart="touchStartX = $event.changedTouches[0].screenX" @touchend="onTouchEnd">
      <button ref="closeButton" class="lightbox-close" type="button" aria-label="关闭图片" @click="closeLightbox">关闭 ×</button>
      <button class="lightbox-prev" type="button" aria-label="上一张" @click="stepLightbox(-1)">←</button>
      <figure :class="{ 'lightbox-original': lightboxOriginal }"><img v-if="!lightboxError" :key="`${lightboxIndex}-${imageRetry}`" :src="assetUrl(gallery[lightboxIndex].image)" :alt="gallery[lightboxIndex].title" @error="lightboxError = true" /><div v-else class="lightbox-error">图片加载失败。<button type="button" @click="imageRetry++; lightboxError = false">重试</button></div><figcaption>{{ lightboxIndex + 1 }} / {{ gallery.length }} · {{ gallery[lightboxIndex].title }}</figcaption><button class="lightbox-fit" type="button" :aria-pressed="lightboxOriginal" @click="lightboxOriginal = !lightboxOriginal">{{ lightboxOriginal ? '适应窗口' : '查看原图比例' }}</button><div class="lightbox-thumbs" aria-label="选择图片"><button v-for="(item, index) in gallery" :key="item.image" type="button" :aria-label="`查看：${item.title}`" :aria-pressed="lightboxIndex === index" @click="lightboxIndex = index; lightboxError = false"><img :src="filmThumbnail(item.image)" alt="" loading="lazy" /></button></div></figure>
      <button class="lightbox-next" type="button" aria-label="下一张" @click="stepLightbox(1)">→</button>
    </div></Teleport>
  </main>
</template>
