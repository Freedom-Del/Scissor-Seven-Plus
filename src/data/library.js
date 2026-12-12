import { ref } from 'vue'
import { characters } from './characters.js'
import { chapters, gallery, seasons } from './archive.js'
import { favorites, savedScenes } from './favorites.js'

export const library = [
  ...characters.map(c => ({ id: c.id, type: '人物', title: c.name, image: c.image, to: '/character/' + c.id, text: [c.en, ...c.bio, ...c.quotes].join(' ') })),
  ...chapters.map(c => ({ id: c.id, type: '分镜', title: c.title, image: c.image, to: '/story#' + c.id, text: c.paragraph })),
  ...gallery.map((c,i) => ({ id: 'frame'+i, type: '静帧', title: c.title, image: c.image, to: '/gallery?frame=' + (i+1), text: c.details.context })),
  ...seasons.map((c,i) => ({ id: 'poster'+i, type: '海报', title: c.title, image: c.image, to: '/seasons?poster=' + (i+1), text: c.visualNote })),
]
export const isSaved = item => item.type === '人物' ? favorites.value.includes(item.id) : item.type === '静帧' && savedScenes.value.includes(item.image)
export const reel = ref([])
export const notice = ref('')
try {
  const ids = JSON.parse(localStorage.getItem('studio-reel') || '[]')
  if (Array.isArray(ids)) reel.value = [...new Set(ids)].map(id => library.find(c => c.id === id)).filter(Boolean)
} catch { /* 仍可使用临时片单 */ }
export function saveReel(items) {
  reel.value = items
  try { localStorage.setItem('studio-reel', JSON.stringify(items.map(c => c.id))) }
  catch { notice.value = '浏览器存储不可用，片单仅在本页有效。' }
}
