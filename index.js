// 公众号雷达 · host 端（cordis 插件）
// 数据层 + 抓取 + AI 成稿路由。所有路由走 connection.fetch，自带 Host/Origin/浏览器鉴权。

import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { DEFAULT_SKILLS, DEFAULT_STYLES, STYLE_COLORS } from './data-defaults.js'

export const name = 'dsh-gzh-radar'
export const inject = ['connection']

const ROOT = join(homedir(), '.dsh', 'gzh-radar')
const DATA_DIR = process.env.GZH_RADAR_DATA_DIR || ROOT
const LIB_DIR = join(DATA_DIR, 'library')
const STYLES_FILE = join(LIB_DIR, 'styles.json')
const SKILLS_FILE = join(LIB_DIR, 'skills.json')
const STATE_FILE = join(LIB_DIR, 'state.json')
const CACHE_DIR = join(DATA_DIR, 'cache')
const DRAFTS_FILE = join(DATA_DIR, 'drafts.json')
const DRAFTS_DIR = join(DATA_DIR, 'drafts')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const TTL_SHORT = 8 * 60 * 1000
const TTL_ARTICLE = 6 * 60 * 60 * 1000
const MAX_ARTICLE_CHARS = 9000
// TopHub 会对国内住宅 IP 触发人工安全验证；公共 RSSHub 实例从自己的出口抓取，
// 能稳定拿到同一份「微信 ‧ 24h热文榜」及垂类榜（且保留 mp.weixin.qq.com 原文链接）。
const RSSHUB_BASES = [
  'https://rsshub.top',
  'https://rsshub.woodland.cafe',
  'https://rsshub.liumingye.cn'
]

const WECHAT_DAILY = { label: '微信24h热榜', id: 'WnBe01o371' }
const VERTICALS = [
  ['科技', '5PdMaaadmg'],
  ['财经', 'Ywv4BJRePa'],
  ['职场', 'DOvn33ydEB'],
  ['健康', 'Q0orrr0o8B'],
  ['教育', 'MZd7BVYvrO'],
  ['文化', 'proPGGOeq6'],
  ['生活', 'nBe0xxje37'],
  ['美食', 'm4ejxxyvxE'],
  ['娱乐', '6YoVqqGeZa'],
  ['房产', 'YKd6RJwdaP'],
  ['汽车', 'RrvWVOQo5z'],
  ['影视', '47o8RRQdMm'],
  ['历史', 'x9ozmmYeXb'],
  ['搞笑', 'wkvlBMgez1'],
  ['军事', 'WmoOxxDv4E'],
  ['宠物', '1Vd588av85'],
  ['摄影', '3moBKKPvN5']
]
const VERTICAL_LABELS = VERTICALS.map(([label]) => label)
const VERTICAL_MAP = new Map(VERTICALS)
const LABEL_ZH = {
  interpretation: '解读',
  new: '新',
  hot: '热',
  refuteRumors: '辟谣',
  positive: '暖',
  breaking: '突发',
  exclusive: '独家'
}

const HOT_CACHE_FILE = join(CACHE_DIR, 'hot.json')
const TT_HOT_CACHE_FILE = join(CACHE_DIR, 'toutiao-hot.json')

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// ───────────────────────────── 通用工具 ─────────────────────────────

function nowIso() { return new Date().toISOString() }

function hash(value) {
  return createHash('sha1').update(String(value ?? '')).digest('hex')
}

function clip(value, max) {
  const text = typeof value === 'string' ? value : ''
  return text.length > max ? text.slice(0, max) : text
}

function decodeEntities(value) {
  return String(value ?? '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&ldquo;/gi, '“')
    .replace(/&rdquo;/gi, '”')
    .replace(/&lsquo;/gi, '‘')
    .replace(/&rsquo;/gi, '’')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&hellip;/gi, '…')
    .replace(/&middot;/gi, '·')
    .replace(/&#(\d+);/g, (_, n) => {
      try { return String.fromCodePoint(Number(n)) } catch { return '' }
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => {
      try { return String.fromCodePoint(parseInt(n, 16)) } catch { return '' }
    })
}

