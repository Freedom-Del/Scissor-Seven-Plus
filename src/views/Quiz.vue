<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { questions } from '../data/questions.js'
import { assetUrl } from '../utils/assetUrl.js'
import '../styles/quiz.css'

defineProps({ reduced: Boolean, quality: String })
const library = ref(false)
const query = ref('')
const heading = ref(null)
const all = questions.map((_, i) => i)
const storageKey = 'jianghu-quiz-v1'
function loadRound() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey))
    if (saved && Array.isArray(saved.ids) && saved.ids.length && new Set(saved.ids).size === saved.ids.length &&
      saved.ids.every(id => all.includes(id)) && Array.isArray(saved.answers) && saved.answers.length <= saved.ids.length &&
      saved.answers.every((value, i) => questions[saved.ids[i]].options.includes(value)) &&
      Number.isInteger(saved.index) && saved.index >= 0 && [0, 1].includes(saved.answers.length - saved.index)) return saved
  } catch { /* 隐私模式下仍可答题 */ }
  return { ids: all, index: 0, answers: [] }
}
const round = ref(loadRound())
watch(round, value => {
  try { sessionStorage.setItem(storageKey, JSON.stringify(value)) } catch { /* 本页保留 */ }
}, { deep: true })
const current = computed(() => questions[round.value.ids[round.value.index]])
const choice = ref('')
const submitted = computed(() => round.value.answers[round.value.index])
const mistakes = computed(() => round.value.ids.filter((id, i) => i < round.value.answers.length && round.value.answers[i] !== questions[id].answer))
const score = computed(() => round.value.answers.length - mistakes.value.length)
const results = computed(() => questions.filter(q => [q.category, q.prompt, q.answer, q.why].join(' ').includes(query.value.trim())))

function submit() {
  if (!submitted.value && current.value.options.includes(choice.value)) round.value.answers.push(choice.value)
}
async function advance(ids) {
  if (ids) round.value = { ids, index: 0, answers: [] }
  else if (submitted.value) round.value.index++
  choice.value = ''
  await nextTick()
  heading.value?.focus({ preventScroll: true })
  if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' })
}
</script>

<template>
  <section id="quiz" aria-labelledby="quiz-title">
    <div class="shell quiz-shell">
      <header class="quiz-head">
        <h1 id="quiz-title">江湖问答</h1>
        <div class="quiz-modes" role="group" aria-label="问答模式">
          <button type="button" :aria-pressed="!library" @click="library = false">答题挑战</button>
          <button type="button" :aria-pressed="library" @click="library = true">查答案</button>
        </div>
      </header>

      <div v-if="library" class="quiz-library">
        <input v-model="query" type="search" placeholder="搜索问题、人物或台词" aria-label="搜索问答" />
        <p v-if="!results.length" role="status">没有匹配的问答。<button type="button" @click="query = ''">查看全部</button></p>
        <details v-for="item in results" :key="item.prompt">
          <summary>{{ item.prompt }}</summary>
          <strong>{{ item.answer }}</strong>
          <p>{{ item.why }}</p>
          <RouterLink :to="item.source">查看出处</RouterLink>
        </details>
      </div>

      <div v-else-if="current" class="quiz-stage">
        <div class="quiz-still">
          <img :key="current.image" :src="assetUrl(current.image)" :alt="current.category + '配图'" />
          <div class="quiz-counter">
            <span>{{ current.category }}</span>
            <span>第 {{ round.index + 1 }} / {{ round.ids.length }} 题</span>
          </div>
          <div class="quiz-meter" aria-hidden="true">
            <i v-for="(id, i) in round.ids" :key="id" :class="{ done: round.answers[i], missed: mistakes.includes(id) }"></i>
          </div>
        </div>
        <form class="quiz-form" @submit.prevent="submit">
          <h2 id="question" ref="heading" tabindex="-1">{{ current.prompt }}</h2>
          <div class="quiz-options" role="radiogroup" aria-labelledby="question">
            <label v-for="(option,i) in current.options" :key="option"
              :class="{ picked: (submitted || choice) === option, correct: submitted && option === current.answer }">
              <input type="radio" name="option" :value="option" :checked="(submitted || choice) === option"
                :disabled="!!submitted" @change="choice = option" />
              <span aria-hidden="true">{{ 'ABCD'[i] }}</span>{{ option }}
            </label>
          </div>
          <div aria-live="polite">
            <div v-if="submitted" class="quiz-feedback">
              <strong>{{ submitted === current.answer ? '答对了' : '答错了' }}，正确答案是{{ current.answer }}。</strong>
              <p>{{ current.why }}</p>
              <RouterLink :to="current.source">查看出处</RouterLink>
            </div>
          </div>
          <div class="quiz-actions">
            <span>已答对 {{ score }} 题</span>
            <button v-if="!submitted" class="quiz-primary" type="submit" :disabled="!choice">提交答案</button>
            <button v-else class="quiz-primary" type="button" @click="advance()">{{ round.index + 1 === round.ids.length ? '查看成绩' : '下一题' }}</button>
          </div>
        </form>
      </div>

      <div v-else class="quiz-result">
        <h2 ref="heading" tabindex="-1">{{ mistakes.length ? '本轮成绩' : '全部答对' }}</h2>
        <p>共 {{ round.ids.length }} 题，答对 {{ score }} 题。</p>
        <div class="quiz-actions">
          <button v-if="mistakes.length" type="button" class="quiz-primary" @click="advance(mistakes)">重练错题</button>
          <button type="button" @click="advance(all)">重新挑战全部</button>
        </div>
        <article v-for="(id, i) in round.ids" :key="id">
          <h3>{{ questions[id].prompt }}</h3>
          <p v-if="mistakes.includes(id)">你的选择是{{ round.answers[i] }}。</p>
          <strong>正确答案是{{ questions[id].answer }}。</strong>
          <p>{{ questions[id].why }}</p>
          <RouterLink :to="questions[id].source">查看出处</RouterLink>
        </article>
      </div>
    </div>
  </section>
</template>
