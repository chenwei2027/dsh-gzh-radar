// 全媒雷达 · 页面视图（每日热榜 / 关键词追踪 / 创作资源 / 我的稿件）

function TopBar(props) {
  const { tab, onTab, diag, diagLoading, draftCount, featureCount } = props
  let statusText = '正在检测 AI…'
  let statusClass = 'pending'
  let statusTitle = '正在检测成稿模型'
  if (diag) {
    if (diag.available) {
      statusText = diag.modelName || diag.model || 'AI 已就绪'
      statusClass = 'ready'
      statusTitle = '成稿模型：' + (diag.providerName || diag.provider || '') + ' / ' + (diag.modelName || diag.model || '')
    } else {
      statusText = 'AI 未连接'
      statusClass = 'error'
      statusTitle = diag.error || '尚未检测到可用的成稿模型'
    }
  } else if (!diagLoading) {
    statusText = 'AI 状态未知'
    statusClass = 'pending'
  }
  return h(
    'header',
    { className: 'gz-topbar' },
    h(
      'button',
      { type: 'button', className: 'gz-brand', onClick: () => onTab('daily'), 'aria-label': '全媒雷达首页' },
      h('span', { className: 'gz-brand-mark' }, h(Ico, { name: 'radar', size: 20 })),
      h(
        'span',
        { className: 'gz-brand-copy' },
        h('span', { className: 'gz-brand-name' }, '全媒雷达'),
        h('span', { className: 'gz-brand-en' }, 'OMNI RADAR')
      )
    ),
    h(
      'nav',
      { className: 'gz-tabs', role: 'tablist', 'aria-label': '全媒雷达导航' },
      TABS.map((t) =>
        h(
          'button',
          {
            key: t.key,
            type: 'button',
            role: 'tab',
            'aria-selected': tab === t.key,
            className: cx('gz-tab', tab === t.key && 'is-active'),
            onClick: () => onTab(t.key)
          },
          h(Ico, { name: t.icon, size: 15 }),
          h('span', { className: 'gz-tab-label' }, t.label),
          t.key === 'drafts' && draftCount > 0 ? h('span', { className: 'gz-tab-badge' }, String(draftCount)) : null,
          t.key === 'features' && featureCount > 0 ? h('span', { className: 'gz-tab-badge' }, String(featureCount)) : null
        )
      )
    ),
    h(
      'div',
      { className: 'gz-top-right' },
      h('span', { className: 'gz-ai-status gz-ai-' + statusClass, title: statusTitle }, h('i', { className: 'gz-status-dot' }), h('span', { className: 'gz-ai-status-text' }, statusText))
    )
  )
}

function HeroRadar(props) {
  const { wechatCount, toutiaoCount, total } = props
  return h(
    'div',
    { className: 'gz-hero-art', 'aria-hidden': 'true' },
    h(
      'div',
      { className: 'gz-radar' },
      h('span', { className: 'gz-radar-ring gz-radar-ring-1' }),
      h('span', { className: 'gz-radar-ring gz-radar-ring-2' }),
      h('span', { className: 'gz-radar-ring gz-radar-ring-3' }),
      h('span', { className: 'gz-radar-cross gz-radar-cross-h' }),
      h('span', { className: 'gz-radar-cross gz-radar-cross-v' }),
      h('span', { className: 'gz-radar-sweep' }),
      h('span', { className: 'gz-radar-ping' }),
      h(
        'div',
        { className: 'gz-radar-center' },
        h('strong', { className: 'gz-radar-count' }, total == null ? '—' : String(total)),
        h('span', { className: 'gz-radar-caption' }, '条今日爆款')
      ),
      h('span', { className: 'gz-radar-chip gz-radar-chip-wx' }, h('i', { className: 'gz-dot gz-dot-wx' }), '微信 ', h('b', null, wechatCount == null ? '—' : String(wechatCount))),
      h('span', { className: 'gz-radar-chip gz-radar-chip-tt' }, h('i', { className: 'gz-dot gz-dot-tt' }), '头条 ', h('b', null, toutiaoCount == null ? '—' : String(toutiaoCount)))
    )
  )
}

function HotRow(props) {
  const { item, index, onGenerate } = props
  const rank = Number(item.rank) || index + 1
  const isWx = item.platform === 'wechat'
  return h(
    'article',
    { className: 'gz-row' },
    h('span', { className: cx('gz-rank', rank <= 3 && 'gz-rank-top', rank === 1 && 'gz-rank-one'), 'aria-label': '第 ' + rank + ' 名' }, pad2(rank)),
    h(
      'div',
      { className: 'gz-row-content' },
      h('h3', { className: 'gz-row-title', title: item.title }, item.title),
      h(
        'div',
        { className: 'gz-row-foot' },
        h(
          'span',
          { className: 'gz-row-cat' },
          h('i', { className: cx('gz-dot', isWx ? 'gz-dot-wx' : 'gz-dot-tt') }),
          item.category || (isWx ? '微信热文' : '今日头条')
        ),
        item.heatLabel ? h('span', { className: 'gz-heat' }, h(Ico, { name: 'flame', size: 11.5 }), item.heatLabel) : null,
        !isWx && item.label ? h('span', { className: 'gz-tag' }, item.label) : null,
        h('span', { className: 'gz-row-flex' }),
        h(
          'a',
          { className: 'gz-origin-link', href: item.url, target: '_blank', rel: 'noopener noreferrer', title: '在新窗口打开原文' },
          '原文',
          h(Ico, { name: 'external', size: 11.5 })
        ),
        h(
          'button',
          { type: 'button', className: 'gz-gen-btn', onClick: () => onGenerate(item), title: '用 AI 把这篇写成你的稿子' },
          h(Ico, { name: 'sparkles', size: 12 }),
          '一键生成稿件'
        )
      )
    )
  )
}

