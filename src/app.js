// 全媒雷达 · 应用根组件与状态编排

function Toast(props) {
  const { toast } = props || {}
  return h(
    'div',
    { className: 'gz-toast-wrap', 'aria-live': 'polite', 'aria-atomic': 'true' },
    toast
      ? h(
          'div',
          { key: toast.id, className: 'gz-toast gz-toast-' + (toast.tone || 'ok'), role: toast.tone === 'error' ? 'alert' : 'status' },
          h(Ico, { name: toast.tone === 'error' ? 'alert' : toast.tone === 'info' ? 'info' : 'check', size: 15 }),
          h('span', null, toast.message)
        )
      : null
  )
}

class RadarBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error) {
    return { error }
  }
  componentDidCatch(error, info) {
    try { console.error('[gzh-radar] UI error', error, info) } catch (ignored) { /* 忽略 */ }
  }
  render() {
    if (this.state.error) {
      return h(
        'div',
        { className: 'gzh-root' },
        h(
          'div',
          { className: 'gz-crash' },
          h('span', { className: 'gz-empty-icon' }, h(Ico, { name: 'alert', size: 24 })),
          h('h2', null, '这个面板刚刚走神了'),
          h('p', null, String(this.state.error?.message || this.state.error || '未知错误')),
          h('button', { type: 'button', className: 'gz-btn primary', onClick: () => this.setState({ error: null }) }, '重新加载面板')
        )
      )
    }
    return this.props.children
  }
}

