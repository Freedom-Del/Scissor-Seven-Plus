<script setup>
import { computed, ref, watch, onUnmounted } from 'vue'
import { reel, saveReel, library, isSaved, notice } from '../data/library.js'
import { assetUrl } from '../utils/assetUrl.js'
import ExhibitDialog from '../components/ExhibitDialog.vue'
import '../styles/studio.css'
defineProps({ reduced: Boolean, quality: String })
const additions = computed(() => library.filter(item => isSaved(item) && !reel.value.includes(item)))
const index = ref(-1)
const playing = ref(false)
const current = computed(() => reel.value[index.value])
const delay = ref(5)
let timer
function step(delta) { index.value = (index.value + delta + reel.value.length) % reel.value.length }
function close() { playing.value = false; index.value = -1 }
function move(i,delta) {
  const list = [...reel.value]
  const [item] = list.splice(i,1)
  if (delta) list.splice(i+delta,0,item)
  saveReel(list)
}
watch([playing,index,delay],() => {
  clearTimeout(timer)
  if (playing.value) timer = setTimeout(() => {
    if (index.value === reel.value.length - 1) playing.value = false
    else step(1)
  }, delay.value * 1000)
})
function pauseHidden() { if (document.hidden) playing.value = false }
document.addEventListener('visibilitychange',pauseHidden)
onUnmounted(() => {
  clearTimeout(timer)
  document.removeEventListener('visibilitychange',pauseHidden)
})
</script>
<template>
  <section class="studio" id="reel"><div class="shell">
    <header><h1>我的放映厅</h1><RouterLink to="/search">挑选展品</RouterLink></header>
    <div class="studio-line">
      <button :disabled="!additions.length" @click="saveReel([...reel,...additions])">导入收藏（{{ additions.length }}）</button>
      <select v-model="delay" aria-label="放映间隔"><option v-for="n in [3,5,8]" :key="n" :value="n">每张 {{ n }} 秒</option></select>
      <button class="primary" :disabled="!reel.length" @click="index=0; playing=reel.length>1">开始放映</button>
    </div>
    <p v-if="notice">{{ notice }}</p>
    <div v-if="!reel.length" class="studio-panel empty-reel">
      <h2>为这场放映挑一组画面</h2>
      <p>从全站检索加入展品、导入已收藏的人物和静帧，或先试试六张名场面。</p>
      <button @click="saveReel(library.filter(c=>c.type==='静帧'))">载入名场面片单</button>
    </div>
    <article v-for="(item,i) in reel" :key="item.id" class="reel-row">
      <img :src="assetUrl(item.image)" alt="" /><RouterLink :to="item.to">{{ i+1 }}　{{ item.title }}</RouterLink>
      <div class="studio-actions"><button @click="index=i">预览</button><button :disabled="!i" @click="move(i,-1)">上移</button><button :disabled="i===reel.length-1" @click="move(i,1)">下移</button><button @click="move(i,0)">移除</button></div>
    </article>
    <ExhibitDialog v-if="current" :title="current.title" @close="close" @keydown.left.prevent="step(-1)" @keydown.right.prevent="step(1)">
      <img class="poster-full" :src="assetUrl(current.image)" :alt="current.title" />
      <div class="poster-buttons"><button :disabled="reel.length<2" @click="step(-1)">上一张</button>
        <button :disabled="reel.length<2" @click="if (!playing && index === reel.length-1) index=0; playing=!playing">{{ playing ? '暂停' : index === reel.length-1 ? '重播' : '连映' }}</button>
        <button :disabled="reel.length<2" @click="step(1)">下一张</button></div>
    </ExhibitDialog>
  </div></section>
</template>