function HotPanel(props) {
  const { kind, items, filteredCount, totalCount, expanded, onToggle, onGenerate, filterActive } = props
  const meta = kind === 'wechat'
    ? { title: '微信公众号', sub: '24h 热文榜 · 按热度排序', icon: 'book', dot: 'wx' }
    : { title: '今日头条', sub: '实时热榜 · 捕捉大众情绪', icon: 'flame', dot: 'tt' }
  return h(
    'section',
    { className: 'gz-panel gz-panel-' + kind, 'aria-label': meta.title + '热榜' },
    h(
      'header',
      { className: 'gz-panel-head' },
      h('span', { className: 'gz-panel-icon gz-panel-icon-' + kind }, h(Ico, { name: meta.icon, size: 17 })),
      h(
        'div',
        { className: 'gz-panel-headcopy' },
        h('h2', { className: 'gz-panel-title' }, meta.title, h('span', { className: 'gz-panel-title-dim' }, ' · ' + (kind === 'wechat' ? '爆款热文' : '实时热榜'))),
        h('p', { className: 'gz-panel-sub' }, meta.sub)
      ),
      h('span', { className: 'gz-count-pill', title: totalCount != null ? '共 ' + totalCount + ' 篇' : '' }, filterActive ? filteredCount + ' / ' + totalCount : filteredCount + ' 篇')
    ),
    items.length
      ? h('div', { className: 'gz-list' }, items.map((item, i) => h(HotRow, { key: item.id || item.url || i, item, index: i, onGenerate })))
      : h(
          'div',
          { className: 'gz-panel-empty' },
          h(Ico, { name: 'search', size: 18 }),
          h('p', null, filterActive ? '这个平台里没有匹配的标题。' : '这个榜单还没有可展示的内容。')
        ),
    filteredCount > 8
      ? h(
          'button',
          { type: 'button', className: 'gz-more', onClick: onToggle },
          expanded ? '收起，只看前 8 篇' : '展开全部 ' + filteredCount + ' 篇',
          h(Ico, { name: 'chevronDown', size: 14, className: expanded ? 'gz-rot-180' : '' })
        )
      : null
  )
}

function DailyView(props) {
  const { hot, onRefresh, onGenerate } = props
  const data = hot.data
  const [platform, setPlatform] = useState('all')
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState({ wechat: false, toutiao: false })

  const wechat = data?.wechat || []
  const toutiao = data?.toutiao || []
  const counts = data?.counts || { wechat: wechat.length, toutiao: toutiao.length, total: wechat.length + toutiao.length }
  const hasData = !!data
  const initialLoading = hot.loading && !data
  const filterActive = !!query.trim()
  const q = query.trim().toLowerCase()
  const match = (item) => !q || String(item.title || '').toLowerCase().includes(q)
  const wFiltered = wechat.filter(match)
  const tFiltered = toutiao.filter(match)
  const bothEmpty = hasData && wFiltered.length === 0 && tFiltered.length === 0
  const totalForRadar = hasData ? counts.total : null

  const platforms = [
    { key: 'all', label: '全部', count: counts.total },
    { key: 'wechat', label: '微信公众号', count: counts.wechat },
    { key: 'toutiao', label: '今日头条', count: counts.toutiao }
  ]
  const shownWx = expanded.wechat ? wFiltered : wFiltered.slice(0, 8)
  const shownTt = expanded.toutiao ? tFiltered : tFiltered.slice(0, 8)
  const warnings = (data?.warnings || []).filter(Boolean)

  return h(
    'div',
    { className: 'gz-view gz-view-daily' },
    h(
      'section',
      { className: 'gz-hero' },
      h(
        'div',
        { className: 'gz-hero-copy' },
        h(Kicker, null, 'DAILY RADAR · 每日热榜'),
        h('h1', { className: 'gz-hero-title' }, '今天，什么在', h('span', { className: 'gz-serif-accent' }, '刷屏'), '？'),
        h('p', { className: 'gz-hero-sub' }, '微信公众号 × 今日头条，捕捉正在发酵的爆款。挑一篇，交给 AI 写成你的稿子。'),
        h(
          'div',
          { className: 'gz-hero-meta' },
          h('span', { className: 'gz-meta-chip' }, h(Ico, { name: 'clock', size: 12 }), todayLine()),
          hasData ? h('span', null, '更新于 ' + fmtHotTime(data.fetchedAt)) : null,
          h('span', { className: 'gz-live' }, h('i', { className: 'gz-live-dot' }), 'LIVE')
        )
      ),
      h(HeroRadar, { total: totalForRadar, wechatCount: hasData ? counts.wechat : null, toutiaoCount: hasData ? counts.toutiao : null })
    ),
    warnings.length && hasData
      ? h(Notice, { tone: 'warning', icon: 'alert', className: 'gz-page-notice' }, warnings.join(' '))
      : null,
    hasData && data.warning ? h(Notice, { tone: 'warning', icon: 'alert', className: 'gz-page-notice' }, data.warning) : null,
    h(
      'div',
      { className: 'gz-toolbar' },
      h(
        'div',
        { className: 'gz-segment', role: 'tablist', 'aria-label': '按平台筛选' },
        platforms.map((p) =>
          h(
            'button',
            { key: p.key, type: 'button', role: 'tab', 'aria-selected': platform === p.key, className: cx('gz-seg-btn', platform === p.key && 'is-active'), onClick: () => setPlatform(p.key) },
            p.label,
            h('span', { className: 'gz-seg-count' }, hasData ? String(p.count) : '–')
          )
        )
      ),
      h(
        'div',
        { className: 'gz-toolbar-right' },
        h(
          'label',
          { className: 'gz-inline-search' },
          h(Ico, { name: 'search', size: 14 }),
          h('input', { type: 'text', value: query, onChange: (e) => setQuery(e.target.value), placeholder: '筛选标题…', 'aria-label': '筛选标题' }),
          query ? h('button', { type: 'button', className: 'gz-input-clear', onClick: () => setQuery(''), 'aria-label': '清空筛选' }, h(Ico, { name: 'close', size: 11 })) : null
        ),
        h(
          'button',
          { type: 'button', className: 'gz-ghost-btn', onClick: onRefresh, disabled: hot.refreshing || hot.loading },
          hot.refreshing ? h(Spinner, { size: 13 }) : h(Ico, { name: 'refresh', size: 14 }),
          hot.refreshing ? '正在抓取…' : '刷新热榜'
        )
      )
    ),
    initialLoading
      ? h(
          'div',
          { className: 'gz-board gz-board-loading' },
          h(PanelSkeleton, { rows: 5 }),
          h(PanelSkeleton, { rows: 5 })
        )
      : hot.error && !data
        ? h(
            EmptyState,
            { icon: 'alert', title: '热榜暂时没有抓到', description: hot.error + ' 数据源偶尔会限流，稍等片刻再试一次。', className: 'gz-empty-big' },
            h('button', { type: 'button', className: 'gz-btn primary', onClick: onRefresh, disabled: hot.loading }, h(Ico, { name: 'refresh', size: 14 }), '重新抓取')
          )
        : bothEmpty
          ? h(EmptyState, { icon: 'search', title: '没有找到匹配的标题', description: '换一个关键词，或清空筛选看看今天的完整热榜。' }, h('button', { type: 'button', className: 'gz-btn soft', onClick: () => setQuery('') }, '清空筛选'))
          : h(
              'div',
              { className: cx('gz-board', platform !== 'all' && 'gz-board-single'), 'aria-live': 'polite' },
              platform !== 'toutiao'
                ? h(HotPanel, {
                    kind: 'wechat',
                    items: shownWx,
                    filteredCount: wFiltered.length,
                    totalCount: wechat.length,
                    expanded: expanded.wechat,
                    filterActive,
                    onToggle: () => setExpanded((prev) => ({ ...prev, wechat: !prev.wechat })),
                    onGenerate
                  })
                : null,
              platform !== 'wechat'
                ? h(HotPanel, {
                    kind: 'toutiao',
                    items: shownTt,
                    filteredCount: tFiltered.length,
                    totalCount: toutiao.length,
                    expanded: expanded.toutiao,
                    filterActive,
                    onToggle: () => setExpanded((prev) => ({ ...prev, toutiao: !prev.toutiao })),
                    onGenerate
                  })
                : null
            ),
    h(
      'p',
      { className: 'gz-source-note' },
      h(Ico, { name: 'info', size: 12 }),
      '热榜数据来自 TopHub 及今日头条公开榜单；热度为平台公开数值，仅供选题参考。点击「原文」可打开来源页面。'
    )
  )
}

