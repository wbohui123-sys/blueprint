// 两个方标共用 Blueprint 原稿 32px B 标的笔宽、坐标和缩放。
const blueprintWordmark = "BLUEPRINT_WORDMARK";
function 品牌方标(d) {
    return h("svg", { viewBox: "0 0 20 20", fill: "none", "aria-hidden": true, focusable: false },
        h("g", { transform: "translate(5.5 4) scale(1.2)" },
            h("path", { d, stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "square", strokeLinejoin: "miter" })));
}
function BlueprintLogo({ square = false }) {
    return square ? 品牌方标("M2.8 5H7.5V10H0V0H7V5") :
        h("span", { "aria-hidden": true, dangerouslySetInnerHTML: { __html: blueprintWordmark } });
}

function PrinthubLogo() {
    return h(react.Fragment, null,
        h("span", { className:"bp-brand-full", "aria-hidden":true, dangerouslySetInnerHTML:{ __html:"PRINTHUB_WORDMARK" } }),
        h("span", { className:"bp-brand-compact", "aria-hidden":true }, 品牌方标("M0 10V0H7.5V5H2.8")));
}

// 收起只改变窗壳；内容始终保持原尺寸和挂载，缩放/淡出时不挤压文字，也不重建 dsh 会话。
function BlueprintLeftWindow({ open, setOpen, tile, grips, focusOnOpen = false, logoLabel, children }) {
    const logoRef = react.useRef(null);
    const contentId = react.useId();
    const { width, height, left, top } = tile.style;
    const label = !open && logoLabel;
    const side = 50;
    const right = tile["data-side"] === "r";
    react.useLayoutEffect(() => {
        if (!open || focusOnOpen) logoRef.current?.focus({ preventScroll: true });
    }, [open, focusOnOpen]);
    return h("div", { ...tile, className: "bp-left", "data-open": open ? "" : undefined, "data-compact": width < 450 ? "" : undefined,
        "data-home-config": label ? "" : undefined,
        style: { ...tile.style, width: open ? width : side, height: open ? height : side,
            left: open || !right ? left : left + width - side, top,
            "--bp-window-width": width - 2 + "px", "--bp-window-height": height - 2 + "px" } },
        open ? grips : null,
        h("section", { className: "bp-win bp-left-panel" },
            h("div", { id: contentId, className: "bp-left-content", inert: open ? undefined : "", "aria-hidden": open ? undefined : true }, children),
            h("button", { ref: logoRef, className: "bp-logo-toggle", type: "button",
                "aria-label": label || (open ? 译("收起 Blueprint 左窗") : 译("展开 Blueprint 左窗")),
                title: label || (open ? 译("点击收起，拖动移动面板") : 译("点击展开，拖动移动面板")), "aria-expanded": open, "aria-controls": contentId,
                onClick: () => setOpen(!open) }, h(BlueprintLogo, { square: true }))));
}
