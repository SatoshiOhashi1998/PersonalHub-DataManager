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

export function fetchYouTubeVideoCache({ page = 1, perPage = 30, query = '', signal } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
  })
  if (query.trim()) params.set('q', query.trim())

  return requestJson(`${API_BASE}?${params.toString()}`, { signal })
}

export function fetchYouTubeVideoCacheDetail(videoId, { signal } = {}) {
  return requestJson(`${API_BASE}/${encodeURIComponent(videoId)}`, { signal })
}
