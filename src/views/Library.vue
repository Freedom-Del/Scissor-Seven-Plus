<script setup>
import { computed, ref } from 'vue'
import { library, reel, isSaved, notice, saveReel } from '../data/library.js'
import { assetUrl } from '../utils/assetUrl.js'
import '../styles/studio.css'
defineProps({ reduced: Boolean, quality: String })
const keyword = ref('')
const category = ref('全部')
const results = computed(() => library.filter(item =>
  (category.value === '全部' || category.value === item.type || (category.value === '已收藏' && isSaved(item))) &&
  (item.title + item.text).toLowerCase().includes(keyword.value.toLowerCase().trim())))
function toggle(item) {
  saveReel(reel.value.includes(item) ? reel.value.filter(c => c !== item) : [...reel.value, item])
}
</script>
<template>
  <section class="studio" id="search"><div class="shell">
    <header><h1>全站检索</h1><RouterLink class="primary" to="/reel">我的放映厅（{{ reel.length }}）</RouterLink></header>
    <input type="search" v-model="keyword" placeholder="输入角色、台词或剧情关键词" aria-label="搜索展品" />
    <div class="studio-line"><button v-for="group in ['全部','人物','分镜','静帧','海报','已收藏']" :key="group" :aria-pressed="category === group" @click="category = group">{{ group }}</button>
      <span role="status">找到 {{ results.length }} 项 {{ notice }}</span>
    </div>
    <p v-if="!results.length">没有匹配的展品。<button @click="category='全部'; keyword=''">清除筛选</button></p>
    <div class="studio-grid">
      <article v-for="item in results" :key="item.id" class="library-item">
        <RouterLink :to="item.to"><img :src="assetUrl(item.image)" alt="" loading="lazy" /><h2>{{ item.title }}</h2></RouterLink>
        <div><span>{{ item.type }}</span><button :aria-pressed="reel.includes(item)" @click="toggle(item)">{{ reel.includes(item) ? '移出片单' : '加入片单' }}</button></div>
      </article>
    </div>
  </div></section>
</template>
