<script setup>
import { computed, inject, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import ExhibitDialog from '../components/ExhibitDialog.vue'
import SectionHeading from '../components/SectionHeading.vue'
import { chapters, storyActs } from '../data/archive.js'
import { assetUrl } from '../utils/assetUrl.js'
defineProps({ reduced: Boolean, quality: String })
const { automatic } = inject('tour')
const router = useRouter()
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
watch(() => router.currentRoute.value.hash, hash => {
  const chapter = chapters.findIndex(item => '#' + item.id === hash)
  const act = storyActs.find(item => '#act-' + item.id === hash)
  if (chapter >= 0) activeChapter.value = chapter
  else if (act) activeChapter.value = act.start
}, { immediate: true })
onMounted(() => document.addEventListener('visibilitychange', scheduleChapter))
onUnmounted(() => {
  document.removeEventListener('visibilitychange', scheduleChapter)
  clearTimeout(chapterTimer)
})
defineExpose({ advance(phase) { activeChapter.value = storyActs[phase].start } })
</script>

<template>
    <section id="story" class="story-section" aria-labelledby="story-title" tabindex="-1">
      <div class="shell">
        <SectionHeading title="三幕分镜" description="从发廊的日常走进暗影组织，再回到伍六七想守护的人。下文含剧透。" id="story-title" />
        <div class="reading-tools">
          <RouterLink class="map-toggle" to="/sequence">分镜排序</RouterLink>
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
                  <RouterLink v-else-if="chapter.id === 'chapter-05'" class="archive-link" to="/gallery?frame=2">查看青凤与首领之战</RouterLink>
                  <RouterLink v-else-if="chapter.id === 'chapter-07'" class="archive-link" to="/seasons?poster=5">查看记忆碎片海报</RouterLink>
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
</template>
