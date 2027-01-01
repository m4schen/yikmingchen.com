# AGENTS.md

Personal site of Mason (Yiming) Chen, live at https://yikmingchen.com. Vue 3 +
vite-ssg static site whose content is Markdown in `pages/`, deployed to GitHub
Pages via `.github/workflows/ci.yml` on push to `main`.

## Commands

```sh
pnpm install            # Node 24 LTS (.nvmrc); pnpm pinned by "packageManager"
pnpm dev                # http://localhost:3333
pnpm check              # CI gate: lint -> lint:style -> build -> typecheck -> verify -> test:e2e
pnpm lint --fix         # ESLint (@antfu/eslint-config) also formats; no Prettier
pnpm serve:dist         # preview built dist/ at http://127.0.0.1:4173
```

Scoped and perf commands (`lint:style [files]`, `verify [--only …]`, `perf`,
`shots`, `organize-photos`, `compress`) live in `package.json`. One-time e2e
setup: `pnpm exec playwright install chromium`.

## Definition of done

A change is done when `pnpm check` passes (or for post-only edits, scoped
`eslint`, `pnpm lint:style <post>`, `pnpm build`, and `pnpm verify --only <post>`).
Visible changes must follow `docs/style-guide.md` and be checked on
`pnpm serve:dist` (light and dark, desktop and ~375px). Full procedure:
`.claude/skills/verify-site/SKILL.md`. Fix failing checks at the root cause;
only raise budgets in `scripts/verify-dist.ts` intentionally and explain why in
the commit.

## Where things live

- `pages/`: file-based routes (`pages/foo.md` -> `/foo`, `pages/posts/x.md` -> `/posts/x`),
  wrapped by `src/components/WrapperPost.vue`.
- `src/components/`: auto-registered globally; Vue, vue-router, and `@vueuse/core`
  are auto-imported.
- `data/*.ts`: typed data for `/media` and `/sports`; `photos/`: gallery images + sidecars.
- `scripts/` & `tests/e2e/`: build scripts, verification (`verify-dist.ts`, `check-style.ts`),
  and Playwright tests.
- `docs/feature-map.md`: route & behavior index + traps. **Read before changing behavior.**
- `docs/style-guide.md`: visual & writing rules. **Read before changing UI or copy.**
- `docs/decisions.md`: architecture decision log and how to reverse choices.

## Paved roads

**New post.** Add `pages/posts/<kebab-slug>.md` (Chinese `lang: zh` ends in `-zh`).
First build generates `public/og/<slug>.png`; commit it. Add `[[toc]]` on its own
line after frontmatter for long posts; LaTeX uses `$...$` / `$$`.

```yaml
---
title: My Post # plain text: write "&", never "&amp;"
date: 2026-10-14
type: blog
lang: en # zh for Chinese; paired <slug>.md + <slug>-zh.md collapse to one row on /posts
tags: [infra, ai] # optional: drives top #tag filter bar on /posts
cite: gpu # optional: adds collapsible citation + BibTeX (pass a short English key, or true)
errata: true # optional: adds a pre-filled GitHub Issue errata link in the footer
duration: 5min
description: One crisp line stating the thesis or concrete takeaway (no meta-framing).
draft: true # optional: dev-only, never deployed (still public on GitHub)
---
```

**New page.** Add `pages/<name>.md`, link it from somewhere, and add a row to
`docs/feature-map.md`.

**New component.** Add `src/components/<PascalName>.vue` with `<script setup lang="ts">`
and UnoCSS utilities, following `docs/style-guide.md`.

**Photos.** Drop images in `photos/` and run `pnpm organize-photos` (details in
`ORGANIZE_PHOTOS.md`), then edit each `.json` sidecar's `text`.

**Branching & PRs.** Cut a fresh branch from latest `origin/main` (`feat/...`,
`fix/...`, `post/...`, `chore/...`) and merge via PR. Never push directly to
`main` or reuse a merged branch. Push only to `origin` and target
`m4schen/yikmingchen.com` (never `antfu/antfu.me`).

## Guardrails

- **The repo and git history are public.** Never commit private material; keep
  unfinished private writing in gitignored `drafts/`.
- Animated backgrounds must stay cheap: plain 2D canvas, capped frame rate, and
  a still frame under `prefers-reduced-motion`.
- Mechanical rules (privacy, image EXIF, size budgets, trailing slashes, banned
  imports, monochrome tokens, Chinese punctuation) are enforced by `pnpm check`—do
  not work around them.
