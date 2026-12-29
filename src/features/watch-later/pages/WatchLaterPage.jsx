import { useEffect, useState } from 'react'
import {
  getMyTubeUrl,
  getWatchLaterVideos,
  refreshWatchLaterVideos,
  removeWatchLaterVideo,
  subscribeWatchLater,
} from '../watchLaterStorage.js'

function formatAddedAt(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('ja-JP')
}

export default function WatchLaterPage() {
  const [videos, setVideos] = useState(() => getWatchLaterVideos())
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    refreshWatchLaterVideos()
      .then((items) => { if (active) setVideos(items) })
      .catch(() => { if (active) setError('あとでみる一覧を取得できませんでした。PersonalHub APIの接続を確認してください。') })
    const unsubscribe = subscribeWatchLater(() => setVideos(getWatchLaterVideos()))
    return () => { active = false; unsubscribe() }
  }, [])

  async function handleRemove(video) {
    if (!window.confirm(`「${video.title || video.videoId}」をあとでみるから削除しますか？`)) return
    try {
      const nextVideos = await removeWatchLaterVideo(video.videoId)
      setVideos(nextVideos)
      setError('')
    } catch {
      setError('あとでみるの削除に失敗しました。PersonalHub APIの接続を確認してください。')
    }
  }

  return (
    <section className="page-section watch-later-page">
      <div className="page-heading">
        <div className="eyebrow">YOUR VIDEO LIST</div>
        <h1>あとでみる</h1>
        <p>V-Portalと共有している、あとで視聴したい動画の一覧です。</p>
      </div>
      {error && <div className="alert error" role="alert">{error}</div>}
      <div className="watch-later-toolbar">
        <strong>保存した動画</strong>
        <span>{videos.length.toLocaleString('ja-JP')} 件</span>
      </div>
      {videos.length === 0 ? (
        <div className="panel empty-state watch-later-empty">
          <div className="empty-icon">◷</div>
          <strong>あとでみる動画はありません</strong>
          <p>V-Portalで動画を「あとでみる」に追加すると、ここにも表示されます。</p>
        </div>
      ) : (
        <div className="watch-later-grid">
          {videos.map((video) => (
            <article className="panel watch-later-card" key={video.videoId}>
              <a className="watch-later-main" href={getMyTubeUrl(video.videoId)} target="_blank" rel="noreferrer">
                <div className="watch-later-thumbnail">
                  {video.thumbnailUrl ? <img src={video.thumbnailUrl} alt="" loading="lazy" /> : <span>▶</span>}
                </div>
                <div className="watch-later-info">
                  <h2>{video.title || 'タイトル不明'}</h2>
                  {video.channelName && <span>{video.channelName}</span>}
                  <small>追加：{formatAddedAt(video.addedAt)}</small>
                </div>
              </a>
              <div className="watch-later-actions">
                <a className="button primary" href={getMyTubeUrl(video.videoId)} target="_blank" rel="noreferrer">▶ MyTube</a>
                {video.videoUrl && <a className="button subtle" href={video.videoUrl} target="_blank" rel="noreferrer">YouTube ↗</a>}
                <button className="button subtle watch-later-delete" type="button" onClick={() => handleRemove(video)}>削除</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