function WechatResultCard(props) {
  const { item, onGenerate } = props
  return h(
    'article',
    { className: 'gz-result-card gz-result-card-wx' },
    h(
      'div',
      { className: 'gz-result-top' },
      h('span', { className: 'gz-kicker gz-kicker-wx' }, h('i', { className: 'gz-dot gz-dot-wx' }), 'WECHAT · ' + (item.category || '垂直热榜')),
      item.heatLabel ? h('span', { className: 'gz-heat' }, h(Ico, { name: 'flame', size: 11.5 }), item.heatLabel) : null
    ),
    h('h3', { className: 'gz-result-title', title: item.title }, item.title),
    h(
      'div',
      { className: 'gz-result-foot' },
      h('span', { className: 'gz-result-source' }, h(Ico, { name: 'book', size: 12 }), item.termMatched ? '命中「' + item.termMatched + '」' : '公众号热文'),
      h(
        'div',
        { className: 'gz-result-actions' },
        h('a', { className: 'gz-origin-link', href: item.url, target: '_blank', rel: 'noopener noreferrer' }, '原文', h(Ico, { name: 'external', size: 11.5 })),
        h('button', { type: 'button', className: 'gz-gen-btn', onClick: () => onGenerate(item) }, h(Ico, { name: 'sparkles', size: 12 }), '一键生成稿件')
      )
    )
  )
}

function ToutiaoResultCard(props) {
  const { item, onGenerate } = props
  return h(
    'article',
    { className: 'gz-result-card gz-result-card-tt' },
    h(
      'div',
      { className: 'gz-result-top' },
      h('span', { className: 'gz-kicker gz-kicker-tt' }, h('i', { className: 'gz-dot gz-dot-tt' }), 'TOUTIAO · 头条搜索'),
      item.time ? h('span', { className: 'gz-result-time' }, item.time) : null
    ),
    h('h3', { className: 'gz-result-title', title: item.title }, item.title),
    item.summary ? h('p', { className: 'gz-result-summary' }, item.summary) : null,
    h(
      'div',
      { className: 'gz-result-foot' },
      h('span', { className: 'gz-result-source' }, h(Ico, { name: 'file', size: 12 }), item.source || '今日头条'),
      h(
        'div',
        { className: 'gz-result-actions' },
        h('a', { className: 'gz-origin-link', href: item.url, target: '_blank', rel: 'noopener noreferrer' }, '原文', h(Ico, { name: 'external', size: 11.5 })),
        h('button', { type: 'button', className: 'gz-gen-btn', onClick: () => onGenerate(item) }, h(Ico, { name: 'sparkles', size: 12 }), '一键生成稿件')
      )
    )
  )
}

