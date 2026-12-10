import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, sep } from 'node:path'

const output = resolve(process.argv[2] || 'docs/performance.json')
const snapshots = resolve(output, '..')
const chromePath = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const profile = await mkdtemp(resolve(tmpdir(), 'scissor-seven-browser-'))
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4184', '--strictPort'], { windowsHide: true, stdio: 'ignore' })
const chrome = spawn(chromePath, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=9224', '--remote-allow-origins=*', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' })
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
let socket

async function waitFor(url) {
  for (let attempt = 0; attempt < 60; attempt++) {
    try { const response = await fetch(url); if (response.ok) return response } catch { /* service is starting */ }
    await pause(200)
  }
  throw new Error(`无法连接 ${url}`)
}

try {
  await waitFor('http://127.0.0.1:4184/')
  const tabs = await (await waitFor('http://127.0.0.1:9224/json/list')).json()
  const endpoint = tabs.find(tab => tab.type === 'page')?.webSocketDebuggerUrl
  if (!endpoint) throw new Error('Chrome 页面未启动')
  socket = new WebSocket(endpoint)
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
  let sequence = 0
  const pending = new Map()
  const runtimeExceptions = []
  socket.onmessage = event => {
    const message = JSON.parse(event.data)
    if (message.method === 'Runtime.exceptionThrown') runtimeExceptions.push(message.params.exceptionDetails.text)
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      const error = message.params.args.map(arg => arg.value ?? arg.description).join(' ')
      if (error.includes('THREE.WebGLProgram')) runtimeExceptions.push(error)
    }
    if (!message.id) return
    const task = pending.get(message.id)
    pending.delete(message.id)
    message.error ? task.reject(new Error(message.error.message)) : task.resolve(message.result)
  }
  function command(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++sequence
      pending.set(id, { resolve, reject })
      socket.send(JSON.stringify({ id, method, params }))
    })
  }
  async function evaluate(expression) {
    const result = await command('Runtime.evaluate', { expression, returnByValue: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text)
    return result.result.value
  }

  await command('Page.enable')
  await command('Runtime.enable')
  await command('Network.enable')
  await command('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 1, mobile: true })
  await command('Emulation.setCPUThrottlingRate', { rate: 4 })
  await command('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750 })
  await command('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.__measure = { lcp: 0, cls: 0 };
    new PerformanceObserver(list => { for (const entry of list.getEntries()) window.__measure.lcp = entry.startTime }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__measure.cls += entry.value }).observe({ type: 'layout-shift', buffered: true });
  ` })
  const runs = []
  await Promise.all(['phase5', 'phase6', 'phase7', 'phase9'].map(name => mkdir(resolve(snapshots, name), { recursive: true })))
  for (let index = 0; index < 3; index++) {
    await command('Network.clearBrowserCache')
    await command('Page.navigate', { url: `http://127.0.0.1:4184/?run=${index}#/` })
    await pause(4500)
    const result = await evaluate(`(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const resources = performance.getEntriesByType('resource');
      return { lcpMs: Math.round(window.__measure?.lcp || 0), cls: Number((window.__measure?.cls || 0).toFixed(4)), domContentLoadedMs: Math.round(nav?.domContentLoadedEventEnd || 0), loadMs: Math.round(nav?.loadEventEnd || 0), resourceBytes: resources.reduce((sum, item) => sum + (item.transferSize || 0), 0), resourceCount: resources.length, width: innerWidth, scrollWidth: document.documentElement.scrollWidth };
    })()`)
    runs.push(result)
  }
  const mobileScreenshot = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
  await writeFile(resolve(snapshots, 'phase4-mobile.png'), Buffer.from(mobileScreenshot.data, 'base64'))
  const overflowNodes = await evaluate(`[...document.querySelectorAll('body *')].filter(element => { const rect = element.getBoundingClientRect(); return rect.right > innerWidth + 1 && getComputedStyle(element.parentElement || element).overflowX === 'visible' }).slice(0, 20).map(element => ({ tag: element.tagName, className: String(element.className).slice(0, 80), parent: String(element.parentElement?.className).slice(0, 80), right: Math.round(element.getBoundingClientRect().right) }))`)
  const median = key => [...runs.map(run => run[key])].sort((a, b) => a - b)[1]
  await command('Emulation.setCPUThrottlingRate', { rate: 1 })
  await command('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
  await command('Page.navigate', { url: 'http://127.0.0.1:4184/#/character/qi' })
  await pause(800)
  const directCharacter = await evaluate('document.querySelector("main h1")?.textContent')
  assert.match(directCharacter, /伍六七/)
  await evaluate('document.querySelector(".detail-heading .favorite-button").click()')
  assert.equal(await evaluate('document.querySelector(".detail-heading .favorite-button").getAttribute("aria-pressed")'), 'true')
  assert.match(await evaluate('localStorage.getItem("favorite-characters")'), /"qi"/)
  assert.ok(await evaluate('document.querySelectorAll("#relationships-title + ul > li").length >= 2'))
  assert.ok(await evaluate('document.querySelectorAll(".archive-timeline > li").length >= 2'))
  await evaluate('document.querySelector(".timeline-frame").click()')
  await pause(650)
  assert.equal(await evaluate('location.hash'), '#/?frame=4#gallery')
  assert.equal(await evaluate('Array.from(document.querySelectorAll(".film-meter button")).indexOf(document.querySelector(".film-meter [aria-current]"))'), 3)
  await command('Page.navigate', { url: 'http://127.0.0.1:4184/#/character/qi' })
  await pause(650)
  await evaluate('document.querySelector(".detail-pager a:last-child").click()')
  await pause(650)
  const nextCharacter = await evaluate('({name:document.querySelector("main h1")?.textContent,title:document.title})')
  assert.match(nextCharacter.name, /曼珠沙华/)
  assert.match(nextCharacter.title, /曼珠沙华/)
  const characterScreenshot = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
  await writeFile(resolve(snapshots, 'phase4-character.png'), Buffer.from(characterScreenshot.data, 'base64'))
  await evaluate('document.querySelector(".back-link").click()')
  await pause(900)
  const anchor = await evaluate('({hash:location.hash,top:Math.round(document.querySelector("#characters").getBoundingClientRect().top)})')
  assert.match(anchor.hash, /characters$/)
  assert.ok(anchor.top >= 0 && anchor.top < 130, `档案锚点偏移：${anchor.top}`)
  assert.match(await evaluate('document.querySelector(".character-showcase h3").textContent'), /曼珠沙华/)
  await evaluate('document.querySelectorAll(".character-filters button")[1].click()')
  assert.equal(await evaluate('document.querySelectorAll(".character-selector button").length'), 1)
  await evaluate('document.querySelectorAll(".character-filters button")[0].click()')
  assert.equal(await evaluate('document.querySelectorAll(".archive-counts dd")[1].textContent'), '1')
  for (const [term, count] of [['石门', 1], ['unknown', 0], ['', 7]]) {
    await evaluate('(() => { const input = document.querySelector(".archive-search input"); input.value = ' + JSON.stringify(term) + '; input.dispatchEvent(new Event("input", { bubbles: true })) })()')
    assert.equal(await evaluate('document.querySelectorAll(".character-selector button").length'), count)
    if (count === 1) assert.equal(await evaluate('document.querySelector(".character-showcase").dataset.character'), 'shimen')
    if (!count) assert.ok(await evaluate('!!document.querySelector(".character-empty")'))
  }
  await evaluate('document.querySelector(".character-showcase .archive-preview").focus(); document.activeElement.click()')
  assert.ok(await evaluate('!!document.querySelector(".portrait-dialog:modal")'))
  await command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await pause(150)
  assert.equal(await evaluate('document.querySelector(".portrait-dialog")'), null)
  assert.ok(await evaluate('document.activeElement.matches(".character-showcase .archive-preview")'))
  await evaluate('for (let i = 0; i < 20; i++) document.querySelector(`.character-selector [data-index="${i % 7}"]`).click(); document.querySelector(`.character-selector [data-index="6"]`).click()')
  await pause(700)
  assert.match(await evaluate('document.querySelector(".character-showcase h3").textContent'), /青凤/)
  await evaluate('document.querySelector("#characters").scrollIntoView({behavior:"instant"})')
  await pause(350)
  await writeFile(resolve(snapshots, 'phase5/03-character-stage.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  const urlBeforeSkip = await evaluate('location.href')
  await evaluate('document.querySelector(".skip-link").click()')
  assert.equal(await evaluate('document.activeElement.id'), 'main')
  assert.equal(await evaluate('location.href'), urlBeforeSkip)
  await evaluate('document.querySelectorAll(".gallery-item")[1].click()')
  assert.match(await evaluate('document.querySelector(".cinema-info h3").textContent'), /青凤与首领之战/)
  await evaluate('document.querySelector("#gallery").scrollIntoView({behavior:"instant"})')
  await pause(600)
  await writeFile(resolve(snapshots, 'phase5/06-cinema.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await evaluate('document.querySelector(".cinema-open").click()')
  assert.equal(await evaluate('document.body.style.overflow'), 'hidden')
  assert.equal(await evaluate('document.querySelector("#app").inert'), true)
  await evaluate('document.querySelector(".lightbox-fit").click()')
  assert.equal(await evaluate('document.querySelector(".lightbox-original") !== null'), true)
  await evaluate('document.querySelector(".lightbox-fit").click()')
  await evaluate('document.querySelector(".lightbox").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }))')
  assert.match(await evaluate('document.querySelector(".cinema-lightbox-bar p").textContent'), /赤牙与白狐之战/)
  await evaluate('document.querySelector(".lightbox").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))')
  assert.equal(await evaluate('document.querySelector(".lightbox")'), null)
  await evaluate('document.querySelectorAll(".gallery-item")[1].click()')
  assert.notEqual(await evaluate('document.body.style.overflow'), 'hidden')
  assert.equal(await evaluate('document.querySelector("#app").inert'), false)
  await evaluate('document.querySelector("#weapon").scrollIntoView()')
  await pause(1800)
  assert.equal(await evaluate('document.querySelectorAll(".weapon-frame canvas").length'), 1)
  await writeFile(resolve(snapshots, 'phase5/07-weapon-assembled.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await evaluate('document.querySelector(".weapon-launch button").focus(); document.querySelector(".weapon-launch button").click()')
  await evaluate('document.querySelector(".weapon-frame").scrollIntoView({behavior:"instant",block:"center"})')
  await pause(2500)
  assert.match(await evaluate('document.querySelector(".weapon-progress").textContent'), /觉醒演出/)
  assert.equal(await evaluate('document.querySelector(".weapon-frame").dataset.show'), 'true')
  await writeFile(resolve(snapshots, 'phase9/weapon-show.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  assert.equal(await evaluate('document.querySelector(".weapon-frame").dataset.show'), 'false')
  await evaluate('document.querySelector(".weapon-spread input").value = 75; document.querySelector(".weapon-spread input").dispatchEvent(new Event("input", { bubbles: true }))')
  assert.match(await evaluate('document.querySelector(".weapon-spread output").textContent'), /75%/)
  await pause(350)
  await writeFile(resolve(snapshots, 'phase5/08-weapon-exploded.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await evaluate('document.querySelector(".weapon-reset").click()')
  assert.match(await evaluate('document.querySelector(".weapon-spread output").textContent'), /0%/)
  await evaluate('for (let i = 0; i < 14; i++) document.querySelector(".weapon-controls button:last-child").click()')
  await pause(850)
  await writeFile(resolve(snapshots, 'phase5/09-weapon-back.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await evaluate('document.querySelector(".weapon-spread input").value = 75; document.querySelector(".weapon-spread input").dispatchEvent(new Event("input", { bubbles: true }))')
  await pause(350)
  await writeFile(resolve(snapshots, 'phase5/10-weapon-back-exploded.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await evaluate('document.querySelector(".weapon-reset").click()')
  await evaluate('document.querySelector(".weapon-controls button:last-child").click()')
  await evaluate('document.querySelector(".weapon-launch button").click()')
  await pause(7100)
  assert.match(await evaluate('document.querySelector(".weapon-progress").textContent'), /演出结束/)
  assert.match(await evaluate('document.querySelector(".weapon-launch button").textContent'), /重播/)
  await evaluate('document.querySelector(".weapon-launch button").click()')
  assert.equal(await evaluate('document.querySelector(".weapon-frame").dataset.show'), 'true')
  await evaluate('scrollTo(0,0)')
  await pause(500)
  assert.equal(await evaluate('document.querySelector(".weapon-frame").dataset.status'), 'paused')
  await evaluate('document.querySelector(".menu-button").click()')
  for (let index = 0; index < 20; index++) {
    await evaluate('document.querySelector(".mobile-motion-toggle").click()')
  }
  await evaluate('document.querySelector(".menu-button").click(); document.querySelector("#weapon").scrollIntoView()')
  await pause(1800)
  assert.equal(await evaluate('document.querySelectorAll(".weapon-frame canvas").length'), 1)
  await evaluate('document.querySelector(".menu-button").click()')
  await pause(80)
  await evaluate('document.querySelector(".mobile-quality-control select").value = "static"; document.querySelector(".mobile-quality-control select").dispatchEvent(new Event("change", { bubbles: true }))')
  await pause(300)
  assert.equal(await evaluate('localStorage.getItem("scene-quality")'), 'static')
  assert.equal(await evaluate('document.querySelectorAll(".weapon-frame canvas").length'), 0)
  assert.match(await evaluate('document.querySelector(".weapon-fallback").textContent'), /减少动态/)
  await evaluate('document.querySelector(".fallback-controls button").click()')
  assert.ok(await evaluate('document.querySelector(".fallback-blade-exploded") !== null'))
  await evaluate('document.querySelector(".mobile-quality-control select").value = "auto"; document.querySelector(".mobile-quality-control select").dispatchEvent(new Event("change", { bubbles: true })); document.querySelector(".menu-button").click()')
  await pause(1200)
  assert.equal(await evaluate('document.querySelectorAll(".weapon-frame canvas").length'), 1)
  await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await command('Page.navigate', { url: 'http://127.0.0.1:4184/?storyReveal=1#/#story' })
  await pause(1100)
  const desktopAnchor = await evaluate('Math.round(document.querySelector("#story").getBoundingClientRect().top)')
  assert.ok(desktopAnchor >= 0 && desktopAnchor < 130, `桌面剧情锚点偏移：${desktopAnchor}`)
  assert.equal(await evaluate('document.querySelector(".story-program [aria-pressed=true]").id'), 'act-island')
  const islandImage = await evaluate('document.querySelector(".story-stage img").src')
  await writeFile(resolve(snapshots, 'phase9/act-island.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await evaluate('document.querySelector(".chapter-rail button:last-child").click()')
  await pause(750)
  assert.equal(await evaluate('document.querySelector(".story-program [aria-pressed=true]").id'), 'act-choice')
  assert.notEqual(await evaluate('document.querySelector(".story-stage img").src'), islandImage)
  assert.equal(await evaluate('document.querySelectorAll(".story-chapter:not([style*=none])").length'), 1)
  await evaluate('document.querySelector("#chapter-07 summary").focus()')
  assert.equal(await evaluate('document.activeElement.tagName'), 'SUMMARY')
  await command('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', text: ' ', windowsVirtualKeyCode: 32 })
  await command('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 })
  assert.equal(await evaluate('document.querySelector("#chapter-07 details").open'), true)
  await command('Emulation.setDeviceMetricsOverride', { width: 2448, height: 1098, deviceScaleFactor: 1, mobile: false })
  await command('Page.navigate', { url: 'http://127.0.0.1:4184/?chapterLink=1#/#chapter-05' })
  await pause(900)
  assert.equal(await evaluate('document.querySelector(".chapter-rail [aria-current]").textContent.trim()'), '迷雾深处')
  assert.equal(await evaluate('document.querySelector(".story-program [aria-pressed=true]").id'), 'act-shadow')
  const fifthChapter = await evaluate('(() => { const stage = document.querySelector(".story-stage"); return { height: stage.getBoundingClientRect().height, visual: stage.querySelector(".story-visual").getBoundingClientRect().height, image: stage.querySelector("img").getBoundingClientRect().height } })()')
  assert.ok(fifthChapter.height > 250 && fifthChapter.height < 800, `第五章分镜高度不对：${fifthChapter.height}`)
  assert.ok(Math.abs(fifthChapter.visual - fifthChapter.image) < 2, `第五章图片未填满分镜：${JSON.stringify(fifthChapter)}`)
  assert.ok(await evaluate('Math.abs(document.querySelector(".story-stage").getBoundingClientRect().top - 84) < 3'))
  await writeFile(resolve(snapshots, 'phase9/act-shadow-wide.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  assert.equal(await evaluate('document.querySelectorAll(".reading-note p").length'), 7)
  await evaluate('document.querySelector("#chapter-05 .archive-link").click()')
  await pause(300)
  assert.match(await evaluate('location.hash'), /#gallery$/)
  assert.match(await evaluate('document.querySelector(".cinema-info h3").textContent'), /青凤与首领之战/)
  await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })
  await command('Page.navigate', { url: 'http://127.0.0.1:4184/#/' })
  await pause(1000)
  const desktopScreenshot = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
  await writeFile(resolve(snapshots, 'phase4-desktop.png'), Buffer.from(desktopScreenshot.data, 'base64'))
  await writeFile(resolve(snapshots, 'phase6/01-hero-desktop.png'), Buffer.from(desktopScreenshot.data, 'base64'))
  assert.equal(await evaluate('document.querySelectorAll(".hero-word i").length'), 3)
  assert.equal(await evaluate('document.querySelector(".cover-arrows button:last-child").textContent.trim()'), '下一幅')
  assert.ok(await evaluate(`[...document.querySelectorAll('button, a')].every(control => !/[↗↑↓←→▶☆★✦×☰]/.test(control.textContent))`))
  assert.equal(await evaluate(`(() => {
    const dark = getComputedStyle(document.querySelector('#characters')).backgroundColor
    return getComputedStyle(document.querySelector('#seasons')).backgroundColor === dark &&
      getComputedStyle(document.querySelector('#gallery')).backgroundColor === 'rgb(11, 9, 10)'
  })()`), true, '人物、静帧和海报展区应共享底色')
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".cinema-open")).backgroundColor'), 'rgb(168, 61, 54)')
  await evaluate('document.querySelector(".cover-arrows button:last-child").focus()')
  await command('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', text: ' ', windowsVirtualKeyCode: 32 })
  await command('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 })
  await pause(250)
  assert.equal(await evaluate('document.querySelector(".cover-frame:not([aria-hidden])").dataset.shot'), '1')
  assert.ok(await evaluate('getComputedStyle(document.querySelector(".cover-shot-leave-active"), "::after").clipPath.startsWith("polygon")'))
  assert.equal(await evaluate('document.querySelectorAll(".cover-picture canvas").length'), 1)
  assert.ok(await evaluate(`(() => {
    const ash = document.querySelector('.cover-ash')
    return ash.getContext('2d').getImageData(0, 0, ash.width, ash.height).data.some(Boolean)
  })()`), '卷首可见时应绘制灰烬')
  await writeFile(resolve(snapshots, 'cover-cut.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await pause(650)
  assert.equal(await evaluate('document.querySelectorAll(".cover-frame").length'), 1)
  const picture = await evaluate(`(() => {
    const { left, top, width, height } = document.querySelector('.cover-picture').getBoundingClientRect()
    return { left, top, width, height }
  })()`)
  const start = { x: picture.left + picture.width * .27, y: picture.top + picture.height * .58 }
  const end = { x: picture.left + picture.width * .71, y: picture.top + picture.height * .33 }
  await command('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', buttons: 1, clickCount: 1, ...start })
  await command('Input.dispatchMouseEvent', { type: 'mouseMoved', button: 'left', buttons: 1, ...end })
  await command('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', buttons: 0, clickCount: 1, ...end })
  await pause(350)
  assert.equal(await evaluate('document.querySelector(".cover-frame:not([aria-hidden])").dataset.shot'), '0')
  await evaluate('document.querySelector(".motion-toggle").click()')
  await pause(80)
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".hero-word i")).opacity'), '1')
  await evaluate('document.querySelector(".cover-arrows button:last-child").click()')
  await pause(230)
  assert.equal(await evaluate('document.querySelector(".cover-frame").dataset.shot'), '1')
  assert.equal(await evaluate('document.querySelectorAll(".cover-frame").length'), 1)
  assert.equal(await evaluate(`(() => {
    const ash = document.querySelector('.cover-ash')
    return ash.getContext('2d').getImageData(0, 0, ash.width, ash.height).data.some(Boolean)
  })()`), false, '减少动态应停止并清空灰烬')
  await evaluate('document.querySelector(".motion-toggle").click()')
  await evaluate('document.querySelector(".cast-archive").scrollIntoView({behavior:"instant",block:"center"})')
  await pause(650)
  assert.ok(await evaluate(`(() => {
    const tab = document.querySelector('.character-selector [aria-pressed=true]')
    const folded = document.querySelector('.character-selector [aria-pressed=false]')
    const image = tab.querySelector('img')
    return folded.clientWidth >= 98 && tab.clientWidth > folded.clientWidth * 1.45 && image.naturalWidth > 0 &&
      Math.abs(image.clientHeight - tab.clientHeight) <= 2 &&
      Math.abs(image.getBoundingClientRect().top - tab.getBoundingClientRect().top) <= 2
  })()`))
  await writeFile(resolve(snapshots, 'phase7/01-cast.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await evaluate('document.querySelector("#characters").scrollIntoView({behavior:"instant"})')
  await pause(450)
  await writeFile(resolve(snapshots, 'archive-desktop.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await evaluate('document.querySelector(".cinema-desk").scrollIntoView({behavior:"instant",block:"center"})')
  await pause(900)
  assert.equal(await evaluate('getComputedStyle(document.querySelector(".gallery-grid")).display'), 'grid')
  assert.equal(await evaluate('document.querySelectorAll(".gallery-grid button").length'), 6)
  assert.ok(await evaluate(`(() => {
    const stage = document.querySelector('.cinema-image')
    const art = stage.querySelector('.cinema-original')
    const blur = stage.querySelector('.cinema-blur')
    const thumb = document.querySelector('.gallery-item')
    return stage.clientHeight >= 448 && stage.clientHeight <= 480 &&
      thumb.clientHeight >= 123 && thumb.clientHeight <= 145 &&
      art.naturalWidth > 0 && blur.naturalWidth > 0 &&
      getComputedStyle(art).objectFit === 'contain' && getComputedStyle(blur).objectFit === 'cover'
  })()`))
  await evaluate(`document.querySelector('.cinema-controls button[aria-label="下一张静帧"]').click()`)
  assert.match(await evaluate('document.querySelector(".cinema-reading p").textContent'), /前景披风/)
  await pause(420)
  await writeFile(resolve(snapshots, 'phase6/02-gallery-bento.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await evaluate('document.querySelector(".film-play").click()')
  assert.equal(await evaluate('document.querySelector(".film-play").getAttribute("aria-pressed")'), 'true')
  await pause(700)
  await evaluate('document.querySelector(".film-play").click()')
  assert.match(await evaluate('document.querySelector(".film-play").textContent'), /继续连映/)
  assert.match(await evaluate('document.querySelector(".cinema-info h3").textContent'), /青凤与首领之战/)
  await evaluate('document.querySelector(".cinema-save").click()')
  assert.equal(await evaluate('document.querySelector(".cinema-save").getAttribute("aria-pressed")'), 'true')
  assert.equal(await evaluate('JSON.parse(localStorage.getItem("favorite-scenes")).length'), 1)
  const pausedTime = await evaluate('parseFloat(document.querySelector(".cinema-desk").style.getPropertyValue("--film-elapsed"))')
  assert.ok(pausedTime > 400 && pausedTime < 1500)
  await evaluate('document.querySelector(".cinema-image").dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true }))')
  await pause(3300)
  assert.match(await evaluate('document.querySelector(".cinema-info h3").textContent'), /赤牙与白狐之战/)
  await writeFile(resolve(snapshots, 'phase9/film-play.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await evaluate('document.querySelector(".film-meter button:nth-child(5)").click()')
  assert.match(await evaluate('document.querySelector(".cinema-info h3").textContent'), /伍六七与玖的鏖战/)
  assert.equal(await evaluate('document.querySelector(".film-meter [aria-current]").getAttribute("aria-label")'), '镜头 5：伍六七与玖的鏖战')
  assert.equal(await evaluate('document.querySelector(".film-play").getAttribute("aria-pressed")'), 'false')
  await evaluate('document.querySelector(".gallery-item:last-child").click()')
  assert.equal(await evaluate('document.querySelector(".film-play").getAttribute("aria-pressed")'), 'false')
  await evaluate('window.scrollTo({top:scrollY + document.querySelector(".cinema-heading").getBoundingClientRect().top - 84, behavior:"instant"})')
  await pause(460)
  await writeFile(resolve(snapshots, 'cinema-desktop.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await evaluate('document.querySelector(".film-play").click()')
  await evaluate('document.querySelector("#seasons").scrollIntoView({behavior:"instant"})')
  await pause(500)
  assert.equal(await evaluate('document.querySelector(".film-play").getAttribute("aria-pressed")'), 'false')
  await evaluate('document.querySelector(".poster-main button:last-child").click()')
  await pause(850)
  assert.match(await evaluate('document.querySelector(".poster-copy h3").textContent'), /最强发型师/)
  assert.match(await evaluate('document.querySelector(".poster-copy p").textContent'), /前景与背景/)
  await evaluate('document.querySelector(".poster-exhibit").scrollIntoView({behavior:"instant"})')
  await pause(300)
  assert.equal(await evaluate('document.querySelector(".poster-main img").naturalWidth > 0'), true)
  await writeFile(resolve(snapshots, 'phase5/09-posters.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await evaluate('document.querySelector("#credits").scrollIntoView({behavior:"instant"})')
  await pause(450)
  await evaluate('window.scrollTo({top: document.documentElement.scrollHeight, behavior: "instant"})')
  await pause(250)
  assert.ok(await evaluate('parseFloat(document.querySelector(".page-progress").style.transform.slice(7))') > .9)
  assert.match(await evaluate('document.querySelector(".archive-footer").textContent'), /heyunjian/)
  await writeFile(resolve(snapshots, 'phase5/10-credits.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))

  await evaluate('window.scrollTo(0, 0); document.querySelectorAll(".hero-shots button")[1].click()')
  await pause(850)
  assert.equal(await evaluate('document.querySelector(".cover-frame .hero-image")?.alt'), '青凤与首领之战')
  assert.equal(await evaluate('document.querySelectorAll(".hero-shots button")[1].getAttribute("aria-pressed")'), 'true')
  await writeFile(resolve(snapshots, 'hero-alternate.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await evaluate('document.querySelector(".opening-trigger").focus(); document.querySelector(".opening-trigger").click()')
  assert.equal(await evaluate('document.querySelector(".opening-film").open'), true)
  assert.equal(await evaluate('document.activeElement.className'), 'opening-close')
  await pause(2650)
  assert.equal(await evaluate('document.querySelector(".opening-beat").textContent'), '交锋')
  await evaluate('document.querySelector(".opening-frames button:last-child").click()')
  await pause(750)
  assert.equal(await evaluate('document.querySelector(".opening-beat").textContent'), '守护')
  assert.match(await evaluate('document.querySelector(".opening-play").textContent'), /播放片头/)
  await writeFile(resolve(snapshots, 'opening-film.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await command('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await command('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
  await pause(120)
  assert.equal(await evaluate('document.querySelector(".opening-film")'), null)
  assert.equal(await evaluate('document.activeElement.className'), 'opening-trigger')
  assert.notEqual(await evaluate('document.body.style.overflow'), 'hidden')
  await evaluate('document.querySelector(".opening-trigger").click();')
  assert.equal(await evaluate('document.querySelector(".opening-beat").textContent'), '暗影')
  await evaluate('document.querySelector(".opening-continue").click()')
  const tourSections = ['characters', 'story', 'gallery', 'weapon', 'seasons', 'credits']
  for (const [index, section] of tourSections.entries()) {
    await pause(220)
    assert.equal(await evaluate('location.hash'), `#/#${section}`)
    assert.equal(await evaluate('document.querySelector(".tour-position").textContent'), `第 ${index + 1} 站，共 6 站`)
    assert.equal(await evaluate('document.activeElement.className'), 'tour-dock')
    if (section === 'story') {
      await writeFile(resolve(snapshots, 'tour-story.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
    }
    if (section !== 'credits') {
      await evaluate('document.querySelector(".tour-dock").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }))')
    }
  }
  await evaluate('document.querySelector(".ember-trigger").click()')
  await pause(590)
  assert.equal(await evaluate('document.querySelector(".ember-trigger").getAttribute("aria-pressed")'), 'true')
  assert.ok(await evaluate(`(() => {
    const canvas = document.querySelector('.ember-sparks')
    return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some(Boolean)
  })()`), '点亮印记应绘制可见粒子')
  assert.ok(await evaluate('document.querySelector(".ember-finale").clientWidth >= document.documentElement.clientWidth - 1'))
  await pause(650)
  assert.ok(await evaluate(`(() => {
    const canvas = document.querySelector('.ember-sparks')
    const context = canvas.getContext('2d')
    return [0, .74].some(origin =>
      context.getImageData(Math.floor(canvas.width * origin), 0, Math.floor(canvas.width * .26), canvas.height).data.some(Boolean)
    )
  })()`), '首次点火的光轨应从印记延伸到舞台两侧')
  await writeFile(resolve(snapshots, 'finale-ignition.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await evaluate(`(() => {
    const surface = document.querySelector('.ember-surface')
    const canvas = document.querySelector('.ember-sparks')
    const bounds = canvas.getBoundingClientRect()
    const context = canvas.getContext('2d')
    const ellipse = context.ellipse.bind(context)
    window.emberOrigin = false
    context.ellipse = (x, y, ...args) => {
      if (Math.abs(x - 248) < 2 && Math.abs(y - 320) < 2) window.emberOrigin = true
      ellipse(x, y, ...args)
    }
    surface.dispatchEvent(new MouseEvent('click', { detail: 1, clientX: bounds.left + 248, clientY: bounds.top + 320 }))
  })()`)
  await pause(570)
  assert.equal(await evaluate('window.emberOrigin'), true, '第二簇应从点击坐标发出')
  await writeFile(resolve(snapshots, 'finale.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  await pause(2450)
  assert.equal(await evaluate(`(() => {
    const canvas = document.querySelector('.ember-sparks')
    return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some(Boolean)
  })()`), false, '放完余烬应清空画布')
  await evaluate('document.querySelector(\'.tour-controls [aria-label="上一站"]\').click()')
  await pause(240)
  assert.equal(await evaluate('location.hash'), '#/#seasons')
  await evaluate('document.querySelector(".tour-dock").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))')
  assert.equal(await evaluate('document.querySelector(".tour-dock")'), null)
  assert.equal(await evaluate('document.activeElement.id'), 'seasons')
  await evaluate('document.querySelector(".motion-toggle").click()')
  await evaluate('document.querySelector(".ember-trigger").click()')
  assert.equal(await evaluate('document.querySelector(".ember-trigger").getAttribute("aria-pressed")'), 'true')
  assert.equal(await evaluate('document.querySelector(".ember-surface")'), null)
  assert.match(await evaluate('document.querySelector(".ember-instruction").textContent'), /静态光效/)
  await evaluate('document.querySelector(".opening-trigger").click()')
  assert.equal(await evaluate('document.querySelector(".opening-play")'), null)
  await evaluate('document.querySelector(".opening-frames button:last-child").click()')
  assert.equal(await evaluate('document.querySelector(".opening-beat").textContent'), '守护')
  await evaluate('document.querySelector(".opening-close").click()')
  await evaluate('document.querySelector(".motion-toggle").click()')
  await command('Page.navigate', { url: 'http://127.0.0.1:4184/?actLink=1#/#act-shadow' })
  await pause(550)
  assert.equal(await evaluate('document.querySelector(".story-program [aria-pressed=true]").id'), 'act-shadow')
  await evaluate('document.querySelector(".story-program button:last-child").click()')
  assert.equal(await evaluate('document.querySelector(".chapter-rail [aria-current]").textContent.trim()'), '守护之念')
  await evaluate('document.querySelector(".story-program button:last-child").dispatchEvent(new KeyboardEvent("keydown", {key:"ArrowRight", bubbles:true}))')
  assert.equal(await evaluate('document.querySelector(".chapter-rail [aria-current]").textContent.trim()'), '平凡与传奇')


  for (const width of [390, 1440]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 900 })
    await command('Page.navigate', { url: `http://127.0.0.1:4184/?storyFrame=${width}#/#story` })
    await pause(650)
    const measure = () => evaluate(`(() => {
      const atlas = document.querySelector('.story-atlas')
      const size = element => [element.clientWidth, element.clientHeight]
      return { atlas: size(atlas), pictures: [...atlas.querySelectorAll('.story-visual')].map(size) }
    })()`)
    const initial = await measure()
    for (let index = 0; index < 7; index++) {
      await evaluate(`document.querySelectorAll('.chapter-rail button')[${index}].click()`)
      await pause(50)
      const during = await measure()
      assert.deepEqual(during.atlas, initial.atlas, `分镜切换时外框跳动：${width}px，第 ${index + 1} 章`)
      for (const picture of during.pictures) assert.deepEqual(picture, initial.pictures[0])
    }
    await evaluate('document.querySelector("#chapter-07 details").open = true')
    const pointer = await evaluate(`(() => {
      const pages = document.querySelector('.story-pages')
      pages.scrollIntoView({ block: 'center', behavior: 'instant' })
      const rect = pages.getBoundingClientRect()
      return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) }
    })()`)
    await command('Input.dispatchMouseEvent', { type: 'mouseWheel', ...pointer, deltaX: 0, deltaY: 190 })
    await pause(250)
    assert.ok(await evaluate('document.querySelector(".story-pages").scrollTop > 0'))
    const expanded = await measure()
    assert.deepEqual(expanded.atlas, initial.atlas, `展开正文时外框跳动：${width}px`)
    assert.ok(await evaluate(`(() => {
      const pages = document.querySelector('.story-pages')
      pages.scrollTop = pages.scrollHeight
      return pages.scrollTop > 0 &&
        document.querySelector('#chapter-07 details p').getBoundingClientRect().bottom <= pages.getBoundingClientRect().bottom
    })()`), '展开正文应能滚动到结尾')
    await evaluate('document.querySelector(".chapter-rail button:nth-child(5)").click()')
    assert.equal(await evaluate('document.querySelector(".story-pages").scrollTop'), 0)
    await pause(700)
    await writeFile(resolve(snapshots, `story-fixed-${width}.png`), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
  }

  const viewports = []
  for (const width of [320, 360, 390, 768, 1024, 1440, 1920]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 900 })
    await command('Page.navigate', { url: `http://127.0.0.1:4184/?width=${width}#/` })
    await pause(700)
    const layout = await evaluate('({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,button:!!document.querySelector(".hero-actions .blade-button")})')
    assert.ok(layout.scrollWidth <= layout.width, `${width}px 出现水平溢出：${layout.scrollWidth}`)
    assert.ok(layout.button, `${width}px 缺少首屏主按钮`)
    if (width === 390) {
      await pause(500)
      await writeFile(resolve(snapshots, 'phase5/02-hero-mobile.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
      await command('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
      const swipe = await evaluate(`(() => {
        const { left, top, width, height } = document.querySelector('.cover-picture').getBoundingClientRect()
        return { x: Math.round(left + 36), y: Math.round(top + height / 2), extent: Math.round(width * .57) }
      })()`)
      await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: swipe.x, y: swipe.y }] })
      await command('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: swipe.x + swipe.extent, y: swipe.y - 8 }] })
      await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await pause(300)
      assert.equal(await evaluate('document.querySelector(".cover-frame:not([aria-hidden])").dataset.shot'), '2')
      await writeFile(resolve(snapshots, 'cover-cut-mobile.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
      await evaluate('document.querySelector(".character-selector").scrollIntoView({behavior:"instant",block:"center"}); document.querySelector(".character-selector").scrollLeft = 0')
      const rail = await evaluate(`(() => {
        const { left, top, width } = document.querySelector('.character-selector').getBoundingClientRect()
        return { x: Math.round(left + width - 32), y: Math.round(top + 80), left: Math.round(left + 40) }
      })()`)
      await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: rail.x, y: rail.y }] })
      await command('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: rail.left, y: rail.y }] })
      await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await pause(400)
      assert.ok(await evaluate('document.querySelector(".character-selector").scrollLeft > 80'))
      await evaluate('document.querySelector(".gallery-grid").scrollIntoView({behavior:"instant",block:"center"}); document.querySelector(".gallery-item:last-child").click()')
      await pause(480)
      assert.ok(await evaluate('document.querySelector(".gallery-grid").scrollLeft > 0'))
      await writeFile(resolve(snapshots, 'cinema-mobile-detail.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
      await evaluate('window.scrollTo({top:scrollY + document.querySelector(".cinema-heading").getBoundingClientRect().top - 84, behavior:"instant"})')
      await pause(350)
      await writeFile(resolve(snapshots, 'cinema-mobile.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
      await command('Emulation.setTouchEmulationEnabled', { enabled: false })
      await evaluate('document.querySelector("#credits").scrollIntoView({behavior:"instant"})')
      await pause(450)
      await writeFile(resolve(snapshots, 'phase6/06-credits-mobile.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
      await evaluate('document.querySelector(".ember-trigger").click()')
      await pause(1200)
      assert.ok(await evaluate(`(() => {
        const canvas = document.querySelector('.ember-sparks')
        return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some(Boolean)
      })()`))
      await writeFile(resolve(snapshots, 'finale-mobile.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
    }
    if (width === 320 || width === 390) {
      await evaluate('document.querySelector(".tour-start").click()')
      await pause(300)
      assert.ok(await evaluate(`[...document.querySelectorAll('.tour-controls button')].every(button => {
        const { left, right, width } = button.getBoundingClientRect()
        return left >= 0 && right <= innerWidth && width >= 44
      })`), `导览按钮在 ${width}px 畸变`)
      if (width === 390) {
        await writeFile(resolve(snapshots, 'tour-mobile.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
        await evaluate('document.querySelector(".tour-controls button:last-child").click(); window.scrollTo(0, 0); document.querySelector(".opening-trigger").click()')
        await pause(380)
        await writeFile(resolve(snapshots, 'opening-mobile.png'), Buffer.from((await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'))
        await evaluate('document.querySelector(".opening-close").click()')
      }
    }
    viewports.push(layout)
  }
  await command('Page.addScriptToEvaluateOnNewDocument', { source: `
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return /^webgl/.test(type) ? null : getContext.call(this, type, ...args)
    }
  ` })
  await command('Page.navigate', { url: 'http://127.0.0.1:4184/?noWebGL=1#/#weapon' })
  await pause(1600)
  assert.equal(await evaluate('document.querySelector(".weapon-frame").dataset.status'), 'error')
  assert.match(await evaluate('document.querySelector(".weapon-fallback").textContent'), /三维展示不可用/)
  await evaluate('document.querySelector(".fallback-controls button").click()')
  assert.ok(await evaluate('document.querySelector(".fallback-blade-exploded") !== null'))
  assert.equal(runtimeExceptions.length, 0, `浏览器异常：${runtimeExceptions.join('; ')}`)
  await command('Page.navigate', { url: 'http://127.0.0.1:4184/?favoriteReload=1#/?frame=2#gallery' })
  await pause(700)
  assert.equal(await evaluate('document.querySelector(".cinema-save").getAttribute("aria-pressed")'), 'true')
  assert.ok(await evaluate('!!document.querySelector(".gallery-item[aria-pressed=true] .cinema-saved-mark")'))
  await evaluate('document.querySelector(".cinema-save").click()')
  assert.equal(await evaluate('JSON.parse(localStorage.getItem("favorite-scenes")).length'), 0)
  const checks = { sceneFavoriteReload: true, directCharacter, nextCharacter, anchor, desktopAnchor, skipFocus: true, galleryScrollLock: true, galleryInert: true, weaponPausedOffscreen: true, rapidMotionToggles: 20, canvasCount: 1, coverCutKeyboardAndSwipe: true, coverAshAndReducedMotion: true, openingFilm: true, filmPauseAndSeek: true, tourSections, reducedMotionFinale: true, viewports, runtimeExceptions }
  const report = { url: 'http://127.0.0.1:4184/#/', browser: 'Chrome headless', viewport: '375×812, DPR 1', cpuThrottle: '4×', network: '150 ms RTT, 200000 B/s down, 93750 B/s up', runs, median: { lcpMs: median('lcpMs'), cls: median('cls'), domContentLoadedMs: median('domContentLoadedMs'), loadMs: median('loadMs'), resourceBytes: median('resourceBytes') }, overflowNodes, checks }
  await mkdir(resolve(output, '..'), { recursive: true })
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`)
  console.log(JSON.stringify(report, null, 2))
} finally {
  socket?.close()
  chrome.kill()
  vite.kill()
  const tempRoot = resolve(tmpdir()) + sep
  if (!profile.startsWith(tempRoot)) throw new Error('临时浏览器目录越界，未清理')
  await pause(500)
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
