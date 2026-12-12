import { chapters, gallery } from './archive.js'
import { characters } from './characters.js'

const portrait = id => characters.find(person => person.id === id)

export const questions = [
  {
    category: '名场面', image: gallery[2].image, source: '/gallery?frame=3',
    prompt: '画面里，和赤牙近距离对峙的是谁？', options: ['青凤', '白狐', '黑鸟', '石门'], answer: '白狐',
    why: '这张静帧出自《赤牙与白狐之战》。两人的眼睛几乎在同一高度，红色线条从他们之间穿过。',
  },
  {
    category: '人物关系', image: chapters[1].image, source: '/relationships?person=qi',
    prompt: '伍六七在小鸡岛接委托时，谁是他的搭档？', options: ['小飞', '梅花十三', '鸡大保', '江主任'], answer: '鸡大保',
    why: '鸡大保帮伍六七张罗生意、承接委托。小飞也常常帮忙，图谱里与伍六七以「搭档」相连的是鸡大保。',
  },
  {
    category: '剧情', image: chapters[0].image, source: '/story#chapter-02',
    prompt: '失去记忆后，伍六七靠哪门手艺在小鸡岛谋生？', options: ['理发', '裁衣', '修表', '画画'], answer: '理发',
    why: '《失落的身份》写到，他在岛上开了发廊。理发师是他在这里开始新生活的身份。',
  },
  {
    category: '人物语录', image: gallery[0].image, source: '/character/shimen',
    prompt: '“我把身体献给大地，大地赐予我力量吧！”是谁的台词？', options: ['赤牙', '白狐', '青凤', '石门'], answer: '石门',
    why: '这句话收录在石门的档案里。面罩、长袍和高大的身形也是辨认他的线索。',
  },
  {
    category: '名场面', image: gallery[3].image, source: '/gallery?frame=4',
    prompt: '这张腾空交锋的画面中，伍六七的对手是谁？', options: ['黑鸟', '玖', '斯特国王子', '赤牙'], answer: '黑鸟',
    why: '这是《伍六七大战黑鸟》。灰色背景衬出了两人在空中的轮廓，衣摆和长发向不同方向展开。',
  },
  {
    category: '人物关系', image: portrait('qingfeng').image, source: '/relationships?person=qingfeng',
    prompt: '在人物关系图里，青凤与梅花十三是什么关系？', options: ['同门', '师徒', '兄妹', '搭档'], answer: '师徒',
    why: '青凤是梅花十三的师父。选中青凤，可以看到连向梅花十三的「师徒」关系线。',
  },
  {
    category: '剧情', image: chapters[5].image, source: '/story#chapter-06',
    prompt: '在《守护之念》中，哪个地方从故事的起点变成了伍六七想守护的家？', options: ['玄武国', '斯特国', '小鸡岛', '大礼国'], answer: '小鸡岛',
    why: '发廊、邻里和朋友让伍六七有了牵挂。第六章把视线从他能否打赢，转向他想保护谁。',
  },
  {
    category: '人物语录', image: gallery[1].image, source: '/character/qingfeng',
    prompt: '“他们都不过是被欲望驱使的工具，而我，有自己的目的。”这句话出自谁的档案？', options: ['白狐', '石门', '黑鸟', '青凤'], answer: '青凤',
    why: '青凤在这句话中道出了自己的谋划。名场面中他与首领的对峙，也展现了他与组织之间的矛盾。',
  },
  {
    category: '名场面', image: gallery[0].image, source: '/gallery?frame=1',
    prompt: '无眼法师的预言这一幕，画面用什么隔开两道人影？', options: ['斜立的石柱', '竹林', '雨幕', '城门'], answer: '斜立的石柱',
    why: '远景中的石柱把两个人物分在画面两侧，留出的距离让这场谈话显得格外安静。',
  },
  {
    category: '人物关系', image: portrait('chiya').image, source: '/relationships?person=chiya',
    prompt: '谁与赤牙同出一门？', options: ['梅花十三', '曼珠沙华', '江惠莲', '白狐'], answer: '江惠莲',
    why: '人物图谱中，江惠莲与赤牙之间标注着「同门」。白狐则是与赤牙对峙的人。',
  },
  {
    category: '剧情', image: chapters[1].image, source: '/character/qi',
    prompt: '伍六七曾经作为暗影刺客使用的名字是什么？', options: ['玖', '柒', '十三', '青凤'], answer: '柒',
    why: '人物档案将「伍六七」与「柒」并列，分别对应小鸡岛上的新生活与失忆前的身份。',
  },
  {
    category: '人物语录', image: gallery[4].image, source: '/character/baihu',
    prompt: '“同为暗影刺客，你怎么就可以过上如此快乐的日子？”是谁的发问？', options: ['石门', '黑鸟', '赤牙', '白狐'], answer: '白狐',
    why: '白狐的档案收录了这句问话。两个身处同一组织的人，却过着截然不同的生活。',
  },
]
