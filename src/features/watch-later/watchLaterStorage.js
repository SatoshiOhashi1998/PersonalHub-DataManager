const STORAGE_KEY = 'vportal_watch_later'
const STORAGE_VERSION = 1
const CHANGE_EVENT = 'watch-later-change'

function readVideos() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.videos)) return []
    return parsed.videos.filter((video) => video && typeof video.videoId === 'string' && video.videoId)
  } catch {
    return []
  }
}

function writeVideos(videos) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
    version: STORAGE_VERSION,
    videos,
  }))
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT))
}

export function getWatchLaterVideos() {
  return readVideos()
}

export function subscribeWatchLater(callback) {
  const handleStorage = (event) => {
    if (event.key === STORAGE_KEY || event.key === null) callback()
  }
  const handleLocalChange = () => callback()
  window.addEventListener('storage', handleStorage)
  window.addEventListener(CHANGE_EVENT, handleLocalChange)
  return () => {
    window.removeEventListener('storage', handleStorage)
    window.removeEventListener(CHANGE_EVENT, handleLocalChange)
  }
}

export function addWatchLaterVideo(video) {
  if (!video?.videoId) return false

  const videos = readVideos()
  if (videos.some((item) => item.videoId === video.videoId)) return false

  writeVideos([{
    videoId: video.videoId,
    title: video.title || 'タイトル不明',
    channelName: video.channelName || '',
    thumbnailUrl: video.thumbnailUrl || '',
    videoUrl: video.videoUrl || '',
    addedAt: new Date().toISOString(),
  }, ...videos])
  return true
}

export function removeWatchLaterVideo(videoId) {
  const videos = readVideos().filter((video) => video.videoId !== videoId)
  writeVideos(videos)
  return videos
}

export function getMyTubeUrl(videoId) {
  return `http://localhost:5000/react/MediaPlayer/watch?v=${encodeURIComponent(videoId)}&type=youtube`
}
