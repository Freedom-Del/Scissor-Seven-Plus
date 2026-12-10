import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const server = createServer(async (request, response) => {
  const path = decodeURIComponent(request.url.split('?')[0])
  if (!path.startsWith('/demo/')) { response.writeHead(404).end(); return }
  const file = resolve('dist', path.slice('/demo/'.length) || 'index.html')
  if (!file.startsWith(resolve('dist'))) { response.writeHead(403).end(); return }
  try {
    const body = await readFile(file)
    response.setHeader('content-type', file.endsWith('.js') ? 'text/javascript' : file.endsWith('.webp') ? 'image/webp' : 'text/html')
    response.writeHead(200).end(body)
  } catch { response.writeHead(404).end() }
})
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const page = await fetch(`http://127.0.0.1:${server.address().port}/demo/`)
  assert.equal(page?.status, 200, '子路径页面不可访问')
  const html = await page.text()
  assert.match(html, /\/demo\/assets\//, '构建资源路径未使用 base')
  const script = html.match(/src="([^"]+\.js)"/)?.[1]
  assert.ok(script, '未找到入口脚本')
  for (const path of [script, '/demo/assets/thumbs/20241216171035.webp', '/demo/assets/medium/20241216171035.webp', '/demo/assets/film/20241215120904.webp', '/demo/assets/poster/20241215190307.webp']) {
    const response = await fetch(new URL(path, page.url))
    assert.equal(response.status, 200, `资源不可访问：${path}`)
    assert.notEqual(response.headers.get('content-type')?.split(';')[0], 'text/html', `错误回退到页面：${path}`)
  }
  console.log('子路径页面、入口脚本及图片访问通过')
} finally {
  server.close()
}
