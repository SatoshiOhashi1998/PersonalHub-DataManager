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
  const url = `http://localhost:5000/react/MediaPlayer/watch?v=${encodeURIComponent(String(id))}&type=${encodeURIComponent(type)}`
  window.open(url, '_blank', 'noopener,noreferrer')
}

function displayValue(value) {
  if (value == null || value === '') return '—'
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

function App() {
  const [page, setPage] = useState(() => getCurrentRoute().page)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [apiBase, setApiBase] = useState(import.meta.env.VITE_API_BASE_URL || '')
  const [selected, setSelected] = useState(null)
  const [editor, setEditor] = useState(null)
  const [saving, setSaving] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [deleting, setDeleting] = useState(false)

  const navigate = useCallback((next, id) => {
    const path = next === 'dashboard'
      ? `${BASE_PATH}/`
      : id
        ? `${BASE_PATH}/${next}/${encodeURIComponent(id)}`
        : `${BASE_PATH}/${next}`

    window.history.pushState({}, '', path)

    setPage(next)
    setSelected(id || null)
    setSelectedIds([])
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
  useEffect(() => { setSelectedIds([]) }, [page])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return items
    return items.filter(item => Object.values(item).some(value => displayValue(value).toLowerCase().includes(term)))
  }, [items, query])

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
    const message = ['videos', 'musics'].includes(page)
      ? 'このレコードのDBメタデータを削除しますか？\\n実ファイルは削除されません。'
      : 'このレコードを削除しますか？'
    if (id == null || !window.confirm(message)) return
    try {
      await databaseApi.remove(page, id)
      setSelectedIds(current => current.filter(value => value !== String(id)))
      await loadData()
    } catch (err) {
      setError(err.message || '削除に失敗しました。')
    }
  }

  function toggleSelected(id, checked) {
    const key = String(id)
    setSelectedIds(current => checked
      ? (current.includes(key) ? current : [...current, key])
      : current.filter(value => value !== key))
  }

  function toggleAllFiltered(checked) {
    const ids = filtered.map(item => item.id ?? item.video_id).filter(id => id != null).map(String)
    setSelectedIds(current => checked
      ? [...new Set([...current, ...ids])]
      : current.filter(id => !ids.includes(id)))
  }

  async function handleBulkDelete() {
    const ids = selectedIds
    if (!ids.length || !window.confirm(`${ids.length} 件のDBメタデータを削除しますか？\n実ファイルは削除されません。`)) return
    setDeleting(true)
    setError('')
    const failed = []
    try {
      for (const id of ids) {
        try {
          await databaseApi.remove(page, id)
        } catch {
          failed.push(id)
        }
      }
      setSelectedIds([])
      await loadData()
      if (failed.length) setError(`${ids.length - failed.length} 件を削除しました。削除できなかったID: ${failed.join(', ')}`)
    } finally {
      setDeleting(false)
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
          ) : selected ? (
            <DetailPage resource={page} id={selected} onBack={() => navigate(page)} />
          ) : (
            <section className="page-section">
              <PageHeading eyebrow="LIBRARY" title={title} description={page === 'videos' || page === 'musics' ? 'メディア一覧を検索・管理します。削除はDBメタデータのみが対象で、実ファイルは残ります。' : 'データベースのレコードを検索・管理します。'} />
              <div className="toolbar">
                <div className="search-field"><span>⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="キーワードで検索..." /></div>
                <button className="button subtle" onClick={loadData}>↻ 更新</button>
                {['videos', 'musics'].includes(page) && <button className="button danger" onClick={handleBulkDelete} disabled={!selectedIds.length || deleting}>{deleting ? '削除中...' : `選択した ${selectedIds.length} 件を削除`}</button>}
                <button className="button primary toolbar-add" onClick={() => openEditor('create')}>＋ 新規登録</button>
              </div>
              {error && <div className="alert error">{error}<button onClick={() => setError('')}>閉じる</button></div>}
              {loading ? <div className="empty-state"><div className="spinner" />読み込み中...</div> : (
                <div className="panel table-panel">
                  <div className="table-topline"><strong>{resourceLabels[page] || title}一覧</strong><span>{filtered.length} 件</span></div>
                  {filtered.length === 0 ? <div className="empty-state"><div className="empty-icon">⌕</div><strong>データがありません</strong><p>API接続、または検索条件を確認してください。</p></div> : (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            {page === 'videos' || page === 'musics' ? (
                              <>
                                <th className="select-column">
                                  <input
                                    type="checkbox"
                                    aria-label="表示中の全件を選択"
                                    checked={filtered.length > 0 && filtered.every(item => selectedIds.includes(String(item.id ?? item.video_id)))}
                                    onChange={event => toggleAllFiltered(event.target.checked)}
                                  />
                                </th>
                                <th>名前</th>
                                <th>ファイル名</th>
                                <th>フォルダ</th>
                              </>
                            ) : page === 'comments' ? (
                              <>
                                <th>コメント</th>
                                <th>投稿者</th>
                                <th>動画ID</th>
                                <th>種別</th>
                              </>
                            ) : (
                              <>
                                <th>単語</th>
                                <th>意味</th>
                                <th>出典</th>
                                <th>タグ</th>
                              </>
                            )}
                            <th className="actions-heading">操作</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filtered.map((item, index) => {
                            const id = item.id ?? item.video_id ?? index;
                            return (
                              <tr key={id}>
                                {page === 'videos' || page === 'musics' ? (
                                  <td className="select-column">
                                    <input
                                      type="checkbox"
                                      aria-label={`${displayValue(item.original_name || item.filetitle || id)}を選択`}
                                      checked={selectedIds.includes(String(id))}
                                      onChange={event => toggleSelected(id, event.target.checked)}
                                    />
                                  </td>
                                ) : null}
                                {page === 'videos' || page === 'musics' ? (
                                  <>
                                    <td>
                                      <button className="text-link" onClick={() => navigate(page, id)}>
                                        {displayValue(item.filetitle || item.original_name || item.new_name || item.name)}
                                      </button>
                                    </td>
                                    <td>{displayValue(item.filename || item.new_name)}</td>
                                    <td className="path-cell">{displayValue(item.dirpath || item.path)}</td>
                                  </>
                                ) : page === 'comments' ? (
                                  <>
                                    <td className="content-cell">{displayValue(item.content)}</td>
                                    <td>{displayValue(item.author)}</td>
                                    <td>{displayValue(item.video_id)}</td>
                                    <td>{displayValue(item.media_type)}</td>
                                  </>
                                ) : (
                                  <>
                                    <td><strong>{displayValue(item.word)}</strong></td>
                                    <td className="content-cell">{displayValue(item.meaning)}</td>
                                    <td>{displayValue(item.source)}</td>
                                    <td><span className="tag">{displayValue(item.tag)}</span></td>
                                  </>
                                )}
                                <td>
                                  <div className="row-actions">
                                    {(page === 'videos' || page === 'musics') && (
                                      <button className="icon-button" title="MediaPlayerで再生" onClick={() => openMediaPlayer(item.id, page === 'musics' ? 'audio' : 'video')}>▶</button>
                                    )}
                                    {page === 'comments' && item.video_id && (
                                      <button className="icon-button" title="紐づく動画をMediaPlayerで再生" onClick={() => openMediaPlayer(item.video_id, getCommentMediaType(item.media_type))}>▶</button>
                                    )}
                                    <button className="icon-button" title="詳細" onClick={() => navigate(page, id)}>↗</button>
                                    <button className="icon-button" title="編集" onClick={() => openEditor('edit', item)}>✎</button>
                                    <button className="icon-button danger" title="DBメタデータを削除（実ファイルは残ります）" onClick={() => handleDelete(item)}>×</button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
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

export default App
