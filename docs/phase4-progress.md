# 第四阶段实施记录

所有浏览器数字来自本机 Chrome 无头模式的生产预览，不等同于真实用户数据或 Lighthouse 分数。原始站点和 `scissor-seven-rebuild/` 未改动。

## 4A · 稳定性

修改文件：`src/main.js`、`src/App.vue`、`src/views/Home.vue`、`src/views/Character.vue`、`src/components/WeaponScene.vue`、`src/components/ParticleBackground.vue`、`src/styles.css`、`scripts/measure-browser.mjs`、`package.json`、`.gitignore`、本记录和性能 JSON。

- 修复 Hash 路由锚点、跳过导航、固定头部偏移、浏览器历史滚动恢复和当前章节高亮。
- 画廊打开时锁定页面并暂停 Lenis；减少动态偏好在存储不可用时仍可用于当前会话，系统偏好和断点变化会更新滚动控制。
- 三维展厅仅在可见时初始化并绘制；离屏或后台暂停，静止后停止 RAF。异步加载以代次令牌防止过期请求创建 renderer，销毁时去重释放 GPU 资源。Canvas 粒子也在离屏或后台暂停。
- 新增生产预览测量与交互脚本。固定 375×812、4× CPU、150 ms RTT、200000 B/s 下行条件下，各测三次，记录原始结果与中位数。

验证：`npm run check:archive`、`npm run build`、`npm run check:browser` 均通过。浏览器检查覆盖直接角色地址、移动与桌面锚点、跳过导航、画廊滚动锁、三维离屏暂停、连续 20 次动态切换后仅 1 个 canvas，未捕获运行时异常。

未完成及风险：当前 375px 页面仍有约 11px 水平溢出，留到 4B 修复。未测真实手机、Edge、Firefox；完整许可核查和性能验收留到 4C/4D。

## 4B · 视觉与内容呈现

修改文件：`src/data/archive.js`、`src/views/Home.vue`、`src/views/Character.vue`、`src/components/SectionHeading.vue`、`src/styles.css`、`src/styles/tokens.css`、`scripts/measure-browser.mjs`、本记录、`docs/performance-4b.json` 和三张验收截图。

- 统一色彩与章节标题，调整首屏信息顺序及短开场；七位角色加入缩略图索引与详情页前后导航。
- 七段原文改为章节对象；六张画廊图片支持独立弹窗、缩略图、失败重试和背景隔离。海报保持原站五张及原顺序。
- 修复 375px 水平溢出。320、360、390、768、1024、1440、1920px 检查无页面级横向溢出。

验证：`npm run check:archive`、`npm run build`、`node scripts/measure-browser.mjs docs/performance-4b.json` 通过；无头 Chrome 未捕获运行时异常。相同测量条件下 LCP 中位数 836 ms、CLS 0、资源传输中位数 330,807 B。新增角色缩略图使传输量高于 4A 基线 202,864 B，需在 4C 优化。

未完成及风险：真实设备与其他浏览器未测；素材公开发布许可未核实。Three.js 独立块 719.41 kB 仍有构建体积提示。

## 4C · 图片与工程性能

修改文件：`public/assets/thumbs/`、`public/assets/medium/`、`src/utils/assetUrl.js`、`src/main.js`、`src/views/Home.vue`、`src/views/Character.vue`、`index.html`、`scripts/check-archive.mjs`、`scripts/check-subpath.mjs`、`package.json`、`docs/assets.md`、`docs/performance-after.json` 和本记录。

- 按原图实际尺寸生成七张 160px 缩略图与七张 480px 中图；角色大图使用 `srcset/sizes`，保留全部原图。首页专用预加载仅在首页入口添加。
- 详情路由按需加载；公开素材 URL 使用 Vite `base`。内容校验现在检查唯一 ID、完整字段、首屏图及派生图。
- 生产预览同条件三次中位数：LCP 984 ms、CLS 0、资源传输 153,992 B。相对 4B 的 330,807 B 减少 53.5%；LCP 比 4B 的 836 ms 慢 148 ms。相对 4A 基线的 202,864 B 减少 24.1%，LCP 比其 812 ms 慢 172 ms。不同轮次有内容和加载策略变化，不把这些数字当作真实用户成绩。

验证：`npm run check:archive`、`npm run build`、`node scripts/measure-browser.mjs docs/performance-after.json` 通过；`npm run build -- --base=/demo/` 与 `npm run check:subpath` 通过。浏览器回归覆盖 320–1920px、角色导航、画廊、锚点和 3D 快速切换，未捕获运行时异常。

未完成及风险：未取得真实手机、Edge/Firefox、长时间 GPU 或真实用户 INP 数据；Three.js 代码块仍为 719.41 kB 并有构建提示。公开发布素材许可未核实。未引入额外组件拆分或构建分析依赖，因为当前测量没有显示拆分后可改善首屏下载。

## 4D · 收藏与交付

修改文件：`src/data/favorites.js`、`src/views/Home.vue`、`src/views/Character.vue`、`src/styles.css`、`scripts/measure-browser.mjs`、`README.md`、`docs/performance-final.json`、三张最终截图和本记录。

- 为七位现有角色加入本地收藏，在首页索引和详情页同步显示；只保存合法角色 ID，存储不可用时本次会话仍可操作。
- README 更新启动、静态部署、素材许可状态及完整性能对照。没有授权素材的音乐、视频和官方模型未加入。

验证：`npm run check:archive`、`npm run build`、`npm run check:browser` 通过；浏览器脚本额外验证收藏按钮和本地存储。最终同条件三次中位数 LCP 976 ms、CLS 0、资源传输 154,338 B，未捕获运行时异常。

未完成及风险：真实设备、Edge/Firefox、长期 GPU 占用和真实用户 INP 未测；图片公开发布许可未核实。Three.js 包仍约 719.41 kB 并有构建体积提示。未加入无资料依据的世界观地图、海报年份与官方模型。
