// 沿用 Blueprint Logo.html 的 10u 字高、5u 中线、3:4 斜笔和两倍笔宽的断笔起点。
// 只在生成客户端和导出矢量文件时计算，界面直接使用内联 SVG。
const 字宽 = { P:7.5, R:7.5, I:0, N:7.5, T:7, H:7.5, U:7.5, B:7.5, M:9, Y:7.5 }
const 排字 = {
  PRINTHUB: [0,10.5,22,26,36.5,46.5,58,69.5],
  MYHUB: [0,12.75,23.75,35.25,46.75],
  P:[0], M:[0],
}
const 数 = n => +n.toFixed(4)

export function 产品字标(名, { 笔宽=0.9, 构造线=true, 方标=false, 小尺寸=false }={}) {
  const 角标 = 名==='Printhub my'
  const 字 = 名==='Myhub' ? 'MYHUB' : 'PRINTHUB'
  const 行 = 方标 ? 字[0] : 字
  const 位置 = 排字[行], 宽 = 位置.at(-1)+字宽[行.at(-1)]
  const w = 笔宽, h = w/2, d = 小尺寸 ? 0 : 2*w
  let 直笔='', 斜笔='', 分隔='', 刻度='', 引线='', 桥=''
  for (const [i,x] of 位置.entries()) {
    const 形 = 行[i], 右 = x+字宽[形], 中 = (x+右)/2
    const 界 = i ? (位置[i-1]+字宽[行[i-1]]+x)/2 : -2
    分隔 += `M${界} -2.5V12.5`
    for (const t of new Set([x,右])) 刻度 += `M${t} -1.3V-0.7M${t} 10.7V11.3`
    if ('PRHB'.includes(形)) 桥 += `M${数(x+h)} 5H${数(x+d-h)}`
    if ('RN'.includes(形)) 引线 += `M${x-1.125} -1.5L${右+1.125} 11.5`
    switch (形) {
      case 'P': case 'R':
        直笔 += `M${x} 10V0H${右}V5H${数(x+d)}`
        if (形==='R') 斜笔 += `M${数(中-1.25*h)} 5H${数(中+1.25*h)}L${数(右+h)} ${数(10-h/3)}V${数(10+h)}H${数(右-h/2)}Z`
        break
      case 'I': 直笔 += `M${x} 0V10`; break
      case 'N':
        直笔 += `M${x} 10V0M${右} 0V10`
        斜笔 += `M${数(x-h)} ${-h}H${数(x+h/2)}L${数(右+h)} ${数(10-h/3)}V${数(10+h)}H${数(右-h/2)}L${数(x-h)} ${数(h/3)}Z`
        break
      case 'T':
        直笔 += `M${x} 0H${右}M${中} ${d}V10`
        桥 += `M${中} ${h}V${数(d-h)}`
        break
      case 'H': 直笔 += `M${x} 0V10M${右} 0V10M${数(x+d)} 5H${右}`; break
      case 'U': 直笔 += `M${x} 0V10H${右}V0`; break
      case 'B': 直笔 += `M${数(x+d)} 5H${右}V10H${x}V0H${右-0.5}V5`; break
      case 'M':
        直笔 += 'M0 10V0M9 0V10'
        斜笔 += `M${-h} ${-h}H${h/2}L4.5 ${数(6-5*h/3)}L${数(9-h/2)} ${-h}H${数(9+h)}L4.5 ${数(6+5*h/3)}Z`
        引线 += 'M-1.125 -1.5L8.625 11.5M10.125 -1.5L0.375 11.5'
        break
      case 'Y':
        直笔 += `M${中} 5V10`
        斜笔 += `M${数(x-2*h)} ${-h}H${数(x+h/2)}L${中} ${数(5-5*h/3)}L${数(右-h/2)} ${-h}H${数(右+2*h)}L${中} ${数(5+5*h/3)}Z`
        引线 += `M${x-1.125} -1.5L${右+1.125} 11.5M${右+1.125} -1.5L${x-1.125} 11.5`
        break
    }
  }
  const guides = 构造线 && !方标 && !小尺寸 ? `
  <g data-logo-guides="true" stroke="currentColor" stroke-width="${w>1 ? 0.31 : 0.084}" opacity=".32" fill="none">
    <path d="M-3.5 0H${宽+3.5}M-3.5 10H${宽+3.5}"/>
    <path d="M-3.5 5H${宽+3.5}" stroke-dasharray="1 .25 .15 .25"/>
    <path d="${分隔}M${宽+2} -2.5V12.5" stroke-dasharray=".25 .25"/>
    <path d="${刻度}${桥}"/>
    <path d="${引线}" stroke-dasharray=".5 .3"/>
  </g>` : ''
  // 右上角标与主字高同为 10u，黑底白字不随主题反色。
  const my = 角标 && !方标 ? `
  <g data-logo-sup="my" transform="translate(${宽+4} -3)">
    <rect width="10" height="10" fill="#000"/>
    <path d="M1.4 6.2V2.8H4.8V6.2M3.1 2.8V6.2M6.4 2.8V5.9H8.6M8.6 2.8V7.8H6.4" fill="none" stroke="#fff" stroke-width=".8" stroke-linejoin="miter" stroke-linecap="square"/>
  </g>` : ''
  const box = 方标 ? `${(宽-16)/2} -3 16 16` : `-4 -3 ${宽+(角标?22:8)} 16`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" role="img" aria-label="${名}">
  <title>${名}</title>${guides}
  <g data-logo-wordmark="true">
    <path d="${直笔}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="square" stroke-linejoin="miter"/>${斜笔 ? `
    <path d="${斜笔}" fill="currentColor"/>` : ''}
  </g>${my}
</svg>`
}

export const 画廊字标 = Object.fromEntries(['Printhub','Printhub my','Myhub'].map(名=>[名,产品字标(名,{笔宽:1.2})]))
