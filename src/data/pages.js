export const pages = [
  { name: 'home', title: '首页', component: () => import('../views/Home.vue') },
  { name: 'characters', title: '人物档案', component: () => import('../components/CharacterArchive.vue') },
  { name: 'relationships', title: '人物关系', component: () => import('../views/Relationships.vue') },
  { name: 'story', title: '剧情分镜', component: () => import('../views/Story.vue') },
  { name: 'gallery', title: '名场面', component: () => import('../views/Gallery.vue') },
  { name: 'weapon', title: '魔刀展厅', component: () => import('../views/Stage.vue') },
  { name: 'seasons', title: '海报展', component: () => import('../views/Seasons.vue') },
  { name: 'explore', title: '互动展馆', component: () => import('../views/Explore.vue') },
  { name: 'credits', title: '终章', component: () => import('../views/Credits.vue') },
].map(page => ({ ...page, path: page.name === 'home' ? '/' : '/' + page.name }))

export const activities = [
  { name: 'compare', title: '双人档案', group: '探索', note: '并排看人物经历与共同关系', component: () => import('../views/Compare.vue') },
  { name: 'trail', title: '关系寻踪', group: '挑战', note: '沿图谱找到最短路径', component: () => import('../views/Trail.vue') },
  { name: 'sequence', title: '分镜排序', group: '挑战', note: '把打乱的故事排回原位', component: () => import('../views/Sequence.vue') },
  { name: 'reel', title: '我的放映厅', group: '创作', note: '把收藏编成自己的片单', component: () => import('../views/Reel.vue') },
  { name: 'quotes', title: '台词画笺', group: '创作', note: '搭配人物语录与画面，保存纪念卡', component: () => import('../views/Quotes.vue') },
  { name: 'pairs', title: '记忆翻牌', group: '挑战', note: '记住人物位置，找齐所有配对', component: () => import('../views/Pairs.vue') },
  { name: 'search', title: '全站检索', group: '探索', note: '查找人物、章节、静帧和海报', component: () => import('../views/Library.vue') },
  { name: 'quiz', title: '江湖问答', group: '挑战', note: '十二题看图挑战与资料检索', component: () => import('../views/Quiz.vue') },
].map(page => ({ ...page, path: '/' + page.name, parent: 'explore' }))