function cleanTitle(value) {
  return decodeEntities(String(value ?? '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  })
}

async function readJson(file, fallback = null) {
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch {
    return fallback
  }
}

async function writeJson(file, value) {
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, JSON.stringify(value, null, 2), 'utf8')
}

async function readBody(request) {
  try {
    const body = await request.json()
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('bad body')
    return body
  } catch {
    throw new HttpError(400, '请求内容格式不正确。')
  }
}

function parseHeat(text) {
  const s = String(text ?? '').replace(/,/g, '').trim()
  if (!s) return 0
  if (/亿/.test(s)) return Math.round(parseFloat(s) * 100000000) || 0
  if (/万/.test(s)) return Math.round(parseFloat(s) * 10000) || 0
  return Math.round(parseFloat(s)) || 0
}

function networkErrorText(error) {
  if (!error) return '未知错误'
  if (error.name === 'TimeoutError' || /timeout/i.test(String(error.message))) return '请求超时'
  const cause = error.cause?.code || error.code
  return cause ? `${error.message || '网络请求失败'}（${cause}）` : String(error.message || error)
}

async function fetchText(url, { referer, timeout = 18000, headers = {} } = {}) {
  const response = await fetch(url, {
    headers: {
      'user-agent': UA,
      'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'accept-language': 'zh-CN,zh;q=0.9,en;q=0.6',
      ...(referer ? { referer } : {}),
      ...headers
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeout)
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return await response.text()
}

// 小并发池：任何时刻最多运行 limit 个异步任务，返回 Promise.allSettled 风格的结果。
async function mapLimit(items, limit, worker) {
  const results = new Array(items.length)
  let cursor = 0
  const size = Math.max(1, Math.min(Number(limit) || 1, items.length || 1))
  async function run() {
    while (cursor < items.length) {
      const index = cursor++
      try {
        results[index] = { status: 'fulfilled', value: await worker(items[index], index) }
      } catch (reason) {
        results[index] = { status: 'rejected', reason }
      }
    }
  }
  await Promise.all(Array.from({ length: size }, run))
  return results
}

// ───────────────────────────── 本地资源库 ─────────────────────────────

async function ensureLibrary() {
  await mkdir(LIB_DIR, { recursive: true })
  const created = []
  let styles = await readJson(STYLES_FILE, null)
  let skills = await readJson(SKILLS_FILE, null)
  let state = await readJson(STATE_FILE, null)

  if (!Array.isArray(styles)) {
    styles = DEFAULT_STYLES.map((item) => ({ ...item, createdAt: nowIso(), updatedAt: nowIso() }))
    await writeJson(STYLES_FILE, styles)
    created.push('风格卡片')
  }
  if (!Array.isArray(skills)) {
    skills = DEFAULT_SKILLS.map((item) => ({ ...item, createdAt: nowIso(), updatedAt: nowIso() }))
    await writeJson(SKILLS_FILE, skills)
    created.push('技能')
  }

  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    state = { initializedAt: nowIso(), acknowledged: created.length === 0 }
    await writeJson(STATE_FILE, state)
  } else if (created.length) {
    state = { ...state, initializedAt: nowIso(), acknowledged: false }
    await writeJson(STATE_FILE, state)
  }
  return { styles, skills, state }
}

function libraryView(lib, extra = {}) {
  return {
    ok: true,
    styles: lib.styles,
    skills: lib.skills,
    dir: LIB_DIR,
    dataDir: DATA_DIR,
    welcome: {
      show: lib.state?.acknowledged === false,
      initializedAt: lib.state?.initializedAt || null,
      dir: LIB_DIR,
      created: lib.styles.length + ' 张风格卡片、' + lib.skills.length + ' 项写作技能'
    },
    ...extra
  }
}

function pickColor(seed) {
  const s = String(seed || '')
  let n = 0
  for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0
  return STYLE_COLORS[n % STYLE_COLORS.length]
}

function normalizeStyle(input, existing) {
  const src = input && typeof input === 'object' ? input : {}
  const name = clip(String(src.name ?? existing?.name ?? '').trim(), 40)
  const prompt = clip(String(src.prompt ?? existing?.prompt ?? '').trim(), 6000)
  if (!name) throw new HttpError(400, '请填写风格卡片名称。')
  if (!prompt) throw new HttpError(400, '请填写风格提示词，告诉 AI 这种风格怎么写。')
  const color = /^#[0-9a-f]{6}$/i.test(String(src.color || '')) ? String(src.color) : (existing?.color || pickColor(name))
  return {
    id: existing?.id || `style-${randomUUID().slice(0, 8)}`,
    name,
    glyph: clip(String(src.glyph || existing?.glyph || name.slice(0, 1)).trim(), 2) || name.slice(0, 1),
    tagline: clip(String(src.tagline ?? existing?.tagline ?? '').trim(), 60),
    description: clip(String(src.description ?? existing?.description ?? '').trim(), 240),
    color,
    prompt,
    builtin: existing ? Boolean(existing.builtin) : false,
    createdAt: existing?.createdAt || nowIso(),
    updatedAt: nowIso()
  }
}

function normalizeSkill(input, existing) {
  const src = input && typeof input === 'object' ? input : {}
  const name = clip(String(src.name ?? existing?.name ?? '').trim(), 40)
  const prompt = clip(String(src.prompt ?? existing?.prompt ?? '').trim(), 4000)
  if (!name) throw new HttpError(400, '请填写技能名称。')
  if (!prompt) throw new HttpError(400, '请填写技能提示词。')
  return {
    id: existing?.id || `skill-${randomUUID().slice(0, 8)}`,
    name,
    description: clip(String(src.description ?? existing?.description ?? '').trim(), 160),
    prompt,
    builtin: existing ? Boolean(existing.builtin) : false,
    createdAt: existing?.createdAt || nowIso(),
    updatedAt: nowIso()
  }
}

const IMPORT_COLORS = STYLE_COLORS

function fileStem(fileName, fallback) {
  return basename(String(fileName || fallback || '本地风格')).replace(/\.[^.]+$/, '').trim() || fallback || '本地风格'
}

function importedStyle(raw, fileName) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const name = clip(String(src.name || src.title || fileStem(fileName, '导入风格')).trim(), 40)
  const prompt = clip(String(src.prompt || src.content || src.card || '').trim(), 6000)
  if (!name || !prompt) return null
  return {
    id: `style-${randomUUID().slice(0, 8)}`,
    name,
    glyph: clip(String(src.glyph || name.slice(0, 1)), 2) || name.slice(0, 1),
    tagline: clip(String(src.tagline || src.subtitle || '来自本地文件').trim(), 60),
    description: clip(String(src.description || src.summary || '从本地文件导入').trim(), 240),
    color: /^#[0-9a-f]{6}$/i.test(String(src.color || '')) ? src.color : pickColor(name),
    prompt,
    builtin: false,
    createdAt: nowIso(),
    updatedAt: nowIso()
  }
}

function importedSkill(raw) {
  const src = raw && typeof raw === 'object' ? raw : {}
  const name = clip(String(src.name || '').trim(), 40)
  const prompt = clip(String(src.prompt || src.instructions || src.content || '').trim(), 4000)
  if (!name || !prompt) return null
  return {
    id: `skill-${randomUUID().slice(0, 8)}`,
    name,
    description: clip(String(src.description || '').trim(), 160),
    prompt,
    builtin: false,
    createdAt: nowIso(),
    updatedAt: nowIso()
  }
}

function markdownStyle(text, fileName) {
  const raw = String(text || '').replace(/\r\n/g, '\n').trim()
  if (!raw) return null
  const lines = raw.split('\n')
  let name = fileStem(fileName, '本地风格').replace(/[-_]+/g, ' ').trim() || '本地风格'
  let prompt = raw
  if (/^#\s+/.test(lines[0])) {
    name = lines[0].replace(/^#\s+/, '').trim().slice(0, 40) || name
    prompt = lines.slice(1).join('\n').trim()
  }
  if (!prompt) return null
  return {
    name,
    tagline: '导入自本地文件',
    description: '从 ' + (fileName || '本地 Markdown') + ' 导入',
    color: pickColor(name),
    prompt
  }
}

function importFiles(lib, files) {
  if (!Array.isArray(files) || !files.length) throw new HttpError(400, '请选择要导入的本地文件。')
  if (files.length > 30) throw new HttpError(400, '一次最多导入 30 个文件。')
  let total = 0
  const newStyles = []
  const newSkills = []
  const errors = []
  for (const rawFile of files) {
    const fileName = clip(String(rawFile?.name || '未命名文件'), 160)
    let text = String(rawFile?.content ?? '')
    total += text.length
    if (total > 400000) throw new HttpError(400, '导入内容过大（最多约 40 万字符），请分批导入。')
    text = text.replace(/^\uFEFF/, '')
    if (!text.trim()) { errors.push(`${fileName}：文件内容为空`); continue }
    try {
      const trimmed = text.trim()
      if (/\.json$/i.test(fileName) || trimmed.startsWith('{') || trimmed.startsWith('[')) {
        let parsed
        try { parsed = JSON.parse(trimmed) } catch { errors.push(`${fileName}：JSON 解析失败`); continue }
        let styleItems = []
        let skillItems = []
        if (Array.isArray(parsed)) {
          const onlySkills = parsed.length > 0 && parsed.every((x) => x && (x.kind === 'skill' || x.type === 'skill'))
          if (onlySkills) skillItems = parsed
          else styleItems = parsed
        } else if (parsed && typeof parsed === 'object') {
          if (Array.isArray(parsed.styles)) styleItems.push(...parsed.styles)
          if (Array.isArray(parsed.skills)) skillItems.push(...parsed.skills)
          if (!styleItems.length && !skillItems.length) {
            const kind = String(parsed.kind || parsed.type || '').toLowerCase()
            if (kind.includes('skill')) skillItems = [parsed]
            else styleItems = [parsed]
          }
        }
        for (const item of styleItems) {
          const made = importedStyle(item, fileName)
          if (made) newStyles.push(made); else errors.push(`${fileName}：有一张风格卡片缺少名称或提示词`)
        }
        for (const item of skillItems) {
          const made = importedSkill(item)
          if (made) newSkills.push(made); else errors.push(`${fileName}：有一项技能缺少名称或提示词`)
        }
      } else {
        const made = markdownStyle(text, fileName)
        if (made) newStyles.push(importedStyle(made, fileName)); else errors.push(`${fileName}：没有可用的内容`)
      }
    } catch (error) {
      errors.push(`${fileName}：${error.message || '导入失败'}`)
    }
  }
  if (newStyles.length) lib.styles.push(...newStyles)
  if (newSkills.length) lib.skills.push(...newSkills)
  return { styles: newStyles.length, skills: newSkills.length, errors: errors.slice(0, 8) }
}

async function handleLibrary(request) {
  if (request.method === 'GET') {
    const lib = await ensureLibrary()
    return json(libraryView(lib))
  }
  const body = await readBody(request)
  const action = String(body.action || '')
  const lib = await ensureLibrary()

  if (action === 'ack') {
    lib.state.acknowledged = true
    await writeJson(STATE_FILE, lib.state)
    return json(libraryView(lib))
  }
  if (action === 'save-style') {
    const src = body.style || {}
    const idx = src.id ? lib.styles.findIndex((x) => x.id === src.id) : -1
    const existing = idx >= 0 ? lib.styles[idx] : null
    if (src.id && !existing) throw new HttpError(404, '这张风格卡片已不存在，请刷新资源库。')
    const next = normalizeStyle(src, existing)
    if (existing) lib.styles[idx] = next; else lib.styles.push(next)
    await writeJson(STYLES_FILE, lib.styles)
    return json(libraryView(lib, { savedId: next.id, kind: 'style' }))
  }
  if (action === 'save-skill') {
    const src = body.skill || {}
    const idx = src.id ? lib.skills.findIndex((x) => x.id === src.id) : -1
    const existing = idx >= 0 ? lib.skills[idx] : null
    if (src.id && !existing) throw new HttpError(404, '这项技能已不存在，请刷新资源库。')
    const next = normalizeSkill(src, existing)
    if (existing) lib.skills[idx] = next; else lib.skills.push(next)
    await writeJson(SKILLS_FILE, lib.skills)
    return json(libraryView(lib, { savedId: next.id, kind: 'skill' }))
  }
  if (action === 'delete-style') {
    const id = String(body.id || '')
    const before = lib.styles.length
    lib.styles = lib.styles.filter((x) => x.id !== id)
    if (lib.styles.length === before) throw new HttpError(404, '这张风格卡片已不存在。')
    await writeJson(STYLES_FILE, lib.styles)
    return json(libraryView(lib, { deleted: id }))
  }
  if (action === 'delete-skill') {
    const id = String(body.id || '')
    const before = lib.skills.length
    lib.skills = lib.skills.filter((x) => x.id !== id)
    if (lib.skills.length === before) throw new HttpError(404, '这项技能已不存在。')
    await writeJson(SKILLS_FILE, lib.skills)
    return json(libraryView(lib, { deleted: id }))
  }
  if (action === 'import') {
    const result = importFiles(lib, body.files)
    if (result.styles) await writeJson(STYLES_FILE, lib.styles)
    if (result.skills) await writeJson(SKILLS_FILE, lib.skills)
    if (!result.styles && !result.skills && result.errors.length) {
      throw new HttpError(400, result.errors.join('；'))
    }
    return json(libraryView(lib, { imported: result }))
  }
  throw new HttpError(400, '未知的资源库操作。')
}

// ───────────────────────────── 热榜 / 搜索 ─────────────────────────────

const TOPHUB_ROW_RE = /<tr>\s*<td align="center">(\d+)\.<\/td>\s*<td><a href="([^"]+)"[^>]*>([\s\S]*?)<\/a><\/td>\s*<td class="ws">([^<]*)<\/td>/g

