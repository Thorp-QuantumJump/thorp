import { Moon, Sun } from 'lucide-react'
import { useSyncExternalStore, type ReactNode } from 'react'
import { getTheme, setTheme, subscribeTheme } from './theme'
import styles from './ThemeToggle.module.css'

export function ThemeToggle({ iconOnly = false }: { iconOnly?: boolean }) {
  const dark = useSyncExternalStore(subscribeTheme, getTheme) === 'dark'
  const Icon = dark ? Sun : Moon

  return (
    <button
      type="button"
      role="switch"
      aria-label="다크 모드"
      aria-checked={dark}
      className={styles.toggle}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      <Icon size={17} aria-hidden="true" />
      {!iconOnly && <span>다크 모드</span>}
    </button>
  )
}

export function ThemeHeaderActions({ children }: { children: ReactNode }) {
  return (
    <div className={styles.actions}>
      <ThemeToggle iconOnly />
      {children}
    </div>
  )
}

export function StandaloneThemeHeader() {
  return (
    <header className={styles.standalone}>
      <ThemeToggle />
    </header>
  )
}
