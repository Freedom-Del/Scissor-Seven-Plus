<script setup>
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { seasons } from '../data/archive.js'
import PosterGallery from '../components/PosterGallery.vue'
import SectionHeading from '../components/SectionHeading.vue'
defineProps({ reduced: Boolean, quality: String })
const route = useRoute()
const selectedSeason = ref(0)
watch(() => route.query.poster, poster => {
  const index = seasons.findIndex((_, i) => String(i + 1) === poster)
  selectedSeason.value = Math.max(0, index)
}, { immediate: true })
defineExpose({ advance() { selectedSeason.value = (selectedSeason.value + 1) % seasons.length } })
</script>

<template>
    <section id="seasons" class="seasons-section" aria-labelledby="seasons-title" tabindex="-1">
      <div class="shell"><SectionHeading title="海报里的故事" description="拖动海报切换，翻到背面读故事。" id="seasons-title" />
        <PosterGallery v-model="selectedSeason" />
      </div>
    </section>
</template>
