<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { characters } from '../data/characters.js'
import { gallery } from '../data/archive.js'
import { characterProfiles } from '../data/characterProfiles.js'
import CharacterPortraitDialog from '../components/CharacterPortraitDialog.vue'
import { favorites, toggleFavorite } from '../data/favorites.js'
import { assetUrl, characterSrcset, characterThumbnail } from '../utils/assetUrl.js'

const route = useRoute()
const portraitOpen = ref(false)
const person = computed(() => characters.find(item => item.id === route.params.id))
const profile = computed(() => person.value && characterProfiles[person.value.id])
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
        <div class="detail-heading"><RouterLink class="back-link" to="/characters">返回刺客档案</RouterLink><h1>{{ person.name }}</h1><p>{{ person.heading }}</p><div class="detail-actions"><RouterLink class="archive-preview" :to="{ name: 'relationships', query: { person: person.id } }">人物关系</RouterLink><button class="favorite-button" type="button" :aria-pressed="favorites.includes(person.id)" @click="toggleFavorite(person.id)">{{ favorites.includes(person.id) ? '已收藏' : '收藏角色' }}</button><button type="button" class="archive-preview" aria-haspopup="dialog" @click="portraitOpen = true">全屏展示</button></div></div>
        <img :src="assetUrl(person.image)" :srcset="characterSrcset(person.image)" sizes="(max-width: 700px) 100vw, 60vw" :alt="`${person.name} 的原站人物图片`" />
      </div>
    </section>
    <div class="shell detail-content">
      <section class="detail-bio"><h2>人物介绍</h2><p v-for="(paragraph, index) in person.bio" :key="index">{{ paragraph }}</p></section>
      <aside class="detail-quotes"><h2>人物语录</h2><blockquote v-for="(quote, index) in person.quotes" :key="index">{{ quote }}</blockquote></aside>
      <section class="detail-connections" aria-labelledby="relationships-title">
        <h2 id="relationships-title">人物关系</h2>
        <ul>
          <li v-for="relationship in profile.relationships" :key="relationship.name">
            <RouterLink v-if="relationship.id" :to="`/character/${relationship.id}`">{{ relationship.name }}</RouterLink>
            <strong v-else>{{ relationship.name }}</strong>
            <p>{{ relationship.note }}</p>
          </li>
        </ul>
      </section>
      <section class="detail-connections" aria-labelledby="appearances-title">
        <h2 id="appearances-title">剧情时间线</h2>
        <p>根据原站剧情和角色档案整理。下文含剧透。</p>
        <ol class="archive-timeline">
          <li v-for="event in profile.timeline" :key="event.title">
            <strong>{{ event.title }}</strong>
            <p>{{ event.note }}</p>
            <RouterLink v-if="event.chapter" :to="{ path: '/story', hash: '#' + event.chapter }">阅读相关分镜</RouterLink>
          </li>
        </ol>
        <RouterLink v-if="profile.frame !== undefined" class="timeline-frame"
          :to="{ path: '/gallery', query: { frame: String(profile.frame + 1) } }">查看静帧：{{ gallery[profile.frame].title }}</RouterLink>
      </section>
      <section class="detail-reflection"><h2>个人感悟</h2><p>{{ person.reflection }}</p></section>
      <nav class="detail-pager" aria-label="切换人物档案">
        <RouterLink class="detail-pager-profile" :to="`/character/${previous.id}`" :style="{ '--profile-accent': previous.accent }">
          <img :src="characterThumbnail(previous.image)" alt="" loading="lazy" width="160" height="90" /><span class="detail-direction">上一位角色</span><strong>{{ previous.name }}</strong>
        </RouterLink>
        <RouterLink to="/characters" class="detail-pager-all">全部档案</RouterLink>
        <RouterLink class="detail-pager-profile" :to="`/character/${next.id}`" :style="{ '--profile-accent': next.accent }">
          <img :src="characterThumbnail(next.image)" alt="" loading="lazy" width="160" height="90" /><span class="detail-direction">下一位角色</span><strong>{{ next.name }}</strong>
        </RouterLink>
      </nav>
    </div>
    <CharacterPortraitDialog v-if="portraitOpen" :person="person" @close="portraitOpen = false" />
  </main>
</template>
