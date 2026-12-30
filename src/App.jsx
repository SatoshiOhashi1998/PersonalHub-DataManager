import { useCallback, useEffect, useMemo, useState } from 'react'
import { databaseApi } from './api/databaseApi'
import { mediaApi } from './api/mediaApi'
import YouTubeCachePage from './features/youtube-cache/pages/YouTubeCachePage.jsx'
import WatchLaterPage from './features/watch-later/pages/WatchLaterPage.jsx'
import './App.css'

const navItems = [
  { id: 'dashboard', label: 'ダッシュボード', icon: '⌂' },
  { id: 'videos', label: '動画', icon: '▣' },
  { id: 'youtube-cache', label: 'YouTubeキャッシュ', icon: '▶' },
  { id: 'watch-later', label: 'あとでみる', icon: '◷' },
  { id: 'musics', label: '音楽', icon: '♫' },
  { id: 'comments', label: 'コメント', icon: '☷' },
  { id: 'watch-history', label: '視聴履歴', icon: '◴' },
  { id: 'vocabularies', label: '語彙', icon: 'Aa' },
  { id: 'settings', label: '設定', icon: '⚙' },
]
const resourceLabels = { videos: '動画', musics: '音楽', comments: 'コメント', vocabularies: '語彙' }

const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, '')

function getCurrentRoute() {
  const pathname = window.location.pathname

  let relativePath = pathname

  if (pathname === BASE_PATH || pathname === `${BASE_PATH}/`) {
    relativePath = '/'
  } else if (pathname.startsWith(`${BASE_PATH}/`)) {
    relativePath = pathname.slice(BASE_PATH.length)
  }

  const parts = relativePath.split('/').filter(Boolean)

  return {
    page: parts[0] || 'dashboard',
    selected: parts[1] ? decodeURIComponent(parts[1]) : null,
  }
}

function getItems(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.items)) return data.items
  if (Array.isArray(data?.results)) return data.results
  if (Array.isArray(data?.data)) return data.data
  return []
}
function isWatchHistoryComment(content) {
  return /視聴日:\s*\d{4}-\d{2}-\d{2}/.test(String(content || ''))
}

function getWatchDate(content) {
  return String(content || '').match(/視聴日:\s*(\d{4}-\d{2}-\d{2})/)?.[1] || ''
}
function formatDuration(seconds) {
  const value = Number(seconds)
  if (!Number.isFinite(value) || value < 0) return '—'
  const hours = Math.floor(value / 3600)
  const minutes = Math.floor((value % 3600) / 60)
  const remaining = Math.floor(value % 60)
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}` : `${minutes}:${String(remaining).padStart(2, '0')}`
}

function getCommentMediaType(mediaType) {
  const type = String(mediaType || 'video').trim().toLowerCase()

  if (type === 'audio' || type === 'music') return 'audio'
  if (type === 'youtube') return 'youtube'
  if (type === 'video') return 'video'

  // 未知の値や空欄は、コメントの既定メディア種別に合わせて video とする。
  return 'video'
}

function openMediaPlayer(id, type = 'video') {
  if (id == null || String(id).trim() === '') return
  const mediaPlayerOrigin = `${window.location.protocol}//${window.location.hostname}:5000`
  const url = `${mediaPlayerOrigin}/react/MediaPlayer/watch?v=${encodeURIComponent(String(id))}&type=${encodeURIComponent(type)}`
  window.open(url, '_blank', 'noopener,noreferrer')
}