function parseTopHub(html) {
  const rows = []
  for (const match of String(html || '').matchAll(TOPHUB_ROW_RE)) {
    const title = cleanTitle(match[3])
    if (!title) continue
    rows.push({
      rank: Number(match[1]) || rows.length + 1,
      title,
      url: decodeEntities(match[2]).trim(),
      heat: cleanTitle(match[4])
    })
  }
  return rows
}

function unwrapXml(value) {
  return String(value ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
}

function parseRssFeed(xml) {
  const text = String(xml || '')
  if (!/<rss[\s>]/i.test(text) && !/<feed[\s>]/i.test(text)) {
    throw new Error('榜单接口返回的不是 RSS')
  }
  const rows = []
  for (const match of text.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const block = match[1]
    const pick = (tag) => {
      const found = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'))
      return found ? unwrapXml(found[1]) : ''
    }
    const title = cleanTitle(pick('title'))
    const url = decodeEntities(pick('link')).trim()
    if (!title || !/^https?:\/\//i.test(url)) continue
    rows.push({
      rank: rows.length + 1,
      title,
      url,
      heat: cleanTitle(pick('description')).slice(0, 40)
    })
  }
  return rows
}

const tophubInflight = new Map()
let verticalsWarmedAt = 0

function fetchTopHubNode(nodeId, options = {}) {
  if (tophubInflight.has(nodeId)) return tophubInflight.get(nodeId)
  const promise = fetchTopHubNodeInner(nodeId, options).finally(() => tophubInflight.delete(nodeId))
  tophubInflight.set(nodeId, promise)
  return promise
}

async function fetchTopHubNodeInner(nodeId, { force = false } = {}) {
  // 新版本使用独立缓存名，避免误读旧版直连时可能落盘的乱码/验证页。
  const cacheFile = join(CACHE_DIR, `tophub-rss-${nodeId}.json`)
  const cached = await readJson(cacheFile, null)
  const hasCache = Boolean(cached && Array.isArray(cached.rows) && cached.rows.length)
  if (!force && hasCache && Date.now() - Number(cached.fetchedAt || 0) < TTL_SHORT) {
    return { rows: cached.rows, fetchedAt: cached.fetchedAt, source: cached.source || 'cache', cached: true, stale: false }
  }

  let lastError = null
  for (const base of RSSHUB_BASES) {
    try {
      const xml = await fetchText(`${base}/tophub/${nodeId}`, {
        referer: `${base}/`,
        timeout: 16000,
        headers: { accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8' }
      })
      const rows = parseRssFeed(xml)
      if (!rows.length) throw new Error('RSS 榜单为空')
      const payload = { fetchedAt: Date.now(), rows, source: base }
      await writeJson(cacheFile, payload).catch(() => {})
      return { rows, fetchedAt: payload.fetchedAt, source: base, cached: false, stale: false }
    } catch (error) {
      lastError = error
    }
  }

  // 直连 TopHub 仅作最后备用通道（多数住宅 IP 会得到 403 安全验证页）。
  try {
    const html = await fetchText(`https://tophub.today/n/${nodeId}`, { referer: 'https://tophub.today/', timeout: 12000 })
    const rows = parseTopHub(html)
    if (!rows.length) throw new Error('热榜页面结构发生变化，暂未解析到条目')
    const payload = { fetchedAt: Date.now(), rows, source: 'tophub.today' }
    await writeJson(cacheFile, payload).catch(() => {})
    return { rows, fetchedAt: payload.fetchedAt, source: 'tophub.today', cached: false, stale: false }
  } catch (error) {
    lastError = error
  }

  // 全部通道失败时回退到本地缓存：有旧数据总比空白页更有用，但会明确标记 stale。
  if (hasCache) {
    return { rows: cached.rows, fetchedAt: cached.fetchedAt, source: cached.source || 'cache', cached: true, stale: true }
  }
  throw new Error('微信热榜暂时不可达：' + networkErrorText(lastError))
}

// 首屏热榜加载完成后，在后台把垂类榜缓存预热，关键词搜索时就不用等 17 个榜单逐个抓取。
async function warmVerticalCaches() {
  if (Date.now() - verticalsWarmedAt < TTL_SHORT) return
  verticalsWarmedAt = Date.now()
  await mapLimit(VERTICALS, 2, async ([, id]) => {
    try { await fetchTopHubNode(id) } catch { /* 后台预热失败不打扰用户，真正搜索时会重试 */ }
  })
}

async function fetchToutiaoHot({ force = false } = {}) {
  const cached = await readJson(TT_HOT_CACHE_FILE, null)
  if (!force && cached && Array.isArray(cached.items) && Date.now() - Number(cached.fetchedAt || 0) < TTL_SHORT) {
    return { items: cached.items, fetchedAt: cached.fetchedAt, cached: true }
  }
  const text = await fetchText('https://www.toutiao.com/hot-event/hot-board/?origin=toutiao_pc', {
    referer: 'https://www.toutiao.com/',
    timeout: 18000,
    headers: { accept: 'application/json, text/plain, */*' }
  })
  let parsed
  try { parsed = JSON.parse(text) } catch { throw new Error('今日头条热榜返回格式异常') }
  const list = Array.isArray(parsed?.data) ? parsed.data : (Array.isArray(parsed) ? parsed : [])
  const items = list.map((entry, i) => {
    const clusterId = String(entry.ClusterIdStr || entry.ClusterId || '')
    const rawLabel = String(entry.Label || '')
    return {
      id: 'tt-' + (clusterId || hash(entry.Title)).slice(0, 14),
      platform: 'toutiao',
      platformLabel: '今日头条',
      rank: i + 1,
      title: cleanTitle(entry.Title),
      url: clusterId ? `https://www.toutiao.com/trending/${clusterId}/` : cleanTitle(entry.Url),
      heatLabel: formatHeat(Number(entry.HotValue) || 0),
      heatValue: Number(entry.HotValue) || 0,
      label: LABEL_ZH[rawLabel] || rawLabel,
      category: '头条热榜',
      source: '今日头条热榜'
    }
  }).filter((x) => x.title)
  if (!items.length) throw new Error('今日头条热榜暂无数据')
  const payload = { fetchedAt: Date.now(), items }
  await writeJson(TT_HOT_CACHE_FILE, payload).catch(() => {})
  return { items, fetchedAt: payload.fetchedAt, cached: false }
}

function formatHeat(n) {
  if (!Number.isFinite(n) || n <= 0) return ''
  if (n >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, '') + '亿'
  if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '万'
  return String(Math.round(n))
}

function wechatItemFromRow(row, category) {
  return {
    id: 'wx-' + hash(row.url || row.title).slice(0, 14),
    platform: 'wechat',
    platformLabel: '微信公众号',
    rank: row.rank,
    title: row.title,
    url: row.url,
    heatLabel: row.heat || '',
    heatValue: parseHeat(row.heat),
    category: category || '微信24h热榜',
    source: category || '微信24h热榜',
    account: ''
  }
}

async function handleHot(request) {
  const url = new URL(request.url, 'http://localhost')
  const force = url.searchParams.get('refresh') === '1'
  const cached = await readJson(HOT_CACHE_FILE, null)
  if (!force && cached && cached.ok && Date.now() - Number(cached.fetchedAt || 0) < TTL_SHORT) {
    void warmVerticalCaches()
    return json({ ...cached, cached: true })
  }

  const warnings = []
  const [wxResult, ttResult] = await Promise.allSettled([
    fetchTopHubNode(WECHAT_DAILY.id, { force }),
    fetchToutiaoHot({ force })
  ])

  let wechat = []
  let toutiao = []
  if (wxResult.status === 'fulfilled') {
    wechat = wxResult.value.rows.map((row) => wechatItemFromRow(row, '微信24h热文榜'))
    if (wxResult.value.stale) warnings.push('微信热榜暂时无法刷新，当前展示的是上一次的缓存。')
  } else {
    warnings.push('微信公众号热榜抓取失败：' + networkErrorText(wxResult.reason))
  }
  if (ttResult.status === 'fulfilled') {
    toutiao = ttResult.value.items
  } else {
    warnings.push('今日头条热榜抓取失败：' + networkErrorText(ttResult.reason))
  }

  if (!wechat.length && !toutiao.length) {
    if (cached && cached.ok) {
      return json({ ...cached, stale: true, warning: '网络抓取失败，当前展示的是上一次的缓存。', warnings })
    }
    return json({ ok: false, error: '暂时无法获取热榜，请稍后重试。' + (warnings.length ? ' ' + warnings.join('；') : '') }, 502)
  }

  // 部分平台失败时，保留上一次成功缓存中的对应平台数据。
  if (!wechat.length && Array.isArray(cached?.wechat) && cached.wechat.length) {
    wechat = cached.wechat
    warnings.push('当前展示的是微信公众号上一次的缓存。')
  }
  if (!toutiao.length && Array.isArray(cached?.toutiao) && cached.toutiao.length) {
    toutiao = cached.toutiao
    warnings.push('当前展示的是今日头条上一次的缓存。')
  }

  const payload = {
    ok: true,
    fetchedAt: Date.now(),
    wechat,
    toutiao,
    counts: { wechat: wechat.length, toutiao: toutiao.length, total: wechat.length + toutiao.length },
    warnings
  }
  await writeJson(HOT_CACHE_FILE, payload).catch(() => {})
  // 首屏出结果后空闲预热垂类榜：不阻塞 /hot 返回，也避免用户点开关键词搜索时等 17 个榜单。
  void warmVerticalCaches()
  return json(payload)
}

function cleanToutiaoSearchSummary(value) {
  return cleanTitle(value).slice(0, 180)
}

function parseToutiaoSearch(html) {
  const out = []
  const seen = new Set()
  const cards = [...String(html || '').matchAll(/<script[^>]*data-druid-card-data-id[^>]*>([\s\S]*?)<\/script>/g)]
  for (const match of cards) {
    try {
      const parsed = JSON.parse(match[1])
      const d = parsed?.data
      if (!d) continue
      const e = d.emphasized || {}
      const title = cleanTitle(e.title || d.title || d.display?.title || '')
      if (title.length < 6) continue
      const link = d.article_url || d.share_url || d.display?.info?.url || d.url || d.item_source_url || ''
      if (!link) continue
      if (seen.has(title)) continue
      seen.add(title)
      out.push({
        id: 'tts-' + hash(title + '|' + link).slice(0, 14),
        platform: 'toutiao',
        platformLabel: '今日头条',
        title,
        url: link,
        source: cleanTitle(d.media_name || d.source || e.source || d.display?.info?.site_name || '今日头条搜索'),
        summary: cleanToutiaoSearchSummary(e.summary || d.abstract || d.summary || d.content || ''),
        time: d.datetime || d.publish_time || d.create_time || '',
        category: '头条搜索',
        platform2: '头条搜索'
      })
    } catch { /* 忽略无法解析的卡片 */ }
  }
  return out
}

async function fetchToutiaoSearch(query, { force = false } = {}) {
  const cacheFile = join(CACHE_DIR, `tt-search-${hash(query).slice(0, 16)}.json`)
  const cached = await readJson(cacheFile, null)
  const hasCache = Boolean(cached && Array.isArray(cached.items) && cached.items.length)
  if (!force && hasCache && Date.now() - Number(cached.fetchedAt || 0) < TTL_SHORT) {
    return { items: cached.items, stale: false }
  }
  const url = 'https://www.toutiao.com/search/?keyword=' + encodeURIComponent(query)
  // 头条搜索偶尔返回不带文章卡片的轻量过渡页（含 challenge_code），或短暂网络失败。
  // 遇到过渡页不立刻连续重试；有旧结果就降级展示，并明确告诉用户这是缓存。
  let lastError = null
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const html = await fetchText(url, { referer: 'https://www.toutiao.com/', timeout: 18000 })
      const items = parseToutiaoSearch(html)
      if (items.length) {
        await writeJson(cacheFile, { fetchedAt: Date.now(), items }).catch(() => {})
        return { items, stale: false }
      }
      if (/challenge_code/.test(html)) {
        lastError = new Error('头条搜索触发了安全验证，请稍后再试')
        break
      }
      // 正常完整页面但没有符合条件的卡片：是真实的「无结果」，不必报错或重试。
      return { items: [], stale: false }
    } catch (error) {
      lastError = error
    }
    if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 700))
  }
  if (hasCache) return { items: cached.items, stale: true }
  throw lastError || new Error('今日头条搜索暂时不可用')
}

