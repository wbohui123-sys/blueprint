/**
 * 内核的库（11-22 自由蓝图）：项目的 `系统文档/信息.db`，七张表——项目信息、节点、版本、事件、方案、收件（后两张段二加）、队员（11-27）。
 * 别的部件（宿主、界面、分工表）只读这几张表、只听内核的事件。
 * 新项目一个节点都没有：用户在画布中间点加号建第一个。
 *
 * 旧版的库不迁移（旧项目不用管）：版本对不上就改名放到一边，新开一个。
 * 版本 12 的任务表、种类、章程在 `回收站/驾驶舱-2026-11-22/`。
 */
import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, realpathSync, renameSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

// 13（11-22）：自由蓝图——节点全部平级，带类型、描述、上一层（null＝根）；版本表（段三用）；没有任务表。
// 14（11-22 段二）：加方案表（分工方案：节点提、用户确认）、收件表（节点放进用户收件箱的答、定、看）。
// 15（11-22 段四）：节点加"缩略"（影子写的：它现在在干什么、做到哪）。
// 16（11-22 段五）：节点加"开它的""隐藏"（收件箱的总管不上图）；收件加"给"（你或总管）。
// 11-27 加"队员"表（节点开出来的子 agent 上图，见 队员.js）：CREATE TABLE IF NOT EXISTS，旧库开的时候自己补上，不换版本号。
// 11-27 节点加"标记"（卡上的标记钮：用户自己按亮、自己按灭，只管卡的颜色）：不换版本号，旧库开的时候补上这一栏（换版本号会把用户手上的项目整个放到一边）。
export const 信息库版本 = 16
export const 文档夹 = '系统文档'
/** 用户：不是表里的一行，记事件时"谁"写这个。 */
export const 你 = '你'
/** 机器自己做的。 */
export const 机器 = '机器'

export const 信息库路径 = 根 => join(resolve(根), 文档夹, '信息.db')
export const 现在 = () => new Date().toISOString()
export const 文 = v => typeof v === 'string' ? v.trim() : ''

const 节点表结构 = `(
  "编号" TEXT PRIMARY KEY,
  "类型" TEXT NOT NULL,
  "名字" TEXT NOT NULL,
  "描述" TEXT,
  "上一层" TEXT,
  "序" INTEGER NOT NULL DEFAULT 0,
  "会话" TEXT,
  "专家" TEXT,
  "结构到" INTEGER NOT NULL DEFAULT 0,
  "缩略" TEXT,
  "开它的" TEXT NOT NULL DEFAULT '你',
  "隐藏" INTEGER NOT NULL DEFAULT 0,
  "外部" TEXT,
  "标记" INTEGER NOT NULL DEFAULT 0,
  "时间" TEXT NOT NULL
)`

const 建表 = `
CREATE TABLE IF NOT EXISTS "项目信息" ("键" TEXT PRIMARY KEY, "值" TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS "节点" ${节点表结构};
CREATE INDEX IF NOT EXISTS "节点_上一层" ON "节点" ("上一层", "序");
CREATE TABLE IF NOT EXISTS "连线" (
  "从" TEXT NOT NULL,
  "到" TEXT NOT NULL,
  PRIMARY KEY ("从", "到"),
  CHECK ("从" <> "到")
);
CREATE INDEX IF NOT EXISTS "连线_到" ON "连线" ("到");
CREATE TABLE IF NOT EXISTS "节点回收" (
  "编号" TEXT PRIMARY KEY,
  "批次" INTEGER NOT NULL,
  "时间" TEXT NOT NULL,
  "内容" TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS "版本" (
  "节点" TEXT NOT NULL,
  "第几版" INTEGER NOT NULL,
  "会话" TEXT,
  "时间" TEXT NOT NULL,
  "程序" TEXT,
  PRIMARY KEY ("节点", "第几版")
);
CREATE TABLE IF NOT EXISTS "事件" (
  "序" INTEGER PRIMARY KEY AUTOINCREMENT,
  "时间" TEXT NOT NULL,
  "谁" TEXT NOT NULL,
  "种类" TEXT NOT NULL,
  "节点" TEXT,
  "一句话" TEXT,
  "带" TEXT
);
CREATE INDEX IF NOT EXISTS "事件_节点" ON "事件" ("节点", "序");
CREATE TABLE IF NOT EXISTS "方案" (
  "号" TEXT PRIMARY KEY,
  "提的" TEXT NOT NULL,
  "状态" TEXT NOT NULL DEFAULT '待定' CHECK ("状态" IN ('待定', '确认', '撤了')),
  "节点们" TEXT NOT NULL,
  "结果" TEXT,
  "提醒已关闭" INTEGER NOT NULL DEFAULT 0,
  "时间" TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS "队员" (
  "编号" TEXT PRIMARY KEY,
  "父" TEXT NOT NULL,
  "会话" TEXT NOT NULL UNIQUE,
  "由" TEXT NOT NULL DEFAULT 'dsh',
  "名字" TEXT NOT NULL DEFAULT '',
  "结束" TEXT,
  "删了" INTEGER NOT NULL DEFAULT 0,
  "时间" TEXT NOT NULL,
  "版" TEXT
);
CREATE TABLE IF NOT EXISTS "纸条" (
  "号" TEXT PRIMARY KEY,
  "从" TEXT NOT NULL,
  "到" TEXT NOT NULL,
  "内容" TEXT NOT NULL,
  "状态" TEXT NOT NULL DEFAULT '待定' CHECK ("状态" IN ('待定', '送了', '不送')),
  "时间" TEXT NOT NULL,
  "定时" TEXT
);
CREATE TABLE IF NOT EXISTS "收件" (
  "号" TEXT PRIMARY KEY,
  "节点" TEXT NOT NULL,
  "类" TEXT NOT NULL CHECK ("类" IN ('答', '定', '看')),
  "给" TEXT NOT NULL DEFAULT '你',
  "内容" TEXT NOT NULL,
  "状态" TEXT NOT NULL DEFAULT '待你' CHECK ("状态" IN ('待你', '回了')),
  "回的话" TEXT,
  "时间" TEXT NOT NULL,
  "回时" TEXT
);
`

