import { useEffect, useMemo, useState } from 'react'
import { getMyTubeUrl, getWatchLaterVideos, refreshWatchLaterVideos, removeWatchLaterVideo, subscribeWatchLater } from '../watchLaterStorage.js'
import { enrichWatchLaterVideos } from '../watchLaterMetadata.js'
import './watchLaterPage.css'

function formatAddedAt(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('ja-JP')
}

export default function WatchLaterPage() {
  const [videos, setVideos] = useState(() => getWatchLaterVideos())
  const [metadata, setMetadata] = useState([])
  const [query, setQuery] = useState('')
  const [channelFilter, setChannelFilter] = useState('')
  const [tagFilter, setTagFilter] = useState('')
  const [groupFilter, setGroupFilter] = useState('all')
  const [sortOrder, setSortOrder] = useState('newest')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const sync = async (items) => {
      setVideos(items)
      const enriched = await enrichWatchLaterVideos(items)
      if (active) setMetadata(enriched)
    }
    refreshWatchLaterVideos().then(sync).catch(() => {
      if (active) setError('あとでみる一覧を取得できませんでした。PersonalHub APIの接続を確認してください。')
    })
    const unsubscribe = subscribeWatchLater((items) => { sync(items).catch(() => {}) })
    return () => { active = false; unsubscribe() }
  }, [])

  const channels = useMemo(() => {
    const values = new Map()
    metadata.filter((video) => video.cacheExists && video.channelId).forEach((video) => values.set(video.channelId, video.channelName))
    return [...values].sort((a, b) => a[1].localeCompare(b[1], 'ja'))
  }, [metadata])
  const tags = useMemo(() => [...new Set(metadata.flatMap((video) => video.tags))].sort((a, b) => a.localeCompare(b, 'ja')), [metadata])
  const filtered = useMemo(() => {
    const keyword = query.trim().toLocaleLowerCase()
    return metadata.filter((video) => {
      if (groupFilter === 'unclassified' && video.cacheExists) return false
      if (groupFilter === 'classified' && !video.cacheExists) return false
      if (channelFilter && video.channelId !== channelFilter) return false
      if (tagFilter && !video.tags.includes(tagFilter)) return false
      if (keyword && ![video.title, video.channelName, video.videoId, ...video.tags].some((value) => String(value || '').toLocaleLowerCase().includes(keyword))) return false
      return true
    }).sort((a, b) => {
      const diff = new Date(a.addedAt || 0).getTime() - new Date(b.addedAt || 0).getTime()
      return sortOrder === 'newest' ? -diff : diff
    })
  }, [metadata, query, channelFilter, tagFilter, groupFilter, sortOrder])

  const classified = filtered.filter((video) => video.cacheExists)
  const unclassified = filtered.filter((video) => !video.cacheExists)

  async function handleRemove(video) {
    if (!window.confirm(`「${video.title || video.videoId}」をあとでみるから削除しますか？`)) return
    try {
      const nextVideos = await removeWatchLaterVideo(video.videoId)
      setVideos(nextVideos)
      setMetadata(await enrichWatchLaterVideos(nextVideos))
      setError('')
    } catch {
      setError('あとでみるの削除に失敗しました。PersonalHub APIの接続を確認してください。')
    }
  }

  function renderCards(items) {
    return <div className="watch-later-grid">{items.map((video) => <article className="panel watch-later-card" key={video.videoId}>
      <a className="watch-later-main" href={getMyTubeUrl(video.videoId)} target="_blank" rel="noreferrer">
        <div className="watch-later-thumbnail">{video.thumbnailUrl ? <img src={video.thumbnailUrl} alt="" loading="lazy" /> : <span>▶</span>}</div>
        <div className="watch-later-info"><h2>{video.title || 'タイトル不明'}</h2>{video.channelName && <span>{video.channelName}</span>}
          <small>追加：{formatAddedAt(video.addedAt)}</small>
          {video.tags.length > 0 && <div className="watch-later-tags">{video.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>}
        </div>
      </a>
      <div className="watch-later-actions">
        <a className="button primary" href={getMyTubeUrl(video.videoId)} target="_blank" rel="noreferrer">▶ MyTube</a>
        {video.videoUrl && <a className="button subtle" href={video.videoUrl} target="_blank" rel="noreferrer">YouTube ↗</a>}
        <button className="button subtle watch-later-delete" type="button" onClick={() => handleRemove(video)}>削除</button>
      </div>
    </article>)}</div>
  }

  return <section className="page-section watch-later-page">
    <div className="page-heading"><div className="eyebrow">YOUR VIDEO LIST</div><h1>あとでみる</h1><p>PersonalHubのYouTube Cache・チャンネルタグと連携した動画一覧です。</p></div>
    {error && <div className="alert error" role="alert">{error}</div>}
    <div className="watch-later-filters panel">
      <label>検索<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="動画タイトル・チャンネル名・タグ・動画ID" /></label>
      <label>チャンネル<select value={channelFilter} onChange={(event) => setChannelFilter(event.target.value)}><option value="">すべて</option>{channels.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label>タグ<select value={tagFilter} onChange={(event) => setTagFilter(event.target.value)}><option value="">すべて</option>{tags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}</select></label>
      <label>分類<select value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)}><option value="all">すべて</option><option value="classified">分類済み</option><option value="unclassified">未分類</option></select></label>
      <label>並び順<select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}><option value="newest">追加日時：新しい順</option><option value="oldest">追加日時：古い順</option></select></label>
      <button className="button subtle" type="button" onClick={() => { setQuery(''); setChannelFilter(''); setTagFilter(''); setGroupFilter('all'); setSortOrder('newest') }}>条件をクリア</button>
    </div>
    <div className="watch-later-toolbar"><strong>検索結果</strong><span>{filtered.length.toLocaleString('ja-JP')} 件</span></div>
    {filtered.length === 0 ? <div className="panel empty-state watch-later-empty"><strong>該当する動画はありません</strong><p>検索条件やフィルターを変更してください。</p></div> : <>
      {classified.length > 0 && <section className="watch-later-result-group"><h2>分類済み <span>{classified.length} 件</span></h2>{renderCards(classified)}</section>}
      {unclassified.length > 0 && <section className="watch-later-result-group is-unclassified"><h2>未分類（YouTube Cache未登録） <span>{unclassified.length} 件</span></h2><p>Cacheに動画情報がないため、あとでみるに保存された情報で表示しています。</p>{renderCards(unclassified)}</section>}
    </>}
  </section>
}