function Root() {
  const [tab, setTab] = useState('daily')
  const [hot, setHot] = useState({ data: null, loading: true, refreshing: false, error: '' })
  const [libraryState, setLibraryState] = useState({ data: null, loading: true, error: '' })
  const [draftsState, setDraftsState] = useState({ data: [], loading: true, error: '' })
  const [featuresState, setFeaturesState] = useState({ data: [], loading: true, error: '' })
  const [publishState, setPublishState] = useState({ data: null, loading: true, error: '' })
  const [diag, setDiag] = useState(null)
  const [diagLoading, setDiagLoading] = useState(true)
  const [generator, setGenerator] = useState(null)
  const [viewingDraft, setViewingDraft] = useState(null)
  const [featureEditor, setFeatureEditor] = useState(null)
  const [toast, setToast] = useState(null)
  const [kw, setKw] = useState({ q: 'AI', vertical: 'all', data: null, loading: false, error: '', didTry: false })

  const toastTimer = useRef(null)
  const hotSeq = useRef(0)
  const searchSeq = useRef(0)
  const kwRef = useRef(kw)
  const rootRef = useRef(null)

  const flash = useCallback((message, tone = 'ok') => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast({ id: Date.now() + '-' + Math.random().toString(36).slice(2, 6), message: String(message || ''), tone })
    toastTimer.current = setTimeout(() => setToast(null), 3800)
  }, [])

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current) }, [])

  const switchTab = useCallback((next) => {
    setTab(next)
    if (rootRef.current && typeof rootRef.current.scrollTo === 'function') {
      try { rootRef.current.scrollTo({ top: 0, behavior: 'smooth' }) } catch (ignored) { rootRef.current.scrollTop = 0 }
    }
  }, [])

  const loadHot = useCallback(async (refresh = false) => {
    const seq = ++hotSeq.current
    setHot((prev) => ({ ...prev, loading: !prev.data, refreshing: !!prev.data, error: '' }))
    try {
      const data = await apiFetch('/hot' + (refresh ? '?refresh=1' : ''))
      if (seq !== hotSeq.current) return
      setHot({ data, loading: false, refreshing: false, error: '' })
    } catch (err) {
      if (seq !== hotSeq.current) return
      setHot((prev) => ({ ...prev, loading: false, refreshing: false, error: err.message || '抓取热榜失败。' }))
    }
  }, [])

  const loadLibrary = useCallback(async () => {
    setLibraryState((prev) => ({ ...prev, loading: true, error: '' }))
    try {
      const data = await apiFetch('/library')
      setLibraryState({ data, loading: false, error: '' })
    } catch (err) {
      setLibraryState((prev) => ({ ...prev, loading: false, error: err.message || '读取资源库失败。' }))
    }
  }, [])

  const loadDrafts = useCallback(async () => {
    setDraftsState((prev) => ({ ...prev, loading: true, error: '' }))
    try {
      const data = await apiFetch('/drafts')
      setDraftsState({ data: Array.isArray(data.drafts) ? data.drafts : [], loading: false, error: '' })
    } catch (err) {
      setDraftsState((prev) => ({ ...prev, loading: false, error: err.message || '读取稿件失败。' }))
    }
  }, [])

  const loadFeatures = useCallback(async () => {
    setFeaturesState((prev) => ({ ...prev, loading: !(prev.data && prev.data.length), error: '' }))
    try {
      const data = await apiFetch('/features')
      setFeaturesState({ data: Array.isArray(data.features) ? data.features : [], loading: false, error: '' })
    } catch (err) {
      setFeaturesState((prev) => ({ ...prev, loading: false, error: err.message || '读取爆款特征失败。' }))
    }
  }, [])

  const loadPublish = useCallback(async () => {
    setPublishState((prev) => ({ ...prev, loading: !prev.data, error: '' }))
    try {
      const data = await apiFetch('/publish')
      setPublishState({ data, loading: false, error: '' })
    } catch (err) {
      setPublishState((prev) => ({ ...prev, loading: false, error: err.message || '读取发布中心失败。' }))
    }
  }, [])

  const loadDiag = useCallback(async () => {
    setDiagLoading(true)
    try {
      const data = await apiFetch('/diag')
      setDiag(data)
    } catch (err) {
      setDiag({ available: false, error: err.message || 'AI 状态检测失败。' })
    } finally {
      setDiagLoading(false)
    }
  }, [])

  useEffect(() => {
    loadHot(false)
    loadLibrary()
    loadDrafts()
    loadFeatures()
    loadPublish()
    loadDiag()
  }, [loadHot, loadLibrary, loadDrafts, loadFeatures, loadPublish, loadDiag])

  useEffect(() => {
    if (tab === 'publish') loadPublish()
  }, [tab, loadPublish])

  const runSearch = useCallback(async (rawQ, rawVertical, options = {}) => {
    const q = String(rawQ == null ? '' : rawQ).trim()
    const vertical = rawVertical || 'all'
    if (!q && vertical === 'all') {
      const invalid = { ...kwRef.current, error: '输入一个关键词，或选择一个垂直赛道。', didTry: true }
      kwRef.current = invalid
      setKw(invalid)
      return
    }
    const previous = kwRef.current
    const same = previous.q === q && previous.vertical === vertical
    const seq = ++searchSeq.current
    const pending = { q, vertical, data: same ? previous.data : null, loading: true, error: '', didTry: true }
    kwRef.current = pending
    setKw(pending)
    try {
      const data = await apiFetch('/search?q=' + encodeURIComponent(q) + '&vertical=' + encodeURIComponent(vertical) + (options.force ? '&refresh=1' : ''))
      if (seq !== searchSeq.current) return
      const done = { q: data.q != null ? data.q : q, vertical: data.vertical || vertical, data, loading: false, error: '', didTry: true }
      kwRef.current = done
      setKw(done)
    } catch (err) {
      if (seq !== searchSeq.current) return
      const failed = { q, vertical, data: same ? previous.data : null, loading: false, error: err.message || '关键词搜索失败。', didTry: true }
      kwRef.current = failed
      setKw(failed)
    }
  }, [])

  useEffect(() => {
    if (tab !== 'keyword') return
    if (kwRef.current.didTry || kwRef.current.loading) return
    runSearch(kwRef.current.q || 'AI', kwRef.current.vertical || 'all', { force: false })
  }, [tab, runSearch])

  const updateLibrary = useCallback((data) => {
    setLibraryState((prev) => ({ ...prev, data: data || prev.data, loading: false, error: '' }))
  }, [])

  const updatePublish = useCallback((data) => {
    setPublishState((prev) => ({ ...prev, data: data || prev.data, loading: false, error: '' }))
  }, [])

  const openGenerator = useCallback((item) => { setGenerator(item) }, [])

  const openFeatureForAnalyze = useCallback((item) => { setFeatureEditor({ item }) }, [])
  const openFeatureForEdit = useCallback((feature) => { setFeatureEditor({ feature }) }, [])
  const openBlankFeature = useCallback(() => { setFeatureEditor({ blank: true }) }, [])
  const closeFeatureEditor = useCallback(() => { setFeatureEditor(null) }, [])

  const onFeatureSaved = useCallback((feature, nextFeatures) => {
    setFeaturesState((prev) => ({ ...prev, data: Array.isArray(nextFeatures) ? nextFeatures : prev.data, loading: false, error: '' }))
    setFeatureEditor(null)
  }, [])

  const onFeatureDeleted = useCallback((nextFeatures) => {
    setFeaturesState((prev) => ({ ...prev, data: Array.isArray(nextFeatures) ? nextFeatures : prev.data, loading: false, error: '' }))
    setFeatureEditor(null)
  }, [])

  const onGenerated = useCallback((draft) => {
    setDraftsState((prev) => {
      const rest = (prev.data || []).filter((d) => d.id !== draft.id)
      return { ...prev, data: [draft, ...rest], loading: false, error: '' }
    })
    setGenerator(null)
    setViewingDraft(draft)
    loadFeatures()
    flash('成稿已保存到「我的稿件」', 'ok')
  }, [flash, loadFeatures])

  const onDeletedDrafts = useCallback((nextDrafts) => {
    setDraftsState((prev) => ({ ...prev, data: Array.isArray(nextDrafts) ? nextDrafts : [], loading: false, error: '' }))
    setViewingDraft(null)
  }, [])

  const goLibraryFromGenerator = useCallback(() => {
    setGenerator(null)
    switchTab('library')
  }, [switchTab])

  const goFeaturesFromGenerator = useCallback(() => {
    setGenerator(null)
    switchTab('features')
  }, [switchTab])

  return h(
    'div',
    { className: 'gzh-root', ref: rootRef },
    h(
      'div',
      { className: 'gz-shell' },
      h(TopBar, { tab, onTab: switchTab, diag, diagLoading, draftCount: draftsState.data.length, featureCount: featuresState.data.length }),
      h(
        'main',
        { className: 'gz-main' },
        tab === 'daily'
          ? h(DailyView4, { hot, onRefresh: () => loadHot(true), onGenerate: openGenerator, onFeature: openFeatureForAnalyze })
          : null,
        tab === 'keyword'
          ? h(KeywordView4, { kw, runSearch, onGenerate: openGenerator, onFeature: openFeatureForAnalyze })
          : null,
        tab === 'features'
          ? h(FeaturesView, {
              features: featuresState.data,
              loading: featuresState.loading,
              error: featuresState.error,
              onReload: loadFeatures,
              onEdit: openFeatureForEdit,
              onCreate: openBlankFeature,
              onDeleted: onFeatureDeleted,
              onToast: flash,
              onGoDaily: () => switchTab('daily')
            })
          : null,
        tab === 'publish'
          ? h(PublishCenter, {
              publish: publishState,
              loading: publishState.loading,
              error: publishState.error,
              onReload: loadPublish,
              onUpdate: updatePublish,
              onToast: flash,
              drafts: draftsState.data
            })
          : null,
        tab === 'library'
          ? h(LibraryView, {
              library: libraryState.data,
              loading: libraryState.loading,
              error: libraryState.error,
              onReload: loadLibrary,
              onUpdate: updateLibrary,
              onToast: flash
            })
          : null,
        tab === 'drafts'
          ? h(DraftsView, {
              drafts: draftsState.data,
              loading: draftsState.loading,
              error: draftsState.error,
              onReload: loadDrafts,
              onOpen: (draft) => setViewingDraft(draft),
              onGoDaily: () => switchTab('daily'),
              onGoKeyword: () => switchTab('keyword')
            })
          : null,
        h(
          'footer',
          { className: 'gz-footer' },
          h('span', { className: 'gz-footer-brand' }, h(Ico, { name: 'radar', size: 13 }), '全媒雷达 · 为你的下一篇爆款找选题'),
          h('span', { className: 'gz-footer-local' }, h(Ico, { name: 'shield', size: 12 }), '本地资源与稿件只保存在这台电脑')
        )
      )
    ),
    generator
      ? h(GeneratorModal, {
          item: generator,
          library: libraryState.data,
          libraryLoading: libraryState.loading,
          libraryError: libraryState.error,
          onClose: () => setGenerator(null),
          onGenerated,
          onReloadLibrary: loadLibrary,
          onGoLibrary: goLibraryFromGenerator,
          features: featuresState.data,
          featuresLoading: featuresState.loading,
          featuresError: featuresState.error,
          onReloadFeatures: loadFeatures,
          onGoFeatures: goFeaturesFromGenerator
        })
      : null,
    featureEditor
      ? h(FeatureEditorModal, {
          key: featureEditor.feature?.id || featureEditor.item?.id || 'new-feature',
          initial: featureEditor,
          onClose: closeFeatureEditor,
          onSaved: onFeatureSaved,
          onDeleted: onFeatureDeleted,
          onToast: flash
        })
      : null,
    viewingDraft
      ? h(DraftReader, {
          draft: viewingDraft,
          onClose: () => setViewingDraft(null),
          onDeleted: onDeletedDrafts,
          onToast: flash
        })
      : null,
    h(Toast, { toast })
  )
}
