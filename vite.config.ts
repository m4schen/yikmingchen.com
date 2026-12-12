import { Buffer } from 'node:buffer'
import { basename, dirname, resolve } from 'node:path'
import MarkdownItShiki from '@shikijs/markdown-it'
import { transformerNotationDiff, transformerNotationHighlight, transformerNotationWordHighlight } from '@shikijs/transformers'
import Vue from '@vitejs/plugin-vue'
import MarkdownItKatex from '@vscode/markdown-it-katex'
import fs from 'fs-extra'
import matter from 'gray-matter'
import anchor from 'markdown-it-anchor'
import GitHubAlerts from 'markdown-it-github-alerts'
import LinkAttributes from 'markdown-it-link-attributes'
import MarkdownItMagicLink from 'markdown-it-magic-link'
// @ts-expect-error missing types
import TOC from 'markdown-it-table-of-contents'
import sharp from 'sharp'
import UnoCSS from 'unocss/vite'
import AutoImport from 'unplugin-auto-import/vite'
import IconsResolver from 'unplugin-icons/resolver'
import Icons from 'unplugin-icons/vite'
import Components from 'unplugin-vue-components/vite'
import Markdown from 'unplugin-vue-markdown/vite'
import { VueRouterAutoImports } from 'unplugin-vue-router'
import VueRouter from 'unplugin-vue-router/vite'
import { defineConfig } from 'vite'
import Inspect from 'vite-plugin-inspect'
import Exclude from 'vite-plugin-optimize-exclude'
import { slugify } from './scripts/slugify'

const promises: Promise<any>[] = []
const isProduction = process.env.NODE_ENV === 'production'

function normalizeDate(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime()))
    return value.toISOString().slice(0, 10)
  if (typeof value === 'string') {
    const m = value.trim().match(/^(\d{4}-\d{2}-\d{2})(?:T00:00:00(?:\.000)?Z)?$/)
    if (m)
      return m[1]
  }
  return value
}
// Markdown pages whose rendered HTML contains math; only they load KaTeX's stylesheet
const mathPages = new Set<string>()

