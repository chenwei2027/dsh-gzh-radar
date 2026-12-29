// 全媒雷达 · 弹窗与 Markdown 阅读（成稿弹窗 / 资源编辑 / 稿件阅读 / 确认框）

const STYLE_PALETTE = ['#ff7a59', '#eab95d', '#63d7b0', '#6eb8dd', '#e98d91', '#a59af0', '#d09a66', '#8ccf7e']

// 嵌套弹窗（阅读器 + 删除确认）共用一把锁：计数归零时才恢复页面滚动
let bodyLockCount = 0
let bodyLockPrevious = ''
function useBodyLock() {
  useEffect(() => {
    if (bodyLockCount === 0) {
      bodyLockPrevious = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    bodyLockCount += 1
    return () => {
      bodyLockCount = Math.max(0, bodyLockCount - 1)
      if (bodyLockCount === 0) document.body.style.overflow = bodyLockPrevious
    }
  }, [])
}

function renderInline(text, prefix) {
  const value = String(text == null ? '' : text)
  const pattern = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\n]+\*|\[[^\]\n]+\]\([^)\s]+\))/g
  const out = []
  let last = 0
  let match
  let idx = 0
  while ((match = pattern.exec(value))) {
    if (match.index > last) out.push(value.slice(last, match.index))
    const token = match[0]
    const key = (prefix || 'in') + '-' + (idx++)
    if (token.startsWith('**')) {
      out.push(h('strong', { key }, token.slice(2, -2)))
    } else if (token.startsWith('`')) {
      out.push(h('code', { key }, token.slice(1, -1)))
    } else if (token.startsWith('[')) {
      const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (link && /^https?:\/\//i.test(link[2])) {
        out.push(h('a', { key, href: link[2], target: '_blank', rel: 'noopener noreferrer' }, link[1]))
      } else {
        out.push(token)
      }
    } else {
      out.push(h('em', { key }, token.slice(1, -1)))
    }
    last = match.index + token.length
  }
  if (last < value.length) out.push(value.slice(last))
  return out
}

function MarkdownView(props) {
  const { content, className = '' } = props || {}
  const source = String(content || '').replace(/\r\n?/g, '\n')
  const lines = source.split('\n')
  const blocks = []
  const special = /^(#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+|(-{3,}|\*{3,}|_{3,})$)/
  let i = 0
  let key = 0
  while (i < lines.length) {
    const raw = lines[i]
    const trimmed = raw.trim()
    if (!trimmed) { i++; continue }
    const heading = trimmed.match(/^(#{1,6})\s+(.+)$/)
    if (heading) {
      const level = Math.min(heading[1].length, 4)
      blocks.push(h('h' + level, { key: key++, className: 'gz-md-h' + level }, ...renderInline(heading[2], 'h' + key)))
      i++
      continue
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(h('hr', { key: key++ }))
      i++
      continue
    }
    if (/^>\s?/.test(trimmed)) {
      const quoteLines = []
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i++
      }
      blocks.push(
        h(
          'blockquote',
          { key: key++ },
          quoteLines.filter(Boolean).map((line, j) => h('p', { key: j }, ...renderInline(line, 'q' + key + '-' + j)))
        )
      )
      continue
    }
    if (/^\s*[-*+]\s+/.test(raw)) {
      const items = []
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, ''))
        i++
      }
      blocks.push(h('ul', { key: key++ }, items.map((line, j) => h('li', { key: j }, ...renderInline(line, 'ul' + key + '-' + j)))))
      continue
    }
    if (/^\s*\d+[.)]\s+/.test(raw)) {
      const items = []
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''))
        i++
      }
      blocks.push(h('ol', { key: key++ }, items.map((line, j) => h('li', { key: j }, ...renderInline(line, 'ol' + key + '-' + j)))))
      continue
    }
    const para = []
    while (i < lines.length && lines[i].trim() && !special.test(lines[i].trim())) {
      para.push(lines[i].trim())
      i++
    }
    const children = []
    para.forEach((line, j) => {
      if (j > 0) children.push(h('br', { key: 'br' + j }))
      children.push(...renderInline(line, 'p' + key + '-' + j))
    })
    blocks.push(h('p', { key: key++ }, ...children))
  }
  return h('div', { className: 'gz-md ' + className }, blocks)
}

