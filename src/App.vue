<script setup>
import { computed, onMounted, onUnmounted, provide, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { characters } from './data/characters.js'
import { pages } from './data/pages.js'
import { version } from '../package.json'
import PointerFeedback from './components/PointerFeedback.vue'
import ExhibitTools from './components/ExhibitTools.vue'
import BladeTransition from './components/BladeTransition.vue'

const route = useRoute()
const shadow = ref(false)
let taps = 0, lastTap = 0
function tapSeal(event) {
  if (event.timeStamp - lastTap > 1200) taps = 0
  lastTap = event.timeStamp
  if (++taps === 7) {
    shadow.value = !shadow.value
    taps = 0
  }
}
const menu = ref(null)
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)')
const desktop = matchMedia('(min-width: 900px)')
let savedMotion = null
try { savedMotion = localStorage.getItem('reduced-motion') } catch { /* 当前会话仍可使用 */ }
const reduced = ref(savedMotion === null ? systemMotion.matches : savedMotion === 'true')
const quality = ref('auto')
try { const savedQuality = localStorage.getItem('scene-quality'); if (['auto', 'high', 'light', 'static'].includes(savedQuality)) quality.value = savedQuality } catch { /* 当前会话仍可切换 */ }
const effectiveReduced = computed(() => reduced.value || quality.value === 'static')
watch(quality, value => { try { localStorage.setItem('scene-quality', value) } catch { /* 当前会话仍可切换 */ } })
const scrolled = ref(false)
const currentNav = computed(() => route.path.startsWith('/character/') ? 'characters' : route.meta.parent ?? route.name)
const scrollProgress = ref(0)
let lenis
let mounted = false
let smoothRequest = 0
let scrollFrame = 0
let locked = false
let previousOverflow = ''
function onScroll() {
  if (scrollFrame) return
  scrollFrame = requestAnimationFrame(updateScroll)
}
function updateScroll() {
  scrollFrame = 0
  scrolled.value = scrollY > 48
  scrollProgress.value = Math.max(0, Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)))
}
async function startSmooth() {
  if (lenis || effectiveReduced.value || !desktop.matches) return
  const request = ++smoothRequest
  try {
    const { default: Lenis } = await import('lenis')
    if (request === smoothRequest && mounted && !effectiveReduced.value && desktop.matches) {
      lenis = new Lenis({ autoRaf: true, duration: 1.05 })
      if (locked) lenis.stop()
    }
  } catch { /* 原生滚动仍可使用 */ }
}
function stopSmooth() { smoothRequest++; lenis?.destroy(); lenis = null }
function toggleMotion() {
  reduced.value = !reduced.value
  savedMotion = String(reduced.value)
  try { localStorage.setItem('reduced-motion', savedMotion) } catch { /* 当前会话仍可使用 */ }
}
function backToTop() { if (lenis && !effectiveReduced.value) lenis.scrollTo(0); else window.scrollTo({ top: 0, behavior: effectiveReduced.value ? 'instant' : 'smooth' }) }
function lockScroll() {
  if (locked) return
  locked = true
  previousOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  lenis?.stop()
}
function unlockScroll() {
  if (!locked) return
  locked = false
  document.body.style.overflow = previousOverflow
  if (!effectiveReduced.value) lenis?.start()
}
provide('scrollLock', { lock: lockScroll, unlock: unlockScroll })
provide('backToTop', backToTop)
function skipToMain() { document.querySelector('main')?.focus({ preventScroll: false }) }
function onSystemMotion(event) { if (savedMotion === null) reduced.value = event.matches }
function onResize() {
  if (innerWidth > 1060 && menu.value?.matches(':popover-open')) menu.value.hidePopover()
  onScroll()
}
function onDesktopChange() { if (desktop.matches) startSmooth(); else stopSmooth() }
watch(() => route.fullPath, () => {
  menu.value?.hidePopover()
  onScroll()
})
watch(effectiveReduced, value => {
  document.documentElement.classList.toggle('reduce-motion', value)
  document.documentElement.classList.toggle('allow-motion', !value)
  if (value) stopSmooth()
  else if (mounted) startSmooth()
}, { immediate: true })
onMounted(() => { mounted = true; addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onResize, { passive: true }); desktop.addEventListener('change', onDesktopChange); systemMotion.addEventListener('change', onSystemMotion); onScroll(); startSmooth() })
onUnmounted(() => { mounted = false; removeEventListener('scroll', onScroll); removeEventListener('resize', onResize); desktop.removeEventListener('change', onDesktopChange); systemMotion.removeEventListener('change', onSystemMotion); cancelAnimationFrame(scrollFrame); unlockScroll(); stopSmooth() })
</script>

