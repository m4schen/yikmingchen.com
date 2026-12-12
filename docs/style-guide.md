# Style guide

Typography-first minimalism: porcelain light surface (`#fdfdfc`), quiet black dark
surface (`#050505`), Newsreader serif headings over Inter prose, a single pine-green
link/quote accent (`#2f5d50` / `#7eb3a0`), and margin-only plum art kept off reading
pages.

Tokens live in `src/styles/main.css` and `src/styles/markdown.css`. Mechanical rules
live in `scripts/check-style.ts` and `scripts/verify-dist.ts`—do not duplicate or
argue around them in prose.

## Principles

1. **Text first.** A page is a column of readable text; everything else supports it.
2. **Hierarchy from size, weight and grey, not color.**
3. **One way to do each thing.** Use tokens in `src/styles/`, never one-off values.
4. **Decoration stays in the margin.** Art and outlined numbers never compete with text.
5. **Quiet and fast.** No third-party embeds by default; respect `prefers-reduced-motion`.

## Layout

- **Text column:** `.prose`, at most `65ch` (~656px), centered, `px-7` gutter.
- **Full-width pages:** opt in with `<!-- @layout-full-width -->` (Projects, Photos).
- **Table of contents:** only when a page has `[[toc]]` (or `<ListProjects>` with 2+
  categories). Sits in the left margin at `>= 1280px` and hides below.
- **Tables:** stay within the column; scroll horizontally below `768px`.
- **Wide figures:** captioned figures may widen to `52rem`, stopping `260px` from each
  viewport edge when a TOC is visible.
- **Vertical rhythm:** paragraphs `1.25em` apart, `2.4em` above each `h2`.

## Typography

Four families, each with one job (`unocss.config.ts`, enforced by `pnpm verify`):

- **Inter** (`400/500/600`, `400i/500i`): body prose and UI.
- **Newsreader** (`400/500`, `400i/500i`): headings (`h1`–`h3`), Blog/Notes tabs, and
  blockquotes.
- **DM Mono** (`400`): code.
- **Roboto Condensed** (`400`): magic-link chips only (`src/styles/markdown.css`).
- **KaTeX fonts:** math only, loaded on pages containing math.

| Role                 | Size   | Weight     | Line height | Notes                              |
| -------------------- | ------ | ---------- | ----------- | ---------------------------------- |
| Body                 | 16px   | 400        | 1.75 (28px) | Inter; `<strong>`/`<th>` are 600   |
| Page title (h1)      | 2.18em | 500        | 1.22        | Newsreader, tracking `-0.015em`    |
| Section (h2)         | 1.48em | 500        | 1.35        | Newsreader, tracking `-0.01em`     |
| Subsection (h3)      | 1.18em | 500 italic | 1.5         | Newsreader; upright on `lang="zh"` |
| Blockquote           | 1em    | 400        | 1.75        | Newsreader, 4px `--link-underline` |
| Meta (date, reading) | 1em    | 400        |             | 50% opacity                        |
| Caption              | 13px   | 400        | 1.45        | `--fg-light`, centered             |
| Inline code          | 0.92em | 400        |             | DM Mono                            |

Chinese uses system stacks without shipping a CJK webfont (sans: PingFang SC / Hiragino
Sans GB / Noto Sans CJK SC / Microsoft YaHei; serif: Songti SC / STSong / Noto Serif CJK
SC / Source Han Serif SC / Microsoft YaHei).

## Color

- **Surfaces & ink:** tokens in `src/styles/main.css` (`--c-bg`: `#fdfdfc` light,
  `#050505` dark) and `src/styles/markdown.css` (`--fg*`, Shiki `#f6f6f4` / `#0e0e0e`).
- **Single accent:** `--link-accent` (`#2f5d50` light, `#7eb3a0` dark) and
  `--link-underline` for inline links and the 4px blockquote left border.
- **Semantic color only elsewhere:** Shiki syntax themes, diffs, GitHub alerts, dev-only
  draft banner, and photo/image content.
- **Both themes, always:** verify visible changes in light and dark mode.

## Links, images & motion

- **Inline links:** inherit prose weight, 1.5px `--link-underline` (`offset: 3px`),
  solid `--link-accent` on hover. Opt out on tabs/buttons with `no-underline!`.
