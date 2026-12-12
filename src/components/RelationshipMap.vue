<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { characters } from '../data/characters.js'
import { characterProfiles } from '../data/characterProfiles.js'
import { characterThumbnail } from '../utils/assetUrl.js'

const props = defineProps({ person: Object, expanded: Boolean })
const nodes = [
  ['qi', '伍六七', 365, 198], ['qingfeng', '青凤', 597, 207],
  ['chiya', '赤牙', 160, 337], ['heiniao', '黑鸟', 138, 106],
  ['baihu', '白狐', 75, 218], ['shimen', '石门', 404, 445],
  ['manzhushahua', '曼珠沙华', 612, 407], ['mei', '梅花十三', 503, 66],
  ['bao', '鸡大保', 287, 48], ['jiang', '江惠莲', 84, 456],
  ['guild', '暗影组织', 370, 331],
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
defineExpose({ selected })
watch(() => props.person, person => { selected.value = byId[person.id] })
const hover = ref(null)
const current = computed(() => hover.value ?? selected.value)
const related = computed(() => links.filter(link => link.a.id === current.value.id || link.b.id === current.value.id))
const neighbors = computed(() => related.value.map(edge => ({
  node: edge.a.id === current.value.id ? edge.b : edge.a, label: edge.label,
})))
const viewport = ref(null)
const zoom = ref(1)
let drag
function start(event) {
  if (!props.expanded || !event.isPrimary || event.button !== 0 || event.target.closest('button')) return
  drag = { x: event.clientX + viewport.value.scrollLeft, y: event.clientY + viewport.value.scrollTop }
  viewport.value.setPointerCapture(event.pointerId)
}
function pan(event) {
  if (!drag || !event.isPrimary) return
  viewport.value.scrollTo(drag.x - event.clientX, drag.y - event.clientY)
}
function scale(delta) {
  zoom.value = Math.min(1.8, Math.max(.8, zoom.value + delta))
  choose(selected.value)
}
onMounted(() => choose(selected.value))
async function choose(node) {
  selected.value = node
  if (!props.expanded) return
  await nextTick()
  viewport.value?.querySelector('[data-node="' + node.id + '"]').scrollIntoView({ block: 'center', inline: 'center' })
}
</script>
<template>
  <div :class="expanded ? 'map-expanded' : 'map-inline'">
    <div v-if="expanded" class="map-controls">
      <button type="button" @click="scale(-.15)">缩小</button>
      <button type="button" @click="zoom = 1; choose(selected)">定位人物</button>
      <button type="button" @click="scale(.15)">放大</button>
    </div>
    <div ref="viewport" class="map-window" @pointerdown="start" @pointermove="pan" @lostpointercapture="drag = null"
      @wheel.ctrl="if (expanded) { $event.preventDefault(); scale($event.deltaY < 0 ? .1 : -.1) }">
      <div class="map-paper" :style="expanded ? { width: 720 * zoom + 'px', height: 510 * zoom + 'px' } : null">
        <svg preserveAspectRatio="none" viewBox="0 0 720 510" aria-hidden="true">
          <g v-for="edge in links" :key="edge.a.id + edge.b.id" :class="{ linked: related.includes(edge) }">
            <line pathLength="100" :x1="edge.a.x" :y1="edge.a.y" :x2="edge.b.x" :y2="edge.b.y" />
            <text v-if="related.includes(edge)" :x="(edge.a.x + edge.b.x) / 2" :y="(edge.a.y + edge.b.y) / 2">{{ edge.label }}</text>
          </g>
        </svg>
        <button v-for="node in nodes" :key="node.id" :data-node="node.id" type="button" :aria-pressed="selected.id === node.id"
          :class="{ lit: current.id === node.id, adjacent: neighbors.some(item => item.node.id === node.id) }"
          @pointerenter="$event.pointerType === 'mouse' && (hover = node)" @pointerleave="hover = null"
          @focus="$event.target.matches(':focus-visible') && (hover = node)" @blur="hover = null"
          :style="{ left: node.x / 7.2 + '%', top: node.y / 5.1 + '%' }" @click="choose(node)">
          <img v-if="node.profile" :src="characterThumbnail(node.profile.image)" alt="" :style="{ objectPosition: characterProfiles[node.id].crop }" />
          {{ node.name }}
        </button>
      </div>
    </div>
    <div class="map-detail" aria-live="polite">
      <strong>{{ current.name }}</strong>
      <RouterLink v-if="current.profile" :to="'/character/' + current.id">查看完整档案</RouterLink>
      <p v-if="expanded">{{ neighbors.map(({ node, label }) => node.name + '（' + label + '）').join('、') }}</p>
      <div v-else class="relation-list">
        <button v-for="{ node, label } in neighbors" :key="node.id" type="button" @click="hover = null; choose(node)">
          {{ node.name }}<span>{{ label }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
