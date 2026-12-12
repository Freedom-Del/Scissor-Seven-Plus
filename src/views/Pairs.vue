<script setup>
import { ref, onUnmounted } from 'vue'
import { characters } from '../data/characters.js'
import { shuffle } from '../data/shuffle.js'
import { characterThumbnail } from '../utils/assetUrl.js'
import { characterProfiles } from '../data/characterProfiles.js'
import '../styles/studio.css'
defineProps({ reduced: Boolean, quality: String })
const deck = ref([])
const open = ref([])
const matched = ref([])
const turns = ref(0)
let timer
function reset(count) {
  clearTimeout(timer)
  const cast = shuffle(characters).slice(0,count)
  deck.value = shuffle([...cast,...cast])
  open.value = []
  matched.value = []
  turns.value = 0
}
function flip(i) {
  if (open.value.length === 2 || open.value.includes(i) || matched.value.includes(i)) return
  open.value.push(i)
  if (open.value.length !== 2) return
  turns.value++
  if (deck.value[open.value[0]] === deck.value[i]) {
    matched.value.push(...open.value)
    open.value = []
  } else timer = setTimeout(() => { open.value = [] }, 880)
}
reset(4)
onUnmounted(() => clearTimeout(timer))
</script>
<template>
  <section class="studio" id="pairs"><div class="shell">
    <header><h1>记忆翻牌</h1><div class="studio-actions">
      <button v-for="n in [4,6]" :key="n" :aria-pressed="deck.length === n*2" @click="reset(n)">{{ n }} 对</button>
      <button @click="reset(deck.length/2)">重新洗牌</button>
    </div></header>
    <p role="status">{{ matched.length === deck.length ? '全部配对成功！' : '每次翻两张，找出相同的人物。' }}　已配对 {{ matched.length/2 }} / {{ deck.length/2 }}　用了 {{ turns }} 回合</p>
    <div class="pair-board">
      <button v-for="(c,i) in deck" :key="i" :class="{ matched: matched.includes(i) }" :aria-label="open.includes(i) || matched.includes(i) ? c.name : '翻开第'+(i+1)+'张'" :disabled="matched.includes(i)" @click="flip(i)">
        <template v-if="open.includes(i) || matched.includes(i)">
          <img :src="characterThumbnail(c.image)" :style="{objectPosition: characterProfiles[c.id].crop}" alt="" />
          <span>{{ characterProfiles[c.id].cardName || c.name }}</span>
        </template>
        <span v-else class="pair-seal">七</span>
      </button>
    </div>
  </div></section>
</template>
