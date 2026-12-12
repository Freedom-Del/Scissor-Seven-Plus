export const pages = [
  { name: 'home', title: '首页', component: () => import('../views/Home.vue') },
  { name: 'characters', title: '人物档案', component: () => import('../components/CharacterArchive.vue') },
  { name: 'relationships', title: '人物关系', component: () => import('../views/Relationships.vue') },
  { name: 'story', title: '剧情分镜', component: () => import('../views/Story.vue') },
  { name: 'gallery', title: '名场面', component: () => import('../views/Gallery.vue') },
  { name: 'weapon', title: '魔刀展厅', component: () => import('../views/Stage.vue') },
  { name: 'seasons', title: '海报展', component: () => import('../views/Seasons.vue') },
  { name: 'quiz', title: '江湖问答', component: () => import('../views/Quiz.vue') },
  { name: 'credits', title: '终章', component: () => import('../views/Credits.vue') },
].map(page => ({ ...page, path: page.name === 'home' ? '/' : '/' + page.name }))
