<script setup lang="ts">
import type { Post } from '~/types'
import { useRoute, useRouter } from 'vue-router'
import { englishOnly, formatYearMonth } from '~/logics'

interface PostEntry {
  key: string
  en?: Post
  zh?: Post
  date: string
  tags: string[]
}

const props = defineProps<{
  type?: string
  posts?: Post[]
  extra?: Post[]
}>()

const router = useRouter()
const route = useRoute()

const routes: Post[] = router.getRoutes()
  .filter(i => i.path.startsWith('/posts') && i.meta.frontmatter.date && !i.meta.frontmatter.draft)
  .filter(i => !i.path.endsWith('.html') && (i.meta.frontmatter.type || 'blog').split('+').includes(props.type || 'blog'))
  .filter(i => !i.meta.frontmatter.title?.includes('[TEMPLATE]'))
  .map(i => ({
    path: i.meta.frontmatter.redirect || i.path,
    title: i.meta.frontmatter.title,
    date: i.meta.frontmatter.date,
    lang: i.meta.frontmatter.lang,
    tags: Array.isArray(i.meta.frontmatter.tags) ? i.meta.frontmatter.tags.map(String) : [],
    desc: i.meta.frontmatter.description || i.meta.frontmatter.desc,
    duration: i.meta.frontmatter.duration,
    redirect: i.meta.frontmatter.redirect,
  }))

const baseEntries = computed<PostEntry[]>(() => {
  const all = [...(props.posts || routes), ...props.extra || []]
  const grouped = new Map<string, PostEntry>()

  for (const post of all) {
    const isExternal = post.path.includes('://')
    const isZh = post.lang === 'zh' || (!isExternal && post.path.endsWith('-zh'))
    const key = isExternal
      ? post.path
      : (isZh ? post.path.replace(/-zh$/, '') : post.path)

    let entry = grouped.get(key)
    if (!entry) {
      entry = {
        key,
        date: post.date,
        tags: [],
      }
      grouped.set(key, entry)
    }

    if (isZh)
      entry.zh = post
    else
      entry.en = post

    if (+new Date(post.date) > +new Date(entry.date))
      entry.date = post.date
    for (const tag of post.tags || []) {
      if (!entry.tags.includes(tag))
        entry.tags.push(tag)
    }
  }

  return Array.from(grouped.values())
    .sort((a, b) => +new Date(b.date) - +new Date(a.date))
    .filter(entry => !englishOnly.value || Boolean(entry.en))
})

const tagCounts = computed(() => {
  const counts = new Map<string, number>()
  for (const entry of baseEntries.value) {
    for (const tag of entry.tags)
      counts.set(tag, (counts.get(tag) || 0) + 1)
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
})

const selectedTag = computed(() => {
  const q = route.query.tag
  const tag = Array.isArray(q) ? q[0] : q
  if (!tag)
    return null
  return tagCounts.value.some(([name]) => name === tag) ? tag : null
})

function selectTag(tag: string | null) {
  const next = selectedTag.value === tag ? null : tag
  const query = { ...route.query }
  if (next)
    query.tag = next
  else
    delete query.tag
  router.replace({ query })
}

const entries = computed(() =>
  selectedTag.value
    ? baseEntries.value.filter(entry => entry.tags.includes(selectedTag.value!))
    : baseEntries.value,
)

function primaryPost(entry: PostEntry): Post {
  if (englishOnly.value && entry.en)
    return entry.en
  return entry.en || entry.zh!
}
</script>

<template>
  <div class="blog-index">
    <nav v-if="tagCounts.length" class="tag-bar slide-enter" aria-label="Filter posts by tag">
      <button
        type="button"
        class="tag-btn"
        :class="{ 'tag-active': selectedTag === null }"
        :aria-pressed="selectedTag === null"
        @click="selectTag(null)"
      >
        <span class="tag-label">All</span>
        <span class="tag-count">{{ baseEntries.length }}</span>
      </button>
      <button
        v-for="[tag, count] in tagCounts"
        :key="tag"
        type="button"
        class="tag-btn"
        :class="{ 'tag-active': selectedTag === tag }"
        :aria-pressed="selectedTag === tag"
        @click="selectTag(tag)"
      >
        <span class="tag-label">#{{ tag }}</span>
        <span class="tag-count">{{ count }}</span>
      </button>
    </nav>

    <ul class="post-ledger">
      <template v-if="!entries.length">
        <div py4 op50>
          { nothing here yet }
        </div>
      </template>

      <li
        v-for="entry, idx in entries"
        :key="entry.key"
        class="post-row slide-enter"
        :style="{
          '--enter-stage': idx,
          '--enter-step': '40ms',
        }"
      >
        <div class="post-head">
          <component
            :is="primaryPost(entry).path.includes('://') ? 'a' : 'RouterLink'"
            v-bind="
              primaryPost(entry).path.includes('://') ? {
                href: primaryPost(entry).path,
                target: '_blank',
                rel: 'noopener noreferrer',
              } : {
                to: primaryPost(entry).path,
              }
            "
            class="item post-title"
          >
            <span>{{ primaryPost(entry).title }}</span>
            <span
              v-if="primaryPost(entry).redirect"
              align-middle op50 text-xs ml-1
              i-carbon-arrow-up-right
              title="External"
            />
          </component>

          <div class="post-meta">
            <span v-if="entry.en && entry.zh && !englishOnly" class="post-langs">
              <RouterLink :to="entry.en.path" class="post-lang">EN</RouterLink>
              <span class="post-sep">/</span>
              <RouterLink :to="entry.zh.path" class="post-lang">中文</RouterLink>
            </span>
            <time class="post-date" :datetime="primaryPost(entry).date">
              {{ formatYearMonth(primaryPost(entry).date) }}
            </time>
          </div>
        </div>

        <p v-if="primaryPost(entry).desc" class="post-desc">
          {{ primaryPost(entry).desc }}
        </p>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.tag-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.45rem 1.05rem;
  padding-bottom: 0.7rem;
  margin-bottom: 0;
}

