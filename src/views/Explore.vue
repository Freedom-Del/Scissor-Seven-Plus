<script setup>
import { ref } from 'vue'
import { activities } from '../data/pages.js'
import { gallery, chapters } from '../data/archive.js'
import { characters } from '../data/characters.js'
import { assetUrl } from '../utils/assetUrl.js'
import '../styles/studio.css'
defineProps({ reduced: Boolean, quality: String })
const group = ref('全部')
const covers = {
  compare: gallery[2], trail: gallery[1], sequence: chapters[0], reel: gallery[4],
  quotes: characters[0], pairs: characters[1], search: gallery[0], quiz: gallery[3],
}
</script>
<template>
  <section class="studio" id="explore">
    <div class="shell">
      <header><h1>互动展馆</h1>
        <div class="studio-actions">
          <button v-for="item in ['全部','探索','挑战','创作']" :key="item" :aria-pressed="group === item" @click="group = item">{{ item }}</button>
        </div>
      </header>
      <div class="studio-grid">
        <RouterLink v-for="item in activities.filter(a => group === '全部' || a.group === group)" :key="item.name" :to="item.path" class="studio-door">
          <img :src="assetUrl(covers[item.name].image)" alt="" />
          <div><h2>{{ item.title }}</h2><p>{{ item.note }}</p></div>
        </RouterLink>
      </div>
    </div>
  </section>
</template>
