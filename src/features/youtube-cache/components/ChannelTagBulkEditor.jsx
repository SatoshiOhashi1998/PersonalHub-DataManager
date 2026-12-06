import { useMemo, useState } from 'react'
import { addYouTubeChannelTag, deleteYouTubeChannelTag } from '../api'

export default function ChannelTagBulkEditor({ channels, onChannelsUpdated, onSelectChannel }) {
  const [tagQuery, setTagQuery] = useState('')
  const [selectedChannelIds, setSelectedChannelIds] = useState([])
  const [bulkTag, setBulkTag] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const matchingChannels = useMemo(() => {
    const query = tagQuery.trim().toLocaleLowerCase()
    if (!query) return []
    return channels.filter((channel) =>
      (Array.isArray(channel.tags) ? channel.tags : [])
        .some((tag) => String(tag).toLocaleLowerCase().includes(query))
    )
  }, [channels, tagQuery])

  const allMatchingSelected = matchingChannels.length > 0
    && matchingChannels.every((channel) => selectedChannelIds.includes(channel.channel_id))

  function toggleChannel(channelId) {
    setSelectedChannelIds((current) => current.includes(channelId)
      ? current.filter((id) => id !== channelId)
      : [...current, channelId])
  }

  function toggleAllMatching() {
    const ids = matchingChannels.map((channel) => channel.channel_id)
    setSelectedChannelIds((current) => allMatchingSelected
      ? current.filter((id) => !ids.includes(id))
      : [...new Set([...current, ...ids])])
  }

  async function applyBulk(action) {
    const tag = bulkTag.trim()
    if (!selectedChannelIds.length || !tag) return
    const actionLabel = action === 'add' ? '追加' : '削除'
    if (action === 'delete' && !window.confirm(`選択した ${selectedChannelIds.length} チャンネルから「${tag}」を削除しますか？`)) return

    setBusy(true)
    setError('')
    setMessage('')
    const succeeded = []
    const failed = []
    for (const channelId of selectedChannelIds) {
      try {
        if (action === 'add') await addYouTubeChannelTag(channelId, tag)
        else await deleteYouTubeChannelTag(channelId, tag)
        succeeded.push(channelId)
      } catch (requestError) {
        failed.push({ channelId, message: requestError.message })
      }
    }

    if (succeeded.length) {
      const updates = new Map()
      for (const channelId of succeeded) {
        const channel = channels.find((item) => item.channel_id === channelId)
        const tags = Array.isArray(channel?.tags) ? channel.tags : []
        updates.set(channelId, action === 'add'
          ? [...new Set([...tags, tag])]
          : tags.filter((item) => item !== tag))
      }
      onChannelsUpdated(updates)
    }
    setMessage(`「${tag}」を${actionLabel}：成功 ${succeeded.length} 件 / 失敗 ${failed.length} 件`)
    if (failed.length) {
      setError(failed.map((item) => `${item.channelId}: ${item.message}`).join('\n'))
    }
    setBusy(false)
  }

  return (
    <section className="cache-refresh-panel cache-tag-bulk-panel">
      <div className="cache-refresh-heading">
        <div>
          <h2>タグの一括編集・検索</h2>
          <p>タグ名でチャンネルを検索し、検索結果から編集対象を選択できます。</p>
        </div>
      </div>
      <label className="cache-filter-field cache-tag-search-field">
        <span>登録済みタグを検索</span>
        <input
          type="search"
          value={tagQuery}
          onChange={(event) => {
            setTagQuery(event.target.value)
            setSelectedChannelIds([])
            setError('')
            setMessage('')
          }}
          placeholder="タグ名の一部を入力"
        />
      </label>
      {tagQuery.trim() && (
        <div className="cache-tag-search-results">
          <div className="cache-tag-results-heading">
            <strong>検索結果：{matchingChannels.length} チャンネル</strong>
            <button className="secondary-button" type="button" onClick={toggleAllMatching} disabled={!matchingChannels.length}>
              {allMatchingSelected ? '検索結果の選択を解除' : '検索結果をすべて選択'}
            </button>
          </div>
          {matchingChannels.length === 0 ? (
            <p className="cache-tags-empty">該当するタグを持つチャンネルはありません。</p>
          ) : (
            <ul className="cache-tag-channel-results">
              {matchingChannels.map((channel) => (
                <li key={channel.channel_id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={selectedChannelIds.includes(channel.channel_id)}
                      onChange={() => toggleChannel(channel.channel_id)}
                    />
                    <span className="cache-tag-result-channel">
                      <strong>{channel.channel_title || channel.channel_id}</strong>
                      <small>{channel.channel_id}</small>
                      <span>{(channel.tags || []).filter((tag) => String(tag).toLocaleLowerCase().includes(tagQuery.trim().toLocaleLowerCase())).join(' / ')}</span>
                    </span>
                  </label>
                  <button className="secondary-button" type="button" onClick={() => onSelectChannel(channel.channel_id)}>
                    このチャンネルを個別編集
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="cache-tag-bulk-actions">
        <label className="cache-filter-field">
          <span>一括操作するタグ名</span>
          <input
            value={bulkTag}
            onChange={(event) => setBulkTag(event.target.value)}
            placeholder="追加・削除するタグ名"
            maxLength={50}
          />
        </label>
        <div className="cache-tag-bulk-buttons">
          <button className="primary-button" type="button" disabled={busy || !selectedChannelIds.length || !bulkTag.trim()} onClick={() => applyBulk('add')}>
            {busy ? '処理中...' : `選択した ${selectedChannelIds.length} 件に一括追加`}
          </button>
          <button className="secondary-button" type="button" disabled={busy || !selectedChannelIds.length || !bulkTag.trim()} onClick={() => applyBulk('delete')}>
            選択したチャンネルから一括削除
          </button>
        </div>
      </div>
      {message && <p className="cache-message cache-tag-bulk-message" role="status">{message}</p>}
      {error && <p className="cache-error cache-tag-bulk-error" role="alert">{error}</p>}
      <p className="cache-refresh-note">一括操作は既存のチャンネル別タグAPIを使って順番に実行します。失敗したチャンネルはエラーに表示し、成功分のみ画面に反映します。</p>
    </section>
  )
}
