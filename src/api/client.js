const configuredBase = import.meta.env.VITE_API_BASE_URL || ''
const baseUrl = configuredBase.replace(/\/$/, '')

export async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      Accept: 'application/json',
      ...options.headers,
    },
  })
  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json') ? await response.json() : await response.text()
  if (!response.ok) {
    const message = typeof payload === 'object' && payload
      ? payload.error || payload.message || `HTTP ${response.status}`
      : payload || `HTTP ${response.status}`
    throw new Error(message)
  }
  return payload
}

export const apiClient = {
  get: path => request(path),
  post: (path, data) => request(path, { method: 'POST', body: JSON.stringify(data) }),
  patch: (path, data) => request(path, { method: 'PATCH', body: JSON.stringify(data) }),
  put: (path, data) => request(path, { method: 'PUT', body: JSON.stringify(data) }),
  delete: path => request(path, { method: 'DELETE' }),
}