function ConfirmDialog(props) {
  const { title, message, confirmLabel = '确认', tone = 'danger', busy = false, onCancel, onConfirm } = props
  useBodyLock()
  useEscape(() => { if (!busy) onCancel() }, !busy)
  return h(
    'div',
    {
      className: 'gz-overlay gz-overlay-confirm',
      role: 'presentation',
      onMouseDown: (event) => { if (event.target === event.currentTarget && !busy) onCancel() }
    },
    h(
      'div',
      { className: 'gz-confirm', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'gzh-confirm-title' },
      h('span', { className: 'gz-confirm-icon ' + (tone === 'danger' ? 'is-danger' : '') }, h(Ico, { name: tone === 'danger' ? 'trash' : 'info', size: 19 })),
      h('h3', { id: 'gzh-confirm-title', className: 'gz-confirm-title' }, title),
      h('p', { className: 'gz-confirm-msg' }, message),
      h(
        'div',
        { className: 'gz-confirm-actions' },
        h('button', { type: 'button', className: 'gz-btn ghost', onClick: onCancel, disabled: busy }, '取消'),
        h('button', { type: 'button', className: cx('gz-btn', tone === 'danger' ? 'danger' : 'primary'), onClick: onConfirm, disabled: busy }, busy ? '处理中…' : confirmLabel)
      )
    )
  )
}

function ResourceEditor(props) {
  const { kind, item, onClose, onSave } = props
  const isStyle = kind === 'style'
  const [name, setName] = useState(item?.name || '')
  const [tagline, setTagline] = useState(item?.tagline || '')
  const [description, setDescription] = useState(item?.description || '')
  const [prompt, setPrompt] = useState(item?.prompt || '')
  const [color, setColor] = useState(item?.color || STYLE_PALETTE[0])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  useBodyLock()
  useEscape(() => { if (!saving) onClose() }, !saving)

  const palette = Array.from(new Set([color, ...STYLE_PALETTE]))

  const submit = async (event) => {
    event.preventDefault()
    if (saving) return
    const trimmedName = name.trim()
    if (!trimmedName) { setError(isStyle ? '给这张风格卡片起个名字吧。' : '给这个技能起个名字吧。'); return }
    if (!prompt.trim()) { setError('提示词不能为空，它是 AI 写稿时真正读取的指令。'); return }
    setSaving(true)
    setError('')
    try {
      const payload = { ...(item?.id ? { id: item.id } : {}), name: trimmedName, description: description.trim(), prompt: prompt.trim() }
      if (isStyle) {
        payload.tagline = tagline.trim()
        payload.color = color
        if (item?.glyph) payload.glyph = item.glyph
      }
      await onSave({ kind, item: payload })
    } catch (err) {
      setError(err.message || '保存失败，请稍后再试。')
    } finally {
      setSaving(false)
    }
  }

  return h(
    'div',
    { className: 'gz-overlay', role: 'presentation', onMouseDown: (event) => { if (event.target === event.currentTarget && !saving) onClose() } },
    h(
      'div',
      { className: 'gz-modal gz-modal-resource', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'gzh-resource-title' },
      h(
        'header',
        { className: 'gz-modal-head' },
        h(
          'div',
          { className: 'gz-modal-headcopy' },
          h(Kicker, null, isStyle ? 'STYLE CARD · 风格卡片' : 'WRITING SKILL · 写作技能'),
          h('h2', { id: 'gzh-resource-title', className: 'gz-modal-title' }, item ? '编辑' + (isStyle ? '风格卡片' : '写作技能') : '新建' + (isStyle ? '风格卡片' : '写作技能')),
          h('p', { className: 'gz-modal-sub' }, isStyle ? '把一种写法说清楚：它的语气、节奏、结构，以及它不做什么。' : '把一个小动作写好：什么时候用、怎么用、做到什么标准。')
        ),
        h('button', { type: 'button', className: 'gz-icon-btn gz-modal-close', onClick: onClose, disabled: saving, 'aria-label': '关闭' }, h(Ico, { name: 'close', size: 18 }))
      ),
      h(
        'form',
        { className: 'gz-resource-form', onSubmit: submit },
        h(
          'div',
          { className: 'gz-modal-body gz-resource-body' },
          h(
            'label',
            { className: 'gz-field' },
            h('span', { className: 'gz-field-label' }, '名称', h('em', null, '必填')),
            h('input', { className: 'gz-text-input', type: 'text', value: name, onChange: (e) => setName(e.target.value), placeholder: isStyle ? '例如：刀锋观点' : '例如：黄金开头', maxLength: 40, autoFocus: true })
          ),
          isStyle
            ? h(
                React.Fragment,
                null,
                h(
                  'label',
                  { className: 'gz-field' },
                  h('span', { className: 'gz-field-label' }, '一句话定位', h('em', null, '选填')),
                  h('input', { className: 'gz-text-input', type: 'text', value: tagline, onChange: (e) => setTagline(e.target.value), placeholder: '例如：观点鲜明，开头见血，句句有落点', maxLength: 60 })
                ),
                h(
                  'label',
                  { className: 'gz-field' },
                  h('span', { className: 'gz-field-label' }, '简介', h('em', null, '选填')),
                  h('textarea', { className: 'gz-textarea', rows: 2, value: description, onChange: (e) => setDescription(e.target.value), placeholder: '这张卡片适合写什么、写出来是什么感觉？', maxLength: 200 })
                ),
                h(
                  'div',
                  { className: 'gz-field' },
                  h('span', { className: 'gz-field-label' }, '主题色'),
                  h(
                    'div',
                    { className: 'gz-swatches' },
                    palette.map((c) =>
                      h('button', { key: c, type: 'button', className: cx('gz-swatch', color === c && 'is-active'), style: { background: c }, onClick: () => setColor(c), 'aria-label': '主题色 ' + c, 'aria-pressed': color === c, title: c })
                    ),
                    h('span', { className: 'gz-swatch-value' }, color)
                  )
                )
              )
            : h(
                'label',
                { className: 'gz-field' },
                h('span', { className: 'gz-field-label' }, '说明', h('em', null, '选填')),
                h('textarea', { className: 'gz-textarea', rows: 2, value: description, onChange: (e) => setDescription(e.target.value), placeholder: '这个技能解决什么问题？什么时候该勾选它？', maxLength: 200 })
              ),
          h(
            'label',
            { className: 'gz-field' },
            h('span', { className: 'gz-field-label' }, '提示词', h('em', null, '必填')),
            h('textarea', {
              className: 'gz-textarea gz-textarea-prompt',
              rows: isStyle ? 7 : 6,
              value: prompt,
              onChange: (e) => setPrompt(e.target.value),
              placeholder: isStyle ? '描述这种风格怎么开头、怎么推进、用什么语气、避免什么。' : '写清楚 AI 应该执行的动作和完成标准。',
              maxLength: 3000
            }),
            h('span', { className: 'gz-field-hint' }, '这段文字会在成稿时直接交给 AI 读取。写具体动作，比写“写得好看”更有用。', h('b', null, ' ' + (prompt || '').length + ' / 3000'))
          ),
          error ? h(Notice, { tone: 'error', icon: 'alert', className: 'gz-field-error' }, error) : null
        ),
        h(
          'footer',
          { className: 'gz-modal-footer' },
          h('span', { className: 'gz-modal-foot-hint' }, '保存后立即生效'),
          h(
            'div',
            { className: 'gz-modal-actions' },
            h('button', { type: 'button', className: 'gz-btn ghost', onClick: onClose, disabled: saving }, '取消'),
            h('button', { type: 'submit', className: 'gz-btn primary', disabled: saving }, saving ? h(Spinner, { size: 14 }) : h(Ico, { name: 'check', size: 15 }), saving ? '保存中…' : '保存')
          )
        )
      )
    )
  )
}