function KeywordView(props) {
  const { kw, runSearch, onGenerate } = props
  const [input, setInput] = useState(kw.q || 'AI')
  const [vertical, setVertical] = useState(kw.vertical || 'all')
  const [localError, setLocalError] = useState('')

  useEffect(() => { if (typeof kw.q === 'string' && kw.q !== input) setInput(kw.q) }, [kw.q])
  useEffect(() => { if (kw.vertical && kw.vertical !== vertical) setVertical(kw.vertical) }, [kw.vertical])

  const loading = kw.loading
  const data = kw.data
  const displayQ = data?.q != null ? data.q : kw.q
  const displayV = data?.vertical || kw.vertical || 'all'
  const hasData = !!data

  const submit = (term) => {
    const q = String(term == null ? input : term).trim()
    const v = vertical
    if (!q && v === 'all') {
      setLocalError('输入一个关键词，或选择一个垂直赛道。')
      return
    }
    setLocalError('')
    if (term != null) setInput(term)
    runSearch(q, v, { force: false })
  }
  const onSubmit = (event) => {
    event.preventDefault()
    if (loading) return
    submit()
  }
  const pickPopular = (term) => {
    if (loading) return
    setInput(term)
    setLocalError('')
    runSearch(term, vertical, { force: false })
  }
  const pickVertical = (value) => {
    if (loading) return
    setVertical(value)
    if (!input.trim() && value === 'all') {
      setLocalError('输入一个关键词，或选择一个垂直赛道。')
      return
    }
    setLocalError('')
    runSearch(input.trim(), value, { force: false })
  }
  const refresh = () => {
    if (loading) return
    const q = (kw.q != null ? kw.q : input).trim()
    if (!q && (kw.vertical || vertical) === 'all') return
    runSearch(q, kw.vertical || vertical, { force: true })
  }

  const wechat = data?.wechat || []
  const toutiao = data?.toutiao || []
  const total = wechat.length + toutiao.length
  const warnings = (data?.warnings || []).filter(Boolean)
  const toutiaoBlocked = !toutiao.length && warnings.some((w) => w.includes('今日头条'))
  const heading = displayQ
    ? '「' + displayQ + '」的爆款追踪'
    : displayV && displayV !== 'all' ? displayV + ' · 垂类爆款追踪' : '全行业爆款追踪'
  const scopeText = displayV && displayV !== 'all' ? '垂类：' + displayV : '全行业'

  return h(
    'div',
    { className: 'gz-view gz-view-keyword' },
    h(
      'section',
      { className: 'gz-kw-head' },
      h(Kicker, null, 'KEYWORD RADAR · 垂直追踪'),
      h('h1', { className: 'gz-kw-title' }, '盯住一个词，', h('span', { className: 'gz-serif-accent' }, '挖穿'), '一个行业。'),
      h('p', { className: 'gz-kw-sub' }, '同时扫描 18 个公众号垂类热榜与今日头条搜索，找出这个词背后正在发酵的爆款。')
    ),
    h(
      'form',
      { className: 'gz-search-shell', onSubmit, role: 'search' },
      h('span', { className: 'gz-search-icon' }, h(Ico, { name: 'search', size: 19 })),
      h('input', {
        type: 'text',
        className: 'gz-search-input',
        value: input,
        onChange: (e) => { setInput(e.target.value); if (localError) setLocalError('') },
        placeholder: '输入关键词，例如：AI 写作、年终奖、健康养生…',
        'aria-label': '搜索关键词',
        maxLength: 40,
        enterKeyHint: 'search'
      }),
      input ? h('button', { type: 'button', className: 'gz-search-clear', onClick: () => setInput(''), 'aria-label': '清空关键词' }, h(Ico, { name: 'close', size: 12 })) : null,
      h(
        'button',
        { type: 'submit', className: 'gz-search-submit', disabled: loading },
        loading ? h(Spinner, { size: 14 }) : h(Ico, { name: 'sparkles', size: 15 }),
        loading ? '正在追踪…' : '追踪爆款'
      )
    ),
    localError ? h('p', { className: 'gz-inline-error', role: 'alert' }, h(Ico, { name: 'alert', size: 13 }), localError) : null,
    h(
      'div',
      { className: 'gz-kw-filters' },
      h(
        'div',
        { className: 'gz-chip-row' },
        h('span', { className: 'gz-chip-label' }, h(Ico, { name: 'flame', size: 12 }), '热门词'),
        h(
          'div',
          { className: 'gz-chips' },
          POPULAR_KEYWORDS.map((term) =>
            h('button', { key: term, type: 'button', className: cx('gz-chip gz-chip-hot', displayQ === term && 'is-active'), onClick: () => pickPopular(term), disabled: loading }, term)
          )
        )
      ),
      h(
        'div',
        { className: 'gz-chip-row' },
        h('span', { className: 'gz-chip-label' }, h(Ico, { name: 'layers', size: 12 }), '垂直赛道'),
        h(
          'div',
          { className: 'gz-chips' },
          ['all', ...VERTICALS].map((v) =>
            h(
              'button',
              { key: v, type: 'button', className: cx('gz-chip', vertical === v && 'is-active'), 'aria-pressed': vertical === v, onClick: () => pickVertical(v), disabled: loading },
              v === 'all' ? '全部行业' : v
            )
          )
        )
      )
    ),
    !data && !kw.error && (loading || !kw.didTry)
      ? h(
          'div',
          { className: 'gz-result-area', 'aria-busy': 'true' },
          h(
            'div',
            { className: 'gz-result-block' },
            h('div', { className: 'gz-result-heading' }, h('h2', { className: 'gz-result-heading-title' }, h(Spinner, { size: 16 }), ' 正在扫描全网爆款…'), h('span', { className: 'gz-kicker' }, 'SCANNING 18 VERTICALS'))
          ),
          h(CardSkeleton, { cards: 4 })
        )
      : kw.error && !data
        ? h(
            EmptyState,
            { icon: 'alert', title: '这次没有追踪成功', description: kw.error + ' 可以精简关键词后再试，或只选择一个垂直赛道。', className: 'gz-empty-big' },
            h('button', { type: 'button', className: 'gz-btn primary', onClick: refresh }, h(Ico, { name: 'refresh', size: 14 }), '再搜一次')
          )
        : data
          ? h(
              'div',
              { className: 'gz-result-area' },
              kw.error ? h(Notice, { tone: 'warning', icon: 'alert', className: 'gz-page-notice' }, kw.error) : null,
              warnings.length ? h(Notice, { tone: 'warning', icon: 'alert', className: 'gz-page-notice' }, warnings.join(' ')) : null,
              h(
                'div',
                { className: 'gz-result-header' },
                h(
                  'div',
                  { className: 'gz-result-header-copy' },
                  h(Kicker, null, 'TRACKING REPORT · 追踪结果'),
                  h('h2', { className: 'gz-result-heading-title' }, heading),
                  h('p', { className: 'gz-result-sub' }, scopeText + ' · 微信公众号 ' + wechat.length + ' 篇 · ' + (toutiaoBlocked ? '今日头条 暂不可用' : '今日头条 ' + toutiao.length + ' 篇') + (kw.loading ? ' · 正在刷新…' : ''))
                ),
                h(
                  'button',
                  { type: 'button', className: 'gz-ghost-btn', onClick: refresh, disabled: loading },
                  loading ? h(Spinner, { size: 13 }) : h(Ico, { name: 'refresh', size: 14 }),
                  '重新抓取'
                )
              ),
              total === 0
                ? h(
                    EmptyState,
                    { icon: 'search', title: '这两个平台暂时没有相关爆款', description: '试试减少关键词的数量，或只保留一个核心词；也可以换一个垂直赛道再追踪一次。' },
                    h('button', { type: 'button', className: 'gz-btn soft', onClick: () => pickPopular('AI 写作') }, '搜「AI 写作」看看')
                  )
                : h(
                    'div',
                    { className: cx('gz-result-area-inner', loading && 'is-refreshing') },
                    h(
                      'section',
                      { className: 'gz-result-block', 'aria-label': '微信公众号垂类爆款' },
                      h(
                        'div',
                        { className: 'gz-result-heading' },
                        h('h3', { className: 'gz-result-platform-title' }, h('span', { className: 'gz-platform-mark gz-platform-mark-wx' }, h(Ico, { name: 'book', size: 15 })), '微信公众号', h('span', { className: 'gz-dim' }, ' · 垂类爆款')),
                        h('span', { className: 'gz-count-pill' }, wechat.length + ' 篇')
                      ),
                      wechat.length
                        ? h('div', { className: 'gz-result-grid' }, wechat.map((item, i) => h(WechatResultCard, { key: item.id || item.url || i, item, onGenerate })))
                        : h('div', { className: 'gz-inline-empty' }, h(Ico, { name: 'search', size: 16 }), '该关键词在公众号垂类热榜中暂无命中。')
                    ),
                    h(
                      'section',
                      { className: 'gz-result-block', 'aria-label': '今日头条搜索爆款' },
                      h(
                        'div',
                        { className: 'gz-result-heading' },
                        h('h3', { className: 'gz-result-platform-title' }, h('span', { className: 'gz-platform-mark gz-platform-mark-tt' }, h(Ico, { name: 'flame', size: 15 })), '今日头条', h('span', { className: 'gz-dim' }, ' · 搜索爆款')),
                        h('span', { className: 'gz-count-pill' }, toutiaoBlocked ? '暂不可用' : toutiao.length + ' 篇')
                      ),
                      toutiao.length
                        ? h('div', { className: 'gz-result-grid' }, toutiao.map((item, i) => h(ToutiaoResultCard, { key: item.id || item.url || i, item, onGenerate })))
                        : h('div', { className: 'gz-inline-empty' }, h(Ico, { name: 'search', size: 16 }), toutiaoBlocked ? '今日头条搜索正在限流或触发安全验证，稍后可点「重新抓取」再试；微信公众号结果不受影响。' : '今日头条搜索暂时没有找到相关文章。')
                    )
                  ),
              h(
                'p',
                { className: 'gz-source-note' },
                h(Ico, { name: 'info', size: 12 }),
                '公众号结果来自 TopHub 各垂类热文榜的标题匹配；头条结果来自今日头条搜索。关键词追踪用于发现选题线索，请以原文为准。'
              )
            )
          : h(EmptyState, { icon: 'search', title: '输入一个词，开始追踪', description: '比如「AI 写作」「年终奖」「健康养生」。也可以直接选一个垂直赛道，看看这个行业今天在热什么。' })
  )
}

