export const meta = {
  name: 'audit',
  description: 'Verified SEO audit: 12 specialists review a crawl snapshot, 2 skeptics re-check every finding live, a lead writes the report; the score counts verified findings only',
  whenToUse: 'A full SEO audit where every finding must be evidenced and re-checked before it reaches the report',
  phases: [
    { title: 'Review', detail: '12 specialists, each confirms or rejects the rule checks in its area and adds its own findings' },
    { title: 'Challenge', detail: '2 skeptics re-fetch the evidence live and try to refute every finding' },
    { title: 'Verdict', detail: '1 lead makes the final calls; the score is computed from verified findings only' },
  ],
}

/*
 * Verified SEO
 * Copyright (c) 2026 Kuraib Ali (https://kuraib.site). MIT licence.
 *
 * args: { site, snapshotDir, today?, market?, rules?, keyPages?, competitors?, scratchDir?, skipRoles?, extraRoles? }
 * snapshotDir must hold snapshot.json and issues.json from scripts/crawl.mjs and scripts/checks.mjs.
 */
const cfg = args && typeof args === 'object' ? args : {}
if (!cfg.site || !cfg.snapshotDir) throw new Error('verified-seo audit: pass args with { site, snapshotDir }. Run scripts/crawl.mjs and scripts/checks.mjs first.')
const list = (x) => (Array.isArray(x) ? x : x ? [x] : [])
const bullets = (x) => list(x).map((s) => `- ${s}`).join('\n')
const dir = cfg.snapshotDir.replace(/\\/g, '/').replace(/\/$/, '')