- **Standalone action links & external tools:** no third-party iframes, rounded pill
  buttons, or shadowed cards. Elevate a primary external action (such as
  `<CoffeeBookingCard>`) through typography alone: Newsreader serif (`~1.2–1.3em`),
  the same 1.5px `--link-underline` / `--link-accent` hover, a quiet
  `i-carbon-arrow-up-right` (`↗`, matching external redirects in `ListPosts.vue`), and an
  optional faint mono URL on desktop to anchor the `65ch` column. Keep dynamic details
  (hours, duration, meeting tools) in the external tool—never duplicate them in static
  copy. Leave internal links arrow-free (`> cd ..` is a monospace shell prompt, not an
  arrow).
- **Nav bar:** words for main sections (Blog, Projects); icons for photos, external
  profiles, RSS, and theme toggle. At most ~6 items, no dropdowns.
- **Images:** no shadows, no borders, max `4px` radius, short centered captions,
  `alt` required. Photos run through `pnpm organize-photos`; other images through
  `pnpm compress`.
- **Background art:** `art: plum` only on `/`, `/index-zh`, `/posts`, `/notes`
  (enforced by `pnpm lint:style`). `ArtPlum.vue` draws only in side margins at
  `>= 1024px`, pauses at 0% idle CPU when done, and renders a still frame under
  `prefers-reduced-motion`.
- **Entrance motion:** staggered `slide-enter` only.

## Writing, math & code

- **Voice:** first person, plain words, short sentences. No marketing superlatives, no
  emoji in titles or UI.
- **English titles:** Title Case for page/post titles; sentence case for headings inside
  a post.
- **Reference sections & citations:** prefer natural inline links in prose (use numbered
  `[1]` inline refs only in dense technical derivations citing the same source
  repeatedly). Always end with `## References` (both EN and ZH), formatted as
  `Author(s). [Title](URL). Venue or arXiv, Year.`. Add `cite: <short-en-key>` (or `true`)
  in frontmatter on technical deep dives to render a collapsible citation block in the
  footer; omit on personal essays.
- **Chinese:** full-width punctuation (`，。：；！？「」（）`), space between Chinese
  and Latin/digits, no space next to full-width punctuation (enforced by `lint:style`).
- **Multilingual pages:** core standalone prose pages (such as `/` and `/coffee`, or
  future `/about` / `/now`) use one route per language—English at `/<page>` and other
  languages at `/<page>-<lang>` (e.g. `/index-zh`, `/coffee-zh` with `lang: zh`)—linked
  at the top with the `Available in:` switcher so new languages can be added without
  stacking copies on one page. Every language homepage (`/`, `/index-<lang>`) omits
  `> cd ..`, and top-level localized pages (`/<page>-<lang>`) return via `> cd ..` to
  their matching `/index-<lang>` homepage (enforced in `WrapperPost.vue` and
  `tests/e2e/smoke.spec.ts`). Keep list/collection pages (`/projects`, `/use`,
  `/media`, `/sports`, `/photos`) single-page, and blog posts one language per file.
- **Dates & reading time:** `formatDate` ("Mar 15, 2026") and `5min`.
- **Math:** build-time KaTeX (`$...$` inline at `1.1em`, `$$` display). Keep math in
  plain markdown, not raw HTML; escape literal `\$` on lines that also contain math.
- **Code:** always name the language; use Shiki `// [!code ++]` / `// [!code highlight]`
  instead of code screenshots.

## Enforcement

Mechanical rules are checked automatically—prefer moving fixed rules into these scripts
over adding prose here:

- `pnpm lint:style` (`scripts/check-style.ts`): monochrome/token colors (including
  `src/styles/`), weight `<= 600`, allowed font utilities, `art: plum` page allowlist,
  post frontmatter/filename invariants, no HTML entities in frontmatter, no trailing
  slashes on internal links, and Chinese punctuation/spacing. Accepts file paths for
  scoped runs.
- `pnpm verify` (`scripts/verify-dist.ts`): per-family shipped font & weight caps
  (`Inter <= 600`, `Newsreader <= 500`, `DM Mono / Roboto Condensed == 400`), size
  budgets, TOC presence, KaTeX rendering, broken/placeholder links, feed coverage,
  privacy, and image metadata. Accepts `--only <files...>` for post-scoped runs.
- `pnpm test:e2e` (`tests/e2e/smoke.spec.ts`): client rendering, margin TOC, mobile
  tables, KaTeX loading, filters, theme toggle, photo preview, and reduced-motion plum.
