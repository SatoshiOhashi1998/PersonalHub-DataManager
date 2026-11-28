import { apiClient } from './client'

const resourcePath = resource => `/api/database/${encodeURIComponent(resource)}`

export const databaseApi = {
  list: resource => apiClient.get(resourcePath(resource)),
  get: (resource, id) => apiClient.get(`${resourcePath(resource)}/${encodeURIComponent(id)}`),
  create: (resource, data) => apiClient.post(resourcePath(resource), data),
  update: (resource, id, data) => apiClient.patch(`${resourcePath(resource)}/${encodeURIComponent(id)}`, data),
  remove: (resource, id) => apiClient.delete(`${resourcePath(resource)}/${encodeURIComponent(id)}`),
}
