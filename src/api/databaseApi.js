import { apiClient } from './client'

const resourcePath = resource => `/api/database/${encodeURIComponent(resource)}`

export const databaseApi = {
  list: resource => apiClient.get(resourcePath(resource)),
  listCommentsWithMedia: () => apiClient.get('/api/database/comments/with-media'),
  listWatchHistory: (from, to, videoId) => apiClient.get(`${resourcePath('watch-history')}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${videoId ? `&video_id=${encodeURIComponent(videoId)}` : ''}`),
  get: (resource, id) => apiClient.get(`${resourcePath(resource)}/${encodeURIComponent(id)}`),
  create: (resource, data) => apiClient.post(resourcePath(resource), data),
  update: (resource, id, data) => apiClient.patch(`${resourcePath(resource)}/${encodeURIComponent(id)}`, data),
  remove: (resource, id) => apiClient.delete(`${resourcePath(resource)}/${encodeURIComponent(id)}`),
}