const BASE = `You are one of 15 agents running a verified SEO audit of ${cfg.site}.
Today: ${cfg.today || 'read it from the system clock if you need it'}.${cfg.market ? `\nMarket and audience: ${cfg.market}` : ''}

EVIDENCE YOU HAVE
- ${dir}/snapshot.json: a crawl of the site (site-level data: redirects, robots.txt, sitemaps, llms.txt, 404 test, home headers; then one record per page: status, redirect chain, title, meta description, canonical, robots, lang, hreflang, headings, word count, internal and external links with anchor text, images, parsed JSON-LD, Open Graph, timing). It is large: query it with short node scripts (JSON.parse, then filter), never print it whole.
- ${dir}/pages/<n>.html: the raw HTML of each crawled page (the "file" field of each page record).
- ${dir}/issues.json: candidate issues from about 60 rule checks, each with examples. These are candidates, not facts: a rule can be wrong.
- The live site, to fetch any page yourself (curl or a short node fetch). Web search, if available, for search results and sources.
- Put any scripts or notes in ${cfg.scratchDir || 'a temp folder of your own'}, in a sub-folder named after your role.
${list(cfg.keyPages).length ? `- The pages that matter most: ${list(cfg.keyPages).join(', ')}` : ''}
${list(cfg.competitors).length ? `- Competitors: ${list(cfg.competitors).join(', ')}` : ''}

HARD RULES
- Read-only. Never change the site, submit forms, log in, or send anything. Fetch politely: a handful of requests per minute is plenty.
- Every finding needs evidence a stranger can re-check: the URL plus the exact text, tag or value, or the command and its output. No evidence, no finding.
- For each rule-check issue in your area, decide: confirm it (re-check at least two examples yourself, live), refine it (right problem, wrong name, scope or severity), or reject it (say why: a false positive, an intended choice, or not a problem in this market).
- When a finding rests on a search engine's policy (rich-result eligibility, ranking guidance, crawler rules), check the current official documentation or changelog before you cite it. Policies change; memory is not evidence.
- Judge by impact on search visibility, AI answers and conversions, not by checklist habit. Intended choices are not defects. Style preferences are not defects.
${list(cfg.rules).length ? `- The owner's rules (a break is at least high):\n${bullets(cfg.rules)}` : ''}
- Severity: critical (blocks indexing or ranking site-wide, or breaks a key page), high (hurts a key page or many pages), medium (a clear missed opportunity or inconsistency), low (polish), info (worth knowing, no action needed).
- Under "checked", say what you tested and what you could not test.`

const FINDINGS = {
  type: 'object',
  properties: {
    role: { type: 'string' },
    checked: { type: 'array', items: { type: 'string' } },
    ruleVerdicts: {
      type: 'array',
      description: 'One entry per rule-check issue in your area',
      items: {
        type: 'object',
        properties: { ruleId: { type: 'string' }, verdict: { type: 'string', enum: ['confirmed', 'refined', 'rejected'] }, reason: { type: 'string' } },
        required: ['ruleId', 'verdict', 'reason'],
      },
    },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'string', enum: ['critical', 'high', 'medium', 'low', 'info'] },
          category: { type: 'string', enum: ['indexing', 'on-page', 'content', 'schema', 'international', 'links', 'performance', 'images', 'local', 'ai-search', 'intent', 'trust'] },
          where: { type: 'string', description: 'URL(s) or site-wide' },
          pages: { type: 'number', description: 'How many pages are affected (estimate if the crawl was capped)' },
          problem: { type: 'string' },
          evidence: { type: 'string' },
          fix: { type: 'string' },
          ruleId: { type: 'string', description: 'The rule-check id this confirms or refines, if any' },
        },
        required: ['severity', 'category', 'where', 'problem', 'evidence', 'fix'],
      },
    },
    passes: { type: 'array', items: { type: 'string' } },
  },
  required: ['role', 'checked', 'ruleVerdicts', 'findings', 'passes'],
}

const ROLES = [
  ['indexing', 'Crawling and indexing specialist', 'indexing, security', 'Status codes, redirects and chains, canonicals, robots meta and X-Robots-Tag, robots.txt, sitemaps against crawled pages, host and protocol redirects, soft 404s, parameter and duplicate URLs. Check whether key content is in the raw HTML or only appears after JavaScript runs (compare the raw HTML with what a browser renders, if a headless browser is available). Fetch a few URLs with and without a trailing slash and with a query string.'],
  ['on-page', 'On-page specialist', 'on-page', 'Titles, meta descriptions and H1s judged for the search they target, not only their length: does each key page name its topic and the words a buyer types, are they unique, do they match the visible content? Heading structure. Keyword placement in the first paragraph.'],
  ['content', 'Content quality and E-E-A-T reviewer', 'content', 'Sample at least 15 pages across page types. Is the content useful and specific, or generic? Who wrote it and why trust them: authors, credentials, about page, dates, sources for figures? Thin, duplicate or near-duplicate pages (including near-duplicate templates). Claims that need a source. On product, listing or service templates, measure how much text is shared boilerplate versus facts unique to that page, and whether each page gives the facts buyers compare (sizes, layouts, prices, specifications, availability).'],
  ['schema', 'Structured data specialist', 'schema', 'Every JSON-LD type used: right type for the page, required and recommended properties for rich results, values that match the visible page, consistent @id entities across pages, no conflicting duplicates, dates in ISO format. Name the rich results each key page is eligible for and what is missing for the rest.'],
  ['international', 'International SEO specialist', 'international', 'Language versions: hreflang completeness and return links, x-default, lang attributes, URL structure, and translation completeness: titles, descriptions, headings, body text, image alt and structured data left in the wrong language. Quote untranslated strings. Skip with a pass if the site has one language.'],
  ['links', 'Internal linking and architecture analyst', 'links', 'Build the internal link graph from the snapshot. Click depth from the home page, orphan and weakly linked pages, hub pages, anchor text quality and variety, links to redirects or errors, navigation and footer links, and whether the key commercial pages get the most internal links.'],
  ['performance', 'Performance specialist', 'performance', 'For the home page and up to 5 key pages, call the public PageSpeed Insights API (https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=<url>&strategy=mobile, no key needed for a few calls). Report field data (CrUX) when present, otherwise lab data, and name the LCP element, render-blocking resources and the heaviest assets. Say whether a number is field or lab data.'],
  ['images', 'Images and media reviewer', 'images', 'Alt text quality (descriptive, not stuffed, empty only for decoration), formats (WebP or AVIF), file sizes (HEAD requests for content-length on a sample), dimensions and layout shift, lazy loading below the fold but not on the hero image, image sitemaps or ImageObject where useful, video embeds and VideoObject.'],
  ['local', 'Local and entity specialist', 'local', 'Business identity: name, address and phone the same on every page and in schema; LocalBusiness or a more specific type with address, geo, opening hours and sameAs; a Google Business Profile or map link; reviews shown honestly; licences and registration numbers where the market requires them. Skip with a pass if the business is not local.'],
  ['ai-search', 'AI search readiness specialist', 'ai-search', 'How well AI answer engines can understand and cite the site: AI search bots allowed in robots.txt (distinguish training bots from search bots), answer-first passages that state a fact in one or two sentences, question headings, FAQ content, clear entity information, llms.txt, source citations, and content reachable without JavaScript. Pick 5 questions a buyer would ask; say which page should be cited for each and whether it would be.'],
  ['intent', 'Search intent and SERP analyst', 'intent', 'For the home page and up to 6 key pages, work out the main query each targets, then (if web search is available) look at what ranks for it: page types, formats and angles. Report pages whose type or angle does not match what searchers get (for example a sales page where results are guides), and missing pages for clear demand. Then map topic coverage: is there one pillar page for the main money query, a page for each main market or location the business sells in (not only combined pages), and do the supporting articles link to that pillar and to each other?'],
  ['trust', 'Trust and conversion reviewer', 'trust', 'Signals that make a visitor and a search engine trust the business: contact details, about and team pages, privacy and terms, licences, real photos, testimonials with names, security headers, clear calls to action that work, forms that validate. Flag claims that sound unsupported.'],
]

const skip = list(cfg.skipRoles)
const roles = [...ROLES.filter(([k]) => !skip.includes(k)), ...list(cfg.extraRoles).map((r) => [r.key, r.title, r.areas || '', r.task])]

phase('Review')
const reviews = await parallel(roles.map(([key, title, areas, task]) => () =>
  agent(`${BASE}\n\nYOUR ROLE: ${title}.\nRULE-CHECK CATEGORIES YOU OWN: ${areas || 'none'} (read issues.json and give a verdict on every issue in these categories).\nYOUR TASK: ${task}\n\nReturn your role as "${key}".`,
    { label: `review:${key}`, phase: 'Review', schema: FINDINGS })))

const done = reviews.filter(Boolean)
if (done.length < roles.length) log(`${roles.length - done.length} specialist(s) returned nothing; their areas are not covered`)
const all = []
done.forEach((r) => (r.findings || []).forEach((f) => all.push({ id: `F${all.length + 1}`, role: r.role, ...f })))
const ruleVerdicts = done.flatMap((r) => (r.ruleVerdicts || []).map((v) => ({ role: r.role, ...v })))
log(`${done.length}/${roles.length} specialists returned; ${all.length} findings; ${ruleVerdicts.filter((v) => v.verdict === 'rejected').length} rule-check issues rejected at review`)

const VERDICTS = {
  type: 'object',
  properties: {
    verdicts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          verdict: { type: 'string', enum: ['confirmed', 'refuted', 'uncertain'] },
          severity: { type: 'string', enum: ['critical', 'high', 'medium', 'low', 'info'] },
          duplicateOf: { type: 'string', description: 'Id of an earlier finding that reports the same problem, if any' },
          reason: { type: 'string' },
        },
        required: ['id', 'verdict', 'severity', 'reason'],
      },
    },
  },
  required: ['verdicts'],
}

phase('Challenge')
const SKEPTICS = [
  ['skeptic-live', 'Re-fetch the live page for every finding and reproduce the evidence yourself (open the URL, read the tag or text, run the command). A finding survives only if it reproduces today. Mark refuted when the evidence is wrong or out of date.'],
  ['skeptic-impact', 'Challenge every finding on impact and intent: would fixing it change search visibility, AI citations or conversions for this business, or is it a checklist habit, an intended choice, or a false alarm from a naive rule? Correct the severity, and mark duplicates of an earlier finding with duplicateOf.'],
]
const findingsText = JSON.stringify(all, null, 1)
const challenges = all.length
  ? await parallel(SKEPTICS.map(([key, how]) => () =>
      agent(`${BASE}\n\nYOUR ROLE: adversarial skeptic (${key}). Your job is to REFUTE the findings of ${done.length} specialists. ${how} Default to "uncertain" when you cannot check. Return one verdict per finding id.\n\nFINDINGS:\n${findingsText}`,
        { label: key, phase: 'Challenge', schema: VERDICTS })))
  : []

const byId = {}
challenges.filter(Boolean).forEach((c, i) => (c.verdicts || []).forEach((v) => { (byId[v.id] = byId[v.id] || []).push({ skeptic: SKEPTICS[i][0], ...v }) }))
const SEV = ['critical', 'high', 'medium', 'low', 'info']
const judged = all.map((f) => {
  const vs = byId[f.id] || []
  const refuted = vs.filter((v) => v.verdict === 'refuted').length
  const confirmed = vs.filter((v) => v.verdict === 'confirmed').length
  const status = refuted === 2 ? 'refuted' : confirmed === 2 ? 'confirmed' : confirmed >= 1 && refuted === 0 ? 'likely' : refuted >= 1 && confirmed === 0 ? 'doubtful' : 'split'
  // Agreed severity: the milder of the skeptics' calls when both confirm, else the reviewer's.
  const sevs = vs.filter((v) => v.verdict === 'confirmed').map((v) => SEV.indexOf(v.severity)).filter((n) => n >= 0)
  const severity = sevs.length === 2 ? SEV[Math.max(...sevs)] : f.severity
  const duplicateOf = vs.map((v) => v.duplicateOf).find(Boolean) || null
  return { ...f, severity, status, duplicateOf, skeptics: vs }
})

// The score counts only findings both skeptics confirmed and that are not duplicates.
const WEIGHT = { critical: 25, high: 10, medium: 4, low: 1, info: 0 }
const CATS = ['indexing', 'on-page', 'content', 'schema', 'international', 'links', 'performance', 'images', 'local', 'ai-search', 'intent', 'trust']
const verified = judged.filter((f) => f.status === 'confirmed' && !f.duplicateOf)
const categoryScores = Object.fromEntries(CATS.map((c) => [c, Math.max(0, 100 - verified.filter((f) => f.category === c).reduce((s, f) => s + WEIGHT[f.severity], 0))]))
const covered = CATS.filter((c) => done.some((r) => (r.role === c) || roles.find(([k, , a]) => k === r.role && a.includes(c))))
// Categories carry different weight: indexing problems cost more than image polish.
const CAT_WEIGHT = { indexing: 20, content: 15, 'on-page': 12, performance: 10, 'ai-search': 10, schema: 8, international: 8, links: 8, intent: 6, local: 5, images: 4, trust: 4 }
const wsum = covered.reduce((s, c) => s + CAT_WEIGHT[c], 0)
const score = wsum ? Math.round(covered.reduce((s, c) => s + categoryScores[c] * CAT_WEIGHT[c], 0) / wsum) : null
const count = (s) => judged.filter((j) => s.includes(j.status)).length
log(`after challenge: ${count(['confirmed'])} confirmed (${verified.length} counted after duplicates), ${count(['likely'])} likely, ${count(['split', 'doubtful'])} split or doubtful, ${count(['refuted'])} refuted. Score ${score}`)

phase('Verdict')
const report = await agent(`${BASE}

