// 全媒雷达 · 发布中心（账号连接 → 内容编辑 → 保存草稿 / 停在发布前 / 点击发布 → 发布记录）

const PUBLISH_ACTION_LABELS = {
  prepare: '停在发布前',
  draft: '保存草稿',
  publish: '点击发布'
}

const PUBLISH_STATE_LABELS = {
  running: '处理中',
  prepared: '停在发布前',
  draft_saved: '草稿已保存',
  published: '已发布',
  awaiting_verification: '等待人工确认',
  manual: '需人工处理',
  failed: '失败'
}

const PUBLISH_STATE_TONES = {
  running: 'info',
  prepared: 'info',
  draft_saved: 'ok',
  published: 'ok',
  awaiting_verification: 'warn',
  manual: 'warn',
  failed: 'error'
}

function publishPlatformHint(platform) {
  if (platform === 'wechat') return '标题上限 64 字；正文按纯文本写入编辑器；封面、排版和最终发表确认请在 Edge 窗口里完成。'
  if (platform === 'xhs') return '标题上限 20 字，正文上限 1000 字；图文支持 1–35 张图；「暂存离开」只保存在本机浏览器，不是云端草稿。'
  if (platform === 'douyin') return '标题上限 30 字；视频和封面为必填；验证码、滑块等需要你在 Edge 窗口里手动完成。'
  if (platform === 'channels') return '短标题上限 16 字；上传后需要等视频转码，封面可能需人工确认。'
  return ''
}

function publishStatePill(run) {
  const state = run?.state || 'running'
  const tone = PUBLISH_STATE_TONES[state] || 'info'
  return h('span', { className: 'gz-pub-state gz-pub-state-' + tone }, PUBLISH_STATE_LABELS[state] || state)
}