function StyleCard(props) {
  const { style, onEdit, onDelete } = props
  return h(
    'article',
    { className: 'gz-style-card', style: { '--style-color': style.color || '#ff7a59' } },
    h(
      'div',
      { className: 'gz-style-top' },
      h('span', { className: 'gz-style-glyph', 'aria-hidden': 'true' }, style.glyph || (style.name || '风').slice(0, 1)),
      h(
        'div',
        { className: 'gz-style-tags' },
        style.builtin ? h('span', { className: 'gz-badge' }, '内置') : h('span', { className: 'gz-badge gz-badge-soft' }, '我的')
      )
    ),
    h('h3', { className: 'gz-style-name' }, style.name || '未命名风格'),
    style.tagline ? h('p', { className: 'gz-style-tagline' }, style.tagline) : null,
    style.description ? h('p', { className: 'gz-style-desc' }, style.description) : null,
    h(
      'div',
      { className: 'gz-style-prompt' },
      h(Ico, { name: 'quote', size: 12 }),
      h('span', null, style.prompt || '还没有提示词')
    ),
    h(
      'div',
      { className: 'gz-style-foot' },
      h('span', { className: 'gz-style-meta' }, (style.prompt || '').length + ' 字提示词'),
      h(
        'div',
        { className: 'gz-style-actions' },
        h('button', { type: 'button', className: 'gz-icon-btn gz-icon-btn-sm', onClick: () => onEdit(style), title: '编辑风格卡片', 'aria-label': '编辑风格 ' + (style.name || '') }, h(Ico, { name: 'edit', size: 14 })),
        h('button', { type: 'button', className: 'gz-icon-btn gz-icon-btn-sm gz-icon-btn-danger', onClick: () => onDelete(style), title: '删除风格卡片', 'aria-label': '删除风格 ' + (style.name || '') }, h(Ico, { name: 'trash', size: 14 }))
      )
    )
  )
}

