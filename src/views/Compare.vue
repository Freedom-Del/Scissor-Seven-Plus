<script setup>
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { characters } from '../data/characters.js'
import { characterProfiles } from '../data/characterProfiles.js'
import { neighborsOf } from '../data/network.js'
import { assetUrl } from '../utils/assetUrl.js'
import '../styles/studio.css'
defineProps({ reduced: Boolean, quality: String })
const route = useRoute()
const first = characters.find(c => c.id === route.query.person) ?? characters[0]
const ids = ref([first.id, first.id === 'qingfeng' ? 'qi' : 'qingfeng'])
const pair = computed(() => ids.value.map(id => characters.find(item => item.id === id)))
const shared = computed(() => neighborsOf(ids.value[0]).filter(a => neighborsOf(ids.value[1]).some(b => b.node === a.node)))
const direct = computed(() => neighborsOf(ids.value[0]).find(a => a.node.id === ids.value[1]))
const mode = ref('经历')
</script>
<template>
  <section class="studio" id="compare"><div class="shell">
    <header><h1>双人档案</h1><div class="studio-actions">
      <button v-for="tab in ['经历','关系','语录']" :key="tab" :aria-pressed="mode === tab" @click="mode = tab">{{ tab }}</button>
      <button @click="ids.reverse()">交换位置</button>
    </div></header>
    <div class="studio-line" aria-live="polite">
      <span>直接关系 · {{ direct?.label ?? '暂无记录' }}</span>
      <span>共同关联 · {{ shared.map(a => a.node.name).join('、') || '暂无记录' }}</span>
    </div>
    <div class="duo">
      <article v-for="(person,i) in pair" :key="i" class="studio-panel">
        <select v-model="ids[i]" :aria-label="i ? '右侧人物' : '左侧人物'">
          <option v-for="c in characters" :key="c.id" :value="c.id" :disabled="ids[1-i] === c.id">{{ c.name }}</option>
        </select>
        <img :src="assetUrl(person.image)" :alt="person.name" :style="{objectPosition: characterProfiles[person.id].crop}" />
        <h2>{{ characterProfiles[person.id].role }}</h2>
        <template v-if="mode === '语录'"><p v-for="quote in person.quotes" :key="quote">「{{ quote }}」</p></template>
        <template v-else>
          <p v-for="entry in characterProfiles[person.id][mode === '经历' ? 'timeline' : 'relationships']" :key="entry.title || entry.name">
            <strong>{{ entry.title || entry.name }}</strong>　{{ entry.note }}
          </p>
        </template>
        <RouterLink :to="'/character/' + person.id">完整档案</RouterLink>
      </article>
    </div>
  </div></section>
</template>
