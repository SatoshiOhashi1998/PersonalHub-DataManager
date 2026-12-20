import { apiClient } from './client'

const resourcePath = resource => `/api/database/${encodeURIComponent(resource)}`

export const databaseApi = {
  list: resource => apiClient.get(resourcePath(resource)),
  listWithMedia: () => apiClient.get(`${resourcePath('comments')}/with-media`),
  listWatchHistory: range => apiClient.get(`${resourcePath('watch-history')}?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`),
  get: (resource, id) => apiClient.get(`${resourcePath(resource)}/${encodeURIComponent(id)}`),
  create: (resource, data) => apiClient.post(resourcePath(resource), data),
  update: (resource, id, data) => apiClient.patch(`${resourcePath(resource)}/${encodeURIComponent(id)}`, data),
  remove: (resource, id) => apiClient.delete(`${resourcePath(resource)}/${encodeURIComponent(id)}`),
}
