import type { MedalKind } from './medalShapes'

/**
 * 레벨 표장과 메달의 재질(013 design-notes §3.3·§4). 금속은 모든 갈래에서 중립색을 쓰고, 에나멜 면은
 * 갈래마다 다르다. 그림마다 다른 SVG 식별자 앞머리를 넘겨 같은 그림이 반복돼도 서로의 재질을 가리키지 않게 한다.
 */
export type Material =
  | 'levelInk'
  | 'face'
  | 'metal'
  | 'glass'
  | 'bevel'
  | 'highlight'
  | 'sweep'
  | 'shadow'
  | 'glow'
  | `en-${Exclude<MedalKind, 'level' | 'stage'>}`

/** 표장의 어두운 안쪽 면 위에 보이는 숫자. SVG 숫자와 완료 카드의 글자에 같은 단을 쓴다. */
export const LEVEL_INK_STOPS = [
  { offset: 0, color: '#F7F7F4' },
  { offset: 0.38, color: '#DEDED9' },
  { offset: 0.7, color: '#CACAC4' },
  { offset: 1, color: '#ACACA7' },
] as const

export function cssLinearGradient(angle: string, stops: readonly { offset: number; color: string }[]): string {
  const parts = stops.map(({ offset, color }) => `${color} ${Math.round(offset * 100)}%`)
  return `linear-gradient(${angle}, ${parts.join(', ')})`
}

/** 그림 안에서 재질을 가리키는 `url(#…)`. */
export function paint(prefix: string, material: Material): string {
  return `url(#${prefix}-${material})`
}

/** SVG `id`로 쓸 수 있게 `useId` 값을 다듬는다. */
export function svgId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '')
}

export const ENAMEL: Record<
  Exclude<MedalKind, 'level' | 'stage' | 'special'>,
  [string, string, string]
> = {
  // 읽은 글: 노란 기운을 뺀 세이지(금·황동으로 읽히지 않게)
  read: ['#D6EDD5', '#9BCFA0', '#5D9468'],
  first: ['#D2EEAE', '#A6D86B', '#6E9A3F'],
  all: ['#A9E6E8', '#5CC6CC', '#358A8F'],
  terms: ['#EBD6F8', '#D2A6F0', '#9469B3'],
}

/** 갈래별 에나멜의 가운데 색. 리본 빛처럼 면 밖의 꾸밈에 쓴다. */
export function enamelColor(kind: MedalKind): string | null {
  return kind in ENAMEL ? ENAMEL[kind as keyof typeof ENAMEL][1] : null
}
