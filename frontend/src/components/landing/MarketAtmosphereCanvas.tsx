import { useEffect, useRef, useState } from 'react'
import styles from '@/pages/LandingPage.module.css'
import { subscribeTheme } from '@/theme/theme'
import atmosphereShader from './market-atmosphere.wgsl?raw'

function rgbaUniform(value: string): [number, number, number, number] {
  const hex = value.trim()
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Invalid atmosphere color')
  const channel = (offset: number) => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255
  return [channel(1), channel(3), channel(5), 1]
}

function readAtmospherePalette() {
  const root = window.getComputedStyle(document.documentElement)
  return {
    background: rgbaUniform(root.getPropertyValue('--thorp-background')),
    accent: rgbaUniform(root.getPropertyValue('--thorp-accent')),
  }
}

/** WebGPU가 가능할 때만 Hero 배경을 렌더링하고, 실패 시 SVG 배경을 그대로 유지한다. */
export function MarketAtmosphereCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pointerRef = useRef({ x: 0.5, y: 0.5 })
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !('gpu' in navigator)) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reducedMotion.matches) return

    let disposed = false
    let frameId = 0
    let gpuContext: { dispose: () => void } | null = null
    let removeGpuListener: (() => void) | undefined
    let removeThemeListener: (() => void) | undefined
    let isVisible = true
    let scheduleRender: () => void = () => {}

    const stopRender = () => {
      window.cancelAnimationFrame(frameId)
      frameId = 0
    }

    const disposeGpu = () => {
      stopRender()
      removeThemeListener?.()
      removeGpuListener?.()
      gpuContext?.dispose()
      gpuContext = null
    }

    const showFallback = () => {
      if (!disposed) setIsReady(false)
      disposeGpu()
    }

    const visibilityObserver = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry?.isIntersecting ?? false
        if (isVisible) scheduleRender()
        else stopRender()
      },
      { threshold: 0.02 },
    )
    visibilityObserver.observe(canvas)

    const handlePointerMove = (event: PointerEvent) => {
      pointerRef.current = {
        x: event.clientX / Math.max(window.innerWidth, 1),
        y: event.clientY / Math.max(window.innerHeight, 1),
      }
    }
    window.addEventListener('pointermove', handlePointerMove, { passive: true })

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') scheduleRender()
      else stopRender()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    const start = async () => {
      try {
        const { effect, frame, init, surface } = await import('vgpu')
        const gpu = await init()
        if (disposed) {
          gpu.dispose()
          return
        }

        gpuContext = gpu
        removeGpuListener = gpu.onError(showFallback)
        let palette = readAtmospherePalette()
        removeThemeListener = subscribeTheme(() => {
          try {
            palette = readAtmospherePalette()
          } catch {
            showFallback()
          }
        })

        const target = surface(gpu, canvas, { dpr: [1, 1.5] })
        const atmosphere = effect(gpu, atmosphereShader, {
          set: { params: { data: [0, 0.5, 0.5, 0], ...palette } },
        })
        // 파이프라인은 캔버스 텍스처를 꺼내지 않고 색 형식만으로 준비할 수 있다.
        await atmosphere.compile({ colors: [target.format] })
        if (disposed || !gpuContext) return

        const startedAt = performance.now()
        let hasRendered = false

        const render = () => {
          frameId = 0
          if (disposed || !gpuContext || !isVisible || document.visibilityState !== 'visible') return

          const elapsed = (performance.now() - startedAt) / 1000
          const pointer = pointerRef.current
          try {
            atmosphere.set({ params: { data: [elapsed, pointer.x, pointer.y, 0], ...palette } })
            frame(gpu, (currentFrame) => {
              currentFrame.pass(target, atmosphere)
            })
            if (!hasRendered) {
              hasRendered = true
              setIsReady(true)
            }
            scheduleRender()
          } catch {
            showFallback()
          }
        }

        scheduleRender = () => {
          if (
            !disposed
            && gpuContext
            && isVisible
            && document.visibilityState === 'visible'
            && frameId === 0
          ) {
            frameId = window.requestAnimationFrame(render)
          }
        }
        scheduleRender()
      } catch {
        showFallback()
      }
    }

    void start()

    return () => {
      disposed = true
      disposeGpu()
      window.removeEventListener('pointermove', handlePointerMove)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      visibilityObserver.disconnect()
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className={styles.atmosphereCanvas}
      data-ready={isReady}
      aria-hidden="true"
    />
  )
}
