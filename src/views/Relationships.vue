<script setup>
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { characters } from '../data/characters.js'
import ExhibitDialog from '../components/ExhibitDialog.vue'
import RelationshipMap from '../components/RelationshipMap.vue'

defineProps({ reduced: Boolean, quality: String })
const route = useRoute()
const person = computed(() => characters.find(item => item.id === route.query.person) ?? characters[0])
const expandedPerson = ref(null)
const graph = ref(null)
</script>

<template>
  <section id="relationships" class="characters-section" aria-labelledby="relation-title" tabindex="-1">
    <div class="shell archive-shell">
      <header class="archive-heading">
        <div>
          <h2 id="relation-title">人物关系图谱</h2>
          <p class="archive-english" lang="en">Character Relations</p>
          <p class="archive-intro">点选人物，循着金线看江湖里的相遇与交锋。</p>
        </div>
        <div class="reading-tools"><RouterLink class="map-toggle" to="/trail">关系寻踪</RouterLink>
        <button type="button" class="map-toggle" aria-haspopup="dialog" @click="expandedPerson = graph.selected">放大图谱</button></div>
      </header>
      <div class="relation-panel">
        <RelationshipMap ref="graph" :person="person" />
      </div>
    </div>
    <ExhibitDialog v-if="expandedPerson" title="人物关系图谱" @close="expandedPerson = null">
      <RelationshipMap expanded :person="expandedPerson" />
    </ExhibitDialog>
  </section>
</template>
