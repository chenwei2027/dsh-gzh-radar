// 全媒雷达 · 发布中心 host 端
// 用本机 Microsoft Edge + 独立持久化 profile 连接四个平台，全程可见；遇验证码/滑块/登录失效即停，交还用户。
// 说明：平台页面经常改版。这里的动作是「尽力自动填写 + 证据 + 人工兜底」，不绕过任何验证，也不伪造成功。

import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'

export const PUBLISH_PLATFORMS = [
  {
    id: 'wechat',
    name: '微信公众号',
    short: '公众号',
    glyph: '公',
    color: '#4be08b',
    loginUrl: 'https://mp.weixin.qq.com/',
    hint: '管理员 / 运营者微信扫码；最终发表可能需要管理员再次确认。'
  },
  {
    id: 'channels',
    name: '视频号',
    short: '视频号',
    glyph: '视',
    color: '#45c8ff',
    loginUrl: 'https://channels.weixin.qq.com/',
    hint: '微信扫码并选择要登录的视频号；上传后需要等待转码，封面可能需人工确认。'
  },
  {
    id: 'xhs',
    name: '小红书',
    short: '小红书',
    glyph: '红',
    color: '#ff5b6e',
    loginUrl: 'https://creator.xiaohongshu.com/',
    hint: '小红书 App 扫码或手机号验证码登录；「暂存离开」保存在本机浏览器草稿中。'
  },
  {
    id: 'douyin',
    name: '抖音',
    short: '抖音',
    glyph: '抖',
    color: '#f2f2f2',
    loginUrl: 'https://creator.douyin.com/',
    hint: '抖音 App 扫码或手机号验证码登录；视频封面为必填项，验证码需要人工完成。'
  }
]

const PLATFORM_IDS = PUBLISH_PLATFORMS.map((p) => p.id)
const PLATFORM_BY_ID = new Map(PUBLISH_PLATFORMS.map((p) => [p.id, p]))
const MEDIA_VIDEO = /\.(mp4|mov|m4v|webm|avi|mkv)$/i
const MEDIA_IMAGE = /\.(jpe?g|png|webp|gif|bmp)$/i
const DEFAULT_TIMEOUT = 20000

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' }
  })
}

