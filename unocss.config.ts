import {
  createLocalFontProcessor,
} from '@unocss/preset-web-fonts/local'
import {
  defineConfig,
  presetAttributify,
  presetIcons,
  presetWebFonts,
  presetWind3,
  transformerDirectives,
} from 'unocss'

export default defineConfig({
  shortcuts: [
    {
      'bg-base': 'bg-[var(--c-bg)]',
      'color-base': 'text-black dark:text-white',
      'border-base': 'border-[#8884]',
    },
    [/^btn-(\w+)$/, ([_, color]) => `op50 px2.5 py1 transition-all duration-200 ease-out no-underline! hover:(op100 text-${color} bg-${color}/10) border border-base! rounded`],
  ],
  rules: [
    [/^slide-enter-(\d+)$/, ([_, n]) => ({
      '--enter-stage': n,
    })],
  ],
  presets: [
    presetIcons({
      mode: 'mask',
      extraProperties: {
        'display': 'inline-block',
        'height': '1.2em',
        'width': '1.2em',
        'vertical-align': 'text-bottom',
      },
    }),
    presetIcons({
      prefix: 'i-color-',
      mode: 'bg',
      extraProperties: {
        'display': 'inline-block',
        'height': '1.2em',
        'width': '1.2em',
        'vertical-align': 'text-bottom',
      },
    }),
    presetAttributify(),
    presetWind3(),
    presetWebFonts({
      provider: 'bunny',
      timeouts: { warning: 5000, failure: 30000 },
      // Exactly the styles docs/style-guide.md allows; nothing heavier than 600 ships
      fonts: {
        sans: { name: 'Inter', weights: ['400', '500', '600', '400i', '500i'] },
        serif: [
          { name: 'Newsreader', weights: ['400', '600', '400i', '500i'] },
          { name: 'Songti SC', provider: 'none' },
          { name: 'STSong', provider: 'none' },
          { name: 'Noto Serif CJK SC', provider: 'none' },
          { name: 'Source Han Serif SC', provider: 'none' },
          { name: 'Georgia', provider: 'none' },
          { name: 'Microsoft YaHei', provider: 'none' },
          { name: 'serif', provider: 'none' },
        ],
        mono: 'DM Mono',
        condensed: 'Roboto Condensed',
      },
      processors: createLocalFontProcessor(),
    }),
  ],
  transformers: [
    transformerDirectives(),
  ],
  safelist: [
    'i-ri-menu-2-fill',
  ],
})
