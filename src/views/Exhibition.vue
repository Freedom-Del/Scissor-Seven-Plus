<script setup>
import { computed, provide, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
const props = defineProps({ reduced: Boolean, quality: String })
const router = useRouter()
const exhibit = ref(null)
let mounted = false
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
provide('tour', { automatic, startPresentation, start: () => goToStop(0) })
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
    phase++
    if (phase < 3 && !props.reduced) exhibit.value?.advance?.(phase)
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
  // Replace intermediate stops so a presentation does not fill the browser history.
  const destination = { name: stop.id }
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
  }
  // Keep the same keyboard target available at both ends of the route.
  tourDock.value?.focus({ preventScroll: true })
  if (automatic.value) {
    if (stop.id === 'credits') exhibit.value?.illuminate()
    scheduleTour()
  }
}
function focusTourSection(scroll = false) {
  const section = document.getElementById(tourStop.value?.id)
  if (scroll) window.scrollTo({ top: 0, behavior: 'instant' })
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
watch(() => router.currentRoute.value.name, name => {
  if (tourStop.value && name !== tourStop.value.id) closeTour()
  if (!tourStop.value) document.getElementById('main')?.focus({ preventScroll: true })
})
onMounted(() => {
  mounted = true
  document.addEventListener('visibilitychange', scheduleTour)
  document.addEventListener('fullscreenchange', fullscreenChanged)
})
onUnmounted(() => {
  mounted = false
  document.removeEventListener('visibilitychange', scheduleTour)
  clearTimeout(tourTimer)
  presenting.value = false
  document.removeEventListener('fullscreenchange', fullscreenChanged)
  leaveFullscreen()
})
</script>

<template>
  <main id="main" class="home-page" :data-page="$route.name" tabindex="-1" @keydown.esc="presenting ? closeTour() : tourDock?.focus({ preventScroll: true })" @pointerdown="pauseOnInteraction">
    <nav v-if="$route.meta.parent" class="activity-trail shell" aria-label="展馆路径">
      <RouterLink to="/explore">互动展馆</RouterLink><span>{{ $route.meta.title }}</span>
    </nav>
    <RouterView v-slot="{ Component }">
      <component :is="Component" ref="exhibit" :reduced="reduced" :quality="quality" />
    </RouterView>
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
  </main>
</template>
