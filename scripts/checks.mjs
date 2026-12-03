#!/usr/bin/env node
/**
 * Rule checks over a crawl snapshot. Zero dependencies.
 * Copyright (c) 2026 Kuraib Ali (https://kuraib.site). MIT licence.
 *
 *   node checks.mjs ./seo-snapshot
 * Writes <dir>/issues.json and <dir>/issues.md. Every issue carries evidence (the URL and the exact value
 * found) so a reviewer or skeptic can re-check it. These are candidates: the council confirms or drops them.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const DIR = process.argv[2] || './seo-snapshot'
const snap = JSON.parse(readFileSync(join(DIR, 'snapshot.json'), 'utf8'))
const pages = snap.pages.filter((p) => !p.blockedByRobots)
const ok = pages.filter((p) => p.status === 200 && p.title !== undefined)
const byUrl = new Map(pages.map((p) => [p.url, p]))
const norm = (u) => { try { const x = new URL(u); x.hash = ''; return x.href } catch { return u } }
const noindex = (p) => /noindex/i.test(`${p.robotsMeta || ''} ${p.xRobotsTag || ''}`)
const indexable = (p) => p.status === 200 && !noindex(p) && (!p.canonical || norm(p.canonical) === norm(p.finalUrl))
const issues = []
const EX = 12
function add(check, severity, category, items, why, fix) {
  if (!items.length) return
  issues.push({ id: `R${issues.length + 1}`, check, severity, category, count: items.length, examples: items.slice(0, EX), why, fix })
}
const langOf = (p) => (p.lang || '').toLowerCase().split('-')[0]
/** Pages sharing one value. `crossLang` groups span several page languages: the text was not translated. */
const dupes = (field, crossLang) => {
  const m = new Map()
  for (const p of ok.filter(indexable)) { const v = (p[field] || '').trim(); if (!v) continue; m.set(v, [...(m.get(v) || []), p]) }
  return [...m].filter(([, ps]) => ps.length > 1)
    .filter(([, ps]) => (new Set(ps.map(langOf)).size > 1) === crossLang)
    .map(([v, ps]) => ({ value: v, urls: ps.slice(0, 6).map((p) => p.url), pages: ps.length, languages: [...new Set(ps.map(langOf))] }))
}

