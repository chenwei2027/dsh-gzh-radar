// 全媒雷达 · 内联 SVG 图标（全部 currentColor，跟随主题）

const ICON_PATHS = {
  radar: [
    h('circle', { key: 'a', cx: 12, cy: 12, r: 9 }),
    h('circle', { key: 'b', cx: 12, cy: 12, r: 5.2 }),
    h('path', { key: 'c', d: 'M12 12l5.8-4.2' }),
    h('circle', { key: 'd', cx: 12, cy: 12, r: 1.2, fill: 'currentColor', stroke: 'none' }),
    h('path', { key: 'e', d: 'M12 3v2M21 12h-2' })
  ],
  sparkles: [
    h('path', { key: 'a', d: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z' }),
    h('path', { key: 'b', d: 'M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z' }),
    h('path', { key: 'c', d: 'M5 3.5l.5 1.5L7 5.5 5.5 6 5 7.5 4.5 6 3 5.5 4.5 5 5 3.5z' })
  ],
  refresh: [
    h('path', { key: 'a', d: 'M20 11a8 8 0 10-2.35 6.1' }),
    h('path', { key: 'b', d: 'M20 4.5V11h-6.5' })
  ],
  external: [
    h('path', { key: 'a', d: 'M14 4h6v6' }),
    h('path', { key: 'b', d: 'M20 4l-9 9' }),
    h('path', { key: 'c', d: 'M18 13.5V19a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5.5' })
  ],
  search: [
    h('circle', { key: 'a', cx: 11, cy: 11, r: 7 }),
    h('path', { key: 'b', d: 'M16.5 16.5L21 21' })
  ],
  flame: [
    h('path', { key: 'a', d: 'M12 22c4.1 0 7-2.8 7-6.8 0-2.7-1.6-4.7-3.5-6.4-.5 1.8-1.6 2.8-2.6 3.2.2-2.8-1-5.7-3.9-7.9.3 3.8-3.4 6.7-4 10.9C5 19.1 8 22 12 22z' }),
    h('path', { key: 'b', d: 'M12 22c1.9 0 3.2-1.4 3.2-3.2 0-1.5-1-2.6-2.4-3.8-.2 1.3-.9 2-1.7 2.4-.2-1-.7-1.9-1.4-2.7-.1 1.7-1 3-1 4.2 0 1.8 1.4 3.1 3.3 3.1z' })
  ],
  arrowRight: [
    h('path', { key: 'a', d: 'M5 12h14M13 6l6 6-6 6' })
  ],
  arrowLeft: [
    h('path', { key: 'a', d: 'M19 12H5M11 6l-6 6 6 6' })
  ],
  close: [
    h('path', { key: 'a', d: 'M6 6l12 12M18 6L6 18' })
  ],
  plus: [
    h('path', { key: 'a', d: 'M12 5v14M5 12h14' })
  ],
  edit: [
    h('path', { key: 'a', d: 'M4 20h4L19 9l-4-4L4 16v4z' }),
    h('path', { key: 'b', d: 'M13.5 6.5l4 4' })
  ],
  trash: [
    h('path', { key: 'a', d: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13' }),
    h('path', { key: 'b', d: 'M10 11v6M14 11v6' })
  ],
  copy: [
    h('rect', { key: 'a', x: 9, y: 9, width: 11, height: 11, rx: 2 }),
    h('path', { key: 'b', d: 'M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1' })
  ],
  download: [
    h('path', { key: 'a', d: 'M12 3v12M7 10l5 5 5-5M5 21h14' })
  ],
  check: [
    h('path', { key: 'a', d: 'M4.5 12.5l5 5L20 6.5' })
  ],
  chevronDown: [
    h('path', { key: 'a', d: 'M6 9l6 6 6-6' })
  ],
  chevronRight: [
    h('path', { key: 'a', d: 'M9 6l6 6-6 6' })
  ],
  book: [
    h('path', { key: 'a', d: 'M4 5.5A2.5 2.5 0 016.5 3H20v15H6.5A2.5 2.5 0 004 20.5v-15z' }),
    h('path', { key: 'b', d: 'M4 18.5A2.5 2.5 0 016.5 16H20' }),
    h('path', { key: 'c', d: 'M8 7.5h7' })
  ],
  file: [
    h('path', { key: 'a', d: 'M6 3h8l4 4v14H6V3z' }),
    h('path', { key: 'b', d: 'M14 3v4h4M9 12h6M9 16h6' })
  ],
  alert: [
    h('circle', { key: 'a', cx: 12, cy: 12, r: 9 }),
    h('path', { key: 'b', d: 'M12 7.5v5.5' }),
    h('circle', { key: 'c', cx: 12, cy: 16.4, r: 1, fill: 'currentColor', stroke: 'none' })
  ],
  info: [
    h('circle', { key: 'a', cx: 12, cy: 12, r: 9 }),
    h('path', { key: 'b', d: 'M12 11v5.5' }),
    h('circle', { key: 'c', cx: 12, cy: 7.8, r: 1, fill: 'currentColor', stroke: 'none' })
  ],
  clock: [
    h('circle', { key: 'a', cx: 12, cy: 12, r: 9 }),
    h('path', { key: 'b', d: 'M12 7v5.5l3.5 2' })
  ],
  upload: [
    h('path', { key: 'a', d: 'M12 16V4M7 9l5-5 5 5M4 20h16' })
  ],
  folder: [
    h('path', { key: 'a', d: 'M3 6.5h7l2 2h9V19H3V6.5z' })
  ],
  layers: [
    h('path', { key: 'a', d: 'M12 3l9 5-9 5-9-5 9-5z' }),
    h('path', { key: 'b', d: 'M3 12.5l9 5 9-5M3 16.5l9 5 9-5' })
  ],
  bolt: [
    h('path', { key: 'a', d: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z' })
  ],
  pen: [
    h('path', { key: 'a', d: 'M4 20l4.2-1L19 8.2a2 2 0 000-2.8l-.4-.4a2 2 0 00-2.8 0L5 15.8 4 20z' }),
    h('path', { key: 'b', d: 'M13.5 6.5l4 4' })
  ],
  quote: [
    h('path', { key: 'a', d: 'M9 7H5.5A1.5 1.5 0 004 8.5v3A1.5 1.5 0 005.5 13H8v1.5A2.5 2.5 0 015.5 17M19 7h-3.5A1.5 1.5 0 0014 8.5v3a1.5 1.5 0 001.5 1.5H18v1.5a2.5 2.5 0 01-2.5 2.5' })
  ],
  bookmark: [
    h('path', { key: 'a', d: 'M6 4h12v17l-6-4-6 4V4z' })
  ],
  shield: [
    h('path', { key: 'a', d: 'M12 3l7 3v5c0 4.6-2.8 8-7 10-4.2-2-7-5.4-7-10V6l7-3z' }),
    h('path', { key: 'b', d: 'M9 12l2 2 4-4' })
  ],
  ghost: [
    h('path', { key: 'a', d: 'M5 20V11a7 7 0 0114 0v9l-2.3-2-2.4 2-2.3-2-2.3 2-2.4-2L5 20z' }),
    h('circle', { key: 'b', cx: 9.3, cy: 11, r: 1, fill: 'currentColor', stroke: 'none' }),
    h('circle', { key: 'c', cx: 14.7, cy: 11, r: 1, fill: 'currentColor', stroke: 'none' })
  ],
  play: [
    h('path', { key: 'a', d: 'M8 5.5l10.5 6.5L8 18.5v-13z' })
  ],
  image: [
    h('rect', { key: 'a', x: 3, y: 4, width: 18, height: 16, rx: 2.5 }),
    h('circle', { key: 'b', cx: 8.5, cy: 9.5, r: 1.5 }),
    h('path', { key: 'c', d: 'M4 17l4.5-4.5 3.5 3.5 3-3L20 17' })
  ],
  monitor: [
    h('rect', { key: 'a', x: 3, y: 4, width: 18, height: 13, rx: 2 }),
    h('path', { key: 'b', d: 'M8 21h8M12 17v4' })
  ]
}

function Ico(props) {
  const { name, size = 18, strokeWidth = 1.75, className = '', style } = props || {}
  return h(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': 'true',
      focusable: 'false',
      className: 'gz-ico ' + className,
      style
    },
    ...(ICON_PATHS[name] || ICON_PATHS.sparkles)
  )
}

function Spinner(props) {
  const size = (props && props.size) || 16
  return h('span', { className: 'gz-spinner', style: { width: size, height: size }, 'aria-hidden': 'true' })
}

function Kicker(props) {
  return h('div', { className: 'gz-eyebrow ' + (props.className || '') }, h('span', { className: 'gz-eyebrow-line' }), props.children)
}

function Notice(props) {
  const { tone = 'info', icon = 'info', children, action, className = '' } = props || {}
  return h(
    'div',
    { className: 'gz-notice gz-notice-' + tone + ' ' + className, role: tone === 'error' ? 'alert' : 'status' },
    h('span', { className: 'gz-notice-icon' }, h(Ico, { name: icon, size: 15 })),
    h('div', { className: 'gz-notice-body' }, children),
    action || null
  )
}

function EmptyState(props) {
  const { icon = 'radar', title, description, children, className = '' } = props || {}
  return h(
    'div',
    { className: 'gz-empty ' + className },
    h('span', { className: 'gz-empty-icon' }, h(Ico, { name: icon, size: 24 })),
    title ? h('h3', { className: 'gz-empty-title' }, title) : null,
    description ? h('p', { className: 'gz-empty-desc' }, description) : null,
    children ? h('div', { className: 'gz-empty-actions' }, children) : null
  )
}

function SkeletonLines(props) {
  const count = (props && props.count) || 3
  const widths = (props && props.widths) || ['92%', '74%', '48%']
  return h(
    'div',
    { className: 'gz-skel-lines', 'aria-hidden': 'true' },
    Array.from({ length: count }).map((_, i) =>
      h('span', { key: i, className: 'gz-skel gz-skel-line', style: { width: widths[i % widths.length] } })
    )
  )
}

function PanelSkeleton(props) {
  const rows = (props && props.rows) || 5
  return h(
    'section',
    { className: 'gz-panel gz-panel-skeleton', 'aria-hidden': 'true' },
    h(
      'div',
      { className: 'gz-panel-head' },
      h('span', { className: 'gz-skel gz-skel-avatar' }),
      h('div', { className: 'gz-panel-skel-title' }, h('span', { className: 'gz-skel gz-skel-line', style: { width: '118px' } }), h('span', { className: 'gz-skel gz-skel-line', style: { width: '170px', height: '10px' } }))
    ),
    Array.from({ length: rows }).map((_, i) =>
      h(
        'div',
        { key: i, className: 'gz-row gz-row-skeleton' },
        h('span', { className: 'gz-skel gz-skel-rank' }),
        h('div', { className: 'gz-row-content' }, h('span', { className: 'gz-skel gz-skel-line', style: { width: (84 - i * 6) + '%', height: '15px' } }), h('span', { className: 'gz-skel gz-skel-line', style: { width: '46%', height: '10px', marginTop: '10px' } }))
      )
    )
  )
}

function CardSkeleton(props) {
  const cards = (props && props.cards) || 4
  return h(
    'div',
    { className: 'gz-result-grid', 'aria-hidden': 'true' },
    Array.from({ length: cards }).map((_, i) =>
      h(
        'div',
        { key: i, className: 'gz-result-card gz-result-card-skeleton' },
        h('span', { className: 'gz-skel gz-skel-line', style: { width: '32%', height: '10px' } }),
        h('span', { className: 'gz-skel gz-skel-line', style: { width: '92%', height: '16px', marginTop: '4px' } }),
        h('span', { className: 'gz-skel gz-skel-line', style: { width: '70%', height: '16px' } }),
        h('span', { className: 'gz-skel gz-skel-line', style: { width: '100%', height: '11px', marginTop: '8px' } }),
        h('span', { className: 'gz-skel gz-skel-line', style: { width: '60%', height: '11px' } })
      )
    )
  )
}
