---
name: audit
description: Verified SEO audit of a website. Crawls the site, runs about 60 rule checks, then 12 specialist agents (indexing, on-page, content and E-E-A-T, schema, international, internal links, performance, images, local, AI search readiness, search intent, trust) confirm or reject each issue with evidence, 2 skeptics re-check every finding live, and a lead writes the report. The score counts verified findings only. Use for a full SEO audit, a site health check, or "audit this website".
argument-hint: "<https://site> [max pages]"
---

# Verified SEO audit

Built by Kuraib Ali (https://kuraib.site). MIT licence.

The user has asked for this audit by invoking this skill, which is their opt-in to a multi-agent run. It starts
15 subagents and uses a lot of tokens (often a few million on a site of several hundred pages). Say so in one line first.

## 1. Crawl

Pick an output folder outside any repository (a temp folder, or `./seo-audit-<domain>` if the user wants to keep it).
Crawl the site as [references/crawl.md](references/crawl.md) describes, up to the page cap the user gave (300 by default),
and save `snapshot.json` plus the raw HTML of every page. For a large site, run the crawl in the background.

## 2. Rule checks

Run every check in [references/rules.md](references/rules.md) over the snapshot and write `issues.json`: one entry per check that
found something, with its name, severity, category, count, up to 12 examples (URL plus the exact value found), why it matters and the fix.
These are candidates, not facts. Tell the user the crawl size and how many candidate issues the rules raised, in two lines.

## 3. Settings

Work out from the site, and show the user:
- `site`: the start URL. `snapshotDir`: the output folder. `today`: today's date.
- `market`: who the site serves and where, in one line.
- `keyPages`: up to 8 of the most important URLs (home, main services or products, contact, a top article).
- `rules`: anything the user insists on (headings that must not change, no prices, brand words).
- `competitors`: optional domains. `scratchDir`: a temp folder for the agents. `skipRoles`: role keys to leave out.

## 4. Review: 12 specialists

Fill in the shared brief in [references/brief.md](references/brief.md). Start one subagent per role in
[references/roles.md](references/roles.md), all in parallel (in batches if your environment limits how many run at once).
Each gets the brief, its role, the rule-check categories it owns and its task, and returns the JSON shape in the brief.
Number every finding F1, F2, F3 and so on.

## 5. Challenge: 2 skeptics

Start the two skeptics in [references/verdict.md](references/verdict.md) in parallel with every numbered finding. Set each
finding's status, agreed severity and duplicate mark with the rules in that file, then compute the score the way it describes.

## 6. Verdict: 1 lead

Start the lead with the brief, the coverage notes, the rule-check verdicts, the judged findings and the score, using the lead
instructions in [references/verdict.md](references/verdict.md).

## 7. Report

Write the lead's report, then the verified issues table, to `<dir>/AUDIT-REPORT.md`, and all the data to `<dir>/audit.json`.
Tell the user, in this order: the score and what it means, the 3 changes that matter most, the verified issues table, then
what was dropped as a false alarm and what was not tested.

Every finding in the report has evidence a stranger can re-check. Never add a finding the council did not verify.
If the user wants fixes, fix only verified issues, then re-crawl the changed pages and re-run the relevant checks.
