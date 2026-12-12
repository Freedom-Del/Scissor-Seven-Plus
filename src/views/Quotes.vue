<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { characters } from '../data/characters.js'
import { gallery } from '../data/archive.js'
import { assetUrl } from '../utils/assetUrl.js'
import '../styles/studio.css'
defineProps({ reduced: Boolean, quality: String })
const person = ref(characters[0])
const line = ref(0)
const background = ref(-1)
const paper = ref(false)
const canvas = ref(null)
const ready = ref(false)
const error = ref('')
const quote = computed(() => person.value.quotes[line.value])
let request = 0
async function draw() {
  const id = ++request
  ready.value = false
  error.value = ''
  const image = new Image()
  image.src = assetUrl((gallery[background.value] ?? person.value).image)
  try { await image.decode() } catch {
    if (id === request) error.value = '图片暂时无法加载，请换一张。'
    return
  }
  if (id !== request || !canvas.value) return
  const ctx = canvas.value.getContext('2d')
  ctx.fillStyle = paper.value ? '#efe1c9' : '#171014'
  ctx.fillRect(0,0,1080,1080)
  const scale = Math.min(1080 / image.width, 630 / image.height)
  const w = image.width * scale, h = image.height * scale
  ctx.drawImage(image,(1080-w)/2,(630-h)/2,w,h)
  ctx.strokeStyle = '#b99a68'
  ctx.strokeRect(26,26,1028,1028)
  ctx.fillStyle = paper.value ? '#311b17' : '#ffe8c8'
  ctx.font = 'bold 40px KaiTi, serif'
  const chars = Array.from(quote.value)
  const lineCount = Math.ceil(chars.length / 21)
  const perLine = Math.ceil(chars.length / lineCount)
  let y = 784 - (lineCount - 1) * 32
  while (chars.length) {
    let end = perLine
    while (chars[end] && '，。！？、：；.”'.includes(chars[end])) end++
    ctx.fillText(chars.splice(0,end).join(''),72,y,936)
    y += 64
  }
  ctx.font = 'bold 36px serif'
  ctx.fillText(person.value.name,72,986)
  ctx.fillStyle = paper.value ? '#953b31' : '#cfad74'
  ctx.font = '30px serif'
  ctx.fillText('暗影之境',878,986)
  ready.value = true
}
watch([person,line,background,paper], draw)
onMounted(draw)
function save() {
  const a = document.createElement('a')
  a.href = canvas.value.toDataURL('image/png')
  a.download = '暗影之境-' + person.value.id + '-' + (line.value+1) + '.png'
  a.click()
}
</script>
<template>
  <section class="studio" id="quotes"><div class="shell">
    <header><h1>台词画笺</h1><RouterLink :to="'/character/'+person.id">翻阅人物档案</RouterLink></header>
    <div class="duo">
      <canvas ref="canvas" width="1080" height="1080" role="img" :aria-label="person.name+'：'+quote"></canvas>
      <div class="studio-panel">
        <label>人物<select v-model="person" @change="line=0"><option v-for="c in characters" :key="c.id" :value="c">{{ c.name }}</option></select></label>
        <label>配图<select v-model="background"><option :value="-1">人物原图</option><option v-for="(g,i) in gallery" :key="g.title" :value="i">{{ g.title }}</option></select></label>
        <div class="studio-actions"><button v-for="(q,i) in person.quotes" :key="q" :aria-pressed="i===line" @click="line=i">语录 {{ i+1 }}</button></div>
        <p>{{ quote }}</p>
        <div class="studio-actions"><button :aria-pressed="!paper" @click="paper=false">墨黑</button><button :aria-pressed="paper" @click="paper=true">宣纸</button>
          <button class="primary" :disabled="!ready" @click="save">保存 PNG</button></div>
        <p role="status">{{ error || '使用本站收录原图和语录，供个人欣赏。' }}</p>
      </div>
    </div>
  </div></section>
</template>