function PublishCenter(props) {
  const { publish, loading, error, onReload, onUpdate, onToast, drafts } = props
  const view = publish?.data || null
  const [busy, setBusy] = useState('')
  const [accountError, setAccountError] = useState('')
  const [runError, setRunError] = useState('')
  const [lastRun, setLastRun] = useState(null)
  const [platform, setPlatform] = useState('wechat')
  const [kind, setKind] = useState('video')
  const [draftId, setDraftId] = useState('')
  const [fields, setFields] = useState({ title: '', body: '', tags: '', summary: '', author: '', coverPath: '' })
  const [mediaPaths, setMediaPaths] = useState('')
  const [pendingPublish, setPendingPublish] = useState(null)

  const platformMap = useMemo(() => {
    const map = {}
    for (const p of (view?.platforms || [])) map[p.id] = p
    return map
  }, [view])
  const accounts = view?.accounts || []
  const browser = view?.browser || null
  const runs = view?.runs || []
  const waitKey = accounts.some((a) => a.status === 'awaiting_login' && a.windowOpen) ? 'waiting' : ''

  useEffect(() => {
    if (!view && !loading && onReload) onReload()
    // 只在首次没有数据时主动拉一次；之后由账号操作和轮询刷新。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!waitKey) return undefined
    const timer = setInterval(() => {
      if (!busy && !loading) onReload()
    }, 3500)
    return () => clearInterval(timer)
  }, [waitKey, busy, loading, onReload])

  if (loading && !view) {
    return h(
      'div',
      { className: 'gz-view gz-view-publish' },
      h('div', { className: 'gz-pub-loading' }, h(Spinner, { size: 20 }), h('p', null, '正在读取账号与发布记录…'))
    )
  }

  if (!view) {
    return h(
      'div',
      { className: 'gz-view gz-view-publish' },
      h(EmptyState, { icon: 'alert', title: '发布中心暂时打不开', description: error || '请确认插件已重载后再试。', className: 'gz-empty-big' }, h('button', { type: 'button', className: 'gz-btn primary', onClick: onReload }, h(Ico, { name: 'refresh', size: 14 }), '重新读取'))
    )
  }

  const activePlatform = platformMap[platform] || view.platforms?.[0] || { id: 'wechat', name: '微信公众号', glyph: '公', color: '#4be08b' }

  const selectPlatform = (id) => {
    if (busy) return
    setPlatform(id)
    setRunError('')
    setLastRun(null)
    if (id !== 'xhs') setKind('video')
  }

  const setField = (key, value) => setFields((prev) => ({ ...prev, [key]: value }))

  const loadDraft = (id) => {
    setDraftId(id)
    setRunError('')
    setLastRun(null)
    if (!id) return
    const draft = (drafts || []).find((d) => d.id === id)
    if (!draft) return
    setFields({
      title: draft.title || '',
      body: plainForPublish(draft.content || ''),
      tags: '',
      summary: draft.excerpt || '',
      author: '',
      coverPath: ''
    })
    setMediaPaths('')
  }

  const accountAction = async (id, action) => {
    if (busy) return
    setBusy(id + ':' + action)
    setAccountError('')
    try {
      const data = await apiFetch('/publish', { method: 'POST', body: JSON.stringify({ action, platform: id }) })
      if (data.view) onUpdate(data.view)
      if (data.message) onToast(data.message, 'ok')
    } catch (err) {
      setAccountError(err.message || '账号操作失败，请稍后再试。')
      onToast(err.message || '账号操作失败', 'error')
      try { onReload() } catch (ignored) { /* 忽略 */ }
    } finally {
      setBusy('')
    }
  }

  const splitPaths = (text) => String(text || '').split(/\r?\n/).map((x) => x.trim().replace(/^"|"$/g, '')).filter(Boolean)

  const validateRun = (action) => {
    if (!String(fields.title || '').trim()) return '先填写标题（或从我的稿件里载入一篇）。'
    if (!String(fields.body || '').trim()) return '正文 / 文案不能为空。'
    if (['xhs', 'douyin', 'channels'].includes(platform) && !splitPaths(mediaPaths).length) {
      return platform === 'xhs' && kind === 'image' ? '请填写至少一张图片的本机路径（每行一张）。' : '请填写视频文件的本机绝对路径。'
    }
    const acc = accounts.find((a) => a.platform === platform)
    if (!acc || acc.status !== 'connected') return '这个平台还没有连接账号。请先在「账号连接」里扫码登录。'
    if (action === 'publish' && platform === 'douyin' && !String(fields.coverPath || '').trim()) {
      return '抖音发布需要视频封面，请填写封面的本机图片路径。'
    }
    return ''
  }

  const buildRunBody = (action) => {
    const isImage = platform === 'xhs' && kind === 'image'
    return {
      action: 'run',
      runAction: action,
      platform,
      kind: platform === 'wechat' ? 'article' : isImage ? 'image' : 'video',
      draftId: draftId || '',
      fields: {
        title: String(fields.title || '').trim(),
        body: String(fields.body || '').trim(),
        tags: String(fields.tags || '').trim(),
        summary: String(fields.summary || '').trim(),
        author: String(fields.author || '').trim(),
        coverPath: String(fields.coverPath || '').trim()
      },
      mediaPaths: ['xhs', 'douyin', 'channels'].includes(platform) ? splitPaths(mediaPaths) : []
    }
  }

  const executeRun = async (action, payload) => {
    if (busy) return
    setBusy('run:' + action)
    setRunError('')
    setLastRun(null)
    try {
      const body = { ...payload, action: 'run', runAction: action, confirm: action === 'publish' }
      const data = await apiFetch('/publish', { method: 'POST', body: JSON.stringify(body) })
      if (data.run) setLastRun(data.run)
      if (data.message) onToast(data.message, data.run?.state === 'published' ? 'ok' : 'info')
      try {
        const fresh = await apiFetch('/publish')
        onUpdate(fresh)
      } catch (ignored) { /* 记录刷新失败不影响本次操作结果 */ }
    } catch (err) {
      setRunError(err.message || '操作失败，请稍后再试。')
      onToast(err.message || '操作失败', 'error')
      try {
        const fresh = await apiFetch('/publish')
        onUpdate(fresh)
      } catch (ignored) { /* 忽略 */ }
    } finally {
      setBusy('')
    }
  }

  const requestRun = async (action) => {
    if (busy) return
    const message = validateRun(action)
    if (message) { setRunError(message); return }
    const payload = buildRunBody(action)
    if (action === 'publish') { setPendingPublish(payload); return }
    await executeRun(action, payload)
  }

  const latestRun = lastRun || runs[0] || null
  const accountStatus = (status) => {
    if (status === 'connected') return { text: '已连接', tone: 'ok' }
    if (status === 'awaiting_login') return { text: '等待扫码登录', tone: 'warn' }
    if (status === 'error') return { text: '需要处理', tone: 'error' }
    return { text: '未连接', tone: 'dim' }
  }
  const draftOptions = drafts || []
  const busyRun = busy.startsWith('run:')
  const mediaIsImage = platform === 'xhs' && kind === 'image'
  const needMedia = ['xhs', 'douyin', 'channels'].includes(platform)
  const currentPlatform = activePlatform

  return h(
    React.Fragment,
    null,
    h(
      'div',
      { className: 'gz-view gz-view-publish' },
      h(
        'div',
        { className: 'gz-pub-head' },
        h(
          'div',
          { className: 'gz-pub-headcopy' },
          h(Kicker, null, 'PUBLISH DESK · 发布中心'),
          h('h1', { className: 'gz-pub-title' }, '从这里，', h('span', { className: 'gz-serif-accent' }, '发出去'), '。'),
          h('p', { className: 'gz-pub-sub' }, '账号扫码、内容编辑、保存草稿、停在发布前或点击发布，都在同一套界面里。浏览器窗口全程可见；遇到验证码或最终确认，交给你在 Edge 里完成。')
        ),
        h('div', { className: 'gz-pub-head-actions' }, h('span', { className: 'gz-pub-local-chip' }, h(Ico, { name: 'shield', size: 12 }), ' 本机 Edge · 登录态只存在本机'))
      ),
      !browser?.available
        ? h(Notice, { tone: 'error', icon: 'alert', className: 'gz-pub-browser-notice' }, '发布中心的浏览器自动化组件还不可用：' + (browser?.error || '无法加载 playwright-core') + ' 请确认依赖已安装并重载插件。')
        : !browser?.edgeInstalled
          ? h(Notice, { tone: 'warning', icon: 'alert', className: 'gz-pub-browser-notice' }, '没有检测到 Microsoft Edge。请先安装 Edge，或确认它安装在默认路径；账号连接需要它来打开可见浏览器。')
          : null,
      accountError ? h(Notice, { tone: 'error', icon: 'alert', className: 'gz-pub-account-error' }, accountError) : null,

      h(
        'section',
        { className: 'gz-pub-section' },
        h(
          'div',
          { className: 'gz-pub-sec-head' },
          h('div', null, h('div', { className: 'gz-pub-sec-kicker' }, '01 · ACCOUNTS'), h('h2', { className: 'gz-pub-sec-title' }, '账号连接'), h('p', { className: 'gz-pub-sec-desc' }, '第一次用扫码/验证码登录；之后登录态保存在本机独立浏览器 profile 里，过期了再扫一次即可。'))
        ),
        h(
          'div',
          { className: 'gz-pub-account-grid' },
          accounts.map((acc) => {
            const info = platformMap[acc.platform] || acc
            const st = accountStatus(acc.status)
            const loginKey = acc.platform + ':login'
            const checkKey = acc.platform + ':check'
            const logoutKey = acc.platform + ':logout'
            const closeKey = acc.platform + ':close'
            const isBusy = busy.startsWith(acc.platform + ':')
            return h(
              'article',
              { key: acc.platform, className: 'gz-pub-account gz-pub-account-' + acc.platform },
              h(
                'div',
                { className: 'gz-pub-account-top' },
                h('span', { className: 'gz-pub-account-glyph', style: { '--p-color': info.color || '#ff7a59' } }, info.glyph || (info.name || '发').slice(0, 1)),
                h(
                  'div',
                  { className: 'gz-pub-account-copy' },
                  h('h3', null, info.name || acc.name || acc.platform),
                  h('span', { className: 'gz-pub-account-state gz-pub-account-state-' + st.tone }, h('i', { className: 'gz-status-dot' }), st.text)
                )
              ),
              h('p', { className: 'gz-pub-account-hint' }, info.hint || acc.hint || ''),
              acc.lastError ? h('p', { className: 'gz-pub-account-errorline' }, acc.lastError) : null,
              h(
                'div',
                { className: 'gz-pub-account-actions' },
                h(
                  'button',
                  { type: 'button', className: 'gz-btn primary small', onClick: () => accountAction(acc.platform, 'login'), disabled: !!busy || !browser?.available },
                  busy === loginKey ? h(Spinner, { size: 12 }) : h(Ico, { name: 'external', size: 13 }),
                  busy === loginKey ? '打开中…' : (acc.status === 'connected' ? '打开窗口 / 重新登录' : '扫码登录')
                ),
                acc.status !== 'unchecked'
                  ? h('button', { type: 'button', className: 'gz-btn soft small', onClick: () => accountAction(acc.platform, 'check'), disabled: !!busy }, busy === checkKey ? h(Spinner, { size: 12 }) : h(Ico, { name: 'refresh', size: 12 }), '检查')
                  : null,
                acc.status !== 'unchecked'
                  ? h('button', { type: 'button', className: 'gz-btn ghost small', onClick: () => accountAction(acc.platform, 'logout'), disabled: !!busy || isBusy }, '退出登录')
                  : null,
                acc.windowOpen
                  ? h('button', { type: 'button', className: 'gz-btn ghost small', onClick: () => accountAction(acc.platform, 'close'), disabled: !!busy }, '关闭窗口')
                  : null
              )
            )
          })
        )
      ),

      h(
        'section',
        { className: 'gz-pub-section' },
        h(
          'div',
          { className: 'gz-pub-sec-head' },
          h('div', null, h('div', { className: 'gz-pub-sec-kicker' }, '02 · COMPOSE'), h('h2', { className: 'gz-pub-sec-title' }, '内容编辑'), h('p', { className: 'gz-pub-sec-desc' }, '可以从「我的稿件」带入成稿，也可以直接输入文案。不同平台的字数与字段会按各自规则处理。'))
        ),
        h(
          'div',
          { className: 'gz-pub-platforms', role: 'group', 'aria-label': '选择发布平台' },
          (view.platforms || []).map((p) =>
            h(
              'button',
              {
                key: p.id,
                type: 'button',
                className: cx('gz-pub-platform-btn', platform === p.id && 'is-active'),
                style: { '--p-color': p.color || '#ff7a59' },
                onClick: () => selectPlatform(p.id),
                disabled: !!busy,
                'aria-pressed': platform === p.id
              },
              h('span', { className: 'gz-pub-platform-glyph' }, p.glyph || (p.name || '发').slice(0, 1)),
              h('span', null, p.name || p.id)
            )
          )
        ),
        h('div', { className: 'gz-pub-editor' },
          h(
            'div',
            { className: 'gz-pub-editor-row' },
            h(
              'label',
              { className: 'gz-field gz-pub-field gz-pub-draft-select' },
              h('span', { className: 'gz-field-label' }, '从我的稿件载入（可选）'),
              h(
                'select',
                { className: 'gz-text-input gz-select', value: draftId, onChange: (e) => loadDraft(e.target.value), disabled: !!busy },
                h('option', { value: '' }, draftOptions.length ? '不载入，直接输入内容…' : '还没有成稿，可先手动输入'),
                draftOptions.map((d) => h('option', { key: d.id, value: d.id }, (d.title || '未命名稿件') + ' · ' + (d.wordCount || 0) + ' 字'))
              )
            ),
            h('div', { className: 'gz-pub-editor-tip' }, h(Ico, { name: 'info', size: 13 }), publishPlatformHint(platform))
          ),
          platform === 'xhs'
            ? h(
                'div',
                { className: 'gz-pub-kind-row' },
                h('span', { className: 'gz-field-label' }, '小红书发布类型'),
                h(
                  'div',
                  { className: 'gz-pub-kind-tabs', role: 'group', 'aria-label': '小红书发布类型' },
                  h('button', { type: 'button', className: cx('gz-btn', kind === 'video' ? 'primary' : 'ghost', 'small'), onClick: () => setKind('video'), disabled: !!busy }, '视频笔记'),
                  h('button', { type: 'button', className: cx('gz-btn', kind === 'image' ? 'primary' : 'ghost', 'small'), onClick: () => setKind('image'), disabled: !!busy }, '图文笔记')
                )
              )
            : null,
          h(
            'div',
            { className: 'gz-pub-field-grid' },
            h(
              'label',
              { className: 'gz-field gz-pub-field gz-pub-field-wide' },
              h('span', { className: 'gz-field-label' }, '标题 ', platform === 'wechat' ? '（平台上限 64 字）' : platform === 'xhs' ? '（平台上限 20 字）' : platform === 'douyin' ? '（平台上限 30 字）' : platform === 'channels' ? '（短标题上限 16 字）' : ''),
              h('input', { type: 'text', className: 'gz-text-input', value: fields.title, onChange: (e) => setField('title', e.target.value), placeholder: '这篇文章 / 视频的标题', maxLength: 200, disabled: !!busy })
            ),
            needMedia
              ? h(
                  'label',
                  { className: 'gz-field gz-pub-field gz-pub-field-wide' },
                  h('span', { className: 'gz-field-label' }, mediaIsImage ? '图片文件（本机绝对路径，每行一张，1–35 张）' : '视频文件（本机绝对路径，mp4 / mov / webm）'),
                  h('textarea', { className: 'gz-textarea gz-pub-media-input', rows: mediaIsImage ? 3 : 2, value: mediaPaths, onChange: (e) => setMediaPaths(e.target.value), placeholder: mediaIsImage ? 'C:\\素材\\01.jpg\nC:\\素材\\02.jpg' : 'C:\\素材\\视频.mp4', disabled: !!busy, spellCheck: false })
                )
              : null,
            platform === 'douyin'
              ? h(
                  'label',
                  { className: 'gz-field gz-pub-field gz-pub-field-wide' },
                  h('span', { className: 'gz-field-label' }, '封面图片（必填，本机绝对路径）'),
                  h('input', { type: 'text', className: 'gz-text-input', value: fields.coverPath, onChange: (e) => setField('coverPath', e.target.value), placeholder: 'C:\\素材\\封面.jpg', disabled: !!busy })
                )
              : null,
            platform === 'wechat'
              ? h(
                  React.Fragment,
                  null,
                  h('label', { className: 'gz-field gz-pub-field' }, h('span', { className: 'gz-field-label' }, '作者（选填）'), h('input', { type: 'text', className: 'gz-text-input', value: fields.author, onChange: (e) => setField('author', e.target.value), placeholder: '作者名', maxLength: 40, disabled: !!busy })),
                  h('label', { className: 'gz-field gz-pub-field gz-pub-field-wide' }, h('span', { className: 'gz-field-label' }, '摘要（选填）'), h('input', { type: 'text', className: 'gz-text-input', value: fields.summary, onChange: (e) => setField('summary', e.target.value), placeholder: '公众号文章的摘要', maxLength: 120, disabled: !!busy }))
                )
              : null,
            h(
              'label',
              { className: 'gz-field gz-pub-field gz-pub-field-wide' },
              h('span', { className: 'gz-field-label' }, platform === 'wechat' ? '正文（纯文本写入公众号编辑器）' : '正文 / 视频文案'),
              h('textarea', { className: 'gz-textarea gz-pub-body-input', rows: 7, value: fields.body, onChange: (e) => setField('body', e.target.value), placeholder: platform === 'wechat' ? '粘贴或输入公众号正文…' : '写视频文案、正文和补充说明…', disabled: !!busy })
            ),
            platform !== 'wechat'
              ? h(
                  'label',
                  { className: 'gz-field gz-pub-field gz-pub-field-wide' },
                  h('span', { className: 'gz-field-label' }, '话题标签（选填，用逗号或空格分隔）'),
                  h('input', { type: 'text', className: 'gz-text-input', value: fields.tags, onChange: (e) => setField('tags', e.target.value), placeholder: 'AI, 效率工具, 职场', maxLength: 200, disabled: !!busy })
                )
              : null
          ),
          h(
            'div',
            { className: 'gz-pub-actions' },
            h(
              'div',
              { className: 'gz-pub-actions-copy' },
              h('strong', null, '选好动作后，会打开可见的 Edge 窗口自动填写。'),
              h('span', null, '「保存草稿」和「停在发布前」不会点击平台发布按钮；「点击发布」前会再让你确认一次。')
            ),
            h(
              'div',
              { className: 'gz-pub-action-buttons' },
              h('button', { type: 'button', className: 'gz-btn ghost', onClick: () => requestRun('prepare'), disabled: !!busy }, busy === 'run:prepare' ? h(Spinner, { size: 13 }) : h(Ico, { name: 'monitor', size: 14 }), busy === 'run:prepare' ? '正在准备…' : '停在发布前'),
              h('button', { type: 'button', className: 'gz-btn soft', onClick: () => requestRun('draft'), disabled: !!busy }, busy === 'run:draft' ? h(Spinner, { size: 13 }) : h(Ico, { name: 'file', size: 14 }), busy === 'run:draft' ? '正在保存…' : '保存草稿'),
              h('button', { type: 'button', className: 'gz-btn primary', onClick: () => requestRun('publish'), disabled: !!busy }, busy === 'run:publish' ? h(Spinner, { size: 13 }) : h(Ico, { name: 'upload', size: 14 }), busy === 'run:publish' ? '正在发布…' : '点击发布')
            )
          ),
          runError ? h('div', { className: 'gz-pub-run-error' }, h(Notice, { tone: 'error', icon: 'alert' }, runError)) : null,
          busyRun ? h('div', { className: 'gz-pub-running', role: 'status' }, h(Spinner, { size: 14 }), '正在 Edge 窗口里操作「' + PUBLISH_ACTION_LABELS[busy.slice(4)] + '」…请稍候，不要关闭窗口。') : null,
          latestRun
            ? h(
                'div',
                { className: 'gz-pub-lastrun' },
                h('div', { className: 'gz-pub-lastrun-head' }, h('strong', null, '最近一次操作'), publishStatePill(latestRun)),
                h('p', null, latestRun.message || '—'),
                h('span', { className: 'gz-pub-lastrun-meta' }, (platformMap[latestRun.platform]?.name || latestRun.platformName || latestRun.platform) + ' · ' + (PUBLISH_ACTION_LABELS[latestRun.action] || latestRun.action) + ' · ' + fmtDraftTime(latestRun.createdAt))
              )
            : null
        )
      ),

      h(
        'section',
        { className: 'gz-pub-section' },
        h(
          'div',
          { className: 'gz-pub-sec-head' },
          h('div', null, h('div', { className: 'gz-pub-sec-kicker' }, '03 · HISTORY'), h('h2', { className: 'gz-pub-sec-title' }, '发布记录'), h('p', { className: 'gz-pub-sec-desc' }, '每一次保存草稿、停在发布前、点击发布都会记录在案；状态以平台页面和人工确认结果为准。'))
        ),
        runs.length
          ? h(
              'div',
              { className: 'gz-pub-runs' },
              runs.map((run) => {
                const info = platformMap[run.platform] || { name: run.platformName || run.platform, glyph: '发', color: '#ff7a59' }
                return h(
                  'article',
                  { key: run.id, className: 'gz-pub-run' },
                  h('span', { className: 'gz-pub-run-glyph', style: { '--p-color': info.color || '#ff7a59' } }, info.glyph || '发'),
                  h(
                    'div',
                    { className: 'gz-pub-run-main' },
                    h('div', { className: 'gz-pub-run-titleline' }, h('strong', { className: 'gz-pub-run-title' }, run.title || '未命名发布'), publishStatePill(run)),
                    h('div', { className: 'gz-pub-run-meta' }, (info.name || run.platform) + ' · ' + (PUBLISH_ACTION_LABELS[run.action] || run.action) + ' · ' + fmtDraftTime(run.createdAt)),
                    run.message ? h('p', { className: 'gz-pub-run-msg' }, run.message) : null,
                    run.evidence ? h('p', { className: 'gz-pub-run-evidence' }, '截图证据：' + run.evidence) : null
                  )
                )
              })
            )
          : h('div', { className: 'gz-pub-runs-empty' }, h(Ico, { name: 'file', size: 22 }), h('p', null, '还没有发布记录。完成第一次操作后，这里会记下时间、平台、状态和截图证据。')),
        h(
          'p',
          { className: 'gz-source-note' },
          h(Ico, { name: 'info', size: 12 }),
          '发布记录保存在 ~/.dsh/gzh-radar/publish/runs.json；账号资料保存在本机浏览器 profile 中，不会上传到任何第三方服务器。'
        )
      )
    ),
    pendingPublish
      ? h(ConfirmDialog, {
          title: '确认发布到 ' + (platformMap[platform]?.name || platform) + '？',
          message: '会在可见的 Edge 窗口里填写内容并点击平台发布按钮。遇到验证码、滑块或管理员确认时会停下来等你处理；请以平台显示的结果为准，不要重复点击。',
          confirmLabel: '确认发布',
          tone: 'primary',
          busy: busy === 'run:publish',
          onCancel: () => { if (!busy) setPendingPublish(null) },
          onConfirm: async () => {
            const payload = pendingPublish
            setPendingPublish(null)
            await executeRun('publish', payload)
          }
        })
      : null
  )
}