function GeneratorModal(props) {
  const {
    item, library, libraryLoading, libraryError, onClose, onGenerated, onReloadLibrary, onGoLibrary,
    features, featuresLoading, featuresError, onReloadFeatures, onGoFeatures
  } = props
  const [detail, setDetail] = useState({ loading: false, data: null, error: '' })
  const [showSource, setShowSource] = useState(false)
  const [mode, setMode] = useState('original')
  const modeTouchedRef = useRef(false)
  const [styleId, setStyleId] = useState('')
  const [skillIds, setSkillIds] = useState([])
  const skillsInitRef = useRef(false)
  const [featureIds, setFeatureIds] = useState([])
  const [extra, setExtra] = useState('')
  const [gen, setGen] = useState({ loading: false, error: '', elapsed: 0, msgIndex: 0 })
  useBodyLock()
  useEscape(() => { if (!gen.loading) onClose() }, true)

  const tryWechat = looksWechat(item.url)
  const rewriteReady = !!(detail.data && detail.data.content && detail.data.fetchable !== false)

  useEffect(() => {
    let alive = true
    if (!tryWechat) {
      setDetail({ loading: false, data: null, error: '' })
      return undefined
    }
    setDetail({ loading: true, data: null, error: '' })
    apiFetch('/article?url=' + encodeURIComponent(item.url))
      .then((data) => {
        if (!alive) return
        if (data.fetchable && data.content) {
          setDetail({ loading: false, data, error: '' })
          if (!modeTouchedRef.current) setMode('rewrite')
        } else {
          setDetail({ loading: false, data: null, error: data.reason || '这篇原文暂时读取不到全文。' })
          if (!modeTouchedRef.current) setMode('original')
        }
      })
      .catch((err) => {
        if (!alive) return
        setDetail({ loading: false, data: null, error: err.message || '读取原文失败。' })
        if (!modeTouchedRef.current) setMode('original')
      })
    return () => { alive = false }
  }, [item.url, tryWechat])

  useEffect(() => {
    if (!library || !Array.isArray(library.styles) || !library.styles.length) return
    if (library.styles.some((style) => style.id === styleId)) return
    const preferred = library.styles.find((style) => style.id === 'style-blade') || library.styles[0]
    setStyleId(preferred.id)
  }, [library, styleId])

  useEffect(() => {
    if (skillsInitRef.current || !library || !Array.isArray(library.skills) || !library.skills.length) return
    skillsInitRef.current = true
    const preferred = ['skill-golden-open', 'skill-golden-lines', 'skill-engagement'].filter((id) => library.skills.some((skill) => skill.id === id))
    if (preferred.length) setSkillIds(preferred)
  }, [library])

  useEffect(() => {
    if (!gen.loading) return undefined
    const startedAt = Date.now()
    const tick = setInterval(() => {
      const seconds = Math.floor((Date.now() - startedAt) / 1000)
      setGen((prev) => prev.loading ? { ...prev, elapsed: seconds, msgIndex: Math.min(GEN_MSGS.length - 1, Math.floor(seconds / 9)) } : prev)
    }, 500)
    return () => clearInterval(tick)
  }, [gen.loading])

  const chooseMode = (next) => {
    if (gen.loading) return
    if (next === 'rewrite' && !rewriteReady) return
    modeTouchedRef.current = true
    setMode(next)
  }

  const toggleSkill = (id) => {
    if (gen.loading) return
    setSkillIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])
  }

  const toggleFeature = (id) => {
    if (gen.loading) return
    setFeatureIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= 3) return prev
      return [...prev, id]
    })
  }

  const startGenerate = async () => {
    if (gen.loading) return
    if (mode === 'rewrite' && !rewriteReady) {
      setGen((prev) => ({ ...prev, error: '原文还没有读取成功，请改选「同题原创」再试。' }))
      return
    }
    if (!styleId) {
      setGen((prev) => ({ ...prev, error: '请先选择一张风格卡片。' }))
      return
    }
    setGen({ loading: true, error: '', elapsed: 0, msgIndex: 0 })
    try {
      const payload = {
        mode,
        styleId,
        skillIds,
        featureIds,
        extra: extra.trim(),
        article: {
          title: item.title || '',
          url: item.url || '',
          platform: item.platform || '',
          source: item.source || '',
          account: detail.data?.account || item.account || '',
          publishTime: detail.data?.publishTime || item.time || '',
          summary: item.summary || '',
          content: mode === 'rewrite' ? (detail.data?.content || '') : ''
        }
      }
      const data = await apiFetch('/generate', { method: 'POST', body: JSON.stringify(payload) })
      if (!data || !data.draft) throw new Error('服务端没有返回稿件，请再试一次。')
      onGenerated(data.draft)
    } catch (err) {
      setGen({ loading: false, error: err.message || '生成失败，请稍后再试。', elapsed: 0, msgIndex: 0 })
    }
  }

  const elapsedText = pad2(Math.floor(gen.elapsed / 60)) + ':' + pad2(gen.elapsed % 60)
  const styles = library?.styles || []
  const skills = library?.skills || []
  const allFeatures = Array.isArray(features) ? features : []
  const currentStyle = styles.find((style) => style.id === styleId) || null

  return h(
    'div',
    { className: 'gz-overlay', role: 'presentation', onMouseDown: (event) => { if (event.target === event.currentTarget && !gen.loading) onClose() } },
    h(
      'div',
      { className: 'gz-modal gz-modal-generator', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'gzh-gen-title', 'aria-busy': gen.loading },
      h(
        'header',
        { className: 'gz-modal-head gz-gen-head' },
        h(
          'div',
          { className: 'gz-modal-headcopy' },
          h(Kicker, null, 'AI WRITING DESK · 一键成稿'),
          h('h2', { id: 'gzh-gen-title', className: 'gz-modal-title' }, '把这篇爆款，写成你的稿子。'),
          h('p', { className: 'gz-modal-source', title: item.title }, '「' + (item.title || '未命名选题') + '」')
        ),
        h('button', { type: 'button', className: 'gz-icon-btn gz-modal-close', onClick: onClose, disabled: gen.loading, 'aria-label': '关闭成稿弹窗' }, h(Ico, { name: 'close', size: 18 }))
      ),
      gen.loading
        ? h(
            'div',
            { className: 'gz-gen-progress', role: 'status' },
            h(Spinner, { size: 16 }),
            h('div', { className: 'gz-gen-progress-copy' }, h('strong', null, GEN_MSGS[gen.msgIndex] || GEN_MSGS[0]), h('span', null, '已用时 ' + elapsedText + ' · 正在成稿，请先不要关闭窗口')),
            h('div', { className: 'gz-gen-progress-bar' }, h('span', null))
          )
        : null,
      h(
        'div',
        { className: 'gz-modal-body gz-gen-body' },
        h(
          'div',
          { className: 'gz-source-card' },
          h(
            'div',
            { className: 'gz-source-top' },
            h('span', { className: 'gz-source-platform' }, h(Ico, { name: platformIcon(item.platform), size: 13 }), platformText(item.platform)),
            h(
              'span',
              { className: 'gz-source-read' },
              detail.loading
                ? h(React.Fragment, null, h(Spinner, { size: 12 }), ' 正在读取原文…')
                : rewriteReady
                  ? h(React.Fragment, null, h('i', { className: 'gz-dot gz-dot-ready' }), ' 已读取原文 ' + detail.data.wordCount + ' 字')
                  : h(React.Fragment, null, h('i', { className: 'gz-dot gz-dot-dim' }), ' 暂无原文全文')
            )
          ),
          h('p', { className: 'gz-source-title' }, item.title || '未命名选题'),
          h(
            'div',
            { className: 'gz-source-meta' },
            detail.data?.account ? h('span', null, '公众号 · ' + detail.data.account) : item.account ? h('span', null, item.account) : null,
            detail.data?.publishTime ? h('span', null, detail.data.publishTime) : item.time ? h('span', null, item.time) : null,
            item.source && item.platform !== 'wechat' ? h('span', null, item.source) : null,
            item.url ? h('a', { className: 'gz-origin-link', href: item.url, target: '_blank', rel: 'noopener noreferrer' }, '打开原文', h(Ico, { name: 'external', size: 11.5 })) : null
          ),
          detail.error && !rewriteReady ? h('div', { className: 'gz-source-fail' }, h(Ico, { name: 'alert', size: 13 }), detail.error + ' 仍可使用「同题原创」。') : null,
          rewriteReady
            ? h(
                React.Fragment,
                null,
                h(
                  'button',
                  { type: 'button', className: 'gz-source-toggle', onClick: () => setShowSource((v) => !v), 'aria-expanded': showSource },
                  showSource ? '收起原文节选' : '查看原文节选',
                  h(Ico, { name: 'chevronDown', size: 13, className: showSource ? 'gz-rot-180' : '' })
                ),
                showSource ? h('div', { className: 'gz-source-excerpt' }, detail.data.content) : null
              )
            : null
        ),
        h(
          'section',
          { className: 'gz-form-section' },
          h(
            'div',
            { className: 'gz-form-label-row' },
            h('span', { className: 'gz-step-no' }, '01'),
            h('h3', { className: 'gz-form-label' }, '创作方式'),
            h('span', { className: 'gz-form-hint' }, '这次是改写，还是只借题发挥？')
          ),
          h(
            'div',
            { className: 'gz-mode-grid', role: 'group', 'aria-label': '创作方式' },
            h(
              'button',
              {
                type: 'button',
                className: cx('gz-mode-card', mode === 'rewrite' && 'is-active', !rewriteReady && 'is-disabled'),
                onClick: () => chooseMode('rewrite'),
                disabled: !rewriteReady || gen.loading,
                'aria-pressed': mode === 'rewrite'
              },
              h('span', { className: 'gz-mode-radio' }, mode === 'rewrite' ? h('i', null) : null),
              h('span', { className: 'gz-mode-icon' }, detail.loading ? h(Spinner, { size: 16 }) : h(Ico, { name: 'refresh', size: 17 })),
              h(
                'span',
                { className: 'gz-mode-copy' },
                h('strong', null, '原文再创作'),
                h('span', null, '保留原文的事实与信息，用所选风格重新表达，不照抄句子。'),
                h('em', null, detail.loading ? '正在读取原文…' : rewriteReady ? '已就绪 · 可基于 ' + detail.data.wordCount + ' 字原文重写' : '未读取到全文，暂不可用')
              )
            ),
            h(
              'button',
              {
                type: 'button',
                className: cx('gz-mode-card', mode === 'original' && 'is-active'),
                onClick: () => chooseMode('original'),
                disabled: gen.loading,
                'aria-pressed': mode === 'original'
              },
              h('span', { className: 'gz-mode-radio' }, mode === 'original' ? h('i', null) : null),
              h('span', { className: 'gz-mode-icon' }, h(Ico, { name: 'pen', size: 17 })),
              h(
                'span',
                { className: 'gz-mode-copy' },
                h('strong', null, '同题原创'),
                h('span', null, '不依赖原文，按所选风格与爆款特征独立成稿；没有全文的选题也能用。'),
                h('em', null, '无需原文 · 更适合没有全文的选题')
              )
            )
          )
        ),
        h(
          'section',
          { className: 'gz-form-section' },
          h(
            'div',
            { className: 'gz-form-label-row' },
            h('span', { className: 'gz-step-no' }, '02'),
            h('h3', { className: 'gz-form-label' }, '风格卡片'),
            h('span', { className: 'gz-form-hint' }, '选一张，决定这篇文章的气质')
          ),
          libraryLoading && !library
            ? h('div', { className: 'gz-form-loading' }, h(Spinner, { size: 14 }), '正在读取本地风格卡片…')
            : libraryError && !library
              ? h(Notice, { tone: 'error', icon: 'alert' }, '风格卡片读取失败：' + libraryError, h('button', { type: 'button', className: 'gz-btn soft small', onClick: onReloadLibrary }, '重试'))
              : styles.length === 0
                ? h(Notice, { tone: 'warning', icon: 'info' }, '资源库里还没有风格卡片。先新建一张，再来成稿。', h('button', { type: 'button', className: 'gz-btn soft small', onClick: onGoLibrary }, '去创作资源'))
                : h(
                    'div',
                    { className: 'gz-style-picker', role: 'group', 'aria-label': '选择风格卡片' },
                    styles.map((style) =>
                      h(
                        'button',
                        {
                          key: style.id,
                          type: 'button',
                          className: cx('gz-style-option', styleId === style.id && 'is-active'),
                          style: { '--style-color': style.color || '#ff7a59' },
                          onClick: () => { if (!gen.loading) setStyleId(style.id) },
                          disabled: gen.loading,
                          'aria-pressed': styleId === style.id,
                          title: style.description || style.tagline || style.name
                        },
                        h('span', { className: 'gz-style-option-glyph' }, style.glyph || (style.name || '风').slice(0, 1)),
                        h('span', { className: 'gz-style-option-copy' }, h('strong', null, style.name || '未命名风格'), h('span', null, style.tagline || style.description || ' ')),
                        h('span', { className: 'gz-style-option-check' }, styleId === style.id ? h(Ico, { name: 'check', size: 12 }) : null)
                      )
                    )
                  )
        ),
        h(
          'section',
          { className: 'gz-form-section' },
          h(
            'div',
            { className: 'gz-form-label-row' },
            h('span', { className: 'gz-step-no' }, '03'),
            h('h3', { className: 'gz-form-label' }, '叠加技能'),
            h('span', { className: 'gz-form-hint' }, '可多选，像给稿子加几道工序')
          ),
          skills.length
            ? h(
                'div',
                { className: 'gz-skill-toggles', role: 'group', 'aria-label': '选择叠加技能' },
                skills.map((skill) =>
                  h(
                    'button',
                    {
                      key: skill.id,
                      type: 'button',
                      className: cx('gz-skill-toggle', skillIds.includes(skill.id) && 'is-active'),
                      onClick: () => toggleSkill(skill.id),
                      disabled: gen.loading,
                      'aria-pressed': skillIds.includes(skill.id),
                      title: skill.description || skill.prompt || ''
                    },
                    h('span', { className: 'gz-skill-check' }, skillIds.includes(skill.id) ? h(Ico, { name: 'check', size: 11 }) : null),
                    skill.name || '未命名技能'
                  )
                )
              )
            : h('p', { className: 'gz-form-empty' }, '还没有技能可用。可以去「创作资源」新建，或这次先不加技能。')
        ),
        h(
          'section',
          { className: 'gz-form-section' },
          h(
            'div',
            { className: 'gz-form-label-row' },
            h('span', { className: 'gz-step-no' }, '04'),
            h('h3', { className: 'gz-form-label' }, '爆款特征'),
            h('span', { className: 'gz-form-hint' }, featureIds.length + ' / 3 · 选填，只学方法不照抄原题')
          ),
          featuresLoading && !allFeatures.length
            ? h('div', { className: 'gz-form-loading' }, h(Spinner, { size: 14 }), '正在读取爆款特征库…')
            : featuresError && !allFeatures.length
              ? h(Notice, { tone: 'error', icon: 'alert' }, '爆款特征读取失败：' + featuresError, h('button', { type: 'button', className: 'gz-btn soft small', onClick: onReloadFeatures }, '重试'))
              : allFeatures.length === 0
                ? h(Notice, { tone: 'info', icon: 'info' }, '还没有沉淀爆款特征。先到「爆款特征」分析一篇，再回来带进稿子里。', h('button', { type: 'button', className: 'gz-btn soft small', onClick: onGoFeatures }, '去爆款特征'))
                : h(
                    'div',
                    { className: 'gz-feature-picker' },
                    h(
                      'div',
                      { className: 'gz-feature-picker-head' },
                      h('span', null, '用已经验证过的钩子、情绪与结构，给这篇稿子一点确定性'),
                      h('button', { type: 'button', className: 'gz-feature-manage', onClick: onGoFeatures, disabled: gen.loading }, '管理特征库', h(Ico, { name: 'external', size: 11 }))
                    ),
                    h(
                      'div',
                      { className: 'gz-feature-toggles', role: 'group', 'aria-label': '选择爆款特征' },
                      allFeatures.map((feature) => {
                        const active = featureIds.includes(feature.id)
                        const full = !active && featureIds.length >= 3
                        return h(
                          'button',
                          {
                            key: feature.id,
                            type: 'button',
                            className: cx('gz-feature-toggle', active && 'is-active'),
                            onClick: () => toggleFeature(feature.id),
                            disabled: gen.loading || full,
                            'aria-pressed': active,
                            title: full ? '最多引用 3 条特征' : (feature.transferable || feature.hook || feature.title || '')
                          },
                          h(
                            'span',
                            { className: 'gz-feature-toggle-top' },
                            h('span', { className: 'gz-feature-toggle-check' }, active ? h(Ico, { name: 'check', size: 11 }) : null),
                            h('strong', null, feature.title || '未命名特征'),
                            h('em', null, platformUi(feature.platform).short)
                          ),
                          feature.hook ? h('span', { className: 'gz-feature-toggle-hook' }, feature.hook) : null,
                          (feature.tags && feature.tags.length)
                            ? h('span', { className: 'gz-feature-toggle-tags' }, feature.tags.slice(0, 4).map((tag) => h('i', { key: tag }, '#' + tag)))
                            : null
                        )
                      })
                    )
                  )
        ),
        h(
          'section',
          { className: 'gz-form-section gz-form-section-last' },
          h(
            'div',
            { className: 'gz-form-label-row' },
            h('span', { className: 'gz-step-no' }, '05'),
            h('h3', { className: 'gz-form-label' }, '补充要求'),
            h('span', { className: 'gz-form-hint' }, '选填')
          ),
          h(
            'label',
            { className: 'gz-extra-wrap' },
            h('textarea', {
              className: 'gz-textarea gz-extra-input',
              rows: 2,
              value: extra,
              onChange: (e) => setExtra(e.target.value),
              placeholder: '想让文章更锋利？点名一个角度、读者对象或不要碰的禁忌，例如：写给刚工作三年的产品经理，少讲道理，多讲一个真实场景。',
              maxLength: 300,
              disabled: gen.loading
            }),
            h('span', { className: 'gz-extra-count' }, extra.length + ' / 300')
          )
        )
      ),
      gen.error
        ? h('div', { className: 'gz-modal-error' }, h(Notice, { tone: 'error', icon: 'alert' }, gen.error))
        : null,
      h(
        'footer',
        { className: 'gz-modal-footer gz-gen-footer' },
        h(
          'div',
          { className: 'gz-gen-foot-hint' },
          gen.loading
            ? '正在调用 AI 成稿 · 已用时 ' + elapsedText
            : '约需 30–90 秒 · 生成后自动保存到「我的稿件」' +
              (currentStyle ? ' · 当前风格：' + currentStyle.name : '') +
              (featureIds.length ? ' · 已选特征 ' + featureIds.length + ' 条' : '')
        ),
        h(
          'div',
          { className: 'gz-modal-actions' },
          h('button', { type: 'button', className: 'gz-btn ghost', onClick: onClose, disabled: gen.loading }, '取消'),
          h(
            'button',
            { type: 'button', className: 'gz-btn primary gz-generate-btn', onClick: startGenerate, disabled: gen.loading || !styleId },
            gen.loading ? h(Spinner, { size: 14 }) : h(Ico, { name: 'sparkles', size: 15 }),
            gen.loading ? '正在成稿… ' + elapsedText : '生成稿件'
          )
        )
      )
    )
  )
}

