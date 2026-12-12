import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import Exhibition from './views/Exhibition.vue'
import { pages, activities } from './data/pages.js'
import { characters } from './data/characters.js'
import { assetUrl } from './utils/assetUrl.js'
import './styles.css'
import './styles/cinematic.css'
import './styles/immersive.css'
import './styles/exhibition.css'
import './styles/character-archive.css'
import './styles/cinema-gallery.css'
import './styles/showcase.css'
import './styles/interaction.css'
import './styles/navigation.css'

if (!location.hash || location.hash === '#/') {
  const preload = document.createElement('link')
  preload.rel = 'preload'
  preload.as = 'image'
  preload.href = assetUrl('/assets/微信图片_20241213110014.webp')
  document.head.append(preload)
}

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: Exhibition, children: [...pages, ...activities].map(({ path, name, component, title, parent }) => ({
      path: path.slice(1), name, component, meta: { title, parent },
    })) },
    { path: '/character/:id', component: () => import('./views/Character.vue'), beforeEnter: to => characters.some(person => person.id === to.params.id) || '/' },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    if (!to.hash) return { top: 0, behavior: 'instant' }
    return new Promise(resolve => {
      let attempts = 0
      function locate() {
        const anchor = document.getElementById(to.hash.slice(1))
        if (anchor) return resolve({ el: anchor.closest('.story-stage') ?? anchor, top: 84, behavior: 'instant' })
        if (++attempts < 90) requestAnimationFrame(locate)
        else resolve({ top: 0, behavior: 'instant' })
      }
      locate()
    })
  },
})

// Preserve shared links from the original single-page exhibition.
router.beforeEach(to => {
  if (to.path !== '/' || !to.hash) return
  const id = to.hash.slice(1)
  if (/^(chapter|act)-/.test(id)) return { name: 'story', hash: to.hash, query: to.query }
  if (pages.some(page => page.name === id)) return { name: id, query: to.query }
})
router.afterEach((to, from, failure) => {
  if (!failure && to.meta.title) document.title = to.name === 'home' ? '刺客伍六七 · 暗影之境' : to.meta.title + ' · 暗影之境'
})

createApp(App).use(router).mount('#app')
