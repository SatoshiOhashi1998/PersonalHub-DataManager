const metadataCache = new Map()

async function readJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`API request failed (${response.status})`)
  const payload = await response.json()
  return payload?.data ?? payload
}

export async function enrichWatchLaterVideos(videos) {
  const missing = videos.filter((video) => !metadataCache.has(video.videoId))
  await Promise.all(missing.map(async (video) => {
    try {
      const detail = await readJson(`/api/youtube/cache/videos/${encodeURIComponent(video.videoId)}`)
      if (detail && typeof detail === 'object') metadataCache.set(video.videoId, detail)
    } catch {
      // Retry on the next refresh so a newly cached video can leave the unclassified group.
    }
  }))
  let channels = []
  try {
    const result = await readJson('/api/youtube/cache/channels')
    channels = Array.isArray(result) ? result : []
  } catch { /* Keep the list usable when cache metadata is unavailable. */ }
  const channelById = new Map(channels.map((channel) => [channel.channel_id, channel]))
  return videos.map((video) => {
    const detail = metadataCache.get(video.videoId)
    const channel = detail?.channel_id ? channelById.get(detail.channel_id) : null
    return {
      ...video,
      cacheExists: Boolean(detail),
      title: detail?.title || video.title || 'タイトル不明',
      channelName: detail?.channel_title || video.channelName || '',
      channelId: detail?.channel_id || '',
      tags: Array.isArray(channel?.tags) ? channel.tags : [],
    }
  })
}
