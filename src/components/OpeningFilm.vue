<script setup>
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { assetUrl } from '../utils/assetUrl.js'

const props = defineProps({ scenes: { type: Array, required: true }, reduced: Boolean })
const emit = defineEmits(['close', 'continue'])
const scrollLock = inject('scrollLock')
const dialog = ref(null)
const index = ref(0)
const playing = ref(!props.reduced && !document.hidden)
const finished = ref(false)
const frame = computed(() => props.scenes[index.value])
const duration = 2300
let timer

function selectFrame(next) {
  if (next < 0 || next >= props.scenes.length) return
  playing.value = false
  finished.value = false
  index.value = next
}
function togglePlayback() {
  if (playing.value) { playing.value = false; return }
  if (props.reduced || document.hidden) return
  if (finished.value) selectFrame(0)
  playing.value = true
}
function pauseWhenHidden() {
  if (document.hidden) playing.value = false
}

watch([index, playing], () => {
  clearTimeout(timer)
  if (!playing.value) return
  timer = setTimeout(() => {
    if (index.value < props.scenes.length - 1) index.value++
    else { playing.value = false; finished.value = true }
  }, duration)
}, { immediate: true })
watch(() => props.reduced, value => { if (value) playing.value = false })
onMounted(() => {
  dialog.value.showModal()
  scrollLock.lock()
  document.addEventListener('visibilitychange', pauseWhenHidden)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  document.removeEventListener('visibilitychange', pauseWhenHidden)
  dialog.value?.close()
  scrollLock.unlock()
})
</script>

<template>
  <Teleport to="body">
    <dialog ref="dialog" class="opening-film" aria-labelledby="opening-title" @cancel.prevent="emit('close')"
      @keydown.left.prevent="selectFrame(index - 1)" @keydown.right.prevent="selectFrame(index + 1)">
      <div class="opening-frame" :style="{ '--opening-glow': frame.glow, '--opening-crop': frame.mobilePosition }">
        <Transition name="opening-shot">
          <img :key="frame.image" :src="assetUrl(frame.image)" :alt="frame.alt" decoding="async" />
        </Transition>
        <img v-if="index + 1 < scenes.length" class="opening-preload" :src="assetUrl(scenes[index + 1].image)" alt="" fetchpriority="low" />
      </div>
      <header class="opening-header">
        <h2 id="opening-title">刺客伍六七 · 片头</h2>
        <button type="button" class="opening-close" @click="emit('close')" autofocus>关闭 ×</button>
      </header>
      <div class="opening-footer">
        <div class="opening-copy" :aria-live="playing ? 'off' : 'polite'">
          <div :key="frame.title"><small>0{{ index + 1 }} / 0{{ scenes.length }}</small><p class="opening-beat">{{ frame.title }}</p><p>{{ frame.caption }}</p></div>
        </div>
        <div class="opening-controls">
          <div class="opening-frames" aria-label="选择片头镜头" role="group">
            <button v-for="(scene, number) in scenes" :key="scene.title" type="button" :aria-current="number === index ? 'step' : undefined" @click="selectFrame(number)">
              <span aria-hidden="true">0{{ number + 1 }}</span> {{ scene.title }}
            </button>
          </div>
          <div class="opening-actions">
            <button v-if="!reduced" class="opening-play" type="button" @click="togglePlayback">{{ playing ? '暂停片头' : finished ? '重播片头' : '播放片头' }}</button>
            <button type="button" class="opening-continue" @click="emit('continue')">进入导览 ↗</button>
          </div>
        </div>
      </div>
    </dialog>
  </Teleport>
</template>