export default defineConfig({
  resolve: {
    alias: [
      { find: '~/', replacement: `${resolve(__dirname, 'src')}/` },
    ],
  },
  optimizeDeps: {
    include: [
      'vue',
      'vue-router',
      '@vueuse/core',
      'dayjs',
      'dayjs/plugin/localizedFormat',
    ],
  },
  plugins: [
    UnoCSS(),

    VueRouter({
      extensions: ['.vue', '.md'],
      routesFolder: 'pages',
      // Production builds drop routes (below), so only dev keeps typed-router.d.ts current
      dts: isProduction ? false : 'typed-router.d.ts',
      extendRoute(route) {
        const path = route.components.get('default')
        if (!path)
          return

        if (!path.includes('projects.md') && path.endsWith('.md')) {
          const { data } = matter(fs.readFileSync(path, 'utf-8'))
          // The site is public: drafts and [TEMPLATE] posts are dev-only and never deployed
          if (isProduction && (data.draft || path.includes('[TEMPLATE]'))) {
            route.delete()
            return
          }
          if (data.date)
            data.date = normalizeDate(data.date)
          route.addToMeta({
            frontmatter: data,
          })
        }
      },
    }),

    Vue({
      include: [/\.vue$/, /\.md$/],
    }),

    Markdown({
      wrapperComponent: id => id.includes('/demo/')
        ? 'WrapperDemo'
        : 'WrapperPost',
      wrapperClasses: (id, code) => code.includes('@layout-full-width')
        ? ''
        : 'prose m-auto slide-enter-content',
      headEnabled: true,
      exportFrontmatter: false,
      exposeFrontmatter: false,
      exposeExcerpt: false,
      markdownItOptions: {
        quotes: '""\'\'',
      },
      async markdownItSetup(md) {
        md.use(await MarkdownItShiki({
          themes: {
            dark: 'vitesse-dark',
            light: 'vitesse-light',
          },
          defaultColor: false,
          cssVariablePrefix: '--s-',
          transformers: [
            transformerNotationDiff(),
            transformerNotationHighlight(),
            transformerNotationWordHighlight(),
          ],
        }))

        md.use(anchor, {
          slugify,
          permalink: anchor.permalink.linkInsideHeader({
            symbol: '#',
            renderAttrs: () => ({ 'aria-hidden': 'true' }),
          }),
        })

        md.use(LinkAttributes, {
          matcher: (link: string) => /^https?:\/\//.test(link),
          attrs: {
            target: '_blank',
            rel: 'noopener',
          },
        })

        md.use(TOC, {
          includeLevel: [1, 2, 3, 4],
          slugify,
          containerHeaderHtml: '<div class="table-of-contents-anchor"><div class="i-ri-menu-2-fill" /></div>',
        })

        md.use(MarkdownItMagicLink, {
          linksMap: {
            'ARCADE Lab': { link: 'https://www.arcade.cs.jhu.edu/home', imageUrl: 'https://avatars.githubusercontent.com/u/71138492?s=200&v=4' },
            'JHU': { link: 'https://www.jhu.edu', imageUrl: 'https://github.com/jhu-ep-coursera.png' },
          },
        })

        md.use(GitHubAlerts)

        // $inline$ and $$display$$ LaTeX, rendered at build time (no JavaScript on the page).
        // Bad LaTeX renders as .katex-error, which `pnpm verify` rejects.
        md.use((MarkdownItKatex as any).default ?? MarkdownItKatex, { throwOnError: false })

        // CommonMark rejects `*`/`**` when full-width CJK punctuation directly touches CJK text
        // without a space (e.g. `**SIMT（单指令多线程）**同时调度` or `这是**「重点」**内容`).
        md.use((instance: any) => {
          const proto = instance.inline.State.prototype
          if (proto._cjkFriendlyEmphasis)
            return
          proto._cjkFriendlyEmphasis = true
          const origScanDelims = proto.scanDelims
          const cjkPunct = /[\u3000-\u303F\uFF00-\uFFEF“”‘’]/
          const wordChar = /[\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AFa-z0-9]/i
          proto.scanDelims = function (start: number, canSplitWord: boolean) {
            const res = origScanDelims.call(this, start, canSplitWord)
            if (this.src.charCodeAt(start) !== 0x2A) // only '*', never '_'
              return res
            const prev = start > 0 ? this.src[start - 1] : ''
            const next = start + res.length < this.posMax ? this.src[start + res.length] : ''
            if (!res.can_open && wordChar.test(prev) && cjkPunct.test(next))
              res.can_open = true
            if (!res.can_close && cjkPunct.test(prev) && wordChar.test(next))
              res.can_close = true
            return res
          }
        })
      },
      transforms: {
        after(html, id) {
          if (html.includes('class="katex'))
            mathPages.add(id)
          else
            mathPages.delete(id)
          return html
        },
        extraScripts: (_frontmatter, id) => mathPages.has(id) ? [`import 'katex/dist/katex.min.css'`] : [],
      },
      frontmatterPreprocess(frontmatter, options, id, defaults) {
        if (frontmatter.date) {
          frontmatter.date = normalizeDate(frontmatter.date)
        }
        (() => {
          if (!id.endsWith('.md'))
            return
          // pages/posts/index.md -> "posts", so it doesn't collide with the home page's og/index.png
          const name = basename(id, '.md')
          const route = name === 'index' && basename(dirname(id)) !== 'pages' ? basename(dirname(id)) : name
          if (frontmatter.image || !frontmatter.title)
            return
          const path = `og/${route}.png`
          promises.push(
            fs.existsSync(`${id.slice(0, -3)}.png`)
              ? fs.copy(`${id.slice(0, -3)}.png`, `public/${path}`)
              : generateOg(frontmatter.title!.replace(/\s-\s.*$/, '').trim(), `public/${path}`),
          )
          frontmatter.image = `https://yikmingchen.com/${path}`
        })()
        const head = defaults(frontmatter, options)
        return { head, frontmatter }
      },
    }),

    AutoImport({
      imports: [
        'vue',
        VueRouterAutoImports,
        '@vueuse/core',
      ],
    }),

    Components({
      extensions: ['vue', 'md'],
      dts: true,
      include: [/\.vue$/, /\.vue\?vue/, /\.md$/],
      resolvers: [
        IconsResolver({
          componentPrefix: '',
        }),
      ],
    }),

    Inspect(),

    Icons({
      defaultClass: 'inline',
      defaultStyle: 'vertical-align: sub;',
    }),

    Exclude(),

    {
      name: 'await',
      async closeBundle() {
        await Promise.all(promises)
      },
    },
  ],

  build: {
    rollupOptions: {
      onwarn(warning, next) {
        if (warning.code !== 'UNUSED_EXTERNAL_IMPORT')
          next(warning)
      },
    },
  },

  ssgOptions: {
    formatting: 'minify',
    // Skip dynamic routes (vite-ssg default), but render the catch-all page to
    // dist/404.html, which GitHub Pages serves for unknown URLs.
    includedRoutes: paths => [...paths.filter(i => !i.includes(':') && !i.includes('*')), '/404'],
  },
})

const ogSVg = fs.readFileSync('./scripts/og-template.svg', 'utf-8')

async function generateOg(title: string, output: string) {
  if (fs.existsSync(output))
    return

  await fs.mkdir(dirname(output), { recursive: true })
  // breakline every 30 chars
  const lines = title.trim().split(/(.{0,30})(?:\s|$)/g).filter(Boolean)

  const data: Record<string, string> = {
    line1: lines[0],
    line2: lines[1],
    line3: lines[2],
  }
  const escapeXml = (s = '') => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const svg = ogSVg.replace(/\{\{([^}]+)\}\}/g, (_, name) => escapeXml(data[name]))

  console.log(`Generating ${output}`)
  try {
    await sharp(Buffer.from(svg))
      .resize(1200 * 1.1, 630 * 1.1)
      .png()
      .toFile(output)
  }
  catch (e) {
    console.error('Failed to generate og image', e)
  }
}
