<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import ExhibitDialog from './ExhibitDialog.vue'
import { characters } from '../data/characters.js'
import { characterProfiles } from '../data/characterProfiles.js'
import { characterThumbnail } from '../utils/assetUrl.js'

const props = defineProps({ person: Object })
defineEmits(['close'])
const nodes = [
  ['qi', '伍六七', 365, 215], ['qingfeng', '青凤', 590, 230],
  ['chiya', '赤牙', 175, 350], ['heiniao', '黑鸟', 175, 110],
  ['baihu', '白狐', 62, 223], ['shimen', '石门', 420, 423],
  ['manzhushahua', '曼珠沙华', 630, 414], ['mei', '梅花十三', 480, 75],
  ['bao', '鸡大保', 288, 54], ['jiang', '江惠莲', 65, 439],
  ['guild', '暗影组织', 370, 335],
].map(([id, name, x, y]) => ({ id, name, x, y, profile: characters.find(person => person.id === id) }))
const byId = Object.fromEntries(nodes.map(node => [node.id, node]))
const links = [
  ['qi','bao','搭档'], ['qi','mei','相遇'], ['qi','heiniao','交锋'], ['qi','chiya','交锋'],
  ['qi','qingfeng','卷入计划'], ['qingfeng','mei','师徒'], ['chiya','jiang','同门'],
  ['baihu','chiya','对峙'], ['qi','guild','曾效力'], ['qingfeng','guild','谋划'],
  ['guild','manzhushahua','成员'], ['guild','shimen','成员'], ['guild','heiniao','成员'],
  ['guild','chiya','成员'], ['guild','baihu','成员'],
].map(([a,b,label]) => ({ a: byId[a], b: byId[b], label }))
const selected = ref(byId[props.person.id])
const related = computed(() => links.filter(link => link.a.id === selected.value.id || link.b.id === selected.value.id))
const viewport = ref(null)
const zoom = ref(1)
let drag
function start(event) {
  if (!event.isPrimary || event.button !== 0 || event.target.closest('button')) return
  drag = { x: event.clientX + viewport.value.scrollLeft, y: event.clientY + viewport.value.scrollTop }
  viewport.value.setPointerCapture(event.pointerId)
}
function pan(event) {
  if (!drag || !event.isPrimary) return
  viewport.value.scrollTo(drag.x - event.clientX, drag.y - event.clientY)
}
function scale(delta) { zoom.value = Math.min(1.8, Math.max(.75, zoom.value + delta)) }
onMounted(() => choose(selected.value))
async function choose(node) {
  selected.value = node
  await nextTick()
  viewport.value?.querySelector('[data-node="' + node.id + '"]').scrollIntoView({ block: 'center', inline: 'center' })
}
</script>
<template>
  <ExhibitDialog title="人物关系图谱" @close="$emit('close')">
    <div class="map-controls">
      <button type="button" @click="scale(-.15)">缩小</button>
      <button type="button" @click="zoom = 1; choose(selected)">定位人物</button>
      <button type="button" @click="scale(.15)">放大</button>
    </div>
    <div ref="viewport" class="map-window" @pointerdown="start" @pointermove="pan" @lostpointercapture="drag = null"
      @wheel.ctrl.prevent="scale($event.deltaY < 0 ? .1 : -.1)">
      <div class="map-paper" :style="{ width: 720 * zoom + 'px', height: 510 * zoom + 'px' }">
        <svg viewBox="0 0 720 510" aria-hidden="true">
          <g v-for="edge in links" :key="edge.a.id + edge.b.id" :class="{ linked: related.includes(edge) }">
            <line :x1="edge.a.x" :y1="edge.a.y" :x2="edge.b.x" :y2="edge.b.y" />
            <text v-if="related.includes(edge)" :x="(edge.a.x + edge.b.x) / 2" :y="(edge.a.y + edge.b.y) / 2">{{ edge.label }}</text>
          </g>
        </svg>
        <button v-for="node in nodes" :key="node.id" :data-node="node.id" type="button" :aria-pressed="selected.id === node.id"
          :style="{ left: node.x / 7.2 + '%', top: node.y / 5.1 + '%' }" @click="choose(node)">
          <img v-if="node.profile" :src="characterThumbnail(node.profile.image)" alt="" :style="{ objectPosition: characterProfiles[node.id].crop }" />
          {{ node.name }}
        </button>
      </div>
    </div>
    <div class="map-detail" aria-live="polite">
      <strong>{{ selected.name }}</strong>
      <RouterLink v-if="selected.profile" :to="'/character/' + selected.id">查看完整档案</RouterLink>
      <p>{{ related.map(edge => (edge.a.id === selected.id ? edge.b : edge.a).name + '（' + edge.label + '）').join('、') }}</p>
    </div>
  </ExhibitDialog>
</template>
