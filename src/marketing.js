import './styles/theme.css'
import './styles/marketing.css'
import Alpine from 'alpinejs'
import { getSession } from './lib/auth.js'
import { getResolvedTheme, setThemePreference, subscribeThemeChanges } from './lib/theme.js'

Alpine.data('marketingPage', () => ({
  ready: false,
  theme: getResolvedTheme(),
  setTheme(nextTheme) {
    this.theme = setThemePreference(nextTheme)
  },
  async init() {
    subscribeThemeChanges(resolved => {
      this.theme = resolved
    })

    const user = await getSession()
    if (user) {
      window.location.replace('/notes')
      return
    }

    this.ready = true
  }
}))

Alpine.start()
