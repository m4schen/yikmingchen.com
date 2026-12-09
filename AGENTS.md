# AGENTS.md

Personal site of Mason (Yiming) Chen, live at https://yikmingchen.com. It is a Vue 3 +
vite-ssg static site whose content is mostly Markdown in `pages/`. It deploys to GitHub
Pages from `.github/workflows/ci.yml` on every push to `main`. It started as a fork of
[antfu.me](https://github.com/antfu/antfu.me); the template's unused parts have been removed.

## Commands

```sh
pnpm install          # Node 24 LTS (.nvmrc); pnpm version pinned by "packageManager"
pnpm dev              # http://localhost:3333 with hot reload
pnpm check            # everything CI runs: lint -> lint:style -> build -> typecheck -> verify -> test:e2e
pnpm lint --fix       # ESLint (@antfu/eslint-config) also formats; there is no Prettier
pnpm lint:style [files] # docs/style-guide.md rules (pass paths for post-scoped check)
pnpm build            # -> dist/, byte-for-byte what gets deployed
pnpm typecheck        # vue-tsc; needs the .d.ts files a build or dev run generates
pnpm verify [--only …]# checks dist/: rendered pages, links, og images, budgets (--only for posts)
pnpm test:e2e         # Playwright against dist/ served with GitHub Pages rules
pnpm serve:dist       # browse the real artifact at http://127.0.0.1:4173
pnpm perf [routes]    # CPU / fps / bytes per page (--mobile, --cpu 4); before and after perf work
pnpm shots [routes]   # light / dark / phone screenshots (--no-art, --full, --out dir) to compare
```

One-time setup for e2e: `pnpm exec playwright install chromium`.

## Definition of done

A change is done when `pnpm check` passes (or for post-only edits, scoped `eslint`,
`pnpm lint:style <post>`, `pnpm build`, and `pnpm verify --only <post>` — which is also
how `.github/workflows/ci.yml` scopes post-only and docs-only runs via `scripts/ci-scope.ts`).
A clean compile is not enough. If the
change is visible, it follows `docs/style-guide.md`, and you have looked at it on
`pnpm serve:dist` (light and dark, desktop and ~375px wide). If the change could affect speed, paste `pnpm perf` numbers from before
and after. `.claude/skills/verify-site/SKILL.md` has the full procedure.

When a check fails, fix the cause. Don't loosen a size budget in
`scripts/verify-dist.ts` unless the growth is intended, and if you do, say why in the
commit.

## Where things live

- `pages/` holds the routes, file-based: `pages/foo.md` -> `/foo`, `pages/posts/x.md` -> `/posts/x`.
  Markdown pages are wrapped by `src/components/WrapperPost.vue`, which reads the frontmatter.
- `src/components/` are auto-registered, so use `<ListPosts />` in any `.md`/`.vue`
  without an import. Vue, vue-router and `@vueuse/core` APIs are auto-imported too.
- `src/logics/index.ts` holds shared state (`isDark`, `englishOnly`) and `formatDate`.
- `data/*.ts` is typed data for `/media` and `/sports`. `photos/` holds the gallery
  images plus `.json` sidecars.
- `vite.config.ts` configures the markdown pipeline and OG image generation.
- `scripts/` holds build steps (`rss.ts`, `copy-fonts.ts`) and the verification tooling
  (`verify-dist.ts`, `serve-dist.ts`, `perf.ts`). `tests/e2e/` holds the browser tests.
- `docs/feature-map.md` covers every page and site-wide feature: source, how to
  reach it, how to verify it, and traps. **Read it before changing behavior.**
- `docs/style-guide.md` covers how the site looks and reads: layout, type, color,
  images, motion and writing. **Read it before changing anything visible or
  writing copy.**

## Paved roads

**New post or note.** Add `pages/posts/<kebab-slug>.md`. No brackets in the filename. Chinese posts
(`lang: zh`) are named in pinyin ending in `-zh`: `ming-tian-jian-jia-ran-xiao-jie-zh.md`.
Dates are zero-padded (`2024-06-27`). `pnpm lint:style` checks both.

```yaml
---
title: My Post # plain text: write "&", never "&amp;"
date: 2026-10-14T00:00:00Z
type: blog # blog -> /posts, note -> /notes
lang: en # zh for Chinese posts: drives the "English only" filter and <article lang>; the feed takes every language
tech: true # optional: technical post or technical thoughts, for the "Technical only" filter
duration: 5min
draft: true # optional: dev-only, never deployed (but still public on GitHub)
---
```

Copy markdown features from `pages/posts/[TEMPLATE]-blog-example.md`. For a long post,
put `[[toc]]` on its own line after the frontmatter to get the margin TOC. Math is
LaTeX: `$x^2$` inline, `$$` on its own lines for display. The first build generates
`public/og/<slug>.png`; commit it.

**New page.** Add `pages/<name>.md` with `title` (plus optional `display`, `subtitle`,
`description`, `art`). Link it from somewhere; `pnpm verify` warns about orphans. Add
a row to `docs/feature-map.md`.

**New component.** Add `src/components/<PascalName>.vue` using `<script setup lang="ts">`
and UnoCSS utilities (attributify is on: `<div flex gap-2>`). Look at `ListPosts.vue`
or `PhotoGrid.vue` for the house style, and follow `docs/style-guide.md`.

**Photos.** Put JPG/PNG files in `photos/` and run `pnpm organize-photos`. It renames
them to `p-<capture time>-000-N.jpg`, compresses them to 1440px with metadata (GPS)
stripped, and writes a `.json` sidecar with a blurhash. Then edit the sidecar's `text`.
Re-running it is safe. Details are in `ORGANIZE_PHOTOS.md`.

**Internal links.** Use `/genki`, never `/genki/`; GitHub Pages returns 404 for the
trailing slash.

**Branching & PRs.** Every independent change goes on a new branch cut from the
latest `origin/main` (e.g. `feat/...`, `fix/...`, `post/...`, `chore/...`), then
merges to `main` via PR. Fetch `origin` first; never push directly to `main` or
reuse a branch whose PR has already been merged. Always push only to `origin`
and target `m4schen/yikmingchen.com` for PRs (never `antfu/antfu.me`).

## Guardrails

These are enforced; you don't have to remember them, but don't work around them:

- **The repo and its whole git history are public.** Don't commit anything that
  shouldn't be on the site; deleting a file later doesn't remove it from history.
  Keep private, unfinished writing in `drafts/`, which is gitignored.
- `pnpm verify` fails on plain-text email addresses, machine paths, source maps,
  dot-directories, deployed drafts, and identifying image metadata (GPS, camera,
  author, XMP). `pnpm organize-photos` and `pnpm compress` strip metadata. Images
  exported from design tools (the old Canva avatar carried account IDs) need it too.

- Size budgets in `scripts/verify-dist.ts`: the entry bundle, every lazy library chunk,
  CSS, HTML and images. The site used to ship ~490 kB of pixi.js and 2 MB of photos.
- No third-party `<script src>` on any page (`pnpm verify`). Load an embed on demand,
  inside the component that needs it.
- `no-restricted-imports` in `eslint.config.js` blocks the removed heavy libraries,
  and its error message says what to use instead.
- Animated backgrounds must stay cheap: plain 2D canvas, a capped frame rate, and a
  still frame under `prefers-reduced-motion`. The e2e test checks the last one.