function SkillCard(props) {
  const { skill, index, onEdit, onDelete } = props
  return h(
    'article',
    { className: 'gz-skill-card' },
    h('div', { className: 'gz-skill-side' }, h('span', { className: 'gz-skill-index' }, pad2(index + 1)), h('span', { className: 'gz-skill-line' })),
    h(
      'div',
      { className: 'gz-skill-body' },
      h(
        'div',
        { className: 'gz-skill-head' },
        h('div', { className: 'gz-skill-titlewrap' }, h('h3', { className: 'gz-skill-name' }, skill.name || '未命名技能'), skill.builtin ? h('span', { className: 'gz-badge gz-badge-soft' }, '内置') : h('span', { className: 'gz-badge gz-badge-soft' }, '我的')),
        h(
          'div',
          { className: 'gz-skill-actions' },
          h('button', { type: 'button', className: 'gz-icon-btn gz-icon-btn-sm', onClick: () => onEdit(skill), title: '编辑技能', 'aria-label': '编辑技能 ' + (skill.name || '') }, h(Ico, { name: 'edit', size: 14 })),
          h('button', { type: 'button', className: 'gz-icon-btn gz-icon-btn-sm gz-icon-btn-danger', onClick: () => onDelete(skill), title: '删除技能', 'aria-label': '删除技能 ' + (skill.name || '') }, h(Ico, { name: 'trash', size: 14 }))
        )
      ),
      skill.description ? h('p', { className: 'gz-skill-desc' }, skill.description) : null,
      h('p', { className: 'gz-skill-prompt' }, h(Ico, { name: 'quote', size: 11 }), h('span', null, skill.prompt || '还没有提示词'))
    )
  )
}

