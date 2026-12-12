<script setup>
import { ref } from 'vue'
import { chapters } from '../data/archive.js'
import { shuffle } from '../data/shuffle.js'
import { assetUrl } from '../utils/assetUrl.js'
import '../styles/studio.css'
defineProps({ reduced: Boolean, quality: String })
const cards = ref([])
const message = ref('')
const won = ref(false)
let dragged
function deal(count) {
  cards.value = shuffle(chapters).slice(0, count)
  if (cards.value.every((item,i,a) => !i || item.id > a[i-1].id)) cards.value.reverse()
  message.value = ''
  won.value = false
}
function move(from, to) {
  if (from == null || won.value) return
  const [card] = cards.value.splice(from, 1)
  cards.value.splice(to, 0, card)
  message.value = ''
}
function check() {
  const correct = [...cards.value].sort((a,b) => a.id.localeCompare(b.id))
  const i = cards.value.findIndex((c,i) => c !== correct[i])
  won.value = i < 0
  message.value = won.value ? '顺序正确，故事已还原！' : '第 ' + (i + 1) + ' 格需要调整。' + (i ? '前面的顺序正确。' : '想想故事从哪里开始。')
}
deal(3)
</script>
<template>
  <section class="studio" id="sequence"><div class="shell">
    <header><h1>分镜排序</h1><div class="studio-actions">
      <button v-for="n in [3,5,7]" :key="n" :aria-pressed="cards.length === n" @click="deal(n)">{{ n }} 格</button>
    </div></header>
    <p>按本站剧情章节的先后顺序排列。拖动卡片或使用前移、后移。</p>
    <div class="sequence-grid">
      <article v-for="(c,i) in cards" :key="c.id" class="studio-panel" :draggable="!won" @dragstart="dragged=i" @dragover.prevent @drop.prevent="move(dragged,i)" @dragend="dragged=null">
        <img :src="assetUrl(c.image)" alt="" draggable="false" />
        <h2>{{ i+1 }}　{{ c.title }}</h2>
        <RouterLink v-if="won" :to="'/story#'+c.id">回看分镜</RouterLink>
        <div v-else class="studio-actions">
          <button :disabled="!i" @click="move(i,i-1)">前移</button>
          <button :disabled="i===cards.length-1" @click="move(i,i+1)">后移</button>
        </div>
      </article>
    </div>
    <div class="studio-line">
      <button v-if="!won" class="primary" @click="check">检查顺序</button>
      <button @click="deal(cards.length)">重新出题</button><strong role="status">{{ message }}</strong>
    </div>
  </div></section>
</template>