function DraftReader(props) {
  const { draft, onClose, onDeleted, onToast } = props
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [copied, setCopied] = useState(false)
  useBodyLock()
  useEscape(() => { if (!confirming && !deleting) onClose() }, !confirming && !deleting)

  const copy = async () => {
    const ok = await copyPlainText(draft.content || '')
    onToast(ok ? '已复制全文（Markdown）' : '复制失败，请手动选择文本', ok ? 'ok' : 'error')
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    }
  }

  const download = () => {
    const ok = downloadMarkdown(draft.title, draft.content || '')
    onToast(ok ? '已开始下载 Markdown 文件' : '下载失败，可以改用「复制全文」', ok ? 'ok' : 'error')
  }

  const remove = async () => {
    if (deleting) return
    setDeleting(true)
    try {
      const data = await apiFetch('/drafts', { method: 'POST', body: JSON.stringify({ action: 'delete', id: draft.id }) })
      setConfirming(false)
      onDeleted(data.drafts || [])
      onClose()
      onToast('稿件已删除')
    } catch (err) {
      onToast(err.message || '删除失败，请稍后再试。', 'error')
      setDeleting(false)
    }
  }

  const styleColor = draft.style?.color || '#ff7a59'
  const skills = Array.isArray(draft.skills) ? draft.skills : []
  const content = draft.content || ''

  return h(
    'div',
    { className: 'gz-overlay', role: 'presentation', onMouseDown: (event) => { if (event.target === event.currentTarget && !deleting) onClose() } },
    h(
      'div',
      { className: 'gz-modal gz-reader', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'gzh-reader-title', style: { '--style-color': styleColor } },
      h(
        'header',
        { className: 'gz-modal-head gz-reader-head' },
        h(
          'div',
          { className: 'gz-modal-headcopy' },
          h(Kicker, null, 'READER · 成稿阅读'),
          h('h2', { id: 'gzh-reader-title', className: 'gz-modal-title gz-reader-title' }, '你的稿子，写好了。')
        ),
        h(
          'div',
          { className: 'gz-reader-tools' },
          h('button', { type: 'button', className: 'gz-btn soft small', onClick: copy, title: '复制 Markdown 全文' }, h(Ico, { name: copied ? 'check' : 'copy', size: 13 }), copied ? '已复制' : '复制全文'),
          h('button', { type: 'button', className: 'gz-btn soft small', onClick: download, title: '下载为 Markdown 文件' }, h(Ico, { name: 'download', size: 13 }), '导出 .md'),
          h('button', { type: 'button', className: 'gz-btn ghost small gz-btn-danger', onClick: () => setConfirming(true), disabled: deleting, title: '删除这篇稿件' }, h(Ico, { name: 'trash', size: 13 }), '删除'),
          h('button', { type: 'button', className: 'gz-icon-btn gz-modal-close', onClick: onClose, disabled: deleting, 'aria-label': '关闭阅读器' }, h(Ico, { name: 'close', size: 18 }))
        )
      ),
      h(
        'div',
        { className: 'gz-reader-meta' },
        h('span', { className: 'gz-reader-mode' }, h(Ico, { name: draft.mode === 'rewrite' ? 'refresh' : 'pen', size: 12 }), draft.mode === 'rewrite' ? '原文再创作' : '同题原创'),
        h('span', { className: 'gz-reader-chip', style: { color: styleColor } }, h('i', { style: { background: styleColor } }), draft.style?.name || '自定义风格'),
        skills.map((skill) => h('span', { key: skill.id || skill.name, className: 'gz-reader-chip gz-reader-chip-skill' }, skill.name)),
        h('span', { className: 'gz-reader-meta-sep' }),
        h('span', null, (draft.wordCount || 0) + ' 字'),
        h('span', null, fmtDraftTime(draft.createdAt))
      ),
      h(
        'div',
        { className: 'gz-reader-body', tabIndex: 0, 'aria-label': '稿件正文' },
        h(
          'div',
          { className: 'gz-reader-article' },
          draft.sourceTitle || draft.sourceUrl
            ? h(
                'div',
                { className: 'gz-reader-source' },
                h(Ico, { name: 'book', size: 13 }),
                h('span', null, '选题来源：' + (draft.sourceTitle || '来源文章')),
                draft.sourceUrl ? h('a', { href: draft.sourceUrl, target: '_blank', rel: 'noopener noreferrer', className: 'gz-origin-link' }, '查看原文', h(Ico, { name: 'external', size: 11 })) : null
              )
            : null,
          h(MarkdownView, { content }),
          h('div', { className: 'gz-reader-disclaimer' }, h(Ico, { name: 'info', size: 12 }), '本篇由 AI 辅助生成。发布前请核对事实、数据与引用，并确认与原文的改写边界。')
        )
      ),
      h(
        'footer',
        { className: 'gz-reader-footer' },
        h('span', { className: 'gz-reader-saved' }, h(Ico, { name: 'check', size: 13 }), '已保存到「我的稿件」'),
        h('div', { className: 'gz-modal-actions' }, h('button', { type: 'button', className: 'gz-btn ghost', onClick: onClose }, '关闭'))
      )
    ),
    confirming
      ? h(ConfirmDialog, {
          title: '删除这篇稿件？',
          message: '《' + (draft.title || '未命名成稿') + '》及本地 Markdown 文件会被移除，删除后无法恢复。',
          confirmLabel: deleting ? '删除中…' : '删除稿件',
          tone: 'danger',
          busy: deleting,
          onCancel: () => { if (!deleting) setConfirming(false) },
          onConfirm: remove
        })
      : null
  )
}
