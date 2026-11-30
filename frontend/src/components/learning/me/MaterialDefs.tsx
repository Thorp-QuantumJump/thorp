import { ENAMEL, LEVEL_INK_STOPS, type Material } from './materials'
import styles from './materials.module.css'

/** 재질 그라디언트 정의 하나. 식별자는 `{앞머리}-{재질}`이다(`materials.ts`의 `paint`가 가리킨다). */
function definition(prefix: string, material: Material) {
  const id = `${prefix}-${material}`
  switch (material) {
    case 'levelInk':
      return (
        <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
          {LEVEL_INK_STOPS.map(({ offset, color }) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
      )
    case 'face':
      return (
        <radialGradient key={id} id={id} cx="0.35" cy="0.25" r="0.9">
          <stop offset="0" stopColor="#383833" />
          <stop offset="0.65" stopColor="#22231F" />
          <stop offset="1" stopColor="#121313" />
        </radialGradient>
      )
    case 'metal':
      return (
        <linearGradient key={id} id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#E9E8E4" />
          <stop offset="0.3" stopColor="#B7B6B0" />
          <stop offset="0.55" stopColor="#7D7C76" />
          <stop offset="0.75" stopColor="#DBDAD5" />
          <stop offset="1" stopColor="#5E5D57" />
        </linearGradient>
      )
    case 'glass':
      return (
        <radialGradient key={id} id={id} cx="0.3" cy="0.22" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.42" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#000" stopOpacity="0.18" />
        </radialGradient>
      )
    case 'bevel':
      return (
        <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.38" />
          <stop offset="0.42" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.62" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.5" />
        </linearGradient>
      )
    case 'highlight':
      return (
        <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.26" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.1" />
        </linearGradient>
      )
    case 'sweep':
      return (
        <linearGradient key={id} id={id} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.62" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      )
    case 'shadow':
      return (
        <radialGradient key={id} id={id} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" stopOpacity="0.55" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      )
    case 'glow':
      return (
        <radialGradient key={id} id={id}>
          <stop className={styles.accent} offset="0" stopOpacity="0.9" />
          <stop className={styles.accent} offset="0.35" stopOpacity="0.35" />
          <stop className={styles.accent} offset="1" stopOpacity="0" />
        </radialGradient>
      )
    case 'en-special':
      // 특별 갈래의 옅은 홀로그램 박
      return (
        <linearGradient key={id} id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#D8CFF0" />
          <stop offset="0.35" stopColor="#7FE0C4" />
          <stop offset="0.6" stopColor="#E9E3B4" />
          <stop offset="0.8" stopColor="#C7F0D8" />
          <stop offset="1" stopColor="#D8CFF0" />
        </linearGradient>
      )
    default: {
      const [light, middle, dark] = ENAMEL[material.slice(3) as keyof typeof ENAMEL]
      return (
        <radialGradient key={id} id={id} cx="0.35" cy="0.25" r="0.9">
          <stop offset="0" stopColor={light} />
          <stop offset="0.45" stopColor={middle} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
      )
    }
  }
}

/** 그림이 쓰는 재질만 `<defs>`에 둔다. */
export function MaterialDefs({
  prefix,
  materials,
}: {
  prefix: string
  materials: readonly Material[]
}) {
  return <>{materials.map((material) => definition(prefix, material))}</>
}