async function handleSearch(request) {
  const url = new URL(request.url, 'http://localhost')
  const q = clip(String(url.searchParams.get('q') || '').replace(/\s+/g, ' ').trim(), 48)
  const verticalRaw = String(url.searchParams.get('vertical') || 'all').trim()
  const vertical = verticalRaw === 'all' || VERTICAL_MAP.has(verticalRaw) ? verticalRaw : 'all'
  if (!q && vertical === 'all') throw new HttpError(400, '请输入关键词，或先选择一个垂直行业。')
  if (q.length < 2 && q.length > 0) throw new HttpError(400, '关键词太短了，至少输入 2 个字。')
  const force = url.searchParams.get('refresh') === '1'
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
  const warnings = []

  let labels
  let includeDaily = false
  if (vertical === 'all') {
    labels = [...VERTICAL_LABELS]
    includeDaily = true
  } else {
    labels = [vertical]
  }

  const nodes = labels.map((label) => ({ label, id: VERTICAL_MAP.get(label) }))
  if (includeDaily) nodes.push({ label: WECHAT_DAILY.label, id: WECHAT_DAILY.id, daily: true })

  // 18 个榜单一拥而上很容易被公共 RSSHub 限速；并发 4，逐个榜单互不拖累。
  const settled = await mapLimit(nodes, 4, async (node) => ({ node, data: await fetchTopHubNode(node.id, { force }) }))
  const wechat = []
  const seen = new Set()
  let successNodes = 0
  let staleNodes = 0
  let firstError = null
  for (let i = 0; i < settled.length; i++) {
    const result = settled[i]
    if (result.status === 'rejected') {
      if (!firstError) firstError = result.reason
      continue
    }
    successNodes++
    const { node, data } = result.value
    if (data.stale) staleNodes++
    for (const row of data.rows) {
      const lower = row.title.toLowerCase()
      if (terms.length && !terms.every((term) => lower.includes(term))) continue
      const dedupe = (node.daily ? 'daily:' : '') + row.title.replace(/\s+/g, '')
      if (seen.has(dedupe)) continue
      seen.add(dedupe)
      const category = node.daily ? '微信24h热文榜' : node.label
      wechat.push({ ...wechatItemFromRow(row, category), termMatched: terms.length > 0 ? q : false })
    }
  }
  if (successNodes === 0) {
    throw new HttpError(502, '微信公众号垂类热榜暂时无法访问：' + networkErrorText(firstError))
  }
  if (settled.some((r) => r.status === 'rejected')) {
    warnings.push(`${settled.filter((r) => r.status === 'rejected').length} 个垂类榜单暂时抓取失败，已展示其余结果。`)
  }
  if (staleNodes) {
    warnings.push(`${staleNodes} 个垂类榜单暂时无法更新，已使用本地缓存。`)
  }
  wechat.sort((a, b) => (b.heatValue || 0) - (a.heatValue || 0) || a.rank - b.rank)

  let toutiao = []
  if (q) {
    try {
      const ttResult = await fetchToutiaoSearch(q, { force })
      toutiao = ttResult.items
      if (ttResult.stale) warnings.push('今日头条搜索暂时被限流，当前展示的是上一次的搜索结果。')
      else if (!toutiao.length) warnings.push('今日头条搜索没有返回结果，可换个更短的关键词试试。')
    } catch (error) {
      warnings.push('今日头条搜索暂时不可用：' + networkErrorText(error))
    }
  }

  return json({
    ok: true,
    q,
    vertical,
    verticals: VERTICAL_LABELS,
    counts: { wechat: wechat.length, toutiao: toutiao.length },
    wechat,
    toutiao,
    warnings,
    fetchedAt: Date.now()
  })
}