// Windows 同一库可经不同大小写或短文件名打开。用磁盘返回的路径复用连接，避免回收项目时仍有文件被占用。
function 连接路径(根) {
  if (process.platform === 'win32') {
    try { return 信息库路径(realpathSync.native(根)) } catch (error) { if (error.code !== 'ENOENT') throw error }
  }
  return 信息库路径(根)
}
const 连接们 = new Map()
const 深度们 = new WeakMap()
const 提交后们 = new WeakMap()
/** 库 → 项目根。 */
const 根们 = new WeakMap()
export const 根Of库 = 库 => 根们.get(库) ?? null

/**
 * 开这个项目的信息库。没有库文件时：`新建` 为真就建（零节点），否则返回 null。
 * 同一个库文件在进程里只开一个连接。
 */
export function 开信息库(根, { 新建 = false } = {}) {
  const 路径 = 连接路径(根)
  const 旧 = 连接们.get(路径)
  if (旧 && existsSync(路径)) return 旧
  if (旧) { try { 旧.close() } catch {} 连接们.delete(路径) }
  if (!existsSync(路径)) {
    if (!新建) return null
    mkdirSync(dirname(路径), { recursive: true })
  }
  let 库 = new DatabaseSync(路径)
  const 旧版 = 库.prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = '项目信息'`).get()
    && 库.prepare('SELECT "值" FROM "项目信息" WHERE "键" = ?').get('版本')
  if (旧版 && Number(旧版.值) !== 信息库版本) {
    库.close()
    renameSync(路径, 路径.replace(/\.db$/, `-旧版${旧版.值}-${Date.now()}.db`))
    库 = new DatabaseSync(路径)
  }
  库.exec('PRAGMA journal_mode = DELETE; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000;')
  库.exec(建表)
  // 11-28 版本加"程序"（外部节点也有版本：codex／claude-code；DeepSeek 的是空）。旧库补上这一栏，不换版本号。
  if (!库.prepare('PRAGMA table_info("版本")').all().some(栏 => 栏.name === '程序')) 库.exec('ALTER TABLE "版本" ADD COLUMN "程序" TEXT')
  // 11-28 队员加"版"：开它的那个节点当时用的是哪条会话（重置、切版本以后，只画现在这一版开的队员）。
  if (!库.prepare('PRAGMA table_info("队员")').all().some(栏 => 栏.name === '版')) 库.exec('ALTER TABLE "队员" ADD COLUMN "版" TEXT')
  if (!库.prepare('PRAGMA table_info("节点")').all().some(栏 => 栏.name === '标记')) 库.exec('ALTER TABLE "节点" ADD COLUMN "标记" INTEGER NOT NULL DEFAULT 0')
  const 有方案提醒栏 = () => 库.prepare('PRAGMA table_info("方案")').all().some(栏 => 栏.name === '提醒已关闭')
  if (!有方案提醒栏()) 事务(库, () => {
    if (!有方案提醒栏()) 库.exec('ALTER TABLE "方案" ADD COLUMN "提醒已关闭" INTEGER NOT NULL DEFAULT 0')
  })
  // 已有数据库保留编号、顺序和记录。节点类型由内核的 Agent 目录校验。
  if (/CHECK\s*\(\s*"类型"/i.test(库.prepare("SELECT sql FROM sqlite_master WHERE name = '节点'").get().sql)) {
    事务(库, () => {
      const 栏们 = 库.prepare('PRAGMA table_info("节点")').all()
      const 栏名 = 栏们.map(栏 => '"' + 栏.name.replaceAll('"', '""') + '"').join(', ')
      库.exec(`CREATE TABLE "节点迁移" ${节点表结构};
        INSERT INTO "节点迁移" (rowid, ${栏名}) SELECT rowid, ${栏名} FROM "节点";
        DROP TABLE "节点";
        ALTER TABLE "节点迁移" RENAME TO "节点";
        CREATE INDEX "节点_上一层" ON "节点" ("上一层", "序");`)
    })
  }
  // 12-01 纸条加"要回"（递的节点要不要回话）和"回时"（收的节点做完、话送回去的时候）。
  if (!库.prepare('PRAGMA table_info("纸条")').all().some(栏 => 栏.name === '要回')) 库.exec('ALTER TABLE "纸条" ADD COLUMN "要回" INTEGER NOT NULL DEFAULT 0; ALTER TABLE "纸条" ADD COLUMN "回时" TEXT')
  if (!库.prepare('SELECT "值" FROM "项目信息" WHERE "键" = ?').get('版本')) {
    库.prepare('INSERT INTO "项目信息" ("键", "值") VALUES (?, ?)').run('版本', String(信息库版本))
  }
  if (!项目信息(库, '连线已迁移')) 事务(库, () => {
    if (项目信息(库, '连线已迁移')) return
    库.exec(`INSERT OR IGNORE INTO "连线" ("从", "到")
      SELECT 父."编号", 子."编号" FROM "节点" AS 子
      JOIN "节点" AS 父 ON 父."编号" = 子."上一层"
      WHERE 父."隐藏" = 0 AND 子."隐藏" = 0;
      INSERT OR IGNORE INTO "连线" ("从", "到")
      SELECT substr("键", length('前置目标:') + 1), "值" FROM "项目信息"
      WHERE "键" LIKE '前置目标:%' AND "值" <> '';
      DELETE FROM "项目信息" WHERE "键" LIKE '前置目标:%';`)
    记项目信息(库, '连线已迁移', '1')
  })
  连接们.set(路径, 库)
  根们.set(库, resolve(根))
  return 库
}

/** 关掉这个项目的信息库连接（删项目、测试收尾）。没开过也不出错。 */
export function 关信息库(根) {
  const 路径 = 连接路径(根), 库 = 连接们.get(路径)
  if (!库) return
  try { 库.close() } catch {}
  连接们.delete(路径)
}

/**
 * 几步一起改：要么全成，要么一步不改。可以嵌套，最外层提交。只收同步函数。
 * 提交以后才把这期间记下的事件发给听众（`提交后`）；回滚了就不发。
 */
export function 事务(库, 做) {
  const 深 = 深度们.get(库) || 0
  if (深 === 0) 库.exec('BEGIN IMMEDIATE')
  深度们.set(库, 深 + 1)
  let 结果
  try {
    结果 = 做()
  } catch (错) {
    深度们.set(库, 深)
    if (深 === 0) { 库.exec('ROLLBACK'); 提交后们.delete(库) }
    throw 错
  }
  深度们.set(库, 深)
  if (深 === 0) {
    库.exec('COMMIT')
    const 们 = 提交后们.get(库) || []
    提交后们.delete(库)
    for (const fn of 们) fn()
  }
  return 结果
}

/** 改的东西真落进库以后再做（在事务里就等最外层提交，不在就马上做）。事件发给听众走这里。 */
export function 提交后(库, fn) {
  if (!(深度们.get(库) || 0)) { fn(); return }
  if (!提交后们.has(库)) 提交后们.set(库, [])
  提交后们.get(库).push(fn)
}

export const 项目信息 = (库, 键) => 库.prepare('SELECT "值" FROM "项目信息" WHERE "键" = ?').get(String(键))?.值 ?? null
export function 记项目信息(库, 键, 值) {
  库.prepare('INSERT INTO "项目信息" ("键", "值") VALUES (?, ?) ON CONFLICT("键") DO UPDATE SET "值" = excluded."值"').run(String(键), String(值))
}
