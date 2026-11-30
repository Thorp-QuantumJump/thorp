import { readFileSync } from 'node:fs'
import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ThemeToggle } from './ThemeToggle'

const html = readFileSync('index.html', 'utf8')

function runThemeBootstrap(storage: Pick<Storage, 'getItem'>) {
  const parsed = new DOMParser().parseFromString(html, 'text/html')
  const script = parsed.head.querySelector<HTMLScriptElement>('script[data-theme-init]')
  expect(script).not.toBeNull()
  new Function('document', 'sessionStorage', script?.textContent ?? '')(parsed, storage)
  return parsed.documentElement.dataset.theme
}

afterEach(() => {
  delete document.documentElement.dataset.theme
  sessionStorage.clear()
  vi.restoreAllMocks()
})

it('restores only a valid preference before the app runs', () => {
  expect(runThemeBootstrap({ getItem: () => 'dark' })).toBe('dark')
  expect(runThemeBootstrap({ getItem: () => 'invalid' })).toBe('light')
  expect(runThemeBootstrap({ getItem: () => null })).toBe('light')
  expect(runThemeBootstrap({ getItem() { throw new Error('storage denied') } })).toBe('light')
})

it('updates all controls and restores the selected mode on the next page load', () => {
  render(<><ThemeToggle /><ThemeToggle iconOnly /></>)
  const switches = screen.getAllByRole('switch', { name: '다크 모드' })
  fireEvent.click(switches[0])
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(runThemeBootstrap(sessionStorage)).toBe('dark')
  expect(switches[1].getAttribute('aria-checked')).toBe('true')

  fireEvent.click(switches[1])
  expect(switches[0].getAttribute('aria-checked')).toBe('false')
  expect(runThemeBootstrap(sessionStorage)).toBe('light')
})

it('keeps the current theme interactive when storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('storage denied') })
  render(<ThemeToggle />)
  const control = screen.getByRole('switch', { name: '다크 모드' })
  control.focus()
  fireEvent.click(control)
  expect(control.getAttribute('aria-checked')).toBe('true')
  expect(document.activeElement).toBe(control)
})
