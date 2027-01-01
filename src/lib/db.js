async function apiRequest(path, { method = 'GET', body } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  })

  if (response.status === 401) {
    window.location.replace('/login')
    throw new Error('Your session has expired. Please sign in again.')
  }

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload?.error || 'Request failed. Please try again.')
  }
  return payload
}

export async function getNotebooks() {
  return apiRequest('/api/notebooks')
}

export async function ensurePersonalNotebookSeeded(userId, notebooks) {
  const seedKey = `uninote-seeded:${userId}`
  if (notebooks.length > 0) {
    try {
      localStorage.setItem(seedKey, '1')
    } catch {
      // Ignore storage errors
    }
    return notebooks
  }

  let alreadySeeded = false
  try {
    alreadySeeded = localStorage.getItem(seedKey) === '1'
  } catch {
    alreadySeeded = false
  }

  if (alreadySeeded) return notebooks

  const created = await addNotebook({ name: 'Personal' })
  try {
    localStorage.setItem(seedKey, '1')
  } catch {
    // Ignore storage errors
  }
  return [{ ...created, noteCount: 0 }]
}

export async function getNotes(notebookId) {
  return apiRequest(`/api/notes?notebookId=${encodeURIComponent(notebookId)}`)
}

export async function searchNotes(query) {
  const trimmed = typeof query === 'string' ? query.trim() : ''
  if (!trimmed) return []
  return apiRequest(`/api/search?q=${encodeURIComponent(trimmed)}`)
}

export async function addNotebook({ name }) {
  const trimmed = typeof name === 'string' ? name.trim() : ''
  if (!trimmed) {
    throw new Error('Notebook name is required.')
  }
  return apiRequest('/api/notebooks', {
    method: 'POST',
    body: { name: trimmed }
  })
}

export async function addNote({ notebookId, title, content }) {
  if (!notebookId || typeof title !== 'string' || typeof content !== 'string') {
    throw new Error('A notebook, title, and note body are required.')
  }
  return apiRequest('/api/notes', {
    method: 'POST',
    body: { notebookId, title, content }
  })
}

export async function updateNote({ id, title, content }) {
  if (!id || typeof title !== 'string' || typeof content !== 'string') {
    throw new Error('A note, title, and note body are required.')
  }
  return apiRequest(`/api/notes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { title, content }
  })
}

export async function deleteNote({ id }) {
  await apiRequest(`/api/notes/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  })
  return true
}

export async function deleteNotebook({ id }) {
  await apiRequest(`/api/notebooks/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  })
  return true
}
