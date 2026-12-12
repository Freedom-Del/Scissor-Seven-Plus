<script setup>
import { ref } from 'vue'
import { characters } from '../data/characters.js'
import { gallery, seasons } from '../data/archive.js'
import SectionHeading from '../components/SectionHeading.vue'
import EmberFinale from '../components/EmberFinale.vue'
import { assetUrl, characterSrcset, characterThumbnail, filmThumbnail, posterThumbnail } from '../utils/assetUrl.js'
defineProps({ reduced: Boolean, quality: String })
const finale = ref(null)
defineExpose({ illuminate() { finale.value?.illuminate() } })
</script>

<template>
    <section id="credits" class="credits-section" aria-labelledby="credits-title" tabindex="-1">
      <EmberFinale ref="finale" :image="assetUrl(gallery[1].image)" :reduced="reduced" :quality="quality" />
      <div class="shell credits-inner">
        <div class="credits-copy">
          <SectionHeading title="散场之后" description="选一张图，回到相关档案、分镜或海报。" id="credits-title" />
        </div>
        <nav class="credits-revisit" aria-label="继续探索">
          <RouterLink to="/character/qi"><img :src="characterThumbnail(characters[0].image)" :srcset="characterSrcset(characters[0].image)" sizes="(max-width: 760px) 100vw, 520px" alt="" loading="lazy" /><span>重读伍六七档案</span></RouterLink>
          <RouterLink to="/story#chapter-05"><img :src="filmThumbnail(gallery[1].image)" alt="" loading="lazy" /><span>重返迷雾深处</span></RouterLink>
          <RouterLink to="/seasons?poster=5"><img :src="posterThumbnail(seasons[4].image)" alt="" loading="lazy" /><span>回看记忆碎片</span></RouterLink>
        </nav>
        <div class="credits-meta"><RouterLink to="/">回到片头</RouterLink></div>
      </div>
    </section>
</template>
