import { useEffect, useState } from 'react'
import {
  fetchYouTubeVideoCache,
  fetchYouTubeVideoCacheDetail,
} from '../api'
import './youtube-cache.css'

const PAGE_SIZE = 30

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatDuration(seconds) {
  if (seconds == null) return '—'
  const value = Number(seconds)
  if (!Number.isFinite(value)) return '—'
  const hours = Math.floor(value / 3600)
  const minutes = Math.floor((value % 3600) / 60)
  const remainingSeconds = value % 60
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`
    : `${minutes}:${String(remainingSeconds).padStart(2, '0')}`
}

function VideoDetail({ video, loading, error, onClose }) {
  if (!video && !loading && !error) return null

  return (
    <aside className="cache-detail" aria-label="動画キャッシュ詳細">
      <div className="cache-detail-header">
        <h2>キャッシュ詳細</h2>
        <button className="cache-icon-button" type="button" onClick={onClose} aria-label="詳細を閉じる">×</button>
      </div>
      {loading && <p className="cache-message">詳細を読み込んでいます...</p>}
      {error && <p className="cache-error" role="alert">{error}</p>}
      {video && (
        <>
          <img
            className="cache-detail-thumbnail"
            src={video.thumbnail_high || video.thumbnail_medium || video.thumbnail_default || ''}
            alt=""
            onError={(event) => { event.currentTarget.style.visibility = 'hidden' }}
          />
          <h3>{video.title}</h3>
          <dl className="cache-detail-list">
            <div><dt>動画ID</dt><dd>{video.video_id}</dd></div>
            <div><dt>チャンネル</dt><dd>{video.channel_title || '—'}</dd></div>
            <div><dt>チャンネルID</dt><dd>{video.channel_id || '—'}</dd></div>
            <div><dt>公開日時</dt><dd>{formatDate(video.published_at)}</dd></div>
            <div><dt>再生時間</dt><dd>{formatDuration(video.duration)}</dd></div>
          </dl>
          <a
            className="youtube-watch-link"
            href={`https://www.youtube.com/watch?v=${encodeURIComponent(video.video_id)}`}
            target="_blank"
            rel="noreferrer"
          >
            YouTubeで開く ↗
          </a>
        </>
      )}
    </aside>
  )
}

export default function YouTubeCachePage() {
  const [query, setQuery] = useState('')
  const [appliedQuery, setAppliedQuery] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetchYouTubeVideoCache({
      page,
      perPage: PAGE_SIZE,
      query: appliedQuery,
      signal: controller.signal,
    })
      .then(setResult)
      .catch((fetchError) => {
        if (fetchError.name !== 'AbortError') setError(fetchError.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [page, appliedQuery])

  useEffect(() => {
    if (!selectedId) return undefined

    const controller = new AbortController()
    fetchYouTubeVideoCacheDetail(selectedId, { signal: controller.signal })
      .then(setDetail)
      .catch((fetchError) => {
        if (fetchError.name !== 'AbortError') setDetailError(fetchError.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false)
      })

    return () => controller.abort()
  }, [selectedId])

  const pagination = result?.pagination
  const summary = result?.summary

  function handleSearch(event) {
    event.preventDefault()
    const nextQuery = query.trim()
    if (page !== 1 || appliedQuery !== nextQuery) setLoading(true)
    setPage(1)
    setError('')
    setDetail(null)
    setDetailLoading(false)
    setSelectedId('')
    setAppliedQuery(nextQuery)
  }

  function changePage(nextPage) {
    if (!pagination) return
    if (nextPage < 1 || nextPage > pagination.total_pages) return
    setLoading(true)
    setError('')
    setPage(nextPage)
  }

  function selectVideo(videoId) {
    if (selectedId === videoId) return
    setDetail(null)
    setDetailLoading(true)
    setDetailError('')
    setSelectedId(videoId)
  }

  return (
    <section className="page-section cache-page">
      <p className="eyebrow">DATA MANAGER / YOUTUBE CACHE</p>
      <h1>YouTubeキャッシュ</h1>
      <p className="page-description">
        YouTube Data APIから取得してSQLiteに保存した動画情報を確認できます。
      </p>

      <div className="cache-summary">
        <article className="cache-summary-card">
          <span>動画キャッシュ</span>
          <strong>{summary ? summary.videos.toLocaleString('ja-JP') : '—'}</strong>
          <small>件</small>
        </article>
        <article className="cache-summary-card">
          <span>チャンネルキャッシュ</span>
          <strong>{summary ? summary.channels.toLocaleString('ja-JP') : '—'}</strong>
          <small>件</small>
        </article>
      </div>

      <form className="cache-toolbar" onSubmit={handleSearch}>
        <label className="cache-search">
          <span className="sr-only">動画ID・タイトル・チャンネル名で検索</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="動画ID・タイトル・チャンネル名で検索"
          />
        </label>
        <button className="primary-button" type="submit">検索</button>
        {appliedQuery && (
          <button
            className="secondary-button"
            type="button"
            onClick={() => { setQuery(''); setAppliedQuery(''); setPage(1); setLoading(true); setError('') }}
          >
            クリア
          </button>
        )}
      </form>

      {error && <p className="cache-error" role="alert">{error}</p>}

      <div className={selectedId ? 'cache-layout has-detail' : 'cache-layout'}>
        <div className="cache-list-panel">
          <div className="cache-list-heading">
            <h2>動画一覧</h2>
            <span>{pagination ? `${pagination.total.toLocaleString('ja-JP')} 件` : '—'}</span>
          </div>

          <div className="cache-table-wrap">
            <table className="cache-table">
              <thead>
                <tr>
                  <th>動画</th>
                  <th>チャンネル</th>
                  <th>公開日時</th>
                  <th>再生時間</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr><td colSpan="4" className="cache-empty">読み込み中...</td></tr>
                )}
                {!loading && !error && result?.items.length === 0 && (
                  <tr><td colSpan="4" className="cache-empty">キャッシュが見つかりません。</td></tr>
                )}
                {!loading && result?.items.map((video) => (
                  <tr
                    key={video.video_id}
                    className={selectedId === video.video_id ? 'selected' : ''}
                  >
                    <td>
                      <button
                        className="cache-video-button"
                        type="button"
                        onClick={() => selectVideo(video.video_id)}
                      >
                        <img
                          src={video.thumbnail_medium || video.thumbnail_default || ''}
                          alt=""
                          loading="lazy"
                          onError={(event) => { event.currentTarget.style.visibility = 'hidden' }}
                        />
                        <span>
                          <strong>{video.title}</strong>
                          <small>{video.video_id}</small>
                        </span>
                      </button>
                    </td>
                    <td>{video.channel_title || '—'}</td>
                    <td>{formatDate(video.published_at)}</td>
                    <td>{formatDuration(video.duration)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="cache-pagination">
            <span>{pagination ? `${pagination.page} / ${Math.max(pagination.total_pages, 1)} ページ` : ''}</span>
            <div>
              <button
                className="secondary-button"
                type="button"
                disabled={!pagination || page <= 1 || loading}
                onClick={() => changePage(page - 1)}
              >
                前へ
              </button>
              <button
                className="secondary-button"
                type="button"
                disabled={!pagination || page >= pagination.total_pages || loading}
                onClick={() => changePage(page + 1)}
              >
                次へ
              </button>
            </div>
          </div>
        </div>

        {selectedId && (
          <VideoDetail
            video={detail}
            loading={detailLoading}
            error={detailError}
            onClose={() => { setSelectedId(''); setDetail(null); setDetailLoading(false); setDetailError('') }}
          />
        )}
      </div>
    </section>
  )
}