function LibraryView(props) {
  const { library, loading, error, onReload, onUpdate, onToast } = props
  const [editor, setEditor] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [importing, setImporting] = useState(false)
  const [acking, setAcking] = useState(false)
  const [hiddenWelcome, setHiddenWelcome] = useState(false)
  const fileRef = useRef(null)

  const styles = library?.styles || []
  const skills = library?.skills || []
  const showWelcome = !!library?.welcome?.show && !hiddenWelcome

  const ackWelcome = async () => {
    if (acking) return
    setAcking(true)
    try {
      const data = await apiFetch('/library', { method: 'POST', body: JSON.stringify({ action: 'ack' }) })
      onUpdate(data)
      setHiddenWelcome(true)
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setAcking(false)
    }
  }

  const copyDir = async () => {
    if (!library?.dir) return
    const ok = await copyPlainText(library.dir)
    onToast(ok ? '已复制资源库路径' : '复制失败，请手动选择路径', ok ? 'ok' : 'error')
  }

  const handleImport = async (event) => {
    const input = event.target
    const list = Array.from(input.files || [])
    input.value = ''
    if (!list.length || importing) return
    setImporting(true)
    try {
      const files = await Promise.all(list.map(async (file) => ({ name: file.name, content: await file.text() })))
      const data = await apiFetch('/library', { method: 'POST', body: JSON.stringify({ action: 'import', files }) })
      onUpdate(data)
      const imported = data.imported || { styles: [], skills: [], errors: [] }
      const okCount = (imported.styles?.length || 0) + (imported.skills?.length || 0)
      if (imported.errors?.length) {
        onToast(okCount ? '已导入 ' + okCount + ' 项；' + imported.errors[0] : imported.errors[0], 'error')
      } else {
        onToast('已从本地导入 ' + okCount + ' 项到资源库')
      }
    } catch (err) {
      onToast(err.message, 'error')
    } finally {
      setImporting(false)
    }
  }

  const saveResource = async (payload) => {
    const action = payload.kind === 'style' ? 'save-style' : 'save-skill'
    const body = payload.kind === 'style' ? { action, style: payload.item } : { action, skill: payload.item }
    const data = await apiFetch('/library', { method: 'POST', body: JSON.stringify(body) })
    onUpdate(data)
    setEditor(null)
    onToast(payload.kind === 'style' ? '风格卡片已保存' : '写作技能已保存')
    return data
  }

  const doDelete = async () => {
    if (!confirm) return
    try {
      const action = confirm.kind === 'style' ? 'delete-style' : 'delete-skill'
      const data = await apiFetch('/library', { method: 'POST', body: JSON.stringify({ action, id: confirm.item.id }) })
      onUpdate(data)
      onToast((confirm.kind === 'style' ? '风格卡片' : '技能') + '「' + (confirm.item.name || '') + '」已删除')
      setConfirm(null)
    } catch (err) {
      onToast(err.message, 'error')
    }
  }

  if (loading && !library) {
    return h(
      'div',
      { className: 'gz-view gz-view-library' },
      h('div', { className: 'gz-page-head' }, h(Kicker, null, 'WRITING TOOLKIT · 创作资源'), h('h1', { className: 'gz-page-title' }, '你的写作工具箱'), h('p', { className: 'gz-page-sub' }, '正在读取本地资源库…')),
      h('div', { className: 'gz-lib-loading' }, h(CardSkeleton, { cards: 3 }), h(CardSkeleton, { cards: 2 }))
    )
  }

  if (error && !library) {
    return h(
      'div',
      { className: 'gz-view gz-view-library' },
      h('div', { className: 'gz-page-head' }, h(Kicker, null, 'WRITING TOOLKIT · 创作资源'), h('h1', { className: 'gz-page-title' }, '你的写作工具箱')),
      h(
        EmptyState,
        { icon: 'alert', title: '资源库暂时打不开', description: error + ' 可以重试，或检查本地数据目录的读写权限。', className: 'gz-empty-big' },
        h('button', { type: 'button', className: 'gz-btn primary', onClick: onReload }, h(Ico, { name: 'refresh', size: 14 }), '重新读取')
      )
    )
  }

  return h(
    'div',
    { className: 'gz-view gz-view-library' },
    h(
      'div',
      { className: 'gz-page-head gz-lib-headeral' },
      h(
        'div',
        { className: 'gz-page-head-main' },
        h(Kicker, null, 'WRITING TOOLKIT · 创作资源'),
        h('h1', { className: 'gz-page-title' }, '你的写作工具箱'),
        h('p', { className: 'gz-page-sub' }, '风格决定一篇稿子的气质，技能决定它的完成度。它们都是本地文件，随时可改，也随时可以换成你自己的。')
      ),
      h(
        'div',
        { className: 'gz-lib-path' },
        h(Ico, { name: 'folder', size: 13 }),
        h('span', { className: 'gz-lib-path-text', title: library?.dir || '' }, library?.dir || '…'),
        h('button', { type: 'button', className: 'gz-icon-btn gz-icon-btn-sm', onClick: copyDir, title: '复制路径', 'aria-label': '复制资源库路径' }, h(Ico, { name: 'copy', size: 13 }))
      )
    ),
    showWelcome
      ? h(
          'section',
          { className: 'gz-welcome', 'aria-label': '首次使用提示' },
          h('span', { className: 'gz-welcome-icon' }, h(Ico, { name: 'sparkles', size: 19 })),
          h(
            'div',
            { className: 'gz-welcome-copy' },
            h('strong', { className: 'gz-welcome-title' }, '首次使用，已为你自动建好本地资源库'),
            h('p', { className: 'gz-welcome-text' }, '内置 6 张风格卡片与 6 项写作技能，保存于 ', h('code', null, library?.dir || '~/.dsh/gzh-radar/library'), '。可直接使用，也可以编辑、删除，或导入你自己的资源。')
          ),
          h('div', { className: 'gz-welcome-actions' }, h('button', { type: 'button', className: 'gz-btn soft small', onClick: ackWelcome, disabled: acking }, acking ? '处理中…' : '知道了'))
        )
      : null,
    h(
      'section',
      { className: 'gz-lib-section', 'aria-label': '风格卡片' },
      h(
        'div',
        { className: 'gz-lib-head' },
        h(
          'div',
          { className: 'gz-lib-head-copy' },
          h('div', { className: 'gz-lib-kicker' }, h(Ico, { name: 'sparkles', size: 12 }), 'STYLE CARDS'),
          h('h2', { className: 'gz-lib-title' }, '风格卡片', h('span', { className: 'gz-lib-count' }, styles.length)),
          h('p', { className: 'gz-lib-desc' }, '每张卡片是一套写法。写稿时任选一张，决定文章的语气、节奏和骨架。')
        ),
        h(
          'div',
          { className: 'gz-lib-actions' },
          h('input', { ref: fileRef, type: 'file', accept: '.json,.md,.markdown,.txt,application/json,text/plain', multiple: true, className: 'gz-file-input', onChange: handleImport, tabIndex: -1, 'aria-hidden': 'true' }),
          h('button', { type: 'button', className: 'gz-btn ghost small', onClick: () => fileRef.current?.click(), disabled: importing, title: '支持 JSON、Markdown、TXT' }, importing ? h(Spinner, { size: 13 }) : h(Ico, { name: 'upload', size: 14 }), importing ? '正在导入…' : '导入本地文件'),
          h('button', { type: 'button', className: 'gz-btn primary small', onClick: () => setEditor({ kind: 'style', item: null }) }, h(Ico, { name: 'plus', size: 14 }), '新建风格卡片')
        )
      ),
      styles.length
        ? h('div', { className: 'gz-style-grid' }, styles.map((style) => h(StyleCard, { key: style.id, style, onEdit: (item) => setEditor({ kind: 'style', item }), onDelete: (item) => setConfirm({ kind: 'style', item }) })))
        : h(
            EmptyState,
            { icon: 'sparkles', title: '还没有风格卡片', description: '新建一张你自己的风格卡，或导入本地已有的 JSON / Markdown 文件。' },
            h('button', { type: 'button', className: 'gz-btn primary', onClick: () => setEditor({ kind: 'style', item: null }) }, h(Ico, { name: 'plus', size: 14 }), '新建第一张风格卡片')
          )
    ),
    h(
      'section',
      { className: 'gz-lib-section', 'aria-label': '技能库' },
      h(
        'div',
        { className: 'gz-lib-head' },
        h(
          'div',
          { className: 'gz-lib-head-copy' },
          h('div', { className: 'gz-lib-kicker' }, h(Ico, { name: 'layers', size: 12 }), 'SKILL LIBRARY'),
          h('h2', { className: 'gz-lib-title' }, '技能库', h('span', { className: 'gz-lib-count' }, skills.length)),
          h('p', { className: 'gz-lib-desc' }, '技能是可叠加的写作动作。生成稿件时可按需勾选：开头、结构、金句、收尾，都可以单独加。')
        ),
        h(
          'div',
          { className: 'gz-lib-actions' },
          h('button', { type: 'button', className: 'gz-btn primary small', onClick: () => setEditor({ kind: 'skill', item: null }) }, h(Ico, { name: 'plus', size: 14 }), '新建技能')
        )
      ),
      skills.length
        ? h('div', { className: 'gz-skill-grid' }, skills.map((skill, i) => h(SkillCard, { key: skill.id, skill, index: i, onEdit: (item) => setEditor({ kind: 'skill', item }), onDelete: (item) => setConfirm({ kind: 'skill', item }) })))
        : h(
            EmptyState,
            { icon: 'layers', title: '还没有写作技能', description: '例如「黄金开头」「金句提炼」。新建一个，下次成稿时就能勾选叠加。' },
            h('button', { type: 'button', className: 'gz-btn primary', onClick: () => setEditor({ kind: 'skill', item: null }) }, h(Ico, { name: 'plus', size: 14 }), '新建第一个技能')
          )
    ),
    editor ? h(ResourceEditor, { kind: editor.kind, item: editor.item, onClose: () => setEditor(null), onSave: saveResource }) : null,
    confirm ? h(ConfirmDialog, { title: '删除' + (confirm.kind === 'style' ? '风格卡片' : '技能') + '？', message: '「' + (confirm.item.name || '') + '」将从本地资源库移除，之后生成的稿件不会再用到它。这个操作无法撤销。', confirmLabel: '删除', tone: 'danger', onCancel: () => setConfirm(null), onConfirm: doDelete }) : null
  )
}

