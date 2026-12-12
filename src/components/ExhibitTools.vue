<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { characters } from '../data/characters.js'
import { gallery } from '../data/archive.js'
import { favorites, savedScenes, toggleFavorite, toggleScene } from '../data/favorites.js'
import { characterThumbnail, filmThumbnail } from '../utils/assetUrl.js'

const props = defineProps({ section: String })
const panel = ref(null)
const router = useRouter()
const music = ref(false)
const effects = ref(false)
const volume = ref(32)
const error = ref('')
const collection = computed(() => [
  ...characters.filter(person => favorites.value.includes(person.id)).map(person => ({
    title: person.name, image: characterThumbnail(person.image), to: '/character/' + person.id, remove: () => toggleFavorite(person.id),
  })),
  ...gallery.filter(scene => savedScenes.value.includes(scene.image)).map(scene => ({
    title: scene.title, image: filmThumbnail(scene.image),
    to: { path: '/gallery', query: { frame: String(gallery.indexOf(scene) + 1) } },
    remove: () => toggleScene(scene.image),
  })),
])
function visit(item) {
  panel.value.hidePopover()
  router.push(item.to)
}

let audio, master, bed, timer
let beat = 0
function tone(frequency, length, level, output, delay = 0, vibrato = 0) {
  const start = audio.currentTime + delay
  const osc = audio.createOscillator()
  const envelope = audio.createGain()
  osc.frequency.value = frequency
  if (vibrato) osc.frequency.exponentialRampToValueAtTime(vibrato, start + length)
  envelope.gain.setValueAtTime(0, start)
  envelope.gain.linearRampToValueAtTime(level, start + Math.min(.25, length / 8))
  envelope.gain.exponentialRampToValueAtTime(.0001, start + length)
  osc.connect(envelope).connect(output)
  osc.start(start)
  osc.stop(start + length)
}
const scores = {
  characters: [0, 7, 12, 15, 10, 7], story: [0, 4, 7, 14, 12, 9],
  gallery: [0, 7, 10, 17, 12, 7], weapon: [0, 3, 7, 10, 7, 3],
  seasons: [0, 7, 9, 16, 14, 12], credits: [12, 9, 7, 4, 2, 0],
}
function playBeat() {
  const score = scores[props.section] ?? [0, 7, 12, 14, 10, 7]
  const pitch = 146.83 * 2 ** (score[beat % score.length] / 12)
  tone(pitch, 3.6, .16, bed)
  tone(pitch * 2, 1.8, .035, bed, .04)
  if (beat % 3 === 0) tone(73.415, 5, .19, bed)
  beat++
}
function updateMusic() {
  clearInterval(timer)
  if (!audio) return
  if (bed) bed.gain.setTargetAtTime(0, audio.currentTime, .15)
  if (!music.value || document.hidden) return
  bed = audio.createGain()
  bed.connect(master)
  beat = 0
  playBeat()
  timer = setInterval(playBeat, 1350)
}
async function toggleSound(kind) {
  try {
    if (!audio) {
      audio = new AudioContext()
      master = audio.createGain()
      master.gain.value = volume.value / 100
      master.connect(audio.destination)
    }
    await audio.resume()
    if (kind === 'music') music.value = !music.value
    else {
      effects.value = !effects.value
      if (effects.value) tone(660, .45, .13, master)
    }
  } catch { error.value = '当前浏览器无法播放声音' }
}
function cue(event) {
  if (!effects.value || !event.target.closest('button, a, summary') || panel.value.contains(event.target)) return
  if (event.target.closest('.favorite-button, .cinema-save')) {
    tone(660, .36, .13, master)
    tone(880, .4, .08, master, .08)
  } else if (event.target.closest('.ember-trigger, .tour-start')) tone(155, .65, .35, master, 0, 48)
  else if (event.target.closest('.character-selector, .chapter-rail, .gallery-item')) tone(480, .27, .08, master, 0, 90)
  else if (event.target.closest('.poster-buttons [aria-pressed]')) tone(320, .3, .08, master, 0, 65)
  else tone(440, .16, .07, master)
}
watch(volume, value => master?.gain.setTargetAtTime(value / 100, audio.currentTime, .03))
watch([music, () => props.section], updateMusic)
onMounted(() => {
  document.addEventListener('click', cue, true)
  document.addEventListener('visibilitychange', updateMusic)
})
onUnmounted(() => {
  clearInterval(timer)
  document.removeEventListener('click', cue, true)
  document.removeEventListener('visibilitychange', updateMusic)
  audio?.close()
})
</script>

<template>
  <button type="button" class="tools-toggle" popovertarget="exhibit-tools"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 6h18M3 17h18"/><g fill="#241517"><circle cx="9" cy="6" r="3"/><circle cx="16" cy="17" r="3"/></g></svg>收藏与设置</button>
  <aside id="exhibit-tools" ref="panel" popover data-lenis-prevent aria-label="收藏与设置">
    <header><h2>声音</h2><button type="button" popovertarget="exhibit-tools" popovertargetaction="hide">关闭</button></header>
    <div class="sound-settings">
      <button type="button" :aria-pressed="music" @click="toggleSound('music')">音乐{{ music ? '开' : '关' }}<i v-if="music" class="music-wave" aria-hidden="true"></i></button>
      <button type="button" :aria-pressed="effects" @click="toggleSound('effects')">音效{{ effects ? '开' : '关' }}</button>
      <label>音量<input v-model.number="volume" type="range" min="0" max="100" /></label>
    </div>
    <p v-if="error" role="status">{{ error }}</p>
    <h2>画面</h2>
    <slot />
    <header><h2>我的收藏</h2><RouterLink to="/reel" @click="panel.hidePopover()">编排放映</RouterLink></header>
    <p v-if="!collection.length">收藏的人物和名场面会出现在这里。</p>
    <div v-for="item in collection" :key="item.image" class="saved-row">
      <button type="button" @click="visit(item)"><img :src="item.image" alt="" />{{ item.title }}</button>
      <button type="button" :aria-label="'取消收藏' + item.title" @click="item.remove">移除</button>
    </div>
  </aside>
</template>
