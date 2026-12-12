<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { characters } from '../data/characters.js'
import { characterProfiles } from '../data/characterProfiles.js'
import { favorites, toggleFavorite } from '../data/favorites.js'
import { assetUrl, characterSrcset } from '../utils/assetUrl.js'
import ExhibitDialog from './ExhibitDialog.vue'
import RelationshipMap from './RelationshipMap.vue'
import CharacterPortraitDialog from './CharacterPortraitDialog.vue'

const props = defineProps({ reduced: Boolean })
const query = ref('')
const showFavorites = ref(false)
const quoteIndex = ref(0)
const selected = ref(characters[0].id)
const preview = ref(null)
const expandedPerson = ref(null)
const graph = ref(null)
const rail = ref(null)
const imageSizes = '(max-width: 640px) 190px, 260px'
try {
  const saved = sessionStorage.getItem('selected-character')
  if (characters.some(person => person.id === saved)) selected.value = saved
} catch { /* 当前页面仍可切换角色 */ }

const visibleCharacters = computed(() => {
  const term = query.value.trim().toLowerCase().replace(/\s+/g, '')
  return characters.filter(person => (
    (!showFavorites.value || favorites.value.includes(person.id)) &&
    `${person.name} ${person.en}`.toLowerCase().replace(/\s+/g, '').includes(term)
  ))
})
const activeCharacter = computed(() => visibleCharacters.value.find(person => person.id === selected.value) ?? visibleCharacters.value[0])
const activeProfile = computed(() => activeCharacter.value && characterProfiles[activeCharacter.value.id])

function select(person) {
  quoteIndex.value = person.id === selected.value ? (quoteIndex.value + 1) % person.quotes.length : 0
  selected.value = person.id
  try { sessionStorage.setItem('selected-character', person.id) } catch { /* 当前页面仍可切换角色 */ }
}