function DraftCard(props) {
  const { draft, onOpen } = props
  const styleColor = draft.style?.color || '#ff7a59'
  return h(
    'article',
    {
      className: 'gz-draft-card',
      style: { '--style-color': styleColor },
      role: 'button',
      tabIndex: 0,
      onClick: () => onOpen(draft),
      onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen(draft) } },
      'aria-label': '打开成稿：' + (draft.title || '')
    },
    h(
      'div',
      { className: 'gz-draft-top' },
      h('span', { className: 'gz-draft-mode' }, h(Ico, { name: draft.mode === 'rewrite' ? 'refresh' : 'pen', size: 12 }), draft.mode === 'rewrite' ? '原文再创作' : '同题原创'),
      h('span', { className: 'gz-draft-date' }, fmtDraftTime(draft.createdAt))
    ),
    h('h3', { className: 'gz-draft-title' }, draft.title || '未命名成稿'),
    h('p', { className: 'gz-draft-excerpt' }, draft.excerpt || String(draft.content || '').replace(/[#>*_`\-]/g, '').slice(0, 110)),
    h(
      'div',
      { className: 'gz-draft-foot' },
      h('span', { className: 'gz-draft-style' }, h('i', { style: { background: styleColor } }), draft.style?.name || '自定义风格'),
      h('span', { className: 'gz-draft-dot' }, '·'),
      h('span', null, (draft.wordCount || 0) + ' 字'),
      h('span', { className: 'gz-draft-open' }, '阅读全文', h(Ico, { name: 'arrowRight', size: 12 }))
    )
  )
}

function DraftsView(props) {
  const { drafts, loading, error, onReload, onOpen, onGoDaily, onGoKeyword } = props
  return h(
    'div',
    { className: 'gz-view gz-view-drafts' },
    h(
      'div',
      { className: 'gz-page-head gz-drafts-head' },
      h(
        'div',
        { className: 'gz-page-head-main' },
        h(Kicker, null, 'DRAFT LIBRARY · 我的稿件'),
        h('h1', { className: 'gz-page-title' }, '成稿库'),
        h('p', { className: 'gz-page-sub' }, '每一篇都来自热榜里的一个选题。打开、复制、导出，或者回到热榜再挑一篇。')
      ),
      drafts.length ? h('span', { className: 'gz-drafts-total' }, h('strong', null, String(drafts.length)), ' 篇成稿') : null
    ),
    loading && !drafts.length
      ? h(
          'div',
          { className: 'gz-draft-grid' },
          [0, 1, 2, 3].map((i) =>
            h(
              'div',
              { key: i, className: 'gz-draft-card gz-draft-skeleton', 'aria-hidden': 'true' },
              h('span', { className: 'gz-skel gz-skel-line', style: { width: '30%', height: '10px' } }),
              h('span', { className: 'gz-skel gz-skel-line', style: { width: '82%', height: '22px', margin: '14px 0 12px' } }),
              h('span', { className: 'gz-skel gz-skel-line', style: { width: '100%', height: '11px' } }),
              h('span', { className: 'gz-skel gz-skel-line', style: { width: '66%', height: '11px' } }),
              h('span', { className: 'gz-skel gz-skel-line', style: { width: '45%', height: '11px', marginTop: '18px' } })
            )
          )
        )
      : error && !drafts.length
        ? h(EmptyState, { icon: 'alert', title: '成稿库暂时打不开', description: error, className: 'gz-empty-big' }, h('button', { type: 'button', className: 'gz-btn primary', onClick: onReload }, h(Ico, { name: 'refresh', size: 14 }), '重新读取'))
        : drafts.length
          ? h('div', { className: 'gz-draft-grid' }, drafts.map((draft, i) => h(DraftCard, { key: draft.id || i, draft, onOpen })))
          : h(
              EmptyState,
              { icon: 'file', title: '还没有成稿', description: '去每日热榜挑一篇正在刷屏的文章，或输入一个关键词追踪行业爆款。点击每篇文章后面的「一键生成稿件」，AI 会按你选的风格卡片和技能写出第一篇稿子。', className: 'gz-empty-big' },
              h('button', { type: 'button', className: 'gz-btn primary', onClick: onGoDaily }, h(Ico, { name: 'radar', size: 15 }), '去每日热榜挑选题'),
              h('button', { type: 'button', className: 'gz-btn ghost', onClick: onGoKeyword }, h(Ico, { name: 'search', size: 15 }), '去关键词追踪')
            ),
    h(
      'p',
      { className: 'gz-source-note' },
      h(Ico, { name: 'info', size: 12 }),
      '成稿保存于本机 ~/.dsh/gzh-radar/drafts/，同时提供 Markdown 下载；重新打开 DSH 后仍可在此找到。'
    )
  )
}
