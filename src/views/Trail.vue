<script setup>
import { computed, ref } from 'vue'
import RelationshipMap from '../components/RelationshipMap.vue'
import { byId, neighborsOf, pathBetween } from '../data/network.js'
import '../styles/studio.css'
defineProps({ reduced: Boolean, quality: String })
const missions = [['bao','mei'], ['jiang','bao'], ['shimen','mei'], ['baihu','qingfeng'], ['jiang','manzhushahua']]
const level = ref(0)
const pair = computed(() => missions[level.value])
const best = computed(() => pathBetween(...pair.value).length - 1)
const path = ref([pair.value[0]])
const current = computed(() => path.value.at(-1))
const finished = computed(() => current.value === pair.value[1])
const note = ref('')
function reset(index) {
  level.value = index
  path.value = [pair.value[0]]
  note.value = ''
}
function step(id) {
  if (finished.value) return
  if (path.value.includes(id)) note.value = '已经经过这里，可以撤回上一步。'
  else if (!neighborsOf(current.value).some(item => item.node.id === id)) note.value = '没有直接连线，请从当前人物相连的节点中选择。'
  else { path.value.push(id); note.value = '' }
}
function hint() {
  const next = pathBetween(current.value, pair.value[1])[1]
  note.value = path.value.includes(next) ? '试试撤回上一步，换一条路。' : '下一步可以选择' + byId[next].name + '。'
}
</script>
<template>
  <section class="studio" id="trail"><div class="shell">
    <header><h1>关系寻踪</h1><span>第 {{ level + 1 }} / {{ missions.length }} 关</span></header>
    <RelationshipMap class="studio-panel" :person="byId[current]" :trail="path" @step="step">
      <div class="trail-info">
        <h2>从{{ byId[pair[0]].name }}到{{ byId[pair[1]].name }}</h2>
        <p>点击相邻人物或组织，最短需要 {{ best }} 步。</p>
        <ol><li v-for="id in path" :key="id">{{ byId[id].name }}</li></ol>
        <p role="status">{{ finished ? (path.length - 1 === best ? '已找到最短路径！' : '成功抵达，还可以走得更短。') : note }}</p>
        <div class="studio-actions">
          <button v-if="finished" class="primary" @click="reset((level + 1) % missions.length)">{{ level === missions.length - 1 ? '再玩一轮' : '下一关' }}</button>
          <button v-else @click="hint">提示</button>
          <button :disabled="path.length < 2" @click="path.pop(); note = ''">撤回</button>
          <button @click="reset(level)">重来</button>
        </div>
      </div>
    </RelationshipMap>
  </div></section>
</template>
