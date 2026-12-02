# Stardew Valley Reddit Bot (Devvit)

A serverless, event-driven **Reddit Devvit (TypeScript + Hono + Redis)** app for Stardew Valley communities. Hosted 100% free on Reddit's Developer Platform, it listens to `onCommentSubmit` events, parses `[[Item Name]]` mentions (including Reddit Rich Text Editor escaped brackets `\[\[Item\]\]`), and replies instantaneously with structured descriptions, `Quick Facts` (Loved Gifts / crop profit), spoiler-tagged `DYK?` trivia, and Stardew Valley Wiki links.

Companion to the Python + PRAW engine: [imjiiio/stardew-reddit-bot](https://github.com/imjiiio/stardew-reddit-bot).

## Features
- **Instant `onCommentSubmit` Replies (<1s)** hosted on Reddit's infrastructure (zero external server cost).
- **Markdown-Safe Parser**: Unescapes Reddit Rich Text Editor `\[` / `\]` escapes while stripping blockquotes (`> ...`), fenced code blocks, and inline backticks so quoting the bot never causes false triggers.
- **Redis Guardrails**: 30-day comment deduplication (`replied:<id>`), per-user (`120s`) and per-thread (`60s`) cooldowns, self-reply guard, and persistent `!optout` / `!optin` support.
- **3-Tier Lookup**: Local curated JSON (`src/data/stardew_database.json`) → cached Stardew Valley Wiki MediaWiki API fallback (with `missing_items` Redis demand counter) → silent ignore.

## Commands
```bash
npm run test:types   # TypeScript strict check
npm run lint         # ESLint
npm run test:unit    # Node native unit tests
npm run build        # Vite production bundle
npm run dev          # Live playtest on r/stardewvalley_bot_dev
npm run deploy       # Typecheck + lint + upload to Reddit Devvit cloud
```
