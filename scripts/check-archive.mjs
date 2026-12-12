import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { characters } from '../src/data/characters.js'
import { chapters, gallery, seasons } from '../src/data/archive.js'

import { nodes, neighborsOf, pathBetween } from '../src/data/network.js'
import { shuffle } from '../src/data/shuffle.js'
import { questions } from '../src/data/questions.js'

assert.equal(new Set(questions.map(q => q.prompt)).size, questions.length)
for (const question of questions) {
  assert.ok(new Set(question.options).size === 4 && question.options.length === 4)
  assert.ok(question.options.includes(question.answer) && question.why.trim())
  assert.ok(existsSync(new URL(`../public${question.image}`, import.meta.url)))
}
assert.equal(pathBetween('bao', 'mei').length, 3)
for (const a of nodes) for (const b of nodes) {
  const path = pathBetween(a.id, b.id)
  assert.equal(path[0], a.id)
  assert.equal(path.at(-1), b.id)
  assert.ok(path.every((id,i) => !i || neighborsOf(id).some(n => n.node.id === path[i-1])))
}
assert.deepEqual(shuffle([1,2,3,4]).sort(), [1,2,3,4])
assert.equal(characters.length, 7)
assert.equal(chapters.length, 7)
assert.equal(gallery.length, 6)
assert.equal(seasons.length, 5)
assert.equal(new Set(characters.map(item => item.id)).size, 7)
assert.equal(new Set(chapters.map(item => item.id)).size, 7)
for (const item of [...characters, ...chapters, ...gallery, ...seasons]) {
  assert.ok(existsSync(new URL(`../public${item.image}`, import.meta.url)), `缺少图片：${item.image}`)
  assert.ok((item.name || item.title)?.trim(), '缺少角色名或标题')
}
for (const item of characters) {
  assert.ok(item.bio.length && item.bio.every(text => text.trim()) && item.quotes.length && item.reflection.trim(), `人物原文不完整：${item.id}`)
  assert.ok(existsSync(new URL(`../public/assets/thumbs/${item.image.match(/\d{14}/)?.[0]}.webp`, import.meta.url)), `缺少角色缩略图：${item.id}`)
  assert.ok(existsSync(new URL(`../public/assets/medium/${item.image.match(/\d{14}/)?.[0]}.webp`, import.meta.url)), `缺少角色中图：${item.id}`)
}
for (const item of chapters) assert.ok(item.paragraph.trim() && item.alt.trim(), `剧情章节不完整：${item.id}`)
for (const item of gallery) assert.ok(existsSync(new URL(`../public/assets/film/${item.image.match(/\d{14}/)?.[0]}.webp`, import.meta.url)), `缺少胶片缩略图：${item.title}`)
for (const item of seasons) assert.ok(existsSync(new URL(`../public/assets/poster/${item.image.match(/\d{14}/)?.[0]}.webp`, import.meta.url)), `缺少海报缩略图：${item.title}`)
assert.ok(existsSync(new URL('../public/assets/微信图片_20241213110014.webp', import.meta.url)), '缺少首屏图片')
console.log('原站内容数量与图片路径检查通过')
