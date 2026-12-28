// dsh 负责会话与交互；Blueprint 只组织阅读层。原装组件由生成器按 region 搬入本闭包。
const blueprintPolicy = Object.freeze({ foldCompletedTurns: false, stepGrouping: "collapsed", liveProcessDetail: true,
    settledReasoningPreview: false, collapseTiming: "completion" });
const useBlueprintPresentation = (select = value => value) => select(blueprintPolicy);

// 认工具名字的形状，沿用 viewer/stream-render.js 的动词顺序与判法。
const 动词序 = ["think", "read", "see", "search", "fetch", "run", "make", "write", "edit", "log", "spawn", "ask", "note", "call"];
const 工具动词 = name => verbOf({ classList: { contains: () => false }, dataset: { tool: name } });
const 参数文件 = 参数里的文件;
function 调用参数(tool) {
    try { const value = JSON.parse(tool.call?.argsRaw ?? tool.argsRaw ?? "{}"); return value && typeof value === "object" ? value : {}; } catch { return {}; }
}
const 回执文 = tool => Array.isArray(tool.content) ? tool.content.filter(block => block.type === 'text').map(block => block.text).join('\n')
    : typeof tool.content === 'string' ? tool.content : '';
function 过程索引(snapshot, members = []) {
    const counts = {}, files = new Map(), handoffs = [], asks = [], dispatched = [], seen = new Set(), workRecords = new Set();
    let failed = 0;
    const visit = tool => {
        if (!tool || seen.has(tool.callId)) return;
        seen.add(tool.callId);
        const raw = 调用参数(tool);
        const wrapped = (tool.name ?? tool.call?.name) === "call_tool" && typeof raw.name === "string";
        const name = wrapped ? raw.name : tool.name ?? tool.call?.name;
        let args = wrapped ? raw.arguments ?? {} : raw;
        if (typeof args === "string") { try { args = JSON.parse(args); } catch { args = {}; } }
        if (!args || typeof args !== "object") args = {};
        const verb = 工具动词(name);
        counts[verb] = (counts[verb] || 0) + 1;
        if (tool.isError) failed++;
        const settled = tool.kind === "tool-result" && !tool.isError;
        // 0 号派出以后，从 divide 回执里取「已交给……」这一行，放在对话的交接处。
        const 派出行 = settled && name === 'divide' ? /^已交给 .+$/m.exec(回执文(tool))?.[0] : null;
        if (派出行) dispatched.push({ id: tool.callId, text: 派出行 });
        if (settled && (name === 'next' || name === 'finish')) {
            const receipt = 回执文(tool);
            const question = /这一问记作 (Q\d+)/.exec(receipt);
            const review = /回来看的单子（(V\d+)）/.exec(receipt);
            if (question) workRecords.add(question[1]);
            if (review) workRecords.add(review[1]);
            if (!question && !/用户刚说了话/.test(receipt) && !args.wrong_stage && Array.isArray(args.items_done)) {
                for (const item of args.items_done) if (/^L\d+$/.test(item?.id)) workRecords.add(item.id);
            }
        }
        if (settled && ["write", "edit", "make"].includes(verb) && !/(^|_)(delete|remove|rename|move)(_|$)/.test(name || "")) {
            for (const path of 参数文件(args)) files.set(path, verb);
        }
        // finish、next 的 ask_user 为 true（11-07）：问题就是这一步的正文，橙色标记画在正文上（BlueprintMaterialNode），这里不另摆；这次交的不算，不画成交回。
        // 关键审核停下的（11-06）：回执末尾跟着摆给用户的那张卡（图景、要认的几处），卡不在正文里，照卡摆。
        const 交接类 = /^(finish|next)$/.test(name || "");
        const card = settled && 交接类 ? /\n摆给用户的是这一张：\n([\s\S]+)$/.exec(回执文(tool))?.[1]?.trim() || "" : "";
        if (card) asks.push({ id: tool.callId, text: card });
        // next 的 summary（11-11 流 135）：交一段的说明是必填参数，照交回的样子画一张，标"这一段"，默认展开（流 143；流 145、146 挪走过，流 147 恢复）。
        else if (settled && !(交接类 && args.ask_user === true) && (name === "next" || /(^|_)(finish|complete|deliver|present_artifact)$/.test(name || ""))) {
            // finish 的 report（流 151）：交回说明也是必填参数，照交回画。
            const text = name === "next" ? args.summary : args.report ?? args.handoff ?? args.summary ?? args.description;
            if (typeof text === "string" && text.trim()) handoffs.push({ id: tool.callId, title: text.trim().split("\n")[0], text, ...(name === "next" ? { stage: true } : {}) });
            if (name === "present_artifact") for (const path of 参数文件(args)) files.set(path, "交付");
        }
        for (const child of tool.subCalls || []) visit(child);
    };
    for (const member of members) {
        const node = snapshot.nodes.get(member.key);
        if (!node) continue;
        if (node.kind === "assistant-step" && member.groupPart !== "response") {
            const n = node.data.blocks.filter(block => block.kind === "reasoning" && block.text.trim()).length;
            if (n) counts.think = (counts.think || 0) + n;
        }
        if (node.kind === "tool-call") visit(node.data.root);
        else if (node.kind !== "assistant-step") counts.note = (counts.note || 0) + 1;
    }
    return { counts, files: [...files], handoffs, asks, dispatched, failed, workRecords: [...workRecords] };
}
// 快照每收到一片流式输出都会换新；过程组只取本组成员节点，成员没变就沿用上一份，组头和出口不随整段历史重算。
function 本组节点(snapshot, members = []) {
    return members.map(member => snapshot.nodes.get(member.key));
}
const 同组节点 = (a, b) => a.length === b.length && a.every((node, i) => node === b[i]);
function use本组(useChat, members) {
    const nodes = useChat(snapshot => 本组节点(snapshot, members), 同组节点);
    return react.useMemo(() => ({ nodes: new Map((members || []).map((member, i) => [member.key, nodes[i]])) }), [nodes, members]);
}
// 只读当前轮的原生节点：思考、输出和工具执行各有自己的运行状态。
// 上方仍沿原过程组折叠；底部只在当前确实为思考时提供展开入口。
function 运行阶段(snapshot) {
    const turnId = snapshot.timeline?.turnOrder?.at(-1);
    const turn = snapshot.timeline?.turns?.get(turnId);
    const startTime = turn?.start?.time;
    const waiting = { key: "wait:" + (turnId ?? ""), kind: "wait", label: 译("等待模型"), text: "", startTime };
    if (turn?.status !== "open") return { ...waiting, label: 译("运行中") };
    const keys = snapshot.locations?.getTurn(turnId) || [];
    let assistant, tool;
    const seen = new Set();
    const visit = call => {
        if (!call || seen.has(call.callId)) return;
        seen.add(call.callId);
        if (call.kind !== "tool-result" && (call.phase === "start" || call.phase === "preparing")
            && (!tool || (call.time || 0) >= (tool.time || 0))) tool = call;
        for (const child of call.subCalls || []) visit(child);
    };
    for (const key of keys) {
        const node = snapshot.nodes.get(key);
        if (node?.kind === "tool-call") visit(node.data.root);
        else if (node?.kind === "assistant-step" && node.data.status === "running") assistant = node;
    }
    if (tool) return { key: "tool:" + tool.callId + ":" + tool.phase, kind: "tool", text: "", startTime, since: tool.time,
        label: tool.phase === "preparing" ? 译("准备工具") : /^subagent(?:_|$)/.test(tool.name || "") ? 译("等待子代理") : 译("执行中") };
    if (assistant) {
        const blocks = assistant.data.blocks, index = blocks.length - 1, block = blocks[index];
        const key = assistant.key + ":" + index;
        if (block?.kind === "reasoning") return { key: "think:" + key, kind: "think", label: "thinking....", text: block.text,
            startTime, since: index === 0 ? assistant.data.time : undefined };
        if (block?.kind === "text") return { key: "text:" + key, kind: "text", label: 译("输出中"), text: "", startTime,
            since: index === 0 ? assistant.data.time : undefined };
        if (block?.kind === "tool-call") return { key: "prepare:" + key, kind: "tool", label: 译("准备工具"), text: "", startTime };
    }
    return waiting;
}
const 同一运行阶段 = (a, b) => a.key === b.key && a.label === b.label && a.text === b.text && a.since === b.since && a.startTime === b.startTime;
// NativeChatFlow 只保留原待发消息；它的通用整轮 running 行由下方带真实阶段的活条接替。
const 不画原生运行条 = snapshot => snapshot.running ? { ...snapshot, running: false } : snapshot;
function BlueprintLiveActivity({ sessionId, useSession, useChat, t }) {
    const running = useSession(snapshot => snapshot.running);
    const phase = useChat(运行阶段, 同一运行阶段);
    const phaseKey = sessionId + ":" + phase.key;
    const clock = react.useRef(null);
    if (clock.current?.key !== phaseKey || clock.current.running !== running) clock.current = { key: phaseKey, running, since: phase.since || Date.now() };
    const [now, setNow] = react.useState(Date.now);
    react.useEffect(() => {
        if (!running) return;
        setNow(Date.now());
        const timer = setInterval(() => setNow(Date.now()), LIVE_RUN_CLOCK_INTERVAL_MS);
        return () => clearInterval(timer);
    }, [running, sessionId]);
    const currentPhase = clock.current;
    const [openPhase, setOpenPhase] = react.useState(null);
    const expandable = phase.kind === "think", expanded = expandable && openPhase === currentPhase;
    const elapsed = formatRunDuration(Math.max(0, now - clock.current.since), t).map(part => part.text).join("");
    const total = phase.startTime ? formatRunDuration(Math.max(0, now - phase.startTime), t).map(part => part.text).join("") : "";
    const bodyId = react.useId();
    if (!running) return null;
    return h("div", { className: ChatView_module_css_default.running + " bp-live-activity", "data-chat-running": "", "data-live-phase": phase.kind },
        h("span", { className: "bp-live-announcement", role: "status", "aria-live": "polite", "aria-atomic": true }, phase.label),
        h("span", { className: ChatView_module_css_default.runningDivider, "aria-hidden": true }),
        h(expandable ? "button" : "span", { className: ChatView_module_css_default.runningContent + " bp-live-head",
            ...(expandable ? { type: "button", "aria-expanded": expanded, "aria-controls": bodyId,
                onClick: () => setOpenPhase(expanded ? null : currentPhase) } : {}),
            title: 译("当前环节耗时") + (total ? 译("；本轮总耗时 {time}", { time: total }) : "") },
            h("span", { className: ChatView_module_css_default.runningIcon, "aria-hidden": true }, h("span")),
            h("span", { className: "bp-live-label" }, phase.label),
            h("span", { className: "bp-live-time" }, elapsed),
            expandable ? h("span", { className: "bp-live-toggle", "aria-hidden": true }, expanded ? "−" : "+") : null),
        expandable ? h("div", { className: "bp-live-think-body", id: bodyId, hidden: !expanded }, expanded ? phase.text || 译("等待思考内容…") : null) : null);
}
function 过程标题({ index }) {
    const verbs = 动词序.filter(verb => index.counts[verb]);
    return h("span", { className: "bp-process-index" },
        verbs.map((verb, i) => h(react.Fragment, { key: verb }, i ? h("span", { className: "dot" }) : null,
            h("span", { className: "gv" + (verb === "think" ? " hot" : "") }, verb + " " + index.counts[verb]))),
        index.failed ? h("span", { className: "gbad" }, index.failed + " failed") : null);
}
function 等你回答标签() {
    return h("span", { className: "bp-ask-label" },
        h("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.4,
            strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
            h("path", { d: "M2 3h12v8H7l-3 2v-2H2zM5 7h6" })),
        译("等你回答"));
}
// 这一步的正文在问用户（11-07）：同一步调了 next／finish，ask_user 为 true。问题就是正文，橙色标记画在正文上。
function 正文在问(node) {
    return (node?.data?.blocks || []).some(block => {
        if (block.kind !== "tool-call") return false;
        let args = {};
        try { args = JSON.parse(block.argsRaw || "{}") || {}; } catch { return false; }
        const wrapped = block.name === "call_tool" && typeof args.name === "string";
        const name = wrapped ? args.name : block.name;
        let inner = wrapped ? args.arguments : args;
        if (typeof inner === "string") { try { inner = JSON.parse(inner); } catch { inner = {}; } }
        return /^(next|finish)$/.test(name || "") && inner?.ask_user === true;
    });
}
function 后面有用户的话(snapshot, key) {
    const order = snapshot?.order || [];
    for (let i = order.indexOf(key) + 1; i > 0 && i < order.length; i++) {
        const kind = snapshot.nodes.get(order[i])?.kind;
        if (kind === "user" || kind === "steering") return true;
    }
    return false;
}
function 派出回执({ item }) {
    const recipient = /^已交给 (.+)。接下来可以说新的事；要聊这件，在图上点它，直接跟它说。$/.exec(item.text)?.[1];
    return h("div", { className: "bp-dispatch-divider", "data-phase-line": "dispatched", role: "note" },
        h("div", { className: "bp-dispatch-heading" }, h("strong", {}, 译("已派出"))),
        recipient ? h("div", { className: "bp-dispatch-recipient" }, 译("已交给 {node}", { node: recipient })) : null,
        h("div", { className: "bp-dispatch-guide" },
            recipient ? 译("在图纸上点击接手节点可继续跟进。这里可以继续交代新任务。") : item.text));
}
// 写过、后来被删掉的文件（11-26 用户截图：点开只弹「文件不存在」）：状态写「已删除」，名字和箭头淡下去，点了只说一句，不再开一个空页。
function 过程文件行({ path, verb, 删了, openFile, setError }) {
    const name = path.split(/[\\/]/).pop() || path;
    const action = 删了 ? 译("已删除") : ({ write: 译("已写入"), edit: 译("已修改"), make: 译("已生成"), "交付": 译("已交付") })[verb] || 译("已更新");
    return h("button", {
        key: path, type: "button", className: "bp-process-file" + (删了 ? " is-gone" : ""), title: 删了 ? 译("{path}（这个文件已经删掉了）", { path }) : path,
        "aria-label": 删了 ? 译("{path}：这个文件已经删掉了", { path }) : 译("{action}：{path}，打开文件", { action, path }), "aria-disabled": 删了 ? "true" : undefined,
        onClick: 删了 ? () => setError(译("这个文件已经删掉了")) : () => { setError(""); Promise.resolve().then(() => openFile(path)).catch(err => setError(err.message || String(err))); }
    }, h("svg", { className: "bp-process-file-icon", "aria-hidden": true, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" },
        h("path", { d: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" }), h("path", { d: "M14 3v6h6M8 13h8M8 17h5" })),
    h("span", { className: "bp-process-file-name" }, name),
    h("span", { className: "bp-process-file-action" }, action),
    h("span", { className: "bp-process-file-open", "aria-hidden": true }, "↗"));
}
function 过程出口({ members, useChat, openFile }) {
    const snapshot = use本组(useChat, members);
    const index = react.useMemo(() => 过程索引(snapshot, members), [snapshot, members]);
    const [error, setError] = react.useState("");
    const feed = react.useContext(BlueprintMaterialContext);
    const materials = 过程材料(feed?.index, snapshot, members);
    const materialPaths = new Set(materials.map(entry => entry.item.path));
    const files = index.files.filter(([path]) => !materialPaths.has(path));
    const 删了 = use已删文件(files.map(([path]) => path), feed?.查文件);
    if (!files.length && !index.handoffs.length && !index.asks.length && !index.dispatched.length && !materials.length && !index.workRecords.length) return null;
    const visibleRecords = index.workRecords.filter(id => !/^Q\d+$/.test(id));
    return h("div", { className: "bp-process-results", "data-bp-work-records": index.workRecords.join(' ') || undefined },
        visibleRecords.length ? h("span", { className: "bp-work-record-ref" }, visibleRecords.join(' · ')) : null,
        files.length ? h("div", { className: "bp-process-files" }, files.map(([path, verb]) => 过程文件行({ path, verb, 删了: 删了.has(path), openFile, setError }))) : null,
        index.handoffs.map(item => h("details", { key: item.id, className: "bp-handoff", open: item.stage ? true : undefined },
            h("summary", {}, h("span", { className: "k" }, item.stage ? 译("这一段") : 译("交回")), h("span", {}, item.title)), h("div", { className: "bp-handoff-text" }, item.text))),
        h(BlueprintChatMaterialList, { entries: materials, feed }),
        index.asks.map(item => h("div", { key: item.id, className: "bp-ask", role: "note" },
            h(等你回答标签), h("div", { className: "bp-ask-text" }, item.text))),
        index.dispatched.map(item => h(派出回执, { key: item.id, item })),
        error ? h("div", { role: "alert", className: "bp-file-error" }, error) : null);
}
function 轮尾读数({ node }) {
    const turn = node.location.turn;
    const start = turn.start?.time, end = turn.end?.time;
    const seconds = typeof start === "number" && typeof end === "number" ? Math.max(0, Math.round((end - start) / 1000)) : null;
    const reason = turn.end?.data.reason.kind;
    const parts = [];
    // blocked：orient 交了，这一轮由机器停下（流 143），不是出错，不标。
    if (reason && !["completed", "complete", "finished", "blocked"].includes(reason)) parts.push(reason);
    if (seconds !== null) parts.push("took " + (seconds < 60 ? seconds + "s" : Math.floor(seconds / 60) + "m" + seconds % 60 + "s"));
    const steps = turn.steps?.length;
    if (steps) parts.push(steps + " steps");
    return h("span", { className: "bp-turn-reading", title: parts.join(" · ") }, parts.join(" · "));
}

// 轮尾改动卡折成一行（11-14 用户选 C）：+／− 就地开合文件行。框架.js 用 :has 认这颗按钮的 aria-expanded，
// 不改 dsh 的节点和卡片；只在多文件卡排在轮尾第一块时露出来。不记开合，重新挂载是收着的。
function 改动开合() {
    const [open, setOpen] = react.useState(false);
    const label = open ? 译("收起改动文件") : 译("展开改动文件");
    return h("button", { type: "button", className: "bp-files-fold", "aria-expanded": open, "aria-label": label, title: label,
        onClick: () => setOpen(value => !value) });
}

// 阶段分界线（2026-10-19 用户定：左侧黑签、只写英文、只在换阶段的地方画）。11-14 起认选择机换的段，线上写应对的机器名：
// - 系统节点每轮开头插进来的那一段：来源 plugin:blueprint-selector、带应对名（host/src/selector.js）。dsh 对话列表不显示插入的上下文
//   （isVisibleChatNode），它不在 order 里，只在节点存储里，带着它属于第几轮。线画在引出它的那行（叫醒行或用户的话）下面。
// - hand_back 交回一段时，下一段是工具结果：结果的 meta 里带应对名（不给模型）。线画在 hand_back 那一行之后。
// 同一段连着只画第一条；没选中的轮不画。模型读的文字不变。旧选择机的「【环节：x】」插页不再认（旧项目不兼容）。
const 应对来路 = "plugin:blueprint-selector";
function 阶段页(node) {
    if (node?.kind === "tool-call") {
        const root = node.data?.root;
        const stage = root?.kind === "tool-result" && root.name === "hand_back" ? root.meta?.应对 : undefined;
        return typeof stage === "string" && stage ? { stage, note: "", 中途: true } : null;
    }
    const data = node?.data ?? node;
    if (data?.source?.kind !== 应对来路) return null;
    const stage = data.source.应对;
    return typeof stage === "string" && stage ? { stage, note: "" } : null;
}
function 轮号(node) {
    const location = node?.location;
    return location?.kind === "turn" || location?.kind === "step" ? location.turn?.turn : undefined;
}
const 开头类 = new Set(["user", "turn-trigger"]);
// 节点身份那一行：系统发给它的页里机器写的"你是 M1「……」，Mission……"那一句，取最新一页的；"现在这一段""手上几件活"会变，去掉。摆在对话开头第一块，跟着对话滚（流 147）。
function 身份行(node) {
    const data = node?.data;
    if (data?.source?.kind !== "plugin:blueprint") return "";
    const text = (data.content || []).filter(block => block.type === "text").map(block => block.text).join("\n");
    const line = /^你是 \S+「[^\n]*$/m.exec(text)?.[0] || "";
    return line.replace(/现在这一段：[^。]*。/, "").replace(/手上 \d+ 件活。/, "").trim();
}
const 序号 = node => node.anchorSeq ?? node.data?.seq ?? 0;
// 快照的 order 只在可见节点增减时换新；流式输出只改节点内容，同一份 order 直接用上次的结果，不在每片输出里扫整个存储。
// 阶段页在一步开头插进来，模型一开口就有新的可见节点，线随之出现。
// 换了阶段的每一页记在它前面最近的那行开头（可见的叫醒行、用户的话）的键上，一行开头只记一条；前面没有开头的，记在它那一轮的轮号上。
const 切换缓存 = new WeakMap();
function 阶段切换(snapshot) {
    const order = snapshot?.order || [];
    let 切换 = 切换缓存.get(order);
    if (切换) return 切换;
    const 可见 = new Set(order), 页们 = [], 开头们 = [];
    let 身份 = "", 身份序 = -1;
    for (const node of snapshot?.nodes?.values?.() || []) {
        const turn = 轮号(node);
        const 我 = 身份行(node);
        if (我 && 序号(node) > 身份序) { 身份 = 我; 身份序 = 序号(node); }
        const 页 = 阶段页(node);
        if (页?.中途) { 页们.push({ seq: 序号(node), turn, ...页 }); continue; }
        if (turn === undefined) continue;
        if (页) 页们.push({ seq: 序号(node), turn, ...页 });
        else if (开头类.has(node.kind) && 可见.has(node.key)) 开头们.push({ seq: 序号(node), key: node.key });
    }
    页们.sort((a, b) => a.seq - b.seq);
    开头们.sort((a, b) => a.seq - b.seq);
    切换 = new Map();
    let 上一个 = null;
    for (const 页 of 页们) {
        if (页.stage !== 上一个) {
            const 锚 = 开头们.filter(k => k.seq <= 页.seq).at(-1);
            // 同一轮里又换了一段（hand_back 交回一段，或一轮里又插了一段）：记在这一段的序号上，线画在它后面第一行的前面。
            const 键 = !页.中途 && !切换.has(锚 ? 锚.key : 页.turn) ? 锚 ? 锚.key : 页.turn : "seq:" + 页.seq;
            切换.set(键, 键 === "seq:" + 页.seq ? { stage: 页.stage, note: 页.note, seq: 页.seq } : { stage: 页.stage, note: 页.note });
        }
        上一个 = 页.stage;
    }
    if (身份) 切换.身份 = 身份;
    切换缓存.set(order, 切换);
    return 切换;
}
const 同一切换 = (a, b) => a === b || !!a && !!b && a.size === b.size && a.身份 === b.身份
    && [...a].every(([键, 线]) => b.get(键)?.stage === 线.stage && b.get(键)?.note === 线.note);
let 阶段上下文;
const 阶段上下文Of = () => 阶段上下文 ??= react.createContext(null);
// 生成器接在 ChatFlow 的收尾：引出换页的那行开头之后插一行分界线；几行开头连着时在最后一行之后；
// 一轮刚开始、后面还没有别的行时，线在末尾。线是对话列里单独的一行，不进过程组。
function 插阶段线(entries, rows, nodeStore, 切换) {
    if (!切换?.size && !切换?.身份) return rows;
    // 节点身份那一行：对话开头第一块，跟着对话滚（流 147）。
    const out = 切换.身份 ? [h("div", { key: "bp-node-ident", className: "bp-node-ident" }, 切换.身份)] : [], 画过 = new Set();
    let 待画 = null, 待画轮;
    const 一条 = (键, 线) => [h("div", { key: "bp-phase:" + 键, className: "bp-phase-line", "data-phase-line": 线.stage },
        h("span", {}, 线.stage), 线.note ? h("span", { className: "bp-phase-note" }, 线.note) : null)];
    const 画 = () => {
        if (待画 === null) return;
        画过.add(待画);
        out.push(...一条(待画, 切换.get(待画)));
        待画 = null;
    };
    // 一轮中途换的段：在序号排在那一页后面的第一行之前画；过程组认它的第一条（组的键里带着第一条的键）。还没有后面的行，就画在最后。
    const 中途 = [...切换].filter(([键]) => typeof 键 === "string" && 键.startsWith("seq:")).sort((a, b) => a[1].seq - b[1].seq);
    const 起点 = entry => {
        let key = entry.kind === "node" ? entry.key : undefined;
        if (entry.kind === "group") { try { key = JSON.parse(entry.key)?.[1]; } catch { key = undefined; } }
        const node = key === undefined ? undefined : nodeStore?.get(key);
        return node ? 序号(node) : undefined;
    };
    entries.forEach((entry, i) => {
        const node = entry.kind === "node" ? nodeStore?.get(entry.key) : undefined;
        const turn = 开头类.has(node?.kind) ? 轮号(node) : undefined;
        if (待画 !== null && turn !== 待画轮) 画();
        const 起 = 起点(entry);
        while (中途.length && 起 !== undefined && 中途[0][1].seq < 起) { const [键, 线] = 中途.shift(); out.push(...一条(键, 线)); }
        out.push(rows[i]);
        if (turn === undefined) return;
        const 键 = 切换.has(entry.key) ? entry.key : 切换.has(turn) ? turn : null;
        if (键 === null || 画过.has(键)) return;
        if (待画 !== null && 待画 !== 键) 画();
        待画 = 键; 待画轮 = turn;
    });
    画();
    for (const [键, 线] of 中途) out.push(...一条(键, 线));
    return out;
}

// 交回了的总分身把要做的事交给了新总分身（要求账新 4）：旧对话末尾留一行记号，这里画成可点的一行，刚写下时自动切过去。
const 交接来路 = "plugin:blueprint-handoff";
function 交接记号(node) {
    const data = node?.data ?? node, source = data?.source;
    return source?.kind === 交接来路 && typeof source.session === "string" && source.session
        ? { session: source.session, node: String(source.node ?? ""), time: data.time } : null;
}
// 记号写在旧对话末尾：只看最后几条，不在每片流式输出里扫整段历史。
function 末尾交接(snapshot, 看几条 = 8) {
    const order = snapshot?.order || [];
    for (let i = order.length - 1; i >= Math.max(0, order.length - 看几条); i--) {
        const 记号 = 交接记号(snapshot.nodes.get(order[i]));
        if (记号) return { ...记号, key: order[i] };
    }
    return null;
}
// 自动交接只认当前打开后收到的记号；成功打开才记已处理，回看历史不会被带走。
function 该自动切(记号, 打开时刻, 已切过) {
    return !!记号 && !已切过.has(记号.session) && 记号.time >= 打开时刻;
}
const 同一记号 = (a, b) => a?.key === b?.key;
const 空交接状态 = Object.freeze({ phase: "idle", error: "" });
function 创建交接导航({ refreshProjects, openSession, currentSession }) {
    const { createSnapshotStore } = require("@deepseek-ai/dsh-client-store");
    const state = createSnapshotStore({}), completed = new Set(), pending = new Map();
    let active = true;
    const write = (session, value) => { if (active) state.set({ ...state.getSnapshot(), [session]: value }); };
    function open(记号, { automatic = false, isCurrent = () => true } = {}) {
        if (!active || (automatic && (completed.has(记号.session) || !isCurrent()))) return Promise.resolve(false);
        if (pending.has(记号.session)) return pending.get(记号.session);
        const attempt = Promise.resolve().then(async () => {
            write(记号.session, { phase: "opening", error: "" });
            try {
                // 后台刚建出的会话还没进入项目目录；先认领，再走原生导航，避免闪回首页。
                await refreshProjects(记号.session);
                if (!active || (automatic && !isCurrent())) { write(记号.session, 空交接状态); return false; }
                await openSession(记号.session);
                completed.add(记号.session);
                write(记号.session, { phase: "done", error: "" });
                return true;
            } catch (error) {
                write(记号.session, { phase: "error", error: error.message || String(error) });
                return false;
            }
        }).finally(() => pending.delete(记号.session));
        pending.set(记号.session, attempt);
        return attempt;
    }
    return { state, completed, open, currentSession, dispose() { active = false; } };
}
let 交接上下文;
const 交接上下文Of = () => 交接上下文 ||= react.createContext(null);
function BlueprintHandoffNotice({ 记号, navigation }) {
    use界面语言(react);
    const snapshot = react.useSyncExternalStore(navigation.state.subscribe, navigation.state.getSnapshot);
    const status = snapshot[记号.session] || 空交接状态, opening = status.phase === "opening";
    return h("section", { className: "bp-handoff-notice", "aria-label": 译("任务交接"), "aria-busy": opening },
        h("div", { className: "bp-handoff-notice-row" },
            h("span", { className: "bp-handoff-notice-title", role: "status" }, 译("这条请求已交给 {n} 号新总分身", { n: 记号.node })),
            h("button", { type: "button", className: "bp-handed-to", disabled: opening, onClick: () => void navigation.open(记号) },
                opening ? 译("正在打开新分身…") : status.phase === "error" ? 译("重试打开 →") : 译("打开新分身 →"))),
        status.error ? h("p", { className: "bp-handoff-notice-error", role: "alert" },
            译("新分身已建立，打开失败：{error}", { error: status.error })) : null);
}
function 注册对话呈现(ctx, projectManager) {
    ctx.inject(["uiWorkspace", "sessions"], scope => 注册就绪对话呈现(scope, projectManager));
}
function 注册就绪对话呈现(ctx, projectManager) {
    const navigation = 创建交接导航({
        refreshProjects: session => projectManager.refreshBlueprintProjects(session),
        openSession: session => ctx.get("uiWorkspace").openSession(session),
        currentSession: () => Object.values(ctx.get("sessions").list.getSnapshot().byId)
            .find(session => (session.retainedBy.mainView ?? 0) > 0)?.id,
    });
    ctx.effect(() => () => navigation.dispose());
    // 保留原登记：dsh 的子槽只能声明一次，不能再登记一份 flow 去争它的子槽。
    // 只装饰原登记的 component，store、inject、子槽授权均仍归原包；卸载时还原。
    function 复用入口(name, key, wrap) {
        ctx.effect(() => {
            let current, original, decorated;
            const restore = () => { if (current && current.component === decorated) current.component = original; };
            const sync = () => {
                const native = ctx.slots.entries(name).find(entry => (key === undefined || entry.options.key === key || entry.options.id === key)
                    && (entry.options.priority ?? 0) === 0);
                if (current === native) return;
                restore(); current = native;
                if (!native) return;
                original = native.component;
                decorated = 按界面(original, wrap(original));   // 切到 dsh 原样时画原生那份（界面模式.js）
                native.component = decorated;
            };
            const unsubscribe = ctx.slots.subscribe(name, sync);
            sync();
            return () => { unsubscribe(); restore(); };
        });
    }
    // Blueprint 只有项目表单和真实分身对话；不挂载 dsh 的 Hero、新会话选项或居中输入框。
    复用入口("main.conversation", undefined, NativeConversation => function BlueprintConversation(props) {
        if (props.sessionId === undefined) return null;
        const renderFactorySlot = (name, content, options) => props.renderFactorySlot(name,
            name === "conversation.content" ? { ...content, hero: false, phase: content.phase === "hero" ? "active" : content.phase } : content, options);
        return h(NativeConversation, { ...props, renderFactorySlot });
    });
    复用入口("conversation.chat.flow", undefined, NativeChatFlow => function BlueprintChatFlow(props) {
        const anchor = react.useRef(null);
        react.useLayoutEffect(() => 连接对话滚动(anchor.current?.closest('[data-chat-flow]')), [props.sessionId]);
        // 待发消息仍交给原装 flow，只让底部这一条按当前实际阶段显示。
        const usePendingSession = react.useCallback((select = value => value, ...options) =>
            props.useSession(snapshot => select(不画原生运行条(snapshot)), ...options), [props.useSession]);
        const 打开 = react.useRef({ session: props.sessionId, time: Date.now() }), mounted = react.useRef(true);
        if (打开.current.session !== props.sessionId) 打开.current = { session: props.sessionId, time: Date.now() };
        react.useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
        const 记号 = props.useChat(末尾交接, 同一记号);
        react.useEffect(() => {
            if (!该自动切(记号, 打开.current.time, navigation.completed)) return;
            const isCurrent = () => mounted.current && 打开.current.session === props.sessionId
                && navigation.currentSession() === props.sessionId
                && !anchor.current?.parentElement?.closest('[hidden]');
            void navigation.open(记号, { automatic: true, isCurrent });
        }, [记号, props.sessionId]);
        const 切换 = props.useChat(阶段切换, 同一切换);
        return h(react.Fragment, null,
            h("span", { ref: anchor, hidden: true, "data-blueprint-chat-scroll": "" }),
            h(交接上下文Of().Provider, { value: 记号?.session || null },
                h(BlueprintChatMaterials, { sessionId: props.sessionId, useChat: props.useChat, ctx },
                    h(阶段上下文Of().Provider, { value: 切换 },
                        h(ChatFlow, { ...props, nativeProps: { ...props, useSession: usePendingSession }, NativeChatFlow, usePresentation: useBlueprintPresentation }))),
                记号 ? h(BlueprintHandoffNotice, { 记号, navigation }) : null));
    });
    for (const kind of ["assistant-step", "user"]) 复用入口("conversation.chat.node", kind, NativeNode => function BlueprintMaterialNode(props) {
        const 在问 = kind === "assistant-step" && props.groupPart === "response" && 正文在问(props.node);
        // 只认这一问后面有没有用户的话（节点对话里答、三栏里答都以用户的话送进来）；选出来是个布尔值，流式输出不跟着重画。
        const 回了 = props.useChat(snapshot => 在问 && 后面有用户的话(snapshot, props.node.key));
        const 亮 = 在问 && !回了;
        return h("div", { className: "bp-material-message" + (亮 ? " bp-asking" : ""), role: 亮 ? "note" : undefined },
            亮 ? h("span", { className: "bp-asking-label" }, 译("等你回答")) : 在问 ? h("span", { className: "bp-asked" }, 译("已回答")) : null,
            h(NativeNode, props), h(BlueprintProseMaterials, { node: props.node, groupPart: props.groupPart }));
    });
    复用入口("conversation.chat.node", "context", NativeContext => function BlueprintContextNode(props) {
        const 记号 = 交接记号(props.node), 末尾会话 = react.useContext(交接上下文Of());
        if (!记号 || 末尾会话 === 记号.session) return h(NativeContext, props);
        // 最新交接操作固定显示在流末尾；历史交接仍在原处显示，原生行保留原话和出处。
        return h(react.Fragment, null, h(NativeContext, props), h(BlueprintHandoffNotice, { 记号, navigation }));
    });
    // 只撤下输入框上方的 Goal 目标栏；不清除、暂停或改动原生目标及节点续跑。
    复用入口("conversation.input.dock", "goal", () => () => null);
    // 整轮不折叠，轮头的「已完成」也就不再另占一行；轮尾原装的复制/分叉/用量保留。
    复用入口("conversation.chat.node", "turn-process", () => () => null);
    复用入口("conversation.chat.node", "turn-tail", NativeTail => function BlueprintTail(props) {
        const renderSlot = (key, owner, options) => {
            const native = props.renderSlot(key, owner, options);
            return key === "conversation.chat.turnTail" ? h(react.Fragment, {}, h(改动开合), native, h(轮尾读数, { node: props.node })) : native;
        };
        return h(NativeTail, { ...props, renderSlot });
    });
    // dsh 的统计组件和弹窗原样移到窗头，仍由原会话槽提供订阅。
    function 移到窗头(NativeStat) { return function HeaderStat(props) {
        const [target, setTarget] = react.useState(null);
        react.useLayoutEffect(() => { setTarget(document.querySelector(".bp-head-stats")); }, []);
        return target ? react_dom.createPortal(h(NativeStat, props), target) : null;
    }; }
    for (const id of ["activity", "usage"]) 复用入口("conversation.composer.dock", id, 移到窗头);
    // 队员（11-27，节点用 dsh 的 subagent 开出来的子会话）：dsh 不收用户直接往子会话里 session.prompt，输入框换成 Blueprint 那一份（外部run页.js 的 BlueprintTeammateComposer）：
    // 发话走平台「对节点说」、停止走平台「暂停」。链上数小的先选：比 dsh 自己的「子会话只读」（-10）还靠前，图上有这个队员就归我们管。
    ctx.slots.inject("conversation.composer", () => ctx.slots.register({ name: "conversation.composer", id: "blueprint-teammate", priority: -20, locale: "conversation",
        select: owner => 队员会话Of(owner?.sessionId) }, BlueprintTeammateComposer));
    // 已修改的节点信息先按同一份写入队列保存，未确认写入之前不启动新的一轮。
    复用入口("conversation.composer.bar", undefined, NativeInput => function BlueprintNodeInput(props) {
        const pending = useBlueprintNodeInformationPending(props.sessionId);
        const reason = 译("请先保存节点信息");
        return h(NativeInput, pending && !props.blocked ? { ...props, blocked: { reason }, placeholder: reason } : props);
    });
    // 固定模型入口的图标样式。菜单、键盘操作和会话模型仍由原生模型槽提供。
    复用入口("conversation.input.model", undefined, NativeModel => function ComposerModel(props) {
        return h("span", { style: {
            display: "contents",
            "--dsh-composer-model-text-display": "none",
            "--dsh-composer-model-icon-display": "block",
        } }, h(NativeModel, props));
    });
    // 原生圆环与百分比直接放在模型选择器前，沿同一会话投影和原生详情弹窗。
    ctx.slots.inject("conversation.input.right", () => ctx.slots.register({ name: "conversation.input.right", id: "blueprint-context",
        order: 0, locale: "conversation" }, function ComposerContext(props) {
            if (use界面模式() === "dsh") return null;   // dsh 原样时输入框右边不加用量圈（界面模式.js）
            return h("span", { "data-composer-context": "" }, h(NativeContextMeter, props));
        }));
}
