// 搬来的 context 计量（ContextMeter）要用的浮窗定位：dsh 0.2.1 的 primitives 里有 useAnchoredPosition，
// 0.2.2 撤了（新版改成 CSS anchor 定位）。照 0.2.1 原样留一份在这里，生成器把调用换到这份上，两版都能跑。
// 原文：@deepseek-ai/dsh-client-ui-primitives 0.2.1-alpha.2 lib/types/useAnchoredPosition.js，许可见 DSH许可证.txt。
const 锚定位置 = (() => {
	function overlayTopMargin(min) {
		const root = document.documentElement;
		const clearance = Number.parseFloat(getComputedStyle(root).getPropertyValue("--dsh-frame-top-clearance"));
		if (Number.isNaN(clearance)) return min;
		return Math.max(min, (root.hasAttribute("data-fullscreen") ? 0 : clearance) + 20);
	}
	return function useAnchoredPosition(options) {
		const { open, anchorRef, panelRef, side = "bottom", align = "start", gap, margin } = options;
		const [position, setPosition] = (0, react.useState)(null);
		(0, react.useLayoutEffect)(() => {
			if (!open) {
				setPosition(null);
				return;
			}
			const place = () => {
				const rect = anchorRef.current?.getBoundingClientRect();
				if (rect === void 0) return;
				const panel = panelRef.current;
				const width = panel?.offsetWidth ?? 0;
				const height = panel?.offsetHeight ?? 0;
				let left = align === "end" ? rect.right - width : rect.left;
				let top = side === "top" ? rect.top - gap - height : rect.bottom + gap;
				if (width > 0) left = Math.min(Math.max(left, margin), window.innerWidth - width - margin);
				if (height > 0) top = Math.min(Math.max(top, overlayTopMargin(margin)), window.innerHeight - height - margin);
				setPosition({ left, top });
			};
			place();
			window.addEventListener("scroll", place, true);
			window.addEventListener("resize", place);
			const panel = panelRef.current;
			let observer = null;
			if (typeof ResizeObserver !== "undefined" && panel !== null) {
				observer = new ResizeObserver(place);
				observer.observe(panel);
			}
			return () => {
				observer?.disconnect();
				window.removeEventListener("scroll", place, true);
				window.removeEventListener("resize", place);
			};
		}, [open, anchorRef, panelRef, side, align, gap, margin]);
		return position;
	};
})();