// ── Crawling and indexing ──
const linkedFrom = new Map()
for (const p of ok) for (const l of p.internalLinks || []) { const u = norm(l.url); linkedFrom.set(u, [...(linkedFrom.get(u) || []), { from: p.url, text: l.text }]) }
const broken = [...linkedFrom].filter(([u]) => byUrl.get(u) && (byUrl.get(u).status >= 400 || byUrl.get(u).status === 0))
add('Internal links to broken pages', 'high', 'links', broken.map(([u, f]) => ({ url: u, status: byUrl.get(u).status, linkedFrom: f.slice(0, 3) })), 'Visitors and crawlers hit an error page.', 'Fix or remove the links, or redirect the target to the right page.')
const toRedirect = [...linkedFrom].filter(([u]) => byUrl.get(u)?.redirectChain?.length)
add('Internal links to redirecting URLs', 'medium', 'links', toRedirect.map(([u, f]) => ({ url: u, redirectsTo: byUrl.get(u).finalUrl, linkedFrom: f.slice(0, 3) })), 'Each redirect costs a hop and dilutes link signals.', 'Point the links straight at the final URL.')
add('Redirect chains (2+ hops)', 'medium', 'indexing', pages.filter((p) => (p.redirectChain || []).length > 1).map((p) => ({ url: p.url, chain: p.redirectChain.map((c) => `${c.status} ${c.url}`), final: p.finalUrl })), 'Chains slow crawling and can drop signals.', 'Redirect each old URL to its final destination in one hop.')
add('Temporary redirects (302/307)', 'low', 'indexing', pages.filter((p) => (p.redirectChain || []).some((c) => c.status === 302 || c.status === 307)).map((p) => ({ url: p.url, chain: p.redirectChain.map((c) => `${c.status} ${c.url}`) })), 'Search engines may keep the old URL indexed.', 'Use 301 or 308 for permanent moves.')
const sm = snap.site.sitemapUrls || []
const smPage = (loc) => byUrl.get(norm(loc))
add('Sitemap URLs that do not return 200', 'high', 'indexing', sm.filter((s) => smPage(s.loc) && smPage(s.loc).status !== 200).map((s) => ({ url: s.loc, status: smPage(s.loc).status })), 'Sitemaps should list only live pages.', 'Remove them from the sitemap or fix the pages.')
add('Sitemap URLs that redirect', 'medium', 'indexing', sm.filter((s) => smPage(s.loc)?.redirectChain?.length).map((s) => ({ url: s.loc, to: smPage(s.loc).finalUrl })), 'Sitemaps should list final URLs.', 'List the destination URL instead.')
add('Sitemap URLs that are noindex', 'high', 'indexing', sm.filter((s) => smPage(s.loc) && noindex(smPage(s.loc))).map((s) => ({ url: s.loc, robots: smPage(s.loc).robotsMeta || smPage(s.loc).xRobotsTag })), 'Mixed signals: listed for indexing but told not to index.', 'Drop noindex pages from the sitemap, or remove the noindex.')
add('Sitemap URLs canonicalised elsewhere', 'medium', 'indexing', sm.filter((s) => { const p = smPage(s.loc); return p?.canonical && norm(p.canonical) !== norm(p.finalUrl) }).map((s) => ({ url: s.loc, canonical: smPage(s.loc).canonical })), 'The sitemap should list canonical URLs only.', 'List the canonical URL, or make the page self-canonical.')
add('Sitemap URLs blocked by robots.txt', 'high', 'indexing', snap.pages.filter((p) => p.blockedByRobots && sm.some((s) => norm(s.loc) === p.url)).map((p) => ({ url: p.url })), 'Google cannot crawl what the sitemap asks it to index.', 'Unblock the path or drop the URL from the sitemap.')
const smSet = new Set(sm.map((s) => norm(s.loc)))
add('Indexable pages missing from the sitemap', 'low', 'indexing', ok.filter((p) => indexable(p) && !smSet.has(norm(p.finalUrl))).map((p) => ({ url: p.finalUrl })), 'Sitemaps help discovery and freshness signals.', 'Add them to the sitemap.')
add('Pages without a canonical tag', 'medium', 'indexing', ok.filter((p) => !p.canonical && !noindex(p)).map((p) => ({ url: p.url })), 'Without a canonical, duplicates (parameters, trailing slashes) compete.', 'Add a self-referencing canonical.')
add('Canonical points to another URL', 'info', 'indexing', ok.filter((p) => p.canonical && norm(p.canonical) !== norm(p.finalUrl)).map((p) => ({ url: p.finalUrl, canonical: p.canonical })), 'Fine when intended; a mistake when the page should rank itself.', 'Confirm each one is intended.')
add('Canonical target is not a live page', 'high', 'indexing', ok.filter((p) => p.canonical && byUrl.get(norm(p.canonical)) && byUrl.get(norm(p.canonical)).status !== 200).map((p) => ({ url: p.url, canonical: p.canonical, status: byUrl.get(norm(p.canonical)).status })), 'A canonical to an error or redirect is ignored or harmful.', 'Point the canonical at a live 200 page.')
add('Noindex pages', 'info', 'indexing', ok.filter(noindex).map((p) => ({ url: p.url, robots: p.robotsMeta || p.xRobotsTag })), 'Listed for review: each should be intentionally kept out of search.', 'Remove noindex where the page should rank.')
if (snap.site.notFoundTest.status === 200) add('Missing pages return 200 (soft 404)', 'high', 'indexing', [{ status: 200 }], 'Error pages answering 200 get crawled as real pages.', 'Return 404 or 410 for unknown URLs.')
if (snap.site.http.status && ![301, 308].includes(snap.site.http.status)) add('HTTP does not redirect permanently to HTTPS', 'high', 'security', [snap.site.http], 'Duplicate HTTP and HTTPS versions.', 'Redirect http:// to https:// with 301/308.')
if (snap.site.altHost.status && ![301, 308].includes(snap.site.altHost.status) && snap.site.altHost.status < 400) add('www and non-www both serve the site', 'high', 'indexing', [snap.site.altHost], 'Two copies of every page.', 'Redirect one host to the other permanently.')
if (snap.site.robots.status !== 200) add('No robots.txt', 'low', 'indexing', [{ status: snap.site.robots.status }], 'Crawlers get no sitemap pointer and no rules.', 'Add robots.txt with a Sitemap line.')
else if (!snap.site.robots.sitemaps.length) add('robots.txt has no Sitemap line', 'low', 'indexing', [{ robots: snap.site.robots.body.slice(0, 200) }], 'Crawlers find the sitemap faster when robots.txt names it.', 'Add "Sitemap: <url>" to robots.txt.')
add('Sitemap files marked noindex or failing', 'info', 'indexing', (snap.site.sitemaps || []).filter((s) => s.status !== 200).map((s) => ({ url: s.url, status: s.status })), 'A sitemap that fails cannot be read.', 'Fix the sitemap URL.')
add('Slow server response (over 800 ms to first byte)', 'medium', 'performance', ok.filter((p) => p.ttfb > 800).map((p) => ({ url: p.url, ttfbMs: p.ttfb })), 'Slow first bytes delay everything else (one sample per page, from the crawler).', 'Cache pages at the edge or speed up the server; re-measure in field data.')
add('Mixed content (http:// assets on https pages)', 'medium', 'security', ok.filter((p) => p.mixedContent > 0).map((p) => ({ url: p.url, count: p.mixedContent })), 'Browsers block or warn on insecure assets.', 'Load every asset over https.')
const hh = snap.site.homeHeaders || {}
const missingHeaders = ['strict-transport-security', 'content-security-policy', 'x-content-type-options', 'referrer-policy'].filter((h) => !hh[h])
add('Home page is missing security headers', 'low', 'security', missingHeaders.map((h) => ({ header: h })), 'Security headers protect visitors and are a trust signal.', 'Add the missing headers at the server or CDN.')

