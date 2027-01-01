import './styles/theme.css'
import './styles/profile.css'
import Alpine from 'alpinejs'
import { getSession, signOut } from './lib/auth.js'
import { getResolvedTheme, setThemePreference, subscribeThemeChanges } from './lib/theme.js'

const MASKED_KEY = '•'.repeat(44)

Alpine.data('profilePage', () => ({
  ready: false,
  theme: getResolvedTheme(),
  profile: null,
  keyVisible: false,
  copied: false,
  copyTimer: null,
  regenerating: false,
  loggingOut: false,
  errorMessage: '',
  statusMessage: '',

  get userInitial() {
    const email = this.profile?.email ?? 'U'
    return email.charAt(0).toUpperCase()
  },

  get displayedApiKey() {
    if (!this.profile?.apiKey) return 'Loading…'
    return this.keyVisible ? this.profile.apiKey : MASKED_KEY
  },

  setTheme(nextTheme) {
    this.theme = setThemePreference(nextTheme)
  },

  async init() {
    subscribeThemeChanges(resolved => {
      this.theme = resolved
    })

    const user = await getSession()
    if (!user) {
      window.location.replace('/login')
      return
    }

    await this.loadProfile()
    this.ready = true
  },

  async loadProfile() {
    this.errorMessage = ''
    try {
      const response = await fetch('/api/profile', {
        method: 'GET',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' }
      })

      if (response.status === 401) {
        window.location.replace('/login')
        return
      }

      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(payload?.error || 'Unable to load your profile.')
      }

      this.profile = payload
    } catch (error) {
      console.error('Unable to load profile:', error)
      this.errorMessage = error instanceof Error ? error.message : 'Unable to load your profile.'
    }
  },

  toggleKeyVisibility() {
    this.keyVisible = !this.keyVisible
  },

  async copyApiKey() {
    if (!this.profile?.apiKey) return
    this.errorMessage = ''
    try {
      await navigator.clipboard.writeText(this.profile.apiKey)
      this.copied = true
      if (this.copyTimer) clearTimeout(this.copyTimer)
      this.copyTimer = setTimeout(() => {
        this.copied = false
      }, 2000)
    } catch (error) {
      console.error('Unable to copy API key:', error)
      this.errorMessage = 'Unable to copy your API key to the clipboard.'
    }
  },

  openRegenerateDialog() {
    this.errorMessage = ''
    this.statusMessage = ''
    this.$refs.regenerateDialog?.showModal()
  },

  async confirmRegenerate() {
    if (this.regenerating) return
    this.regenerating = true
    this.errorMessage = ''
    this.statusMessage = ''

    try {
      const response = await fetch('/api/profile/api-key', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' }
      })

      if (response.status === 401) {
        window.location.replace('/login')
        return
      }

      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(payload?.error || 'Unable to regenerate your API key.')
      }

      this.profile = {
        ...this.profile,
        apiKey: payload.apiKey,
        apiKeyCreatedAt: payload.apiKeyCreatedAt
      }
      this.keyVisible = false
      this.copied = false
      this.statusMessage = 'API key regenerated. Click Reveal or Copy to use your new key.'
      this.$refs.regenerateDialog?.close()
    } catch (error) {
      console.error('Unable to regenerate API key:', error)
      this.errorMessage =
        error instanceof Error ? error.message : 'Unable to regenerate your API key.'
      this.$refs.regenerateDialog?.close()
    } finally {
      this.regenerating = false
    }
  },

  async logout() {
    if (this.loggingOut) return
    this.loggingOut = true
    await signOut()
    window.location.replace('/')
  },

  formatDate(value) {
    if (!value) return ''
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return ''
    return new Intl.DateTimeFormat(undefined, {
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    }).format(date)
  },

  formatDateTime(value) {
    if (!value) return ''
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return ''
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    }).format(date)
  }
}))

Alpine.start()
