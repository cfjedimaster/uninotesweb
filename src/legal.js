import './styles/theme.css'
import './styles/legal.css'
import {
  applyThemeState,
  getResolvedTheme,
  setThemePreference,
  subscribeThemeChanges
} from './lib/theme.js'

const sunButton = document.querySelector('[data-theme-btn="light"]')
const moonButton = document.querySelector('[data-theme-btn="dark"]')

function syncButtons(resolvedTheme) {
  if (sunButton) {
    const isLight = resolvedTheme === 'light'
    sunButton.classList.toggle('selected-theme', isLight)
    sunButton.setAttribute('aria-pressed', String(isLight))
  }
  if (moonButton) {
    const isDark = resolvedTheme === 'dark'
    moonButton.classList.toggle('selected-theme', isDark)
    moonButton.setAttribute('aria-pressed', String(isDark))
  }
}

applyThemeState()
syncButtons(getResolvedTheme())

sunButton?.addEventListener('click', () => {
  syncButtons(setThemePreference('light'))
})

moonButton?.addEventListener('click', () => {
  syncButtons(setThemePreference('dark'))
})

subscribeThemeChanges((resolvedTheme) => {
  syncButtons(resolvedTheme)
})