function nowIso() { return new Date().toISOString() }
function clip(value, max) { return String(value == null ? '' : value).slice(0, max) }
// 发布记录只保留可回看的页面地址，绝不落盘 token / ticket 等登录凭据。
function redactPageUrl(value) {
  try {
    const url = new URL(String(value || ''))
    for (const key of ['token', 'ticket', 'pass_ticket', 'key', 'exportkey', 'uin', 'sid', 'sessionid']) {
      url.searchParams.delete(key)
    }
    return url.toString()
  } catch { return clip(value, 500) }
}
function sleep(ms) { return new Promise((resolvePromise) => setTimeout(resolvePromise, ms)) }
function errorText(error) {
  const raw = error?.message || String(error || '未知错误')
  if (/spawn EPERM|EPERM/i.test(raw)) return '无法启动浏览器进程（spawn EPERM）。请确认当前 DSH 进程有权限启动 Microsoft Edge。'
  if (/Executable doesn't exist|ENOENT/i.test(raw) && /edge|msedge/i.test(raw)) return '没有找到 Microsoft Edge，请先安装 Edge 再重试。'
  return clip(raw.split('\n')[0], 420)
}

function platformInfo(platform) {
  return PLATFORM_BY_ID.get(platform) || { id: platform, name: platform, short: platform, glyph: '发', color: '#9aa7a5', hint: '' }
}

function defaultAccount(platform) {
  return { platform, status: 'unchecked', lastCheckedAt: null, lastError: '', connectedAt: null }
}

function isHttpUrl(value) {
  try { const u = new URL(value); return u.protocol === 'http:' || u.protocol === 'https:' } catch { return false }
}

function screenshotName(runId) {
  return String(runId || 'shot').replace(/[^a-zA-Z0-9_-]/g, '_') + '.png'
}

export function createPublishService({ dataDir, logger } = {}) {
  const base = join(dataDir || '.', 'publish')
  const profilesDir = join(base, 'profiles')
  const evidenceDir = join(base, 'evidence')
  const accountsFile = join(base, 'accounts.json')
  const runsFile = join(base, 'runs.json')
  const sessions = new Map() // platform -> { context, page }
  let playwrightPromise = null
  let playwrightError = ''
  let disposed = false

  function log(level, ...args) {
    try {
      const fn = logger?.[level]
      if (typeof fn === 'function') fn.call(logger, '[publish]', ...args)
    } catch { /* ignore */ }
  }

  async function ensureDirs() {
    await mkdir(profilesDir, { recursive: true })
    await mkdir(evidenceDir, { recursive: true })
  }

  async function readJson(file, fallback) {
    try { return JSON.parse(await readFile(file, 'utf8')) } catch { return fallback }
  }

  async function writeJson(file, data) {
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, JSON.stringify(data, null, 2), 'utf8')
  }

  async function readAccounts() {
    const raw = await readJson(accountsFile, null)
    const stored = raw && typeof raw === 'object' ? raw : {}
    const out = {}
    for (const platform of PLATFORM_IDS) {
      const old = stored[platform] || {}
      out[platform] = {
        ...defaultAccount(platform),
        ...old,
        platform,
        status: ['unchecked', 'awaiting_login', 'connected', 'error'].includes(old.status) ? old.status : 'unchecked'
      }
    }
    return out
  }

  async function saveAccounts(accounts) {
    await ensureDirs()
    await writeJson(accountsFile, accounts)
  }

  async function updateAccount(platform, patch) {
    const accounts = await readAccounts()
    accounts[platform] = { ...(accounts[platform] || defaultAccount(platform)), ...patch, platform }
    await saveAccounts(accounts)
    return accounts[platform]
  }

  async function readRuns() {
    const raw = await readJson(runsFile, [])
    return Array.isArray(raw) ? raw : []
  }

  async function writeRuns(runs) {
    await ensureDirs()
    await writeJson(runsFile, runs.slice(0, 80))
  }

  async function addRun(run) {
    const runs = await readRuns()
    runs.unshift(run)
    await writeRuns(runs)
    return run
  }

  async function updateRun(id, patch) {
    const runs = await readRuns()
    const index = runs.findIndex((r) => r.id === id)
    if (index < 0) return null
    runs[index] = { ...runs[index], ...patch, updatedAt: nowIso() }
    await writeRuns(runs)
    return runs[index]
  }

  async function loadPlaywright() {
    if (!playwrightPromise) {
      playwrightPromise = import('playwright-core').then((mod) => mod.chromium).catch((error) => {
        playwrightError = errorText(error)
        playwrightPromise = null
        throw new Error('浏览器自动化组件未就绪：' + playwrightError + '。请在插件目录执行 npm install 后重载插件。')
      })
    }
    return playwrightPromise
  }

  async function browserInfo() {
    let available = false
    let version = ''
    let error = playwrightError
    try {
      const chromium = await loadPlaywright()
      available = true
      try { version = chromium.executablePath ? '' : '' } catch { /* ignore */ }
    } catch (e) {
      error = errorText(e)
    }
    const candidates = [
      join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe')
    ]
    const edge = candidates.find((p) => { try { return existsSync(p) } catch { return false } }) || ''
    return { available, edgeInstalled: !!edge, engine: 'Microsoft Edge', error: error || (available ? '' : '浏览器自动化组件未加载') }
  }

  function getPages(context) {
    try { return context.pages().filter((p) => !p.isClosed()) } catch { return [] }
  }

  function activePage(session) {
    if (!session) return null
    try {
      if (session.page && !session.page.isClosed()) return session.page
      const pages = getPages(session.context)
      if (pages.length) { session.page = pages[pages.length - 1]; return session.page }
    } catch { /* ignore */ }
    return null
  }

  async function readSessionState(platform) {
    const session = sessions.get(platform)
    if (!session) return { open: false, url: '', loggedIn: false, page: null, context: null }
    const page = activePage(session)
    if (!page) return { open: false, url: '', loggedIn: false, page: null, context: null }
    let url = ''
    try { url = page.url() } catch { /* ignore */ }
    let cookies = []
    try { cookies = await session.context.cookies() } catch { /* ignore */ }
    return { open: true, url, loggedIn: isLoggedIn(platform, url, cookies), page, context: session.context }
  }

  function isLoggedIn(platform, rawUrl, cookies) {
    let u
    try { u = new URL(rawUrl) } catch { return false }
    switch (platform) {
      case 'wechat': {
        if (u.hostname === 'mp.weixin.qq.com') {
          if (u.pathname.startsWith('/cgi-bin/home')) return true
          if (u.pathname.startsWith('/cgi-bin/') && u.searchParams.get('token')) return true
        }
        return false
      }
      case 'channels': {
        const cookie = (cookies || []).find((c) => c.name === 'sessionid' && /channels\.weixin\.qq\.com$/i.test(String(c.domain || '').replace(/^\./, '')))
        if (cookie) return true
        return u.hostname === 'channels.weixin.qq.com' && /^\/platform\/(home|post|finder)/.test(u.pathname)
      }
      case 'xhs':
        return u.hostname === 'creator.xiaohongshu.com' && !/^\/login/i.test(u.pathname) && u.pathname !== '/'
      case 'douyin':
        return u.hostname === 'creator.douyin.com' && /^\/creator-micro\/(home|content|publish)/.test(u.pathname)
      default:
        return false
    }
  }

  async function syncSession(platform, { persist = true } = {}) {
    const state = await readSessionState(platform)
    if (!state.open) return { ...state, account: null }
    const accounts = await readAccounts()
    const current = accounts[platform] || defaultAccount(platform)
    let status = current.status
    let lastError = current.lastError || ''
    if (state.loggedIn) {
      status = 'connected'
      lastError = ''
    } else if (/verify|captcha|challenge|verifycenter/i.test(state.url)) {
      status = 'awaiting_login'
      lastError = '平台要求人工验证，请在浏览器窗口中完成。'
    } else {
      status = 'awaiting_login'
      lastError = ''
    }
    const next = {
      ...current,
      status,
      lastCheckedAt: nowIso(),
      lastError,
      connectedAt: status === 'connected' ? (current.connectedAt || nowIso()) : current.connectedAt
    }
    if (persist) {
      accounts[platform] = next
      await saveAccounts(accounts)
    }
    return { ...state, account: next }
  }

  async function syncAllSessions() {
    for (const platform of PLATFORM_IDS) {
      if (sessions.has(platform)) {
        try { await syncSession(platform) } catch { /* ignore */ }
      }
    }
  }

  async function launchSession(platform) {
    if (disposed) throw new Error('发布中心正在关闭。')
    const info = platformInfo(platform)
    const existing = sessions.get(platform)
    if (existing) {
      const page = activePage(existing)
      if (page && page.url() && page.url() !== 'about:blank') return existing
      try { await existing.context.close() } catch { /* ignore */ }
      sessions.delete(platform)
    }
    await ensureDirs()
    const chromium = await loadPlaywright()
    const profileDir = join(profilesDir, platform)
    await mkdir(profileDir, { recursive: true })
    let context
    try {
      context = await chromium.launchPersistentContext(profileDir, {
        channel: 'msedge',
        headless: false,
        viewport: null,
        args: ['--disable-features=msEdgeSidebarV2', '--start-maximized']
      })
    } catch (error) {
      throw new Error('无法启动 Microsoft Edge：' + errorText(error))
    }
    context.setDefaultTimeout(DEFAULT_TIMEOUT)
    context.setDefaultNavigationTimeout(45000)
    let page = getPages(context)[0] || await context.newPage()
    const session = { context, page }
    sessions.set(platform, session)
    context.on('page', (p) => {
      try { p.on('framenavigated', () => { /* page is tracked via latest */ }); } catch { /* ignore */ }
      session.page = p
      if (platform === 'xhs') {
        try { p.waitForLoadState('domcontentloaded').catch(() => {}) } catch { /* ignore */ }
      }
    })
    context.on('close', () => {
      if (sessions.get(platform) === session) sessions.delete(platform)
      void updateAccount(platform, { lastError: '' }).catch(() => {})
    })
    let ready = false
    try {
      await page.goto(info.loginUrl, { waitUntil: 'domcontentloaded', timeout: 45000 })
      ready = true
    } catch (error) {
      const detail = errorText(error)
      await updateAccount(platform, { status: 'error', lastError: '打开登录页失败：' + detail, lastCheckedAt: nowIso() }).catch(() => {})
      throw new Error('打开' + info.name + '登录页失败：' + detail + '。浏览器窗口已保留，可手动重试。')
    }
    await page.bringToFront().catch(() => {})
    if (ready) {
      await syncSession(platform).catch(() => {})
      await updateAccount(platform, { lastError: '' }).catch(() => {})
    }
    return session
  }

  async function closeSession(platform, { clearCookies = false } = {}) {
    const session = sessions.get(platform)
    if (!session) return
    if (clearCookies) {
      try { await session.context.clearCookies() } catch { /* ignore */ }
    }
    try { await session.context.close() } catch { /* ignore */ }
    sessions.delete(platform)
    await updateAccount(platform, { status: clearCookies ? 'unchecked' : (await readAccounts())[platform]?.status || 'unchecked', lastError: '' }).catch(() => {})
  }

  // ───────────────────────── 页面填写 / 发布动作 ─────────────────────────

  async function visibleLocator(page, selectors) {
    for (const selector of selectors) {
      try {
        const loc = page.locator(selector).first()
        if (await loc.count()) {
          const visible = await loc.isVisible().catch(() => true)
          if (visible) return loc
        }
      } catch { /* 尝试下一个选择器 */ }
    }
    return null
  }

  async function clickMatching(page, patterns, { timeout = 8000 } = {}) {
    for (const pattern of patterns) {
      try {
        const loc = page.getByRole('button', { name: pattern }).first()
        if (await loc.count()) {
          await loc.click({ timeout: Math.min(timeout, 6000) })
          return true
        }
      } catch { /* 尝试文本匹配 */ }
      try {
        const loc = page.getByText(pattern, { exact: false }).first()
        if (await loc.count() && await loc.isVisible().catch(() => true)) {
          await loc.click({ timeout: Math.min(timeout, 6000) })
          return true
        }
      } catch { /* 继续 */ }
    }
    return false
  }

  // 公众号首次打开编辑器会出现「路线指南」引导层，遮住正文并挡住后续操作。
  // 只关闭明确可识别的引导/提示层，不碰任何发布或验证按钮。
  async function dismissWechatTour(page) {
    for (let i = 0; i < 4; i++) {
      const clicked = await clickMatching(page, [/^我知道了$/, /^知道了$/, /^跳过引导$/, /^跳过$/], { timeout: 1500 }).catch(() => false)
      if (!clicked) break
      await page.waitForTimeout(450)
    }
  }

  async function fillContentEditable(locator, text) {
    await locator.click({ timeout: 8000 })
    await locator.page().keyboard.press('Control+A').catch(() => {})
    await locator.page().keyboard.press('Backspace').catch(() => {})
    await locator.page().keyboard.insertText(String(text || '')).catch(async () => {
      try { await locator.fill(String(text || '')) } catch { /* ignore */ }
    })
  }

  async function screenshotEvidence(page, runId) {
    try {
      await ensureDirs()
      const file = join(evidenceDir, screenshotName(runId))
      await page.screenshot({ path: file, fullPage: false, timeout: 10000 })
      return file
    } catch { return '' }
  }

  function platformAdapter(platform) {
    if (platform === 'xhs') return xhsAdapter
    if (platform === 'douyin') return douyinAdapter
    if (platform === 'channels') return channelsAdapter
    if (platform === 'wechat') return wechatAdapter
    return null
  }

  async function requestFileCheck(paths, expect = 'any') {
    const list = paths.map((p) => String(p || '').trim()).filter(Boolean)
    if (!list.length) return { files: [], error: '没有填写素材路径。' }
    const files = []
    for (const item of list) {
      const full = resolve(item)
      try {
        const st = await stat(full)
        if (!st.isFile()) return { files: [], error: '不是文件：' + full }
      } catch {
        return { files: [], error: '找不到文件：' + full }
      }
      if (expect === 'video' && !MEDIA_VIDEO.test(full)) return { files: [], error: '不是支持的视频文件：' + full + '（支持 mp4/mov/m4v/webm）' }
      if (expect === 'image' && !MEDIA_IMAGE.test(full)) return { files: [], error: '不是支持的图片文件：' + full + '（支持 jpg/png/webp）' }
      files.push(full)
    }
    return { files }
  }

  // 小红书：四平台里选择器最清晰、验证也最优先的链路。
  const xhsAdapter = {
    async open(page, run) {
      const kind = run.kind === 'image' ? 'image' : 'video'
      const target = kind === 'image' ? 'image' : 'video'
      await page.goto('https://creator.xiaohongshu.com/publish/publish?from=homepage&target=' + target, { waitUntil: 'domcontentloaded', timeout: 45000 })
      await page.waitForTimeout(1200)
      return { url: page.url() }
    },
    async upload(page, run) {
      const kind = run.kind === 'image' ? 'image' : 'video'
      const check = await requestFileCheck(run.mediaPaths || [], kind)
      if (check.error) throw new Error(check.error)
      const selectors = kind === 'image'
        ? ['input[type="file"][accept*="image"]', 'input[type="file"]']
        : ['div[class^="upload-content"] input[class="upload-input"]', 'input[type="file"][accept*="video"]', 'input[type="file"]']
      const input = await visibleLocator(page, selectors)
      if (!input) throw new Error('未找到小红书上传控件，页面可能已改版；已停在发布页。')
      await input.setInputFiles(check.files)
      await page.waitForTimeout(1800)
      // 标题框出现代表页面已经进入可编辑状态；大视频仍需等待平台上传完。
      await page.waitForSelector('input[placeholder*="填写标题"]', { timeout: 45000 })
      await page.waitForTimeout(1500)
      return { files: check.files.length }
    },
    async fill(page, run) {
      const fields = run.fields || {}
      const title = await visibleLocator(page, ['input[placeholder*="填写标题"]'])
      if (!title) throw new Error('未找到小红书标题输入框。')
      await title.fill(Array.from(String(fields.title || '')).slice(0, 20).join(''))
      let body = String(fields.body || '').trim()
      const tags = String(fields.tags || '').trim()
      if (tags && !body.includes('#')) body += '\n\n' + tags.split(/[\s,，]+/).filter(Boolean).map((t) => '#' + t.replace(/^#/, '')).join(' ')
      const bodyLoc = await visibleLocator(page, ['p[data-placeholder*="输入正文描述"]', '[contenteditable="true"][data-placeholder*="输入正文描述"]', '.ql-editor'])
      if (bodyLoc) await fillContentEditable(bodyLoc, Array.from(body).slice(0, 1000).join(''))
      return { titleChars: Math.min(20, Array.from(String(fields.title || '')).length), bodyChars: Math.min(1000, Array.from(body).length) }
    },
    async saveDraft(page) {
      const clicked = await clickMatching(page, [/暂存离开/])
      await page.waitForTimeout(1600)
      return { ok: clicked, message: clicked ? '已点击「暂存离开」。注意：小红书暂存草稿保存在本机浏览器里，不是云端草稿。' : '未找到「暂存离开」按钮，请在弹出的 Edge 窗口中手动保存。', state: clicked ? 'draft_saved' : 'manual' }
    },
    async publish(page) {
      const btn = page.getByRole('button', { name: /^发布$/ }).last()
      let clicked = false
      try {
        if (await btn.count() && await btn.isVisible().catch(() => true)) {
          await btn.click({ timeout: 8000 })
          clicked = true
        }
      } catch { /* fallback */ }
      if (!clicked) clicked = await clickMatching(page, [/^发布$/, /立即发布/])
      if (!clicked) return { state: 'manual', message: '没找到小红书「发布」按钮（可能还未上传完或页面改版），请检查 Edge 窗口后手动发布。' }
      try {
        await page.waitForURL(/\/publish\/success/, { timeout: 45000 })
        return { state: 'published', message: '已到小红书发布成功页。请仍以平台笔记列表为准。', verified: true }
      } catch {
        const text = await page.locator('body').innerText({ timeout: 4000 }).catch(() => '')
        if (/验证码|安全验证|滑动|verify/i.test(text)) return { state: 'awaiting_verification', message: '小红书要求人工验证，请在 Edge 窗口中完成。' }
        return { state: 'awaiting_verification', message: '已点击发布，但未捕获到成功页；请在 Edge 窗口中确认结果（不要盲目重复点击）。', verified: false }
      }
    }
  }

  const douyinAdapter = {
    async open(page) {
      await page.goto('https://creator.douyin.com/creator-micro/content/upload', { waitUntil: 'domcontentloaded', timeout: 45000 })
      await page.waitForTimeout(1200)
      return { url: page.url() }
    },
    async upload(page, run) {
      const check = await requestFileCheck(run.mediaPaths || [], 'video')
      if (check.error) throw new Error(check.error)
      const input = await visibleLocator(page, ['input[type="file"]'])
      if (!input) throw new Error('未找到抖音上传控件，页面可能已改版或在登录页。')
      await input.setInputFiles(check.files[0])
      await page.waitForURL(/\/creator-micro\/content\/publish/, { timeout: 60000 }).catch(() => {})
      await page.waitForTimeout(2000)
      return { files: 1 }
    },
    async fill(page, run) {
      const fields = run.fields || {}
      const title = await visibleLocator(page, ['input[placeholder*="标题"]'])
      if (title) await title.fill(Array.from(String(fields.title || '')).slice(0, 30).join(''))
      let body = String(fields.body || '').trim()
      const tags = String(fields.tags || '').trim()
      if (tags && !body.includes('#')) body += '\n\n' + tags.split(/[\s,，]+/).filter(Boolean).map((t) => '#' + t.replace(/^#/, '')).join(' ')
      const editor = await visibleLocator(page, ['.zone-container.editor-kit-container', '[contenteditable="true"]'])
      if (editor) await fillContentEditable(editor, body)
      let coverState = 'none'
      if (String(fields.coverPath || '').trim()) {
        const check = await requestFileCheck([fields.coverPath], 'image')
        if (check.error) throw new Error(check.error)
        try {
          await clickMatching(page, [/选择封面/])
          await page.waitForTimeout(900)
          const coverInput = page.locator('.semi-upload-hidden-input').last()
          if (await coverInput.count()) {
            await coverInput.setInputFiles(check.files[0])
            await page.waitForTimeout(1200)
            await clickMatching(page, [/^完成$/, /确认/])
            await page.waitForTimeout(900)
            coverState = 'uploaded'
          }
        } catch { coverState = 'manual' }
      }
      if (coverState !== 'uploaded') coverState = coverState === 'manual' ? 'manual' : 'missing'
      return { coverState }
    },
    async saveDraft(page) {
      const clicked = await clickMatching(page, [/保存草稿/, /暂存离开/])
      await page.waitForTimeout(1600)
      return clicked
        ? { ok: true, state: 'draft_saved', message: '已点击保存草稿。若页面弹出确认框，请在 Edge 窗口里确认。' }
        : { ok: false, state: 'manual', message: '没找到抖音保存草稿按钮，请检查 Edge 窗口并在那里保存。' }
    },
    async publish(page) {
      const clicked = await clickMatching(page, [/^发布$/, /立即发布/])
      if (!clicked) return { state: 'manual', message: '没找到抖音「发布」按钮（封面可能还没设置或页面改版），请检查 Edge 窗口。' }
      try {
        await page.waitForURL(/\/creator-micro\/content\/manage/, { timeout: 45000 })
        return { state: 'published', message: '已跳转到抖音内容管理页。请以平台列表为准。', verified: true }
      } catch {
        const url = page.url()
        if (/verifycenter|verify|captcha/i.test(url)) return { state: 'awaiting_verification', message: '抖音触发人机验证，请在 Edge 窗口完成。' }
        return { state: 'awaiting_verification', message: '已点击发布，但未捕获到跳转；请在 Edge 窗口中确认结果，不要盲目重复点击。', verified: false }
      }
    }
  }

  const channelsAdapter = {
    async open(page) {
      await page.goto('https://channels.weixin.qq.com/platform/post/create', { waitUntil: 'domcontentloaded', timeout: 45000 })
      await page.waitForTimeout(1500)
      return { url: page.url() }
    },
    async upload(page, run) {
      const check = await requestFileCheck(run.mediaPaths || [], 'video')
      if (check.error) throw new Error(check.error)
      const input = await visibleLocator(page, ['input[type="file"]'])
      if (!input) throw new Error('未找到视频号上传控件；可能登录态失效或页面改版。')
      await input.setInputFiles(check.files[0])
      await page.waitForTimeout(2500)
      return { files: 1 }
    },
    async fill(page, run) {
      const fields = run.fields || {}
      const shortTitle = String(fields.title || '').trim()
      const short = await visibleLocator(page, ['input[placeholder*="标题"]', 'input[placeholder*="短标题"]'])
      if (short) await short.fill(Array.from(shortTitle).slice(0, 16).join(''))
      let body = String(fields.body || '').trim()
      const tags = String(fields.tags || '').trim()
      if (tags && !body.includes('#')) body += '\n\n' + tags.split(/[\s,，]+/).filter(Boolean).map((t) => '#' + t.replace(/^#/, '')).join(' ')
      const editor = await visibleLocator(page, ['[contenteditable="true"]', 'textarea[placeholder*="描述"]'])
      if (editor) await fillContentEditable(editor, body)
      return { uploaded: true }
    },
    async saveDraft(page) {
      const clicked = await clickMatching(page, [/保存草稿/, /存为草稿/])
      await page.waitForTimeout(1200)
      return clicked
        ? { ok: true, state: 'draft_saved', message: '已点击保存草稿。视频号上传/转码可能仍在进行，请在 Edge 窗口确认。' }
        : { ok: false, state: 'manual', message: '没找到视频号保存草稿按钮，请检查 Edge 窗口后手动保存。' }
    },
    async publish(page) {
      const clicked = await clickMatching(page, [/^发表$/, /^发布$/])
      if (!clicked) return { state: 'manual', message: '没找到视频号「发表」按钮，请检查 Edge 窗口（可能需要等转码完成并手动选封面）。' }
      await page.waitForTimeout(1800)
      return { state: 'awaiting_verification', message: '已点击视频号发表按钮。视频号可能要求管理员确认或校验封面；请在 Edge 窗口中确认最终结果。', verified: false }
    }
  }

  const wechatAdapter = {
    async open(page) {
      let token = ''
      try { token = new URL(page.url()).searchParams.get('token') || '' } catch { /* ignore */ }
      if (!token) {
        // 先回首页以获得带 token 的地址（不把 token 写入任何日志/响应）。
        await page.goto('https://mp.weixin.qq.com/', { waitUntil: 'domcontentloaded', timeout: 45000 })
        await page.waitForTimeout(1200)
        try { token = new URL(page.url()).searchParams.get('token') || '' } catch { /* ignore */ }
      }
      if (!token) throw new Error('未从当前页面读到公众号 token，请先确认公众号后台已登录。')
      await page.goto('https://mp.weixin.qq.com/cgi-bin/appmsg?t=media/appmsg_edit_v2&action=edit&isNew=1&type=77&token=' + encodeURIComponent(token) + '&lang=zh_CN', { waitUntil: 'domcontentloaded', timeout: 45000 })
      await page.waitForTimeout(2500)
      return { url: 'editor' }
    },
    async upload() {
      // 公众号封面需要从图片库选择；首版把封面留给用户在可见编辑器中确认，避免伪造成功。
      return { files: 0, note: '封面在公众号编辑器中需要从图片库选择；如已填封面路径，请在 Edge 窗口手动上传。' }
    },
    async fill(page, run) {
      const fields = run.fields || {}
      const title = await visibleLocator(page, ['.title-editor__input .ProseMirror', '#title-editor .ProseMirror', '.title-editor__input', '#title'])
      if (!title) throw new Error('未找到公众号标题编辑器。')
      const titleText = Array.from(String(fields.title || '')).slice(0, 64).join('')
      try { await fillContentEditable(title, titleText) } catch { try { await title.fill(titleText) } catch { /* ignore */ } }
      const body = await visibleLocator(page, ['#ueditor_0 .ProseMirror', '.ProseMirror[contenteditable="true"]', '[contenteditable="true"]'])
      if (body) await fillContentEditable(body, String(fields.body || '').trim())
      const summary = await visibleLocator(page, ['#js_description'])
      if (summary) { try { await summary.fill(String(fields.summary || '').trim()) } catch { /* ignore */ } }
      const author = await visibleLocator(page, ['#author'])
      if (author && fields.author) { try { await author.fill(String(fields.author).trim()) } catch { /* ignore */ } }
      await dismissWechatTour(page)
      return { note: '正文以纯文本写入；如需富文本排版，请在 Edge 窗口中编辑。封面也请确认。' }
    },
    async saveDraft(page) {
      const clicked = await clickMatching(page, [/保存为草稿/, /保存草稿/])
      await page.waitForTimeout(1800)
      return clicked
        ? { ok: true, state: 'draft_saved', message: '已点击保存为草稿。请在 Edge 窗口确认编辑器提示。' }
        : { ok: false, state: 'manual', message: '没找到「保存为草稿」按钮，请检查 Edge 窗口后手动保存。' }
    },
    async publish(page) {
      const clicked = await clickMatching(page, [/^发表$/, /发表/])
      if (!clicked) return { state: 'manual', message: '没找到公众号「发表」按钮，请检查 Edge 窗口。' }
      await page.waitForTimeout(2000)
      const text = await page.locator('body').innerText({ timeout: 4000 }).catch(() => '')
      if (/管理员.*验证|扫码.*验证|二维码|发表方式|群发通知|创作来源/.test(text)) {
        return { state: 'awaiting_verification', message: '公众号发表流程需要人工确认（可能含管理员扫码 / 群发确认），请在 Edge 窗口中完成。' }
      }
      return { state: 'awaiting_verification', message: '已点击发表，但未见明确成功页；请在公众号后台「已发表 / 发表记录」里核对，勿重复点击。', verified: false }
    }
  }

  async function runAction(platform, run) {
    const adapter = platformAdapter(platform)
    const session = sessions.get(platform)
    if (!adapter) throw new Error('不支持的平台。')
    if (!session) throw new Error('账号还没有打开浏览器，请先在「账号连接」里点击扫码登录。')
    const page = activePage(session)
    if (!page) throw new Error('浏览器窗口已关闭，请重新打开登录。')
    const state = await readSessionState(platform)
    if (!state.loggedIn) throw new Error('登录状态尚未确认（可能已过期），请先在账号连接里扫码登录或重新检查。')
    await page.bringToFront().catch(() => {})

    // 依 run.action 执行：prepare（填好停在发布前） / draft（保存草稿） / publish（发布）
    if (run.action === 'prepare' || run.action === 'draft' || run.action === 'publish') {
      const opened = await adapter.open(page, run)
      if (run.action === 'prepare' || run.action === 'draft' || run.action === 'publish') {
        // 让登录页/创作页有机会重定向
        await page.waitForTimeout(800)
        if (!(await readSessionState(platform)).loggedIn) throw new Error('平台登录已失效，请回到账号连接重新扫码登录。')
        if (adapter.upload) await adapter.upload(page, run)
        if (adapter.fill) await adapter.fill(page, run)
      }
      if (run.action === 'prepare') {
        await page.waitForTimeout(700)
        return { state: 'prepared', message: '已填好并停在发布前，请在 Edge 窗口检查内容后手动点发布。', url: page.url() }
      }
      if (run.action === 'draft') {
        return await adapter.saveDraft(page)
      }
      return await adapter.publish(page)
    }
    throw new Error('未知的发布动作。')
  }

  async function handleRun(body) {
    const platform = String(body.platform || '')
    const info = platformInfo(platform)
    if (!PLATFORM_BY_ID.has(platform)) return json({ ok: false, error: '不支持的平台。' }, 400)
    const action = String(body.action || 'prepare')
    if (!['prepare', 'draft', 'publish'].includes(action)) return json({ ok: false, error: '未知发布动作。' }, 400)
    const fields = body.fields && typeof body.fields === 'object' ? body.fields : {}
    const kind = platform === 'wechat' ? 'article' : (body.kind === 'image' ? 'image' : 'video')
    const runId = 'run-' + randomUUID().slice(0, 8)
    const run = {
      id: runId,
      draftId: clip(String(body.draftId || ''), 80),
      platform,
      platformName: info.name,
      action,
      kind,
      title: clip(String(fields.title || ''), 80),
      state: 'running',
      message: '',
      pageUrl: '',
      evidence: '',
      createdAt: nowIso(),
      updatedAt: nowIso()
    }
    await addRun(run)
    try {
      if (action === 'publish' && body.confirm !== true) {
        await updateRun(runId, { state: 'failed', message: '发布前需要确认。' })
        return json({ ok: false, error: '点击发布前需要确认。', run: await readRun(runId) }, 400)
      }
      const result = await runAction(platform, {
        ...body,
        id: runId,
        action,
        kind,
        fields,
        mediaPaths: Array.isArray(body.mediaPaths) ? body.mediaPaths : (body.mediaPaths ? [body.mediaPaths] : []),
        featureIds: Array.isArray(body.featureIds) ? body.featureIds : []
      })
      const s = sessions.get(platform)
      const page = s ? activePage(s) : null
      let evidence = ''
      if (page) evidence = await screenshotEvidence(page, runId)
      const updated = await updateRun(runId, {
        state: result.state || 'completed',
        message: clip(result.message || '', 500),
        pageUrl: clip(redactPageUrl(result.url || (page ? page.url() : '')), 500),
        evidence: evidence ? clip(evidence, 500) : '',
        verified: !!result.verified
      })
      return json({ ok: true, run: updated, message: updated.message })
    } catch (error) {
      const message = errorText(error)
      await updateRun(runId, { state: 'failed', message }).catch(() => {})
      return json({ ok: false, error: message, run: await readRun(runId) }, 400)
    }
  }

  async function readRun(id) {
    const runs = await readRuns()
    return runs.find((r) => r.id === id) || null
  }

  async function view() {
    await syncAllSessions().catch(() => {})
    const accounts = await readAccounts()
    const info = await browserInfo()
    const runs = await readRuns()
    return {
      ok: true,
      platforms: PUBLISH_PLATFORMS.map((p) => ({ ...p })),
      accounts: PLATFORM_IDS.map((id) => ({
        ...defaultAccount(id),
        ...accounts[id],
        windowOpen: sessions.has(id) && !!activePage(sessions.get(id)),
        name: platformInfo(id).name,
        hint: platformInfo(id).hint
      })),
      browser: info,
      runs: runs.slice(0, 30)
    }
  }

  async function handlePost(body) {
    const action = String(body.action || 'view')
    if (action === 'view') return json(await view())
    if (action === 'login' || action === 'check') {
      const platform = String(body.platform || '')
      if (!PLATFORM_BY_ID.has(platform)) return json({ ok: false, error: '不支持的平台。' }, 400)
      try {
        await launchSession(platform)
        const state = await syncSession(platform)
        const all = await view()
        return json({ ok: true, view: all, account: all.accounts.find((a) => a.platform === platform), message: state.loggedIn ? '已检测到登录状态。' : '浏览器已打开，请在弹出的 Edge 窗口里完成登录（扫码/验证码），完成后页面会自动检测。' })
      } catch (error) {
        await updateAccount(platform, { status: 'error', lastError: errorText(error), lastCheckedAt: nowIso() }).catch(() => {})
        return json({ ok: false, error: errorText(error) }, 400)
      }
    }
    if (action === 'logout') {
      const platform = String(body.platform || '')
      if (!PLATFORM_BY_ID.has(platform)) return json({ ok: false, error: '不支持的平台。' }, 400)
      await closeSession(platform, { clearCookies: true }).catch(() => {})
      return json({ ok: true, view: await view(), message: '已退出登录并关闭该平台的浏览器窗口。' })
    }
    if (action === 'close') {
      const platform = String(body.platform || '')
      if (PLATFORM_BY_ID.has(platform)) await closeSession(platform).catch(() => {})
      else for (const id of PLATFORM_IDS) await closeSession(id).catch(() => {})
      return json({ ok: true, view: await view(), message: '已关闭浏览器窗口，登录态保留在本地浏览器 profile 中。' })
    }
    if (action === 'run') {
      // 外层 action 用于路由到「执行发布动作」，真正的准备 / 存草稿 / 发布放在 runAction。
      return handleRun({ ...body, action: String(body.runAction || 'prepare') })
    }
    return json({ ok: false, error: '未知的发布中心操作。' }, 400)
  }

  async function handle(request) {
    try {
      const url = new URL(request.url, 'http://localhost')
      if (request.method === 'GET') return json(await view())
      if (request.method === 'POST') {
        let body = {}
        try { body = (await request.json()) || {} } catch { /* empty body */ }
        return await handlePost(body)
      }
      return json({ ok: false, error: '不支持的请求方法。' }, 405)
    } catch (error) {
      log('warn', 'handle 失败：', error?.stack || error)
      return json({ ok: false, error: errorText(error) }, 500)
    }
  }

  async function dispose() {
    disposed = true
    for (const platform of [...sessions.keys()]) {
      try { await closeSession(platform, { clearCookies: false }) } catch { /* ignore */ }
    }
  }

  function startup() {
    // 只确保目录存在，不主动启动浏览器。
    void ensureDirs().catch(() => {})
    // 清理以前的旧截图之外不做任何事；不删除登录 profile。
    return Promise.resolve()
  }

  return { handle, view, dispose, startup, _paths: { base, profilesDir, evidenceDir } }
}
