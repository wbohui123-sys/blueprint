export const 分支名字上限 = 60

export function 分支默认名称({ 编号, 名字 }, 子们) {
  const 母名 = String(名字 || 编号).trim()
  const 旧前缀 = 编号 + '.'
  const 前缀 = 母名 + '分支'
  let 数量 = 0, 最大序号 = 0
  for (const 子 of 子们) {
    const 子名 = 子.名字 || ''
    const 数字 = 子名.startsWith(旧前缀) ? 子名.slice(旧前缀.length)
      : 子名.startsWith(前缀) ? 子名.slice(前缀.length)
      : 子.分支 ? /分支([1-9]\d*)$/.exec(子名)?.[1] : ''
    const 序号 = /^[1-9]\d*$/.test(数字) ? Number(数字) : 0
    const 有序号 = Number.isSafeInteger(序号) && 序号 > 0
    if (子.分支 || 有序号) 数量++
    if (有序号) 最大序号 = Math.max(最大序号, 序号)
  }
  const 后缀 = '分支' + (Math.max(数量, 最大序号) + 1)
  return 母名.slice(0, 分支名字上限 - 后缀.length).replace(/[\uD800-\uDBFF]$/, '') + 后缀
}