YOUR ROLE: audit lead (the 15th agent). Below are the specialists' coverage notes, their verdicts on the rule checks, and every finding with the two skeptics' verdicts. The score has already been computed from findings both skeptics confirmed: ${score}/100 overall; by category ${JSON.stringify(categoryScores)}.
1) For findings marked likely, split or doubtful, make the final call, re-checking the evidence yourself where it matters.
2) Completeness: name anything important no specialist covered, and check the most important gap yourself.
3) Write the report in plain words, in this order:
   SUMMARY: the overall state in three sentences, the score with one line on what it means, and the 3 changes that would move results most.
   VERIFIED ISSUES: a table of severity, category, where, problem, fix, pages affected, most severe first.
   YOUR CALLS: findings you confirmed or dropped from the likely, split or doubtful set, one line each.
   RULE CHECKS DROPPED: rule-check issues the specialists rejected, one line each with the reason.
   WHAT WORKS: the strengths found.
   NOT TESTED: what still needs data this audit did not have (field data, Search Console, backlinks, AI answers).

COVERAGE:
${JSON.stringify(done.map((r) => ({ role: r.role, checked: r.checked, passes: r.passes })), null, 1)}

RULE-CHECK VERDICTS:
${JSON.stringify(ruleVerdicts, null, 1)}

FINDINGS WITH SKEPTIC VERDICTS:
${JSON.stringify(judged, null, 1)}`,
  { label: 'lead:verdict', phase: 'Verdict' })

return { site: cfg.site, specialists: done.length, score, categoryScores, verifiedCount: verified.length, findings: judged, ruleVerdicts, report }
