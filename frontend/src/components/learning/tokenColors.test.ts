import { readdirSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { cssDeclarations, indexCssBlock } from '@/test/cssRule'
import { stageHex } from './stageColors'

const sourceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const light = indexCssBlock(':root {')
const dark = indexCssBlock(":root[data-theme='dark'] {")
const stageBand = 'components/learning/curriculum/StageBand.module.css'

function tokenColors(css: string): Map<string, string> {
  return new Map(
    [...css.matchAll(/(--thorp-[\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(
      ([, token, hex]) => [token, hex.toLowerCase()],
    ),
  )
}

function tokenValue(tokens: ReadonlyMap<string, string>, name: string): string {
  const value = tokens.get(name)
  if (!value) throw new Error(`Missing color token ${name}`)
  return value
}

function sources(relativeDirectory: string, pagesOnly = false): string[] {
  const directory = resolve(sourceRoot, relativeDirectory)
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name)
    if (entry.isDirectory() && !pagesOnly) return sources(relative(sourceRoot, path))
    if (!entry.isFile() || !/\.(tsx?|css)$/.test(entry.name) || /\.test\./.test(entry.name)) return []
    if (pagesOnly && !/^(Admin)?Learning/.test(entry.name)) return []
    return [path]
  })
}

function writtenColors(text: string): { written: string; hex: string }[] {
  const hexes = [...text.matchAll(/#[0-9a-f]{6}\b/gi)].map(([written]) => ({
    written,
    hex: written.toLowerCase(),
  }))
  const rgbs = [...text.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)[^)]*\)/g)].map(([written, ...channels]) => ({
    written,
    hex: toHex(channels.map(Number)),
  }))
  return [...hexes, ...rgbs]
}

function toHex(channels: readonly number[]): string {
  return `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`
}

function channels(hex: string): number[] {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16))
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((channel) => {
    const s = channel / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const levels = [luminance(a), luminance(b)]
  return (Math.max(...levels) + 0.05) / (Math.min(...levels) + 0.05)
}

function blend(a: string, b: string, weight: number): string {
  const base = channels(b)
  return toHex(channels(a).map((channel, index) => channel * weight + base[index] * (1 - weight)))
}

function stageLabel(tokens: ReadonlyMap<string, string>, selector: string, stage: string): string {
  const rule = cssDeclarations(stageBand, selector)
  const mix = rule.match(/color:\s*color-mix\(in srgb, var\(--stage\) (\d+)%, var\((--thorp-[\w-]+)\)\)/)
  if (!mix) throw new Error(`Missing themed stage label mix for ${selector}`)
  return blend(stage, tokenValue(tokens, mix[2]), Number(mix[1]) / 100)
}

describe('배우기 화면의 색', () => {
  it('밝은 모드와 어두운 모드의 공통색은 토큰을 쓰고, 이전 브랜드 초록을 다시 쓰지 않는다', () => {
    const themes = [tokenColors(light), tokenColors(dark)]
    expect(themes.every((theme) => theme.has('--thorp-background') && theme.has('--thorp-accent'))).toBe(true)
    const colors = new Map(themes.flatMap((theme) => [...theme].map(([token, hex]) => [hex, token] as const)))
    for (const hex of ['#03c75a', '#2fdc7a', '#14d468', '#02813b']) colors.set(hex, '--thorp-accent')
    const targets = [...sources('components/learning'), ...sources('pages', true)]
    const found: string[] = []
    for (const path of targets) {
      const name = relative(sourceRoot, path).replace(/\\/g, '/')
      for (const { written, hex } of writtenColors(readFileSync(path, 'utf-8'))) {
        const token = colors.get(hex)
        if (!token) continue
        // SVG의 빛과 그림자는 도자기·금속 재질 자체의 흰색으로 남는다.
        if (hex === '#ffffff' && /(^|\/)me\/(MaterialDefs\.tsx|GuestSample\.tsx|StageMedal\.tsx)$/.test(name)) continue
        // 정적인 종이 질감과 카드의 반사광은 고정 흰색을 투명하게 겹친다.
        if (hex === '#ffffff' && /(^|\/)(StageBand|LevelCard|SummaryPanel)\.module\.css$/.test(name)
          && /^rgb\(255 255 255 \/ (5|6|7)%\)$/.test(written)) continue
        found.push(`${name}: ${written} → var(${token})`)
      }
    }
    expect(found).toEqual([])
  })

  it('값으로 쓴 rgb() 색도 hex로 읽는다', () => {
    expect(writtenColors('a { color: rgb(3 199 90 / 45%); fill: rgb(1, 23, 10); }').map((c) => c.hex)).toEqual([
      '#03c75a',
      '#01170a',
    ])
  })

  it.each([
    ['light', tokenColors(light)],
    ['dark', new Map([...tokenColors(light), ...tokenColors(dark)])],
  ] as const)('%s 모드에서 버튼·텍스트·포커스와 단계 글자 대비를 충족한다', (_mode, tokens) => {
    const color = (name: string) => tokenValue(tokens, `--thorp-${name}`)
    for (const role of ['background', 'surface', 'surface-muted', 'surface-raised']) {
      for (const ink of ['foreground', 'copy', 'muted', 'accent']) {
        expect(contrast(color(ink), color(role)), `${ink} on ${role}`).toBeGreaterThanOrEqual(4.5)
      }
      expect(contrast(color('focus-color'), color(role)), `focus on ${role}`).toBeGreaterThanOrEqual(3)
    }

    for (const fill of ['action-fill', 'action-fill-hover']) {
      expect(contrast(color('action-foreground'), color(fill)), fill).toBeGreaterThanOrEqual(4.5)
    }

    for (const stageNumber of [1, 2, 3, 4, 5, 6]) {
      const stage = stageHex(stageNumber)!
      const publishedLabel = stageLabel(tokens, '.kick', stage)
      const publishedTint = blend(stage, color('surface'), 0.08)
      expect(contrast(publishedLabel, publishedTint), `stage ${stageNumber}`).toBeGreaterThanOrEqual(4.5)
      const pendingLabel = stageLabel(tokens, '.pending .kick', stage)
      expect(contrast(pendingLabel, color('background')), `pending stage ${stageNumber}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})
