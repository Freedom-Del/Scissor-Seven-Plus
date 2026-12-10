<script setup>
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { characters } from '../data/characters.js'
import { favorites, toggleFavorite } from '../data/favorites.js'
import { assetUrl, characterSrcset, characterThumbnail } from '../utils/assetUrl.js'

const route = useRoute()
const person = computed(() => characters.find(item => item.id === route.params.id))
const index = computed(() => characters.findIndex(item => item.id === route.params.id))
const previous = computed(() => characters[(index.value - 1 + characters.length) % characters.length])
const next = computed(() => characters[(index.value + 1) % characters.length])
watch(person, value => {
  if (!value) return
  document.title = `${value.name} · 刺客档案 | 暗影之境`
  try { sessionStorage.setItem('selected-character', value.id) } catch { /* 返回时仍可使用默认选择 */ }
}, { immediate: true })
</script>

<template>
  <main v-if="person" id="main" tabindex="-1" class="detail-page" :style="{ '--accent': person.accent }">
    <section class="detail-hero" :data-character="person.id">
      <div class="shell detail-hero-inner">
        <div class="detail-heading"><RouterLink class="back-link" to="/#characters">← 返回刺客档案</RouterLink><span class="eyebrow">ASSASSIN FILE / {{ String(person.index).padStart(2, '0') }}</span><h1>{{ person.name }}</h1><p>{{ person.heading }}</p><button class="favorite-button" type="button" :aria-pressed="favorites.includes(person.id)" @click="toggleFavorite(person.id)">{{ favorites.includes(person.id) ? '★ 已收藏' : '☆ 收藏角色' }}</button></div>
        <img :src="assetUrl(person.image)" :srcset="characterSrcset(person.image)" sizes="(max-width: 700px) 100vw, 60vw" :alt="`${person.name} 的原站人物图片`" />
      </div>
    </section>
    <div class="shell detail-content">
      <section class="detail-bio"><span class="eyebrow">01 / CHARACTER</span><h2>人物介绍</h2><p v-for="(paragraph, index) in person.bio" :key="index">{{ paragraph }}</p></section>
      <aside class="detail-quotes"><span class="eyebrow">02 / QUOTES</span><h2>人物语录</h2><blockquote v-for="(quote, index) in person.quotes" :key="index">{{ quote }}</blockquote></aside>
      <section class="detail-reflection"><span class="eyebrow">03 / PERSONAL NOTES</span><h2>个人感悟</h2><p>{{ person.reflection }}</p></section>
      <nav class="detail-pager" aria-label="切换人物档案">
        <RouterLink class="detail-pager-profile" :to="`/character/${previous.id}`" :style="{ '--profile-accent': previous.accent }">
          <img :src="characterThumbnail(previous.image)" alt="" loading="lazy" width="160" height="90" /><small>← 上一位</small><strong>{{ previous.name }}</strong>
        </RouterLink>
        <RouterLink to="/#characters" class="detail-pager-all">全部档案</RouterLink>
        <RouterLink class="detail-pager-profile" :to="`/character/${next.id}`" :style="{ '--profile-accent': next.accent }">
          <img :src="characterThumbnail(next.image)" alt="" loading="lazy" width="160" height="90" /><small>下一位 →</small><strong>{{ next.name }}</strong>
        </RouterLink>
      </nav>
    </div>
  </main>
</template>