.tag-btn {
  display: inline-flex;
  align-items: baseline;
  gap: 0.25rem;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--fg-light);
  font-family: inherit;
  font-size: 0.875rem;
  line-height: 1.5;
  cursor: pointer;
  transition: color 0.15s ease;
}

.tag-btn:hover {
  color: var(--fg-deeper);
}

.tag-btn.tag-active {
  color: var(--link-accent);
  font-weight: 500;
}

.tag-btn.tag-active .tag-label {
  text-decoration: underline;
  text-decoration-color: var(--link-underline);
  text-decoration-thickness: 1.5px;
  text-underline-offset: 5px;
}

.tag-count {
  font-family: 'DM Mono', monospace;
  font-size: 0.75rem;
  opacity: 0.55;
}

.post-ledger {
  list-style: none;
  padding: 0;
  margin: 0;
  border-top: 1px solid rgba(125, 125, 125, 0.16);
}

.post-ledger > li {
  padding: 0.72rem 0;
  margin: 0;
  border-bottom: 1px solid rgba(125, 125, 125, 0.09);
}

.post-ledger > li::before {
  display: none;
}

.post-ledger > li:last-child {
  border-bottom: none;
}

.post-head {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

@media (min-width: 640px) {
  .post-head {
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
    gap: 1rem;
  }
}

.post-title {
  font-family: 'Newsreader', 'Songti SC', 'STSong', 'Noto Serif CJK SC', 'Source Han Serif SC', Georgia, serif;
  font-size: 1.12rem;
  font-weight: 500;
  line-height: 1.38;
  letter-spacing: -0.01em;
  color: var(--fg-deeper);
  opacity: 0.88;
  text-decoration: none;
  transition:
    color 0.15s ease,
    opacity 0.15s ease;
}

.post-title:hover {
  color: var(--link-accent);
  opacity: 1;
  text-decoration: underline;
  text-decoration-color: var(--link-underline);
  text-decoration-thickness: 1.5px;
  text-underline-offset: 4px;
}

.post-meta {
  display: inline-flex;
  align-items: baseline;
  gap: 0.75rem;
  flex-shrink: 0;
  font-family: 'DM Mono', monospace;
  font-size: 0.75rem;
  color: var(--fg-light);
  white-space: nowrap;
}

.post-langs {
  display: inline-flex;
  align-items: baseline;
  gap: 0.25rem;
  font-family:
    'Inter',
    -apple-system,
    BlinkMacSystemFont,
    'PingFang SC',
    sans-serif;
  font-size: 0.75rem;
}

.post-lang {
  color: var(--fg-light);
  text-decoration: none;
  transition: color 0.15s ease;
}

.post-lang:hover {
  color: var(--link-accent);
  text-decoration: underline;
  text-decoration-color: var(--link-underline);
  text-underline-offset: 3px;
}

.post-sep {
  opacity: 0.4;
}

.post-desc {
  margin: 0.22rem 0 0 !important;
  font-size: 0.875rem;
  line-height: 1.52;
  color: var(--fg-light);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