<template>
  <PointerFeedback v-if="!effectiveReduced" />
  <button class="skip-link" type="button" @click="skipToMain">跳到主要内容</button>
  <header class="site-header" :class="{ 'site-header-scrolled': scrolled, 'shadow-mode': shadow }">
    <div class="shell header-inner">
      <RouterLink class="brand" to="/" @click="tapSeal" aria-label="暗影之境首页"><span class="brand-mark">七</span><span>暗影之境</span></RouterLink>
      <nav class="desktop-nav" aria-label="主导航">
        <RouterLink v-for="item in pages" :key="item.name" :to="item.path" :class="{ 'section-active': currentNav === item.name }"
          :aria-current="currentNav === item.name ? 'page' : undefined">{{ item.title }}</RouterLink>
      </nav>
      <ExhibitTools :section="currentNav">
        <div class="visual-settings">
          <button class="motion-toggle" type="button" :aria-pressed="reduced" @click="toggleMotion">{{ reduced ? '开启动效' : '减少动态' }}</button>
          <label class="quality-control">画质 <select v-model="quality" aria-label="画质设置"><option value="auto">自动</option><option value="high">高画质</option><option value="light">轻量</option><option value="static">静态</option></select></label>
        </div>
      </ExhibitTools>
      <button class="menu-button" type="button" popovertarget="mobile-menu" aria-controls="mobile-menu">
        <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 6h20M2 12h20M2 18h14"/></svg>
        菜单
      </button>
    </div>
    <nav ref="menu" id="mobile-menu" popover aria-label="移动导航" data-lenis-prevent>
      <RouterLink v-for="item in pages" :key="item.name" :to="item.path" :aria-current="currentNav === item.name ? 'page' : undefined"
        @click="menu.hidePopover()">{{ item.title }}</RouterLink>
    </nav>
  </header>
  <span class="page-progress" aria-hidden="true" :style="{ transform: `scaleX(${scrollProgress})` }"></span>

  <RouterView v-slot="{ Component }"><BladeTransition :reduced="effectiveReduced"><component :is="Component" :key="route.meta.title ? 'exhibition' : route.path" :reduced="effectiveReduced" :quality="quality" /></BladeTransition></RouterView>

  <footer class="site-footer archive-footer">
    <div class="shell archive-footer-grid">
      <div>
        <RouterLink class="brand" to="/" aria-label="暗影之境首页"><span class="brand-mark" aria-hidden="true">七</span><span>暗影之境</span></RouterLink>
        <p>《刺客伍六七》非官方粉丝展，收录人物档案、剧情分镜和原站静帧。</p>
      </div>
      <nav aria-label="页脚导航">
        <h2>快速导航</h2>
        <RouterLink v-for="item in pages" :key="item.name" :to="item.path">{{ item.title }}</RouterLink>
      </nav>
      <nav aria-label="页脚人物档案">
        <h2>人物档案</h2>
        <RouterLink v-for="person in characters" :key="person.id" :to="`/character/${person.id}`">{{ person.name }}</RouterLink>
      </nav>
      <div class="archive-footer-meta">
        <p>原站署名：heyunjian © 2024.12.17 My Html。人物、剧情与语录沿用原站文案与图文，导读与画面解读由本站撰写。图片公开发布许可待核实。</p>
        <span>版本 {{ version }}</span>
      </div>
    </div>
  </footer>
  <button v-if="scrolled" class="back-top" :style="{ '--read': scrollProgress * 360 + 'deg' }" type="button" aria-label="返回顶部" @click="backToTop">回顶部</button>
</template>
