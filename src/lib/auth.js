export const googleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim()

export const hasGoogleClientId = Boolean(
  googleClientId && !googleClientId.includes('your-google-client-id')
)

export async function getSession() {
  try {
    const response = await fetch('/api/auth/session', {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' }
    })
    if (!response.ok) return null
    const payload = await response.json().catch(() => ({}))
    return payload?.user ?? null
  } catch {
    return null
  }
}

export async function signInWithGoogleCredential(credential, nonce) {
  const response = await fetch('/api/auth/google', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential, nonce })
  })

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload?.error || 'Unable to complete sign-in. Please try again.')
  }
  return payload.user
}

export async function signOut() {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'same-origin'
  })
}
