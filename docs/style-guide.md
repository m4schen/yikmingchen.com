# Style guide

Typography-first minimalism: porcelain light surface (`#fdfdfc`), quiet black dark
surface (`#050505`), Newsreader serif headings over Inter prose, a single pine-green
link/quote accent (`#2f5d50` / `#7eb3a0`), and margin-only plum art kept off reading
pages.

Tokens live in `src/styles/main.css` and `src/styles/markdown.css`. Mechanical rules
are enforced by `scripts/check-style.ts`, `scripts/verify-dist.ts`, and
`tests/e2e/smoke.spec.ts`—do not duplicate them here.

## Principles

1. **Text first.** A page is a column of readable text; everything else supports it.
2. **Hierarchy from size, weight and grey, not color.**
3. **One way to do each thing.** Use tokens in `src/styles/`, never one-off values.
4. **Decoration stays in the margin.** Art and ornament never compete with text.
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

Four families, each with one job (`unocss.config.ts`): **Inter** (`400/500/600`,
`400i/500i`) for body/UI, **Newsreader** (`400/500`, `400i/500i`) for headings and
blockquotes, **DM Mono** (`400`) for code and metadata, **Roboto Condensed** (`400`)
for magic-link chips only, plus **KaTeX** on math pages only.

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

- **Surfaces & ink:** `--c-bg` (`#fdfdfc` / `#050505`) in `src/styles/main.css`;
  `--fg*` and Shiki surfaces (`#f6f6f4` / `#0e0e0e`) in `src/styles/markdown.css`.
- **Single accent:** `--link-accent` (`#2f5d50` light, `#7eb3a0` dark) and
  `--link-underline` for inline links, blockquote borders, active TOC/filter states,
  and the scroll-progress ring.
- **Semantic color only elsewhere:** Shiki syntax themes, diffs, GitHub alerts, dev-only
  draft banner, and photo/image content. Always verify both light and dark mode.

## Links, images & motion

- **Inline links:** inherit prose weight, 1.5px `--link-underline` (`offset: 3px`),
  solid `--link-accent` on hover. Opt out on UI controls with `no-underline!`.
- **External actions & tools:** no third-party iframes, pill buttons, or shadowed cards;
  elevate primary actions through typography and `i-carbon-arrow-up-right` (`↗`), keeping
  mutable details in the external tool (see `docs/decisions.md`). Leave internal links
  arrow-free.
- **Nav bar:** words for main sections (Blog, Projects); icons for photos, external
  profiles, RSS, and theme toggle. At most ~6 items, no dropdowns.
- **Images:** no shadows, no borders, max `4px` radius, short centered captions,
  `alt` required. Process photos via `pnpm organize-photos`, others via `pnpm compress`.
- **Background art:** `art: plum` only on `/`, `/index-zh`, `/posts`; margin-only at
  `>= 1024px`, 0% idle CPU when done, still frame under `prefers-reduced-motion`.
- **Entrance motion:** staggered `slide-enter` only.

## Writing, math & code

- **Voice:** first person, plain words, short sentences. No marketing superlatives, no
  emoji in titles or UI.
- **Post descriptions:** 1–2 crisp lines (~25–40 Chinese chars or ~15–22 English words)
  stating the core thesis, tension, or concrete takeaway directly—no meta-framing ("This
  post records…", "一段旧文…") and no repeating the title.
- **English titles:** Title Case for page/post titles; sentence case for headings inside
  a post.
- **Reference sections & citations:** prefer natural inline links in prose (use numbered
  `[1]` inline refs only in dense technical derivations citing the same source
  repeatedly). Always end with `## References` (both EN and ZH), formatted as
  `Author(s). [Title](URL). Venue or arXiv, Year.`. Add `cite: <short-en-key>` (or `true`)
  in frontmatter on technical deep dives to render a collapsible citation block in the
  footer, and `errata: true` to render a pre-filled GitHub Issue errata link above
  `share on`; omit both on personal essays.
- **Chinese:** full-width punctuation (`，。：；！？「」（）`), space between Chinese
  and Latin/digits, no space next to full-width punctuation.
- **Multilingual pages:** one route per language (`/<page>` for English, `/<page>-<lang>`
  for others), linked via the top `Available in:` switcher; localized homepages omit
  `> cd ..`, and localized top-level pages return to `/index-<lang>` (see
  `docs/decisions.md`). Paired blog posts (`<slug>.md` + `<slug>-zh.md`) collapse into
  one row on `/posts`.
- **Dates & reading time:** `YYYY-MM` on `/posts`, `formatDate` ("Mar 15, 2026") + `5min`
  inside posts.
- **Math & code:** build-time KaTeX (`$...$` / `$$`) in plain markdown (escape literal
  `\$` on math lines). Always name code block languages; use Shiki highlight notation
  instead of code screenshots.
