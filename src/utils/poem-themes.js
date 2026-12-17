/**
 * 站内 81 篇诗作的真实主题策展维度与词牌/诗体映射（纯构建期辅助，不改动源文件）。
 */

export const POEM_THEMES = [
  {
    id: 'starfall',
    name: '星海与型月',
    subtitle: '深空电波、幻想角色与动漫咏怀',
    accent: 'accent',
  },
  {
    id: 'journey',
    name: '经行与山河',
    subtitle: '金陵、姑苏、中原雨行与山川登临',
    accent: 'accent-2',
  },
  {
    id: 'history',
    name: '史咏与人间',
    subtitle: '稼轩词史、时事微澜与读史书怀',
    accent: 'seal',
  },
  {
    id: 'lantern',
    name: '灯火与岁时',
    subtitle: '夜自习、清明春雨、校园与四时风物',
    accent: 'accent',
  },
  {
    id: 'solitude',
    name: '独酌与寄怀',
    subtitle: '记梦、赠友与案头微吟',
    accent: 'accent-2',
  },
];

const THEME_TITLE_MAP = new Map([
  // 星海与型月
  ['永遇乐.voyager_01', 'starfall'],
  ['浣溪沙.苍崎青子', 'starfall'],
  ['鹧鸪天.久远寺有珠', 'starfall'],
  ['踏莎行.静希', 'starfall'],
  ['念奴娇.aqua毕业纪', 'starfall'],
  ['芙莉莲', 'starfall'],
  ['Emiya', 'starfall'],
  ['Eden', 'starfall'],
  ['Ginka', 'starfall'],
  ['夏空的英仙座.远野恋', 'starfall'],
  ['总司', 'starfall'],
  ['观四谎有感兼寄子旭', 'starfall'],
  ['生查子.翠翠', 'starfall'],
  ['蝶恋花.赠日光', 'starfall'],

  // 经行与山河
  ['水龙吟 过建康赏心亭', 'journey'],
  ['贺新郎·姑苏行迹', 'journey'],
  ['与紫煜同游金陵别赋', 'journey'],
  ['连雨.河南纪行', 'journey'],
  ['日照', 'journey'],
  ['登阁.别南苑既久', 'journey'],
  ['小园', 'journey'],
  ['蝶恋花.武陵溪畔花时雨', 'journey'],
  ['东南飞', 'journey'],
  ['空.客中侵晓无寐', 'journey'],

  // 史咏与人间
  ['渔家傲.稼轩', 'history'],
  ['渔家傲.苏联', 'history'],
  ['加沙', 'history'],
  ['巴勒斯坦', 'history'],
  ['中山樵', 'history'],
  ['满江红.延误北伐', 'history'],
  ['别里科夫', 'history'],
  ['孔乙己', 'history'],
  ['良玉', 'history'],
  ['杂感.纪南宋词史', 'history'],
  ['念奴娇.记日', 'history'],
  ['五一', 'history'],

  // 灯火与岁时
  ['夜自习', 'lantern'],
  ['临考', 'lantern'],
  ['早操', 'lantern'],
  ['居校', 'lantern'],
  ['元夜.不得假', 'lantern'],
  ['减字木兰花.二十六日雨放假', 'lantern'],
  ['虞美人.清明', 'lantern'],
  ['清明未至', 'lantern'],
  ['记天一九联', 'lantern'],
  ['重阴.雨中有感', 'lantern'],
  ['雨后花枝尽伏2024.6.17', 'lantern'],
  ['雨霁', 'lantern'],
  ['春日寂寞', 'lantern'],
  ['春风', 'lantern'],
  ['暮春', 'lantern'],
  ['木兰花.三月春景', 'lantern'],
  ['新芽', 'lantern'],
  ['苦荬.午时花盛，晨夕则掩', 'lantern'],
  ['踏莎行.清明时雨', 'lantern'],
  ['踏莎行.促织', 'lantern'],
  ['生查子.蝉', 'lantern'],
  ['执笔期年作', 'lantern'],
]);

const THEME_BY_ID = new Map(POEM_THEMES.map((t) => [t.id, t]));

export function classifyPoemTheme(title = '') {
  const id = THEME_TITLE_MAP.get(String(title).trim()) || 'solitude';
  return THEME_BY_ID.get(id) || POEM_THEMES[4];
}

const CIPAI_PREFIX_ID = [
  ['水调歌头', 'shuidiaogetou'],
  ['永遇乐', 'yongyule'],
  ['水龙吟', 'cildgvixgm7'],
  ['贺新郎', 'cirwak34slq'],
  ['浣溪沙', 'huanxisha'],
  ['鹧鸪天', 'zhegutian'],
  ['踏莎行', 'tasuoxing'],
  ['念奴娇', 'niannujiao'],
  ['满江红', 'manjianghong'],
  ['蝶恋花', 'dielianhua'],
  ['虞美人', 'yumeiren'],
  ['一剪梅', 'yijianmei'],
  ['临江仙', 'linjiangxian'],
  ['生查子', 'cin4vkiti1c'],
  ['卜算子', 'busuanzi'],
  ['点绛唇', 'dianjiangchun'],
  ['木兰花', 'cikdkg34ptd'],
  ['忆江南', 'yijiangnan'],
  ['渔家傲', 'yujiaao'],
];

/**
 * 依据标题或标签推断对应的填词工坊模板 ID，供直达「入工坊和韵」链接使用。
 */
export function guessPatternForPoem(title = '', tags = []) {
  const cleanTitle = String(title || '').trim();
  for (const [prefix, id] of CIPAI_PREFIX_ID) {
    if (cleanTitle.startsWith(prefix)) {
      return { id, label: prefix };
    }
  }
  const tagList = Array.isArray(tags) ? tags : [];
  if (tagList.includes('七律')) return { id: 'qilv-zeqi', label: '七言律诗' };
  if (tagList.includes('五律')) return { id: 'wulv-zeqi', label: '五言律诗' };
  if (tagList.includes('七绝')) return { id: 'qijue-zeqi', label: '七言绝句' };
  return { id: 'qijue-zeqi', label: '七言绝句' };
}
