# 第五阶段实施记录

基线：本轮重新运行 `npm run check:archive`、`npm run build` 和 `node scripts/measure-browser.mjs docs/phase5-before.json`，三次中位数 LCP 1016 ms、CLS 0、资源传输 154,338 B。Chrome 无头模式、375×812 DPR 1、4× CPU、150 ms RTT、200000 B/s 下行。原版 HTML 与另一套重构未修改。

## 5A · 首屏与艺术方向

修改：`IntroBlade.vue`、`Home.vue`、`App.vue`、`main.js`、`styles/cinematic.css`、本记录、设计约定及基线/阶段截图。首屏采用墨色海报构图与短碎刃切幕，导航增加宽屏章节刻度；原图、按钮和路由锚点保留。

检查：`npm run check:archive`、`npm run build`、`node scripts/measure-browser.mjs docs/phase5-5a.json` 通过；320–1920px 浏览器检查无页面级溢出，原有路由、画廊及 3D 快速切换回归通过。真实手机和其他浏览器未测。

## 5B · 选人室与剧情

修改：`Home.vue`、`Character.vue`、`App.vue`、`BladeTransition.vue`、`styles/cinematic.css`、本记录、`docs/phase5-5b.json` 与详情截图。选人图片解码采用代次校验，连续选择只接受最后一次；增加已收藏筛选、空状态、左右键操作。七章改为明暗相间的分镜与章节定位，宽屏仅第 05 章使用局部 sticky。详情以人物色彩和原站语录为视觉中心；路由过渡不再使正文等待旧页离场。

检查：`npm run check:archive`、`npm run build`、浏览器脚本通过。首次浏览器检查暴露了角色间切换时旧组件卸载覆盖新页面标题的问题，已修复并复测。原文与素材数据未改；真实设备未测。

## 5C · 静帧影院与魔刀演出

修改：`Home.vue`、`WeaponScene.vue`、`styles/cinematic.css`、`utils/assetUrl.js`、`scripts/check-archive.mjs`、`scripts/measure-browser.mjs`、`public/assets/film/` 六张 320px 派生图、本记录与真实浏览器截图。影院用焦点静帧和可选择胶片带，原站六张标题与原图仍完整可用；灯箱增加原图比例切换。魔刀沿用同一 renderer，新增主动触发的四秒演出、取消、0–100% 碎裂滑杆及静态替代切换。

检查：`npm run check:archive`、`npm run build`、浏览器脚本通过。脚本实际验证演出开始、取消、完整结束、滑杆与重置，影院灯箱比例切换、滚动锁和背景隔离，以及 20 次动态模式切换后仅 1 个 canvas。未在真实设备测帧率；Three.js 块仍约 719.41 kB。

## 5D · 海报、片尾与总验收

修改：`Home.vue`、`App.vue`、`ParticleBackground.vue`、`WeaponScene.vue`、`styles/cinematic.css`、`utils/assetUrl.js`、`scripts/check-archive.mjs`、`scripts/check-subpath.mjs`、`scripts/measure-browser.mjs`、`public/assets/poster/` 五张 240px 派生图、`README.md`、`docs/assets.md`、本记录、性能 JSON 与真实浏览器截图。

- 五张海报采用焦点画面、前后按钮和缩略轨，标题和顺序仍来自原站。片尾保留作者署名、非官方说明及许可待核实提示。
- 自动/高画质/轻量/静态设置记入本地存储；减少动态优先。轻量模式关闭首屏粒子并把三维 DPR 设为 1，静态模式释放三维画布并提供可切换示意。
- 浏览器截图复核后修正海报拍摄时机，避免未加载图像被当作最终视觉；浅色片尾隐藏固定章节刻度。七位角色添加仅用于网页视觉的不同线条装饰，魔刀增加可由键盘操作的左右旋转按钮。

验证：`npm run check:archive`、`npm run build`、`node scripts/measure-browser.mjs docs/phase5-final.json`、`npm run build -- --base=/demo/`、`npm run check:subpath` 均通过。浏览器脚本覆盖收藏筛选、20 次快速选人、影院灯箱、演出启动/取消/结束、静态画质与恢复、海报切换、片尾署名、320–1920px 页面宽度；没有捕获运行时异常。最终同条件三次中位数 LCP 1108 ms、CLS 0、首屏传输 146,905 B；相对本轮重跑基线 LCP 慢 92 ms、传输少 7,433 B。片尾章节刻度改为卸载，避免不可见链接保留在键盘焦点顺序中，并完成浏览器复测。

未完成或未测：真实手机、Edge、Firefox、200% 浏览器缩放、20 次页面往返的长期资源增长、GPU 帧耗时、真实用户 INP 与公开部署。图片公开再分发许可尚待核实；未加入无授权的音频、模型或新字体。Three.js 异步块约 719.41 kB，构建警告仍在。
