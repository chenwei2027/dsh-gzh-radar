// 全媒雷达 · 爆款特征库与拆解弹窗

function splitFeatureTags(value) {
  const raw = Array.isArray(value) ? value : String(value || '').split(/[,，、#\n]+/)
  const out = []
  for (const piece of raw) {
    const tag = String(piece || '').trim().replace(/^#+/, '')
    if (tag && !out.includes(tag)) out.push(tag)
    if (out.length >= 8) break
  }
  return out
}

function FeatureEditorModal(props) {
  const { initial, onClose, onSaved, onDeleted, onToast } = props
  const editing = initial?.feature || null
  const seedItem = initial?.item || null
  const blank = !!initial?.blank

  const [fields, setFields] = useState({
    title: editing?.title || seedItem?.title || '',
    hook: editing?.hook || '',
    emotion: editing?.emotion || '',
    structure: editing?.structure || '',
    opening: editing?.opening || '',
    transferable: editing?.transferable || '',
    tags: Array.isArray(editing?.tags) ? editing.tags.join('，') : '',
    notes: editing?.notes || '',
    sourceExcerpt: editing?.sourceExcerpt || ''
  })
  const [meta, setMeta] = useState({
    sourceTitle: editing?.sourceTitle || seedItem?.title || '',
    sourceUrl: editing?.sourceUrl || seedItem?.url || seedItem?.sourceUrl || '',
    platform: editing?.platform || seedItem?.platform || 'other',
    source: editing?.source || seedItem?.source || '',
    account: editing?.account || seedItem?.account || '',
    category: editing?.category || seedItem?.category || ''
  })
  const [loading, setLoading] = useState(!editing && !blank && !!seedItem)
  const [analyzing, setAnalyzing] = useState(false)
  const [error, setError] = useState('')
  const [analysisInfo, setAnalysisInfo] = useState({ analyzed: !!editing, fallback: false, sourceRead: 0, warning: '' })
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  useBodyLock()
  useEscape(() => { if (!saving && !loading && !analyzing && !deleting && !confirmDelete) onClose() }, !saving && !loading && !analyzing && !deleting && !confirmDelete)

  const setField = (key, value) => setFields((prev) => ({ ...prev, [key]: value }))
  const setMetaField = (key, value) => setMeta((prev) => ({ ...prev, [key]: value }))

  const applyAnalysis = (data) => {
    const a = data?.analysis || {}
    setFields((prev) => ({
      ...prev,
      hook: a.hook || prev.hook || '',
      emotion: a.emotion || prev.emotion || '',
      structure: a.structure || prev.structure || '',
      opening: a.opening || prev.opening || '',
      transferable: a.transferable || prev.transferable || '',
      tags: Array.isArray(a.tags) ? a.tags.join('，') : (a.tags || prev.tags || ''),
      notes: a.notes || prev.notes || '',
      sourceExcerpt: a.sourceExcerpt || prev.sourceExcerpt || ''
    }))
    setAnalysisInfo({
      analyzed: true,
      fallback: !!data?.fallback,
      sourceRead: Number(data?.sourceRead) || 0,
      warning: data?.warning || ''
    })
  }

  useEffect(() => {
    if (editing || blank || !seedItem) return undefined
    let alive = true
    setLoading(true)
    apiFetch('/features', { method: 'POST', body: JSON.stringify({ action: 'analyze', item: seedItem }) })
      .then((data) => {
        if (!alive) return
        applyAnalysis(data)
        setLoading(false)
      })
      .catch((err) => {
        if (!alive) return
        setError(err.message || '拆解失败，可以手动填写特征。')
        setLoading(false)
      })
    return () => { alive = false }
  }, [])

  const reanalyze = async () => {
    if (analyzing || saving || loading) return
    const title = String(fields.title || meta.sourceTitle || '').trim()
    if (!title) { setError('先填一个选题标题，再拆解。'); return }
    setAnalyzing(true)
    setError('')
    try {
      const item = {
        title: meta.sourceTitle || title,
        url: meta.sourceUrl || '',
        platform: meta.platform || 'other',
        source: meta.source || '',
        account: meta.account || '',
        category: meta.category || ''
      }
      const data = await apiFetch('/features', { method: 'POST', body: JSON.stringify({ action: 'analyze', item }) })
      applyAnalysis(data)
    } catch (err) {
      setError(err.message || '重新拆解失败，请稍后再试。')
    } finally {
      setAnalyzing(false)
    }
  }

  const save = async (event) => {
    if (event) event.preventDefault()
    if (saving || loading || analyzing) return
    const title = String(fields.title || meta.sourceTitle || '').trim()
    if (!title) { setError('给这条爆款特征一个选题标题吧。'); return }
    setSaving(true)
    setError('')
    try {
      const feature = {
        ...(editing?.id ? { id: editing.id } : {}),
        title,
        sourceTitle: meta.sourceTitle || title,
        sourceUrl: String(meta.sourceUrl || '').trim(),
        platform: meta.platform || 'other',
        source: String(meta.source || '').trim(),
        account: String(meta.account || '').trim(),
        category: String(meta.category || '').trim(),
        hook: String(fields.hook || '').trim(),
        emotion: String(fields.emotion || '').trim(),
        structure: String(fields.structure || '').trim(),
        opening: String(fields.opening || '').trim(),
        transferable: String(fields.transferable || '').trim(),
        tags: splitFeatureTags(fields.tags),
        notes: String(fields.notes || '').trim(),
        sourceExcerpt: String(fields.sourceExcerpt || '').trim()
      }
      const data = await apiFetch('/features', { method: 'POST', body: JSON.stringify({ action: 'save', feature }) })
      onSaved(data.feature, data.features || [])
      onToast?.('爆款特征已保存，可在成稿时选用', 'ok')
    } catch (err) {
      setError(err.message || '保存失败，请稍后再试。')
    } finally {
      setSaving(false)
    }
  }

  const doDelete = async () => {
    if (!editing?.id || deleting) return
    setDeleting(true)
    try {
      const data = await apiFetch('/features', { method: 'POST', body: JSON.stringify({ action: 'delete', id: editing.id }) })
      setConfirmDelete(false)
      onDeleted(data.features || [])
      onToast?.('这条爆款特征已删除', 'ok')
    } catch (err) {
      setError(err.message || '删除失败，请稍后再试。')
      setConfirmDelete(false)
    } finally {
      setDeleting(false)
    }
  }

  const busy = saving || loading || analyzing || deleting
  const excerpt = String(fields.sourceExcerpt || '').trim()

  return h(
    React.Fragment,
    null,
    h(
      'div',
      {
        className: 'gz-overlay',
        role: 'presentation',
        onMouseDown: (event) => { if (event.target === event.currentTarget && !busy) onClose() }
      },
      h(
        'div',
        { className: 'gz-modal gz-feature-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'gzh-feature-title', 'aria-busy': loading || analyzing || saving },
        h(
          'header',
          { className: 'gz-modal-head gz-feature-head' },
          h(
            'div',
            { className: 'gz-modal-headcopy' },
            h(Kicker, null, (editing ? 'FEATURE CARD · 编辑特征' : 'FEATURE CARD · 拆解爆款')),
            h('h2', { id: 'gzh-feature-title', className: 'gz-modal-title' }, editing ? '把这条爆款方法，记成自己的。' : '拆开这篇爆款，偷师它的写法。'),
            h('p', { className: 'gz-modal-source', title: fields.title || '未命名选题' }, '「' + (fields.title || '未命名选题') + '」')
          ),
          h('button', { type: 'button', className: 'gz-icon-btn gz-modal-close', onClick: onClose, disabled: busy, 'aria-label': '关闭爆款特征弹窗' }, h(Ico, { name: 'close', size: 18 }))
        ),
        h(
          'form',
          { className: 'gz-feature-form', onSubmit: save },
          h(
            'div',
            { className: 'gz-modal-body gz-feature-body' },
            loading
              ? h(
                  'div',
                  { className: 'gz-feature-loading', role: 'status' },
                  h(Spinner, { size: 18 }),
                  h('div', null, h('strong', null, '正在读这篇爆款的骨架…'), h('span', null, 'AI 正在找它的标题钩子、情绪开关和可迁移套路，通常十几秒。'))
                )
              : h(
                  React.Fragment,
                  null,
                  error ? h(Notice, { tone: 'error', icon: 'alert', className: 'gz-feature-notice' }, error) : null,
                  analysisInfo.analyzed && analysisInfo.fallback
                    ? h(Notice, { tone: 'warning', icon: 'info', className: 'gz-feature-notice' }, analysisInfo.warning || 'AI 拆解暂不可用，已先按本地规则填入初稿；你可以直接手改。')
                    : null,
                  analysisInfo.analyzed && !analysisInfo.fallback
                    ? h(
                        'div',
                        { className: 'gz-feature-analysis-note' },
                        h(Ico, { name: 'sparkles', size: 13 }),
                        analysisInfo.sourceRead
                          ? ' 已读完原文，AI 拆解出了这 ' + String(analysisInfo.sourceRead) + ' 字里的写法。'
                          : ' 未读到原文全文，先按标题与来源做初筛；你可以补充原文摘录或直接改。'
                      )
                    : null,
                  h(
                    'div',
                    { className: 'gz-feature-meta-grid' },
                    h(
                      'label',
                      { className: 'gz-field gz-feature-field gz-feature-field-wide' },
                      h('span', { className: 'gz-field-label' }, '选题标题'),
                      h('input', { type: 'text', className: 'gz-text-input', value: fields.title, onChange: (e) => setField('title', e.target.value), placeholder: '这条爆款讲的是什么', maxLength: 200, disabled: busy, autoFocus: blank || !analysisInfo.analyzed })
                    ),
                    h(
                      'label',
                      { className: 'gz-field gz-feature-field' },
                      h('span', { className: 'gz-field-label' }, '平台'),
                      h(
                        'select',
                        { className: 'gz-text-input gz-select', value: ['wechat', 'toutiao', 'douyin', 'channels'].includes(meta.platform) ? meta.platform : 'other', onChange: (e) => setMetaField('platform', e.target.value), disabled: busy },
                        h('option', { value: 'wechat' }, '微信公众号'),
                        h('option', { value: 'toutiao' }, '今日头条'),
                        h('option', { value: 'douyin' }, '抖音'),
                        h('option', { value: 'channels' }, '视频号'),
                        h('option', { value: 'other' }, '其他平台')
                      )
                    ),
                    h(
                      'label',
                      { className: 'gz-field gz-feature-field' },
                      h('span', { className: 'gz-field-label' }, '来源 / 账号（选填）'),
                      h('input', { type: 'text', className: 'gz-text-input', value: meta.source || meta.account || '', onChange: (e) => { setMetaField('source', e.target.value); setMetaField('account', '') }, placeholder: '如：中国青年报', maxLength: 120, disabled: busy })
                    ),
                    h(
                      'label',
                      { className: 'gz-field gz-feature-field gz-feature-field-wide' },
                      h('span', { className: 'gz-field-label' }, '原文链接（选填）'),
                      h('input', { type: 'url', className: 'gz-text-input', value: meta.sourceUrl || '', onChange: (e) => setMetaField('sourceUrl', e.target.value), placeholder: '粘贴原文链接，重新拆解时可以再读一次', maxLength: 1200, disabled: busy })
                    )
                  ),
                  h(
                    'div',
                    { className: 'gz-feature-subhead' },
                    h('span', { className: 'gz-step-no' }, '01'),
                    h('h3', { className: 'gz-form-label' }, '爆款特征'),
                    h('span', { className: 'gz-form-hint' }, '拆成可以照着用的三件事')
                  ),
                  h(
                    'div',
                    { className: 'gz-feature-trio' },
                    h(
                      'label',
                      { className: 'gz-field gz-feature-field' },
                      h('span', { className: 'gz-field-label' }, '标题钩子'),
                      h('input', { type: 'text', className: 'gz-text-input', value: fields.hook, onChange: (e) => setField('hook', e.target.value), placeholder: '如：数字量化 + 反差冲突', maxLength: 120, disabled: busy })
                    ),
                    h(
                      'label',
                      { className: 'gz-field gz-feature-field' },
                      h('span', { className: 'gz-field-label' }, '情绪开关'),
                      h('input', { type: 'text', className: 'gz-text-input', value: fields.emotion, onChange: (e) => setField('emotion', e.target.value), placeholder: '如：焦虑 / 损失厌恶', maxLength: 120, disabled: busy })
                    ),
                    h(
                      'label',
                      { className: 'gz-field gz-feature-field' },
                      h('span', { className: 'gz-field-label' }, '结构骨架'),
                      h('input', { type: 'text', className: 'gz-text-input', value: fields.structure, onChange: (e) => setField('structure', e.target.value), placeholder: '如：问题拆解式', maxLength: 120, disabled: busy })
                    )
                  ),
                  h(
                    'label',
                    { className: 'gz-field gz-feature-field' },
                    h('span', { className: 'gz-field-label' }, '开头手法'),
                    h('textarea', { className: 'gz-textarea', rows: 2, value: fields.opening, onChange: (e) => setField('opening', e.target.value), placeholder: '它是怎么抓住第一眼的？', maxLength: 600, disabled: busy })
                  ),
                  h(
                    'label',
                    { className: 'gz-field gz-feature-field' },
                    h('span', { className: 'gz-field-label' }, '可迁移套路'),
                    h('textarea', { className: 'gz-textarea', rows: 3, value: fields.transferable, onChange: (e) => setField('transferable', e.target.value), placeholder: '换成别的选题，这个方法怎么用？', maxLength: 800, disabled: busy })
                  ),
                  h(
                    'div',
                    { className: 'gz-feature-subhead gz-feature-subhead-2' },
                    h('span', { className: 'gz-step-no' }, '02'),
                    h('h3', { className: 'gz-form-label' }, '标签与批注'),
                    h('span', { className: 'gz-form-hint' }, '方便以后按特征筛选、复用')
                  ),
                  h(
                    'label',
                    { className: 'gz-field gz-feature-field' },
                    h('span', { className: 'gz-field-label' }, '标签'),
                    h('input', { type: 'text', className: 'gz-text-input', value: fields.tags, onChange: (e) => setField('tags', e.target.value), placeholder: '用逗号分隔，如：数字量化，反差冲突，AI', maxLength: 140, disabled: busy })
                  ),
                  h(
                    'label',
                    { className: 'gz-field gz-feature-field' },
                    h('span', { className: 'gz-field-label' }, '补充观察 / 写作时的提醒'),
                    h('textarea', { className: 'gz-textarea', rows: 3, value: fields.notes, onChange: (e) => setField('notes', e.target.value), placeholder: '哪些地方值得学？哪些不能照搬？成稿时 AI 会把这里当成备注读。', maxLength: 2500, disabled: busy })
                  ),
                  excerpt
                    ? h('details', { className: 'gz-feature-excerpt' }, h('summary', null, '原文摘录（' + excerpt.length + ' 字）'), h('p', null, excerpt))
                    : null
                )
            ),
          h(
            'footer',
            { className: 'gz-modal-footer gz-feature-footer' },
            h(
              'div',
              { className: 'gz-gen-foot-hint' },
              loading ? '正在拆解…' : editing ? '修改后会同步到所有成稿时的「爆款特征」可选项' : '保存后，成稿时可以最多勾选 3 条特征来参考'
            ),
            h(
              'div',
              { className: 'gz-modal-actions' },
              editing?.id ? h('button', { type: 'button', className: 'gz-btn ghost gz-feature-delete', onClick: () => setConfirmDelete(true), disabled: busy }, h(Ico, { name: 'trash', size: 14 }), '删除') : null,
              h('button', { type: 'button', className: 'gz-btn ghost', onClick: onClose, disabled: busy }, '取消'),
              !loading ? h('button', { type: 'button', className: 'gz-btn soft', onClick: reanalyze, disabled: busy || !String(fields.title || '').trim() }, analyzing ? h(Spinner, { size: 13 }) : h(Ico, { name: 'sparkles', size: 13 }), analyzing ? '拆解中…' : editing ? '重新拆解' : '再拆一次') : null,
              h('button', { type: 'submit', className: 'gz-btn primary', disabled: busy || !String(fields.title || '').trim() }, saving ? h(Spinner, { size: 14 }) : h(Ico, { name: 'check', size: 14 }), saving ? '保存中…' : '保存特征')
            )
          )
        )
      )
    ),
    confirmDelete
      ? h(ConfirmDialog, {
          title: '删除这条爆款特征？',
          message: '删除后，成稿时不能再选中它。已经生成的稿件不会受影响。',
          confirmLabel: '确认删除',
          tone: 'danger',
          busy: deleting,
          onCancel: () => setConfirmDelete(false),
          onConfirm: doDelete
        })
      : null
  )
}

function FeatureCard(props) {
  const { feature, onEdit, onRequestDelete } = props
  const ui = platformUi(feature.platform)
  const tags = Array.isArray(feature.tags) ? feature.tags : []
  const useCount = Number(feature.useCount) || 0
  const source = feature.source || feature.account || ''
  return h(
    'article',
    { className: 'gz-feature-card' },
    h(
      'div',
      { className: 'gz-feature-top' },
      h(
        'span',
        { className: 'gz-feature-platform' },
        h('i', { className: 'gz-dot gz-dot-' + ui.tone }),
        ui.name,
        source ? h('span', { className: 'gz-feature-source' }, ' · ' + source) : null
      ),
      h('span', { className: 'gz-feature-uses' }, useCount > 0 ? '已用于成稿 ' + useCount + ' 次' : '尚未用于成稿')
    ),
    h('h3', { className: 'gz-feature-title' }, feature.title || '未命名选题'),
    h(
      'div',
      { className: 'gz-feature-traits' },
      h('span', { className: 'gz-feature-trait' }, h('em', null, '钩'), feature.hook || '—'),
      h('span', { className: 'gz-feature-trait' }, h('em', null, '情'), feature.emotion || '—'),
      h('span', { className: 'gz-feature-trait' }, h('em', null, '构'), feature.structure || '—')
    ),
    feature.transferable ? h('p', { className: 'gz-feature-transfer' }, h('span', null, '可迁移 '), feature.transferable) : null,
    feature.opening ? h('p', { className: 'gz-feature-opening' }, h('span', null, '开头 '), feature.opening) : null,
    tags.length ? h('div', { className: 'gz-feature-tags' }, tags.map((tag) => h('span', { key: tag, className: 'gz-tag' }, tag))) : null,
    h(
      'div',
      { className: 'gz-feature-foot' },
      h('span', { className: 'gz-feature-time' }, fmtDraftTime(feature.updatedAt || feature.createdAt)),
      h(
        'div',
        { className: 'gz-feature-actions' },
        feature.sourceUrl ? h('a', { className: 'gz-origin-link', href: feature.sourceUrl, target: '_blank', rel: 'noopener noreferrer', onClick: (e) => e.stopPropagation() }, '原文', h(Ico, { name: 'external', size: 11.5 })) : null,
        h('button', { type: 'button', className: 'gz-icon-btn gz-icon-btn-sm', onClick: () => onEdit(feature), title: '编辑这条特征', 'aria-label': '编辑爆款特征：' + (feature.title || '') }, h(Ico, { name: 'pen', size: 14 })),
        h('button', { type: 'button', className: 'gz-icon-btn gz-icon-btn-sm gz-icon-btn-danger', onClick: () => onRequestDelete(feature), title: '删除这条特征', 'aria-label': '删除爆款特征：' + (feature.title || '') }, h(Ico, { name: 'trash', size: 14 }))
      )
    )
  )
}

function FeaturesView(props) {
  const { features, loading, error, onReload, onEdit, onCreate, onDeleted, onToast, onGoDaily } = props
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [opError, setOpError] = useState('')

  const remove = async () => {
    if (!pendingDelete || deleting) return
    setDeleting(true)
    setOpError('')
    try {
      const data = await apiFetch('/features', { method: 'POST', body: JSON.stringify({ action: 'delete', id: pendingDelete.id }) })
      setPendingDelete(null)
      onDeleted(data.features || [])
      onToast?.('这条爆款特征已删除', 'ok')
    } catch (err) {
      setOpError(err.message || '删除失败，请稍后再试。')
      setPendingDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  return h(
    'div',
    { className: 'gz-view gz-view-features' },
    h(
      'div',
      { className: 'gz-feat-head' },
      h(
        'div',
        { className: 'gz-feat-headcopy' },
        h(Kicker, null, 'FEATURE ATLAS · 爆款特征库'),
        h('h1', { className: 'gz-feat-title' }, '拆开爆款，', h('span', { className: 'gz-serif-accent' }, '偷师'), '它的写法。'),
        h('p', { className: 'gz-feat-sub' }, '把每篇爆款的标题钩子、情绪开关、结构和可迁移套路记下来。成稿时最多勾 3 条，AI 只学方法，不照抄原题。')
      ),
      h(
        'div',
        { className: 'gz-feat-head-actions' },
        h('span', { className: 'gz-feat-stat' }, h('strong', null, String(features?.length || 0)), ' 条特征'),
        h('button', { type: 'button', className: 'gz-btn soft', onClick: onGoDaily }, h(Ico, { name: 'radar', size: 14 }), '去热榜拆一篇'),
        h('button', { type: 'button', className: 'gz-btn primary', onClick: onCreate }, h(Ico, { name: 'plus', size: 14 }), '手动记录')
      )
    ),
    opError ? h(Notice, { tone: 'error', icon: 'alert' }, opError) : null,
    loading && !features?.length
      ? h('div', { className: 'gz-feat-skeleton' }, h(PanelSkeleton, { rows: 4 }), h(PanelSkeleton, { rows: 4 }))
      : error && !features?.length
        ? h(EmptyState, { icon: 'alert', title: '爆款特征库暂时打不开', description: error, className: 'gz-empty-big' }, h('button', { type: 'button', className: 'gz-btn primary', onClick: onReload }, h(Ico, { name: 'refresh', size: 14 }), '重新读取'))
        : features?.length
          ? h('div', { className: 'gz-feature-grid' }, features.map((feature) => h(FeatureCard, { key: feature.id, feature, onEdit, onRequestDelete: setPendingDelete })))
          : h(
              EmptyState,
              { icon: 'sparkles', title: '还没有记录爆款特征', description: '去每日热榜，点任意一篇的「拆特征」，AI 会把它拆成标题钩子、情绪开关、结构和可迁移套路。你也可以手动记下一招。', className: 'gz-empty-big' },
              h('button', { type: 'button', className: 'gz-btn primary', onClick: onGoDaily }, h(Ico, { name: 'radar', size: 15 }), '去热榜拆一篇'),
              h('button', { type: 'button', className: 'gz-btn ghost', onClick: onCreate }, h(Ico, { name: 'plus', size: 14 }), '手动记录特征')
            ),
    error && features?.length ? h(Notice, { tone: 'error', icon: 'alert' }, '刷新特征库失败：' + error, h('button', { type: 'button', className: 'gz-btn soft small', onClick: onReload }, '重试')) : null,
    h(
      'p',
      { className: 'gz-source-note' },
      h(Ico, { name: 'info', size: 12 }),
      '特征保存在本机 ~/.dsh/gzh-radar/features.json；成稿时最多引用 3 条，只作为写作方法参考，不复制原文表达。'
    ),
    pendingDelete
      ? h(ConfirmDialog, {
          title: '删除这条爆款特征？',
          message: '「' + (pendingDelete.title || '未命名选题') + '」删除后不能在成稿时选中。已生成的稿件不会受影响。',
          confirmLabel: '确认删除',
          tone: 'danger',
          busy: deleting,
          onCancel: () => setPendingDelete(null),
          onConfirm: remove
        })
      : null
  )
}
