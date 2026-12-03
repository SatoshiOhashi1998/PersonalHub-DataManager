const API_BASE = '/api/youtube/cache/videos'

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    ...options,
  })
  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(payload.error || `API request failed (${response.status})`)
  }

  return payload.data
}

export function fetchYouTubeVideoCache({
  page = 1,
  perPage = 30,
  query = '',
  searchField = 'all',
  channelId = '',
  startDate = '',
  endDate = '',
  tag = '',
  sortBy = 'published_at',
  sortOrder = 'desc',
  signal,
} = {}) {
  const params = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
    search_field: searchField,
    sort_by: sortBy,
    sort_order: sortOrder,
  })
  if (query.trim()) params.set('q', query.trim())
  if (channelId) params.set('channel_id', channelId)
  if (startDate) params.set('start_date', startDate)
  if (endDate) params.set('end_date', endDate)
  if (tag) params.set('tag', tag)

  return requestJson(`${API_BASE}?${params.toString()}`, { signal })
}

export function fetchYouTubeCacheTags({ signal } = {}) {
  return requestJson('/api/youtube/cache/tags', { signal })
}

export function fetchYouTubeCacheChannels({ signal } = {}) {
  return requestJson('/api/youtube/cache/channels', { signal })
}

export function fetchYouTubeVideoCacheDetail(videoId, { signal } = {}) {
  return requestJson(`${API_BASE}/${encodeURIComponent(videoId)}`, { signal })
}

export function refreshYouTubeVideoCache({ channelId, startDate, endDate }) {
  return requestJson('/api/youtube/cache/refresh', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      channel_id: channelId,
      start_date: startDate,
      end_date: endDate,
    }),
  })
}


export function fetchYouTubeVideoComments(videoId, { signal } = {}) {
  return requestJson(
    `/api/comments/${encodeURIComponent(videoId)}`,
    { signal },
  )
}


export function exportYouTubeChannelComments(channelId) {
  return requestJson('/api/youtube/comments/export', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ channel_id: channelId }),
  })
}

export function exportYouTubeTagComments(tag) {
  return requestJson('/api/youtube/comments/export-by-tag', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ tag }),
  })
}

export function fetchYouTubeChannelTags(channelId, { signal } = {}) {
  return requestJson(
    `/api/youtube/cache/channels/${encodeURIComponent(channelId)}/tags`,
    { signal },
  )
}

export function addYouTubeChannelTag(channelId, tag) {
  return requestJson(
    `/api/youtube/cache/channels/${encodeURIComponent(channelId)}/tags`,
    {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tag }),
    },
  )
}

export function renameYouTubeChannelTag(channelId, oldTag, newTag) {
  return requestJson(
    `/api/youtube/cache/channels/${encodeURIComponent(channelId)}/tags`,
    {
      method: 'PUT',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ old_tag: oldTag, new_tag: newTag }),
    },
  )
}

export function deleteYouTubeChannelTag(channelId, tag) {
  return requestJson(
    `/api/youtube/cache/channels/${encodeURIComponent(channelId)}/tags`,
    {
      method: 'DELETE',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ tag }),
    },
  )
}
