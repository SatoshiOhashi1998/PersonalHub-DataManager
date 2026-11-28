import { apiClient } from './client'

export const mediaApi = {
  listVideos: () => apiClient.get('/api/videos'),
  getVideoInfo: id => apiClient.get(`/api/videos/${encodeURIComponent(id)}/info`),
  videoStreamUrl: id => `/api/videos/${encodeURIComponent(id)}/stream`,
  listMusics: () => apiClient.get('/api/musics'),
  getMusicInfo: id => apiClient.get(`/api/musics/${encodeURIComponent(id)}/info`),
  musicStreamUrl: id => `/api/musics/${encodeURIComponent(id)}/stream`,
  updateVideoOriginalName: (id, originalName) => apiClient.patch(`/api/videos/${encodeURIComponent(id)}/original-name`, { original_name: originalName }),
  updateMusicOriginalName: (id, originalName) => apiClient.patch(`/api/musics/${encodeURIComponent(id)}/original-name`, { original_name: originalName }),
}
