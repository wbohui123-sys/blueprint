// 管理页和节点选择共用这份名单。沿用已经写入项目和本机设置的键。
export const Agent目录 = Object.freeze([
  { key: 'dsh', 名: 'DeepSeek Harness', 短名: 'dsh', 驱动: '内置' },
  { key: 'codex', 名: 'Codex', 短名: 'Codex', 驱动: '原生', 类型: 'codex', executor: 'codex',
    卡片: '交给 Codex 做：在它自己的程序里跑，用你的 ChatGPT 账号。' },
  { key: 'claudeCode', 名: 'Claude Code', 短名: 'Claude', 驱动: '原生', 类型: 'claude-code', executor: 'claude_code',
    卡片: '交给 Claude Code 做：在它自己的程序里跑，用你的 Claude 账号。' },
  { key: 'antigravity', 名: 'Google Antigravity', 短名: 'Antigravity', 驱动: 'ACP', 类型: 'antigravity', executor: 'antigravity',
    程序: 'agy', 参数: ['acp'], 非Mac隔离参数: ['--sandbox'], 登录: ['login'], 登录状态: ['login', '--status'], 会话存储: ['.gemini', 'antigravity-cli'],
    历史分叉: messageId => ({ 'jetbrains.air.fork': { messageId } }),
    安装页: 'https://antigravity.google/docs/getting-started/?tab=cli#setup', 安装目标: 'CLI',
    卡片: '在 Antigravity 中运行，沿用它的账号和模型。' },
  { key: 'pi', 名: 'Pi', 短名: 'Pi', 驱动: 'ACP', 类型: 'pi', executor: 'pi', 转接: 'Pi RPC',
    程序: 'pi', 参数: ['--mode', 'rpc'], 登录: [], 登录提示: '在 Pi 终端输入 /login，选择 OpenCode Go、GitHub Copilot 或其他服务，再回到这里检测。',
    安装页: 'https://pi.dev/', 卡片: '使用 Pi 的账号，可选模型和思考强度。',
    历史分叉: messageId => ({ messageId }) },
  { key: 'kimiCode', 名: 'Kimi Code', 短名: 'Kimi', 驱动: 'ACP', 类型: 'kimi-code', executor: 'kimi-code',
    程序: 'kimi', 参数: ['acp'], 登录: ['login'], 会话存储: ['.kimi-code'],
    安装目录: ['.kimi-code', 'bin'],
    安装页: 'https://moonshotai.github.io/kimi-code/en/guides/getting-started', 安装目标: 'CLI' },
  { key: 'miniMaxCode', 名: 'MiniMax Code', 短名: 'MiniMax', 驱动: 'ACP', 类型: 'minimax-code', executor: 'minimax-code',
    程序: 'mcode', 参数: ['acp'], 登录: ['login'], 会话存储: ['.minimax'],
    安装目录: ['.minimax-code', 'bin'],
    安装页: 'https://github.com/MiniMax-AI/minimax-code/blob/main/docs/installation.md', 安装目标: 'CLI' },
  { key: 'grok', 名: 'Grok Build', 短名: 'Grok', 驱动: 'ACP', 类型: 'grok', executor: 'grok',
    程序: 'grok', 参数: ['--no-auto-update', 'agent', 'stdio'], 登录: ['login'], 会话存储: ['.grok'],
    ACP账号认证: 'cached_token',
    安装目录: ['.grok', 'bin'], 安装页: 'https://docs.grok.com/build/overview#install', 安装目标: 'CLI' },
].map(Object.freeze))

export const 外部Agent们 = Agent目录.filter(项 => 项.类型)
export const Agent按键 = Object.freeze(Object.fromEntries(Agent目录.map(项 => [项.key, 项])))
export const Agent按类型 = Object.freeze(Object.fromEntries(外部Agent们.map(项 => [项.类型, 项])))

export const Agent管理目录 = Agent目录.map(({ key, 名, 驱动, 类型, 安装页, 安装目标, 登录提示 }) => ({ key, 名, 驱动, 类型, 安装页, 安装目标, 登录提示 }))
