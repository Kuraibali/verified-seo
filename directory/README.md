# Verified SEO (directory edition)

An SEO audit where every finding is checked before you see it. A crawl and about 60 rule checks find candidate issues. 12 specialist agents confirm or reject each one with evidence. 2 skeptics re-check every finding on the live site. A lead writes the report. The score counts verified findings only.

Built by [Kuraib Ali](https://kuraib.site), digital marketing and web developer in Dubai. I built it because the audits I was getting, from tools and from agents, mixed real problems with checklist noise.

This is the edition listed in the Claude plugin directory. It ships as instructions only: Claude writes the crawler and runs the checks from the written spec, then runs the council as ordinary subagents. The [full edition on GitHub](https://github.com/Kuraibali/verified-seo) ships the crawler and checks as ready-made scripts and runs the council as a background workflow, which is faster and more repeatable on large sites.

## First test

I ran it head to head against a widely used open-source SEO audit plugin, on a live property brokerage site of 742 pages in 8 languages (3 December 2026). 78 findings were raised by one tool and not the other. Two independent judges re-checked every one of them live, without knowing which tool raised it.

| Findings only one tool raised | Verified SEO | The other plugin |
|---|---|---|
| True as stated | 93% (39 of 42) | 36% (13 of 36) |
| False | 0 | 6 |
| Worth fixing (high or medium value) | 14 | 4 |

The finds the other tool missed included an old copy of the site still indexed on a subdomain, listings advertised without the permit the local regulator requires, and a licence number that contradicted the one on a related site. The other tool did better on content-strategy gaps and had one search policy more up to date. Both lessons are now built in.

## How it works

| Stage | Agents | What they do |
|---|---|---|
| Review | 12 | One area each. Confirm, refine or reject every rule-check issue, then add their own evidenced findings |
| Challenge | 2 | One re-runs the evidence live; one judges impact and intent and spots duplicates |
| Verdict | 1 | Makes the final calls, checks what nobody covered, writes the report |

The 12 specialists: crawling and indexing, on-page, content and E-E-A-T, structured data, international and hreflang, internal links, performance, images, local SEO, AI search readiness, search intent, and trust.

Each area starts at 100 and loses points only for verified findings. A finding the skeptics threw out costs nothing.

## Use

```
/verified-seo:audit https://example.com
```

Add a number to change the page cap (300 by default). You get `AUDIT-REPORT.md` and `audit.json` in the output folder.

## What it will not do

- Change your site, submit forms, log in or call paid APIs.
- Hammer your server: the crawl respects robots.txt and waits between requests.
- Pretend: field data, Search Console and backlink indexes need your accounts, so the report says what it could not test.

## Cost

15 agents reading a whole site is a heavy run: often a few million tokens on a site of several hundred pages.

## Credits and licence

Created by Kuraib Ali, [kuraib.site](https://kuraib.site). MIT licence: use it, change it and share it, and keep the copyright notice in [LICENSE](LICENSE).
