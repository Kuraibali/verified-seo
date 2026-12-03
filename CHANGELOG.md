# Changelog

## 1.0.1 (3 December 2026)

- Authorship check: resolves author references to the full Person node, and looks only at the page's own article, not teasers in a list. Found on a test run of kuraib.site, where it raised 43 false alarms.
- Directory edition (`directory/`): a Markdown-only edition for the Claude plugin directory.

## 1.0.0 (3 December 2026)

First public release by Kuraib Ali.

- Zero-dependency crawler (`scripts/crawl.mjs`) that saves every page, robots.txt, sitemaps, redirects and site-level tests.
- About 60 rule checks (`scripts/checks.mjs`), including locale-aware schema price matching, article authorship, page weight and AI bot access split into training and search bots.
- `audit` workflow: 12 specialists, 2 skeptics and 1 lead. The score counts verified findings only, with duplicates merged.
- `audit` skill: crawls, runs the checks, builds the settings and runs the workflow, and falls back to subagents when workflows are off.
