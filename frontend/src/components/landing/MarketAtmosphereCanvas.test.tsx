import { act, render, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { setTheme } from '@/theme/theme'
import { MarketAtmosphereCanvas } from './MarketAtmosphereCanvas'

const gpuMocks = vi.hoisted(() => {
  const set = vi.fn()
  const dispose = vi.fn()
  const init = vi.fn(async () => ({ dispose, onError: () => () => {} }))
  return { set, dispose, init }
})

vi.mock('vgpu', () => ({
  init: gpuMocks.init,
  surface: vi.fn(() => ({ format: 'bgra8unorm' })),
  effect: () => ({ set: gpuMocks.set, compile: vi.fn(async () => {}) }),
  frame: vi.fn(),
}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  delete document.documentElement.dataset.theme
  sessionStorage.clear()
})

it('updates the mounted shader palette when the document theme changes', async () => {
  vi.stubGlobal('navigator', { gpu: {} })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('IntersectionObserver', class {
    observe() {}
    disconnect() {}
  })
  let renderFrame: FrameRequestCallback | undefined
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    renderFrame = callback
    return 1
  })

  const palette = document.createElement('style')
  palette.textContent = `
    :root {
      --thorp-background: #ffffff;
      --thorp-accent: #663300;
    }
    :root[data-theme='dark'] {
      --thorp-background: #112233;
      --thorp-accent: #ffcc66;
    }
  `
  document.head.append(palette)
  const { container, unmount } = render(<MarketAtmosphereCanvas />)

  try {
    await waitFor(() => expect(renderFrame).toBeDefined())
    act(() => renderFrame?.(0))
    expect(container.querySelector('canvas')?.dataset.ready).toBe('true')
    expect(gpuMocks.set).toHaveBeenLastCalledWith({
      params: { data: expect.any(Array), background: [1, 1, 1, 1], accent: [0.4, 0.2, 0, 1] },
    })

    act(() => {
      setTheme('dark')
      renderFrame?.(0)
    })
    expect(gpuMocks.set).toHaveBeenLastCalledWith({
      params: {
        data: expect.any(Array),
        background: [1 / 15, 2 / 15, 3 / 15, 1],
        accent: [1, 0.8, 0.4, 1],
      },
    })
    expect(gpuMocks.init).toHaveBeenCalledTimes(1)
  } finally {
    unmount()
    palette.remove()
  }
})
