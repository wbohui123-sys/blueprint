// 只使用当前可见目录。来源按编号和类型连接，作品换版不影响此前的引用。
const 推荐键 = x => (x.kind || '') + '/' + x.id;
const 来源键 = x => x.source?.id && (x.kind || '') + '/' + x.source.id;
function 创作家族(当前,列表) {
  const 自己 = 推荐键(当前), 库 = new Map(列表.map(x=>[推荐键(x),x]));
  const 下游 = new Map();
  for (const x of 列表) {
    const 键 = 来源键(x);
    if (!键 || !库.has(键) && 键!==自己) continue;
    if (!下游.has(键)) 下游.set(键,[]);
    下游.get(键).push(x);
  }
  const 祖先 = [], 衍生 = [], 同源 = [], 距离 = new Map([[自己,0]]);
  for (let x=库.get(来源键(当前)); x && !距离.has(推荐键(x)); x=库.get(来源键(x))) {
    祖先.push(x);
    距离.set(推荐键(x),祖先.length);
  }
  // 从本人和各代祖先向下遍历。每件作品只访问一次，损坏目录中的环也不会造成死循环。
  function 展开(起点,结果) {
    const 待看 = [...起点];
    for (const x of 待看) for (const 子 of 下游.get(推荐键(x)) || []) {
      const key = 推荐键(子);
      if (距离.has(key)) continue;
      距离.set(key,距离.get(推荐键(x))+1);
      结果.push(子);
      待看.push(子);
    }
  }
  展开([当前],衍生);
  展开(祖先,同源);
  return {来源:祖先[0] || null,祖先,衍生,同源,距离};
}
export function 创作关系(当前,列表) {
  const {来源,祖先,衍生,同源} = 创作家族(当前,列表);
  return {来源,祖先,衍生,同源};
}

const 推荐计数 = n => Number.isFinite(n) && n>0 ? n : 0;
const 作品热度 = x => 0.7*Math.log1p(推荐计数(x.recentUses)) + 0.3*Math.log1p(
  推荐计数(x.acquisitions)+推荐计数(x.likes)+2*推荐计数(x.favorites));
const 按分排列 = (列表,评分) => 列表.map(x=>({x,分:评分(x)})).sort((a,b)=>b.分-a.分).map(v=>v.x);
export function 热门作品(列表) {
  return 按分排列(列表,作品热度);
}
const 推荐标签 = s => s.trim().normalize('NFC').toLowerCase();
const 作品标签集 = x => new Set([...(x.tags || []),...(x.categories || [])].map(推荐标签));
const 标签交集数 = (标签,集合) => (标签 || []).filter(s=>集合.has(推荐标签(s))).length;
const 推荐日 = t => Math.floor(t/86400000);
function 推荐信号(列表,今日,兴趣,个性化) {
  const 偏好 = new Set(), 引用 = new Map();
  if (个性化) for (const s of 兴趣) 偏好.add(推荐标签(s));
  let 最高 = 0;
  for (const x of 列表) {
    最高 = Math.max(最高,作品热度(x));
    if (个性化 && (x.favorite || x.liked)) for (const s of 作品标签集(x)) 偏好.add(s);
    const k = 来源键(x);
    if (k) 引用.set(k,(引用.get(k) || 0)+1);
  }
  return x => {
    const 标签 = 作品标签集(x), 评 = x.reviewsSummary;
    const 天 = Math.max(0,推荐日(今日)-推荐日(Date.parse(x.publishedAt)));
    const 次数 = (引用.get(推荐键(x)) || 0)+(x.adoptedBy?.length || 0);
    return {
      兴趣:标签.size ? 标签交集数([...标签],偏好)/标签.size : 0,
      热度:最高 ? 作品热度(x)/最高 : 0,
      口碑:评?.total ? (评.positive+2)/(评.total+4) : 0.5,
      新鲜:Number.isFinite(天) ? 1/(1+天/14) : 0,
      复用:次数/(次数+3),
    };
  };
}

// 公共统计与本机兴趣分开。关闭个性化时完全忽略赞过、收藏过的条目及标签偏好。
export function 推荐作品(列表,{兴趣=[],个性化=true,今日=Date.now()}={}) {
  const 信号 = 推荐信号(列表,今日,兴趣,个性化);
  return 按分排列(列表,x=>{
    const 分 = 信号(x);
    return 40*分.兴趣+25*分.热度+15*分.口碑+10*分.复用+10*分.新鲜;
  });
}
export function 推荐相关作品(当前,列表,上限=8) {
  const {距离} = 创作家族(当前,列表);
  const 标签 = new Set((当前.tags || []).map(推荐标签)), 分类 = new Set((当前.categories || []).map(推荐标签));
  const 信号 = 推荐信号(列表,Date.now(),[],false);
  return 按分排列(列表.filter(x=>推荐键(x)!==推荐键(当前)),x=>{
    const 步 = 距离.get(推荐键(x));
    const 相同 = 标签交集数(x.tags,标签)*3+标签交集数(x.categories,分类)*2+Number(当前.author && x.author===当前.author || false);
    const 分 = 信号(x);
    return (步 ? 60/(1+步) : 0)+25*相同/(相同+3)+15*分.热度+15*分.口碑+10*分.复用+5*分.新鲜;
  }).slice(0,上限);
}
