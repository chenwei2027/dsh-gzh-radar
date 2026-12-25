// 公众号雷达 · 客户端共享常量与工具（build.mjs 会把它拼进 factory 作用域）

const API = '/api/gzh-radar'
const VERTICALS = ['科技', '财经', '职场', '健康', '教育', '文化', '生活', '美食', '娱乐', '房产', '汽车', '影视', '历史', '搞笑', '军事', '宠物', '摄影']
const POPULAR_KEYWORDS = ['AI 写作', '年终奖', '健康养生', '年轻人', '消费趋势', '职场沟通', '新能源', '育儿']
const TABS = [
  { key: 'daily', label: '每日热榜', icon: 'radar' },
  { key: 'keyword', label: '关键词追踪', icon: 'search' },
  { key: 'library', label: '创作资源', icon: 'book' },
  { key: 'drafts', label: '我的稿件', icon: 'file' }
]
const GEN_MSGS = ['正在读懂选题与原文…', '正在搭一篇稿子的骨架…', '正在打磨标题与金句…', '正在润色段落与收尾…']

async function apiFetch(path, options = {}) {
  const init = { credentials: 'same-origin', ...options }
  init.headers = { ...(options.headers || {}) }
  if (init.body && !init.headers['content-type']) init.headers['content-type'] = 'application/json'
  let response
  try {
    response = await fetch(API + path, init)
  } catch (error) {
    throw new Error('网络请求失败，请确认本地服务仍在运行。')
  }
  let data = null
  try { data = await response.json() } catch { /* 非 JSON 响应 */ }
  if (!response.ok || data?.ok === false) {
    const msg = data?.error || ('请求失败（HTTP ' + response.status + '）')
    throw new Error(msg)
  }
  return data
}

function cx(...args) {
  return args.filter(Boolean).join(' ')
}

function pad2(n) {
  return String(n).padStart(2, '0')
}

function looksWechat(url) {
  try { return /(^|\.)mp\.weixin\.qq\.com$/i.test(new URL(url).hostname) } catch { return false }
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function safeFilename(value, fallback = '公众号雷达-成稿') {
  const name = String(value || '').replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim()
  return (name || fallback).slice(0, 60)
}

function todayLine() {
  try {
    const d = new Date()
    const date = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'long', day: 'numeric' }).format(d)
    const weekday = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', weekday: 'long' }).format(d)
    return date + ' · ' + weekday
  } catch { return '' }
}

function fmtHotTime(ts) {
  if (!ts) return ''
  try {
    const d = new Date(Number(ts))
    const now = new Date()
    const sameDay = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d) ===
      new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
    const time = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
    if (sameDay) return '今天 ' + time
    return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric' }).format(d) + ' ' + time
  } catch { return '' }
}

function fmtDraftTime(iso) {
  if (!iso) return ''
  try {
    const d = new Date(iso)
    const diff = Date.now() - d.getTime()
    if (diff >= 0 && diff < 60000) return '刚刚'
    if (diff >= 0 && diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前'
    const sameDay = new Date().toDateString() === d.toDateString()
    const time = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
    if (sameDay) return '今天 ' + time
    return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric' }).format(d) + ' ' + time
  } catch { return '' }
}

async function copyPlainText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch { /* 尝试降级 */ }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.left = '-9999px'
    ta.style.top = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch { return false }
}

function downloadMarkdown(title, content) {
  try {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = safeFilename(title) + '.md'
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1500)
    return true
  } catch { return false }
}

function platformText(platform) {
  if (platform === 'wechat') return '微信公众号'
  if (platform === 'toutiao') return '今日头条'
  return '外部站点'
}

function sourceMeta(item) {
  if (!item) return ''
  const parts = []
  if (item.platform === 'wechat') parts.push('微信公众号')
  else if (item.platform === 'toutiao') parts.push('今日头条')
  if (item.category && item.category !== '微信24h热文榜' && item.category !== '头条热榜' && item.category !== '头条搜索') parts.push(item.category)
  return parts.join(' · ')
}

function useEscape(handler, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') { event.stopPropagation(); handler() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [handler, enabled])
}
