// 补齐原生 Chat 的底部跟随：正文增高不改变阅读意图，到达增高前的底部也算恢复跟随。
// 会话、历史分页、阅读位置与「回到底部」按钮继续由 dsh 管理。
export function 连接对话滚动(column) {
    const list = column?.parentElement, root = list?.parentElement;
    const scroller = list?.closest('[data-conversation-scroll]') || list;
    if (!scroller || !root) return () => {};
    let following = null, previous = null, frame = 0;
    const sync = () => {
        if (!scroller.clientHeight || !column.getClientRects().length) { previous = null; return; }
        const metrics = { top: scroller.scrollTop, floor: Math.max(0, scroller.scrollHeight - scroller.clientHeight) };
        if (following === null) following = root.hasAttribute('data-chat-following-tail') || Math.abs(metrics.top - metrics.floor) <= 1;
        if (previous) {
            const movedUp = metrics.top < Math.min(previous.top, metrics.floor) - .5;
            const reachedPreviousFloor = metrics.top > previous.top + .5 && Math.abs(metrics.top - previous.floor) <= 1;
            if (movedUp) following = false;
            else if (reachedPreviousFloor) following = true;
        }
        if (Math.abs(metrics.top - metrics.floor) <= 1) following = true;
        if (following && metrics.top !== metrics.floor) scroller.scrollTop = metrics.floor;
        previous = { top: scroller.scrollTop, floor: metrics.floor };
    };
    const schedule = () => {
        if (!frame) frame = requestAnimationFrame(() => { frame = 0; sync(); });
    };
    const onScroll = event => { if (event.target === scroller) sync(); };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    const observer = new ResizeObserver(schedule);
    observer.observe(column); observer.observe(scroller);
    const composer = scroller.querySelector('[data-composer-seat]');
    if (composer) observer.observe(composer);
    schedule();
    const 停免排 = 连接看过免排(column, scroller);
    return () => {
        停免排();
        observer.disconnect();
        scroller.removeEventListener('scroll', onScroll);
        if (frame) cancelAnimationFrame(frame);
    };
}

// 对话开着只增不减：看一个节点跑一小时，对话区约 4 万个元素，每来一片输出整列重排 11ms → 48ms（11-08 实测）。
// 在屏幕上出现过的行记一个 data-bp-seen，CSS 让它在屏幕外跳过排版（content-visibility:auto），翻回来按浏览器记住的真实高度占位。
// 没出现过的行照常排版：Safari 26 没有滚动锚定，按估计高度占位的行一进屏幕就改高，往上翻会跳。
// 看过的行在屏幕外时内容又变了（材料卡片晚到、图片晚加载），记住的高度就旧了：先撤掉记号让它照常排版，下次进屏幕再记上。
export function 连接看过免排(column, scroller) {
    if (typeof IntersectionObserver === 'undefined' || typeof MutationObserver === 'undefined') return () => {};
    const 行 = '[data-chat-flow-key]', 记号 = 'data-bp-seen';
    const 在屏 = new WeakSet();
    // 记号打上、还没按新规则画过一帧就滚走的行，浏览器没记住它的高度；把这一刻量到的高度一起记上当占位。
    const seen = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (!entry.isIntersecting) { 在屏.delete(entry.target); continue; }
            在屏.add(entry.target);
            entry.target.style.setProperty('--bp-seen-h', entry.boundingClientRect.height + 'px');
            entry.target.setAttribute(记号, '');
        }
    }, { root: scroller });
    const rowsIn = node => node?.nodeType !== 1 ? [] : node.matches(行) ? [node, ...node.querySelectorAll(行)] : node.querySelectorAll(行);
    const 撤 = node => {
        const element = node?.nodeType === 1 ? node : node?.parentElement;
        for (let row = element?.closest(`[${记号}]`); row && column.contains(row); row = row.parentElement?.closest(`[${记号}]`)) {
            if (!在屏.has(row)) row.removeAttribute(记号);
        }
    };
    for (const row of rowsIn(column)) seen.observe(row);
    const changes = new MutationObserver(records => {
        for (const record of records) {
            撤(record.target);
            for (const node of record.addedNodes) for (const row of rowsIn(node)) seen.observe(row);
            for (const node of record.removedNodes) for (const row of rowsIn(node)) seen.unobserve(row);
        }
    });
    changes.observe(column, { childList: true, subtree: true, characterData: true });
    const loaded = event => 撤(event.target);
    column.addEventListener('load', loaded, true);
    return () => { changes.disconnect(); seen.disconnect(); column.removeEventListener('load', loaded, true); };
}
