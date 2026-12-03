---
name: audit
description: Verified SEO audit of a website. Crawls the site, runs about 60 rule checks, then 12 specialist agents (indexing, on-page, content and E-E-A-T, schema, international, internal links, performance, images, local, AI search readiness, search intent, trust) confirm or reject each issue with evidence, 2 skeptics re-check every finding live, and a lead writes the report. The score counts verified findings only. Use for a full SEO audit, a site health check, or "audit this website".
argument-hint: "<https://site> [max pages]"
---

# Verified SEO audit

Built by Kuraib Ali (https://kuraib.site). MIT licence.

The user has asked for this audit by invoking this skill, which is their opt-in to a multi-agent run. It runs
15 agents and uses a lot of tokens (often a few million on a site of several hundred pages). Say so in one line first.

## 1. Crawl and rule checks

Pick an output folder outside any repository (a temp folder, or `./seo-audit-<domain>` if the user wants to keep it). Then:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/crawl.mjs" <url> --out <dir> --max <pages, default 300> --delay 300
node "${CLAUDE_PLUGIN_ROOT}/scripts/checks.mjs" <dir>
```

Node 18 or later is required; nothing else is installed. The crawl respects robots.txt and waits between requests.
For a large site, run the crawl in the background. Read `<dir>/issues.md` and tell the user the crawl size and
how many candidate issues the rules raised, in two lines.

## 2. Settings

Build the workflow arguments:
- `site`: the start URL. `snapshotDir`: the absolute output folder.
- `today`: today's date (workflow scripts cannot read the clock).
- `market`: who the site serves and where, from the site itself, in one line.
- `keyPages`: up to 8 of the most important URLs (home, main services or products, contact, a top article).
- `rules`: anything the user insists on (headings that must not change, no prices, brand words).
- `competitors`: optional domains. `scratchDir`: a temp folder for the agents. `skipRoles`: role keys to leave out.

## 3. Run the council

Call the Workflow tool with `scriptPath` `${CLAUDE_PLUGIN_ROOT}/workflows/audit.js` and the settings as `args`
(a JSON object). It runs in the background; wait for its completion notice and never predict its results.

Without the Workflow tool (it may need switching on in `/config`), run the same design with subagents: read the
`BASE` brief and `ROLES` in `${CLAUDE_PLUGIN_ROOT}/workflows/audit.js`, start the 12 specialists in parallel, then
the 2 skeptics with every finding, then the lead, and compute the score the same way the script does.

## 4. Report

Write the result to `<dir>/AUDIT-REPORT.md` (the lead's report, then the verified issues table) and
`<dir>/audit.json` (the full workflow result). Tell the user, in this order: the score and what it means, the
3 changes that matter most, the verified issues table, then what was dropped as a false alarm and what was not tested.

Every finding in the report has evidence a stranger can re-check. Never add a finding the council did not verify.
If the user wants fixes, fix only verified issues, then re-crawl the changed pages and re-run the relevant checks.
