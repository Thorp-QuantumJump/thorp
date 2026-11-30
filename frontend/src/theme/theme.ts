type Theme = 'light' | 'dark'

const storageKey = 'thorp.theme'
const changeEvent = 'thorp:themechange'

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  try {
    sessionStorage.setItem(storageKey, theme)
  } catch {
    // Keep the current document responsive when the browser blocks storage.
  }
  document.dispatchEvent(new Event(changeEvent))
}

export function subscribeTheme(listener: () => void) {
  document.addEventListener(changeEvent, listener)
  return () => document.removeEventListener(changeEvent, listener)
}
