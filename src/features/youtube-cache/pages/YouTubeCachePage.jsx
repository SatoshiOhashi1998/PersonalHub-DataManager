import { useEffect, useState } from 'react'
import {
  fetchYouTubeVideoCache,
  fetchYouTubeVideoCacheDetail,
  fetchYouTubeCacheChannels,
  refreshYouTubeVideoCache,
  fetchYouTubeVideoComments,
  exportYouTubeChannelComments,
  exportYouTubeTagComments,
  fetchYouTubeChannelTags,
  addYouTubeChannelTag,
  renameYouTubeChannelTag,
  deleteYouTubeChannelTag,
} from '../api'
import { addWatchLaterVideo, getWatchLaterVideos, subscribeWatchLater } from '../../watch-later/watchLaterStorage.js'
import ChannelTagBulkEditor from '../components/ChannelTagBulkEditor'
import FilterableSelect from '../../../shared/components/FilterableSelect'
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
  const [comments, setComments] = useState([])
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [commentsError, setCommentsError] = useState('')
  const [watchLaterSaved, setWatchLaterSaved] = useState(false)
  const [watchLaterMessage, setWatchLaterMessage] = useState('')

  useEffect(() => {
    if (!video?.video_id) {
      setComments([])
      return undefined
    }

    const controller = new AbortController()
    setCommentsLoading(true)
    setCommentsError('')
    fetchYouTubeVideoComments(video.video_id, { signal: controller.signal })
      .then(setComments)
      .catch((fetchError) => {
        if (fetchError.name !== 'AbortError') {
          setCommentsError(fetchError.message)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCommentsLoading(false)
      })

    return () => controller.abort()
  }, [video?.video_id])

  useEffect(() => {
    const syncWatchLater = () => {
      const saved = video?.video_id
        ? getWatchLaterVideos().some((item) => item.videoId === video.video_id)
        : false
      setWatchLaterSaved(saved)
    }

    syncWatchLater()
    setWatchLaterMessage('')
    return subscribeWatchLater(syncWatchLater)
  }, [video?.video_id])

  function handleAddToWatchLater() {
    if (!video?.video_id) return

    try {
      const added = addWatchLaterVideo({
        videoId: video.video_id,
        title: video.title,
        channelName: video.channel_title,
        thumbnailUrl: video.thumbnail_high || video.thumbnail_medium || video.thumbnail_default || '',
        videoUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(video.video_id)}`,
      })
      setWatchLaterSaved(true)
      setWatchLaterMessage(added ? 'あとでみるに追加しました。' : 'この動画はすでにあとでみるに登録されています。')
    } catch {
      setWatchLaterMessage('LocalStorageへの保存に失敗しました。ブラウザの設定を確認してください。')
    }
  }

  if (!video && !loading && !error) return null

  return (
    <aside className="cache-detail" aria-label="動画キャッシュ詳細">
      <div className="cache-detail-header">
        <h2>キャッシュ詳細</h2>
        <button className="cache-icon-button" type="button" onClick={onClose} aria-label="詳細を閉じる">×</button>
      </div>
      {loading && <p className="cache-message">詳細を読み込んでいます...</p>}
      <details className="cache-advanced-item">
        <summary>
          <span>チャンネルコメントをMarkdown出力</span>
          <small>チャンネルを指定してコメントをまとめて出力</small>
        </summary>
              <form className="cache-refresh-panel" onSubmit={handleExportComments}>
        <div className="cache-refresh-heading">
          <div>
            <h2>チャンネルコメントをMarkdown出力</h2>
            <p>選択したチャンネルの動画に紐づくPersonalHubコメントを動画ごとにまとめて出力します。</p>
          </div>
        </div>
        <div className="cache-filter-grid">
          <label className="cache-filter-field">
            <span>チャンネルの指定方法</span>
            <FilterableSelect value={exportMode} onChange={(event) => setExportMode(event.target.value)}>
              <option value="select">キャッシュ済みリストから選択</option>
              <option value="manual">チャンネルIDを直接入力</option>
            </FilterableSelect>
          </label>
          {exportMode === 'select' ? (
            <label className="cache-filter-field">
              <span>チャンネル</span>
              <FilterableSelect value={exportChannelId} onChange={(event) => setExportChannelId(event.target.value)}>
                <option value="">チャンネルを選択してください</option>
                {sortedChannels.map((channel) => (
                  <option key={channel.channel_id} value={channel.channel_id}>
                    {channel.channel_title}（{Number(channel.video_count).toLocaleString('ja-JP')}件）
                  </option>
                ))}
              </FilterableSelect>
            </label>
          ) : (
            <label className="cache-filter-field">
              <span>YouTubeチャンネルID</span>
              <input
                type="text"
                value={manualExportChannelId}
                onChange={(event) => setManualExportChannelId(event.target.value)}
                placeholder="UCから始まるチャンネルID"
                autoComplete="off"
              />
            </label>
          )}
        </div>
        <p className="cache-refresh-note">出力先はPersonalHubのCHANNEL_EXPORT_DIRで指定します。コメントがない動画はMarkdownに含めません。</p>
        {exportError && <p className="cache-error" role="alert">{exportError}</p>}
        {exportResult && (
          <div className="cache-refresh-result" role="status">
            <strong>{exportResult.channel_title || exportResult.channel_id} の出力が完了しました</strong>
            <span>対象動画 {exportResult.video_count.toLocaleString('ja-JP')} 件</span>
            <span>コメント {exportResult.comment_count.toLocaleString('ja-JP')} 件</span>
            <span>出力先: {exportResult.file_path}</span>
          </div>
        )}
        <div className="cache-search-actions">
          <button className="primary-button" type="submit" disabled={exporting}>
            {exporting ? '出力中...' : 'コメントをMarkdown出力'}
          </button>
        </div>
      </form>
      </details>

      <details className="cache-advanced-item">
        <summary>
          <span>タグ単位でコメントをMarkdown出力</span>
          <small>同じタグが付いたチャンネルのコメントをまとめて出力</small>
        </summary>
              <form className="cache-refresh-panel" onSubmit={handleExportTagComments}>
        <div className="cache-refresh-heading">
          <div>
            <h2>タグ単位でコメントをMarkdown出力</h2>
            <p>選択したタグが登録された全チャンネルのコメントを、チャンネル・動画ごとにまとめて出力します。</p>
          </div>
        </div>
        <div className="cache-filter-grid">
          <label className="cache-filter-field">
            <span>タグ</span>
            <FilterableSelect value={tagExportTag} onChange={(event) => setTagExportTag(event.target.value)}>
              <option value="">タグを選択してください</option>
              {availableTags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
            </FilterableSelect>
          </label>
        </div>
        <p className="cache-refresh-note">出力先はPersonalHubのCHANNEL_EXPORT_DIRです。視聴日コメントは除外され、コメントがある動画のみ出力します。</p>
        {tagExportError && <p className="cache-error" role="alert">{tagExportError}</p>}
        {tagExportResult && (
          <div className="cache-refresh-result" role="status">
            <strong>「{tagExportResult.tag}」のコメント出力が完了しました</strong>
            <span>対象チャンネル {tagExportResult.channel_count.toLocaleString('ja-JP')} 件</span>
            <span>対象動画 {tagExportResult.video_count.toLocaleString('ja-JP')} 件</span>
            <span>コメント {tagExportResult.comment_count.toLocaleString('ja-JP')} 件</span>
            <span>出力先: {tagExportResult.file_path}</span>
          </div>
        )}
        <div className="cache-search-actions">
          <button className="primary-button" type="submit" disabled={tagExporting || !tagExportTag}>
            {tagExporting ? '出力中...' : 'タグのコメントをMarkdown出力'}
          </button>
        </div>
      </form>
      </details>

      <details className="cache-advanced-item">
        <summary>
          <span>チャンネルタグを管理</span>
          <small>タグの追加・編集・削除・一括操作</small>
        </summary>
              <section className="cache-refresh-panel cache-channel-tags-panel">
        <div className="cache-refresh-heading">
          <div>
            <h2>チャンネルタグを管理</h2>
            <p>個別編集・タグ検索・複数チャンネルへの一括操作をまとめて管理できます。</p>
          </div>
        </div>
        <label className="cache-filter-field cache-tags-channel-select">
          <span>チャンネル</span>
          <FilterableSelect value={tagChannelId} onChange={(event) => {
            setTagChannelId(event.target.value)
            setEditingTag('')
            setEditedTag('')
          }}>
            <option value="">チャンネルを選択してください</option>
            {sortedChannels.map((channel) => (
              <option key={channel.channel_id} value={channel.channel_id}>
                {channel.channel_title}（{Number(channel.video_count).toLocaleString('ja-JP')}件）
              </option>
            ))}
          </FilterableSelect>
        </label>

        {!tagChannelId && (
          <p className="cache-tags-empty">チャンネルを選択すると、登録済みタグの確認や追加・編集・削除ができます。</p>
        )}
        {tagsLoading && <p className="cache-message">タグを読み込んでいます...</p>}
        {tagsError && <p className="cache-error" role="alert">{tagsError}</p>}
        {tagChannelId && !tagsLoading && (
          <>
            {channelTags.length === 0 ? (
              <p className="cache-tags-empty">このチャンネルにはタグがありません。</p>
            ) : (
              <ul className="cache-channel-tag-list">
                {channelTags.map((tag) => (
                  <li key={tag}>
                    {editingTag === tag ? (
                      <form className="cache-tag-edit-form" onSubmit={(event) => handleRenameTag(event, tag)}>
                        <input
                          aria-label={`${tag}の新しい名前`}
                          value={editedTag}
                          onChange={(event) => setEditedTag(event.target.value)}
                          autoFocus
                        />
                        <button className="primary-button" type="submit" disabled={tagSaving}>保存</button>
                        <button className="secondary-button" type="button" onClick={() => {
                          setEditingTag('')
                          setEditedTag('')
                        }}>キャンセル</button>
                      </form>
                    ) : (
                      <>
                        <span className="cache-channel-tag">{tag}</span>
                        <div className="cache-tag-actions">
                          <button className="secondary-button" type="button" disabled={tagSaving} onClick={() => {
                            setEditingTag(tag)
                            setEditedTag(tag)
                            setTagsError('')
                          }}>編集</button>
                          <button className="secondary-button" type="button" disabled={tagSaving} onClick={() => handleDeleteTag(tag)}>削除</button>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        <form className="cache-tag-add-form" onSubmit={handleAddTag}>
          <label className="cache-filter-field">
            <span>新しいタグ</span>
            <input
              value={tagInput}
              onChange={(event) => setTagInput(event.target.value)}
              placeholder="タグ名を入力"
              maxLength={50}
              disabled={!tagChannelId || tagSaving}
            />
          </label>
          <button className="primary-button" type="submit" disabled={!tagChannelId || tagSaving || !tagInput.trim()}>
            {tagSaving ? '保存中...' : 'タグを追加'}
          </button>
        </form>

      <ChannelTagBulkEditor
        channels={channels}
        onChannelsUpdated={(updates) => {
          setChannels((current) => current.map((channel) => (
            updates.has(channel.channel_id)
              ? { ...channel, tags: updates.get(channel.channel_id) }
              : channel
          )))
          if (updates.has(tagChannelId)) {
            setChannelTags(updates.get(tagChannelId))
          }
        }}
        onSelectChannel={(selectedChannelId) => {
          setTagChannelId(selectedChannelId)
          setEditingTag('')
          setEditedTag('')
        }}
      />
      </section>
      </details>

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
          <div className="cache-detail-links">
            <a
              className="youtube-watch-link"
              href={`${window.location.origin}/react/MediaPlayer/watch?v=${encodeURIComponent(video.video_id)}&type=youtube`}
              target="_blank"
              rel="noreferrer"
            >
              MyTubeで開く ↗
            </a>
            <a
              className="youtube-watch-link"
              href={`https://www.youtube.com/watch?v=${encodeURIComponent(video.video_id)}`}
              target="_blank"
              rel="noreferrer"
            >
              YouTubeで開く ↗
            </a>
          </div>
          <div className="cache-detail-watch-later">
            <button
              className="primary-button"
              type="button"
              onClick={handleAddToWatchLater}
              disabled={watchLaterSaved}
            >
              {watchLaterSaved ? '✓ あとでみるに追加済み' : '＋ あとでみるに追加'}
            </button>
            {watchLaterMessage && <p className="cache-message" role="status">{watchLaterMessage}</p>}
          </div>
          <section className="cache-detail-comments" aria-label="動画コメント">
            <h4>コメント <span>{comments.length}</span></h4>
            {commentsLoading && <p className="cache-message">コメントを読み込んでいます...</p>}
            {commentsError && <p className="cache-error" role="alert">{commentsError}</p>}
            {!commentsLoading && !commentsError && comments.length === 0 && (
              <p className="cache-comments-empty">コメントはありません。</p>
            )}
            {!commentsLoading && comments.length > 0 && (
              <ul>
                {comments.map((comment) => (
                  <li key={comment.id}>
                    <div className="cache-comment-meta">
                      <strong>{comment.author || 'ゲスト'}</strong>
                      <time dateTime={comment.created_at}>{formatDate(comment.created_at)}</time>
                      <span>{comment.media_type || '—'}</span>
                    </div>
                    <p>{comment.content}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </aside>
  )
}

export default function YouTubeCachePage() {
  const [query, setQuery] = useState('')
  const [appliedQuery, setAppliedQuery] = useState('')
  const [searchField, setSearchField] = useState('all')
  const [channelId, setChannelId] = useState('')
  const [tagFilter, setTagFilter] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [sortBy, setSortBy] = useState('published_at')
  const [sortOrder, setSortOrder] = useState('desc')
  const [appliedFilters, setAppliedFilters] = useState({
    searchField: 'all', channelId: '', tag: '', startDate: '', endDate: '',
    sortBy: 'published_at', sortOrder: 'desc',
  })
  const [channels, setChannels] = useState([])
  const [filterError, setFilterError] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [refreshMode, setRefreshMode] = useState('select')
  const [refreshChannelId, setRefreshChannelId] = useState('')
  const [manualChannelId, setManualChannelId] = useState('')
  const [refreshStartDate, setRefreshStartDate] = useState('')
  const [refreshEndDate, setRefreshEndDate] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState('')
  const [refreshResult, setRefreshResult] = useState(null)
  const [cacheReload, setCacheReload] = useState(0)
  const [exportMode, setExportMode] = useState('select')
  const [exportChannelId, setExportChannelId] = useState('')
  const [manualExportChannelId, setManualExportChannelId] = useState('')
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const [exportResult, setExportResult] = useState(null)
  const [tagExportTag, setTagExportTag] = useState('')
  const [tagExporting, setTagExporting] = useState(false)
  const [tagExportError, setTagExportError] = useState('')
  const [tagExportResult, setTagExportResult] = useState(null)
  const [tagChannelId, setTagChannelId] = useState('')
  const [channelTags, setChannelTags] = useState([])
  const [tagsLoading, setTagsLoading] = useState(false)
  const [tagsError, setTagsError] = useState('')
  const [tagInput, setTagInput] = useState('')
  const [tagSaving, setTagSaving] = useState(false)
  const [editingTag, setEditingTag] = useState('')
  const [editedTag, setEditedTag] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetchYouTubeVideoCache({
      page,
      perPage: PAGE_SIZE,
      query: appliedQuery,
      ...appliedFilters,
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
  }, [page, appliedQuery, appliedFilters, cacheReload])

  useEffect(() => {
    const controller = new AbortController()
    fetchYouTubeCacheChannels({ signal: controller.signal })
      .then(setChannels)
      .catch((fetchError) => {
        if (fetchError.name !== 'AbortError') setFilterError(fetchError.message)
      })
    return () => controller.abort()
  }, [])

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

  useEffect(() => {
    // Keep the current selection when the channel list is refreshed.
    // Do not select a channel automatically on initial load.
    if (
      tagChannelId
      && channels.length > 0
      && !channels.some((channel) => channel.channel_id === tagChannelId)
    ) {
      setTagChannelId('')
    }
  }, [tagChannelId, channels])

  useEffect(() => {
    if (!tagChannelId) {
      setChannelTags([])
      return undefined
    }

    const controller = new AbortController()
    setTagsLoading(true)
    setTagsError('')
    fetchYouTubeChannelTags(tagChannelId, { signal: controller.signal })
      .then((data) => setChannelTags(data.tags || []))
      .catch((fetchError) => {
        if (fetchError.name !== 'AbortError') setTagsError(fetchError.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setTagsLoading(false)
      })

    return () => controller.abort()
  }, [tagChannelId])

  const pagination = result?.pagination
  const summary = result?.summary
  const sortedChannels = [...channels].sort((a, b) =>
    Number(b.video_count) - Number(a.video_count)
    || String(a.channel_title || '').localeCompare(String(b.channel_title || ''), 'ja')
  )
  const availableTags = [...new Set(
    channels.flatMap((channel) => Array.isArray(channel.tags) ? channel.tags : [])
  )].sort((a, b) => String(a).localeCompare(String(b), 'ja'))

  function handleSearch(event) {
    event.preventDefault()
    const nextQuery = query.trim()
    if (startDate && endDate && startDate > endDate) {
      setFilterError('開始日は終了日以前の日付を指定してください。')
      return
    }
    setLoading(true)
    setPage(1)
    setError('')
    setFilterError('')
    setDetail(null)
    setDetailLoading(false)
    setSelectedId('')
    setAppliedQuery(nextQuery)
    setAppliedFilters({ searchField, channelId, tag: tagFilter, startDate, endDate, sortBy, sortOrder })
  }

  async function handleRefresh(event) {
    event.preventDefault()
    const targetChannelId = refreshMode === 'select'
      ? refreshChannelId
      : manualChannelId.trim()

    if (!targetChannelId) {
      setRefreshError('チャンネルを指定してください。')
      return
    }
    if (!/^UC[A-Za-z0-9_-]{22}$/.test(targetChannelId)) {
      setRefreshError('有効なYouTubeチャンネルIDを入力してください。')
      return
    }
    if (!refreshStartDate || !refreshEndDate) {
      setRefreshError('取得期間の開始日と終了日を指定してください。')
      return
    }
    if (refreshStartDate > refreshEndDate) {
      setRefreshError('開始日は終了日以前の日付を指定してください。')
      return
    }

    setRefreshing(true)
    setRefreshError('')
    setRefreshResult(null)
    try {
      const result = await refreshYouTubeVideoCache({
        channelId: targetChannelId,
        startDate: refreshStartDate,
        endDate: refreshEndDate,
      })
      setRefreshResult(result)
      setLoading(true)
      setPage(1)
      setCacheReload((value) => value + 1)
      const updatedChannels = await fetchYouTubeCacheChannels()
      setChannels(updatedChannels)
      if (refreshMode === 'select' && !refreshChannelId) {
        setRefreshChannelId(targetChannelId)
      }
    } catch (refreshRequestError) {
      setRefreshError(refreshRequestError.message)
    } finally {
      setRefreshing(false)
    }
  }

  async function handleExportComments(event) {
    event.preventDefault()
    const targetChannelId = exportMode === 'select'
      ? exportChannelId
      : manualExportChannelId.trim()

    if (!targetChannelId) {
      setExportError('チャンネルを指定してください。')
      return
    }
    if (!/^UC[A-Za-z0-9_-]{22}$/.test(targetChannelId)) {
      setExportError('有効なYouTubeチャンネルIDを入力してください。')
      return
    }

    setExporting(true)
    setExportError('')
    setExportResult(null)
    try {
      const result = await exportYouTubeChannelComments(targetChannelId)
      setExportResult(result)
      if (exportMode === 'select' && !exportChannelId) {
        setExportChannelId(targetChannelId)
      }
    } catch (requestError) {
      setExportError(requestError.message)
    } finally {
      setExporting(false)
    }
  }

  async function handleExportTagComments(event) {
    event.preventDefault()
    const targetTag = tagExportTag.trim()
    if (!targetTag) {
      setTagExportError('タグを選択してください。')
      return
    }

    setTagExporting(true)
    setTagExportError('')
    setTagExportResult(null)
    try {
      const result = await exportYouTubeTagComments(targetTag)
      setTagExportResult(result)
    } catch (requestError) {
      setTagExportError(requestError.message)
    } finally {
      setTagExporting(false)
    }
  }

  async function handleAddTag(event) {
    event.preventDefault()
    const tag = tagInput.trim()
    if (!tagChannelId || !tag) return

    setTagSaving(true)
    setTagsError('')
    try {
      const result = await addYouTubeChannelTag(tagChannelId, tag)
      setChannelTags(result.tags || [])
      setChannels((current) => current.map((channel) => (
        channel.channel_id === tagChannelId
          ? { ...channel, tags: result.tags || [] }
          : channel
      )))
      setTagInput('')
    } catch (requestError) {
      setTagsError(requestError.message)
    } finally {
      setTagSaving(false)
    }
  }

  async function handleRenameTag(event, oldTag) {
    event.preventDefault()
    if (!tagChannelId) return
    const nextTag = editedTag.trim()
    if (!nextTag) {
      setTagsError('タグ名を入力してください。')
      return
    }

    setTagSaving(true)
    setTagsError('')
    try {
      const result = await renameYouTubeChannelTag(tagChannelId, oldTag, nextTag)
      setChannelTags(result.tags || [])
      setChannels((current) => current.map((channel) => (
        channel.channel_id === tagChannelId
          ? { ...channel, tags: result.tags || [] }
          : channel
      )))
      setEditingTag('')
      setEditedTag('')
    } catch (requestError) {
      setTagsError(requestError.message)
    } finally {
      setTagSaving(false)
    }
  }

  async function handleDeleteTag(tag) {
    if (!tagChannelId) return
    if (!window.confirm(`「${tag}」を削除しますか？`)) return

    setTagSaving(true)
    setTagsError('')
    try {
      const result = await deleteYouTubeChannelTag(tagChannelId, tag)
      setChannelTags(result.tags || [])
      setChannels((current) => current.map((channel) => (
        channel.channel_id === tagChannelId
          ? { ...channel, tags: result.tags || [] }
          : channel
      )))
      if (editingTag === tag) {
        setEditingTag('')
        setEditedTag('')
      }
    } catch (requestError) {
      setTagsError(requestError.message)
    } finally {
      setTagSaving(false)
    }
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

      <form className="cache-refresh-panel" onSubmit={handleRefresh}>
        <div className="cache-refresh-heading">
          <div>
            <h2>キャッシュを更新</h2>
            <p>チャンネルと公開日を指定して、YouTube APIから動画情報を再取得します。</p>
          </div>
        </div>
        <div className="cache-filter-grid">
          <label className="cache-filter-field">
            <span>チャンネルの指定方法</span>
            <FilterableSelect value={refreshMode} onChange={(event) => setRefreshMode(event.target.value)}>
              <option value="select">キャッシュ済みリストから選択</option>
              <option value="manual">チャンネルIDを直接入力</option>
            </FilterableSelect>
          </label>
          {refreshMode === 'select' ? (
            <label className="cache-filter-field">
              <span>チャンネル</span>
              <FilterableSelect value={refreshChannelId} onChange={(event) => setRefreshChannelId(event.target.value)}>
                <option value="">チャンネルを選択してください</option>
                {sortedChannels.map((channel) => (
                  <option key={channel.channel_id} value={channel.channel_id}>
                    {channel.channel_title}（{Number(channel.video_count).toLocaleString('ja-JP')}件）
                  </option>
                ))}
              </FilterableSelect>
            </label>
          ) : (
            <label className="cache-filter-field">
              <span>YouTubeチャンネルID</span>
              <input
                type="text"
                value={manualChannelId}
                onChange={(event) => setManualChannelId(event.target.value)}
                placeholder="UCから始まるチャンネルID"
                autoComplete="off"
              />
            </label>
          )}
          <label className="cache-filter-field">
            <span>取得期間（開始日）</span>
            <input type="date" value={refreshStartDate} onChange={(event) => setRefreshStartDate(event.target.value)} />
          </label>
          <label className="cache-filter-field">
            <span>取得期間（終了日）</span>
            <input type="date" value={refreshEndDate} onChange={(event) => setRefreshEndDate(event.target.value)} />
          </label>
        </div>
        <p className="cache-refresh-note">指定した日付の動画公開日時を対象にします。終了日も取得対象に含まれます。</p>
        {refreshError && <p className="cache-error" role="alert">{refreshError}</p>}
        {refreshResult && (
          <div className="cache-refresh-result" role="status">
            <strong>{refreshResult.channel_title || refreshResult.channel_id} の更新が完了しました</strong>
            <span>取得 {refreshResult.fetched_count.toLocaleString('ja-JP')} 件</span>
            <span>新規登録 {refreshResult.inserted_count.toLocaleString('ja-JP')} 件</span>
            <span>更新 {refreshResult.updated_count.toLocaleString('ja-JP')} 件</span>
          </div>
        )}
        <div className="cache-search-actions">
          <button className="primary-button" type="submit" disabled={refreshing}>
            {refreshing ? '更新中...' : 'キャッシュを更新'}
          </button>
        </div>
      </form>

      <form className="cache-search-panel" onSubmit={handleSearch}>
        <div className="cache-filter-grid">
          <label className="cache-filter-field cache-filter-keyword">
            <span>キーワード</span>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="動画ID・タイトル・チャンネル名など" />
          </label>
          <label className="cache-filter-field">
            <span>検索対象</span>
            <FilterableSelect value={searchField} onChange={(event) => setSearchField(event.target.value)}>
              <option value="all">すべて</option><option value="video_id">動画ID</option><option value="title">タイトル</option><option value="channel_title">チャンネル名</option><option value="channel_id">チャンネルID</option>
            </FilterableSelect>
          </label>
          <label className="cache-filter-field">
            <span>チャンネル</span>
            <FilterableSelect value={channelId} onChange={(event) => setChannelId(event.target.value)}>
              <option value="">すべてのチャンネル</option>
              {sortedChannels.map((channel) => <option key={channel.channel_id} value={channel.channel_id}>{channel.channel_title} ({channel.video_count})</option>)}
            </FilterableSelect>
          </label>
          <label className="cache-filter-field">
            <span>タグ</span>
            <FilterableSelect value={tagFilter} onChange={(event) => setTagFilter(event.target.value)}>
              <option value="">すべてのタグ</option>
              {availableTags.map((tag) => <option key={tag} value={tag}>{tag}</option>)}
            </FilterableSelect>
          </label>
          <label className="cache-filter-field"><span>公開日（開始）</span><input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
          <label className="cache-filter-field"><span>公開日（終了）</span><input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
          <label className="cache-filter-field">
            <span>並び替え</span>
            <FilterableSelect value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
              <option value="published_at">公開日</option><option value="title">タイトル</option><option value="channel_title">チャンネル名</option>
            </FilterableSelect>
          </label>
          <label className="cache-filter-field">
            <span>順序</span>
            <FilterableSelect value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
              <option value="desc">降順</option><option value="asc">昇順</option>
            </FilterableSelect>
          </label>
        </div>
        {filterError && <p className="cache-error" role="alert">{filterError}</p>}
        <div className="cache-search-actions">
          <button className="secondary-button" type="button" onClick={() => {
            setQuery(''); setSearchField('all'); setChannelId(''); setTagFilter(''); setStartDate(''); setEndDate('')
            setSortBy('published_at'); setSortOrder('desc'); setAppliedQuery('')
            setAppliedFilters({ searchField: 'all', channelId: '', tag: '', startDate: '', endDate: '', sortBy: 'published_at', sortOrder: 'desc' })
            setPage(1); setLoading(true); setError(''); setFilterError('')
          }}>条件をリセット</button>
          <button className="primary-button" type="submit">検索</button>
        </div>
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
