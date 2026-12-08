# Style guide

The style is **paper-like typography-first minimalism**. A developer-minimal base in
the spirit of [antfu.me](https://antfu.me) is combined with the warm editorial feel of
[thinkingmachines.ai](https://thinkingmachines.ai): a warm ivory paper surface in light
mode, serif headings paired with readable sans-serif prose, low-saturation pine-green
link underlines, and restrained corner ink art kept strictly off reading pages.

Every rule below has a reason. If a change needs to break one, change this file in
the same PR and say why.

## Principles

1. **Text first.** A page is a column of readable text. Everything else supports it.
2. **Hierarchy from size, weight and grey, not color.** If a page needs color to be
   understood, the structure is wrong.
3. **One way to do each thing.** Use the tokens below, not one-off values.
4. **Decoration stays in the background.** Art and outlined numbers are welcome;
   they never compete with the text.
5. **Quiet and fast.** No third-party embeds by default. Motion respects
   `prefers-reduced-motion`.

## Layout

- **Text column:** `.prose`, at most `65ch` (about 656px), centered. The page gutter
  is `px-7`.
- **Full-width pages** opt in with `<!-- @layout-full-width -->` (Projects, Photos).
- **Table of contents:** only when the article contains `[[toc]]`. It sits in the
  left margin on screens 1280px and wider and is hidden below that. An article
  without `[[toc]]` has no sidebar at all. Projects lists its categories the same
  way, once it has two or more.
- **Tables** keep the column width; below 768px a wide table scrolls sideways inside
  the column instead of being cut off.
- **Wide figures:** a figure with a caption may widen to `52rem` (about 830px),
  centered. While a TOC is showing, it stops 260px short of each viewport edge, so
  it never runs under the TOC.
- **Vertical rhythm:** paragraphs `1.25em` apart, `2.4em` above each h2.

## Typography

Four families, each with one job:

- **Inter** for body prose and UI.
- **Newsreader** for headings (`h1`, `h2`, `h3`, blog/notes tabs) and blockquotes.
- **DM Mono** for code.
- **Roboto Condensed** only for special compact elements, today the magic-link
  chips (`{ARCADE Lab}`, `{JHU}`). Don't use it anywhere else.

Math is the one exception: formulas use KaTeX's own fonts (see Math).

Weights: **400, 500 and 600 only**, plus italic 400 and 500. Nothing ships
heavier, so nothing may ask for more. `<strong>`, `**bold**` and table headers are 600.

| Role                 | Size           | Weight     | Line height | Notes                                 |
| -------------------- | -------------- | ---------- | ----------- | ------------------------------------- |
| Body                 | 16px           | 400        | 1.75 (28px) | Light `#544f49`, dark `#c8c8c8`       |
| Page title (h1)      | 2.1em (33.6px) | 600        | 1.22        | Newsreader serif, tracking `-0.015em` |
| Section (h2)         | 1.45em (23px)  | 600        | 1.35        | Newsreader serif, tracking `-0.01em`  |
| Subsection (h3)      | 1.18em (19px)  | 500 italic | 1.5         | Newsreader serif                      |
| Blockquote           | 1em (16px)     | 400        | 1.75        | Newsreader serif, 2px pine border     |
| Meta (date, reading) | 1em            | 400        |             | 50% opacity                           |
| Caption              | 13px           | 400        | 1.45        | `--fg-light`, centered                |
| Inline code          | 0.92em         | 400        |             | DM Mono                               |

- `*emphasis*` in body text is Inter italic.
- **Chinese** uses system fonts without shipping a CJK web font: sans prose falls
  back to PingFang SC, Hiragino Sans GB, Noto Sans CJK SC, then Microsoft YaHei;
  serif headings fall back to Songti SC, STSong, Noto Serif CJK SC, Source Han
  Serif SC, and skip jagged Windows SimSun via Microsoft YaHei.

## Color

- **Warm paper light, quiet black dark.** Light mode uses warm ivory (`#faf9f5`)
  with warm ink text (`#544f49` prose, `#24211e` bold/h2, `#0a0908` links/h1 —
  preserving WCAG AAA readability and crisp prose-to-link contrast) and a soft warm
  code block tint (`#f2efe8`). Dark mode stays near-black (`#050505`) with neutral
  light grey text (`#c8c8c8`, headings `#fff`). Text selection stays neutral grey
  (`#8884`).
- **One restrained link accent:** low-saturation pine green (`#2f5d50` light,
  `#7eb3a0` dark) is reserved for inline link underlines, link hover states, and
  the `2px` blockquote left border.
- **Other color is only for meaning:** syntax highlighting (Shiki vitesse themes), diff
  marks, GitHub alerts (`> [!NOTE]`), the dev-only draft banner, and the content of
  photos and images.
- **No hue utilities** (`text-blue-500`, `bg-rose`, `btn-blue`...) in pages or
  components. Emphasize with weight 600 and full-contrast text instead.
- **Both themes, always.** Every visible change is checked in light and dark mode.

## Links and navigation

- **Inline links** keep the exact font size and weight of surrounding prose
  (`font-weight: inherit`), with crisp ink text and a `1.5px` pine-green underline
  (`--link-underline`, offset `4px` so it clears Chinese strokes). On hover both
  text and underline shift to solid `--link-accent`. Links styled as tabs or
  buttons opt out with `no-underline!`. External links open in a new tab; markdown
  does this automatically.
- **People and organizations** use magic links (`{Name}`), defined in
  `vite.config.ts`.
- **Nav bar:** words for site sections (Blog, Projects). Icons only for the photos
  section, external profiles (GitHub), the feed (RSS) and utilities (theme toggle).
  At most about 6 items, no dropdowns.

## Images and figures

- No shadows, no borders, corner radius 4px at most.
- Only a figure with a caption may widen (see Layout). Photos and screenshots
  without a caption stay in the column.
- Captions are short, in sentence case, and centered under the image.
- Every image has `alt` text, or `alt=""` when it's purely decorative.
- Photos go through `pnpm organize-photos` (1440px, metadata stripped). Other
  images go through `pnpm compress`.

## Motion and background art

- **Art is opt-in on landing/index pages only** (`/`, `/index-zh`, `/posts`, `/notes`)
  with `art: plum`. Long-form posts and content pages stay quiet paper with no
  background canvas. `ArtPlum.vue` grows only two restrained corner sprigs on wide
  screens (`>= 1024px`) with a hard margin guard so it never enters the `65ch` text
  column, stops once grown (0% idle CPU), and renders a still frame under
  `prefers-reduced-motion`.
- **Entrance animation** is the staggered `slide-enter` fade only. Add no other
  page animations.
- **Outlined text decoration** (the large year numbers on the blog list, the
  category names on Projects) stays low contrast, like the art.

## Writing

- **Voice:** first person and conversational. Short sentences, plain words. No
  marketing superlatives ("passionate", "cutting-edge"). No emoji in titles or UI.
- **English titles:** Title Case for page and post titles ("ACM Mode C++ Guide"),
  sentence case for headings inside a post ("How the input is read").
- **Chinese:**
  - Full-width punctuation inside Chinese text: `，。：；！？「」（）`.
  - A space between Chinese and Latin letters or numbers: `使用 Swift 开发`,
    `2026 年`.
  - No space next to full-width punctuation: `我在深圳，欢迎联系。`
- **Dates and reading time:** "Mar 15, 2026" (`formatDate`) and "5min".
- **Frontmatter is plain text:** write `&`, never `&amp;`.

## Math

- Write LaTeX in markdown: `$O(n \log n)$` inline, and `$$` on its own line above
  and below a display formula.
- KaTeX renders it at build time, so pages ship no math JavaScript. Its stylesheet
  and fonts load only on pages that contain math.
- Inline math is 1.1em so it sits evenly with Inter. Long display formulas scroll
  sideways inside the column on phones.
- Use `\text{...}` for words inside a formula, and keep plain prose out of math.
- Math inside raw HTML (`<div>...</div>`) is not rendered. Keep formulas in plain
  markdown.
- A price like `$5 and $10` stays text. In a line that also has math, write `\$` for a
  literal dollar sign.

## Code

- Fenced blocks always name their language. Highlighting uses Shiki's vitesse
  light and dark themes.
- Use `// [!code ++]` and `// [!code highlight]` notation, not screenshots of code.

## Enforcement

The mechanical rules are checked; `pnpm check` and CI fail when one breaks.

- `pnpm lint:style` (`scripts/check-style.ts`) reads the source: no hue color
  utilities and no chromatic hex colors in pages and components (tokens live in
  `src/styles/`), no weight above 600, only the four font families (condensed only
  for magic links), and the Chinese punctuation and spacing rules. Its exceptions
  are listed at the top of the script, each with a reason.
- `pnpm verify` reads the built site: only Inter, Newsreader, DM Mono and Roboto
  Condensed at weights up to 600 ship (KaTeX's fonts excepted), a TOC sidebar
  appears only on pages that ask for one, KaTeX rendered every formula, and no raw
  `$...$` LaTeX is left in page text.
- `pnpm test:e2e` checks the margin TOC, scrolling tables on phones, math rendering
  (and no KaTeX stylesheet on pages without math), and the reduced-motion still
  frame of `ArtPlum` (plus no background art on post pages).

## Reference

`docs/style/c-vs-today-light.webp` and `-dark.webp` record how this style was
chosen: the old antfu-template styles (left) against the C prototype (right), on a
real post with a photo and TOC inserted. The site now looks like the right side.

To check a visible change, look at it on `pnpm serve:dist` in light and dark mode
and at about 375px wide, or run `pnpm shots --no-art --out .perf/shots/before`
before the change and `--out .perf/shots/after` after it, and compare the pairs.