// ───────────────────────────── 原文正文抽取 ─────────────────────────────

function isWechatUrl(url) {
  try {
    const u = new URL(url)
    return /(^|\.)mp\.weixin\.qq\.com$/i.test(u.hostname)
  } catch { return false }
}

function extractWechatArticle(html) {
  const text = String(html || '')
  let title = ''
  const og = text.match(/<meta[^>]+property=["']og:title["'][^>]*>/i)
  if (og) title = decodeEntities((og[0].match(/content=["']([\s\S]*?)["']/i) || [])[1] || '')
  if (!title) {
    const t = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
    title = cleanTitle(t ? t[1] : '')
  }
  let account = ''
  const nick = text.match(/var\s+nickname\s*=\s*htmlDecode\(\s*["']([\s\S]*?)["']\s*\)/i)
  if (nick) account = decodeEntities(nick[1]).trim()
  if (!account) {
    const site = text.match(/<meta[^>]+property=["']og:site_name["'][^>]*content=["']([^"']*)["']/i)
    if (site) account = decodeEntities(site[1]).trim()
  }
  let publishTime = ''
  const ct = text.match(/var\s+ct\s*=\s*["'](\d{9,13})["']/i)
  if (ct) {
    let ms = Number(ct[1])
    if (ms < 1e12) ms *= 1000
    try {
      publishTime = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(ms))
    } catch { publishTime = '' }
  }

  let content = ''
  const startMatch = text.match(/<div[^>]*\bid=["']js_content["'][^>]*>/i)
  if (startMatch && startMatch.index !== undefined) {
    const start = startMatch.index
    const tagRe = /<div\b[^>]*>|<\/div>/gi
    tagRe.lastIndex = start
    let depth = 0
    let end = -1
    let m
    while ((m = tagRe.exec(text))) {
      if (/^<\//.test(m[0])) depth--
      else depth++
      if (depth === 0) { end = tagRe.lastIndex; break }
    }
    if (end > start) {
      let inner = text.slice(start, end)
      inner = inner.replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
        .replace(/<(br|\/p|\/section|\/h[1-6]|\/li|\/blockquote|\/div)[^>]*>/gi, '\n')
        .replace(/<[^>]+>/g, '')
      content = decodeEntities(inner)
        .replace(/\u00a0/g, ' ')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n[ \t]+/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    }
  }

  const coverMatch = text.match(/<meta[^>]+property=["']og:image["'][^>]*content=["']([^"']+)["']/i)
  const cover = coverMatch ? decodeEntities(coverMatch[1]) : ''
  return { title, account, publishTime, content, cover }
}

async function handleArticle(request) {
  const url = new URL(request.url, 'http://localhost')
  const target = String(url.searchParams.get('url') || '').trim()
  let parsedUrl
  try { parsedUrl = new URL(target) } catch { throw new HttpError(400, '原文链接格式不正确。') }
  if (!/^https?:$/.test(parsedUrl.protocol)) throw new HttpError(400, '仅支持 http/https 链接。')
  if (!isWechatUrl(target)) {
    return json({
      ok: true,
      fetchable: false,
      platform: 'other',
      sourceUrl: target,
      reason: '这篇文章来自外部站点，暂不抓取全文；可以基于标题进行「同题原创」，或点「原文」自行阅读。'
    })
  }

  const cacheFile = join(CACHE_DIR, 'articles', hash(target).slice(0, 20) + '.json')
  const cached = await readJson(cacheFile, null)
  if (cached && cached.fetchable && Date.now() - Number(cached.fetchedAt || 0) < TTL_ARTICLE) {
    return json({ ...cached, cached: true })
  }

  try {
    const html = await fetchText(target, { referer: 'https://tophub.today/', timeout: 20000 })
    const extracted = extractWechatArticle(html)
    if (!extracted.content || extracted.content.length < 80) {
      if (cached?.fetchable) return json({ ...cached, stale: true, warning: '本次读取失败，展示的是上次缓存的原文。' })
      return json({
        ok: true,
        fetchable: false,
        sourceUrl: target,
        title: extracted.title || '',
        account: extracted.account || '',
        reason: '原文正文未能读取（文章可能已删除、需要验证，或在微信内打开）。可改用「同题原创」，或点「原文」在浏览器查看。'
      })
    }
    const payload = {
      ok: true,
      fetchable: true,
      sourceUrl: target,
      title: extracted.title || '',
      account: extracted.account || '',
      publishTime: extracted.publishTime || '',
      wordCount: extracted.content.replace(/\s/g, '').length,
      content: extracted.content,
      cover: extracted.cover || '',
      fetchedAt: Date.now()
    }
    await writeJson(cacheFile, payload).catch(() => {})
    return json(payload)
  } catch (error) {
    if (cached?.fetchable) return json({ ...cached, stale: true, warning: '本次读取失败，展示的是上次缓存的原文。' })
    return json({
      ok: true,
      fetchable: false,
      sourceUrl: target,
      reason: '原文读取失败：' + networkErrorText(error) + '。可改用「同题原创」。'
    })
  }
}

// ───────────────────────────── LLM 成稿 ─────────────────────────────

function getLlm(ctx) {
  try { return ctx.get('llm') || ctx.llm || null } catch { return ctx.llm || null }
}

async function resolveLlm(llm, { diagnostics = false } = {}) {
  if (!llm || typeof llm.stream !== 'function') {
    throw new HttpError(503, 'DeepSeek 成稿服务暂不可用（未找到 LLM 服务）。请确认 DSH 的模型配置后重试。')
  }
  const rawProviders = await Promise.resolve(llm.listProviders?.() ?? [])
  const providers = Array.isArray(rawProviders) ? rawProviders : []
  const provider = providers.find((p) => p.id === 'deepseek-account') ||
    providers.find((p) => /deepseek/i.test(p.id)) || providers[0]
  if (!provider) throw new HttpError(503, '没有可用的模型供应商，请先在 DSH 中登录 DeepSeek 账号。')
  let models = []
  try {
    const rawModels = await Promise.resolve(llm.listModels?.(provider.id) ?? [])
    models = Array.isArray(rawModels) ? rawModels : []
  } catch { /* 忽略枚举失败，继续使用默认模型名 */ }
  const model = models.find((m) => m.id === 'deepseek-flash') ||
    models.find((m) => /flash/i.test(m.id)) ||
    models.find((m) => /chat|reasoner/i.test(m.id)) || models[0] || { id: 'deepseek-flash', name: 'DeepSeek Flash' }
  let resolved = null
  let effort = null
  try {
    // 官方服务方法名为 resolveModelInfo（适配器内部才有 resolveModel）。
    if (typeof llm.resolveModelInfo === 'function') {
      resolved = await llm.resolveModelInfo(provider.id, model.id)
      const efforts = resolved?.reasoning?.efforts || []
      const preferred = process.env.GZH_RADAR_REASONING_EFFORT || 'medium'
      effort = efforts.find((e) => e.id === preferred)?.id || resolved?.reasoning?.defaultEffort || null
    }
  } catch { /* resolveModelInfo 是可选能力；枚举失败时按模型默认配置发起调用 */ }
  return {
    provider: provider.id,
    providerName: provider.name || provider.id,
    model: model.id,
    modelName: model.name || model.id,
    reasoningEffort: effort,
    providers: diagnostics ? providers : undefined,
    models: diagnostics ? models : undefined,
    resolved: diagnostics ? resolved : undefined,
    providersForDiag: providers
  }
}

async function handleDiag(request, ctx) {
  const llm = getLlm(ctx)
  if (!llm) {
    return json({ ok: true, available: false, error: '未找到 llm 服务。' })
  }
  try {
    const info = await resolveLlm(llm, { diagnostics: true })
    return json({
      ok: true,
      available: true,
      provider: info.provider,
      providerName: info.providerName,
      model: info.model,
      modelName: info.modelName,
      reasoningEffort: info.reasoningEffort,
      providers: info.providers || [],
      models: info.models || [],
      context: info.resolved?.context || null,
      defaultMaxTokens: info.resolved?.defaultMaxTokens || null,
      reasoning: info.resolved?.reasoning || null,
      dataDir: DATA_DIR
    })
  } catch (error) {
    return json({ ok: true, available: false, error: error.message || String(error) })
  }
}

function buildSystemPrompt(mode, style, skills) {
  const lines = [
    '你是一位有十年经验的微信公众号主笔，擅长把热点写成有信息密度、有可读性、也经得起转发的成稿。你只输出成稿，不解释过程。',
    '',
    '【硬性要求】',
    '1. 用简体中文写作，输出可直接发布的微信公众号文章 Markdown。不要用代码块围栏，不要输出任何前言、解释、标题说明或写作过程。',
    '2. 第一行必须是「# 主标题」；第二行是以「> 备选标题：」开头的引用行，给 2 个与主标题风格不同的备选标题，用「｜」分隔。',
    '3. 正文 1400–1900 字（中文字符）。开头 100 字内必须抓人；正文设 3–5 个「## 小标题」；段落要短，每段 2–4 行。',
    '4. 结尾要有收束、一个有具体指向的互动问题，以及一个轻量的行动或祝福。',
    '5. 禁止编造新闻事实、数据、研究、人物引语、时间地点，或「据XX报道」。原文提供了的事实要忠实；原文没有的，只做明确的分析、类比或普遍经验判断。',
    '6. 不要使用「原文」「这篇文章」「作者认为」这样的转述元话语，直接把成稿写给读者。',
    '7. 避免套话：「在这个信息爆炸的时代」「很多人说」「综上所述」「总的来说」「首先/其次/最后」、连续感叹号、排比堆砌、过多 emoji。',
    '8. 不要写字数统计、标题解释、创作思路、参考链接，也不要以「（完）」结尾。',
    '',
    mode === 'rewrite'
      ? '【创作方式｜原文再创作】\n下面是一篇已发布的原文。请保留其核心事实、关键信息与核心观点，用所选「风格卡片」的表达方式重新构思并写作：换一个开头、换叙事角度、重组结构、重写标题和每一句话。不得照抄原句，原创表达要明显区别于原文。不得增加原文没有的具体数据、引语或事实。'
      : '【创作方式｜同题原创】\n下面的选题只提供标题、来源与平台，没有原文正文。请围绕同一选题独立构思成稿，不要假装读过原文，也不要提及原文章。基于公共知识、常识与逻辑进行观察与分析；不得虚构新闻事件细节、数字或人物发言。',
    '',
    '【风格卡片｜' + style.name + '】',
    style.tagline || '',
    style.description || '',
    '写作法则：',
    style.prompt || ''
  ]
  if (skills.length) {
    lines.push('', '【本次叠加技能】')
    skills.forEach((skill, i) => lines.push(`${i + 1}. ${skill.name}：${skill.prompt}`))
  }
  return lines.join('\n')
}

function buildUserPrompt(mode, article, content, extra) {
  const lines = [
    '【选题信息】',
    '标题：' + clip(String(article.title || '（未提供标题）'), 160),
    '平台：' + (article.platform === 'wechat' ? '微信公众号' : article.platform === 'toutiao' ? '今日头条' : '网络'),
    '来源：' + clip(String(article.source || article.account || '未知来源'), 80)
  ]
  if (article.account) lines.push('公众号：' + clip(String(article.account), 80))
  if (article.publishTime) lines.push('发布时间：' + clip(String(article.publishTime), 40))
  if (article.summary) lines.push('摘要：' + clip(String(article.summary), 220))
  if (mode === 'rewrite') {
    const body = content.slice(0, MAX_ARTICLE_CHARS)
    lines.push('', '【原文正文（已清洗）】', body)
    if (content.length > MAX_ARTICLE_CHARS) lines.push('', '（原文较长，以上为节选；请基于以上内容写作，不要编造节选之外的情节与数据。）')
  }
  if (extra) lines.push('', '【编辑补充要求】', clip(String(extra), 600))
  lines.push('', '请根据以上设定完成这篇公众号成稿。直接输出最终 Markdown。')
  return lines.join('\n')
}

function cleanModelOutput(raw) {
  let out = String(raw || '').trim()
  const fence = out.match(/```(?:markdown|md)?\s*\n([\s\S]*?)```/i)
  if (fence && fence[1].trim().length > 300) out = fence[1].trim()
  out = out.replace(/^```(?:markdown|md)?\s*/i, '').replace(/```\s*$/i, '').trim()
  const headingMatch = out.match(/^#\s+\S/m)
  if (headingMatch && headingMatch.index > 0 && headingMatch.index < 260) {
    out = out.slice(headingMatch.index).trim()
  } else if (!headingMatch) {
    out = '# 今日成稿\n\n' + out
  }
  return out.replace(/\n{3,}/g, '\n\n').trim() + '\n'
}

function deriveTitle(content, fallback) {
  const m = String(content || '').match(/^#\s+(.+)$/m)
  const title = m ? m[1].replace(/[*_`]/g, '').trim() : ''
  return clip(title || fallback || '未命名稿件', 80)
}

function deriveExcerpt(content) {
  return String(content || '')
    .replace(/^#.*$/m, '')
    .replace(/^>.*$/m, '')
    .replace(/^##\s*/gm, '')
    .replace(/[*_`>#-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 150)
}

async function readDrafts() {
  const drafts = await readJson(DRAFTS_FILE, [])
  return Array.isArray(drafts) ? drafts : []
}

async function writeDrafts(drafts) {
  await writeJson(DRAFTS_FILE, drafts)
}

function draftSummary(draft) {
  return {
    id: draft.id,
    title: draft.title,
    sourceTitle: draft.sourceTitle,
    sourceUrl: draft.sourceUrl,
    sourcePlatform: draft.sourcePlatform,
    sourceAccount: draft.sourceAccount || '',
    mode: draft.mode,
    style: draft.style,
    skills: draft.skills || [],
    extra: draft.extra || '',
    wordCount: draft.wordCount,
    excerpt: draft.excerpt,
    createdAt: draft.createdAt,
    updatedAt: draft.updatedAt || draft.createdAt
  }
}

async function handleGenerate(request, ctx) {
  const body = await readBody(request)
  const mode = body.mode === 'original' ? 'original' : 'rewrite'
  const article = body.article && typeof body.article === 'object' ? body.article : {}
  const title = clip(String(article.title || '').trim(), 160)
  if (!title) throw new HttpError(400, '缺少选题标题，无法生成。')
  const sourceUrl = clip(String(article.url || '').trim(), 1200)
  const extra = clip(String(body.extra || '').trim(), 600)
  const lib = await ensureLibrary()
  const style = lib.styles.find((s) => s.id === body.styleId) || lib.styles[0]
  if (!style) throw new HttpError(400, '资源库里没有可用的风格卡片，请先在「创作资源」里新建一张。')
  const skillIds = Array.isArray(body.skillIds) ? body.skillIds.map(String) : []
  const skills = lib.skills.filter((s) => skillIds.includes(s.id))
  if (!skills.length && skillIds.length) {
    // 没有匹配到就不叠加，避免因为资源库被改动而中断主流程。
  }

  let content = ''
  let articleInfo = {
    title,
    summary: clip(String(article.summary || ''), 600),
    source: clip(String(article.source || article.account || ''), 120),
    account: clip(String(article.account || ''), 80),
    publishTime: clip(String(article.publishTime || ''), 40),
    platform: ['wechat', 'toutiao'].includes(article.platform) ? article.platform : 'other'
  }

  if (mode === 'rewrite') {
    content = String(article.content || '').trim()
    if (content.length < 60 && isWechatUrl(sourceUrl)) {
      try {
        const detail = await handleArticle(new Request('http://localhost/api/gzh-radar/article?url=' + encodeURIComponent(sourceUrl)))
        const data = await detail.json()
        if (data?.fetchable && data.content) {
          content = data.content
          articleInfo = { ...articleInfo, account: data.account || articleInfo.account, publishTime: data.publishTime || articleInfo.publishTime, source: data.account || articleInfo.source, title: data.title || title }
        }
      } catch { /* 下面统一提示 */ }
    }
    if (content.length < 60) {
      throw new HttpError(400, '没有读到足够的原文正文，无法「原文再创作」。请重试读取原文，或改用「同题原创」。')
    }
  }

  const llm = getLlm(ctx)
  const cfg = await resolveLlm(llm)
  const system = buildSystemPrompt(mode, style, skills)
  const user = buildUserPrompt(mode, articleInfo, content, extra)

  let raw = ''
  let finish = null
  try {
    const stream = llm.stream({
      provider: cfg.provider,
      model: cfg.model,
      ...(cfg.reasoningEffort ? { reasoningEffort: cfg.reasoningEffort } : {}),
      system,
      messages: [{ role: 'user', content: [{ type: 'text', text: user }] }],
      signal: AbortSignal.timeout(260000),
      maxTokens: 8192,
      temperature: 0.85
    })
    for await (const chunk of stream) {
      if (chunk?.type === 'text-delta') raw += chunk.text || ''
      else if (chunk?.type === 'finish') finish = chunk.reason || null
    }
  } catch (error) {
    throw new HttpError(502, 'AI 成稿失败：' + (error?.message || String(error)))
  }

  if (finish && finish.kind === 'error') {
    const failure = finish.failure || {}
    throw new HttpError(502, 'AI 成稿失败：' + (failure.message || failure.code || '模型返回错误') + '。请稍后重试。')
  }
  if (finish && finish.kind === 'aborted') {
    throw new HttpError(504, 'AI 成稿超时或被中断，请稍后重试。')
  }
  const output = cleanModelOutput(raw)
  if (!output || output === '# 今日成稿\n\n') {
    throw new HttpError(502, 'AI 没有返回成稿内容，请稍后重试。')
  }
  if (output.length < 250) {
    throw new HttpError(502, 'AI 返回的内容过短，成稿不完整，请重试。' + (finish?.kind === 'max-tokens' ? '（输出被长度限制截断）' : ''))
  }
  const draft = {
    id: 'draft-' + randomUUID().slice(0, 8),
    title: deriveTitle(output, title),
    sourceTitle: title,
    sourceUrl,
    sourcePlatform: articleInfo.platform,
    sourceAccount: articleInfo.account || '',
    source: articleInfo.source || '',
    mode,
    style: { id: style.id, name: style.name, color: style.color, glyph: style.glyph || style.name.slice(0, 1), tagline: style.tagline || '' },
    skills: skills.map((s) => ({ id: s.id, name: s.name })),
    extra,
    content: output,
    wordCount: output.replace(/\s/g, '').length,
    excerpt: deriveExcerpt(output),
    provider: cfg.provider,
    model: cfg.model,
    createdAt: nowIso(),
    updatedAt: nowIso()
  }
  const drafts = await readDrafts()
  drafts.unshift(draft)
  await writeDrafts(drafts)
  await mkdir(DRAFTS_DIR, { recursive: true })
  await writeFile(join(DRAFTS_DIR, draft.id + '.md'), output, 'utf8').catch(() => {})
  return json({ ok: true, draft, warning: finish?.kind === 'max-tokens' ? '生成达到了单次输出上限，文章可能不完整，建议重试。' : undefined })
}

async function handleDrafts(request) {
  if (request.method === 'GET') {
    const drafts = await readDrafts()
    drafts.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    return json({ ok: true, drafts })
  }
  const body = await readBody(request)
  if (body.action === 'delete') {
    const id = String(body.id || '')
    const drafts = await readDrafts()
    const next = drafts.filter((d) => d.id !== id)
    if (next.length === drafts.length) throw new HttpError(404, '这篇稿件已经不在稿件库里了。')
    await writeDrafts(next)
    await rm(join(DRAFTS_DIR, id + '.md'), { force: true }).catch(() => {})
    return json({ ok: true, drafts: next })
  }
  throw new HttpError(400, '未知的稿件操作。')
}

// ───────────────────────────── 插件挂载 ─────────────────────────────

export function apply(ctx) {
  const connection = ctx.get('connection')
  if (connection?.fetch?.register === undefined) {
    ctx.logger?.warn?.('dsh-gzh-radar: connection.fetch 不可用，数据层路由未挂载')
    return
  }

  // 第一次使用就自动创建本地风格卡片与技能库；不阻塞插件启动。
  void ensureLibrary().catch((error) => ctx.logger?.warn?.('dsh-gzh-radar: 资源库初始化失败：' + (error?.message || error)))

  const rejected = (request) => {
    try {
      const verdict = connection.admit(request)
      return verdict && verdict.rejection !== undefined ? verdict.rejection : undefined
    } catch { return undefined }
  }

  const routes = [
    ['/api/gzh-radar/hot', ['GET'], handleHot],
    ['/api/gzh-radar/search', ['GET'], handleSearch],
    ['/api/gzh-radar/article', ['GET'], handleArticle],
    ['/api/gzh-radar/library', ['GET', 'POST'], handleLibrary],
    ['/api/gzh-radar/drafts', ['GET', 'POST'], handleDrafts],
    ['/api/gzh-radar/generate', ['POST'], (request) => handleGenerate(request, ctx)],
    ['/api/gzh-radar/diag', ['GET'], (request) => handleDiag(request, ctx)]
  ]

  for (const [path, methods, handler] of routes) {
    connection.fetch.register({
      path,
      methods,
      requestBody: 'buffered',
      fetch: async (request) => {
        const bad = rejected(request)
        if (bad !== undefined) return json({ ok: false, error: 'unauthorized' }, bad)
        try {
          return await handler(request)
        } catch (error) {
          const status = error instanceof HttpError ? error.status : 500
          if (status >= 500) ctx.logger?.warn?.(`dsh-gzh-radar ${path} 失败：${error?.stack || error}`)
          return json({ ok: false, error: error?.message || String(error) }, status)
        }
      }
    })
  }
}
