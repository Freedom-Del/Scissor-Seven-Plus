import { ref } from 'vue'
import { characters } from './characters.js'
import { gallery } from './archive.js'

function savedList(key, ids) {
  const valid = new Set(ids)
  const items = ref([])
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? '[]')
    if (Array.isArray(stored)) items.value = [...new Set(stored.filter(id => valid.has(id)))]
  } catch { /* 存储不可用时仍可在本页收藏 */ }

  function toggle(id) {
    if (!valid.has(id)) return
    items.value = items.value.includes(id) ? items.value.filter(item => item !== id) : [...items.value, id]
    try { localStorage.setItem(key, JSON.stringify(items.value)) } catch { /* 仅保留当前会话 */ }
  }
  return { items, toggle }
}

export const { items: favorites, toggle: toggleFavorite } = savedList('favorite-characters', characters.map(person => person.id))
export const { items: savedScenes, toggle: toggleScene } = savedList('favorite-scenes', gallery.map(scene => scene.image))
