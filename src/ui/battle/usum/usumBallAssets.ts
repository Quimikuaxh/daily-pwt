import manifest from '../../../../public/ui/usum/bola/manifest.json'

const assets = manifest.assets as Partial<Record<'spin' | 'open', { file: string }>>
export const USUM_BALL_ASSETS = Object.fromEntries(Object.entries(assets)
  .filter(([, value]) => value && /^(spin|open)\.webp$/.test(value.file))
  .map(([key, value]) => [key, `${import.meta.env.BASE_URL}ui/usum/bola/${value!.file}`])) as Partial<Record<'spin' | 'open', string>>
