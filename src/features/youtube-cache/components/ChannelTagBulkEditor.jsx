import { useMemo, useState } from 'react'
import { addYouTubeChannelTag, deleteYouTubeChannelTag } from '../api'

export default function ChannelTagBulkEditor({ channels, onChannelsUpdated, onSelectChannel }) {
  const [tagQuery, setTagQuery] = useState('')
  const [selectedChannelIds, setSelectedChannelIds] = useState([])
  const [newTagChannelQuery, setNewTagChannelQuery] = useState('')
  const [newTagChannelIds, setNewTagChannelIds] = useState([])
  const [newTag, setNewTag] = useState('')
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


  const newTagMatchingChannels = useMemo(() => {
    const query = newTagChannelQuery.trim().toLocaleLowerCase()
    if (!query) return []
    return channels.filter((channel) =>
      `${channel.channel_title || ''} ${channel.channel_id} ${(channel.tags || []).join(' ')}`.toLocaleLowerCase().includes(query)
    )
  }, [channels, newTagChannelQuery])

  const allNewTagMatchingSelected = newTagMatchingChannels.length > 0
    && newTagMatchingChannels.every((channel) => newTagChannelIds.includes(channel.channel_id))

  function toggleNewTagChannel(channelId) {
    setNewTagChannelIds((current) => current.includes(channelId)
      ? current.filter((id) => id !== channelId)
      : [...current, channelId])
  }

  function toggleAllNewTagMatching() {
    const ids = newTagMatchingChannels.map((channel) => channel.channel_id)
    setNewTagChannelIds((current) => allNewTagMatchingSelected
      ? current.filter((id) => !ids.includes(id))
      : [...new Set([...current, ...ids])])
  }

  async function addNewTagToSelectedChannels() {
    const tag = newTag.trim()
    if (!tag || !newTagChannelIds.length) return
    setBusy(true)
    setError('')
    setMessage('')
    const succeeded = []
    const failed = []
    for (const channelId of newTagChannelIds) {
      try {
        await addYouTubeChannelTag(channelId, tag)
        succeeded.push(channelId)
      } catch (requestError) {
        failed.push({ channelId, message: requestError.message })
      }
    }
    if (succeeded.length) {
      const updates = new Map()
      for (const channelId of succeeded) {
        const channel = channels.find((item) => item.channel_id === channelId)
        updates.set(channelId, [...new Set([...(Array.isArray(channel?.tags) ? channel.tags : []), tag])])
      }
      onChannelsUpdated(updates)
    }
    setMessage(`新規タグ「${tag}」を追加：成功 ${succeeded.length} 件 / 失敗 ${failed.length} 件`)
    if (failed.length) setError(failed.map((item) => `${item.channelId}: ${item.message}`).join('\n'))
    setBusy(false)
  }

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
    <div className="cache-tag-bulk-panel">
      <h3 className="cache-tag-subheading">登録済みタグからチャンネルを検索・一括編集</h3>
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
      <p className="cache-refresh-note">既存タグの検索結果から対象チャンネルを選び、タグの追加・削除を一括実行できます。</p>
      <div className="cache-new-tag-panel">
        <h3 className="cache-tag-subheading">複数チャンネルに新規タグを追加</h3>
        <label className="cache-filter-field cache-tag-search-field">
          <span>チャンネルを検索</span>
          <input type="search" value={newTagChannelQuery} onChange={(event) => setNewTagChannelQuery(event.target.value)} placeholder="チャンネル名・ID・登録済みタグで検索" />
        </label>
        {!newTagChannelQuery.trim() && <p className="cache-tags-empty">チャンネル名・ID・タグ名を入力して対象を検索してください。</p>}
        <div className="cache-tag-results-heading">
          <strong>対象候補：{newTagMatchingChannels.length} チャンネル / 選択中：{newTagChannelIds.length} チャンネル</strong>
          <button className="secondary-button" type="button" onClick={toggleAllNewTagMatching} disabled={!newTagMatchingChannels.length || busy}>{allNewTagMatchingSelected ? '候補の選択を解除' : '候補をすべて選択'}</button>
        </div>
        <ul className="cache-tag-channel-results cache-new-tag-channel-results">
          {newTagMatchingChannels.map((channel) => (
            <li key={channel.channel_id}>
              <label>
                <input type="checkbox" checked={newTagChannelIds.includes(channel.channel_id)} onChange={() => toggleNewTagChannel(channel.channel_id)} disabled={busy} />
                <span className="cache-tag-result-channel"><strong>{channel.channel_title || channel.channel_id}</strong><small>{channel.channel_id}</small></span>
              </label>
            </li>
          ))}
        </ul>
        <div className="cache-tag-bulk-actions">
          <label className="cache-filter-field"><span>新規タグ名</span><input value={newTag} onChange={(event) => setNewTag(event.target.value)} placeholder="新しく登録するタグ名" maxLength={50} disabled={busy} /></label>
          <button className="primary-button" type="button" disabled={busy || !newTag.trim() || !newTagChannelIds.length} onClick={addNewTagToSelectedChannels}>{busy ? '追加中...' : `選択した ${newTagChannelIds.length} 件に新規タグを追加`}</button>
        </div>
      </div>
    </div>
  )
}
