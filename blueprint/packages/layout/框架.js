		//#region blueprint frame
		const h = react.createElement;
		// 刷新前停在哪个项目（11-28，Frame 里「记住的项目」那段）：插件就地换新时留在 window，整页刷新时留在这个窗口的 sessionStorage。
		const blueprintHeldMemory = Symbol.for("blueprint.layout.held.v1");
		const 刷新前键 = "blueprint.beforeReload.v1";
		const 读刷新前 = () => { try { const v = JSON.parse(sessionStorage.getItem(刷新前键)); return v && typeof v.held === "string" ? { ...v, held: 路径键(v.held) } : null; } catch { return null; } };
		const 记刷新前 = v => { try { sessionStorage.setItem(刷新前键, JSON.stringify(v)); } catch {} };
		const bpCss = `
/* 共用状态色 */
/* 精密工作台：共享表面、排印与高度；原有磁块几何和 dsh 行为保持不变。 */
body{--bp-workspace:var(--skin-workspace,#F5F6F7);--bp-surface:var(--skin-surface,#FFFFFF);--bp-soft:var(--skin-soft,#F1F3F5);--bp-hover:var(--skin-hover,#ECEFF2);--bp-selected:var(--skin-selected,#E6EBF0);--bp-line:var(--skin-line,#DDE2E7);--bp-control:var(--skin-control,#B7C0CB);--bp-ink:var(--skin-ink,#1D232A);--bp-secondary:var(--skin-secondary,#59616B);--bp-muted:var(--skin-muted,#68717B);--bp-disabled:var(--skin-disabled,#A1A8B0);--bp-focus:var(--skin-focus,#2F6FEB);--bp-font-ui:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif;--bp-font-mono:ui-monospace,"SF Mono",Menlo,"Cascadia Mono",Consolas,monospace;--bp-shadow-window:0 8px 32px rgba(24,32,44,.08),0 1px 3px rgba(24,32,44,.04);--bp-shadow-menu:0 4px 16px rgba(24,32,44,.08),0 1px 3px rgba(24,32,44,.04);-webkit-font-smoothing:antialiased}
.bp-frame :is(input,textarea,select){border-radius:4px}
html:not([data-bp-mode=dsh]):where(:not([data-blueprint-soft-workbench])) body :is(button,[role=button],[role=menuitem]){border-radius:0!important}
.bp-frame button{transition:background-color .14s ease-out,color .14s ease-out,border-color .14s ease-out}
.bp-frame :is(.bp-logo-toggle,.bp-rail button,.bp-tab,.bp-win-tab,.bp-win-x,.bp-tool-head button,.bp-tool-tabs button){border-radius:0}
html:not([data-bp-mode=dsh]):where(:not([data-blueprint-soft-workbench])) body :is([role=dialog],[role=menu],[role=listbox]){border-radius:4px!important}
html:not([data-bp-mode=dsh]) body :is(button,[role=button],input,textarea:not([data-composer-input]),select,[role=menuitem],[role=treeitem]):focus-visible{outline:2px solid var(--bp-focus);outline-offset:-3px}
.bp-brand [data-logo-wordmark] [stroke]{stroke:#F5F7FA}
.bp-brand [data-logo-wordmark] [fill]:not([fill=none]){fill:#F5F7FA}
.bp-brand [data-logo-guides]{opacity:.5}

/* 整个界面的外框只裁、不卷（11-22）：overflow:hidden 的框，焦点和 scrollIntoView 照样能把它卷走——窄窗口下点到靠边的按钮，整页连顶栏往左偏、右边露白。clip 不是卷动容器，谁也卷不动它。 */
.bp-frame{position:relative;height:100%;overflow:hidden;overflow:clip;background:var(--bp-workspace);font-family:var(--bp-font-ui);font-variant-numeric:tabular-nums}
.bp-layer{position:absolute;inset:0}
.bp-frame[data-canvas-resource]>:is(.bp-right,.bp-win),
.bp-frame[data-canvas-resource]:not([data-resource-settings])>:is(.bp-home-system,.bp-workspace-left){visibility:hidden}
.bp-frame[data-resource-settings] .bpc-resource-project{z-index:24}
.bp-top .bp-help-entry{flex:none;width:38px;height:36px;display:grid;place-items:center;border:0;padding:0;background:transparent;cursor:pointer;-webkit-app-region:no-drag}
.bp-top .bp-help-entry:is(:hover,:focus-visible,[aria-expanded=true]){background:var(--skin-top-hover,#252B33)}
.bp-top .bp-top-badge{display:block;width:22px;height:22px;background:#fafafa;box-shadow:inset 1px 1px #fff,inset -1px -1px #cfd2d4,0 1px 2px #0003}
.bp-top{box-sizing:border-box;position:absolute;left:0;right:0;top:0;height:40px;background:var(--skin-top,#111418);color:#F5F7FA;display:flex;align-items:center;gap:0;z-index:30;border-bottom:1px solid var(--skin-top-line,#292E35)}
/* 桌面版（Mac）窗口左上角是系统的三个圆点，压在顶栏上；非全屏时顶栏左边让出来（11-21）。dsh 桌面版在 html 上标 data-platform，全屏时标 data-fullscreen。 */
html[data-platform=darwin]:not([data-fullscreen]) .bp-top{padding-left:80px}
/* 11-28 用户：「把 blueprint 往右移动一点，看着舒服一点」——三个点和标志离得太近；只在有三个点时（Mac、非全屏）整排右移 10px，后面的钮跟着走、间距不变。 */
html[data-platform=darwin]:not([data-fullscreen]) .bp-top .bp-brand{margin-left:10px}
/* Windows 桌面版（12-02 用户：「应用」「编辑」两个钮压在 Blueprint 标志上，右边系统颜色的三个钮盖住右上角的钮）。
   dsh 在 html 上标 data-windows-titlebar，顶栏 40px（和 Blueprint 顶栏一样高）；「应用 编辑」菜单浮在左上角（[data-windows-menu]，位置取 --dsh-windows-menu-start），
   最小化／最大化／关闭由系统画在右上，底色和符号色取 --dsw-specific-sidebar-fill／--dsw-alias-label-primary（dsh 用一个隐藏的探针 span 量，改了它就重发给系统）。
   Blueprint 模式下：菜单挪到最左、染成顶栏的浅字；顶栏左边让到菜单之后（宽度由 界面模式.js 量出来写进 --bp-windows-menu-end），右边让出系统按钮那一块；
   探针那一个 span 上把两个颜色换成顶栏的底色和配好的字色（界面模式.js 读顶栏实际的底色，两套皮肤、日夜都跟着），系统按钮就和顶栏一色。空白处拖动窗口，可操作的元素照常点击。dsh 模式下全照 dsh 原样。 */
html[data-windows-titlebar]:not([data-bp-mode=dsh]) [data-windows-menu]{--dsh-windows-menu-start:8px;--dsw-alias-label-secondary:var(--bp-caption-ink-2,#C0C7D0);--dsw-alias-label-primary:var(--bp-caption-ink,#F5F7FA);--dsw-alias-interactive-bg-hover:var(--bp-caption-hover,#252B33);--dsw-font-family:var(--bp-font-ui)}
html[data-windows-titlebar]:not([data-bp-mode=dsh]) .bp-top{padding-left:calc(var(--bp-windows-menu-end,112px) + 8px);padding-right:calc(100vw - env(titlebar-area-x,0px) - env(titlebar-area-width,calc(100vw - 144px)));-webkit-app-region:drag}
html[data-windows-titlebar]:not([data-bp-mode=dsh]) .bp-top :is(button,a,input,select,textarea,summary,details,[role=button],[tabindex]){-webkit-app-region:no-drag}
html[data-windows-titlebar]:not([data-bp-mode=dsh]) body>span[style*="--dsw-specific-sidebar-fill"]{--dsw-specific-sidebar-fill:var(--bp-caption-fill,var(--skin-top,#111418));--dsw-alias-label-primary:var(--bp-caption-ink,#F5F7FA)}
.bp-brand{box-sizing:border-box;display:flex;align-items:center;justify-content:center;flex:none;width:194px;height:40px;padding:0 16px;border-right:1px solid transparent}
/* 两个长标的 viewBox 都高 16u，等高显示，宽度由字数决定。 */
.bp-top .bp-brand-full{flex:none;display:flex;align-items:center;line-height:0}
.bp-top .bp-brand-full svg{display:block;width:auto;height:28px}
/* 顶栏左边（11-28 用户画了红线：「改成在这些地方有灰色分割线，然后取消现在的两个按钮的方框」）：标志、「切到 dsh」、蓝图名各占一整格、和顶栏一样高，
   格与格之间（还有标志前面）一条通高的灰线；两个钮不描边，字一样（11-27「两个按钮的文字颜色都不一致」），停上去整格变亮。两套皮肤（工程蓝图、柔和）照它们自己的。 */
.bp-frame[data-canvas-home]>.bp-top{--bp-home-divider:#22272D}
html:not([data-blueprint-engineering-skin]):not([data-blueprint-soft-workbench]) .bp-top{--bp-top-divider:var(--bp-home-divider,#30363E)}
html:not([data-blueprint-engineering-skin]):not([data-blueprint-soft-workbench]) .bp-top .bp-brand{width:196px;border-left:1px solid var(--bp-top-divider);border-right:1px solid var(--bp-top-divider)}
html:not([data-blueprint-engineering-skin]):not([data-blueprint-soft-workbench]) .bp-frame .bp-top :is(.bp-mode-to-dsh,.bp-market-entry){padding:0 16px;border-right:1px solid var(--bp-top-divider);font:500 13px var(--bp-font-ui)}
html:not([data-blueprint-engineering-skin]):not([data-blueprint-soft-workbench]) .bp-top .bp-switcher-wrap{margin:0;align-self:stretch;border-right:1px solid var(--bp-top-divider)}
html:not([data-blueprint-engineering-skin]):not([data-blueprint-soft-workbench]) .bp-frame .bp-top .bp-blueprint-name{height:40px;padding:0 16px;border:0}
.bp-frame>.bp-top :is(.bp-brand-button,.bp-market-entry)[aria-pressed=true]{box-shadow:inset 0 -2px currentColor}
.bp-frame>.bp-top :is(.bp-brand-button,.bp-market-entry)[aria-pressed=false]:not(:hover,:focus-visible)>:is(.bp-brand-full,.bp-brand-compact){opacity:.55}
.bp-frame>.bp-top .bp-mode-to-dsh{border-inline-start:1px solid var(--bp-top-divider,currentColor);margin-inline-start:8px}
.bp-frame>.bp-top .bp-mode-to-dsh:not(:hover,:focus-visible)>span{opacity:.72}
.bp-frame[data-canvas-resource]>.bp-tsave-float{visibility:hidden}
@media(max-width:1100px){.bp-top .bp-mode-to-dsh>span{display:none}}
@media(max-width:980px){.bp-frame .bp-top .bp-spacer{display:block}}
.bp-tab{height:40px;padding:0 16px;font:500 13px/40px var(--bp-font-ui);color:#C0C7D0;background:transparent;border:0;border-right:1px solid transparent;cursor:pointer}
.bp-tab[data-on]{color:#F5F7FA;background:var(--skin-top-hover,#252B33);box-shadow:inset 0 -2px 0 #F5F7FA}
.bp-tab:hover{background:var(--skin-top-hover,#252B33);color:#F5F7FA}
/* 用量这块放不下时自己收窄、裁掉尾巴，右边的工具图标永远留在窗口里（11-22：窄窗口下顶栏挤出右边，点到那几个图标会把整页卷走）。 */
.bp-project-metrics{position:relative;flex:0 1 auto;min-width:0;margin-left:18px;-webkit-app-region:no-drag}
.bp-project-metrics-row{height:39px;display:flex;align-items:center;gap:20px;padding:0 12px;cursor:default;color:#e3e7ed;font:11px/20px var(--bp-font-mono);overflow:hidden}
.bp-project-metric{flex:none}
.bp-project-metric{display:flex;align-items:center;gap:7px;white-space:nowrap}
.bp-project-metric>span{color:#929ca9;font-family:var(--bp-font-ui)}
.bp-project-metric>b{font-weight:500}
.bp-project-metric small{margin-left:6px;color:#929ca9;font:10px/20px var(--bp-font-ui)}
.bp-project-metric small.bp-deepseek-balance{margin-left:10px;color:#e3e7ed;font:inherit}.bp-project-metric b>small.bp-deepseek-balance:first-child{margin-left:0}
.bp-brand-compact{display:none;color:#F5F7FA}
.bp-top .bp-brand-compact svg{display:block;width:28px;height:28px}
.bp-project-metrics[data-stale] .bp-project-metric>b{color:#a9b0ba}
.bp-project-metrics-detail{box-sizing:border-box;position:absolute;top:45px;right:0;width:min(440px,calc(100vw - 32px));padding:20px;background:var(--bp-surface);color:var(--bp-ink);border:1px solid var(--bp-line);box-shadow:var(--bp-shadow-menu);font:12px/1.7 var(--bp-font-ui);max-height:calc(100vh - 72px);overflow:auto}
.bp-project-metrics-detail h3{margin:0 0 8px;font-size:13px;font-weight:600}
.bp-project-metrics-detail h3:not(:first-child){margin-top:20px}
.bp-project-metrics-detail p{margin:6px 0;color:var(--bp-secondary)}
.bp-project-metrics-detail .bp-project-metrics-warning{color:#956a24}
.bp-project-metrics-detail table{width:100%;margin:14px 0;border-collapse:collapse;text-align:left;font:11px/20px var(--bp-font-mono)}
.bp-project-metrics-detail caption{text-align:left;color:var(--bp-secondary);font:11px/18px var(--bp-font-ui);padding-bottom:6px}
.bp-project-metrics-detail td,.bp-project-metrics-detail th{padding:5px 4px;border-bottom:1px solid var(--bp-line);font-weight:400}
.bp-project-metrics-detail a{color:inherit;text-decoration:underline}
.bp-project-metrics-detail small{color:var(--bp-muted)}
/* 几档收窄的宽度（11-22 重算）：顶栏左边要给 Mac 的三个圆点让 80px，又多了「切到 dsh」，原来 1050／800／620 三档都晚了一大截。
   按中文界面量过：全宽要 1300 上下；1340 以下收紧用量要 1240；1280 以下用量字变小、收掉「总用量」「运行」两个字、标志改窄；1100 以下去掉用量其余的字（11-28 用户嫌字没了：DeepSeek、额度那几格的字从 1280 挪到这里）、收起项目名；
   980 以下标志换成方块、用量居中；820 以下「切到 dsh」和蓝图名留小字、价格收起。
   蓝图名（11-22）是换蓝图、新建的唯一入口，窄了只截短不收起。 */
@media(max-width:1340px){.bp-project-metrics{margin-left:4px}.bp-project-metrics-row{gap:12px;padding:0 8px}.bp-top .bp-blueprint-name{max-width:220px}}
@media(max-width:1280px){.bp-project-metrics-row{gap:8px;font-size:10px}.bp-project-metric{gap:4px}.bp-project-metric[data-plain]>span{display:none}.bp-top .bp-brand{width:160px}.bp-top .bp-tools button{width:30px}}
@media(max-width:1100px){.bp-project-metric>span{display:none}.bp-top .bp-blueprint-name{max-width:160px}.bp-top .bp-blueprint-name small{display:none}}
@media(max-width:980px){.bp-top .bp-spacer{display:none}.bp-project-metrics{position:static;flex:1;min-width:0;margin:0}.bp-project-metrics-row{justify-content:center;padding:0 5px;gap:6px}.bp-project-metrics-detail{right:16px}.bp-top .bp-brand{width:50px;padding:0 9px}.bp-top .bp-brand-full{display:none}.bp-top .bp-brand-compact{display:block}.bp-token-unit{display:none}.bp-top .bp-tools{padding:0 4px}.bp-top .bp-tools button{width:26px}}
@media(max-width:980px){
  html:not([data-blueprint-engineering-skin]):not([data-blueprint-soft-workbench]) .bp-frame .bp-top :is(.bp-brand,.bp-market-entry){box-sizing:border-box;width:50px;padding-inline:9px}
}
@media(max-width:820px){.bp-top .bp-project-entry{font-size:0;width:38px;padding:0;justify-content:center}.bp-frame .bp-top .bp-project-entry{min-width:0}.bp-top .bp-project-entry.bp-market-entry,.bp-top .bp-project-entry.bp-mode-to-dsh{font-size:12px;width:auto;padding:0 8px}.bp-top .bp-project-entry.bp-blueprint-name{font-size:12px;width:auto;max-width:130px;padding:0 8px}.bp-project-metrics .bp-project-metric:last-child:nth-child(3){display:none}}
.bp-top .bp-mode-to-dsh>svg{display:block;flex:none;width:16px;height:16px}
.bp-spacer{flex:1}
@media(max-width:640px){
  html:not([data-blueprint-engineering-skin]):not([data-blueprint-soft-workbench]) .bp-top .bp-brand{width:44px}
  html:not([data-blueprint-engineering-skin]):not([data-blueprint-soft-workbench]) .bp-frame .bp-top :is(.bp-mode-to-dsh,.bp-blueprint-name,.bp-market-entry){padding-inline:6px}
  .bp-frame .bp-top .bp-switcher-wrap>.bp-blueprint-name{max-width:100%;min-width:0;overflow:hidden}
  .bp-top .bp-help-entry{width:32px;margin-inline-start:auto}
}
.bp-settings-provider{display:none}
.bp-tools{display:flex;align-items:center;gap:2px;padding:0 10px;flex:none}
.bp-tools button{width:40px;height:36px;display:grid;place-items:center;border:0;background:transparent;color:#C0C7D0;cursor:pointer;-webkit-app-region:no-drag}
.bp-tools button:hover,.bp-tools button:focus-visible{color:#F5F7FA;background:var(--skin-top-hover,#252B33)}
.bp-tools button:focus-visible{outline:2px solid var(--bp-focus);outline-offset:-4px}
.bp-tools button:disabled{color:#666F7B;cursor:default;background:none}
.bp-tools svg{display:block;width:20px;height:20px}
.bp-auto-stop{position:relative;flex:none;-webkit-app-region:no-drag}
.bp-tools .bp-auto-stop-trigger[data-state=armed]{color:#7fc8a5}
.bp-tools .bp-auto-stop-trigger:is([data-state=stopping],[data-state=stopped]){color:#e2ad61}
.bp-auto-stop-panel{position:absolute;top:42px;right:0;width:min(302px,calc(100vw - 20px));box-sizing:border-box;padding:14px 16px;background:var(--bp-surface);color:var(--bp-ink);border:1px solid var(--bp-line);box-shadow:var(--bp-shadow-menu);font:12px/1.5 var(--bp-font-ui)}
.bp-auto-stop-panel header,.bp-auto-stop-panel footer{display:flex;align-items:center;justify-content:space-between;gap:10px}
.bp-auto-stop-panel header strong{font-size:14px}
.bp-auto-stop-panel p,.bp-auto-stop-panel header span{color:var(--bp-secondary)}
.bp-auto-stop-panel p{margin:8px 0}
.bp-auto-stop-panel label{display:grid;grid-template-columns:minmax(0,1fr) 88px 24px;align-items:center;gap:8px;margin:9px 0}
.bp-auto-stop-panel input{width:100%;box-sizing:border-box;padding:5px 8px;color:var(--bp-ink);background:var(--bp-surface);border:1px solid var(--bp-control);font:12px var(--bp-font-mono)}
.bp-tools .bp-auto-stop-panel button{width:auto;height:30px;padding:0 9px;color:var(--bp-ink);border:1px solid var(--bp-control);font:12px var(--bp-font-ui)}
.bp-tools .bp-auto-stop-panel button:not(:disabled):hover{background:var(--bp-hover)}
.bp-tools .bp-auto-stop-panel button[type=submit]:not(:disabled){color:#fff;background:#252b33;border-color:#252b33}
.bp-tools .bp-auto-stop-panel button:disabled{color:var(--bp-muted)}
.bp-auto-stop-panel .bp-auto-stop-error{color:#9d3a2c}
@media(max-width:980px){.bp-auto-stop{position:static}.bp-auto-stop-panel{right:8px}.bp-tools .bp-auto-stop-panel button{width:auto}}
.bp-win{position:absolute;z-index:25;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base,var(--bp-surface));border:1px solid var(--bp-line);box-shadow:var(--bp-shadow-window);min-width:0;min-height:0}
.bp-win,.bp-right{box-sizing:border-box;transition:left .18s ease-out,top .18s ease-out}
.bp-frame [data-dragging]{transition:none}
.bp-frame [data-dragging=move]{z-index:37!important;box-shadow:0 16px 48px rgba(24,32,44,.12),0 2px 6px rgba(24,32,44,.05)}
.bp-frame[data-dragging] iframe{pointer-events:none}
.bp-frame[data-dragging=move],.bp-frame[data-dragging=move] *{cursor:move!important}
.bp-frame [data-bp-handle]{cursor:move;-webkit-app-region:no-drag}
.bp-ghost{position:absolute;z-index:36;border:1px dashed var(--bp-control);background:rgba(29,35,42,.035);pointer-events:none;transition:left .12s ease-out,top .12s ease-out,width .12s ease-out,height .12s ease-out}
.bp-grip{position:absolute;z-index:80}
.bp-grip-w{top:0;bottom:0;width:9px;cursor:col-resize}
[data-side=l]>.bp-grip-w{right:-5px}
[data-side=r]>.bp-grip-w{left:-5px}
.bp-grip-h{left:0;right:0;height:9px;cursor:row-resize}
[data-v=t]>.bp-grip-h{bottom:-5px}
[data-v=b]>.bp-grip-h{top:-5px}
.bp-grip-w:hover,.bp-grip-w[data-on]{background:linear-gradient(90deg,transparent 4px,var(--bp-ink) 4px,var(--bp-ink) 5px,transparent 5px)}
.bp-grip-h:hover,.bp-grip-h[data-on]{background:linear-gradient(180deg,transparent 4px,var(--bp-ink) 4px,var(--bp-ink) 5px,transparent 5px)}
.bp-win-head{flex:none;height:30px;display:flex;align-items:stretch;border-bottom:1px solid var(--bp-line);background:var(--bp-surface)}
.bp-win-tab{padding:0 12px;font:500 12px/30px var(--bp-font-ui);letter-spacing:0;color:var(--bp-secondary);background:transparent;border:0;border-right:1px solid var(--bp-line);cursor:pointer}
.bp-win-tab[data-on]{color:var(--bp-ink);background:var(--bp-surface);box-shadow:inset 0 -2px 0 var(--bp-ink)}
.bp-win-x{margin-left:auto;width:30px;border:0;border-left:1px solid var(--bp-line);background:transparent;cursor:pointer;font:14px/30px ui-monospace,monospace}
.bp-win-body{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.bp-win-body[hidden],.bp-win[hidden]{display:none}
.toast{position:fixed;right:14px;bottom:14px;z-index:60;background:var(--bp-ink);color:var(--bp-surface);font:12px/18px system-ui;padding:8px 14px;max-width:420px}
.bp-left{--bp-shadow-card:0 2px 6px rgba(18,26,38,.10),0 14px 36px rgba(18,26,38,.13),0 32px 80px rgba(18,26,38,.10);--bp-shadow-card-lifted:0 4px 12px rgba(18,26,38,.10),0 24px 56px rgba(18,26,38,.16),0 48px 104px rgba(18,26,38,.12);position:absolute;box-sizing:border-box;transition:left .54s cubic-bezier(.22,1,.36,1),top .54s cubic-bezier(.22,1,.36,1),width .54s cubic-bezier(.22,1,.36,1),height .54s cubic-bezier(.22,1,.36,1),margin-left .54s cubic-bezier(.22,1,.36,1)}
/* 主阅读卡片用分层阴影表达离纸高度；阴影留在窗壳，内容裁切与直角几何沿原件。 */
.bp-left-panel{inset:0;width:100%;height:100%;display:block;overflow:clip;border-color:rgba(29,35,42,.18);box-shadow:var(--bp-shadow-card);transition:box-shadow .54s cubic-bezier(.22,1,.36,1)}
.bp-frame .bp-left[data-dragging=move]{box-shadow:none}
.bp-left[data-open][data-dragging=move]>.bp-left-panel{box-shadow:var(--bp-shadow-card-lifted);transition-duration:.18s}
.bp-left[data-side=l]>.bp-grip-w{right:0}
.bp-left[data-side=r]>.bp-grip-w{left:0}
.bp-left[data-v=t]>.bp-grip-h{bottom:0}
.bp-left[data-v=b]>.bp-grip-h{top:0}
.bp-left-content{position:absolute;left:0;top:0;width:var(--bp-window-width);height:var(--bp-window-height);display:flex;transform-origin:0 0;transition:transform .54s cubic-bezier(.22,1,.36,1),opacity .24s ease-out;opacity:1;transform:scale(1)}
.bp-left[data-side=r] .bp-left-content{left:auto;right:0;flex-direction:row-reverse;transform-origin:100% 0}
.bp-left:not([data-open]) .bp-left-panel{box-shadow:var(--bp-shadow-menu)}
.bp-left:not([data-open]) .bp-left-content{transform:scale(.88);opacity:0;pointer-events:none;transition:transform .54s cubic-bezier(.22,1,.36,1),opacity .16s ease-out}
.bp-left[data-open] .bp-left-content{transition-delay:0s,.10s}
.bp-logo-space{flex:none;height:48px;border-bottom:1px solid var(--bp-ink)}
.bp-logo-toggle{position:absolute;left:0;top:0;z-index:5;box-sizing:border-box;width:48px;height:48px;padding:0;border:0;background:var(--bp-ink);color:var(--bp-surface);cursor:grab;touch-action:none;display:block}
.bp-left[data-dragging=move] .bp-logo-toggle{cursor:grabbing}
.bp-left[data-side=r] .bp-logo-toggle{left:auto;right:0}
.bp-logo-toggle svg{display:block;width:48px;height:48px;transform:scale(.92);transition:transform .54s cubic-bezier(.22,1,.36,1)}
.bp-left:not([data-open]) .bp-logo-toggle svg{transform:scale(1)}
.bp-logo-toggle:focus-visible{outline:2px solid var(--bp-focus);outline-offset:-5px}
@media(prefers-reduced-motion:reduce){.bp-left,.bp-left-panel,.bp-left-content,.bp-logo-toggle svg,.bp-frame button{transition:none!important}}
.bp-rail{flex:none;width:48px;display:flex;flex-direction:column;align-items:stretch;border-right:1px solid var(--bp-line);background:var(--bp-soft)}
.bp-left[data-side=r] .bp-rail{border-right:0;border-left:1px solid var(--bp-line)}
.bp-rail button{height:46px;border:0;border-bottom:1px solid transparent;background:transparent;color:var(--bp-secondary);display:flex;align-items:center;justify-content:center;cursor:pointer;position:relative}
.bp-rail button:hover{color:var(--bp-ink);background:var(--bp-hover)}
.bp-rail button[data-on]{color:var(--bp-ink);background:var(--bp-selected)}
.bp-rail button svg{width:22px;height:22px;display:block}
.bp-rail .bp-rail-wordmark{font:700 13px/1 var(--bp-font-mono,monospace);letter-spacing:.04em}
.bp-rail button[data-group-start]::before{content:"";position:absolute;top:0;left:10px;right:10px;border-top:1px solid var(--bp-line);pointer-events:none}
.bp-rail .bp-rail-gap{flex:1;border-bottom:1px solid var(--bp-line)}
.bp-rail-tip{position:fixed;z-index:2147483000;pointer-events:none;padding:4px 9px;background:var(--bp-ink,#171717);color:var(--bp-surface,#fff);font:12px/18px var(--bp-font-ui,system-ui);white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.18)}
.bp-rail-tip[hidden]{display:none}
.bp-rail button.bp-rail-end{border-bottom:0;border-top:1px solid var(--bp-line)}
.bp-pane{flex:1;min-width:0;display:flex;flex-direction:column}
.bp-home-system{display:contents}
.bp-frame:has(.bpc-home[data-adding])>.bp-home-system>.bp-left:not([data-open]){display:none}
.bp-home-system>.bp-left[data-home-config]>.bp-left-panel{box-sizing:border-box;border-radius:0;box-shadow:none}
.bp-home-system[hidden]{display:none!important}
.bp-sys-title{grid-column:1;font:600 13px/20px var(--bp-font-ui);color:var(--bp-ink)}
.bp-pane-head{box-sizing:border-box;position:relative;flex:none;height:50px;display:grid;grid-template-columns:minmax(140px,1fr) minmax(0,max-content);column-gap:12px;align-items:center;padding:0 14px;border-bottom:1px solid var(--bp-line);background:var(--bp-surface)}
/* 节点铭牌保留编号，长名称收缩。 */
.bp-node-plate{grid-column:1;grid-row:1;display:flex;align-items:center;width:max-content;max-width:min(260px,100%);min-width:0;height:28px;padding:0 8px;box-sizing:border-box;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;background:#595F68;color:#FFFFFF;justify-self:start}
.bp-frame .bp-node-plate{cursor:grab}
.bp-node-plate> :not(:first-child){border-left:1px solid rgba(255,255,255,.24);padding-left:8px;margin-left:8px}
.bp-node-plate i{flex:none;max-width:48px;overflow:hidden;text-overflow:ellipsis;font:600 11px/14px var(--bp-font-mono);font-style:normal}
.bp-node-plate em{flex:none;max-width:64px;overflow:hidden;text-overflow:ellipsis;font:11px/14px var(--bp-font-mono);font-style:normal;color:#D7DCE2;text-transform:uppercase}
.bp-node-plate em[data-kind]{max-width:96px;color:#FFFFFF;font-weight:600}
.bp-node-plate b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 11px/16px var(--bp-font-ui)}
.bp-node-plate[data-empty]{color:var(--bp-muted);background:var(--bp-soft)}
.bp-node-plate>.bp-node-edit,.bp-node-rename button{box-sizing:border-box;height:24px;background:transparent;color:inherit;cursor:pointer;-webkit-app-region:no-drag}
.bp-node-plate>.bp-node-edit{display:flex;min-width:0;align-items:center;gap:6px;padding-inline-end:3px;border-width:0 0 0 1px}
.bp-frame .bp-node-plate>.bp-node-edit>b:first-child{margin:0;padding:0;border:0}
.bp-node-edit svg{flex:none}
.bp-node-plate>.bp-node-edit:is(:hover,:focus-visible),.bp-node-rename button:is(:hover,:focus-visible):not(:disabled){background:color-mix(in srgb,currentColor 14%,transparent)}
.bp-node-plate:has(.bp-node-rename){width:min(280px,100%);max-width:100%;overflow:visible;touch-action:auto}
.bp-node-rename{flex:1;min-width:0;display:flex;align-items:center;gap:2px;font:600 12px/20px var(--bp-font-ui)}
.bp-node-rename input{box-sizing:border-box;flex:1;min-width:0;height:24px;padding:0 6px;border:1px solid var(--bp-control);background:var(--bp-surface);color:var(--bp-ink);font:inherit;cursor:text;user-select:text;-webkit-user-select:text;-webkit-app-region:no-drag}
.bp-node-rename button{flex:none;display:grid;place-items:center;width:24px;padding:0;border:0;font:16px/1 var(--bp-font-ui)}
.bp-node-rename button:disabled{opacity:.45;cursor:default}
.bp-node-rename-error{box-sizing:border-box;position:absolute;z-index:2;top:calc(100% + 4px);left:14px;right:14px;width:max-content;max-width:calc(100% - 28px);margin:0;padding:4px 8px;border:1px solid var(--bp-control);background:var(--bp-surface);color:var(--bp-ink);overflow-wrap:anywhere}
/* 原生统计与节点铭牌同一行；窄窗保留完整读数，通过横向滚动和键盘聚焦可达。 */
.bp-head-stats{grid-column:2;grid-row:1;justify-self:end;min-width:0;width:max-content;max-width:100%;height:20px;display:flex;align-items:center;gap:10px;padding:0;color:var(--bp-muted);overflow-x:auto;overflow-y:hidden;scrollbar-width:none;-webkit-app-region:no-drag}
.bp-head-stats::-webkit-scrollbar{display:none}
.bp-head-stats:empty{display:none}
.bp-head-stats [data-composer-stat]{flex:none;display:inline-flex;align-items:center;font:11px/20px var(--bp-font-mono)}
.bp-head-stats [data-composer-stat]+[data-composer-stat]::before{content:"";flex:none;width:1px;height:10px;margin-right:8px;background:var(--bp-line)}
.bp-head-stats [data-composer-stat]>button{max-width:100%;min-width:0}
.bp-head-stats [data-composer-stat] [class*="_label"]{display:block}
.bp-head-stats [data-composer-stat] svg{display:none}
.bp-head-stats [data-composer-stat] :is(button,span){font:inherit;white-space:nowrap}
.bp-head-stats [data-composer-stat] button{padding:0 2px;min-height:20px;height:20px;color:inherit}
.bp-left [data-conversation-tabs]{display:none!important}
/* 旧 Blueprint 的连续正文、灰带索引、独立轮尾；数据和交互继续用 dsh。 */
.bp-left{--dsh-content-font-size:14px;--dsh-content-font-delta:0px}
.bp-chat-body{overflow:visible;background:var(--bp-surface);--paper:var(--bp-surface);--surface:var(--bp-surface);--frame:var(--bp-soft);--section:var(--bp-line);--chip:var(--bp-soft);--hairline:var(--bp-line);--line-strong:var(--bp-control);--ink:var(--bp-ink);--ink-2:var(--bp-secondary);--ink-3:var(--bp-muted);--bad-solid:var(--bp-ink);--bad-solid-ink:var(--bp-surface);--font-mach:var(--bp-font-mono);--font-text:var(--bp-font-ui);--base:24px;--blk:12px}
.bp-chat-body [data-phase]{overflow:visible!important}
/* 窗头不再呈现原生的打开、下拉与更多三个入口；其余会话组件保持挂载。
   11-23 真跑：不能 display:none——dsh 0.2.2 的页签条在窗头里，按自己的宽度决定露几个页签（每个算 120），宽度是 0 就只露「对话」，
   「轨迹」收进更多菜单，左窗钟表点了切不过去。所以只是看不见、不占高度，宽度照旧，页签按钮都在，ConversationPane 点得到。 */
.bp-chat-body header[data-window-drag]{position:absolute!important;left:0;right:0;top:0;height:0!important;min-height:0!important;overflow:hidden!important;visibility:hidden;pointer-events:none;padding:0!important;margin:0!important;border:0!important}
.bp-chat-body [class*="_root"]:has(>div>header[data-window-drag]){background:var(--bp-surface)}
.bp-chat-body [data-phase]>*{background:transparent}
.bp-chat-body [data-phase=hero] [data-conversation-scroll]{justify-content:flex-start}
.bp-chat-body [data-phase=hero] [data-composer-seat]{margin-top:auto}
/* 阅读留白固定，回看历史与跟随底部使用同一宽度。 */
.bp-chat-body div:has(>[data-chat-flow]):has(>[data-chat-turn-spacer]){padding-left:14px;padding-right:14px}
/* 快速到底与输入框操作共用浅灰方钮，保留原生位置、显隐与滚动。 */
.bp-chat-body button[class*="_toBottom"]{--bp-to-bottom-icon:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 4v12m-4-4 4 4 4-4M5 20h14' fill='none' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");box-sizing:border-box;flex:none;width:30px;height:30px;min-width:30px;min-height:30px;margin-top:-30px;padding:0;border:1px solid var(--bp-line);border-radius:0;box-shadow:none;background:var(--bp-soft);color:var(--bp-secondary);display:flex;align-items:center;justify-content:center}
.bp-chat-body button[class*="_toBottom"]>svg{display:none}
.bp-chat-body button[class*="_toBottom"]::before{content:"";display:block;flex:none;width:16px;height:16px;background:currentColor;-webkit-mask:var(--bp-to-bottom-icon) center/contain no-repeat;mask:var(--bp-to-bottom-icon) center/contain no-repeat}
.bp-chat-body button[class*="_toBottom"]:hover{background:var(--bp-hover);border-color:var(--bp-control);color:var(--bp-ink)}
.bp-chat-body button[class*="_toBottom"]:active{background:var(--bp-selected)}
.bp-chat-body [data-chat-flow]{--dsh-chat-flow-gap:12px}
.bp-chat-body [data-chat-flow-key][data-bp-seen]{content-visibility:auto;contain-intrinsic-size:auto var(--bp-seen-h,80px)}
.bp-chat-body [data-chat-flow-kind=turn-trigger]{margin-top:12px!important}
.bp-chat-body [data-chat-flow-kind=turn-process]{display:none}
.bp-chat-body [data-chat-flow-kind=turn-tail]{margin-top:4px!important;margin-bottom:12px}
.bp-chat-body section[data-turn-trigger]{border:0;background:none}
.bp-chat-body section[data-turn-trigger]>button{padding:2px 0;gap:8px;color:var(--bp-muted)}
.bp-chat-body section[data-turn-trigger]>button>span:nth-child(2){flex:1;min-width:0;font:12px/24px var(--bp-font-ui);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--bp-secondary)}
.bp-chat-body section[data-turn-trigger]>button>time{font:11px ui-monospace,Menlo,"Cascadia Mono",Consolas,monospace}
.bp-chat-body section[data-turn-trigger]>div{padding:0 0 8px 22px}
/* 灰底只属于工具压缩条，过程容器与下方结果保持白色阅读面。 */
.bp-chat-body [data-step-process]{background:none;border-radius:0}
.bp-chat-body [data-step-process]>div:first-child>button{width:100%;max-width:100%;padding:4px 8px;gap:0;min-height:32px;border-radius:2px;background:var(--bp-soft);font:11px/24px var(--font-mach)}
.bp-chat-body [data-step-process]>div:first-child>button>span:first-child{width:16px;height:24px;font:11px/24px var(--font-mach);color:var(--bp-muted)}
.bp-chat-body [data-step-process]>div:first-child>button>span:first-child>*{display:none}
.bp-chat-body [data-step-process]>div:first-child>button>span:first-child::before{content:"+"}
.bp-chat-body [data-step-process]>div:first-child>button[aria-expanded=true]>span:first-child::before{content:"−"}
.bp-chat-body [data-step-process-body]{max-height:none;overflow:visible;mask-image:none;padding:0 8px 0 24px;scrollbar-gutter:auto}
.bp-chat-body [data-step-process-content]{--dsh-chat-flow-gap:0px}
.bp-process-index{display:flex;align-items:center;flex-wrap:wrap;color:var(--bp-secondary)}
.bp-process-index .dot{width:2px;height:2px;margin:0 8px;background:var(--bp-control)}
.bp-process-index .hot{color:var(--bp-ink)}
.bp-process-index .gbad{margin-left:10px;padding:0 6px;background:var(--bp-ink);color:var(--bp-surface)}
/* 过程组的文件结果：轻量文件行，操作含义与打开入口一起可见。 */
.bp-process-results{min-width:0}
.bp-process-files{display:flex;flex-direction:column;min-width:0;margin:4px 8px 8px 24px}
.bp-process-file{box-sizing:border-box;display:flex;align-items:center;gap:8px;width:100%;min-width:0;min-height:30px;margin:0;padding:5px 6px;border:0;border-radius:0;background:transparent;color:var(--bp-ink);text-align:left;font:12px/20px var(--bp-font-ui);cursor:pointer;appearance:none}
.bp-process-file+.bp-process-file{border-top:1px solid var(--bp-line)}
.bp-process-file-icon{flex:none;width:14px;height:14px;color:var(--bp-muted)}
.bp-process-file-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:500 12px/20px var(--bp-font-mono)}
.bp-process-file-action{flex:none;color:var(--bp-muted);font:11px/18px var(--bp-font-ui);white-space:nowrap}
.bp-process-file-open{flex:none;color:var(--bp-muted);font:13px/18px var(--bp-font-ui)}
.bp-process-file:hover{background:var(--bp-soft)}
.bp-process-file:hover :is(.bp-process-file-icon,.bp-process-file-open){color:var(--bp-ink)}
.bp-process-file:active{background:var(--bp-selected)}
.bp-process-file:focus-visible{outline:2px solid var(--bp-focus);outline-offset:-2px}
.bp-process-file.is-gone{cursor:default}
.bp-process-file.is-gone :is(.bp-process-file-name,.bp-process-file-icon,.bp-process-file-open){color:var(--bp-muted);opacity:.55}
.bp-process-file.is-gone:hover{background:transparent}
.bp-process-file.is-gone:hover :is(.bp-process-file-icon,.bp-process-file-open){color:var(--bp-muted)}
.bp-process-file.is-gone:active{background:transparent}
.bp-handoff{margin:0 8px 4px 24px;font:11px/20px var(--font-mach);color:var(--bp-ink)}
.bp-handoff summary{display:flex;gap:8px;cursor:pointer;list-style:none}
.bp-handoff summary>span:last-child{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
.bp-handoff .k{color:var(--bp-muted);flex:none}
.bp-handoff summary::before{content:"+";color:var(--bp-muted)}
.bp-handoff[open] summary::before{content:"−"}
.bp-handoff-text{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/22px var(--font-text);padding:8px 0}
.bp-ask{margin:4px 8px 8px 24px;padding:4px 0 4px 12px;border-left:3px solid var(--st-ask-rail);color:var(--bp-ink);overflow-wrap:anywhere}
.bp-ask-label{display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:2px 6px;background:var(--st-ask-paper);color:var(--st-ask-ink);font:600 11px/16px var(--bp-font-ui)}
.bp-ask-label svg{display:block;flex:none;width:12px;height:12px}
/* 正文在问、还没人回（11-07 用户选 C）：和图纸卡片同一套，左边 ▌ 那格换成 20px 实色金条带 ?，这一段铺金纸；回了退回原样。 */
.bp-chat-body [data-chat-flow-kind=assistant-step]:has(.bp-asking){gap:12px;padding:0 12px 12px 0;background:var(--st-wait-paper)}
.bp-chat-body [data-chat-flow-kind=assistant-step]:has(.bp-asking)::before{content:"?";flex:0 0 20px;background:var(--st-wait-rail);color:var(--st-wait-ink);font:700 12px/34px var(--bp-font-mono)}
.bp-asking-label{display:block;padding:8px 0 2px;color:var(--st-wait-ink);font:600 12px/18px var(--bp-font-ui)}
.bp-asked{display:block;color:var(--bp-muted);font:11px/18px var(--bp-font-mono)}
.bp-ask-text{margin-top:4px;font:500 13px/22px var(--font-text);white-space:pre-wrap}
.bp-handoff-notice{margin:10px 8px 12px;padding:12px 14px;border:1px solid var(--bp-line);border-left:3px solid var(--bp-ink);background:var(--bp-surface);color:var(--bp-ink)}
.bp-handoff-notice-row{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.bp-handoff-notice-title{font:500 13px/1.6 var(--bp-font-ui);overflow-wrap:anywhere}
.bp-handoff-notice .bp-handed-to{flex:none;margin:0;padding:5px 9px;border:1px solid var(--bp-control);border-radius:0;background:var(--bp-surface);color:var(--bp-ink);font:12px/20px var(--bp-font-ui);cursor:pointer;white-space:nowrap}
.bp-handoff-notice .bp-handed-to:hover{background:var(--bp-hover)}.bp-handoff-notice .bp-handed-to:disabled{opacity:.55;cursor:wait}.bp-handoff-notice .bp-handed-to:focus-visible{outline:2px solid var(--bp-focus);outline-offset:2px}
.bp-handoff-notice-error{margin:8px 0 0;color:#9b4037;font:12px/1.6 var(--bp-font-ui);overflow-wrap:anywhere}
.bp-file-error{padding:4px 8px 8px 24px;font:12px/20px var(--font-text)}
/* 阶段分界线：左侧小黑签贴齐浅灰线，列间距外再各留 2px。 */
.bp-phase-line{display:flex;align-items:flex-end;gap:8px;box-sizing:border-box;min-height:20px;margin:2px 0;border-bottom:1px solid var(--bp-line)}
.bp-phase-line>span:first-child{flex:none;padding:0 6px;background:var(--bp-ink);color:var(--bp-surface);font:11px/17px var(--bp-font-mono)}
.bp-phase-line>.bp-phase-note{flex:1;min-width:0;padding:3px 0 1px;color:var(--bp-secondary);font:12px/17px var(--bp-font-ui);overflow-wrap:anywhere}
/* 节点身份那一行：对话开头第一块，跟着对话滚（流 147）。 */
.bp-node-ident{margin:0 0 10px;padding:8px 10px;background:var(--bp-soft);color:var(--bp-secondary);font:12px/18px var(--bp-font-ui);overflow-wrap:anywhere}
.bp-dispatch-divider{margin:20px 0 16px;text-align:center;color:var(--bp-ink);overflow-wrap:anywhere}
.bp-dispatch-heading{display:flex;align-items:center;gap:12px}
.bp-dispatch-heading::before,.bp-dispatch-heading::after{content:"";flex:1;height:1px;background:var(--bp-control)}
.bp-dispatch-heading strong{font:650 15px/22px var(--bp-font-ui)}
.bp-dispatch-recipient{margin:6px 12px 0;font:550 13px/20px var(--bp-font-ui)}
.bp-dispatch-guide{margin:3px 12px 0;color:var(--bp-secondary);font:12px/19px var(--bp-font-ui)}
.bp-chat-body [data-chat-flow-kind=assistant-step]:not([data-chat-group-part=reasoning]){display:flex;gap:6px}
.bp-chat-body [data-chat-flow-kind=assistant-step]:not([data-chat-group-part=reasoning])::before{content:"▌";flex:0 0 16px;text-align:center;color:var(--bp-muted);font:11px/24px var(--font-mach)}
.bp-chat-body [data-chat-flow-kind=assistant-step]>[data-slot]{min-width:0;flex:1}
.bp-chat-body [data-chat-flow-kind=assistant-step] [class*="_markdown"]{font:14px/24px var(--font-text)}
.bp-chat-body [data-turn-tail]{position:relative;min-height:0;gap:6px;flex-flow:row wrap;align-items:center}
.bp-chat-body [data-turn-tail]>[class*="_actions"]{margin:0;opacity:1!important;visibility:visible!important;order:2;gap:6px}
.bp-chat-body [data-turn-tail]>[class*="_actions"] button{height:22px;padding-top:2px;padding-bottom:2px}
/* 轮尾改动卡（11-14 用户选 C「折成一行」）：独占轮尾一行，直角细框，平时只留 26px 标题行；文件行 22px 等宽。
   点标题照旧在右侧开逐文件对比，悬停预览不变。图标与增删数不带色相：绿、红在系统里是运行、停止的状态色。 */
.bp-chat-body [data-turn-tail] [data-changed-files]{width:100%;min-width:0;box-sizing:border-box;margin-top:0;border:1px solid var(--bp-line);border-radius:0;--changes-fill:var(--bp-soft);--changes-hover:var(--bp-hover);--dsh-file-type-icon-color:var(--bp-muted)}
.bp-chat-body [data-changed-files] [class$="_header"]{height:26px;padding:0 10px;gap:8px}
.bp-chat-body [data-changed-files] [class$="_tile"]{width:14px;height:14px;border:0;border-radius:0;background:none}
.bp-chat-body [data-changed-files] [class$="_tile"] svg{width:14px;height:14px;filter:grayscale(1)}
.bp-chat-body [data-changed-files] [class$="_titles"]{flex-direction:row;align-items:center;gap:12px}
.bp-chat-body [data-changed-files] [class$="_title"]{flex:1;font:500 12px/18px var(--bp-font-ui)}
.bp-chat-body [data-changed-files] [class$="_stat"]{flex:none;font:11px/18px var(--bp-font-mono);color:var(--bp-muted)}
.bp-chat-body [data-changed-files] :is([class$="_added"],[class$="_deleted"]){color:var(--bp-muted)}
.bp-chat-body [data-changed-files] [class$="_list"]{border-top:1px solid var(--bp-line)}
.bp-chat-body [data-changed-files] :is([class$="_row"],[class$="_toggle"]){min-height:22px;padding:2px 10px 2px 32px;gap:12px;font:11px/18px var(--bp-font-mono);color:var(--bp-muted)}
.bp-chat-body [data-changed-files] [class$="_toggle"]{font-family:var(--bp-font-ui)}
.bp-chat-body [data-changed-files] :is([class$="_row"],[class$="_toggle"]):hover{background:var(--bp-soft)}
.bp-chat-body [data-changed-files] [class$="_path"]{font:11px/18px var(--bp-font-mono);color:var(--bp-secondary)}
.bp-chat-body [data-changed-files] [class$="_row"]:hover [class$="_path"]{color:var(--bp-ink)}
/* +／− 与过程条同一个开合记号：只在多文件卡排在轮尾第一块时出现，压在它标题左端、替掉图标；
   单个文件、或前面还有别的卡时不折，照原样全开。开合只认这颗按钮的 aria-expanded。 */
.bp-files-fold{display:none;position:absolute;left:1px;top:1px;z-index:1;width:30px;height:26px;margin:0;padding:0;border:0;border-radius:0;background:transparent;color:var(--bp-muted);font:11px/26px var(--bp-font-mono);cursor:pointer}
.bp-files-fold::before{content:"+"}
.bp-files-fold[aria-expanded=true]::before{content:"−"}
.bp-files-fold:hover{color:var(--bp-ink);background:var(--bp-hover)}
.bp-files-fold:focus-visible{outline:2px solid var(--bp-focus);outline-offset:-2px}
.bp-chat-body [data-turn-tail]:has(>[data-slot="conversation.chat.turnTail"]>[data-changed-files]:first-child:not([data-single]))>.bp-files-fold{display:block}
.bp-chat-body [data-turn-tail]>[data-slot="conversation.chat.turnTail"]>[data-changed-files]:first-child:not([data-single]) [class$="_tile"]{visibility:hidden}
.bp-chat-body [data-turn-tail]:has(>.bp-files-fold[aria-expanded=false])>[data-slot="conversation.chat.turnTail"]>[data-changed-files]:first-child:not([data-single]) :is([class$="_list"],[class$="_toggle"]){display:none}
.bp-turn-reading{order:3;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:11px/20px var(--font-mach);color:var(--bp-muted)}
.bp-chat-body [data-turn-tail] button:is([aria-label="复制"],[aria-label="已复制"],[aria-label="在新对话中分支"],[aria-label="Copy"],[aria-label="Copied"],[aria-label="Branch into a new conversation"]){width:auto;flex:none;padding:2px 8px;white-space:nowrap;min-height:26px;font:12px/20px var(--bp-font-ui);border:1px solid transparent;background:transparent}
.bp-chat-body [data-turn-tail] button[aria-label="复制"]::after{content:"复制"}
.bp-chat-body [data-turn-tail] button[aria-label="已复制"]::after{content:"已复制"}
.bp-chat-body [data-turn-tail] button[aria-label="在新对话中分支"]::after{content:"分叉"}
/* 英文界面下 dsh 换成英文的无障碍名，按英文名配同样的文字按钮。 */
.bp-chat-body [data-turn-tail] button[aria-label="Copy"]::after{content:"Copy"}
.bp-chat-body [data-turn-tail] button[aria-label="Copied"]::after{content:"Copied"}
.bp-chat-body [data-turn-tail] button[aria-label="Branch into a new conversation"]::after{content:"Branch"}
.bp-chat-body [data-turn-tail] button:is([aria-label="复制"],[aria-label="已复制"],[aria-label="在新对话中分支"],[aria-label="Copy"],[aria-label="Copied"],[aria-label="Branch into a new conversation"]) svg{display:none}
.bp-chat-body [data-turn-tail] [data-slot="conversation.chat.assistant-actions"]{display:none!important}
.bp-chat-body [data-turn-tail] [class*="_endInfo"]{font:11px/20px var(--font-mach);gap:6px;margin-left:0}
.bp-chat-body [data-turn-tail] [class*="_endInfo"] :is(button,span){font:inherit}
.bp-chat-body [data-turn-tail] [class*="_endInfo"] svg{display:none}
.bp-chat-body [data-chat-flow] [class*="_markdown"]>*{margin-top:0;margin-bottom:16px}
.bp-chat-body [data-chat-flow] [class*="_markdown"]>*:last-child{margin-bottom:0}
.bp-chat-body [data-chat-flow] [class*="_markdown"] li+li{margin-top:4px}
.bp-chat-body [data-chat-flow-kind=user] [class*="_bubble"]{background:none;border-right:2px solid var(--bp-control);padding-right:14px}
.bp-chat-body [data-composer-seat]{padding:8px 0 0;background:var(--bp-surface);--dsh-composer-side-clearance:16px;--dsh-composer-card-max-width:none}
/* 输入框的位置和大小（11-26 用户：「新的输入框的位置大小比例更好……二者结合一下」）：普通节点和 Codex、Claude Code 节点同一套——离左右 16、离底 12，框占满宽。 */
.bp-chat-body [data-composer-seat] :has(>[data-composer-card]){padding:0 16px 12px}
.bp-chat-body [data-composer-seat] [data-composer-card]{max-width:none}
.bp-chat-body[data-node-stopped] [data-composer-card]{display:none}
.bp-chat-body .bp-stopped-note{flex:none;margin:0;padding:10px 12px;border-top:1px solid var(--bp-line);background:var(--bp-surface);color:var(--bp-secondary);font:12px/18px var(--bp-font-ui,-apple-system,system-ui,"Segoe UI","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif)}
.bp-chat-body [data-composer-card]{background:var(--bp-surface);border:1px solid var(--bp-control);border-radius:4px;box-shadow:0 2px 10px rgba(24,32,44,.035)}
.bp-chat-body [data-composer-card]:focus-within{border-color:var(--bp-muted);box-shadow:0 2px 12px rgba(24,32,44,.055)}
/* 浅灰方钮：只处理原生停止图标的主按钮，发送、快捷键与停止逻辑仍由 dsh 管。 */
.bp-chat-body [data-composer-card] button[class*="_primary"]:has(>svg>rect){width:30px;height:30px;background:var(--bp-soft);color:var(--bp-muted);transform:none}
.bp-chat-body [data-composer-card] button[class*="_primary"]:has(>svg>rect):hover:not(:disabled){background:var(--bp-hover);color:var(--bp-ink)}
.bp-chat-body [data-composer-card] button[class*="_primary"]:has(>svg>rect)>svg{width:16px;height:16px}
.bp-chat-body [data-composer-card] button[class*="_primary"]>svg>rect{x:4px;y:4px;width:8px;height:8px;rx:0}
.bp-chat-body [data-composer-context]{display:inline-flex;align-items:center;flex:none;color:var(--bp-secondary);font:11px/20px var(--bp-font-mono)}
.bp-chat-body [data-composer-context] button{display:inline-flex;align-items:center;gap:6px;min-height:28px;padding:2px 6px;color:inherit;font:inherit;white-space:nowrap}
.bp-chat-body [data-composer-context] button:disabled{background:transparent;cursor:default}
.bp-chat-body [data-composer-context] svg{display:block;flex:none;width:14px;height:14px}
.bp-chat-body [data-composer-dock]:empty{display:none}
.bp-chat-body [data-composer-dock]:not(:has([data-composer-stat])){padding-top:0}
/* 11-26：dsh 0.2.2（真 app）给卡下面这条 dock 定了最少 22px 高、上边 4px（.root:not(.hero)>.dock，比这条权重高），普通节点的框因此被顶高一截、和外置节点不齐（用户：「本机 agent 的框的位置应该向下到与外置节点的一致位置」）；用 !important 压到 0。 */
.bp-chat-body [data-composer-dock]{height:0!important;min-height:0!important;padding:0!important}
.bp-chat-body [data-composer-dock]>span{display:none}
html:not([data-bp-mode=dsh]) body,html:not([data-bp-mode=dsh]) body[data-ds-dark-theme]{color-scheme:light}
.bp-tab-empty{padding:24px 18px;color:var(--bp-muted);font-size:12px}
.bp-win-head[data-bp-handle] .bp-win-tab{cursor:inherit}
.bp-right{position:absolute;z-index:26;pointer-events:none}
.bp-tool-panels{position:relative;width:100%;height:100%;pointer-events:none;min-width:0;min-height:0}
.bp-tool-panels[data-tool-dragging]{user-select:none;-webkit-user-select:none}
.bp-tool-panels[data-tool-dragging] iframe{pointer-events:none}
.bp-right:has([data-tool-dragging]){z-index:37!important}
.bp-tool-panel{box-sizing:border-box;position:absolute;display:flex;flex-direction:column;min-width:0;min-height:0;background:var(--bp-surface);border:1px solid var(--bp-line);box-shadow:var(--bp-shadow-window);pointer-events:auto}
.bp-tool-panel[hidden],.bp-tool-content[hidden]{display:none}
.bp-tool-panel[data-obscured]{visibility:hidden;pointer-events:none}
.bp-right:has(.bp-tool-panel[data-maximized]){z-index:35!important}
.bp-tool-panel[data-resizing]{transition:none}
.bp-tool-grip{position:absolute;z-index:80;touch-action:none}
.bp-tool-grip[data-edge=n],.bp-tool-grip[data-edge=s]{left:10px;right:10px;height:10px;cursor:ns-resize}
.bp-tool-grip[data-edge=n]{top:-5px}.bp-tool-grip[data-edge=s]{bottom:-5px}
.bp-tool-grip[data-edge=e],.bp-tool-grip[data-edge=w]{top:10px;bottom:10px;width:10px;cursor:ew-resize}
.bp-tool-grip[data-edge=e]{right:-5px}.bp-tool-grip[data-edge=w]{left:-5px}
.bp-tool-grip[data-edge=ne],.bp-tool-grip[data-edge=nw],.bp-tool-grip[data-edge=se],.bp-tool-grip[data-edge=sw]{width:16px;height:16px}
.bp-tool-grip[data-edge=ne],.bp-tool-grip[data-edge=nw]{top:-5px}
.bp-tool-grip[data-edge=se],.bp-tool-grip[data-edge=sw]{bottom:-5px}
.bp-tool-grip[data-edge=ne],.bp-tool-grip[data-edge=se]{right:-5px}
.bp-tool-grip[data-edge=nw],.bp-tool-grip[data-edge=sw]{left:-5px}
.bp-tool-grip[data-edge=ne],.bp-tool-grip[data-edge=sw]{cursor:nesw-resize}
.bp-tool-grip[data-edge=nw],.bp-tool-grip[data-edge=se]{cursor:nwse-resize}
.bp-tool-grip:is([data-edge=n],[data-edge=s]):hover{background:linear-gradient(transparent 4px,var(--bp-control) 4px,var(--bp-control) 5px,transparent 5px)}
.bp-tool-grip:is([data-edge=e],[data-edge=w]):hover{background:linear-gradient(90deg,transparent 4px,var(--bp-control) 4px,var(--bp-control) 5px,transparent 5px)}
.bp-tool-head{box-sizing:border-box;height:40px;flex:none;display:flex;align-items:center;gap:0;padding-right:4px;border-bottom:1px solid var(--bp-line);background:var(--bp-surface);color:var(--bp-ink);cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}
.bp-tool-panel[data-resizing=move] .bp-tool-head{cursor:grabbing}
.bp-tool-head button{height:32px;width:32px;padding:0;flex:none;display:grid;place-items:center;border:0;border-left:1px solid var(--bp-line);background:transparent;color:var(--bp-secondary);cursor:pointer}
.bp-tool-head button:hover{background:var(--bp-line);color:var(--bp-ink)}
.bp-tool-head button:focus-visible{outline:2px solid var(--bp-focus);outline-offset:-4px}
.bp-tool-head button svg{width:16px;height:16px}
.bp-tool-native-title{display:contents}
.bp-tool-content,.bp-tool-native{display:flex;flex:1;flex-direction:column;min-width:0;min-height:0;overflow:hidden}
.bp-tool-native{height:100%}
.bp-tool-content:focus{outline:none}
/* 连续的工程页签：细分隔、实色文字，当前项用浅底和底部短刻线。 */
.bp-tool-tabs{box-sizing:border-box;display:flex;align-items:stretch;flex:1;gap:0;min-width:0;height:100%;padding:0;overflow-x:auto;overflow-y:hidden;overscroll-behavior:contain;scrollbar-width:none}
.bp-tool-tabs::-webkit-scrollbar{display:none}
.bp-tool-page{box-sizing:border-box;position:relative;display:flex;align-items:center;flex:none;min-width:100px;max-width:min(300px,100%);height:100%;border:0;border-right:1px solid var(--bp-line);background:transparent;color:var(--bp-muted)}
.bp-tool-page:not([data-active]):hover{background:var(--bp-workspace);color:var(--bp-ink)}
.bp-tool-tab{box-sizing:border-box;display:block;flex:1;min-width:0;height:100%;padding:0 12px;border:0;background:transparent;color:inherit;font:400 13px/38px var(--bp-font-ui);white-space:nowrap;text-overflow:ellipsis;overflow:hidden;cursor:pointer}
.bp-tool-tab svg{display:inline-block;vertical-align:-2px;flex:none;width:14px;height:14px;margin-right:6px;filter:grayscale(1);opacity:.75}
.bp-tool-tab:focus-visible{outline:2px solid var(--bp-focus);outline-offset:-3px}
.bp-tool-head .bp-tool-page-close{flex:none;width:24px;height:28px;margin-right:4px;padding:0;border:0;background:transparent;color:var(--bp-muted);font:14px/20px var(--bp-font-ui)}
.bp-tool-head .bp-tool-page-close:hover{background:var(--bp-hover);color:var(--bp-ink)}
.bp-tool-page[data-active]{min-width:150px;max-width:min(360px,100%);background:var(--bp-workspace);color:var(--bp-ink)}
.bp-tool-page[data-active]::after{content:"";position:absolute;left:12px;right:12px;bottom:0;height:2px;background:var(--bp-ink);pointer-events:none}
.bp-tool-page[data-active] .bp-tool-tab{font-weight:600}
.bp-tool-page[data-active] .bp-tool-tab svg{opacity:1}
.bp-tool-actions{display:flex;align-items:center;flex:none;gap:0;height:24px;margin-left:4px;padding-left:4px;border-left:1px solid var(--bp-line)}
.bp-tool-actions>button{border-left:0}
.bp-tools button[aria-pressed=true]{background:var(--skin-top-hover,#252B33);color:#F5F7FA;box-shadow:inset 0 -2px #F5F7FA}
.bp-right [data-window-drag]{-webkit-app-region:no-drag}
/* 预览只保留内容；路径、刷新及查看方式所在的整条原生工具栏不呈现。 */
.bp-tool-content [data-textpreview-state]>div:has(>[data-textpreview-path]){display:none}
.bp-settings-dock{box-sizing:border-box;flex:none;width:100%;height:46px;display:flex;align-items:stretch;border-top:1px solid var(--bp-line)}
.bp-left .bp-settings-dock>[class*="_triggerRow"]{box-sizing:border-box;width:100%;height:45px;min-width:0;display:flex;align-items:center;justify-content:center;gap:0;margin:0;padding:0}
.bp-settings-dock button[aria-haspopup]{flex:1;width:100%;height:45px;min-height:45px;display:flex;align-items:center;justify-content:center;margin:0;padding:0;border:0;background:transparent;color:var(--bp-secondary)}
.bp-settings-dock button[aria-haspopup]:hover{background:var(--bp-hover);color:var(--bp-ink)}
.bp-settings-dock button[aria-haspopup][aria-expanded=true]{background:var(--bp-selected);color:var(--bp-ink)}
.bp-settings-dock button[aria-haspopup] svg{display:block;width:22px;height:22px}
.bp-overlay{position:absolute;inset:0;z-index:40;pointer-events:none}
.bp-overlay>*{pointer-events:auto}
.bp-bottom{position:absolute;left:0;right:0;bottom:0;z-index:28}
`;
		{
			const tag = document.getElementById("blueprint-layout/frame.css") ?? document.createElement("style");
			tag.id = "blueprint-layout/frame.css";
			tag.textContent = bpCss;
			if (!tag.isConnected) document.head.appendChild(tag);
		}
		function Printhub提示({ store }) {
            const 项目 = react.useSyncExternalStore(store.subscribe, store.getSnapshot);
            return 项目.some(项 => 项.reviews || 项.replies)
                ? h('i', { className:'bp-market-new', role:'img', 'aria-label':译('新互动') }) : null;
        }
		function BlueprintFrame({ useStore, useSessions, usePanelInfo, useWorkspaceTools, useBlueprintProjects, actions, renderSlot, navigate, openWorkspaceTool, revealWorkspaceTool, refreshBlueprintProjects, loadBlueprintProject, setBlueprintProjectPreference, revealBlueprintProject, readBlueprintProject, renameBlueprintProject, renameBlueprintNode, trashBlueprintProject, saveBlueprintProjectInfo, createBlueprintProject, openBlueprintFolder, openBlueprintTemplateDraft, openBlueprintMasterDraft, stopBlueprintNode, openBlueprintSeatFile, openBlueprintMaterial, prepareBlueprintSeatDraft, openBlueprintAssistant, readBlueprintAssistantHistory, deleteBlueprintAssistantHistory, fillBlueprintAssistantDraft, SessionProvider, modelSettings }) {
			const layoutInfo = useStore((state) => state.layoutInfo);
			use界面语言(react);
			const panelId = usePanelInfo((info) => info.activePanelId);
			const toolState = useWorkspaceTools(value => value);
			const [toolError, setToolError] = react.useState("");
			const frameRef = (0, react.useRef)(null);
			const [size, setSize] = (0, react.useState)(() => ({ W: window.innerWidth, H: window.innerHeight }));
			(0, react.useLayoutEffect)(() => {
				const el = frameRef.current;
				if (el === null) return;
				const measure = () => {
					const { width, height } = el.getBoundingClientRect();
					if (width > 0) actions.setViewportWidth(width);
					if (width > 0 && height > 0) setSize(previous => previous.W === width && previous.H === height ? previous : { W: width, H: height });
				};
				measure();
				const observer = new ResizeObserver(measure);
				observer.observe(el);
				return () => observer.disconnect();
			}, [actions]);
			const { leftTab: 常驻页签, leftOpen, projectOpen, home, node } = useStore((state) => state.blueprint);
            const [加节点设置页, set加节点设置页] = react.useState(null);
            // 段二（11-22 晚）：看板撤了，只有图纸；图纸／看板两枚切换钮也撤了。
            const clearWorkRecord = () => {};
			const setLeftOpen = actions.setBlueprintOpen;
            // 图纸上点开加节点面板时请左窗收起、关了再放回（11-23，canvas 画布.js 发 blueprint-set-left-open）。
            react.useEffect(() => {
                const listener = event => { if (typeof event?.detail?.open === "boolean") setLeftOpen(event.detail.open); };
                if (typeof window.addEventListener !== "function") return;
                window.addEventListener("blueprint-set-left-open", listener);
                return () => window.removeEventListener("blueprint-set-left-open", listener);
            }, [setLeftOpen]);
			const viewport = layoutInfo.viewportWidth;
            const projectSnapshot = useBlueprintProjects(value => value);
            const 图纸分身 = useStore(state => state.blueprint.seat);
            const [seatProject, setSeatProject] = react.useState(null);
            // 队员（11-27）的会话：图上有它，它对话页的输入框就换成走平台的那一份（外部run页.js 登记队员会话）。
            登记队员会话(seatProject?.tree);
            const projects = react.useMemo(() => 项目列表(projectSnapshot.workspaces.items, projectSnapshot.nativeSessions.byId, projectSnapshot.sessions, projectSnapshot.preferences, projectSnapshot.蓝图项目们), [projectSnapshot.workspaces, projectSnapshot.nativeSessions, projectSnapshot.sessions, projectSnapshot.preferences, projectSnapshot.蓝图项目们]);
            const currentSession = useSessions((state) => Object.values(state.byId).find((session) => (session.retainedBy.mainView ?? 0) > 0)?.id);
            // 你在哪个项目由 Blueprint 自己记住，不全靠 dsh 当前对话反推（11-21）：反推一时落空不弹回首页。
            /* 改代码时 dsh 会把插件就地换新（11-28 用户：「一刷新就会自动打开收藏的第一个项目」）：布局状态本来接得回来（window 上那份），
               记住的项目却在这个组件里、跟着丢了，再按 dsh 当前对话反推，常落到收藏的第一个。记住的项目也在 window 上留一份接回来；
               整页刷新时 window 那份没了，再在 sessionStorage 留一份（只这个窗口、关了 App 就没），刷新后回到刚才那个项目。第一次打开 App 照旧。 */
            const [heldState, setHeldState] = react.useState(window[blueprintLayoutMemory] ? 路径键(window[blueprintHeldMemory]) : '');
            /* 记住的项目同时放一份在 ref 里、当场就改（11-24 修）：「进项目」一下子改好几样（偏好、首页标记、记住的项目），前两样是外部 store，会先单独渲染一次；
               那一次里 state 还是旧的（刚启动在主页时是空），下面「当前对话属于哪张蓝图就跟过去」看见空，就把你记到 dsh 当前对话所在的项目（最近那个）上，
               紧跟着生效、盖掉刚进的模板页／新项目。读都读 ref，就没有这一拍。 */
            const 持有Ref = react.useRef(heldState);
            const setHeldProjectKey = key => { 持有Ref.current = key; window[blueprintHeldMemory] = key; setHeldState(key); };
            const heldProjectKey = 持有Ref.current;
            const currentProject = 当前项目({ projects, currentSession, heldKey: heldProjectKey, home, projectOpen });
            const heldProject = heldProjectKey && currentProject?.key === heldProjectKey ? currentProject : null;
            /** 正在编辑模板（11-24）：模板草稿 { 原名, 一句 }，不是就 null。 */
            const 编模板中 = !home && !projectOpen && heldProject?.模板草稿 || null;
            const 模板返回主页 = react.useRef(null);
            const 草稿版本 = react.useRef(new Map());
            const [, 刷新草稿状态] = react.useState(0);
            const 记草稿改动 = 路径 => {
                草稿版本.current.set(路径, (草稿版本.current.get(路径) || 0) + 1);
                刷新草稿状态(x => x + 1);
            };
            // 当前对话换了、而且确定属于另一张 Blueprint 蓝图才改记；换到普通 dsh 对话不动（11-23）。
            // 只看「换了」（11-22）：新项目没有会话，打开它时 dsh 的当前对话还停在上一个项目里，不能把你拉回去。
            const 见过的对话 = react.useRef(currentSession);
            // 在首页时不清掉记住的项目（11-23 修）：「进项目」同时记项目、关首页，两件事不在同一次渲染里生效；
            // 原来夹在中间那一帧看到「还在首页」就把刚记的清了，再按 dsh 当前对话（还停在上一个项目）认回去——
            // 新建的项目没有会话，用模板、主页输入框开工都会被拉回上一个项目。首页时 当前项目 本来就不看记住的那个，留着无害。
            react.useEffect(() => {
                if (home || projectOpen) return;
                const found = currentSession ? projects.find(project => project.sessionIds.includes(currentSession)) : undefined;
                if (!found) return;
                const heldProjectKey = 持有Ref.current;
                if (heldProjectKey && 见过的对话.current === currentSession) return;
                // 对话从没有到有（刚开的窗口，dsh 过一会儿才把上次的对话接上）不算你换了对话（11-24 修）：
                // 原来这时会跟着那个对话进它的项目——刚进的模板页、新项目被换成上一个项目。
                if (heldProjectKey && !见过的对话.current) { 见过的对话.current = currentSession; return; }
                见过的对话.current = currentSession;
                // 只跟着换到另一张蓝图（11-23 修）：新项目还没有会话，进去以后 dsh 的主对话会落到一个普通对话上；
                // 原来"换到普通 dsh 工作区就放下"会把刚进的项目放下、退回首页或被拉回上一个项目。去普通 dsh 走顶栏「切到 dsh」，不靠这里。
                if (found.blueprint && found.key !== heldProjectKey) setHeldProjectKey(found.key);
            }, [home, projectOpen, currentSession, projects, heldState]);
            const entryState = 项目入口状态({ projectOpen, home, currentSession, projects, snapshot: projectSnapshot, held: heldProject });
            const workspaceVisible = entryState === 'workspace';
            // 模板先在独立图纸上预览，直到开始工作才建项目。
            const [画廊打开, 设画廊打开] = react.useState(false);
            const [空白页, set空白页] = react.useState(false);
            react.useEffect(() => { if (!home) set空白页(false); }, [home]);
            const 可打开环境 = !空白页 && !projectOpen && (home || entryState === 'home');
            const 临时项目页 = workspaceVisible ? 加节点设置页 : null;
            const 临时系统页 = workspaceVisible ? null : 加节点设置页;
            const leftTab = 临时项目页 ?? (常驻页签 === "slots" ? "brief" : 常驻页签);
            const setLeftTab = 临时项目页 ? set加节点设置页 : actions.setBlueprintTab;
            const seatSelection = 临时项目页 ? null : 图纸分身;
            const displayedLeftOpen = leftOpen;
            // 首页右上角的 B（11-24 用户：「初始界面把 B 的那个按钮加回来，放在右上角，方便我进行系统设置」）：同一个 B 窗，
            // 只放所有项目共用的几页（Agent 管理、API、技能、软件），节点那几页（节点信息、对话、文件廊、轨迹、插槽）不出现。
            const 默认系统页 = "agents";
            const [sysOpen, setSysOpen] = react.useState(false);
            const [常驻系统页, set常驻系统页] = react.useState(默认系统页);
            const [sysSeen, setSysSeen] = react.useState(() => new Set([默认系统页]));
            const sysTab = 临时系统页 ?? 常驻系统页;
            const setSysTab = 临时系统页 ? set加节点设置页 : set常驻系统页;
            react.useEffect(() => { if (!sysSeen.has(sysTab)) setSysSeen(previous => new Set(previous).add(sysTab)); }, [sysTab, sysSeen]);
            const 打开资源 = (tab, 触发) => {
                set加节点设置页(null);
                window.dispatchEvent(new CustomEvent("blueprint-open-left-tab", { detail: { tab, 浏览: true, 画廊首页: tab === "商店", 触发 } }));
            };
            const systemTabs = ["agents", "media", "skill", "software"]
                .map(id => LEFT_TABS.find(tab => tab.id === id)).filter(Boolean);
            // 新建节点时，原工作窗浮在图纸上，图纸仍按原来的留白绘制。
            const 浮开设置 = !!加节点设置页;
            const 项目窗打开 = displayedLeftOpen || !!临时项目页;
            const 系统窗打开 = sysOpen || !!临时系统页;
            const tiles = useTiles(size, 项目窗打开, 系统窗打开, 可打开环境);
            const 关临时设置 = () => set加节点设置页(null);
            const 临时窗位置 = tile => 加节点设置页 ? { ...tile, onKeyDown: event => {
                if (event.key !== "Escape" || event.defaultPrevented) return;
                event.preventDefault(); event.stopPropagation(); 关临时设置();
            } } : tile;
            const besideMain = size.W - tiles.rects.left.w - 64 >= 280;
            const hideWorkbenchToolbar = displayedLeftOpen && !besideMain;
            react.useEffect(() => { if (图纸分身 && currentProject?.root && 图纸分身.root !== currentProject.root) actions.clearBlueprintSeat(); }, [currentProject?.root, 图纸分身, actions]);
            // 当前蓝图文件夹给别的插件看（12-02：Skill 页按它列这个项目自己的技能）；换了发一声。
            react.useEffect(() => {
                const 共用 = globalThis.__blueprintShared || (globalThis.__blueprintShared = {});
                const root = currentProject?.path || currentProject?.root || null;
                if (共用.当前项目根 === root) return;
                共用.当前项目根 = root;
                if (typeof CustomEvent === "function" && typeof window.dispatchEvent === "function") window.dispatchEvent(new CustomEvent("blueprint-current-project", { detail: { root } }));
            }, [currentProject?.path, currentProject?.root]);
            const openSeatAvatar = async doc => {
                try {
                    // 刚建出的新分身：先让项目目录认得这个会话再切过去，不然切过去那一刻找不到项目，会闪一下首页（同 新建工作）。
                    if (doc.session && !projects.some(project => project.sessionIds.includes(doc.session))) await refreshBlueprintProjects(doc.session).catch(() => {});
                    if (doc.session) await navigate(doc.session);
                    const project = projects.find(item => item.root === doc.root);
                    if (doc.session && project) setBlueprintProjectPreference(project.key, { lastSession: doc.session, lastOpenedAt: Date.now() });
                    actions.selectBlueprintNode(doc);
                    if (seatSelection) {
                        if (doc.session) actions.showBlueprintConversation();
                        else actions.showBlueprintBrief(doc);
                    }
                    return true;
                } catch (error) { setToolError(error.message || String(error)); return false; }
            };
            // 帮助紧挨着设置齿轮：首页在顶栏齿轮左边，进了项目在左窗竖栏齿轮上面；打开过就留着窗口，关上只是藏起来。
            const [assistantOpen, setAssistantOpen] = react.useState(false), [assistantVisited, setAssistantVisited] = react.useState(false);
            const toggleAssistant = () => { setAssistantVisited(true); setAssistantOpen(value => !value); };
            react.useLayoutEffect(() => { if (浮开设置) tiles.front(workspaceVisible ? "left" : "sys"); }, [浮开设置, workspaceVisible]);
            // 首页的通用设置从右侧系统窗打开，项目里走项目左窗。
            react.useEffect(() => {
                const listener = event => {
                    const tab = event?.detail?.tab === "slots" ? "brief" : event?.detail?.tab;
                    if (event.detail?.浏览 || !LEFT_TABS.some(item => item.id === tab)) return;
                    if (tab === "agents" && event.detail.临时) { set加节点设置页(tab); return; }
                    if (加节点设置页) {
                        if (workspaceVisible || systemTabs.some(item => item.id === tab)) set加节点设置页(tab);
                        return;
                    }
                    if (tab === "agents") {
                        if (!workspaceVisible) { setSysTab(tab); setSysOpen(true); return; }
                        if (seatSelection) actions.clearBlueprintSeat();
                    }
                    setLeftTab(tab);
                    setLeftOpen(true);
                };
                if (typeof window.addEventListener !== "function") return;
                window.addEventListener("blueprint-open-left-tab", listener);
                return () => {
                    window.removeEventListener("blueprint-open-left-tab", listener);
                };
            }, [workspaceVisible, seatSelection, actions, setLeftOpen, setLeftTab, 加节点设置页]);
            const [workspaceVisited, setWorkspaceVisited] = react.useState(workspaceVisible);
            const [entryBusy, setEntryBusy] = react.useState(false);
            const restored = react.useRef(!!window[blueprintLayoutMemory]);
            // 整页刷新前停在哪个项目（上面那段说明）：只在没有 window 那份时读；在首页、没记项目就不接。
            const 刷新前 = react.useRef(undefined);
            if (刷新前.current === undefined) 刷新前.current = window[blueprintLayoutMemory] ? null : 读刷新前();
            react.useEffect(() => { 记刷新前({ held: heldState, home: !!home }); }, [heldState, home]);
            react.useEffect(() => { if (workspaceVisible) setWorkspaceVisited(true); }, [workspaceVisible]);
            react.useEffect(() => { void refreshBlueprintProjects(currentSession).catch(() => {}); }, [currentSession, refreshBlueprintProjects]);
            /** 进入项目先看图纸，工作台从收起状态开始。 */
            const 进项目 = (key, 信息 = {}, 节点 = null) => {
                try { setBlueprintProjectPreference(key, { 蓝图: true, lastOpenedAt: Date.now(), ...信息 }); } catch (error) { setToolError(error.message); }
                // 记的是此刻的当前对话（不是点下去那一刻的）：进项目前要等后台，这中间 dsh 的主对话可能换过。
                set加节点设置页(null);
                setHeldProjectKey(key); 见过的对话.current = 现对话.current;
                actions.enterBlueprintProject(节点); clearWorkRecord();
            };
            /* 去哪个项目，最后点的那一下算（11-24 修）：启动时主页已经能点，「回到上次那个项目」还在读；原来你这时点新建模板（或模板卡、输入框开工），
               回到上次那个会排着队、等你这件做完再开，把你拉进最近的项目。现在每一次「要去」都领一个号、马上取消启动时的回到上次；
               做完时号已经不是最新的（后来又点了别的）就不进。 */
            const 去向 = react.useRef(0), 现对话 = react.useRef(currentSession);
            现对话.current = currentSession;
            const 我要去 = () => { restored.current = true; return ++去向.current; };
            const 还是我 = 号 => 号 === 去向.current;
            const openProject = async (project, restoreSession) => {
                const 号 = 我要去();
                setEntryBusy(true); setToolError('');
                try {
                    const data = await loadBlueprintProject(project, true).catch(() => null);
                    if (!还是我(号)) return false;
                    const doc = 项目进入对话(data?.lineage?.tree, restoreSession, projectSnapshot.preferences[project.key]?.lastSession);
                    进项目(project.key, { 路径: project.path, 名字: project.name });
                    if (doc?.session) {
                        await navigate(doc.session);
                        if (!还是我(号)) return false;
                        见过的对话.current = doc.session;
                        actions.selectBlueprintNode(doc);
                    }
                    return true;
                } catch (error) { if (还是我(号)) setToolError(error.message || String(error)); return false; }
                finally { if (还是我(号)) setEntryBusy(false); }
            };
            /** 首页「打开环境」选一个已有文件夹并打开它的蓝图。 */
            const 打开文件夹 = async () => {
                const 号 = 我要去();
                setEntryBusy(true); setToolError('');
                try {
                    const 信息 = await openBlueprintFolder();
                    if (!信息 || !还是我(号)) return;
                    进项目(路径键(信息.路径), { 路径: 信息.路径, 名字: 信息.名字, hiddenFromList: false });
                    void refreshBlueprintProjects().catch(() => {});
                } catch (error) { if (还是我(号)) setToolError(error.message || String(error)); }
                finally { if (还是我(号)) setEntryBusy(false); }
            };
            // 第一次在空白蓝图上建节点时才建项目（画布的 onNeedProject）。
            const 新建项目 = () => { set空白页(false); set加节点设置页(null); actions.showBlueprintHome(); setLeftOpen(false); clearWorkRecord(); };
            const 新建空白页 = () => { 新建项目(); set空白页(true); };
            /** 主页模板那一组的「新建模板」「修改」（11-24 用户：「新建模板就是打开一张空页面，右上角有一个保存模板按钮，然后我自己噼里啪啦添加一大堆」）：
                后台立一张编辑模板用的空白蓝图（改的照模板开好、都停着），进去；偏好里记着 模板草稿，图纸右上角就换成「保存模板」。出错抛回主页显示。 */
            const 打开模板草稿 = async (名 = '') => {
                const 号 = 我要去();
                setEntryBusy(true); setToolError('');
                try {
                    const 信息 = await openBlueprintTemplateDraft(名);
                    if (!还是我(号)) return;
                    进项目(路径键(信息.路径), { 路径: 信息.路径, 名字: 信息.名字, 模板草稿: 信息.模板草稿 });
                    void refreshBlueprintProjects().catch(() => {});
                } finally { if (还是我(号)) setEntryBusy(false); }
            };
            const 打开提炼草稿 = async (项目, 草稿ID, signal) => {
                const 号 = 我要去();
                const 信息 = await openBlueprintMasterDraft(项目, 草稿ID, signal);
                if (signal.aborted || !还是我(号) || 持有Ref.current !== 路径键(项目)) return;
                const key = 路径键(信息.路径), 已存 = projectSnapshot.preferences[key]?.模板草稿;
                进项目(key, { 路径: 信息.路径, 名字: 信息.名字, 模板草稿: 已存?.原名 ? 已存 : 信息.模板草稿 });
                void refreshBlueprintProjects().catch(() => {});
            };
            // 主页那张空白蓝图（11-23 用户：「主界面是一张特殊的蓝图……旧项目与模板本质上都是一种节点」）：左边一列星标、最近的蓝图（节点卡），
            // 名单照顶栏下拉那一份（蓝图名单、蓝图状态），星标记在本机偏好的 `starred`。回调走 Ref，画布那份不跟着每次渲染重建。
            const 主页Ref = react.useRef(null), 删项目请求 = react.useRef(new Map());
            const 从列表移除 = project => setBlueprintProjectPreference(project.key, { hiddenFromList: true });
            // 从列表继续当前项目只收起资源页。点击 Blueprint 则走返回首页的完整流程。
            const 收起资源页 = () => window.dispatchEvent(new CustomEvent("blueprint-close-resources"));
            const 离开项目 = 去向 => {
                收起资源页();
                if (编模板中) return 模板返回主页.current?.(去向);
                return 去向();
            };
            const 显示首页 = () => { 我要去(); setEntryBusy(false); 新建项目(); };
            const 返回首页 = () => 离开项目(显示首页);
            const 切换项目 = project => 离开项目(() => openProject(project));
            const 开空白页 = 完成 => 离开项目(() => {
                我要去(); 新建空白页();
                if (typeof 完成 === 'function') 完成();
                else window.dispatchEvent(new CustomEvent("blueprint-clear-preview"));
            });
            主页Ref.current = {
                open: key => {
                    if (workspaceVisible && currentProject?.key === key) return 收起资源页();
                    const project = projects.find(p => p.key === key);
                    if (project) return 切换项目(project);
                },
                manage: (keys, action) => {
                    if (action === 'reveal') {
                        const 项 = projects.find(p => p.key === keys[0]);
                        if (!项?.path) throw new Error(译('找不到这个项目'));
                        return revealBlueprintProject(项.path);
                    }
                    if (action === 'unlist') setBlueprintProjectPreference(keys, { hiddenFromList: true });
                    else if (action === 'star' || action === 'unstar') setBlueprintProjectPreference(keys, { starred: action === 'star' });
                },
                star: (key, on) => { try { setBlueprintProjectPreference(key, { starred: !!on }); } catch (error) { setToolError(error.message); } },
                // 仅明确选择回收站才请求后台删除文件夹。
                remove: async key => {
                    const project = projects.find(p => p.key === key);
                    if (!project?.path) return;
                    try {
                        const 选择 = await 确认项目删除(project, document.querySelector('.bp-frame'));
                        if (选择 === 'unlist') return 从列表移除(project);
                        if (选择 !== 'trash') return;
                        if (!删项目请求.current.has(key)) 删项目请求.current.set(key, crypto.randomUUID());
                        await trashBlueprintProject(project, 删项目请求.current.get(key));
                        删项目请求.current.delete(key);
                        if (currentProject?.key === key) { actions.clearBlueprintNode(); actions.clearBlueprintSeat(); 新建项目(); }
                        void refreshBlueprintProjects().catch(() => {});
                    } catch (error) { setToolError(error.message || String(error)); }
                },
                // 首页卡上的「修改」（11-28 用户：「可以修改项目名字，还有一些信息」）：名字、一句话说明。
                edit: async (key, 改) => {
                    const project = projects.find(p => p.key === key);
                    if (!project?.path) throw new Error(译('找不到这个项目'));
                    await saveBlueprintProjectInfo(project, 改);
                },
                folder: 打开文件夹, blank: 开空白页, template: 打开模板草稿, editTemplate: 名 => 离开项目(() => 打开模板草稿(名)), masterDraft: 打开提炼草稿,
                // 存好了（可能改了名）：之后再存就覆盖这个名字。
                saved: (名, 一句, 显示名) => { if (!currentProject?.key) return; try { setBlueprintProjectPreference(currentProject.key, { 模板草稿: { 原名: 名, 显示名, 一句: 一句 || '', 编辑号: currentProject.模板草稿?.编辑号 } }); } catch (error) { setToolError(error.message); } } };
            const 主页蓝图们 = react.useMemo(() => {
                const 节点数 = new Map((projectSnapshot.蓝图项目们 || []).map(项 => [路径键(项.项目), 项.节点数]));
                return 蓝图名单(projects, { preferences: projectSnapshot.preferences }).map(project => {
                    const 偏好 = projectSnapshot.preferences[project.key] || {};
                    const lastOpenedAt = Number(new Date(偏好.lastOpenedAt || 0)) || 0;
                    return { key: project.key, name: project.name, path: project.path, 说明: project.说明 || '',
                        lastOpenedAt, 节点数: 节点数.get(project.key), updated: Math.max(lastOpenedAt, project.updated || 0),
                        状态: 蓝图状态(project, projectSnapshot.status).种, starred: !!偏好.starred, starredAt: 偏好.starredAt || 0 };
                });
            }, [projects, projectSnapshot.preferences, projectSnapshot.status, projectSnapshot.蓝图项目们]);
            const 从dsh切回 = react.useRef(null);
            if (从dsh切回.current === null) 从dsh切回.current = 取刚切回();
            react.useEffect(() => {
                if (restored.current) return;
                // 从 dsh 切回来（界面模式.js）一律停在主页（11-28 用户：「一律回主页」）。原来 dsh 里开着的对话属于哪个 Blueprint 项目就进哪个，
                // 切走前停在主页也会被带进项目（dsh 开着的常是侧栏最上面、收藏的第一个项目里的对话）。
                if (从dsh切回.current) {
                    restored.current = true;
                    actions.showBlueprintHome();
                    return;
                }
                const 接回 = 刷新前.current && !刷新前.current.home ? 刷新前.current.held : '';
                if (!接回 && (home || projectOpen)) { restored.current = true; return; }
                if (projectSnapshot.phase !== 'ready' || projectSnapshot.nativeSessions.phase !== 'ready') return;
                restored.current = true;
                const 刚才 = 接回 && projects.find(project => project.key === 接回);
                if (刚才) { void openProject(刚才); return; }
                if (接回 && (home || projectOpen)) return;
                const previous = currentProject?.blueprint ? currentProject : !currentSession ? 上次项目(projects, projectSnapshot.preferences) : null;
                if (previous) void openProject(previous, currentSession);
            }, [currentSession, home, projectOpen, projectSnapshot.phase, projectSnapshot.nativeSessions.phase, projects, projectSnapshot.preferences]);
            react.useEffect(() => {
                if (!workspaceVisible || !currentProject?.blueprint || !currentSession) return;
                try { setBlueprintProjectPreference(currentProject.key, { lastSession: currentSession, lastOpenedAt: Date.now() }); }
                catch (error) { setToolError(error.message); }
            }, [workspaceVisible, currentProject?.key, currentSession, setBlueprintProjectPreference]);
			// 松手停靠后按面板所在侧让位；拖动过程不反复推动图纸。
			const leftWidth = tiles.rects.left.w, leftSide = tiles.rects.left.corner[1], leftAtTop = tiles.rects.left.top === TOP;
            // 首页可等首节点准备好再进入。明确使用图纸时，后台写完全部节点即可进入。
            const 要项目Ref = react.useRef(null);
            const 创建项目 = async ({ 暂留首页 = false, 模板 } = {}) => {
                const 号 = 我要去();
                const 信息 = await createBlueprintProject(模板);
                const 仍可进入 = () => 还是我(号);
                const 进入 = (节点 = null) => {
                    if (!仍可进入()) return false;
                    进项目(路径键(信息.路径), { 路径: 信息.路径, 名字: 信息.名字 }, 节点);
                    void refreshBlueprintProjects().catch(() => {});
                    return true;
                };
                if (暂留首页) return { 路径: 信息.路径, 仍可进入, 进入, ...(模板 ? { 键们: 信息.模板节点键 } : {}) };
                if (!进入() && 模板) return null;
                return 信息.路径;
            };
            要项目Ref.current = 选项 => {
                if (编模板中 && 选项?.模板 && !选项.暂留首页) {
                    return 离开项目(() => 创建项目(选项).catch(error => setToolError(error.message || String(error))));
                }
                return 创建项目(选项);
            };
            // 首页（不是进了项目）左窗整块藏着：图纸不该再给它让地方（11-23 用户：点左上角 BLUEPRINT 回首页，首页挤到右半边、叠在一起）。
			const background = (0, react.useMemo)(() => renderSlot("main", { leftOpen: displayedLeftOpen && workspaceVisible, leftWidth, leftSide, leftAtTop, hideWorkbenchToolbar: hideWorkbenchToolbar && workspaceVisible,
                onNeedProject: options => 要项目Ref.current(options), onGalleryChange: 设画廊打开,
                onOpenEnvironment: 可打开环境 ? () => 主页Ref.current.folder() : undefined, entryBusy,
                homeProjects: 主页蓝图们, homeProjectsReady: !!projectSnapshot.目录已读, onOpenProject: key => 主页Ref.current.open(key), onToggleStar: (key, on) => 主页Ref.current.star(key, on), onTrashProject: key => 主页Ref.current.remove(key), onEditProject: (key, 改) => 主页Ref.current.edit(key, 改),
                onManageProjects: (keys, action) => 主页Ref.current.manage(keys, action),
                templateDraft: workspaceVisible ? currentProject?.模板草稿 || null : null, onTemplateDraft: 名 => 主页Ref.current.editTemplate(名),
                onOpenMasterDraft: (项目, 草稿ID, signal) => 主页Ref.current.masterDraft(项目, 草稿ID, signal),
                blankPage: 空白页 && !workspaceVisible, onBlankPage: 完成 => 主页Ref.current.blank(完成),
                渲染节点资源: (页, 属性) => renderSlot("blueprint.left.tab", { ...属性, tab: 页 }, { entryKey: 页 }),
                onSelectNode: doc => {
                    if (doc.opening !== false) clearWorkRecord();
                    actions.selectBlueprintNode(doc);
                    if (doc.opening !== false) actions.setBlueprintOpen(true);
                },
                onNodeDocument: doc => { clearWorkRecord(); actions.showBlueprintBrief(doc); },
                onOpenNodeTab: (doc, tab) => { clearWorkRecord(); actions.selectBlueprintNode(doc); actions.setBlueprintOpen(true); actions.setBlueprintTab(tab === "slots" ? "brief" : tab); },
				onSelectSeat: actions.selectBlueprintSeat, onProjectChange: setSeatProject, selectedSeat: 图纸分身,
                setAddNodeTab: set加节点设置页, onTemplateDraftChanged: 记草稿改动,
                projectName: currentProject?.name, projectPath: workspaceVisible ? currentProject?.path : undefined }, { entryKey: "blueprint" }), [renderSlot, displayedLeftOpen, leftWidth, leftSide, leftAtTop, hideWorkbenchToolbar, actions, 图纸分身, currentProject?.name, currentProject?.path, workspaceVisible, 可打开环境, entryBusy, 主页蓝图们, projectSnapshot.目录已读, currentProject?.模板草稿?.原名, currentProject?.模板草稿?.一句, 空白页]);
			const conversation = (0, react.useMemo)(() => renderSlot("main", {}, { entryKey: "conversation" }), [renderSlot]);
			const settingsProvider = (0, react.useMemo)(() => renderSlot("sidebar", { collapsed: false, width: 440 }), [renderSlot]);
            const openTools = toolState.open[currentSession] || [];
            const left = tiles.live("left");
            const toolRoom = Math.max(320, size.W - (displayedLeftOpen ? left.w : 50) - 48);
            const toolWidth = Math.min(left.w, toolRoom);
            const toolGeometry = react.useMemo(() => ({
                width: Math.max(1, size.W - 32), height: Math.max(1, size.H - 72),
                roomWidth: Math.min(size.W - 32, toolRoom), defaultWidth: toolWidth,
                side: left.corner[1] === "r" ? "l" : "r",
            }), [size.W, size.H, toolRoom, toolWidth, left.corner]);
            const rightbar = renderSlot("rightbar", { width: toolWidth, viewportWidth: viewport, canShow: true });
			const overlays = (0, react.useMemo)(() => renderSlot("shell.overlay", {}), [renderSlot]);
			const bottom = (0, react.useMemo)(() => renderSlot("shell.bottom", {}), [renderSlot]);
			const globalPanel = panelId !== null && panelId !== "blueprint";
            const stopTarget = react.useRef(null);
            stopTarget.current = 当前停止目标({
                enabled: workspaceVisible && !projectOpen && !globalPanel && !seatSelection && !entryBusy && !toolState.full[currentSession],
                node, sessionId: currentSession, projectSessionId: currentProject?.root, status: projectSnapshot.status, tree: seatProject?.tree,
            });
            react.useEffect(() => 安装节点停止快捷键({ current: () => stopTarget.current, stop: stopBlueprintNode,
                onError: error => setToolError(error.message || String(error)),
            }), [stopBlueprintNode]);
			const sessionTitle = useSessions((state) => currentSession === void 0 ? void 0 : state.byId[currentSession]?.title);
            const avatarDraft = 空白分身信息(seatProject?.tree, currentSession, node);
			const openTool = kind => { setToolError(""); try { openWorkspaceTool(kind, currentSession); } catch (error) { setToolError(error.message || String(error)); } };
            const openSeatFile = (session, path, options) => {
                const result = openBlueprintSeatFile(session, path, options);
                revealWorkspaceTool('files', currentSession);
                return result;
            };
			react.useEffect(() => { setToolError(""); }, [currentSession]);
			// 从会话列表换到别的会话：图纸上次选中的节点不再是当前的，清掉，各页改按会话反查。
			const lastSession = (0, react.useRef)(currentSession);
			(0, react.useEffect)(() => {
				if (lastSession.current === currentSession) return;
				lastSession.current = currentSession;
				if (node && currentSession && node.session !== currentSession && node.nodeSession !== currentSession) actions.clearBlueprintNode();
			}, [currentSession, node, actions]);
			// 访问过的页才挂载，之后保留，切回来不重读。
			const [visited, setVisited] = (0, react.useState)(() => new Set([leftTab]));
			(0, react.useEffect)(() => { if (!visited.has(leftTab)) setVisited(previous => new Set(previous).add(leftTab)); }, [leftTab, visited]);
            const 外置藏 = !!node?.外部 ? ["trace"] : [];
            const 有轨迹 = use有轨迹(), 轨迹关着 = leftTab === "trace" && !有轨迹;
            (0, react.useEffect)(() => { if (外置藏.includes(leftTab)) setLeftTab("chat"); }, [node?.外部, leftTab]);
						// 交给 Codex／Claude Code 的节点不是 dsh 会话：对话页的位置换成它自己的对话页（外部run页.js，11-25／11-26 和普通对话一个样）。
						const externalOn = !seatSelection && !!node?.外部 && (leftTab === "chat" || leftTab === "trace");
                        const emptyConversation = !seatSelection && !!node && !node.外部 && !node.session && !node.nodeSession && (leftTab === "chat" || leftTab === "trace");
                        // 没选中节点、dsh 当前对话又不在这张蓝图里（11-24 用户：「这个 B 能点开能看到上一个项目」）：新项目、编辑模板那张都没有对话，
                        // 原来对话页照样显示 dsh 的当前对话＝上一个项目的。这时不显示，说一句点图上的节点。
                        const 对话在别处 = !seatSelection && !node && !(currentProject?.sessionIds || []).includes(currentSession);
                        const 别处的对话 = 对话在别处 && (leftTab === "chat" || leftTab === "trace");
						const conversationOn = !seatSelection && !node?.外部 && !emptyConversation && !别处的对话 && (leftTab === "chat" || leftTab === "trace");
            const nodeInfoSaved = doc => { if (编模板中) 记草稿改动(doc.root); };
            const [信息跳转, set信息跳转] = react.useState(null);
            const [返回状态, set返回状态] = react.useState(null);
            const 本节点跳转 = 信息跳转 && 信息跳转.root === node?.root && String(信息跳转.id) === String(node?.id) ? 信息跳转 : null;
            const 信息页跳转 = leftTab === 'brief' ? 本节点跳转 : null;
            const 当前信息页跳转 = react.useRef(null), 已到信息页 = react.useRef(null);
            当前信息页跳转.current = 信息页跳转;
            const 对话滚区 = () => frameRef.current?.querySelector('.bp-win-body:not([hidden]) [data-conversation-scroll]');
            const openNodeInformation = (doc, field = 'name', origin = null) => {
                const 回程 = leftTab === 'chat' ? {
                    阅读: 记录对话阅读位置(origin?.closest('[data-conversation-scroll]') || 对话滚区()),
                    会话: doc.外部 ? null : currentSession,
                } : 信息页跳转?.回程;
                set信息跳转({ root: doc.root, id: doc.id, field, 回程 });
                clearWorkRecord(); actions.showBlueprintBrief(doc);
            };
            const openRelatedNode = async (root, item) => {
                const 会话 = item.外部 ? null : item.session || null;
                const doc = { root, id: item.id, title: `${item.id} ${item.name}`, name: item.name, kind: item.kind,
                    session: 会话, nodeSession: 会话, ...(item.外部 ? { 类型: item.kind, 外部: item.外部 } : {}) };
                if (await openSeatAvatar(doc)) { set信息跳转(null); actions.showBlueprintBrief(doc); }
            };
            const 返回对话 = async () => {
                const 跳转 = 信息页跳转;
                if (!跳转?.回程 || (返回状态?.跳转 === 跳转 && 返回状态.busy)) return;
                set返回状态({ 跳转, busy: true });
                try {
                    await flushBlueprintNodeInformation(跳转.root, 跳转.id);
                    if (当前信息页跳转.current === 跳转) actions.showBlueprintConversation();
                } catch (failure) {
                    if (当前信息页跳转.current === 跳转) {
                        set返回状态({ 跳转, busy: false, error: failure?.message || 译('保存失败') });
                        return;
                    }
                }
                set返回状态(previous => previous?.跳转 === 跳转 ? null : previous);
            };
            react.useLayoutEffect(() => {
                const 回程 = 本节点跳转?.回程;
                if (!回程) {
                    已到信息页.current = null;
                    if (信息跳转 && !本节点跳转) set信息跳转(null);
                    return;
                }
                if (leftTab === 'brief') { 已到信息页.current = 回程; return; }
                if (leftTab !== 'chat' || 已到信息页.current !== 回程) return;
                const frame = requestAnimationFrame(() => {
                    if (回程.会话 == null || 回程.会话 === currentSession)
                        恢复对话阅读位置(对话滚区(), 回程.阅读);
                    已到信息页.current = null;
                    set信息跳转(previous => previous?.回程 === 回程 ? null : previous);
                });
                return () => cancelAnimationFrame(frame);
            }, [leftTab, 本节点跳转, 信息跳转, currentSession]);
            // 队员（11-27）后台读不到它的节点信息：对话最前面不放那张卡。
            const 节点卡 = node?.root && node.id != null && !node.队员 && !seatSelection ? h(BlueprintNodeIntro, { key: `${node.root}#${node.id}`, doc: node,
                onEdit: event => openNodeInformation(node, 'file', event.currentTarget) }) : null;
			const body = (id, content) => visited.has(id) || leftTab === id ? h("div", { key: id, className: "bp-win-body", hidden: !!seatSelection || entryBusy || leftTab !== id }, content) : null;
			// 新开的浮窗放到最上面。
			(0, react.useEffect)(() => { if (globalPanel) tiles.front("panel"); }, [globalPanel, panelId]);
            react.useEffect(() => { if (assistantOpen) tiles.front("help"); }, [assistantOpen]);
            react.useEffect(() => { if (sysOpen) tiles.front("sys"); }, [sysOpen]);
            react.useEffect(() => { if (openTools.length) tiles.front("tools"); }, [currentSession, openTools.join(",")]);
			const rightProps = { onPointerDownCapture: () => tiles.front("tools"), style: { left: 16, right: 16, top: 56, bottom: 16, zIndex: tiles.level("tools") } };
            const leftTile = tiles.props("left");
			return h("div", { ref: frameRef, className: "bp-frame", "data-entry": entryState, "data-left-open": displayedLeftOpen ? "" : undefined, "data-dragging": tiles.drag?.kind,
                "data-resource-settings": 浮开设置 ? "" : undefined,
                "data-template-save": 编模板中 ? "" : undefined,
                style: tiles.homeStyle },
				h(DocumentTitle),
                h(作品版本窗口, { React:react }),
				// 首页和项目共用同一张画布。
				h("div", { className: "bp-layer" }, background),
				h("div", { className: "bp-top", "data-window-drag": "" },
					h("button", { type: "button", className: "bp-brand bp-brand-button", "aria-label": "Blueprint", "aria-pressed": !画廊打开, onClick: 返回首页 }, h("span", { className: "bp-brand-full" }, h(BlueprintLogo)), h("span", { className: "bp-brand-compact", "aria-hidden": true }, h(BlueprintLogo, { square: true }))),
                    h("button", { type: "button", className: "bp-project-entry bp-market-entry", "aria-pressed": 画廊打开,
                        disabled: entryBusy, title: "Printhub", "aria-label": "Printhub", onClick: e => 打开资源("商店", e.currentTarget) },
                        h(PrinthubLogo),
                        globalThis.__blueprintInteractions ? h(Printhub提示, { store:globalThis.__blueprintInteractions }) : null),
                    h(BlueprintSwitcher, { current: currentProject, shown: workspaceVisible, projects, preferences: projectSnapshot.preferences, status: projectSnapshot.status, disabled: entryBusy,
                        onOpen: 切换项目, onResume: 收起资源页,
                        onHome: 返回首页, onNew: () => 开空白页(),
                        onAll: 触发 => 打开资源("项目库", 触发), onRefresh: () => refreshBlueprintProjects(currentSession),
                        rename: renameBlueprintProject, trash: trashBlueprintProject, onUnlist: 从列表移除, onStar: (project, on) => 主页Ref.current.star(project.key, on),
                        onRemoved: () => { actions.clearBlueprintNode(); actions.clearBlueprintSeat(); 新建项目(); } }),
                    编模板中 ? h("span", { className: "bp-tsave-title" }, 编模板中.副本来源 ? 译("编辑副本") : 编模板中.原名 ? 译("修改模板") : 译("新建模板")) : null,
                    编模板中 ? null : h(BlueprintProjectMetrics, { project: currentProject, data: seatProject, read: readBlueprintProject, active: workspaceVisible }),
                    // 还没连模型：顶栏一个小按钮，点开连模型的对话框（首页那张大卡撤了，段二）。
                    h(BlueprintConnectHint, null),
					h("div", { className: "bp-spacer" }),
                    // 12-02 用户：项目里顶栏右边也和首页一样，只放 Blueprint 助理和用户按钮；终端、变更、浏览器、文件夹四个工具按钮撤了。
                    workspaceVisible && currentProject?.root ? h("nav", { className: "bp-tools", "aria-label": 译("工作区工具") },
                        h(BlueprintProjectAutoStop, { key: currentProject.root, project: currentProject, read: readBlueprintProject })) : null,
                    h(BlueprintAssistantButton, { open: assistantOpen, onClick: toggleAssistant }), h(BlueprintSettingsDock, { className: "bp-entry-settings" }),
                    // 切回 dsh 原样，保留当前页面和运行中的节点。
                    h("button", { type: "button", className: "bp-project-entry bp-mode-to-dsh", "aria-label": 译("切到 dsh"), title: 译("切换到 dsh 原样界面"), onClick: () => 切界面("dsh") },
                        h("svg", { viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true }, h("path", { d: "DSH_LOGO_PATH" })),
                        h("span", null, 译("切到 dsh")))),
				tiles.ghost ? h("div", { className: "bp-ghost",
                    style: { left: tiles.ghost.left, top: tiles.ghost.top, width: tiles.ghost.w, height: tiles.ghost.h } }) : null,
                h("div", { className: "bp-workspace-left", hidden: !workspaceVisible }, workspaceVisible || workspaceVisited ? h(BlueprintLeftWindow, {
                    open: 项目窗打开, setOpen: 临时项目页 ? 关临时设置 : setLeftOpen, tile: 临时窗位置(leftTile), focusOnOpen: !!临时项目页,
                    grips: tiles.grips("left") },
					h("nav", { className: "bp-rail", "aria-label": 译("左窗页签") },
						h("div", { className: "bp-logo-space", "aria-hidden": true }),
						seatSelection ? h(react.Fragment, null,
                            h("button", { type: "button", title: 译("返回当前节点的对话"), "aria-label": 译("返回当前节点的对话"), onClick: actions.showBlueprintConversation, dangerouslySetInnerHTML: { __html: LEFT_TABS.find(tab => tab.id === "chat").icon } }))
                            : LEFT_TABS.filter(tab => !外置藏.includes(tab.id)).map(tab => h("button", { key: tab.id, type: "button", title: tab.label, "aria-label": tab.label, "data-group-start": tab.id === "skill" ? "" : undefined, "data-on": leftTab === tab.id ? "" : undefined, onClick: () => tab.id === 'chat' && 信息页跳转?.回程 ? void 返回对话() : setLeftTab(tab.id), dangerouslySetInnerHTML: { __html: tab.icon } })),
						h("div", { className: "bp-rail-gap", "data-bp-handle": "" })),
					h("div", { className: "bp-pane" },
						h("header", { className: "bp-pane-head", "data-bp-handle": "", title: 译("拖动可移到别的角") },
							seatSelection ? h(BlueprintSeatNameplate, { selection: seatSelection, data: seatProject }) : h(NodeNameplate, { doc: node, sessionId: 对话在别处 ? undefined : currentSession, sessionTitle: 对话在别处 ? undefined : sessionTitle, tree: seatProject?.tree, openInformation: entryBusy ? null : openNodeInformation }),
							h("div", { className: "bp-head-stats", hidden: !!seatSelection || entryBusy, "aria-label": 译("当前会话用量") })),
                        entryBusy ? h("div", { className: "bp-win-body bp-tab-empty", role: "status" }, 译("正在打开 Blueprint…")) : null,
                        seatSelection && !entryBusy ? h(BlueprintSeatPane, { selection: seatSelection, data: seatProject, project: currentProject, prepare: prepareBlueprintSeatDraft, onAvatar: openSeatAvatar, renderSlot, SessionProvider, read: readBlueprintProject, openFile: openSeatFile }) : null,
						body("brief", h(NodeDocument, { doc: node, sessionId: 对话在别处 ? undefined : currentSession, tree: seatProject?.tree, status: projectSnapshot.status, onSaved: nodeInfoSaved, openFile: openSeatFile, openRelatedNode,
                            active: workspaceVisible && 项目窗打开,
                            focusRequest: 信息页跳转, onBack: 信息页跳转?.回程 ? 返回对话 : null, backStatus: 返回状态?.跳转 === 信息页跳转 ? 返回状态 : null })),
                        emptyConversation && !entryBusy ? h("div", { className: "bp-win-body" }, 节点卡, node.opening ? null : h("div", { className: "bp-tab-empty", role: "status" }, 译("这个节点没有可打开的会话"))) : null,
                        别处的对话 && !entryBusy ? h("div", { className: "bp-win-body bp-tab-empty", role: "status" }, 译("点图上的一个节点，在这里看它的对话")) : null,
						conversationOn && 轨迹关着 && !entryBusy ? h("div", { className: "bp-win-body bp-tab-empty", role: "status" }, 译("轨迹由 DeepSeek Harness 提供：先在它的「设置 → 通用」里打开「显示代码工作视图」，这里就能看。")) : null,
						visited.has("chat") || visited.has("trace") || conversationOn ? h(ConversationPane, { key: "conversation", hidden: !conversationOn || entryBusy || 轨迹关着, view: leftTab === "trace" ? "trace" : "chat",
                            work: null,
                            // 11-18 那一版"停了就收起输入框"撤了（11-23 用户：停了的节点点进去不能输入）：自由蓝图里停了也随时能对它说话，说了它就接着做。
                            intro: leftTab !== 'trace' && avatarDraft ? h(BlueprintEmptyAvatar, { draft: avatarDraft, root: currentProject?.root || node?.root, read: readBlueprintProject, openFile: openSeatFile }) : null,
                            // 对话最前面一张「节点信息」卡（11-25）：点图上节点进来的对话都有。
                            pin: !node?.外部 && !emptyConversation ? 节点卡 : null }, conversation) : null,
                        // 去修改节点信息时保留外部对话组件，让文字和附件草稿留在原输入框。
                        (externalOn || (node?.外部 && 本节点跳转?.回程)) && !entryBusy ? h("div", { key: "external", className: "bp-win-body", hidden: !externalOn }, h(BlueprintExternalRun, { node, pin: 节点卡, active: externalOn,
                            onOpenFile: (path, options) => openSeatFile(node.root, path, options),
                            onOpenMaterial: item => openBlueprintMaterial(node.root, item, it => openSeatFile(node.root, it.path)),
                            onOpenBranch: ({ 编号 }) => window.dispatchEvent(new CustomEvent('blueprint-branch-created', {
                                detail: { 项目: node.root, 编号 },
                            })),
                            onOpenParent: parent => openSeatAvatar({ root: node.root, path: parent.文档 || null, title: `${parent.号} ${parent.名字}`, id: parent.号, session: parent.会话, nodeSession: parent.会话 }),
                            })) : null,
						["files", "media", "agents", "skill", "software"].map(id => body(id, renderSlot("blueprint.left.tab", {
                            node, tab: id, setTab: setLeftTab,
                            // Agent 开关属于蓝图，没选节点或选中外部节点时也用画布的路径。
                            ...(id === "agents" && currentProject?.path ? { sessionId: currentProject.path } : {}),
                            active: workspaceVisible && 项目窗打开 && !seatSelection && !entryBusy && leftTab === id,
                        }, { entryKey: id })))
                )) : null),
                h("div", { className: "bp-home-system", hidden: workspaceVisible }, workspaceVisible ? null : h(BlueprintLeftWindow, {
                    logoLabel: 可打开环境 ? 译("配置界面") : undefined,
                    open: 系统窗打开, setOpen: 临时系统页 ? 关临时设置 : setSysOpen, tile: 临时窗位置(tiles.props("sys")), focusOnOpen: !!临时系统页, grips: tiles.grips("sys") },
                    h("nav", { className: "bp-rail", "aria-label": 译("系统设置页签") },
                        h("div", { className: "bp-logo-space", "aria-hidden": true }),
                        systemTabs.map(tab => h("button", { key: tab.id, type: "button", title: tab.label, "aria-label": tab.label, "data-on": sysTab === tab.id ? "" : undefined, onClick: () => setSysTab(tab.id), dangerouslySetInnerHTML: { __html: tab.icon } })),
                        h("div", { className: "bp-rail-gap", "data-bp-handle": "" })),
                    h("div", { className: "bp-pane" },
                        h("header", { className: "bp-pane-head", "data-bp-handle": "", title: 译("拖动可移到别的角") }, h("b", { className: "bp-sys-title" }, 译("系统设置"))),
                        systemTabs.filter(tab => sysSeen.has(tab.id) || sysTab === tab.id).map(tab => h("div", { key: tab.id, className: "bp-win-body", hidden: sysTab !== tab.id },
                            renderSlot("blueprint.left.tab", { node: null, ...(tab.id === "agents" ? { 系统设置: true } : {}), tab: tab.id, setTab: id => systemTabs.some(item => item.id === id) && setSysTab(id), active: 系统窗打开 && sysTab === tab.id }, { entryKey: tab.id })))))),
                // 编辑模板那张蓝图（11-24 用户：「保存模板按钮放在右下角悬浮……保存边上一个返回主页按钮」）。
                编模板中 ? h(BlueprintTemplateSave, { key: currentProject.模板草稿?.编辑号 || currentProject.key, project: currentProject,
                    onRestored: 名 => 主页Ref.current.template({ 名, 重新载入:true }),
                    readRevision: () => 草稿版本.current.get(currentProject.path) || 0, returnHomeRef: 模板返回主页,
                    onSaved: (名, 一句) => 主页Ref.current.saved(名, 一句), onHome: 显示首页 }) : null,
                toolError ? h("div", { className: "toast", role: "status", onClick: () => setToolError("") }, toolError) : null,
				h("div", { className: "bp-settings-provider", "aria-hidden": true }, settingsProvider),
                globalPanel ? h("section", { className: "bp-win bp-panel", ...tiles.props("panel") },
					tiles.grips("panel"),
					h("div", { className: "bp-win-head", "data-bp-handle": "" },
						h("span", { className: "bp-win-tab", "data-on": "" }, String(panelId)),
						h("button", { className: "bp-win-x", title: 译("关闭"), onClick: () => actions.selectPanel(null) }, "×")),
					h("div", { className: "bp-win-body" }, renderSlot("main", {}, { entryKey: panelId }))) : null,
                assistantVisited ? h(BlueprintAssistantWindow, { open: assistantOpen, onClose: () => setAssistantOpen(false), tile: tiles.props("help"), grips: tiles.grips("help"),
                    renderSlot, SessionProvider, useSessions, openAssistant: openBlueprintAssistant, readHistory: readBlueprintAssistantHistory, deleteHistory: deleteBlueprintAssistantHistory, fillDraft: fillBlueprintAssistantDraft }) : null,
				h("div", { className: "bp-right", hidden: !workspaceVisible, "data-rightbar-col": "", ...rightProps }, h(BlueprintToolWindowGeometry.Provider, { value: toolGeometry }, rightbar)),
				h("div", { className: "bp-bottom" }, bottom),
				h("div", { className: "bp-overlay" }, overlays));
		}
        // 左窗与全局面板是磁块；工具窗另外常驻排列。
        // 磁块只动自己，图纸不动。每块记角、宽、高（高 0＝占满一侧），存在本机。
        const TILE_KEY = "blueprint.tiles", EDGE = 16, TOP = 56;
        const TILE_MIN = { left: 380, panel: 480, project: 480, help: 360, sys: 380 }, TILE_W = { left: 520, panel: 0, project: 0, help: 0, sys: 560 }, HELP_W = 460;
        const clamp = (value, low, high) => Math.round(Math.min(Math.max(value, low), Math.max(low, high)));
        function readTiles() {
            let saved = {}, width = TILE_W.left;
            try { saved = JSON.parse(localStorage.getItem(TILE_KEY)) || {}; } catch {}
            try { width = Math.max(TILE_MIN.left, Number(localStorage.getItem("blueprint.leftWidth")) || width); } catch {}
            const pick = (id, base) => { const tile = saved[id]; return tile && /^([tb][lr])?$/.test(tile.corner) ? { corner: tile.corner, w: Math.max(0, Number(tile.w) || 0) || base.w, h: Math.max(0, Number(tile.h) || 0) } : base; };
            // 左窗、全局面板（插件、设置）、新项目表单、帮助；后三块不定角时让开左窗。
            return { left: pick("left", { corner: "tl", w: width, h: 0 }), panel: pick("panel", { corner: "", w: 0, h: 0 }), project: pick("project", { corner: "", w: 0, h: 0 }), help: pick("help", { corner: "", w: 0, h: 0 }), sys: pick("sys", { corner: "tr", w: TILE_W.sys, h: 0 }) };
        }
        function tileRect(tile, size, auto) {
            const corner = tile.corner || auto.corner, top = size.top ?? TOP, maxH = Math.max(160, size.H - top - EDGE);
            const w = Math.min(tile.w || auto.w, Math.max(240, size.W - 2 * EDGE)), h = tile.h ? Math.min(tile.h, maxH) : maxH;
            return { corner, w, h, full: !tile.h, left: corner[1] === "l" ? EDGE : size.W - EDGE - w, top: corner[0] === "b" ? size.H - EDGE - h : top };
        }
        // 拖动中的样子：移动跟着指针走；调宽、调高时贴着角的那两条边不动。
        function dragRect(id, start, kind, dx, dy, size) {
            if (kind === "move") return { ...start, left: clamp(start.left + dx, 80 - start.w, size.W - 80), top: clamp(start.top + dy, 40, size.H - 40) };
            if (kind === "w") {
                const w = clamp(start.w + (start.corner[1] === "l" ? dx : -dx), TILE_MIN[id], size.W - 2 * EDGE);
                return { ...start, w, left: start.corner[1] === "l" ? start.left : start.left + start.w - w };
            }
            const below = start.corner[0] === "b", h = clamp(start.h + (below ? -dy : dy), 160, size.H - (below ? TOP : start.top) - EDGE);
            return { ...start, h, full: false, top: below ? start.top + start.h - h : start.top };
        }
        // 松手的位置离哪个角近就吸到哪个角；占满一侧的块只分左右。
        const cornerAt = (start, rect, size) => (start.full ? start.corner[0] : rect.top + rect.h / 2 < (TOP + size.H) / 2 ? "t" : "b") + (rect.left + rect.w / 2 < size.W / 2 ? "l" : "r");
        function useTiles(size, leftOpen, sysOpen = false, home = false) {
            const [tiles, setTiles] = react.useState(readTiles), [order, setOrder] = react.useState(["left", "panel", "project", "help", "sys", "tools"]), [drag, setDrag] = react.useState(null);
            const suppressLogoClick = react.useRef(null);
            const left = tileRect(tiles.left, size, {});
            const auto = { corner: leftOpen && left.corner[1] === "l" ? "tr" : "tl", w: clamp((leftOpen ? size.W - left.w - EDGE : size.W) - 2 * EDGE, TILE_MIN.panel, 980) };
            // 帮助默认贴在左窗对面那一侧的上角，宽度像一条对话。
            const helpAuto = { corner: left.corner[1] === "l" ? "tr" : "tl", w: clamp(HELP_W, TILE_MIN.help, size.W - 2 * EDGE) };
            const autoOf = id => id === "help" ? helpAuto : auto;
            // 列宽决定图纸高度和中央留白。纸面向外侧对齐，B 和配置面板跟随纸面内缘。
            const homeColumn = home && size.W > 760 ? Math.max(188, Math.min(320, size.W * .24)) : 0;
            const homeSheetWidth = homeColumn * .9;
            const heading = 16, gap = Math.max(8, Math.min(12, size.H * .016));
            const sheetGap = Math.max(8, Math.min(18, size.H * .03 - 6));
            const bar = TOP - EDGE;
            const railHeight = 4 * homeColumn * 9 / 16 + 3 * sheetGap + heading + gap;
            const railTop = Math.max(EDGE, (size.H - bar - railHeight) / 2);
            const homeStyle = homeColumn ? {
                "--bp-home-column": homeColumn + "px", "--bp-home-sheet-width": homeSheetWidth + "px",
                "--bp-home-rail-top": railTop + "px",
                "--bp-home-heading": heading + "px", "--bp-home-gap": gap + "px", "--bp-home-sheet-gap": sheetGap + "px",
            } : undefined;
            const homeArea = homeColumn ? { ...size, W: size.W - 24 - homeSheetWidth, top: bar + railTop + heading + gap } : size;
            const dockArea = (id, corner) => id === "sys" && corner === "tr" ? homeArea : size;
            const rects = { left, panel: tileRect(tiles.panel, size, auto), project: tileRect(tiles.project, size, auto), help: tileRect(tiles.help, size, helpAuto), sys: tileRect(tiles.sys, dockArea("sys", tiles.sys.corner), {}) };
            const moved = (id, start, kind, dx, dy) => dragRect(id, start, kind, dx, dy, kind === "w" ? dockArea(id, start.corner) : size);
            const live = id => drag?.id === id ? moved(id, rects[id], drag.kind, drag.dx, drag.dy) : rects[id];
            const dropCorner = (id, start, rect) => {
                const corner = cornerAt(start, rect, size);
                if (!homeColumn || id !== "sys" || corner[0] !== "t") return corner;
                // 较窄的窗口里，展开面板的中心可能在屏幕左半边。用 B 的中心判断左右停靠。
                const x = rect.left + (start.corner[1] === "r" ? rect.w - 25 : 25);
                return x < homeArea.W / 2 ? "tl" : "tr";
            };
            const front = id => setOrder(previous => previous[previous.length - 1] === id ? previous : [...previous.filter(item => item !== id), id]);
            const save = next => { try { localStorage.setItem(TILE_KEY, JSON.stringify(next)); } catch {} return next; };
            const finish = (id, kind, start, dx, dy) => setTiles(previous => {
                const rect = moved(id, start, kind, dx, dy), tile = { ...previous[id], corner: previous[id].corner || start.corner };
                if (kind === "w") return save({ ...previous, [id]: { ...tile, w: rect.w } });
                if (kind === "h") return save({ ...previous, [id]: { ...tile, h: rect.h >= size.H - (dockArea(id, start.corner).top ?? TOP) - EDGE - 12 ? 0 : rect.h } });
                const corner = dropCorner(id, start, rect);
                if (corner === start.corner) return previous;
                const next = { ...previous, [id]: { ...tile, corner } };
                return save(next);
            });
            // 指针被捕获在磁块自己身上，划过工具窗里的网页也不丢；位移不到 4px 当作点击。
            const begin = (id, kind, event, owner) => {
                if (event.button !== 0) return;
                event.preventDefault(); event.stopPropagation();
                try { owner.setPointerCapture(event.pointerId); } catch {}
                const start = rects[id], x = event.clientX, y = event.clientY;
                let dx = 0, dy = 0, moving = kind !== "move";
                if (moving) setDrag({ id, kind, dx, dy });
                const move = next => {
                    dx = next.clientX - x; dy = next.clientY - y;
                    if (!moving && Math.abs(dx) + Math.abs(dy) < 4) return;
                    moving = true; setDrag({ id, kind, dx, dy });
                };
                const end = next => {
                    window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", end); window.removeEventListener("pointercancel", end);
                    setDrag(null);
                    if (moving && owner.matches?.(".bp-logo-toggle")) suppressLogoClick.current = { owner, at: performance.now() };
                    if (moving && next.type === "pointerup") finish(id, kind, start, dx, dy);
                };
                window.addEventListener("pointermove", move); window.addEventListener("pointerup", end); window.addEventListener("pointercancel", end);
            };
            const props = id => {
                const rect = live(id);
                return { "data-tile": id, "data-side": rect.corner[1], "data-v": rect.corner[0], "data-dragging": drag?.id === id ? drag.kind : undefined,
                    style: { left: rect.left, top: rect.top, width: rect.w, height: rect.h, zIndex: 25 + order.indexOf(id) },
                    onPointerDownCapture: event => {
                        front(id);
                        // 铭牌、B 方标和标题栏共用整窗拖动；B 轻点仍走原点击。
                        const target = event.target, logo = (id === "left" || id === "sys") && target.closest?.(".bp-logo-toggle"), handle = logo || target.closest?.("[data-bp-handle]");
                        if (!handle || !event.currentTarget.contains(handle) || (!logo && target.closest("button,a,input,textarea,select,[role=tab],[data-dockkit-float]"))) return;
                        begin(id, "move", event, logo || event.currentTarget);
                    },
                    onClickCapture: event => {
                        const dragged = suppressLogoClick.current;
                        suppressLogoClick.current = null;
                        if (dragged && event.target.closest?.(".bp-logo-toggle") === dragged.owner && performance.now() - dragged.at < 400) {
                            event.preventDefault(); event.stopPropagation();
                        }
                    } };
            };
            const grips = id => ["w", "h"].map(kind => h("div", { key: kind, className: "bp-grip bp-grip-" + kind, "data-on": drag?.id === id && drag.kind === kind ? "" : undefined,
                title: kind === "w" ? 译("拖动调宽，双击恢复默认宽度") : 译("拖动调高，双击占满一侧"),
                onPointerDown: event => begin(id, kind, event, event.currentTarget),
                onDoubleClick: () => setTiles(previous => save({ ...previous, [id]: { ...previous[id], corner: previous[id].corner || rects[id].corner, ...(kind === "w" ? { w: TILE_W[id] } : { h: 0 }) } })) }));
            let ghost = null;
            if (drag?.kind === "move") {
                const corner = dropCorner(drag.id, rects[drag.id], live(drag.id));
                ghost = tileRect({ ...tiles[drag.id], corner }, dockArea(drag.id, corner), autoOf(drag.id));
            }
            if (ghost && ((drag.id === "left" && !leftOpen) || (drag.id === "sys" && !sysOpen))) ghost = { ...ghost, left: ghost.left + (ghost.corner[1] === "r" ? ghost.w - 50 : 0), w: 50, h: 50 };
            return { rects, live, props, grips, ghost, front, drag, homeStyle, level: id => 25 + order.indexOf(id) };
        }
        // 常规语义图标：完整轮廓、圆润端点与转角，图标自身保持静止。
        const icon = paths => `<svg class="bp-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
        const LEFT_TABS = [
            // 12-02 用户：最常用的是对话，放第一个，一眼知道在哪。
            { id: "chat", get label() { return 译("对话"); }, icon: icon('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M7 8h10M7 12h6"/>') },
            { id: "brief", get label() { return 译("节点"); }, icon: icon('<rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="8" cy="10" r="2.5"/><path d="M4.5 17a3.5 3.5 0 0 1 7 0M15 9h4M15 13h4M15 17h2"/>') },
            { id: "files", get label() { return 译("文件廊"); }, icon: icon('<path d="M3 7V5a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/><path d="M3 8h18"/>') },
            { id: "trace", get label() { return 译("轨迹"); }, icon: icon('<path d="M3 4h16M3 9h8M3 14h4M3 19h4"/><circle cx="17" cy="16" r="5"/><path d="M17 13v3l2 1"/>') },
            // 11-23 用户：「context 流」「当前工作区」两个页签删掉。
            // 驾驶舱（11-13）：这一块装了什么（插槽）；11-21「任务」页签撤了。
            // 插槽用拼接积木，表示节点装配。
            // 11-21：全局设置撤了（底座、预设两页删掉），媒体 API、Agent 选择、Skill、软件照 1.18 各是一个页签。
            { id: "skill", label: "技能", icon: icon(
                '<path d="M11 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l4 4v2M12 3v4h4M6.5 11H11M6.5 15H9"/>' +
                '<path d="M17.5 10.5 19 14l3.5 1.5L19 17l-1.5 3.5L16 17l-3.5-1.5L16 14z"/>'
            ) },
            // 11-22 晚：「Agent 选择」页签撤了；11-25 加回来（用户：「把 1.18 版本的外置节点的页，开关，整个这一页的设计都加回来吧，这里打开就是能用，不打开就是不行」），页和 1.1.8 一样。
            { id: "agents", label: "Agent 管理", icon: icon(
                '<path d="M10.5 18H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M10 3v3M7 10v1.5M13 10v1.5M7.5 14.5h3"/>' +
                '<rect x="13" y="14" width="9" height="6" rx="3"/><circle cx="19" cy="17" r="1.35" fill="currentColor" stroke="none"/>'
            ) },
            // API 用文字标识。
            // 12-04 用户：「多模态 API 的那个 tab，可以直接改成 API tab」——对话和媒体的连接都在这一页，上面一排常用国产服务商填 Key 就接好（media/媒体页.js）。
            { id: "media", label: "API", icon: '<span class="bp-rail-wordmark" aria-hidden="true">API</span>' },
            { id: "software", label: "软件", icon: icon(
                '<rect x="2.5" y="3.5" width="19" height="14" rx="2"/><path d="M12 7v6m-2.5-2.5L12 13l2.5-2.5M12 17.5V21M8 21h8"/>'
            ) },
        ];
        /* 竖排页签的名字（11-25 用户：「我希望手放上去马上显示名称」）：浏览器自带的 title 要停一秒多才出来。
           鼠标一放到 .bp-rail 里的钮上，就在它旁边（哪边地方大放哪边）贴一张小签写它的名字；移开就收。原来的 title 挪到 data-tip，免得一秒后再冒一个。 */
        if (typeof document !== "undefined" && !globalThis.__bpRailTip) {
            globalThis.__bpRailTip = true;
            let tip = null, on = null;
            const hide = () => { on = null; if (tip) tip.hidden = true; };
            document.addEventListener("pointerover", event => {
                const button = event.target?.closest?.(".bp-rail button");
                if (!button) { if (on) hide(); return; }
                if (button === on) return;
                if (button.title) { button.dataset.tip = button.title; button.removeAttribute("title"); }
                const text = button.dataset.tip || button.getAttribute("aria-label") || "";
                if (!text) { hide(); return; }
                on = button;
                if (!tip) { tip = document.createElement("div"); tip.className = "bp-rail-tip"; tip.setAttribute("role", "tooltip"); document.body.appendChild(tip); }
                tip.textContent = text; tip.hidden = false;
                const box = button.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
                const right = box.right + 8 + w <= window.innerWidth - 8 || box.left - 8 - w < 8;
                tip.style.left = Math.round(right ? box.right + 8 : box.left - 8 - w) + "px";
                tip.style.top = Math.round(Math.max(8, Math.min(window.innerHeight - h - 8, box.top + (box.height - h) / 2))) + "px";
            }, true);
            document.addEventListener("pointerdown", hide, true);
            window.addEventListener("blur", hide);
        }
        // 摘要在阅读位置上方时，回来要补偿摘要改动带来的高度差。
        function 记录对话阅读位置(scroller) {
            if (!scroller?.clientHeight) return null;
            const top = scroller.scrollTop, summary = scroller.querySelector('.bni-intro');
            const summaryAbove = summary && summary.getBoundingClientRect().bottom <= scroller.getBoundingClientRect().top;
            return { top, atEnd: top > 0 && scroller.scrollHeight - scroller.clientHeight - top <= 1,
                summaryHeight: summaryAbove ? summary.offsetHeight : null };
        }
        function 恢复对话阅读位置(scroller, saved) {
            if (!scroller?.clientHeight || !saved) return;
            const summaryShift = saved.summaryHeight == null ? 0 : (scroller.querySelector('.bni-intro')?.offsetHeight ?? 0) - saved.summaryHeight;
            scroller.scrollTop = saved.atEnd ? scroller.scrollHeight - scroller.clientHeight : Math.max(0, saved.top + summaryShift);
        }
        // 对话与轨迹是同一个 dsh 对话组件的两个原生视图；dsh 不对外开放视图切换，按它自己的页签按钮切。
        // `pin`：钉在对话最前面的一块（节点信息卡，11-25）——放进 dsh 对话的滚动区、排在所有消息前面：没说过话时在顶上，说了话被新消息往上推，往上翻一直在最前。
        // 只是界面，不进会话。dsh 换会话会换掉滚动区，所以盯着它，换了就重新插到新的最前面。
        const conversationPinPortal = require("react-dom").createPortal;
        function ConversationPane({ hidden, view, intro, pin = null, work, stopped = false, children }) {
            const ref = react.useRef(null);
            const [pinHolder] = react.useState(() => { const el = document.createElement("div"); el.className = "bni-intro-host"; return el; });
            react.useEffect(() => {
                const host = ref.current;
                if (!host) return;
                let frame = 0;
                const place = () => {
                    frame = 0;
                    const scroller = host.querySelector("[data-conversation-scroll]");
                    if (!pin || view !== "chat" || !scroller) { pinHolder.remove(); return; }
                    if (scroller.firstElementChild !== pinHolder) scroller.insertBefore(pinHolder, scroller.firstChild);
                };
                const schedule = () => { if (!frame) frame = requestAnimationFrame(place); };
                place();
                const observer = new MutationObserver(schedule);
                observer.observe(host, { childList: true, subtree: true });
                return () => { observer.disconnect(); if (frame) cancelAnimationFrame(frame); pinHolder.remove(); };
            }, [!!pin, view, pinHolder]);
            const record = work?.row.item.id;
            react.useEffect(() => {
                const host = ref.current;
                if (!host || hidden || view !== 'chat' || !/^[QVL]\d+$/.test(record || '')) return;
                let target;
                const locate = () => {
                    const match = [...host.querySelectorAll(`[data-bp-work-records~="${record}"]`)].at(-1);
                    if (!match || match === target) return;
                    target?.removeAttribute('data-bp-work-focus');
                    target = match;
                    target.setAttribute('data-bp-work-focus', '');
                    // scrollIntoView 会同时推动外层裁切窗口，导致侧栏和 B 被卷出。
                    const scroller = target.closest('[data-conversation-scroll]');
                    if (!scroller || !host.contains(scroller) || !scroller.offsetHeight) return;
                    const viewport = scroller.getBoundingClientRect(), rect = target.getBoundingClientRect();
                    const scale = viewport.height / scroller.offsetHeight;
                    if (!scale) return;
                    const inset = Math.max(0, (scroller.clientHeight - rect.height / scale) / 2);
                    scroller.scrollTop += (rect.top - viewport.top) / scale - scroller.clientTop - inset;
                };
                const observer = new MutationObserver(locate);
                observer.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-bp-work-records'] });
                const timeout = setTimeout(() => observer.disconnect(), 5000);
                const frame = requestAnimationFrame(locate);
                return () => {
                    cancelAnimationFrame(frame); clearTimeout(timeout); observer.disconnect();
                    target?.removeAttribute('data-bp-work-focus');
                };
            }, [hidden, view, record, work?.request]);
            react.useEffect(() => {
                const host = ref.current;
                if (!host) return;
                let frame = 0;
                const sync = () => {
                    frame = 0;
                    const tabs = [...host.querySelectorAll('[data-conversation-tabs] button[role="tab"]')];
                    if (!tabs.length) return;
                    const want = view === "trace" ? tabs.find(button => /轨迹|Trajectory/i.test(button.textContent.trim())) : tabs[0];
                    if (want && want.getAttribute("aria-selected") !== "true") want.click();
                };
                const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
                sync();
                const observer = new MutationObserver(schedule);
                observer.observe(host, { childList: true, subtree: true });
                return () => { observer.disconnect(); if (frame) cancelAnimationFrame(frame); };
            }, [view]);
            // 停了的节点（11-18）：往它的对话里说话，它也不会再做（宿主退回"停了"），所以收起输入框，说一句为什么。
            return h("div", { ref, className: "bp-win-body bp-chat-body", hidden, "data-avatar-start": intro ? "" : undefined, "data-node-stopped": stopped && view === "chat" ? "" : undefined },
                intro, h("div", { className: "bp-conversation-native" }, children),
                pin ? conversationPinPortal(pin, pinHolder) : null,
                stopped && view === "chat" ? h("p", { className: "bp-stopped-note", role: "status" }, 译("这一块停了，往这里说话它也不会再做。要它接着干，跟它的上一级说；要换人，在图纸上加一块新的。")) : null);
        }
        // 和节点信息页共用项目树，采用当前节点的名称。
        function NodeNameplate({ doc, sessionId, sessionTitle, tree, rename, openInformation }) {
            const lookup = doc ? doc.nodeSession || doc.session : sessionId;
            // 点卡已给出项目和编号，首次开会话时等实时树补上会话号即可，不用反查整张图。
            const found = useNodeOfSession(lookup, tree, !doc?.root || doc.id == null);
            const resolved = lookup && found.node?.nodeSession === lookup && (!doc || doc.id == null || String(doc.id) === String(found.node.id)) ? found.node : null;
            const current = resolved ? { ...doc, ...resolved } : doc;
            const number = current?.id;
            const isBlueprint = String(number) === "0";
            const prefix = number == null ? "" : `${number} `;
            const rawTitle = current?.title || sessionTitle || 译("未选中节点");
            // 外置节点和还没开会话的节点也按项目与编号跟随图纸名称。
            const brick = current?.root && current.root === tree?.project && number != null
                ? tree.nodes?.find(item => String(item.号) === String(number) && !item.灰) : null;
            const name = isBlueprint ? "Chief of Staff" : brick?.名字 || current?.name || (prefix && rawTitle.startsWith(prefix) ? rawTitle.slice(prefix.length) : rawTitle);
            const label = number == null ? name : `${number} · ${name}`;
            const editable = (openInformation || rename) && current?.root && number != null && !isBlueprint && !current.队员 && !brick?.队员;
            // 外置节点（12-02 用户：「加一个 codex 或者 Claude code 的节点类型显示就行了」）：编号和名字中间写是哪一家，和图上卡顶的写法一样。
            const kind = current?.外部?.短名 || "";
            return h("div", { className: "bp-node-plate", "data-bp-handle": "", "data-empty": current ? undefined : "", title: kind ? `${label} · ${kind}` : label, "aria-label": 译("当前节点：{label}", { label: kind ? `${label} · ${kind}` : label }) },
                number != null ? h("i", {}, number) : null,
                kind ? h("em", { "data-kind": "" }, kind) : null,
                editable && openInformation ? h("button", { type: "button", className: "bp-node-edit", title: 译("节点信息"), "aria-label": 译("节点信息"), onClick: event => openInformation(current, 'name', event.currentTarget) },
                    h("b", {}, name), h("svg", { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8,
                        strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true }, h("path", { d: "m4 20 4-.8L20 7l-3-3L4.8 16.2 4 20ZM15 6l3 3" })))
                    : editable ? h(NodeNameEditor, { key: JSON.stringify([current.root, number]), name, saveName: value => rename(current, value) }) : h("b", {}, name));
        }
        function NodeNameEditor({ name, saveName }) {
            const [edit, setEdit] = react.useState(null);
            const [saved, setSaved] = react.useState(null);
            const saving = react.useRef(false), restoreFocus = react.useRef(false);
            const errorId = react.useId();
            const visibleName = saved?.before === name ? saved.value : name;
            react.useEffect(() => { if (saved && saved.before !== name) setSaved(null); }, [saved, name]);
            const close = () => { restoreFocus.current = true; setEdit(null); };
            const save = async event => {
                event.preventDefault();
                if (saving.current) return;
                const value = edit.value.trim();
                if (!value) { setEdit({ ...edit, error: 译("要写名字") }); return; }
                if (value === visibleName) { close(); return; }
                saving.current = true;
                setEdit({ ...edit, busy: true, error: "" });
                try { await saveName(value); setSaved({ before: name, value }); close(); }
                catch (error) { setEdit({ ...edit, busy: false, error: error?.message || 译("保存失败") }); }
                finally { saving.current = false; }
            };
            if (edit) return h("form", { className: "bp-node-rename", onSubmit: save, onKeyDown: event => {
                if (event.key !== "Escape" || event.nativeEvent?.isComposing) return;
                event.preventDefault(); event.stopPropagation();
                if (!saving.current) close();
            } },
                h("input", { type: "text", "aria-label": 译("节点名称"), "aria-describedby": edit.error ? errorId : undefined,
                    maxLength: 60, autoFocus: true, readOnly: edit.busy, value: edit.value, onFocus: event => event.target.select(),
                    onChange: event => setEdit({ ...edit, value: event.target.value, error: "" }) }),
                h("button", { type: "submit", disabled: edit.busy, title: 译("保存"), "aria-label": 译("保存") }, "✓"),
                h("button", { type: "button", disabled: edit.busy, title: 译("取消"), "aria-label": 译("取消"), onClick: close }, "×"),
                edit.error ? h("p", { id: errorId, role: "alert", className: "bp-node-rename-error" }, edit.error) : null);
            return h("button", { type: "button", className: "bp-node-edit", title: 译("重命名节点"), "aria-label": 译("重命名节点"),
                ref: el => { if (el && restoreFocus.current) { restoreFocus.current = false; el.focus(); } },
                onClick: () => setEdit({ value: visibleName, busy: false, error: "" }) },
                h("b", {}, visibleName),
                h("svg", { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8,
                    strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
                    h("path", { d: "m4 20 4-.8L20 7l-3-3L4.8 16.2 4 20ZM15 6l3 3" })));
        }
        // 节点信息＝档案和张力流（新结构 11-05），具体内容按需读取。
        function NodeDocument({ doc, sessionId, tree, status, onSaved, openFile, openRelatedNode, focusRequest, onBack, backStatus, active }) {
            const found = useNodeOfSession(doc ? undefined : sessionId, tree);
            const current = doc || found.node;
            if (!current) return found.empty ? null : h("div", { className: "bp-tab-empty" }, found.message || 译("在图纸上点一个节点，这里显示它的节点信息。"));
            return h(NodeDocumentBody, { key: `${current.root}#${current.id}`, doc: current, tree: tree?.project === current.root ? tree : null, status, onSaved, openFile, openRelatedNode, focusRequest, onBack, backStatus, active });
        }
        // 没在图纸上选节点时，按当前会话从项目树反查它是哪个节点；结果按会话记住，不反复请求。
        const nodeOfSession = new Map();
        function useNodeOfSession(sessionId, tree, allowLookup = true) {
            const known = react.useMemo(() => 节点文档Of(tree, sessionId), [tree, sessionId]);
            const [state, setState] = react.useState(null);
            react.useEffect(() => {
                if (!sessionId || known || !allowLookup || nodeOfSession.has(sessionId)) return;
                const controller = new AbortController();
                setState({ sessionId, message: 译("正在查这个会话属于哪个节点…") });
                void readStudio("history", { session: sessionId, 要: "树", 首屏: "1" }, controller.signal).then(data => {
                    if (controller.signal.aborted) return;
                    // 和图纸同一判法：会话行带 projectRootSession 才是项目里的会话（非项目会话也会返回一棵只有自己的树）。
                    const project = data.sessions?.find(row => row.id === sessionId)?.projectRootSession;
                    const node = project ? 节点文档Of(data.lineage?.tree, sessionId) : null;
                    const result = node ? { node }
                        : { empty: true };
                    nodeOfSession.set(sessionId, result);
                    if (nodeOfSession.size > 192) nodeOfSession.delete(nodeOfSession.keys().next().value);
                    setState({ sessionId, ...result });
                }).catch(error => { if (!controller.signal.aborted) setState({ sessionId, message: error.message }); });
                return () => controller.abort();
            }, [sessionId, known, allowLookup]);
            if (known) return { node: known };
            if (!allowLookup || !sessionId) return {};
            return nodeOfSession.get(sessionId) || (state?.sessionId === sessionId ? state : {});
        }
        const readStudio = (api, query, signal) => {
            if (api === "history" && query.要 === "树" && query.首屏 === "1") return 共用图纸读取(query.session, { signal });
            return fetch(`/studio/api/${api}?` + new URLSearchParams(query), { credentials: "same-origin", signal }).then(async response => {
            const data = await response.json().catch(() => null);
            if (!response.ok || !data?.ok) throw new Error(data?.message || 译("读取失败（HTTP {status}）", { status: response.status }));
            return data;
        });
        };

		//#endregion
