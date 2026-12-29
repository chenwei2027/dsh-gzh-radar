// 全媒雷达 · 四平台热榜与关键词追踪视图
// 旧的两平台视图仍保留在 views.js 里供历史代码使用；本文件提供升级后的 DailyView4 / KeywordView4。

const GZH_PLATFORMS = ['wechat', 'toutiao', 'douyin', 'channels']
const GZH_PLATFORM_EN = { wechat: 'WECHAT', toutiao: 'TOUTIAO', douyin: 'DOUYIN', channels: 'CHANNELS' }
const GZH_PLATFORM_PANEL = {
  wechat: { title: '微信公众号', suffix: '爆款热文', sub: '24h 热文榜 · 按热度排序', icon: 'book' },
  toutiao: { title: '今日头条', suffix: '实时热榜', sub: '实时热榜 · 捕捉大众情绪', icon: 'flame' },
  douyin: { title: '抖音', suffix: '爆款视频', sub: '视频总榜 · 含互动数据', icon: 'play' },
  channels: { title: '视频号', suffix: '每日热榜', sub: '公开热榜 · 每日 10 条', icon: 'layers' }
}

function gzhItemHref(item) {
  return item?.url || item?.sourceUrl || ''
}

function HeroRadar4(props) {
  const { counts } = props
  const c = counts || {}
  const total = c.total == null ? null : c.total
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
      GZH_PLATFORMS.map((key) => {
        const ui = platformUi(key)
        return h(
          'span',
          { key, className: 'gz-radar-chip gz-radar-chip-' + key },
          h('i', { className: 'gz-dot gz-dot-' + ui.tone }),
          ui.short + ' ',
          h('b', null, c[key] == null ? '—' : String(c[key]))
        )
      })
    )
  )
}

function PlatformHotRow(props) {
  const { item, index, onGenerate, onFeature } = props
  const rank = Number(item.rank) || index + 1
  const ui = platformUi(item.platform)
  const tone = ui.tone
  const href = gzhItemHref(item)
  const tag = item.label || (item.platform === 'channels' ? item.tag : '') || ''
  return h(
    'article',
    { className: 'gz-row gz-row-' + tone },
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
          h('i', { className: 'gz-dot gz-dot-' + tone }),
          item.category || ui.name
        ),
        item.heatLabel ? h('span', { className: 'gz-heat' }, h(Ico, { name: 'flame', size: 11.5 }), item.heatLabel) : null,
        tag ? h('span', { className: 'gz-tag' }, tag) : null,
        h('span', { className: 'gz-row-flex' }),
        item.videoUrl ? h('a', { className: 'gz-video-link', href: item.videoUrl, target: '_blank', rel: 'noopener noreferrer', title: '直接打开这条视频' }, h(Ico, { name: 'play', size: 10.5 }), '看视频') : null,
        href ? h('a', { className: 'gz-origin-link', href, target: '_blank', rel: 'noopener noreferrer', title: item.url ? '在新窗口打开原文' : '打开来源页面' }, item.url ? '原文' : '来源', h(Ico, { name: 'external', size: 11.5 })) : null,
        onFeature ? h('button', { type: 'button', className: 'gz-feature-btn', onClick: () => onFeature(item), title: '拆解这篇爆款的写法，存进特征库' }, h(Ico, { name: 'bookmark', size: 11.5 }), '拆特征') : null,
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

function PlatformHotPanel(props) {
  const { kind, items, filteredCount, totalCount, expanded, onToggle, onGenerate, onFeature, filterActive } = props
  const meta = GZH_PLATFORM_PANEL[kind] || GZH_PLATFORM_PANEL.wechat
  const ui = platformUi(kind)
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
        h('h2', { className: 'gz-panel-title' }, meta.title, h('span', { className: 'gz-panel-title-dim' }, ' · ' + meta.suffix)),
        h('p', { className: 'gz-panel-sub' }, meta.sub)
      ),
      h('span', { className: 'gz-count-pill', title: totalCount != null ? '共 ' + totalCount + ' 条' : '' }, filterActive ? filteredCount + ' / ' + totalCount : filteredCount + ' 条')
    ),
    items.length
      ? h('div', { className: 'gz-list' }, items.map((item, i) => h(PlatformHotRow, { key: item.id || item.url || i, item, index: i, onGenerate, onFeature })))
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
          expanded ? '收起，只看前 8 条' : '展开全部 ' + filteredCount + ' 条',
          h(Ico, { name: 'chevronDown', size: 14, className: expanded ? 'gz-rot-180' : '' })
        )
      : null
  )
}

