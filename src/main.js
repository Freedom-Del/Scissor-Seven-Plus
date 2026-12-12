import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import Home from './views/Home.vue'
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

if (!location.hash || location.hash === '#/' || location.hash.startsWith('#/#')) {
  const preload = document.createElement('link')
  preload.rel = 'preload'
  preload.as = 'image'
  preload.href = assetUrl('/assets/微信图片_20241213110014.webp')
  document.head.append(preload)
}

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: Home },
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

createApp(App).use(router).mount('#app')