// ── On-page ──
const ix = ok.filter(indexable)
add('Missing title', 'high', 'on-page', ix.filter((p) => !p.title).map((p) => ({ url: p.url })), 'The title is the main ranking and click signal.', 'Write a unique title with the page topic.')
add('Title over 60 characters', 'low', 'on-page', ix.filter((p) => p.title && p.title.length > 60).map((p) => ({ url: p.url, length: p.title.length, title: p.title })), 'Long titles get cut in results.', 'Keep the key words in the first 60 characters.')
add('Title under 20 characters', 'low', 'on-page', ix.filter((p) => p.title && p.title.length < 20).map((p) => ({ url: p.url, title: p.title })), 'Very short titles waste the most visible line in results.', 'Describe the page and its topic.')
add('Duplicate titles', 'medium', 'on-page', dupes('title', false), 'Pages compete with each other and look alike in results.', 'Give every indexable page a unique title.')
add('Untranslated titles on language versions', 'medium', 'international', dupes('title', true), 'A French or Chinese page with an English title ranks poorly in that language and looks unfinished in results.', 'Translate the title on each language version.')
add('Missing meta description', 'medium', 'on-page', ix.filter((p) => !p.metaDescription).map((p) => ({ url: p.url })), 'Search engines write their own snippet, often a poor one.', 'Write a unique description that answers the search.')
add('Meta description over 160 characters', 'low', 'on-page', ix.filter((p) => p.metaDescription && p.metaDescription.length > 160).map((p) => ({ url: p.url, length: p.metaDescription.length })), 'Long descriptions get cut.', 'Keep it under about 155 characters.')
add('Duplicate meta descriptions', 'medium', 'on-page', dupes('metaDescription', false), 'Duplicates make pages look alike.', 'Write one per page.')
add('Untranslated meta descriptions on language versions', 'medium', 'international', dupes('metaDescription', true), 'The snippet shows in the wrong language.', 'Translate the description on each language version.')
add('No H1', 'medium', 'on-page', ix.filter((p) => !p.h1?.length).map((p) => ({ url: p.url })), 'The H1 tells readers and crawlers what the page is about.', 'Add one H1 that names the topic.')
add('More than one H1', 'low', 'on-page', ix.filter((p) => p.h1?.length > 1).map((p) => ({ url: p.url, h1: p.h1 })), 'Several H1s blur the page topic.', 'Keep one H1; make the rest H2.')
add('Skipped heading levels', 'low', 'on-page', ix.map((p) => { const s = []; let prev = 0; for (const h of p.headings || []) { if (prev && h.level > prev + 1) s.push(`H${prev} -> H${h.level} "${h.text.slice(0, 50)}"`); prev = h.level } return s.length ? { url: p.url, skips: s.slice(0, 3) } : null }).filter(Boolean), 'Screen readers and parsers use heading order for structure.', 'Do not jump from H2 to H4.')
add('Thin content (under 250 words)', 'medium', 'content', ix.filter((p) => p.wordCount < 250).map((p) => ({ url: p.url, words: p.wordCount })), 'Thin pages rarely rank or get cited.', 'Add useful content or merge the page.')
add('No lang attribute', 'medium', 'on-page', ok.filter((p) => !p.lang).map((p) => ({ url: p.url })), 'Search engines and screen readers need the page language.', 'Set <html lang="...">.')
add('No viewport meta tag', 'high', 'on-page', ok.filter((p) => !p.viewport).map((p) => ({ url: p.url })), 'Mobile browsers render the desktop layout zoomed out.', 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.')

// ── International ──
const withHreflang = ok.filter((p) => p.hreflang?.length)
if (withHreflang.length) {
  const noReturn = []
  const badTarget = []
  for (const p of withHreflang) for (const h of p.hreflang) {
    const t = byUrl.get(norm(h.href))
    if (!t) continue
    if (t.status !== 200) badTarget.push({ url: p.url, hreflang: h.lang, target: h.href, status: t.status })
    else if (t.hreflang && !t.hreflang.some((x) => norm(x.href) === norm(p.finalUrl))) noReturn.push({ url: p.url, hreflang: h.lang, target: h.href })
  }
  add('Hreflang without a return link', 'high', 'international', noReturn, 'Google ignores hreflang pairs that do not point back.', 'Each language version must list every other version, itself included.')
  add('Hreflang pointing to non-200 pages', 'high', 'international', badTarget, 'Alternates must be live, indexable pages.', 'Point hreflang at the final live URL.')
  add('Hreflang set has no x-default', 'low', 'international', withHreflang.filter((p) => !p.hreflang.some((h) => h.lang.toLowerCase() === 'x-default')).map((p) => ({ url: p.url })), 'x-default tells Google which version to show other languages.', 'Add an x-default alternate.')
  add('Hreflang set does not include the page itself', 'medium', 'international', withHreflang.filter((p) => !p.hreflang.some((h) => norm(h.href) === norm(p.finalUrl))).map((p) => ({ url: p.url })), 'Each page must list itself in its hreflang set.', 'Add the self-referencing alternate.')
  add('lang attribute disagrees with the page\'s own hreflang', 'medium', 'international', withHreflang.map((p) => { const self = p.hreflang.find((h) => norm(h.href) === norm(p.finalUrl)); return self && p.lang && self.lang.toLowerCase().split('-')[0] !== p.lang.toLowerCase().split('-')[0] ? { url: p.url, lang: p.lang, hreflang: self.lang } : null }).filter(Boolean), 'Conflicting language signals.', 'Make <html lang> match the page\'s hreflang code.')
}

// ── Structured data ──
const allNodes = (j) => { const d = j.data; const arr = Array.isArray(d) ? d : d['@graph'] ? d['@graph'] : [d]; return arr.filter((x) => x && typeof x === 'object') }
const typeOf = (n) => [].concat(n['@type'] || []).join(',')
add('JSON-LD that does not parse', 'high', 'schema', ok.flatMap((p) => (p.jsonld || []).filter((j) => !j.ok).map((j) => ({ url: p.url, error: j.error, raw: j.raw }))), 'Broken JSON-LD is ignored completely.', 'Fix the JSON syntax.')
add('Indexable pages with no structured data', 'low', 'schema', ix.filter((p) => !(p.jsonld || []).some((j) => j.ok)).map((p) => ({ url: p.url })), 'Structured data helps search and AI systems understand the page.', 'Add the schema type that fits the page.')
const REQ = { Article: ['headline', 'datePublished', 'author'], BlogPosting: ['headline', 'datePublished', 'author'], NewsArticle: ['headline', 'datePublished', 'author'], Product: ['name', 'offers'], FAQPage: ['mainEntity'], BreadcrumbList: ['itemListElement'], LocalBusiness: ['name', 'address'], RealEstateAgent: ['name', 'address'], Organization: ['name', 'url'], Event: ['name', 'startDate', 'location'], JobPosting: ['title', 'datePosted', 'hiringOrganization'], Review: ['itemReviewed', 'author'] }
add('Schema missing key properties', 'medium', 'schema', ok.flatMap((p) => (p.jsonld || []).filter((j) => j.ok).flatMap(allNodes).flatMap((n) => [].concat(n['@type'] || []).filter((t) => REQ[t]).map((t) => ({ t, miss: REQ[t].filter((k) => n[k] === undefined || n[k] === '' || (Array.isArray(n[k]) && !n[k].length)) })).filter((x) => x.miss.length).map((x) => ({ url: p.url, type: x.t, missing: x.miss })))), 'Rich results and AI parsers need these fields.', 'Add the missing properties.')

// ── Page weight, price consistency, authorship and entity checks ──
const rawCache = new Map()
const rawHtml = (p) => { if (!rawCache.has(p.url)) { let h = ''; try { h = p.file ? readFileSync(join(DIR, p.file), 'utf8') : '' } catch {} rawCache.set(p.url, h) } return rawCache.get(p.url) }
const visibleText = (p) => rawHtml(p).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ').replace(/\s+/g, ' ')
const deep = (o, out = []) => { if (Array.isArray(o)) o.forEach((x) => deep(x, out)); else if (o && typeof o === 'object') { out.push(o); Object.values(o).forEach((v) => deep(v, out)) } return out }
const nodesOf = (p) => deep((p.jsonld || []).filter((j) => j.ok).map((j) => j.data))
const typesOf = (n) => [].concat(n['@type'] || [])

add('Heavy HTML (over 500 KB)', 'medium', 'performance', ok.filter((p) => p.bytes > 500 * 1024).sort((a, b) => b.bytes - a.bytes).map((p) => ({ url: p.url, kb: Math.round(p.bytes / 1024) })), 'Every visitor and crawler downloads and parses this HTML before the page works. Large inline data, such as framework state or JSON for other pages, is the usual cause.', 'Move inline data out of the HTML, load it per page, or drop what the page does not show.')

const fontPreloads = (p) => (rawHtml(p).match(/<link\b[^>]*rel\s*=\s*["']?preload[^>]*>/gi) || []).filter((t) => /as\s*=\s*["']?font/i.test(t)).length
add('More than 4 font preloads', 'low', 'performance', ok.map((p) => ({ url: p.url, preloads: fontPreloads(p) })).filter((x) => x.preloads > 4), 'Each preloaded font competes with the main image and CSS for early bandwidth, and fonts for another script (for example Arabic on English pages) are wasted.', 'Preload only the one or two fonts used above the fold on that page.')

/** Every money-like figure in the visible text, parsed in any common locale format (1,960,000 / 1.960.000 / 1 960 000 / 1,96 M / 1.96M / 999K / 1,96 млн / Arabic digits). */
const UNITS = [[/^(m|mn|mm|mio\.?|mln\.?|млн\.?|million|millions|millones|millón|milioni|milione|millionen|مليون|ملايين|百万)$/i, 1e6], [/^(k|тыс\.?|thousand|mil|mila|mille|tausend|ألف|千)$/i, 1e3], [/^(万)$/, 1e4], [/^(亿)$/, 1e8]]
const parseNum = (raw) => {
  let t = raw.replace(/[\s\u00a0\u202f']/g, '')
  const lastDot = t.lastIndexOf('.'); const lastComma = t.lastIndexOf(',')
  if (lastDot >= 0 && lastComma >= 0) { const dec = lastDot > lastComma ? '.' : ','; t = t.split(dec === '.' ? ',' : '.').join('').replace(dec, '.') }
  else if (lastComma >= 0 || lastDot >= 0) { const sep = lastComma >= 0 ? ',' : '.'; const parts = t.split(sep); t = parts.length === 2 && parts[1].length !== 3 ? parts.join('.') : parts.join('') }
  return Number(t)
}
const moneyFigures = (text) => {
  const t = text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/٫/g, '.').replace(/٬/g, ',')
  const out = []
  for (const m of t.matchAll(/(\d[\d.,\u00a0\u202f' ]*\d|\d)\s?([A-Za-zА-Яа-я\u0600-\u06FF\u4e00-\u9fff.]{1,12})?/g)) {
    const n = parseNum(m[1]); if (!Number.isFinite(n)) continue
    const unit = (m[2] || '').trim(); const mult = (UNITS.find(([re]) => re.test(unit)) || [null, 1])[1]
    out.push(n * mult); if (mult === 1) out.push(n)
  }
  return out
}
const priceMismatch = []
for (const p of ix) {
  const prices = [...new Set(nodesOf(p).flatMap((o) => [o.price, o.lowPrice]).filter((x) => x !== undefined && x !== null && x !== '').map((x) => Number(String(x).replace(/[^0-9.]/g, ''))).filter((n) => n >= 100))]
  if (!prices.length) continue
  const figs = moneyFigures(visibleText(p))
  const missing = prices.filter((v) => !figs.some((f) => Math.abs(f - v) <= v * 0.006))
  if (missing.length) priceMismatch.push({ url: p.url, schemaPrice: missing.slice(0, 3) })
}
add('Schema price not shown on the page', 'medium', 'schema', priceMismatch, 'Structured data must match what visitors see. A price in the markup that the page never shows can cost the page its rich result and puts a wrong figure into AI answers.', 'Make the Offer price equal to the price the page shows, and update both together.')

const ART = ['Article', 'BlogPosting', 'NewsArticle', 'TechArticle', 'Report', 'ScholarlyArticle']
const anon = []
for (const p of ix) {
  const nodes = nodesOf(p)
  const byId = new Map(nodes.filter((n) => n['@id'] && n['@type']).map((n) => [n['@id'], n]))
  // Only the page's own top-level entities: article teasers nested in a list or hub are not the page's article.
  const top = (p.jsonld || []).filter((j) => j.ok).flatMap((j) => [].concat(j.data)).flatMap((d) => (d && d['@graph'] ? [].concat(d['@graph']) : [d])).filter((d) => d && typeof d === 'object')
  for (const n of top.filter((x) => typesOf(x).some((t) => ART.includes(t)))) {
    const au = [].concat(n.author || []).map((a) => (a && typeof a === 'object' && a['@id'] && !a['@type'] ? byId.get(a['@id']) || a : a))
    if (!au.some((a) => a && typeof a === 'object' && typesOf(a).includes('Person'))) anon.push({ url: p.url, author: au.map((a) => (a && typeof a === 'object' ? `${typesOf(a).join('/')} ${a.name || a['@id'] || ''}`.trim() : String(a))).join(', ') || 'none' })
  }
}
add('Articles with no named person as author', 'medium', 'content', anon, 'Readers, search systems and AI answers weigh who wrote advice, most of all on money, health, legal and residency topics. An organisation or no author gives them nothing to check.', 'Name the real writer or reviewer on the page and as a Person author, with a profile page that shows their credentials.')

const ORG = /^(Organization|Corporation|NGO|LocalBusiness|ProfessionalService|RealEstateAgent|LegalService|Store|Restaurant|Hotel|Dentist|Physician|EducationalOrganization|.+Business)$/
const orgNodes = ok.flatMap((p) => nodesOf(p).filter((n) => typesOf(n).some((t) => ORG.test(t))).map((n) => ({ url: p.url, n })))
const SITE_HOST = new URL(snap.start || ok[0]?.url || 'https://x').hostname.replace(/^www\./, '')
const offSite = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') !== SITE_HOST } catch { return false } }
if (orgNodes.length && !orgNodes.some((x) => [].concat(x.n.sameAs || []).some(offSite))) add('Organization schema has no sameAs', 'low', 'schema', [{ pages: new Set(orgNodes.map((x) => x.url)).size, example: orgNodes[0].url, type: typesOf(orgNodes[0].n).join('/') }], 'sameAs ties the brand to its own profiles (Google Business Profile, LinkedIn, directories), which helps search and AI systems treat them as one business.', 'Add sameAs with the real profile URLs, and link those profiles from the site.')

add('FAQPage markup (no Google rich result)', 'info', 'schema', ix.filter((p) => nodesOf(p).some((n) => typesOf(n).includes('FAQPage'))).map((p) => ({ url: p.url })), 'Google stopped showing FAQ rich results for all sites on 7 May 2026, so this markup earns no rich result. It is harmless and other parsers may still read it, so this is a note, not a fault.', 'Keep it only where the questions and answers are visible on the page.')

add('Indexable pages with 2 or fewer internal links in', 'low', 'links', ix.map((p) => ({ url: p.url, linkingPages: new Set((linkedFrom.get(norm(p.finalUrl || p.url)) || []).map((x) => x.from).filter((f) => f !== p.url)).size })).filter((x) => x.linkingPages > 0 && x.linkingPages <= 2), 'Pages that few others link to get crawled less often and pass on little relevance. Related pages that do not link to each other also lose topical strength.', 'Link to these pages from related articles, hubs and listings, with descriptive anchor text.')
const types = {}
for (const p of ok) for (const j of p.jsonld || []) if (j.ok) for (const n of allNodes(j)) { const t = typeOf(n) || '(no @type)'; types[t] = (types[t] || 0) + 1 }

// ── Images, social, links ──
add('Images with no alt attribute', 'medium', 'images', ok.map((p) => { const m = (p.images || []).filter((i) => i.alt === null); return m.length ? { url: p.url, count: m.length, examples: m.slice(0, 3).map((i) => i.src) } : null }).filter(Boolean), 'No alt means no description for screen readers or image search (alt="" is right for decorative images).', 'Add alt text, or alt="" for decoration.')
add('Images without width and height', 'low', 'performance', ok.map((p) => { const m = (p.images || []).filter((i) => !i.width || !i.height); return m.length ? { url: p.url, count: m.length } : null }).filter(Boolean), 'Missing dimensions cause layout shift (unless CSS sets an aspect ratio).', 'Set width and height on images.')
add('Missing Open Graph tags', 'low', 'social', ix.filter((p) => !p.og?.['og:title'] || !p.og?.['og:image']).map((p) => ({ url: p.url, has: Object.keys(p.og || {}) })), 'Shares on social and messaging apps show no card.', 'Add og:title, og:description, og:image, og:url.')
add('No twitter:card', 'info', 'social', ix.filter((p) => !p.twitter?.['twitter:card']).map((p) => ({ url: p.url })), 'X falls back to a small card.', 'Add twitter:card summary_large_image.')
add('Sitemap pages with no internal links in (orphans among crawled pages)', 'medium', 'links', sm.filter((s) => smPage(s.loc)?.status === 200 && !linkedFrom.has(norm(s.loc)) && norm(s.loc) !== norm(snap.site.startRedirects?.at(-1)?.to || snap.origin + '/')).map((s) => ({ url: s.loc })), 'Pages no other page links to get little crawl priority or authority. (Only links on crawled pages are counted.)', 'Link each one from a related page or a hub.')
const GENERIC = /^(click here|here|read more|learn more|more|details|view more|see more|continue|this|link)$/i
add('Generic link text', 'low', 'links', ok.map((p) => { const g = (p.internalLinks || []).filter((l) => GENERIC.test((l.text || '').trim())); return g.length ? { url: p.url, count: g.length, examples: g.slice(0, 3).map((l) => `"${l.text}" -> ${l.url}`) } : null }).filter(Boolean), 'Anchor text tells search engines what the target is about.', 'Use descriptive link text.')

// ── AI search readiness ──
// Training bots collect data for model training; search bots fetch pages to cite them in AI answers.
const AI_TRAINING = ['GPTBot', 'ClaudeBot', 'anthropic-ai', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'meta-externalagent', 'Bytespider', 'cohere-training-data-crawler']
const AI_SEARCH = ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Bingbot', 'Googlebot', 'DuckAssistBot']
const robotsGroups = (() => {
  const gs = []; let g = null
  for (const raw of (snap.site.robots.body || '').split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(); if (!line) continue
    const i = line.indexOf(':'); if (i < 0) continue
    const k = line.slice(0, i).trim().toLowerCase(); const v = line.slice(i + 1).trim()
    if (k === 'user-agent') { if (!g || g.rules.length) { g = { agents: [], rules: [] }; gs.push(g) } g.agents.push(v.toLowerCase()) }
    else if ((k === 'allow' || k === 'disallow') && g) g.rules.push({ allow: k === 'allow', path: v })
  }
  return gs
})()
/** Can this bot fetch the home page? Uses the most specific group, as crawlers do. */
const botAllowed = (bot) => {
  const g = robotsGroups.find((x) => x.agents.includes(bot.toLowerCase())) || robotsGroups.find((x) => x.agents.includes('*'))
  if (!g) return true
  const hits = g.rules.filter((r) => r.path && '/'.startsWith(r.path.replace(/\*.*$/, '')))
  if (!hits.length) return true
  const best = hits.sort((a, b) => b.path.length - a.path.length || (b.allow ? 1 : -1))[0]
  return best.allow
}
const trainingBlocked = AI_TRAINING.filter((b) => !botAllowed(b))
const searchBlocked = AI_SEARCH.filter((b) => !botAllowed(b))
add('AI search bots blocked in robots.txt', 'high', 'ai-search', searchBlocked.map((b) => ({ bot: b })), 'These bots fetch pages to cite them in ChatGPT, Claude, Perplexity, Bing and Google answers. Blocking them removes the site from those answers.', 'Allow the search and answer bots in robots.txt.')
add('AI training bots blocked in robots.txt', 'info', 'ai-search', trainingBlocked.map((b) => ({ bot: b })), `A choice, not a defect: training bots are blocked while ${AI_SEARCH.filter((b) => botAllowed(b)).length} of ${AI_SEARCH.length} search and answer bots are allowed.`, 'Keep it if you do not want the content used for model training.')
if (snap.site.llmsTxt.status !== 200) add('No llms.txt', 'info', 'ai-search', [{ status: snap.site.llmsTxt.status }], 'Optional: a plain-text map some AI tools read. Google ignores it.', 'Add /llms.txt listing the key pages.')

const sev = { critical: 0, high: 1, medium: 2, low: 3, info: 4 }
issues.sort((a, b) => sev[a.severity] - sev[b.severity] || b.count - a.count)
const summary = {
  crawled: pages.length, ok: ok.length, indexable: ix.length, capped: snap.limits.capped, notCrawled: snap.limits.notCrawled,
  sitemapUrls: sm.length, schemaTypes: types, issues: issues.length,
  bySeverity: Object.fromEntries(Object.keys(sev).map((k) => [k, issues.filter((i) => i.severity === k).length])),
}
writeFileSync(join(DIR, 'issues.json'), JSON.stringify({ summary, issues }, null, 1))
const md = [`# Rule checks: ${snap.origin}`, '', `Crawled ${summary.crawled} pages (${summary.ok} OK, ${summary.indexable} indexable)${summary.capped ? `, capped: ${summary.notCrawled} URLs not crawled` : ''}. Sitemap URLs: ${summary.sitemapUrls}.`, '', `Schema types: ${Object.entries(types).map(([t, n]) => `${t} ${n}`).join(', ') || 'none'}`, '', '| ID | Severity | Check | Pages | Example |', '|---|---|---|---|---|',
  ...issues.map((i) => `| ${i.id} | ${i.severity} | ${i.check} | ${i.count} | ${JSON.stringify(i.examples[0]).slice(0, 110).replace(/\|/g, '/')} |`)].join('\n')
writeFileSync(join(DIR, 'issues.md'), md + '\n')
console.log(JSON.stringify(summary))
