// 公众号雷达 · 客户端注册（build.mjs 会把本文件接在 app.js 之后）

const STYLE_TAG_ID = 'gzh-radar-styles'

function ensureRadarStyles() {
  if (typeof document === 'undefined' || !document.head) return
  let el = document.getElementById(STYLE_TAG_ID)
  if (!el) {
    el = document.createElement('style')
    el.id = STYLE_TAG_ID
    document.head.appendChild(el)
  }
  if (el.textContent !== GZH_CSS) el.textContent = GZH_CSS
}

function RadarSidebarIcon(props) {
  const size = (props && props.size) || 18
  return h(
    'span',
    {
      className: 'gzh-sidebar-icon',
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        color: 'inherit'
      },
      'aria-hidden': 'true'
    },
    h(Ico, { name: 'radar', size: size, strokeWidth: 1.9 })
  )
}

function RadarApp(props) {
  return h(RadarBoundary, null, h(Root, props))
}

function apply(ctx) {
  try { ensureRadarStyles() } catch (error) { /* 样式注入失败不阻断面板 */ }
  ctx.slots.inject('main', () => ctx.slots.register(
    { name: 'main', key: 'gzh-radar', label: '公众号雷达' },
    RadarApp
  ))
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register(
    { name: 'sidebar.panellist', id: 'gzh-radar', label: '公众号雷达', order: 101 },
    RadarSidebarIcon
  ))
}

return { name: 'dsh-gzh-radar', inject: ['slots'], apply }