function displayValue(value) {
  if (value == null || value === '') return '—'
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

function getCommentDate(item) {
  return String(item.created_at || item.created || item.date || '').slice(0, 10)
}

function getCommentTimestamp(item) {
  const timestamp = Date.parse(item.created_at || item.created || item.date || '')
  return Number.isFinite(timestamp) ? timestamp : 0
}

function getDateMonthsAgo(date, months) {
  const result = new Date(date)
  const day = result.getDate()
  result.setDate(1)
  result.setMonth(result.getMonth() - months)
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate()
  result.setDate(Math.min(day, lastDay))
  return result
}

function toDateInputValue(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function App() {
  const [page, setPage] = useState(() => getCurrentRoute().page)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [apiBase, setApiBase] = useState(import.meta.env.VITE_API_BASE_URL || '')
  const [commentStartDate, setCommentStartDate] = useState(() => toDateInputValue(getDateMonthsAgo(new Date(), 1)))
  const [commentEndDate, setCommentEndDate] = useState(() => toDateInputValue(new Date()))
  const [selected, setSelected] = useState(null)
  const [editor, setEditor] = useState(null)
  const [saving, setSaving] = useState(false)

  const navigate = useCallback((next, id) => {
    const path = next === 'dashboard'
      ? `${BASE_PATH}/`
      : id
        ? `${BASE_PATH}/${next}/${encodeURIComponent(id)}`
        : `${BASE_PATH}/${next}`

    window.history.pushState({}, '', path)

    setPage(next)
    setSelected(id || null)
    setQuery('')
    setError('')
  }, [])

  useEffect(() => {
    const onPopState = () => {
      const route = getCurrentRoute()

      setPage(route.page)
      setSelected(route.selected)
    }

    window.addEventListener('popstate', onPopState)

    return () => {
      window.removeEventListener('popstate', onPopState)
    }
  }, [])

  const loadData = useCallback(async () => {
    if (!['videos', 'musics', 'comments', 'vocabularies'].includes(page)) {
      setItems([])
      return
    }
    setLoading(true)
    setError('')
    try {
      const response = page === 'videos' ? await mediaApi.listVideos()
        : page === 'musics' ? await mediaApi.listMusics()
        : page === 'comments' ? await databaseApi.listCommentsWithMedia()
        : await databaseApi.list(page)
      setItems(getItems(response))
    } catch (err) {
      setItems([])
      setError(err.message || 'データを取得できませんでした。')
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => { loadData() }, [loadData])

  const commentGroups = useMemo(() => {
    if (page !== 'comments') return { watch: [], regular: [] }
    const watchRecords = items.filter(item => isWatchHistoryComment(item.content) && String(item.video_id || '').trim())
    const grouped = new Map()
    watchRecords.forEach(item => {
      const videoId = String(item.video_id || '').trim()
      if (!videoId) return
      if (!grouped.has(videoId)) grouped.set(videoId, [])
      grouped.get(videoId).push(item)
    })
    const watch = [...grouped.entries()].map(([videoId, records]) => ({
      video_id: videoId,
      records: records.sort((a, b) => getWatchDate(b.content).localeCompare(getWatchDate(a.content))),
      latestDate: records.map(record => getWatchDate(record.content)).sort().at(-1) || '',
    })).sort((a, b) => b.latestDate.localeCompare(a.latestDate))
    return { watch, regular: items.filter(item => !(isWatchHistoryComment(item.content) && String(item.video_id || '').trim())) }
  }, [items, page])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return items
    return items.filter(item => Object.values(item).some(value => displayValue(value).toLowerCase().includes(term)))
  }, [items, query])

  const visibleComments = useMemo(() => {
    if (page !== 'comments') return []
    return commentGroups.regular
      .filter(item => {
        const date = getCommentDate(item)
        if (!date) return false
        if (commentStartDate && date < commentStartDate) return false
        if (commentEndDate && date > commentEndDate) return false
        const term = query.trim().toLowerCase()
        return !term || Object.values(item).some(value => displayValue(value).toLowerCase().includes(term))
      })
      .sort((a, b) => getCommentTimestamp(b) - getCommentTimestamp(a))
  }, [page, commentGroups.regular, commentStartDate, commentEndDate, query])

  const title = navItems.find(item => item.id === page)?.label || 'データ詳細'

  async function openEditor(mode, item = null) {
    setError('')
    if (mode === 'edit' && ['videos', 'musics'].includes(page)) {
      try {
        const response = await databaseApi.get(page, item.id)
        setEditor({ mode, resource: page, item: response?.data || response?.item || response })
      } catch (err) {
        setError(err.message || '編集データを取得できませんでした。')
      }
      return
    }
    setEditor({ mode, resource: page, item })
  }

  async function handleSave(data) {
    setSaving(true)
    setError('')
    try {
      if (editor.mode === 'create') await databaseApi.create(editor.resource, data)
      else await databaseApi.update(editor.resource, editor.item.id, data)
      setEditor(null)
      await loadData()
    } catch (err) {
      setError(err.message || '保存に失敗しました。')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item) {
    const id = item.id ?? item.video_id
    if (id == null || !window.confirm('このレコードを削除しますか？')) return
    try {
      await databaseApi.remove(page, id)
      await loadData()
    } catch (err) {
      setError(err.message || '削除に失敗しました。')
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate('dashboard')} aria-label="ホームへ">
          <span className="brand-mark">PH</span>
          <span><strong>PersonalHub</strong><small>DataManager</small></span>
        </button>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="nav-list" aria-label="メインメニュー">
          {navItems.map(item => (
            <button key={item.id} className={page === item.id ? 'nav-item active' : 'nav-item'} onClick={() => navigate(item.id)}>
              <span className="nav-icon">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="status-dot" />
          <span>PersonalHub API</span>
          <small>ローカル接続</small>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">PersonalHub <span>/</span> {title}</div>
          <div className="topbar-right"><span className="local-badge">PERSONAL</span><div className="avatar">P</div></div>
        </header>
        <div className="page-content">
          {page === 'dashboard' ? (
            <Dashboard navigate={navigate} />
          ) : page === 'settings' ? (
            <section className="page-section">
              <PageHeading eyebrow="CONFIGURATION" title="設定" description="Flask APIへの接続先を確認します。" />
              <div className="panel settings-panel">
                <label className="field-label" htmlFor="api-base">API接続先（任意）</label>
                <input id="api-base" value={apiBase} onChange={event => setApiBase(event.target.value)} placeholder="空欄の場合はVite proxyを使用" />
                <p className="muted">開発環境ではViteのproxy経由で localhost:5000 に接続します。</p>
                <button className="button primary" onClick={() => window.alert('API接続先はこの画面の設定値として保持しています。環境変数 VITE_API_BASE_URL で設定することもできます。')}>設定を確認</button>
              </div>
            </section>
          ) : page === 'youtube-cache' ? (
            <YouTubeCachePage />
          ) : page === 'watch-later' ? (
            <WatchLaterPage />
          ) : page === 'watch-history' ? (
            selected ? <WatchHistoryDetail videoId={selected} onBack={() => navigate('watch-history')} /> : <WatchHistoryPage navigate={navigate} />
          ) : selected ? (
            <DetailPage resource={page} id={selected} onBack={() => navigate(page)} />
          ) : (
            <section className="page-section">
              <PageHeading eyebrow="LIBRARY" title={title} description={page === 'videos' || page === 'musics' ? 'メディア一覧を検索し、詳細を開きます。' : 'データベースのレコードを検索・管理します。'} />
              <div className="toolbar">
                <div className="search-field"><span>⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="キーワードで検索..." /></div>
                {page === 'comments' && (
                  <div className="comment-date-filter">
                    <label>開始日<input type="date" value={commentStartDate} max={commentEndDate || undefined} onChange={event => setCommentStartDate(event.target.value)} /></label>
                    <span>〜</span>
                    <label>終了日<input type="date" value={commentEndDate} min={commentStartDate || undefined} onChange={event => setCommentEndDate(event.target.value)} /></label>
                  </div>
                )}
                <button className="button subtle" onClick={loadData}>↻ 更新</button>
                <button className="button primary toolbar-add" onClick={() => openEditor('create')}>＋ 新規登録</button>
              </div>
              {error && <div className="alert error">{error}<button onClick={() => setError('')}>閉じる</button></div>}
              {loading ? <div className="empty-state"><div className="spinner" />読み込み中...</div> : (
                <div className="panel table-panel">
                  <div className="table-topline"><strong>{resourceLabels[page] || title}一覧</strong><span>{page === 'comments' ? visibleComments.length : filtered.length} 件</span></div>
                  {page === 'comments' ? (
                    <div className="comments-sections">
                      <section className="comments-group">
                        {visibleComments.length === 0 ? <p className="comments-empty">指定した期間のコメントはありません。</p> : <div className="table-scroll"><table><thead><tr><th>コメント</th><th>動画タイトル</th><th>種別</th><th>投稿日時</th><th className="actions-heading">操作</th></tr></thead><tbody>
                          {visibleComments.map(item => <tr key={item.id}>
                            <td className="content-cell">{displayValue(item.content)}</td><td className="content-cell">{displayValue(item.media_title)}</td><td>{displayValue(item.media_type)}</td><td>{displayValue(item.created_at || item.created || item.date)}</td>
                            <td><div className="row-actions">{item.video_id && <button className="icon-button" title="紐づくメディアを再生" onClick={() => openMediaPlayer(item.video_id, getCommentMediaType(item.media_type))}>▶</button>}<button className="icon-button" title="詳細" onClick={() => navigate('comments', item.id)}>↗</button><button className="icon-button" title="編集" onClick={() => openEditor('edit', item)}>✎</button><button className="icon-button danger" title="削除" onClick={() => handleDelete(item)}>×</button></div></td>
                          </tr>)}
                        </tbody></table></div>}
                      </section>
                    </div>
                  ) : filtered.length === 0 ? <div className="empty-state"><div className="empty-icon">⌕</div><strong>データがありません</strong><p>API接続、または検索条件を確認してください。</p></div> : (
                    <div className="table-scroll"><table><thead><tr>
                      {page === 'videos' || page === 'musics' ? <><th>名前</th><th>ファイル名</th><th>フォルダ</th></> : <><th>単語</th><th>意味</th><th>出典</th><th>タグ</th></>}
                      <th className="actions-heading">操作</th>
                    </tr></thead><tbody>
                      {filtered.map((item, index) => {
                        const id = item.id ?? item.video_id ?? index
                        return <tr key={id}>
                          {page === 'videos' || page === 'musics' ? <><td><button className="text-link" onClick={() => navigate(page, id)}>{displayValue(item.filetitle || item.original_name || item.new_name || item.name)}</button></td><td>{displayValue(item.filename || item.new_name)}</td><td className="path-cell">{displayValue(item.dirpath || item.path)}</td></>
                            : <><td><strong>{displayValue(item.word)}</strong></td><td className="content-cell">{displayValue(item.meaning)}</td><td>{displayValue(item.source)}</td><td><span className="tag">{displayValue(item.tag)}</span></td></>}
                          <td><div className="row-actions">{(page === 'videos' || page === 'musics') && <button className="icon-button" title="MediaPlayerで再生" onClick={() => openMediaPlayer(item.id, page === 'musics' ? 'audio' : 'video')}>▶</button>}<button className="icon-button" title="詳細" onClick={() => navigate(page, id)}>↗</button><button className="icon-button" title="編集" onClick={() => openEditor('edit', item)}>✎</button>{!['videos','musics'].includes(page) && <button className="icon-button danger" title="削除" onClick={() => handleDelete(item)}>×</button>}</div></td>
                        </tr>
                      })}
                    </tbody></table></div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </main>
      {editor && <RecordEditor editor={editor} saving={saving} onClose={() => setEditor(null)} onSave={handleSave} />}
    </div>
  )
}


const formFields = {
  comments: [
    { name: 'video_id', label: '動画ID', required: true },
    { name: 'author', label: '投稿者' },
    { name: 'media_type', label: '種別' },
    { name: 'content', label: 'コメント内容', required: true, multiline: true },
  ],
  vocabularies: [
    { name: 'word', label: '単語', required: true },
    { name: 'meaning', label: '意味', required: true, multiline: true },
    { name: 'source', label: '出典' },
    { name: 'tag', label: 'タグ' },
  ],
  videos: [
    { name: 'id', label: 'ID（拡張子なし）', required: true },
    { name: 'new_name', label: 'ファイル名', required: true },
    { name: 'path', label: 'ファイルパス', required: true },
    { name: 'original_name', label: '表示名', required: true },
  ],
  musics: [
    { name: 'id', label: 'ID（拡張子なし）', required: true },
    { name: 'new_name', label: 'ファイル名', required: true },
    { name: 'path', label: 'ファイルパス', required: true },
    { name: 'original_name', label: '表示名', required: true },
  ],
}

function RecordEditor({ editor, saving, onClose, onSave }) {
  const fields = formFields[editor.resource] || []
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(field => [field.name, editor.item?.[field.name] ?? ''])))
  const change = (name, value) => setValues(current => {
    const next = { ...current, [name]: value }
    if (['videos', 'musics'].includes(editor.resource) && editor.mode === 'create' && name === 'new_name') {
      const filename = value.split(/[\\/]/).pop()
      next.id = filename.replace(/\.[^.]+$/, '')
    }
    return next
  })
  function submit(event) {
    event.preventDefault()
    const payload = Object.fromEntries(fields.map(field => [field.name, String(values[field.name] ?? '').trim()]).filter(([key, value]) => {
      // Media record ID is immutable and is used in the URL to identify the record.
      if (['videos', 'musics'].includes(editor.resource) && editor.mode === 'edit' && key === 'id') return false
      if (['comments', 'vocabularies'].includes(editor.resource)) return value !== '' || ['author', 'media_type', 'source', 'tag'].includes(key)
      return true
    }))
    onSave(payload)
  }
  return <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <section className="editor-modal" role="dialog" aria-modal="true" aria-labelledby="editor-title">
      <div className="editor-header"><div><div className="eyebrow">RECORD</div><h2 id="editor-title">{editor.mode === 'create' ? '新規登録' : '編集'}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="閉じる">×</button></div>
      <form onSubmit={submit}>
        <div className="editor-fields">{fields.map(field => <label className="editor-field" key={field.name}><span>{field.label}{field.required ? ' *' : ''}</span>{field.multiline ? <textarea value={values[field.name]} required={field.required} rows={4} onChange={event => change(field.name, event.target.value)} /> : <input value={values[field.name]} required={field.required} readOnly={field.name === 'id' && ['videos', 'musics'].includes(editor.resource)} onChange={event => change(field.name, event.target.value)} />}</label>)}</div>
        {['videos', 'musics'].includes(editor.resource) && <p className="editor-note">メタデータのみを登録・編集します。ファイル自体は移動・変更されません。</p>}
        <div className="editor-actions"><button type="button" className="button subtle" onClick={onClose}>キャンセル</button><button type="submit" className="button primary" disabled={saving}>{saving ? '保存中...' : '保存する'}</button></div>
      </form>
    </section>
  </div>
}

function PageHeading({ eyebrow, title, description }) {
  return <div className="page-heading"><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>
}

function Dashboard({ navigate }) {
  return <section className="page-section">
    <div className="welcome-card"><div><div className="eyebrow light">PERSONAL WORKSPACE</div><h1>あなたのデータを、<br />ひとつの場所に。</h1><p>動画・音楽・コメント・語彙をまとめて管理できます。</p></div><div className="welcome-art"><span className="art-card art-one">▶</span><span className="art-card art-two">♫</span><span className="art-card art-three">Aa</span></div></div>
    <PageHeading eyebrow="OVERVIEW" title="管理メニュー" description="管理したいデータを選択してください。" />
    <div className="dashboard-grid">
      {[['videos','動画','動画の一覧・詳細を表示','▣'],['youtube-cache','YouTubeキャッシュ','YouTube APIキャッシュを確認','▶'],['watch-later','あとでみる','V-Portalと共有する保存動画','◷'],['musics','音楽','音楽データを管理','♫'],['comments','コメント','コメントを検索・管理','☷'],['vocabularies','語彙','単語や意味を整理','Aa']].map(([id,label,desc,icon]) => <button className="dashboard-card" key={id} onClick={() => navigate(id)}><span className="card-icon">{icon}</span><span className="card-title">{label}</span><span className="card-desc">{desc}</span><span className="card-arrow">↗</span></button>)}
    </div>
  </section>
}

function DetailPage({ resource, id, onBack }) {
  return <RecordDetailPage resource={resource} id={id} onBack={onBack} />
}

function RecordDetailPage({ resource, id, onBack }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    const request = resource === 'videos' ? mediaApi.getVideoInfo(id) : resource === 'musics' ? mediaApi.getMusicInfo(id) : databaseApi.get(resource, id)
    request.then(result => { if (alive) setData(result?.item || result?.data || result) }).catch(err => { if (alive) setError(err.message) })
    return () => { alive = false }
  }, [resource, id])
  return <section className="page-section"><button className="back-link" onClick={onBack}>← 一覧に戻る</button><PageHeading eyebrow="DETAIL" title="データ詳細" description={`ID: ${id}`} />
    {error ? <div className="alert error">{error}</div> : !data ? <div className="empty-state"><div className="spinner" />読み込み中...</div> : <><div className="detail-actions">{(resource === 'videos' || resource === 'musics') && <button className="button primary" onClick={() => openMediaPlayer(id, resource === 'musics' ? 'audio' : 'video')}>▶ MediaPlayerで再生</button>}{resource === 'comments' && data.video_id && <button className="button primary" onClick={() => openMediaPlayer(data.video_id, getCommentMediaType(data.media_type))}>▶ 紐づくメディアを再生</button>}</div><div className="panel detail-panel"><pre>{JSON.stringify(data, null, 2)}</pre></div></>}
  </section>
}

function WatchHistoryPage({ navigate }) {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [startDate, setStartDate] = useState(() => toDateInputValue(getDateMonthsAgo(new Date(), 1)));
  const [endDate, setEndDate] = useState(() => toDateInputValue(new Date()));
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const response = await databaseApi.listWatchHistory(startDate, endDate);
        if (alive) setGroups(getItems(response));
      } catch (err) {
        if (alive) {
          setGroups([]);
          setError(err.message || '視聴履歴を取得できませんでした。');
        }
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    return () => { alive = false; };
  }, [startDate, endDate, refreshToken]);

  const filtered = groups.filter(group => {
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return [group.video?.title, group.video?.channel_title, group.videoId, ...group.dates].some(value => String(value || '').toLowerCase().includes(term));
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedGroups = filtered.slice((safeCurrentPage - 1) * pageSize, safeCurrentPage * pageSize);

  useEffect(() => {
    setCurrentPage(1);
  }, [query, startDate, endDate, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  return <section className="page-section">
    <PageHeading eyebrow="WATCH HISTORY" title="視聴履歴" description="指定した期間に視聴したYouTube動画を表示しています。" />
    <div className="toolbar watch-history-toolbar-controls">
      <div className="search-field"><span>⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="タイトル・チャンネル名で検索..." /></div>
      <div className="comment-date-filter watch-history-date-filter">
        <label>開始日<input type="date" required value={startDate} max={endDate || undefined} onChange={event => setStartDate(event.target.value)} /></label>
        <span>〜</span>
        <label>終了日<input type="date" required value={endDate} min={startDate || undefined} onChange={event => setEndDate(event.target.value)} /></label>
      </div>
      <button className="button subtle" onClick={() => setRefreshToken(value => value + 1)}>↻ 更新</button>
    </div>
    {error && <div className="alert error">{error}</div>}
    {loading ? <div className="empty-state"><div className="spinner" />読み込み中...</div> : filtered.length === 0 ? <div className="panel"><p className="comments-empty">指定した期間の視聴履歴はありません。</p></div> : <>
      <div className="watch-history-list">
        {paginatedGroups.map(group => <article className="panel watch-history-list-card" key={group.videoId}>
          <div className="watch-history-list-thumbnail">{group.video?.thumbnail_high || group.video?.thumbnail_medium || group.video?.thumbnail_default ? <img src={group.video.thumbnail_high || group.video.thumbnail_medium || group.video.thumbnail_default} alt="" /> : <span>▶</span>}</div>
          <div className="watch-history-list-info">
            <h2>{group.video?.title || 'タイトル不明の動画'}</h2>
            <p>{group.video?.channel_title || 'チャンネル情報なし'}</p>
            <div className="watch-history-metadata"><span>公開日：{formatPublishedDate(group.video?.published_at)}</span><span>動画時間：{formatDuration(group.video?.duration)}</span><span>視聴回数：{group.dates.length} 回</span><span>最終視聴：{group.latestDate || '—'}</span></div>
            <div className="watch-history-list-actions"><button className="button primary" onClick={() => openMediaPlayer(group.videoId, 'youtube')}>▶ MyTubeで再生</button><button className="button subtle" onClick={() => navigate('watch-history', group.videoId)}>視聴日を見る ↗</button></div>
          </div>
        </article>)}
      </div>
      <div className="watch-history-pagination">
        <span>{filtered.length} 件中 {(safeCurrentPage - 1) * pageSize + 1}〜{Math.min(safeCurrentPage * pageSize, filtered.length)} 件</span>
        <label>表示件数
          <select value={pageSize} onChange={event => setPageSize(Number(event.target.value))}>
            <option value={10}>10件</option><option value={20}>20件</option><option value={50}>50件</option>
          </select>
        </label>
        <div className="watch-history-pagination-buttons">
          <button className="button subtle" disabled={safeCurrentPage <= 1} onClick={() => setCurrentPage(1)}>最初</button>
          <button className="button subtle" disabled={safeCurrentPage <= 1} onClick={() => setCurrentPage(value => Math.max(1, value - 1))}>前へ</button>
          <span>{safeCurrentPage} / {totalPages} ページ</span>
          <button className="button subtle" disabled={safeCurrentPage >= totalPages} onClick={() => setCurrentPage(value => Math.min(totalPages, value + 1))}>次へ</button>
          <button className="button subtle" disabled={safeCurrentPage >= totalPages} onClick={() => setCurrentPage(totalPages)}>最後</button>
        </div>
      </div>
    </>}
  </section>
}
function formatPublishedDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Tokyo' }).format(date)
}

function WatchHistoryDetail({ videoId, onBack }) {
  const [video, setVideo] = useState(null)
  const [watchDates, setWatchDates] = useState([])
  const [comments, setComments] = useState([])
  const [watchHistoryComments, setWatchHistoryComments] = useState([])
  const [loading, setLoading] = useState(true)
  const [commentsLoading, setCommentsLoading] = useState(true)
  const [videoUnavailable, setVideoUnavailable] = useState(false)
  const [commentContent, setCommentContent] = useState('')
  const [commentSaving, setCommentSaving] = useState(false)
  const [editingCommentId, setEditingCommentId] = useState(null)
  const [editingContent, setEditingContent] = useState('')
  const [commentError, setCommentError] = useState('')
  const [commentMessage, setCommentMessage] = useState('')

  const refreshComments = async () => {
    const records = getItems(await databaseApi.list('comments'))
      .filter(item => String(item.video_id || '') === String(videoId))
    const nextHistoryComments = records.filter(item => isWatchHistoryComment(item.content))
      .sort((a, b) => getWatchDate(b.content).localeCompare(getWatchDate(a.content)) || Number(b.id || 0) - Number(a.id || 0))
    const nextComments = records.filter(item => !isWatchHistoryComment(item.content))
      .sort((a, b) => Number(b.id || 0) - Number(a.id || 0))
    setWatchHistoryComments(nextHistoryComments)
    setComments(nextComments)
    return nextComments
  }

  useEffect(() => {
    let alive = true
    async function load() {
      const today = new Date()
      const to = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, '0'),
        String(today.getDate()).padStart(2, '0'),
      ].join('-')
      const [historyResult, commentsResult] = await Promise.allSettled([
        databaseApi.listWatchHistory('1900-01-01', to, videoId),
        databaseApi.list('comments'),
      ])
      if (!alive) return
      if (historyResult.status === 'fulfilled') {
        const history = getItems(historyResult.value).find(item => item.videoId === videoId)
        setVideo(history?.video || null)
        setWatchDates(history?.dates || [])
        setVideoUnavailable(!history?.video)
      } else {
        setVideoUnavailable(true)
      }
      if (commentsResult.status === 'fulfilled') {
        const records = getItems(commentsResult.value)
          .filter(item => String(item.video_id || '') === String(videoId))
        setWatchHistoryComments(records.filter(item => isWatchHistoryComment(item.content))
          .sort((a, b) => getWatchDate(b.content).localeCompare(getWatchDate(a.content)) || Number(b.id || 0) - Number(a.id || 0)))
        setComments(records.filter(item => !isWatchHistoryComment(item.content))
          .sort((a, b) => Number(b.id || 0) - Number(a.id || 0)))
      } else {
        setCommentError(commentsResult.reason?.message || 'コメントを取得できませんでした。')
      }
      setLoading(false)
      setCommentsLoading(false)
    }
    load()
    return () => { alive = false }
  }, [videoId])

  async function deleteWatchHistoryComment(comment) {
    const date = getWatchDate(comment.content)
    if (!window.confirm(`視聴日 ${date} の履歴コメントを削除しますか？`)) return
    setCommentSaving(true)
    setCommentError('')
    setCommentMessage('')
    try {
      await databaseApi.remove('comments', comment.id)
      await refreshComments()
      setCommentMessage(`視聴日 ${date} の履歴コメントを削除しました。`)
    } catch (err) {
      setCommentError(err.message || '視聴履歴コメントの削除に失敗しました。')
    } finally {
      setCommentSaving(false)
    }
  }

  async function createComment(event) {
    event.preventDefault()
    const content = commentContent.trim()
    if (!content || commentSaving) return
    setCommentSaving(true)
    setCommentError('')
    setCommentMessage('')
    try {
      await databaseApi.create('comments', { video_id: videoId, author: 'PersonalHub', media_type: 'youtube', content })
      await refreshComments()
      setCommentContent('')
      setCommentMessage('コメントを登録しました。')
    } catch (err) {
      setCommentError(err.message || 'コメントの登録に失敗しました。')
    } finally {
      setCommentSaving(false)
    }
  }

  async function saveComment(comment) {
    const content = editingContent.trim()
    if (!content || commentSaving) return
    setCommentSaving(true)
    setCommentError('')
    setCommentMessage('')
    try {
      await databaseApi.update('comments', comment.id, { content })
      await refreshComments()
      setEditingCommentId(null)
      setEditingContent('')
      setCommentMessage('コメントを更新しました。')
    } catch (err) {
      setCommentError(err.message || 'コメントの更新に失敗しました。')
    } finally {
      setCommentSaving(false)
    }
  }

  async function deleteComment(comment) {
    if (!window.confirm('このコメントを削除しますか？')) return
    setCommentSaving(true)
    setCommentError('')
    setCommentMessage('')
    try {
      await databaseApi.remove('comments', comment.id)
      await refreshComments()
      setCommentMessage('コメントを削除しました。')
    } catch (err) {
      setCommentError(err.message || 'コメントの削除に失敗しました。')
    } finally {
      setCommentSaving(false)
    }
  }

  return <section className="page-section">
    <button className="back-link" onClick={onBack}>← 視聴履歴一覧に戻る</button>
    <PageHeading eyebrow="WATCH HISTORY" title="視聴履歴の詳細" description="動画情報・視聴日・この動画に紐づくコメントを確認・管理できます。" />
    {loading ? <div className="empty-state"><div className="spinner" />読み込み中...</div> : <>
      <div className="detail-actions"><button className="button primary" onClick={() => openMediaPlayer(videoId, 'youtube')}>▶ MyTubeで再生</button></div>
      {video ? <article className="panel watch-history-video">
        <img src={video.thumbnail_high || video.thumbnail_medium || video.thumbnail_default || ''} alt="" onError={event => { event.currentTarget.style.visibility = 'hidden' }} />
        <div className="watch-history-video-info">
          <h2>{video.title || 'タイトル不明'}</h2>
          <dl><div><dt>チャンネル名</dt><dd>{video.channel_title || '—'}</dd></div><div><dt>公開日</dt><dd>{formatPublishedDate(video.published_at)}</dd></div><div><dt>動画時間</dt><dd>{formatDuration(video.duration)}</dd></div></dl>
        </div>
      </article> : <div className="alert">{videoUnavailable ? 'YouTubeキャッシュに動画情報がありません。視聴履歴は引き続き確認できます。' : '動画情報を取得できませんでした。'}</div>}
      <section className="panel watch-history-dates"><div className="comments-group-heading"><h2>視聴日</h2><span>{watchHistoryComments.length} 件</span></div>{watchHistoryComments.length ? <ul className="watch-history-date-comments">{watchHistoryComments.map(comment => <li key={comment.id}><span>{getWatchDate(comment.content)}</span><button className="button subtle watch-history-delete-button" type="button" disabled={commentSaving} onClick={() => deleteWatchHistoryComment(comment)}>削除</button></li>)}</ul> : <p className="comments-empty">視聴日データがありません。</p>}</section>
      <section className="panel watch-history-comment-editor">
        <div className="comments-group-heading"><h2>新規コメント</h2></div>
        <form onSubmit={createComment}>
          <textarea value={commentContent} onChange={event => setCommentContent(event.target.value)} rows={4} placeholder="この動画へのコメントを入力..." required />
          <div className="watch-history-comment-actions"><button type="submit" className="button primary" disabled={commentSaving || !commentContent.trim()}>{commentSaving ? '保存中...' : 'コメントを登録'}</button></div>
        </form>
      </section>
      <section className="panel watch-history-saved-comments">
        <div className="comments-group-heading"><h2>コメント</h2><span>{comments.length} 件</span></div>
        {commentError && <div className="alert error">{commentError}</div>}
        {commentMessage && <p className="watch-history-comment-success">{commentMessage}</p>}
        {commentsLoading ? <p className="comments-empty">コメントを読み込み中...</p> : comments.length === 0 ? <p className="comments-empty">この動画へのコメントはありません。</p> : <div className="watch-history-saved-comment-list">
          {comments.map((comment, index) => <article className="watch-history-saved-comment" key={comment.id ?? `${videoId}-${index}`}>
            <div className="watch-history-saved-comment-meta"><strong>{comment.author || '投稿者不明'}</strong><span>{comment.created_at || comment.created || ''}</span></div>
            {editingCommentId === comment.id ? <>
              <textarea className="watch-history-comment-edit-input" value={editingContent} onChange={event => setEditingContent(event.target.value)} rows={4} />
              <div className="watch-history-comment-actions">
                <button className="button subtle" type="button" onClick={() => { setEditingCommentId(null); setEditingContent('') }}>キャンセル</button>
                <button className="button primary" type="button" disabled={commentSaving || !editingContent.trim()} onClick={() => saveComment(comment)}>{commentSaving ? '保存中...' : '変更を保存'}</button>
              </div>
            </> : <>
              <p>{comment.content}</p>
              <div className="watch-history-saved-comment-actions">
                <button className="button subtle" type="button" disabled={commentSaving} onClick={() => { setEditingCommentId(comment.id); setEditingContent(comment.content || ''); setCommentError(''); setCommentMessage('') }}>編集</button>
                <button className="button subtle watch-history-delete-button" type="button" disabled={commentSaving} onClick={() => deleteComment(comment)}>削除</button>
              </div>
            </>}
          </article>)}
        </div>}
      </section>
    </>}
  </section>
}

export default App
