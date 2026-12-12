<script setup>
import { computed, inject, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import IntroBlade from '../components/IntroBlade.vue'
import CoverAsh from '../components/CoverAsh.vue'
import OpeningFilm from '../components/OpeningFilm.vue'
import { chapters, gallery } from '../data/archive.js'
import { assetUrl } from '../utils/assetUrl.js'
const props = defineProps({ reduced: Boolean, quality: String })
const { start, startPresentation } = inject('tour')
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

async function startTourAfterOpening() {
  openingFilm.value = false
  await nextTick()
  if (mounted) start()
}
async function closeOpening() {
  openingFilm.value = false
  await nextTick()
  openingButton.value?.focus({ preventScroll: true })
}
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
    const { default: gsap } = await import('gsap')
    if (request !== motionRequest || !mounted || props.reduced) return
    motionContext = gsap.context(() => {
      gsap.fromTo('.hero-word i', { yPercent: 115, opacity: 0, rotate: 5 }, { yPercent: 0, opacity: 1, rotate: 0, duration: 1.05, ease: 'power3.out', stagger: .09, delay: .14 })
    }, page.value)
  } catch {
    motionContext?.revert()
    motionContext = null
    page.value?.querySelectorAll('.hero-word i').forEach(element => { element.style.opacity = ''; element.style.transform = '' })
  }
}
watch(() => props.reduced, value => { if (value && intro.value) skipIntro(); setupMotion() })
onMounted(() => {
  mounted = true
  try { intro.value = !props.reduced && !sessionStorage.getItem('intro-seen') } catch { intro.value = false }
  if (intro.value) introTimer = setTimeout(skipIntro, 850)
  setupMotion()
})
onUnmounted(() => {
  mounted = false
  motionRequest++
  motionContext?.revert()
  clearTimeout(introTimer)
})
</script>

<template>
    <IntroBlade v-if="intro" @finish="skipIntro" />
    <OpeningFilm v-if="openingFilm" :scenes="heroScenes" :reduced="reduced" @close="closeOpening" @continue="startTourAfterOpening" />
    <section ref="page" class="hero scroll-cover" @pointermove="onHeroMove" @pointerleave="onHeroLeave" aria-labelledby="hero-title">
      <div class="hero-inner shell">
        <div class="hero-copy">
          <h1 id="hero-title" aria-label="刺客伍六七"><span aria-hidden="true">刺客</span><strong class="hero-word" aria-hidden="true"><i v-for="glyph in ['伍', '六', '七']" :key="glyph">{{ glyph }}</i></strong></h1>
          <p class="hero-tagline">忘了自己是谁，仍要决定为谁出手。</p>
          <div class="hero-actions"><button class="blade-button tour-start" type="button" @click="start">开始导览</button><button class="presentation-start" type="button" @click="startPresentation">全屏演示</button><RouterLink class="hero-story-link" to="/characters">人物档案</RouterLink></div>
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
</template>
