const API = 'http://localhost:5000/api'

function post(url, action) {
  return fetch(url, action === undefined ? { method: 'POST' } : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(action),
  })
}

export const httpGameClient = {
  create(configuration) {
    return post(`${API}/games`, configuration)
  },
  load(id, options) {
    return fetch(`${API}/games/${encodeURIComponent(id)}`, options)
  },
  roll(id, action) {
    return post(`${API}/games/${id}/roll`, action)
  },
  move(id, action) {
    return post(`${API}/games/${id}/move`, action)
  },
  discard(id) {
    return fetch(`${API}/games/${encodeURIComponent(id)}`, { method: 'DELETE' })
  },
}
