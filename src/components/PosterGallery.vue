<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { seasons } from '../data/archive.js'
import { assetUrl, posterThumbnail } from '../utils/assetUrl.js'
import ExhibitDialog from './ExhibitDialog.vue'

const index = defineModel({ type: Number, required: true })
const current = computed(() => seasons[index.value])
const track = ref(null)
const enlarged = ref(false)
const flipped = ref(false)
const tones = ['#945433', '#b34531', '#486879', '#65457e', '#684139']
const summaries = [
  '失去记忆的伍六七来到小鸡岛，白天经营发廊，和鸡大保一起接下稀奇古怪的委托。',
  '理发师的生活逐渐被过去打断。岛上的朋友和暗影刺客的身份，开始牵动同一个选择。',
  '为了寻找身世的答案，也为了守护小鸡岛，伍六七踏上前往玄武国的旅途。',
  '暗影刺客的追逐仍在继续。青凤的计划逐渐浮现，伍六七和梅花十三再次面临抉择。',
  '记忆的碎片逐渐拼合。循着昔日的相遇，伍六七重新审视自己的过去与归处。',
]
const adjacent = direction => (index.value + direction + seasons.length) % seasons.length
function step(direction) { index.value = adjacent(direction) }
let start
let dragged = false
function begin(event) {
  if (!event.isPrimary || event.button !== 0) return
  start = event.clientX
  dragged = false
  event.target.setPointerCapture(event.pointerId)
}
function finish(event) {
  if (!event.isPrimary || start == null) return
  const distance = event.clientX - start
  start = null
  dragged = Math.abs(distance) > 36
  if (dragged) step(distance < 0 ? 1 : -1)
}
function pick(event, direction) {
  if (event.detail && dragged) return
  if (direction) step(direction)
  else if (flipped.value) flipped.value = false
  else enlarged.value = true
}
watch(index, async () => {
  flipped.value = false
  await nextTick()
  const tab = track.value?.querySelector('[aria-pressed=true]')
  if (tab) track.value.scrollLeft = tab.offsetLeft - (track.value.clientWidth - tab.clientWidth) / 2
})
</script>
<template>
  <div class="poster-exhibit" :style="{ '--poster-tone': tones[index] }"
    @keydown.left.prevent="step(-1)" @keydown.right.prevent="step(1)">
    <div class="poster-main">
      <div class="poster-spread" @pointerdown="begin" @pointerup="finish" @pointercancel="start = null" @dragstart.prevent>
        <button v-for="offset in [0, -1, 1]" :key="adjacent(offset)" class="poster-sheet" type="button"
          :class="{ flipped: !offset && flipped }" :data-side="offset"
          :aria-label="offset ? '切换到' + seasons[adjacent(offset)].title : flipped ? '返回海报正面' : '全屏查看海报'"
          @click="pick($event, offset)">
          <img :src="offset ? posterThumbnail(seasons[adjacent(offset)].image) : assetUrl(current.image)"
            :alt="seasons[adjacent(offset)].title" loading="lazy" decoding="async" />
          <span v-if="!offset" class="poster-reverse"><strong>{{ current.title }}</strong>{{ summaries[index] }}</span>
        </button>
      </div>
      <div class="poster-buttons">
        <button type="button" aria-label="上一张海报" @click="step(-1)">上一张</button>
        <button type="button" :aria-pressed="flipped" @click="flipped = !flipped">{{ flipped ? '看正面' : '翻看背面' }}</button>
        <button type="button" @click="enlarged = true">全屏查看</button>
        <button type="button" aria-label="下一张海报" @click="step(1)">下一张</button>
      </div>
    </div>
    <div class="poster-copy">
      <div :key="index" aria-live="polite"><h3>{{ current.title }}</h3><p>{{ current.visualNote }}</p></div>
      <div ref="track" class="season-track" role="group" aria-label="选择海报">
        <button v-for="(item, i) in seasons" :key="item.image" type="button" class="season-tab"
          :class="{ 'season-tab-active': index === i }" :aria-label="item.title" :aria-pressed="index === i" @click="index = i">
          <img :src="posterThumbnail(item.image)" alt="" loading="lazy" decoding="async" />
        </button>
      </div>
    </div>
    <ExhibitDialog v-if="enlarged" :title="current.title" @close="enlarged = false"
      @keydown.left.prevent="step(-1)" @keydown.right.prevent="step(1)">
      <img class="poster-full" :src="assetUrl(current.image)" :alt="current.title" @pointerdown="begin" @pointerup="finish" @dragstart.prevent />
      <div class="poster-buttons">
        <button type="button" @click="step(-1)">上一张</button>
        <button type="button" @click="step(1)">下一张</button>
      </div>
    </ExhibitDialog>
  </div>
</template>
