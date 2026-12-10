// 关系与事件据原站人物文案、剧情及静帧整理。
export const characterProfiles = {
  qi: {
    crop: '83% 41%', cardName: '伍六七', role: '小鸡岛理发师，曾是暗影刺客',
    relationships: [
      { name: '鸡大保', note: '流落小鸡岛后结识的搭档，两人一起开理发店。' },
      { name: '梅花十三', note: '因刺杀任务相遇，后来多次在相互交锋中改变对彼此的理解。' },
      { name: '黑鸟', id: 'heiniao', note: '两人在原站收录的静帧中交锋。' },
    ],
    timeline: [
      { title: '流落小鸡岛', note: '受伤失忆后，他化名伍六七，开始了理发师的生活。', chapter: 'chapter-02' },
      { title: '与梅花十三相遇', note: '刺杀任务使两人的故事交织在一起。', chapter: 'chapter-04' },
      { title: '守护小鸡岛', note: '过去逐渐浮现，他仍选择保护岛上的朋友。', chapter: 'chapter-06' },
    ],
    frame: 3,
  },
  manzhushahua: {
    crop: '42% 42%', role: '暗影刺客',
    relationships: [{ name: '暗影刺客组织', note: '原站介绍她与同僚既有合作，也有暗中的较量。' }],
    timeline: [{ title: '在暗影组织中周旋', note: '原站将她的故事放在组织内部的利益和权力较量中。', chapter: 'chapter-05' }],
  },
  shimen: {
    crop: '32% 46%', role: '暗影刺客',
    relationships: [{ name: '暗影刺客组织', note: '原站将他列为暗影刺客之一，着重描写他对传统刺客之道的坚持。' }],
    timeline: [{ title: '坚守传统刺客之道', note: '原站通过他的战斗风格与立场，展现刺客组织内不同的信念。', chapter: 'chapter-05' }],
  },
  baihu: {
    crop: '41% 43%', role: '暗影刺客',
    relationships: [{ name: '赤牙', id: 'chiya', note: '两人在原站收录的静帧中对峙。' }],
    timeline: [
      { title: '跻身组织的新兴力量', note: '原站描写他在暗影刺客组织中谋划自己的位置。', chapter: 'chapter-05' },
      { title: '与赤牙对峙', note: '原站通过这一帧保留两人交锋的画面。' },
    ],
    frame: 2,
  },
  chiya: {
    crop: '49% 45%', role: '暗影刺客，曾是天莲派弟子',
    relationships: [
      { name: '江惠莲', note: '天莲派的师姐，也是他始终放不下的人。' },
      { name: '白狐', id: 'baihu', note: '两人交锋的画面收录在名场面展区。' },
    ],
    timeline: [
      { title: '离开天莲派', note: '偷学禁术被逐出师门后，赤牙加入刺客组织。' },
      { title: '与伍六七发生冲突', note: '原站借着几次碰撞描写他的过去与选择。', chapter: 'chapter-05' },
    ],
    frame: 2,
  },
  heiniao: {
    crop: '49% 43%', role: '暗影刺客',
    relationships: [
      { name: '飞鸟门', note: '黑鸟的语录提到门内黑白两系的分歧。' },
      { name: '伍六七', id: 'qi', note: '两人交锋的画面收录在名场面展区。' },
    ],
    timeline: [
      { title: '卷入飞鸟门纷争', note: '原站语录保留了他谈及门派分歧的片段。' },
      { title: '与伍六七交锋', note: '原站收录了两人在空中交锋的一帧。' },
    ],
    frame: 3,
  },
  qingfeng: {
    crop: '53% 37%', role: '暗影刺客',
    relationships: [
      { name: '伍六七', id: 'qi', note: '原站将伍六七写成青凤计划中的一环。' },
      { name: '暗影刺客首领', note: '青凤与首领的交锋收录在名场面展区。' },
    ],
    timeline: [
      { title: '引伍六七卷入暗影纷争', note: '原站由此展开青凤的谋划，他的动机仍留有悬念。', chapter: 'chapter-05' },
      { title: '与首领交锋', note: '名场面展区收录了两人对峙的画面。' },
    ],
    frame: 1,
  },
}