async function onSelectorKey(event, person) {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
  event.preventDefault()
  const list = visibleCharacters.value
  const index = list.indexOf(person)
  const next = list[(index + (event.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length]
  select(next)
  await nextTick()
  rail.value?.querySelector(`[data-person="${next.id}"]`)?.focus({ preventScroll: true })
}

function onSelectorTransition(event) {
  if (event.propertyName === 'flex-basis' && event.target.matches('button[aria-pressed=true]')) {
    ensureSelectedVisible()
  }
}

function ensureSelectedVisible() {
  const button = rail.value?.querySelector('[aria-pressed=true]')
  if (!button) return
  const bounds = rail.value.getBoundingClientRect()
  const item = button.getBoundingClientRect()
  const shift = item.left < bounds.left ? item.left - bounds.left - 4
    : item.right > bounds.right ? item.right - bounds.right + 4 : 0
  if (shift) rail.value.scrollBy({ left: shift, behavior: props.reduced ? 'instant' : 'smooth' })
}

onMounted(ensureSelectedVisible)
watch(activeCharacter, async () => {
  quoteIndex.value = 0
  await nextTick()
  ensureSelectedVisible()
})
function advance() {
  const list = visibleCharacters.value
  if (list.length) selected.value = list[(list.indexOf(activeCharacter.value) + 1) % list.length].id
}
defineExpose({ advance })

function resetFilters() {
  query.value = ''
  showFavorites.value = false
}
</script>

<template>
  <section id="characters" class="characters-section" aria-labelledby="characters-title" tabindex="-1">
    <div class="archive-mist" aria-hidden="true" :style="{ color: activeCharacter?.accent }"></div>
    <div class="shell archive-shell">
      <header class="archive-heading">
        <div>
          <h2 id="characters-title">暗影人物档案</h2>
          <p class="archive-english" lang="en">Character Archive</p>
          <p class="archive-intro">江湖各有来处，翻开卷宗，寻七人的旧事。</p>
        </div>
        <div class="archive-overview">
          <dl class="archive-counts">
            <div><dt>收录角色</dt><dd>{{ characters.length }}</dd></div>
            <div><dt>已收藏</dt><dd>{{ favorites.length }}</dd></div>
          </dl>
          <p aria-live="polite">{{ activeCharacter ? `正在翻阅：${activeCharacter.name}` : '当前筛选下暂无角色' }}</p>
        </div>
      </header>
      <div class="archive-toolbar">
        <label class="archive-search">
          <span>角色搜索</span>
          <input v-model="query" type="search" placeholder="输入角色名，例如石门" />
        </label>
        <RouterLink class="map-toggle" to="/#relationships">人物关系图谱</RouterLink>
        <div class="character-filters" role="group" aria-label="筛选刺客档案">
          <button type="button" :aria-pressed="!showFavorites" @click="showFavorites = false">全部角色</button>
          <button type="button" :aria-pressed="showFavorites" @click="showFavorites = true">我的收藏</button>
        </div>
      </div>
      <div v-if="activeCharacter" class="cast-archive">
        <div class="cast-index">
          <div ref="rail" class="character-selector" role="group" aria-label="选择刺客" @transitionend="onSelectorTransition">
            <button v-for="person in visibleCharacters" :key="person.id" :data-index="person.index - 1" :data-person="person.id"
              type="button" :aria-pressed="activeCharacter === person"
              :style="{ '--portrait-accent': person.accent, '--portrait-crop': characterProfiles[person.id].crop }"
              @click="select(person)" @keydown="onSelectorKey($event, person)">
              <img :src="assetUrl(person.image)" :srcset="characterSrcset(person.image)"
                :sizes="activeCharacter === person ? imageSizes : '120px'" alt="" loading="lazy" decoding="async" />
              <span class="portrait-air" aria-hidden="true"><i v-for="n in 5" :key="n" :style="{ '--n': n }"></i></span>
              <strong>{{ characterProfiles[person.id].cardName ?? person.name }}</strong>
            </button>
          </div>
        </div>
        <article class="character-showcase" :data-character="activeCharacter.id" :style="{ '--accent': activeCharacter.accent }">
          <div :key="activeCharacter.id" class="character-showcase-copy archive-profile-in">
            <p class="archive-file">档案 {{ String(activeCharacter.index).padStart(3, '0') }}<span>{{ activeProfile.role }}</span></p>
            <h3>{{ activeCharacter.name }}</h3>
            <p class="profile-english" lang="en">{{ activeCharacter.en }}</p>
            <p class="profile-summary">{{ activeCharacter.archiveLead }}</p>
            <figure class="cast-quote"><blockquote :key="quoteIndex">{{ activeCharacter.quotes[quoteIndex] ?? activeCharacter.quotes[0] }}</blockquote><figcaption>原站收录语录</figcaption></figure>
            <div class="character-actions">
              <RouterLink class="blade-button" :to="`/character/${activeCharacter.id}`">查看完整档案</RouterLink>
              <button class="favorite-button" type="button" :aria-pressed="favorites.includes(activeCharacter.id)" @click="toggleFavorite(activeCharacter.id)">{{ favorites.includes(activeCharacter.id) ? '已收藏' : '收藏角色' }}</button>
              <button class="archive-preview" type="button" aria-haspopup="dialog" @click="preview = activeCharacter">全屏展示</button>
            </div>
          </div>
        </article>
      </div>
      <div v-else class="character-empty">
        <p>{{ showFavorites && !query.trim() ? '还没有收藏的角色。' : '没有找到符合条件的角色。' }}</p>
        <button type="button" @click="resetFilters">查看全部角色</button>
      </div>
      <section id="relationships" class="relation-panel" aria-labelledby="relation-title" tabindex="-1">
        <header>
          <h3 id="relation-title">人物关系图谱</h3>
          <button type="button" class="map-toggle" aria-haspopup="dialog" @click="expandedPerson = graph.selected">放大图谱</button>
        </header>
        <RelationshipMap ref="graph" :person="activeCharacter ?? characters[0]" />
      </section>
    </div>
    <ExhibitDialog v-if="expandedPerson" title="人物关系图谱" @close="expandedPerson = null">
      <RelationshipMap expanded :person="expandedPerson" />
    </ExhibitDialog>
    <CharacterPortraitDialog v-if="preview" :person="preview" @close="preview = null" />
  </section>
</template>
