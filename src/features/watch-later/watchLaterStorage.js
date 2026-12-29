import { apiClient } from '../../api/client.js'

const LEGACY_STORAGE_KEY = 'vportal_watch_later'
let cachedVideos = []
let loaded = false
const CHANGE_EVENT = 'watch-later-change'

function notify() {
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT))
}

async function migrateLegacyVideos() {
  let raw
  try {
    raw = window.localStorage.getItem(LEGACY_STORAGE_KEY)
  } catch {
    return
  }
  if (!raw) return

  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return
  }
  if (!parsed || !Array.isArray(parsed.videos) || parsed.videos.length === 0) {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY)
    return
  }

  // Keep the original data until the server confirms the idempotent import.
  await apiClient.post('/api/watch-later', { videos: parsed.videos })
  window.localStorage.removeItem(LEGACY_STORAGE_KEY)
}

export async function refreshWatchLaterVideos() {
  await migrateLegacyVideos()
  const response = await apiClient.get('/api/watch-later')
  cachedVideos = Array.isArray(response.data) ? response.data : []
  loaded = true
  notify()
  return cachedVideos
}

export function getWatchLaterVideos() {
  return cachedVideos
}

export function subscribeWatchLater(callback) {
  const handleChange = () => callback(cachedVideos)
  window.addEventListener(CHANGE_EVENT, handleChange)
  // Other tabs/apps share the server database, so periodically refresh the list.
  const timer = window.setInterval(() => {
    refreshWatchLaterVideos().catch(() => {})
  }, 5000)
  if (!loaded) refreshWatchLaterVideos().catch(() => {})
  return () => {
    window.removeEventListener(CHANGE_EVENT, handleChange)
    window.clearInterval(timer)
  }
}

export async function addWatchLaterVideo(video) {
  if (!video?.videoId) return false
  const response = await apiClient.post('/api/watch-later', {
    ...video,
    title: video.title || 'タイトル不明',
    channelName: video.channelName || '',
    thumbnailUrl: video.thumbnailUrl || '',
    videoUrl: video.videoUrl || '',
  })
  cachedVideos = response.data?.videos || []
  loaded = true
  notify()
  return true
}

export async function removeWatchLaterVideo(videoId) {
  await apiClient.delete(`/api/watch-later/${encodeURIComponent(videoId)}`)
  return refreshWatchLaterVideos()
}

export function getMyTubeUrl(videoId) {
  return `http://localhost:5000/react/MediaPlayer/watch?v=${encodeURIComponent(videoId)}&type=youtube`
}

// Hydrate the synchronous membership helper used by video-list controls.
refreshWatchLaterVideos().catch(() => {})
