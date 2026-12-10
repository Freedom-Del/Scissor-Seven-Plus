<script setup>
import { computed, onMounted, onUnmounted, provide, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { characters } from './data/characters.js'
import BladeTransition from './components/BladeTransition.vue'

const route = useRoute()
const menuOpen = ref(false)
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
const activeSection = ref('')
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
  activeSection.value = ''
  if (route.path !== '/') return
  const credits = document.getElementById('credits')?.getBoundingClientRect()
  if (credits && (credits.top <= 160 || credits.bottom <= innerHeight + 2)) { activeSection.value = 'credits'; return }
  for (const id of ['seasons', 'weapon', 'gallery', 'story', 'characters']) {
    if (document.getElementById(id)?.getBoundingClientRect().top <= 160) { activeSection.value = id; break }
  }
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
function onDesktopChange() { if (desktop.matches) startSmooth(); else stopSmooth() }
function onKeydown(event) { if (event.key === 'Escape') menuOpen.value = false }
watch(() => route.fullPath, () => { menuOpen.value = false; onScroll() })
watch(effectiveReduced, value => {
  document.documentElement.classList.toggle('reduce-motion', value)
  document.documentElement.classList.toggle('allow-motion', !value)
  if (value) stopSmooth()
  else if (mounted) startSmooth()
}, { immediate: true })
onMounted(() => { mounted = true; addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll, { passive: true }); addEventListener('keydown', onKeydown); desktop.addEventListener('change', onDesktopChange); systemMotion.addEventListener('change', onSystemMotion); onScroll(); startSmooth() })
onUnmounted(() => { mounted = false; removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); removeEventListener('keydown', onKeydown); desktop.removeEventListener('change', onDesktopChange); systemMotion.removeEventListener('change', onSystemMotion); cancelAnimationFrame(scrollFrame); unlockScroll(); stopSmooth() })
</script>

<template>
  <button class="skip-link" type="button" @click="skipToMain">跳到主要内容</button>
  <header class="site-header" :class="{ 'site-header-scrolled': scrolled, 'site-header-cover': route.path === '/' && !activeSection }">
    <div class="shell header-inner">
      <RouterLink class="brand" to="/" aria-label="暗影之境首页"><span class="brand-mark">七</span><span>暗影之境<small>SHADOW REALM</small></span></RouterLink>
      <nav class="desktop-nav" aria-label="主导航">
        <RouterLink to="/" :class="{ 'section-active': route.path === '/' && !activeSection }">首页</RouterLink>
        <RouterLink to="/#characters" :class="{ 'section-active': activeSection === 'characters' }">刺客档案</RouterLink>
        <RouterLink to="/#story" :class="{ 'section-active': activeSection === 'story' }">剧情</RouterLink>
        <RouterLink to="/#gallery" :class="{ 'section-active': activeSection === 'gallery' }">名场面</RouterLink>
        <RouterLink to="/#weapon" :class="{ 'section-active': activeSection === 'weapon' }">魔刀展厅</RouterLink>
        <RouterLink to="/#seasons" :class="{ 'section-active': activeSection === 'seasons' }">动漫进程</RouterLink>
      </nav>
      <nav v-if="route.path === '/' && activeSection !== 'credits'" class="scene-rail" aria-label="章节快速导航"><RouterLink v-for="(id, index) in ['characters', 'story', 'gallery', 'weapon', 'seasons']" :key="id" :to="`/#${id}`" :aria-label="`跳到第 ${index + 1} 幕`" :class="{ 'scene-rail-active': activeSection === id }"><span>{{ String(index + 1).padStart(2, '0') }}</span></RouterLink></nav>
      <RouterLink class="header-index" to="/#characters">七位刺客 <span>↗</span></RouterLink>
      <button class="motion-toggle" type="button" :aria-pressed="reduced" @click="toggleMotion">{{ reduced ? '开启动态' : '减少动态' }}</button>
      <label class="quality-control">画质 <select v-model="quality" aria-label="画质设置"><option value="auto">自动</option><option value="high">高画质</option><option value="light">轻量</option><option value="static">静态</option></select></label>
      <button class="menu-button" type="button" aria-controls="mobile-menu" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen">{{ menuOpen ? '关闭' : '菜单' }} <span aria-hidden="true">{{ menuOpen ? '×' : '☰' }}</span></button>
    </div>
    <nav v-if="menuOpen" id="mobile-menu" class="mobile-nav" aria-label="移动导航">
      <button class="mobile-motion-toggle" type="button" :aria-pressed="reduced" @click="toggleMotion">{{ reduced ? '开启动态' : '减少动态' }}</button>
      <label class="mobile-quality-control">画质 <select v-model="quality" aria-label="移动画质设置"><option value="auto">自动</option><option value="high">高画质</option><option value="light">轻量</option><option value="static">静态</option></select></label>
      <RouterLink to="/" @click="menuOpen = false">首页</RouterLink>
      <RouterLink to="/#characters" @click="menuOpen = false">刺客档案</RouterLink>
      <RouterLink to="/#story" @click="menuOpen = false">剧情</RouterLink>
      <RouterLink to="/#gallery" @click="menuOpen = false">名场面</RouterLink>
      <RouterLink to="/#weapon" @click="menuOpen = false">魔刀展厅</RouterLink>
      <RouterLink to="/#seasons" @click="menuOpen = false">动漫进程</RouterLink>
      <RouterLink v-for="person in characters" :key="person.id" :to="`/character/${person.id}`" @click="menuOpen = false">{{ person.name }}</RouterLink>
    </nav>
  </header>
  <span v-if="route.path === '/'" class="page-progress" aria-hidden="true" :style="{ transform: `scaleX(${scrollProgress})` }"></span>

  <RouterView v-slot="{ Component }"><BladeTransition :reduced="effectiveReduced"><component :is="Component" :key="route.path" :reduced="effectiveReduced" :quality="quality" /></BladeTransition></RouterView>

  <footer v-if="route.path !== '/'" class="site-footer">
    <div class="shell footer-inner">
      <div><span class="eyebrow">SCISSOR SEVEN · SHADOW REALM</span><p class="footer-title">一念成魔<br>一念守护</p></div>
      <div class="footer-note"><p>基于原有《刺客伍六七》图文素材制作的非官方粉丝作品。人物介绍、语录和感悟沿用原站作者文案，不代表官方设定。</p><small>原站署名：heyunjian © 2024.12.17 My Html</small><RouterLink to="/">返回首页 ↑</RouterLink></div>
    </div>
  </footer>
  <button v-if="scrolled" class="back-top" type="button" aria-label="返回顶部" @click="backToTop">↑</button>
</template>
