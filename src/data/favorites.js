import { ref } from 'vue'
import { characters } from './characters.js'

const validIds = new Set(characters.map(person => person.id))
let stored = []
try {
  const value = JSON.parse(localStorage.getItem('favorite-characters') || '[]')
  if (Array.isArray(value)) stored = value.filter(id => validIds.has(id))
} catch { /* 存储不可用时仍支持当前页面 */ }

export const favorites = ref([...new Set(stored)])
export function toggleFavorite(id) {
  if (!validIds.has(id)) return
  favorites.value = favorites.value.includes(id) ? favorites.value.filter(item => item !== id) : [...favorites.value, id]
  try { localStorage.setItem('favorite-characters', JSON.stringify(favorites.value)) } catch { /* 仅保留当前会话 */ }
}
