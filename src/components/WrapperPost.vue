<script setup lang='ts'>
import { formatDate, hasMarginToc } from '~/logics'

const { frontmatter } = defineProps({
  frontmatter: {
    type: Object,
    required: true,
  },
})

const router = useRouter()
const route = useRoute()
const content = ref<HTMLDivElement>()

const _base = 'https://yikmingchen.com'
const _repo = 'https://github.com/m4schen/yikmingchen.com'
const postUrl = computed(() => `${_base}${route.path}`)
const postTitle = computed(() => String(frontmatter.display ?? frontmatter.title ?? ''))
const shareText = computed(() => `Reading ${postUrl.value}\n\nI think...`)
const blueskyUrl = computed(() => `https://bsky.app/intent/compose?text=${encodeURIComponent(shareText.value)}`)
const tweetUrl = computed(() => `https://x.com/intent/post?text=${encodeURIComponent(shareText.value)}`)
const hnUrl = computed(() => `https://news.ycombinator.com/submitlink?u=${encodeURIComponent(postUrl.value)}&t=${encodeURIComponent(postTitle.value)}`)
const linkedinUrl = computed(() => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(postUrl.value)}`)
const errataUrl = computed(() => {
  if (frontmatter.errata !== true)
    return ''
  const params = new URLSearchParams({
    title: `[Errata] ${postTitle.value}`,
    body: [
      `Post: ${postUrl.value}`,
      '',
      '<!-- Describe the typo, broken link, or technical correction here. -->',
      '',
    ].join('\n'),
  })
  return `${_repo}/issues/new?${params.toString()}`
})

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const citationMeta = computed(() => {
  if (!frontmatter.cite || !frontmatter.date)
    return null
  const iso = frontmatter.date instanceof Date
    ? frontmatter.date.toISOString().slice(0, 10)
    : String(frontmatter.date).slice(0, 10)
  const [year = '2026', monthStr = '01'] = iso.split('-')
  const month = MONTHS[Math.max(0, Number(monthStr) - 1)] || 'Jan'
  const rawKey = typeof frontmatter.cite === 'string'
    ? frontmatter.cite
    : (route.path.split('/').pop() || 'post').replace(/-zh$/, '').split('-')[0]
  const slugKey = rawKey.toLowerCase().replace(/[^a-z0-9]/g, '') || 'post'
  return { year, month, slugKey }
})

const plainCitation = computed(() => {
  if (!citationMeta.value)
    return ''
  const { year, month } = citationMeta.value
  return `Chen, Yiming. "${postTitle.value}". yikmingchen.com (${month} ${year}). ${postUrl.value}`
})

const bibtex = computed(() => {
  if (!citationMeta.value)
    return ''
  const { year, month, slugKey } = citationMeta.value
  return [
    `@article{chen${year}${slugKey},`,
    `  title   = {${postTitle.value}},`,
    `  author  = {Chen, Yiming},`,
    `  journal = {yikmingchen.com},`,
    `  year    = {${year}},`,
    `  month   = {${month}},`,
    `  url     = {${postUrl.value}}`,
    `}`,
  ].join('\n')
})

const copiedKey = ref<'plain' | 'bibtex' | null>(null)
async function copyCitation(kind: 'plain' | 'bibtex') {
  const text = kind === 'plain' ? plainCitation.value : bibtex.value
  if (!text || typeof navigator === 'undefined' || !navigator.clipboard)
    return
  await navigator.clipboard.writeText(text)
  copiedKey.value = kind
  setTimeout(() => {
    if (copiedKey.value === kind)
      copiedKey.value = null
  }, 1800)
}

let tocRafId = 0
let tocPairs: Array<{ link: HTMLAnchorElement, heading: HTMLElement }> = []
let tocList: HTMLElement | null = null

function updateActiveToc() {
  tocRafId = 0
  if (!tocPairs.length)
    return

  let active = tocPairs[0]
  const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4
  if (atBottom) {
    active = tocPairs[tocPairs.length - 1]
  }
  else {
    const offset = 120
    for (const pair of tocPairs) {
      if (pair.heading.getBoundingClientRect().top <= offset)
        active = pair
      else
        break
    }
  }

  for (const { link } of tocPairs)
    link.classList.toggle('toc-active', link === active.link)

  // Keep the active item in view inside long scrollable TOCs without moving page scroll
  if (tocList && tocList.scrollHeight > tocList.clientHeight) {
    const listRect = tocList.getBoundingClientRect()
    const linkRect = active.link.getBoundingClientRect()
    if (linkRect.top < listRect.top + 16)
      tocList.scrollTop -= listRect.top + 16 - linkRect.top
    else if (linkRect.bottom > listRect.bottom - 16)
      tocList.scrollTop += linkRect.bottom - (listRect.bottom - 16)
  }
}

function scheduleActiveToc() {
  if (!tocRafId)
    tocRafId = window.requestAnimationFrame(updateActiveToc)
}

onBeforeUnmount(() => {
  if (tocRafId) {
    window.cancelAnimationFrame(tocRafId)
    tocRafId = 0
  }
})

onUnmounted(() => {
  if (typeof document !== 'undefined')
    hasMarginToc.value = Boolean(document.querySelector('.table-of-contents'))
})

onMounted(() => {
  const root = content.value
  const tocEl = root?.querySelector<HTMLElement>('.table-of-contents') ?? null
  hasMarginToc.value = Boolean(tocEl)
  tocList = tocEl?.querySelector<HTMLElement>(':scope > ul') ?? null
  tocPairs = tocEl
    ? Array.from(tocEl.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')).flatMap((link) => {
        const hash = link.getAttribute('href')
        if (!hash || hash.length < 2)
          return []
        const heading = document.getElementById(decodeURIComponent(hash.slice(1)))
        return heading ? [{ link, heading }] : []
      })
    : []

  const navigate = () => {
    if (location.hash) {
      const el = document.querySelector(decodeURIComponent(location.hash))
      if (el) {
        const rect = el.getBoundingClientRect()
        const y = window.scrollY + rect.top - 40
        window.scrollTo({
          top: y,
          behavior: 'smooth',
        })
        scheduleActiveToc()
        return true
      }
    }
  }

  const handleAnchors = (
    event: MouseEvent & { target: HTMLElement },
  ) => {
    const link = event.target.closest('a')

    if (
      !event.defaultPrevented
      && link
      && event.button === 0
      && link.target !== '_blank'
      && link.rel !== 'external'
      && !link.download
      && !event.metaKey
      && !event.ctrlKey
      && !event.shiftKey
      && !event.altKey
    ) {
      const url = new URL(link.href)
      if (url.origin !== window.location.origin)
        return

      event.preventDefault()
      const { pathname, hash } = url
      if (hash && (!pathname || pathname === location.pathname)) {
        window.history.replaceState({}, '', hash)
        navigate()
      }
      else {
        router.push({ path: pathname, hash })
      }
    }
  }

  useEventListener(window, 'hashchange', navigate)
  useEventListener(window, 'scroll', scheduleActiveToc, { passive: true })
  useEventListener(window, 'resize', scheduleActiveToc, { passive: true })
  useEventListener(content.value!, 'click', handleAnchors, { passive: false })

  updateActiveToc()

  setTimeout(() => {
    if (!navigate())
      setTimeout(navigate, 1000)
  }, 1)
})

const isHome = computed(() => route.path === '/' || /^\/index-[a-z]+(?:-[a-z0-9]+)*$/i.test(route.path))

const parentPath = computed(() => {
  const parent = route.path.split('/').slice(0, -1).join('/')
  if (parent)
    return parent
  const lang = (frontmatter.lang as string | undefined)
    || route.path.match(/-([a-z]{2,})$/i)?.[1]
  if (lang && lang !== 'en') {
    const langHome = `/index-${lang.toLowerCase()}`
    if (router.getRoutes().some(r => r.path === langHome))
      return langHome
  }
  return '/'
})

const ArtComponent = computed(() => {
  if (typeof window !== 'undefined' && frontmatter.art === 'plum')
    return defineAsyncComponent(() => import('./ArtPlum.vue'))
  return undefined
})
</script>

<template>
  <ClientOnly v-if="ArtComponent">
    <component :is="ArtComponent" />
  </ClientOnly>
  <div
    v-if="frontmatter.display ?? frontmatter.title"
    class="prose m-auto mb-8"
    :lang="frontmatter.lang"
    :class="[frontmatter.wrapperClass]"
  >
    <h1 class="mb-0 slide-enter-50">
      {{ frontmatter.display ?? frontmatter.title }}
    </h1>
    <p
      v-if="frontmatter.date"
      class="opacity-50 !-mt-6 slide-enter-50"
    >
      {{ formatDate(frontmatter.date, false) }} <span v-if="frontmatter.duration">· {{ frontmatter.duration }}</span>
    </p>
    <p v-if="frontmatter.place" class="mt--4!">
      <span op50>at </span>
      <a v-if="frontmatter.placeLink" :href="frontmatter.placeLink" target="_blank">
        {{ frontmatter.place }}
      </a>
      <span v-else font-semibold>
        {{ frontmatter.place }}
      </span>
    </p>
    <p
      v-if="frontmatter.subtitle"
      class="opacity-50 !-mt-6 italic slide-enter"
    >
      {{ frontmatter.subtitle }}
    </p>
    <p
      v-if="frontmatter.draft"
      class="slide-enter" bg-orange-4:10 text-orange-4 border="l-3 orange-4" px4 py2
    >
      This is a draft post, the content may be incomplete. Please check back later.
    </p>
  </div>
  <article
    ref="content"
    :lang="frontmatter.lang"
    :class="frontmatter.class"
  >
    <slot />
  </article>
  <div v-if="!isHome" class="prose m-auto mt-8 mb-8 slide-enter animate-delay-500 print:hidden">
    <details v-if="bibtex" class="cite-details">
      <summary class="cite-summary cursor-pointer select-none">
        <span font-mono op50>> </span>
        <span op50 hover:op80 transition>cite this post</span>
      </summary>
      <div class="cite-box mt-2 mb-2.5">
        <div class="cite-block">
          <div class="cite-header">
            <span class="cite-label font-mono text-xs op50">Cited as</span>
            <button type="button" class="cite-copy font-mono text-xs" @click="copyCitation('plain')">
              {{ copiedKey === 'plain' ? 'copied' : 'copy' }}
            </button>
          </div>
          <p class="cite-plain">
            {{ plainCitation }}
          </p>
        </div>
        <div class="cite-block cite-block-divider">
          <div class="cite-header">
            <span class="cite-label font-mono text-xs op50">BibTeX</span>
            <button type="button" class="cite-copy font-mono text-xs" @click="copyCitation('bibtex')">
              {{ copiedKey === 'bibtex' ? 'copied' : 'copy' }}
            </button>
          </div>
          <pre class="cite-code"><code>{{ bibtex }}</code></pre>
        </div>
      </div>
    </details>
    <div v-if="errataUrl">
      <span font-mono op50>> </span>
      <span op50>found an error? </span>
      <a :href="errataUrl" target="_blank" rel="noopener noreferrer" op50 hover:op80 focus-visible:op80>open a GitHub issue</a>
    </div>
    <template v-if="frontmatter.duration">
      <span font-mono op50>> </span>
      <span op50>share on </span>
      <a :href="blueskyUrl" target="_blank" rel="noopener noreferrer" op50>Bluesky</a>
      <span op25> / </span>
      <a :href="tweetUrl" target="_blank" rel="noopener noreferrer" op50>X (Twitter)</a>
      <span op25> / </span>
      <a :href="hnUrl" target="_blank" rel="noopener noreferrer" op50>Hacker News</a>
      <span op25> / </span>
      <a :href="linkedinUrl" target="_blank" rel="noopener noreferrer" op50>LinkedIn</a>
      <br>
    </template>
    <span font-mono op50>> </span>
    <RouterLink
      :to="parentPath"
      class="font-mono op50 hover:op75"
      v-text="'cd ..'"
    />
  </div>
</template>

<style scoped>
.cite-summary {
  list-style: none;
}

.cite-summary::-webkit-details-marker {
  display: none;
}

.cite-box {
  border-top: 1px solid rgba(125, 125, 125, 0.16);
  border-bottom: 1px solid rgba(125, 125, 125, 0.16);
  padding: 0.65rem 0;
}

.cite-block-divider {
  margin-top: 0.65rem;
  padding-top: 0.65rem;
  border-top: 1px solid rgba(125, 125, 125, 0.1);
}

.cite-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.35rem;
}

.cite-plain {
  margin: 0 !important;
  font-size: 0.85rem;
  line-height: 1.55;
  color: var(--fg);
  word-break: break-word;
}

.cite-code {
  margin: 0 !important;
  padding: 0 !important;
  font-size: 0.8125rem;
  line-height: 1.55;
  overflow-x: auto;
  scrollbar-width: none;
  background: transparent !important;
}

.cite-code::-webkit-scrollbar {
  display: none;
}

.cite-copy {
  border: 0;
  background: transparent;
  color: var(--fg-light);
  cursor: pointer;
  padding: 0.1rem 0.25rem;
  transition: color 0.15s ease;
}

.cite-copy:hover {
  color: var(--link-accent);
}
</style>
