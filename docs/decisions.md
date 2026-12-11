# Design & architecture decisions

A lightweight log of non-obvious site decisions, the trade-offs behind them, and how to revisit them later.

## 2026-12-11 — Localized `> cd ..` returns to the matching language homepage

- **Status:** Adopted (reversible)
- **Context:** Core standalone prose pages (`/` and `/coffee`, plus future pages like `/about` or `/now`) are split into one route per language (`/<page>` for English, `/<page>-<lang>` for other languages such as `/index-zh`, `/coffee-zh`) rather than stacking two languages on one page.
- **Decision:**
  1. Every language homepage (`/`, `/index-<lang>`) omits the bottom `> cd ..` prompt.
  2. Top-level localized pages (`/<page>-<lang>`) point `> cd ..` to their matching `/index-<lang>` homepage (falling back to `/` if no `/index-<lang>` route exists). Nested routes (e.g. `/posts/*-zh`) still go up one path segment (`/posts`).
  3. `/` remains the canonical site root (domain root and top-left NavBar logo always point to `/`).
- **Trade-offs & alternative:**
  - _Pros:_ Readers browsing in Chinese (`/index-zh` → `/coffee-zh` → `> cd ..`) stay in Chinese instead of getting dropped abruptly onto the English homepage. Clear separation of roles: NavBar logo = site root `/`, top `Available in:` = switch language, bottom `> cd ..` = back to current language context.
  - _Cons:_ Deviates from strict Unix URL-path semantics (`dirname('/coffee-zh')` is `/`, not `/index-zh`), and creates a small asymmetry with single-language collection pages (`/use`, `/photos`, `/media`, `/sports`), whose `> cd ..` always returns to `/`.
- **How to reverse:** Simplify `parentPath` in `src/components/WrapperPost.vue` back to `route.path.split('/').slice(0, -1).join('/') || '/'` (while keeping `isHome` so `/index-<lang>` still omits `> cd ..`), and update the assertion in `tests/e2e/smoke.spec.ts` plus `docs/style-guide.md` and `docs/feature-map.md`.

## 2026-12-10 — Cal.com coffee chat as a typographic external link (no iframe, no NavBar icon)

- **Status:** Adopted (reversible)
- **Context:** Pure email RSVP added too much friction for casual coffee chats, while an embedded Cal.com iframe clashed with the site's porcelain/quiet-black paper aesthetic and 65ch column width.
- **Decision:**
  1. Use `<CoffeeBookingCard>` as a standalone typographic link (Newsreader serif + `--link-underline` + `i-carbon-arrow-up-right` + faint mono domain on desktop) opening Cal.com in a new tab—zero third-party scripts or iframes.
  2. Treat Cal.com as the single source of truth for mutable scheduling details (hours, duration, video tools, email verification); keep `/coffee` and `/coffee-zh` focused on timeless context.
  3. Do not add a coffee icon to `NavBar.vue` (keeps the 6-item cap, avoids "Buy Me a Coffee" tip-jar ambiguity, and preserves homepage-read intent filtering).
- **How to reverse:** Swap `<CoffeeBookingCard>` for a click-to-load iframe (never an eager third-party `<script src>`) or add a link in `WrapperPost.vue` / `NavBar.vue`.
