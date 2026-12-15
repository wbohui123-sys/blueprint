// 长标共用 viewer/blueprint-wordmark.svg；方标取用户 Logo 文件里的 32px B 标。
const blueprintWordmark = "BLUEPRINT_WORDMARK";
function BlueprintLogo({ square = false }) {
    return square ? h("svg", { viewBox: "0 0 20 20", fill: "none", "aria-hidden": true, focusable: false },
        h("g", { transform: "translate(5.5 4) scale(1.2)" },
            h("path", { d: "M2.8 5H7.5V10H0V0H7V5", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "square", strokeLinejoin: "miter" }))) :
        h("span", { "aria-hidden": true, dangerouslySetInnerHTML: { __html: blueprintWordmark } });
}

// 收起只改变窗壳；内容始终保持原尺寸和挂载，缩放/淡出时不挤压文字，也不重建 dsh 会话。
function BlueprintLeftWindow({ open, setOpen, tile, grips, focusOnOpen = false, children }) {
    const logoRef = react.useRef(null);
    const contentId = react.useId();
    const { width, height, left, top } = tile.style;
    const right = tile["data-side"] === "r";
    react.useLayoutEffect(() => {
        if (!open || focusOnOpen) logoRef.current?.focus({ preventScroll: true });
    }, [open, focusOnOpen]);
    return h("div", { ...tile, className: "bp-left", "data-open": open ? "" : undefined, "data-compact": width < 450 ? "" : undefined,
        style: { ...tile.style, width: open ? width : 50, height: open ? height : 50,
            left: open || !right ? left : left + width - 50, top,
            "--bp-window-width": width - 2 + "px", "--bp-window-height": height - 2 + "px" } },
        open ? grips : null,
        h("section", { className: "bp-win bp-left-panel" },
            h("div", { id: contentId, className: "bp-left-content", inert: open ? undefined : "", "aria-hidden": open ? undefined : true }, children),
            h("button", { ref: logoRef, className: "bp-logo-toggle", type: "button", "aria-label": open ? 译("收起 Blueprint 左窗") : 译("展开 Blueprint 左窗"),
                title: open ? 译("点击收起，拖动移动面板") : 译("点击展开，拖动移动面板"), "aria-expanded": open, "aria-controls": contentId,
                onClick: () => setOpen(!open) }, h(BlueprintLogo, { square: true }))));
}
