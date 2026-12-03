# Verified SEO

An SEO audit where every finding is checked before you see it. A crawler and about 60 rule checks find candidate issues. 12 specialist agents confirm or reject each one with evidence. 2 skeptics re-check every finding on the live site. A lead writes the report. The score counts verified findings only.

Built by [Kuraib Ali](https://kuraib.site), digital marketing and web developer in Dubai. I built it because the audits I was getting, from tools and from agents, mixed real problems with checklist noise. Both cost a client time.

## Why it exists

Most audits make you choose. Rule-based tools are fast and repeatable, but they flag things that are not problems and miss anything a rule cannot see. Agent-based audits catch more, but you cannot tell which findings they checked and which they guessed.

Verified SEO does both, in order:

1. **Rules first.** A zero-dependency crawler saves every page, robots.txt, the sitemaps and the redirects. About 50 rule checks run over that snapshot and produce candidate issues, each with examples.
2. **Specialists next.** 12 agents each take one area. For every candidate in their area they re-check at least two examples live and confirm, refine or reject it. Then they look for what no rule can see: search intent, E-E-A-T, off-site identity, legal rules for the market, translation quality.
3. **Skeptics last.** Two agents try to prove every finding wrong. One re-fetches the evidence live. The other judges impact: is it a real loss, or a choice the owner made on purpose?
4. **A score you can defend.** Only findings that survive count. Duplicates found by several specialists merge into one root finding before scoring.

Every finding in the report carries a URL and the exact tag, header, text or command output behind it, so anyone can re-check it.

## First test

I ran it head to head against a widely used open-source SEO audit plugin, on a live property brokerage site of 742 pages in 8 languages (3 December 2026). 78 findings were raised by one tool and not the other. Two independent judges re-checked every one of them live, without knowing which tool raised it.

| Findings only one tool raised | Verified SEO | The other plugin |
|---|---|---|
| True as stated | 93% (39 of 42) | 36% (13 of 36) |
| False | 0 | 6 |
| Worth fixing (high or medium value) | 14 | 4 |

The finds the other tool missed included an old copy of the site still indexed on a subdomain, listings advertised without the permit the local regulator requires, and a licence number that contradicted the one on a related site. The other tool did better on content-strategy gaps and had one search policy more up to date. Both lessons are now built in.

## The council

| Stage | Agents | What they do |
|---|---|---|
| Review | 12 | One area each. Confirm, refine or reject every rule-check issue, then add their own evidenced findings |
| Challenge | 2 | One re-runs the evidence live; one judges impact and intent and spots duplicates |
| Verdict | 1 | Makes the final calls, checks what nobody covered, writes the report |

The 12 specialists: crawling and indexing, on-page, content and E-E-A-T, structured data, international and hreflang, internal links, performance, images, local SEO, AI search readiness, search intent, and trust (licences, legal notices, proof, privacy).

A finding is **confirmed** when both skeptics confirm it, **refuted** when both refute it, and **likely**, **doubtful** or **split** otherwise. The lead decides the split ones.

## The score

Each area starts at 100 and loses points for its verified findings: 25 for critical, 10 for high, 4 for medium, 1 for low. The overall score weights the areas by how much they matter for search: indexing 20, content 15, on-page 12, performance 10, AI search 10, structured data 8, international 8, links 8, intent 6, local 5, images 4, trust 4.

A finding the skeptics threw out costs nothing. That is the point: the score reflects problems that are real.

## Install

You need [Claude Code](https://code.claude.com) and Node 18 or later. Inside a session:

```
/plugin marketplace add Kuraibali/verified-seo
/plugin install verified-seo@kuraib-ali-seo
```

Or from a terminal:

```
claude plugin marketplace add Kuraibali/verified-seo
claude plugin install verified-seo@kuraib-ali-seo
```

Nothing else is installed: the crawler and checks use only Node's standard library.

The council runs as a dynamic workflow. Workflows are available on paid plans and through the API; on Pro, switch them on in `/config`. Without workflows, the skill runs the same design with ordinary subagents.

## Use

```
/verified-seo:audit https://example.com
```

The skill crawls the site (300 pages by default; add a number to change it), runs the rule checks, works out the market and key pages from the site, and starts the council. You get `AUDIT-REPORT.md` and `audit.json` in the output folder.

You can also run each part on its own:

```
node scripts/crawl.mjs https://example.com --out ./audit --max 300 --delay 300
node scripts/checks.mjs ./audit
```

That gives you `snapshot.json`, the raw HTML of every page, and `issues.md` with the rule-check results, without any agents.

## Settings

The skill fills these in for you. Pass them yourself to the workflow for a sharper run.

| Field | What it is |
|---|---|
| `site` | The start URL |
| `snapshotDir` | The folder with `snapshot.json` and `issues.json` |
| `today` | Today's date (the workflow cannot read the clock) |
| `market` | Who the site serves and where, in one line |
| `keyPages` | Up to 8 pages that matter most |
| `rules` | Your own rules, such as headings that must not change; a break is at least high severity |
| `competitors` | Competitor domains, for intent and gap checks |
| `scratchDir` | Where agents keep scripts and notes |
| `skipRoles` | Specialist keys to leave out, such as `["local"]` for a site with no premises |
| `extraRoles` | Your own specialists: `{ "key", "title", "task" }` |

## What it will not do

- Change your site. Every agent is read-only; fixing is a separate step you approve.
- Submit forms, log in, send messages or call paid APIs.
- Hammer your server. The crawler respects robots.txt and waits between requests; agents fetch a handful of pages a minute.
- Pretend. Field data (Search Console, real Core Web Vitals, backlink indexes) needs your accounts, so the report says what it could not test instead of estimating it.

## Cost

15 agents reading a whole site is a heavy run: often a few million tokens and one to two hours on a site of several hundred pages. Use `skipRoles` or a smaller `--max` for a lighter run.

## Install numbers

Installing the plugin clones this repository, so GitHub's clone count is the closest public signal to installs. A weekly job saves those numbers, with page views, in `stats/traffic.csv`. The plugin itself sends nothing anywhere.

## Credits and licence

Created by Kuraib Ali, [kuraib.site](https://kuraib.site). MIT licence: use it, change it and share it, and keep the copyright notice in [LICENSE](LICENSE).
