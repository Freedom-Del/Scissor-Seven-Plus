import { characters } from './characters.js'

export const nodes = [
  ['qi', '伍六七', 365, 198], ['qingfeng', '青凤', 597, 207],
  ['chiya', '赤牙', 160, 337], ['heiniao', '黑鸟', 138, 106],
  ['baihu', '白狐', 75, 218], ['shimen', '石门', 404, 445],
  ['manzhushahua', '曼珠沙华', 612, 407], ['mei', '梅花十三', 503, 66],
  ['bao', '鸡大保', 287, 48], ['jiang', '江惠莲', 84, 456],
  ['guild', '暗影组织', 370, 331],
].map(([id, name, x, y]) => ({ id, name, x, y, profile: characters.find(person => person.id === id) }))
export const byId = Object.fromEntries(nodes.map(node => [node.id, node]))
export const links = [
  ['qi','bao','搭档'], ['qi','mei','相遇'], ['qi','heiniao','交锋'], ['qi','chiya','交锋'],
  ['qi','qingfeng','卷入计划'], ['qingfeng','mei','师徒'], ['chiya','jiang','同门'],
  ['baihu','chiya','对峙'], ['qi','guild','曾效力'], ['qingfeng','guild','谋划'],
  ['guild','manzhushahua','成员'], ['guild','shimen','成员'], ['guild','heiniao','成员'],
  ['guild','chiya','成员'], ['guild','baihu','成员'],
].map(([a,b,label]) => ({ a: byId[a], b: byId[b], label }))

export function neighborsOf(id) {
  return links.filter(({ a, b }) => a.id === id || b.id === id)
    .map(({ a, b, label }) => ({ node: a.id === id ? b : a, label }))
}

export function pathBetween(start, end) {
  const paths = [[start]]
  const seen = new Set([start])
  for (const path of paths) {
    const last = path.at(-1)
    if (last === end) return path
    for (const { node } of neighborsOf(last)) {
      if (seen.has(node.id)) continue
      seen.add(node.id)
      paths.push([...path, node.id])
    }
  }
  return []
}