function DailyView4(props) {
  const { hot, onRefresh, onGenerate, onFeature } = props
  const data = hot.data
  const [platform, setPlatform] = useState('all')
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState({ wechat: false, toutiao: false, douyin: false, channels: false })

  const lists = {}
  const counts = { wechat: 0, toutiao: 0, douyin: 0, channels: 0, total: 0 }
  for (const key of GZH_PLATFORMS) {
    lists[key] = Array.isArray(data?.[key]) ? data[key] : []
    counts[key] = data?.counts?.[key] != null ? Number(data.counts[key]) : lists[key].length
  }
  counts.total = data?.counts?.total != null ? Number(data.counts.total) : GZH_PLATFORMS.reduce((sum, key) => sum + counts[key], 0)

  const hasData = !!data
  const initialLoading = hot.loading && !data
  const filterActive = !!query.trim()
  const q = query.trim().toLowerCase()
  const match = (item) => !q || String(item.title || '').toLowerCase().includes(q)
  const filtered = {}
  for (const key of GZH_PLATFORMS) filtered[key] = lists[key].filter(match)
  const allEmpty = hasData && GZH_PLATFORMS.every((key) => filtered[key].length === 0)
  const platforms = [{ key: 'all', label: '全部', count: counts.total }, ...GZH_PLATFORMS.map((key) => ({ key, label: platformUi(key).name, count: counts[key] }))]
  const warnings = (data?.warnings || []).filter(Boolean)
  const hotWords = Array.isArray(data?.douyinHotWords) ? data.douyinHotWords.slice(0, 8) : []

  const renderPanel = (key) =>
    platform === 'all' || platform === key
      ? h(PlatformHotPanel, {
          key,
          kind: key,
          items: expanded[key] ? filtered[key] : filtered[key].slice(0, 8),
          filteredCount: filtered[key].length,
          totalCount: lists[key].length,
          expanded: !!expanded[key],
          filterActive,
          onToggle: () => setExpanded((prev) => ({ ...prev, [key]: !prev[key] })),
          onGenerate,
          onFeature
        })
      : null

  return h(
    'div',
    { className: 'gz-view gz-view-daily' },
    h(
      'section',
      { className: 'gz-hero' },
      h(
        'div',
        { className: 'gz-hero-copy' },
        h(Kicker, null, 'MULTI-PLATFORM RADAR · 每日热榜'),
        h('h1', { className: 'gz-hero-title' }, '今天，什么在', h('span', { className: 'gz-serif-accent' }, '刷屏'), '？'),
        h('p', { className: 'gz-hero-sub' }, '微信公众号 × 今日头条 × 抖音 × 视频号，四个平台正在发酵的爆款，一次看完。挑一条，交给 AI 写成你的稿子。'),
        h(
          'div',
          { className: 'gz-hero-meta' },
          h('span', { className: 'gz-meta-chip' }, h(Ico, { name: 'clock', size: 12 }), todayLine()),
          hasData ? h('span', null, '更新于 ' + fmtHotTime(data.fetchedAt)) : null,
          h('span', { className: 'gz-live' }, h('i', { className: 'gz-live-dot' }), 'LIVE')
        )
      ),
      h(HeroRadar4, { counts: hasData ? counts : null })
    ),
    warnings.length && hasData ? h(Notice, { tone: 'warning', icon: 'alert', className: 'gz-page-notice' }, warnings.join(' ')) : null,
    hasData && data.warning ? h(Notice, { tone: 'warning', icon: 'alert', className: 'gz-page-notice' }, data.warning) : null,
    h(
      'div',
      { className: 'gz-toolbar' },
      h(
        'div',
        { className: 'gz-segment gz-segment-wide', role: 'tablist', 'aria-label': '按平台筛选' },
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
    hotWords.length
      ? h(
          'div',
          { className: 'gz-hot-words' },
          h('span', { className: 'gz-hot-words-label' }, h(Ico, { name: 'flame', size: 12 }), '抖音热词'),
          hWords(hotWords)
        )
      : null,
    initialLoading
      ? h(
          'div',
          { className: 'gz-board gz-board-four gz-board-loading' },
          h(PanelSkeleton, { rows: 5 }),
          h(PanelSkeleton, { rows: 5 }),
          h(PanelSkeleton, { rows: 4 }),
          h(PanelSkeleton, { rows: 4 })
        )
      : hot.error && !data
        ? h(
            EmptyState,
            { icon: 'alert', title: '热榜暂时没有抓到', description: hot.error + ' 数据源偶尔会限流，稍等片刻再试一次。', className: 'gz-empty-big' },
            h('button', { type: 'button', className: 'gz-btn primary', onClick: onRefresh, disabled: hot.loading }, h(Ico, { name: 'refresh', size: 14 }), '重新抓取')
          )
        : allEmpty
          ? h(EmptyState, { icon: 'search', title: '没有找到匹配的标题', description: '换一个关键词，或清空筛选看看今天的完整热榜。' }, h('button', { type: 'button', className: 'gz-btn soft', onClick: () => setQuery('') }, '清空筛选'))
          : h(
              'div',
              { className: cx('gz-board gz-board-four', platform !== 'all' && 'gz-board-single'), 'aria-live': 'polite' },
              GZH_PLATFORMS.map(renderPanel)
            ),
    h(
      'p',
      { className: 'gz-source-note' },
      h(Ico, { name: 'info', size: 12 }),
      '热榜数据来自 TopHub、今日头条、墨鱼数据与抖音公开榜单；热度为平台或第三方公开数值，仅供选题参考。点击「原文」可打开来源页面，抖音条目可直接点「看视频」。'
    )
  )
}

// 抖音热词是仅供浏览的小标签；不参与筛选，避免把「热词」误当成全站搜索结果。
function hWords(words) {
  return h('div', { className: 'gz-hot-words-list' }, words.map((w, i) => h('span', { key: (w.word || i) + '-' + i, className: 'gz-hot-word' }, '#' + w.word)))
}

function PlatformResultCard(props) {
  const { item, onGenerate, onFeature } = props
  const ui = platformUi(item.platform)
  const tone = ui.tone
  const href = gzhItemHref(item)
  const topRight = item.heatLabel || item.time || item.publishTime || ''
  const metaBits = []
  if (item.account) metaBits.push('@' + item.account)
  if (item.platform === 'douyin' && item.publishTime) metaBits.push(item.publishTime)
  if (item.platform === 'channels' && item.publishTime) metaBits.push(item.publishTime)
  if (item.platform === 'toutiao' && item.time) metaBits.push(item.time)
  if (item.platform === 'douyin' && item.stats && item.stats.comments) metaBits.push('评论 ' + fmtCount(item.stats.comments))
  const sourceText = item.termMatched
    ? '命中「' + item.termMatched + '」'
    : item.platform === 'wechat'
      ? '公众号热文'
      : item.platform === 'toutiao'
        ? (item.source || '今日头条')
        : item.platform === 'douyin'
          ? (item.account || '抖音视频总榜')
          : (item.account || item.source || '视频号热榜')
  return h(
    'article',
    { className: 'gz-result-card gz-result-card-' + tone },
    h(
      'div',
      { className: 'gz-result-top' },
      h('span', { className: 'gz-kicker', style: { color: ui.color } }, h('i', { className: 'gz-dot gz-dot-' + tone }), GZH_PLATFORM_EN[item.platform] + ' · ' + (item.category || ui.name)),
      topRight ? h('span', { className: 'gz-heat' }, h(Ico, { name: 'flame', size: 11.5 }), topRight) : null
    ),
    h('h3', { className: 'gz-result-title', title: item.title }, item.title),
    item.summary ? h('p', { className: 'gz-result-summary' }, item.summary) : null,
    metaBits.length ? h('p', { className: 'gz-result-meta' }, metaBits.join(' · ')) : null,
    h(
      'div',
      { className: 'gz-result-foot' },
      h('span', { className: 'gz-result-source' }, h(Ico, { name: platformIcon(item.platform), size: 12 }), sourceText),
      h(
        'div',
        { className: 'gz-result-actions' },
        item.videoUrl ? h('a', { className: 'gz-video-link', href: item.videoUrl, target: '_blank', rel: 'noopener noreferrer', title: '直接打开视频' }, h(Ico, { name: 'play', size: 11 }), '看视频') : null,
        href ? h('a', { className: 'gz-origin-link', href, target: '_blank', rel: 'noopener noreferrer' }, item.url ? '原文' : '来源', h(Ico, { name: 'external', size: 11.5 })) : null,
        onFeature ? h('button', { type: 'button', className: 'gz-feature-btn', onClick: () => onFeature(item), title: '拆解这篇爆款的写法，存进特征库' }, h(Ico, { name: 'bookmark', size: 11.5 }), '拆特征') : null,
        h('button', { type: 'button', className: 'gz-gen-btn', onClick: () => onGenerate(item) }, h(Ico, { name: 'sparkles', size: 12 }), '生成稿件')
      )
    )
  )
}

function KeywordView4(props) {
  const { kw, runSearch, onGenerate, onFeature } = props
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

  const groups = {
    wechat: Array.isArray(data?.wechat) ? data.wechat : [],
    toutiao: Array.isArray(data?.toutiao) ? data.toutiao : [],
    douyin: Array.isArray(data?.douyin) ? data.douyin : [],
    channels: Array.isArray(data?.channels) ? data.channels : []
  }
  const counts = data?.counts || { wechat: groups.wechat.length, toutiao: groups.toutiao.length, douyin: groups.douyin.length, channels: groups.channels.length }
  const total = GZH_PLATFORMS.reduce((sum, key) => sum + (Number(counts[key]) || 0), 0)
  const warnings = (data?.warnings || []).filter(Boolean)
  const notes = (data?.notes || []).filter(Boolean)
  const suggestions = Array.isArray(data?.suggestions?.douyin) ? data.suggestions.douyin : []
  const blocked = {
    toutiao: !groups.toutiao.length && warnings.some((w) => w.includes('今日头条')),
    douyin: !groups.douyin.length && warnings.some((w) => w.includes('抖音')),
    channels: !groups.channels.length && warnings.some((w) => w.includes('视频号'))
  }
  const heading = displayQ
    ? '「' + displayQ + '」的爆款追踪'
    : displayV && displayV !== 'all' ? displayV + ' · 垂类爆款追踪' : '全行业爆款追踪'
  const scopeText = displayV && displayV !== 'all' ? '垂类：' + displayV : '全行业'
  const countBits = GZH_PLATFORMS.map((key) => {
    const name = platformUi(key).name
    return blocked[key] ? name + ' 暂不可用' : name + ' ' + (Number(counts[key]) || 0) + ' 条'
  }).join(' · ')

  const blocks = [
    { key: 'wechat', title: '微信公众号', suffix: '垂类爆款', icon: 'book', tone: 'wx', items: groups.wechat, blocked: false,
      empty: '该关键词在公众号垂类热榜中暂无命中。' },
    { key: 'toutiao', title: '今日头条', suffix: '搜索爆款', icon: 'flame', tone: 'tt', items: groups.toutiao, blocked: blocked.toutiao,
      empty: blocked.toutiao ? '今日头条搜索正在限流或触发安全验证，稍后可点「重新抓取」再试；其他平台结果不受影响。' : '今日头条搜索暂时没有找到相关文章。' },
    { key: 'douyin', title: '抖音', suffix: '每日视频总榜命中', icon: 'play', tone: 'dy', items: groups.douyin, blocked: blocked.douyin,
      empty: blocked.douyin ? '抖音视频总榜暂时无法访问，稍后可点「重新抓取」再试。' : '抖音每日视频总榜的标题里暂未命中这个词。' },
    { key: 'channels', title: '视频号', suffix: '每日热榜命中', icon: 'layers', tone: 'ch', items: groups.channels, blocked: blocked.channels,
      empty: blocked.channels ? '视频号热榜暂时无法访问，稍后可点「重新抓取」再试。' : '视频号每天只公开 10 条热榜，当前榜单暂无标题命中。' }
  ]

  return h(
    'div',
    { className: 'gz-view gz-view-keyword' },
    h(
      'section',
      { className: 'gz-kw-head' },
      h(Kicker, null, 'KEYWORD RADAR · 四平台追踪'),
      h('h1', { className: 'gz-kw-title' }, '盯住一个词，', h('span', { className: 'gz-serif-accent' }, '挖穿'), '一个行业。'),
      h('p', { className: 'gz-kw-sub' }, '同时扫描 18 个公众号垂类热榜、今日头条搜索，以及抖音视频总榜和视频号每日热榜，找出这个词正在发酵的爆款。')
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
            h('div', { className: 'gz-result-heading' }, h('h2', { className: 'gz-result-heading-title' }, h(Spinner, { size: 16 }), ' 正在扫描四平台爆款…'), h('span', { className: 'gz-kicker' }, 'SCANNING 18 VERTICALS + 3 CHANNELS'))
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
                  h('p', { className: 'gz-result-sub' }, scopeText + ' · ' + countBits + (kw.loading ? ' · 正在刷新…' : ''))
                ),
                h(
                  'button',
                  { type: 'button', className: 'gz-ghost-btn', onClick: refresh, disabled: loading },
                  loading ? h(Spinner, { size: 13 }) : h(Ico, { name: 'refresh', size: 14 }),
                  '重新抓取'
                )
              ),
              notes.length ? h(Notice, { tone: 'info', icon: 'info', className: 'gz-page-notice' }, notes.join(' ')) : null,
              total === 0
                ? h(
                    EmptyState,
                    { icon: 'search', title: '这四个平台暂时没有相关爆款', description: '试试减少关键词的数量，或只保留一个核心词；也可以换一个垂直赛道再追踪一次。' },
                    h('button', { type: 'button', className: 'gz-btn soft', onClick: () => pickPopular('AI 写作') }, '搜「AI 写作」看看')
                  )
                : h(
                    'div',
                    { className: cx('gz-result-area-inner', loading && 'is-refreshing') },
                    blocks.map((block) =>
                      h(
                        'section',
                        { key: block.key, className: 'gz-result-block', 'aria-label': block.title + '爆款' },
                        h(
                          'div',
                          { className: 'gz-result-heading' },
                          h(
                            'h3',
                            { className: 'gz-result-platform-title' },
                            h('span', { className: 'gz-platform-mark gz-platform-mark-' + block.tone }, h(Ico, { name: block.icon, size: 15 })),
                            block.title,
                            h('span', { className: 'gz-dim' }, ' · ' + block.suffix)
                          ),
                          h('span', { className: 'gz-count-pill' }, block.blocked ? '暂不可用' : block.items.length + ' 条')
                        ),
                        block.key === 'douyin' && suggestions.length
                          ? h(
                              'div',
                              { className: 'gz-suggest-row' },
                              h('span', { className: 'gz-suggest-label' }, '抖音搜索联想'),
                              suggestions.map((term) =>
                                h('button', { key: term, type: 'button', className: 'gz-chip gz-chip-hot', onClick: () => pickPopular(term), disabled: loading }, term)
                              )
                            )
                          : null,
                        block.items.length
                          ? h('div', { className: 'gz-result-grid' }, block.items.map((item, i) => h(PlatformResultCard, { key: item.id || item.url || i, item, onGenerate, onFeature })))
                          : h('div', { className: 'gz-inline-empty' }, h(Ico, { name: 'search', size: 16 }), block.empty)
                      )
                    )
                  ),
              h(
                'p',
                { className: 'gz-source-note' },
                h(Ico, { name: 'info', size: 12 }),
                '公众号结果来自 TopHub 十八个垂类热榜的标题匹配；抖音、视频号关键词来自每日榜单的标题匹配 + 抖音搜索联想，不等同于全网视频搜索；今日头条结果来自今日头条搜索。请以原文为准。'
              )
            )
          : h(EmptyState, { icon: 'search', title: '输入一个词，开始追踪', description: '比如「AI 写作」「年终奖」「健康养生」。也可以直接选一个垂直赛道，看看这个行业今天在热什么。' })
  )
}
