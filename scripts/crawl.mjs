#!/usr/bin/env node
/**
 * Site snapshot crawler. Zero dependencies (Node 18+).
 * Copyright (c) 2026 Kuraib Ali (https://kuraib.site). MIT licence.
 *
 * Crawls a site politely (robots.txt, a delay, a page cap), reads its sitemaps, and writes one JSON
 * snapshot that every later check and reviewer reads as evidence:
 *   node crawl.mjs https://example.com --out ./seo-snapshot --max 300 --delay 300
 * Output: <out>/snapshot.json and <out>/pages/<n>.html (the raw HTML of each page, for quoting evidence).
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const argv = process.argv.slice(2)
const opt = (name, d) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : d }
const start = argv.find((a) => /^https?:\/\//.test(a))
if (!start) { console.error('usage: node crawl.mjs <https://site> [--out dir] [--max 300] [--delay 300] [--ua "..."]'); process.exit(2) }
const OUT = opt('out', './seo-snapshot')
const MAX = Number(opt('max', 300))
const DELAY = Number(opt('delay', 300))
const UA = opt('ua', 'Mozilla/5.0 (compatible; VerifiedSEO/1.0; +https://github.com/Kuraibali)')
const TIMEOUT = 20000
mkdirSync(join(OUT, 'pages'), { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const decode = (s) => String(s ?? '').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp|#039);/gi, (m, e) => {
  const k = e.toLowerCase()
  if (k[0] === '#') return String.fromCodePoint(k[1] === 'x' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10))
  return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }[k] ?? m
})
const text = (html) => decode(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>|<!--[\s\S]*?-->/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? decode(m[2] ?? m[3] ?? m[4] ?? '') : null }
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((m) => m[0])
const meta = (html, key, val) => tags(html, 'meta').find((t) => (attr(t, key) || '').toLowerCase() === val.toLowerCase())

async function get(url, { method = 'GET', redirect = 'manual' } = {}) {
  const t0 = Date.now()
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), TIMEOUT)
  try {
    const res = await fetch(url, { method, redirect, signal: ctl.signal, headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' } })
    const ttfb = Date.now() - t0
    const body = method === 'HEAD' ? '' : await res.text()
    return { status: res.status, headers: Object.fromEntries(res.headers), body, ms: Date.now() - t0, ttfb }
  } catch (e) {
    return { status: 0, headers: {}, body: '', ms: Date.now() - t0, error: String(e.message || e) }
  } finally { clearTimeout(timer) }
}

/** Follow redirects by hand so the chain is recorded. */
async function fetchChain(url) {
  const chain = []
  let cur = url
  for (let i = 0; i < 10; i++) {
    const r = await get(cur)
    if (r.status >= 300 && r.status < 400 && r.headers.location) {
      const next = new URL(r.headers.location, cur).href
      chain.push({ url: cur, status: r.status, to: next })
      cur = next
      continue
    }
    return { ...r, url: cur, chain }
  }
  return { status: 0, error: 'too many redirects', url: cur, chain, headers: {}, body: '' }
}

// ── robots.txt ──
function parseRobots(txt) {
  const groups = []; let g = null
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim(); if (!line) continue
    const [k, ...rest] = line.split(':'); const v = rest.join(':').trim(); const key = k.trim().toLowerCase()
    if (key === 'user-agent') { if (!g || g.rules.length) { g = { agents: [], rules: [] }; groups.push(g) } g.agents.push(v.toLowerCase()) }
    else if ((key === 'allow' || key === 'disallow') && g) g.rules.push({ allow: key === 'allow', path: v })
  }
  const sitemaps = [...txt.matchAll(/^\s*sitemap\s*:\s*(\S+)/gim)].map((m) => m[1])
  return { groups, sitemaps }
}
function allowed(robots, path, agent = '*') {
  const g = robots.groups.find((x) => x.agents.includes(agent.toLowerCase())) || robots.groups.find((x) => x.agents.includes('*'))
  if (!g) return true
  let best = null
  for (const r of g.rules) {
    if (r.path === '' ) continue
    const re = new RegExp('^' + r.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'))
    if (re.test(path) && (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow))) best = r
  }
  return best ? best.allow : true
}

// ── page extraction ──
function extract(html, url, res) {
  const head = (html.match(/<head[\s\S]*?<\/head>/i) || [''])[0]
  const links = tags(html, 'a').map((t) => ({ href: attr(t, 'href'), rel: attr(t, 'rel') })).filter((l) => l.href && !/^(mailto:|tel:|javascript:|#)/i.test(l.href))
  const anchors = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map((m) => ({ href: attr('<a' + m[1] + '>', 'href'), text: text(m[2]).slice(0, 120), aria: attr('<a' + m[1] + '>', 'aria-label') }))
  const internal = []; const external = []
  for (const a of anchors) {
    if (!a.href || /^(mailto:|tel:|javascript:)/i.test(a.href) || a.href.startsWith('#')) continue
    let abs; try { abs = new URL(a.href, url) } catch { continue }
    abs.hash = ''
    const item = { url: abs.href, text: a.text || a.aria || '' }
    if (abs.hostname === new URL(url).hostname) internal.push(item); else external.push(item)
  }
  const headings = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ level: Number(m[1]), text: text(m[2]).slice(0, 200) }))
  const jsonld = [...html.matchAll(/<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => { try { return { ok: true, data: JSON.parse(m[1].trim()) } } catch (e) { return { ok: false, error: String(e.message), raw: m[1].trim().slice(0, 300) } } })
  const og = Object.fromEntries(tags(head, 'meta').filter((t) => /^og:/i.test(attr(t, 'property') || '')).map((t) => [attr(t, 'property'), attr(t, 'content')]))
  const tw = Object.fromEntries(tags(head, 'meta').filter((t) => /^twitter:/i.test(attr(t, 'name') || '')).map((t) => [attr(t, 'name'), attr(t, 'content')]))
  const body = text(html)
  return {
    title: decode((head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').trim() || null,
    metaDescription: attr(meta(head, 'name', 'description') || '', 'content'),
    canonical: (() => { const t = tags(head, 'link').find((x) => (attr(x, 'rel') || '').toLowerCase() === 'canonical'); return t ? new URL(attr(t, 'href'), url).href : null })(),
    robotsMeta: attr(meta(head, 'name', 'robots') || '', 'content'),
    xRobotsTag: res.headers['x-robots-tag'] || null,
    lang: attr((html.match(/<html\b[^>]*>/i) || [''])[0], 'lang'),
    viewport: attr(meta(head, 'name', 'viewport') || '', 'content'),
    charset: /<meta[^>]+charset/i.test(head),
    hreflang: tags(head, 'link').filter((x) => (attr(x, 'rel') || '').toLowerCase() === 'alternate' && attr(x, 'hreflang')).map((x) => ({ lang: attr(x, 'hreflang'), href: new URL(attr(x, 'href'), url).href })),
    headings,
    h1: headings.filter((h) => h.level === 1).map((h) => h.text),
    wordCount: body ? body.split(' ').length : 0,
    textSample: body.slice(0, 600),
    internalLinks: internal,
    externalLinks: external,
    nofollowLinks: links.filter((l) => /nofollow/i.test(l.rel || '')).length,
    images: tags(html, 'img').map((t) => ({ src: attr(t, 'src') || attr(t, 'data-src'), alt: attr(t, 'alt'), width: attr(t, 'width'), height: attr(t, 'height'), loading: attr(t, 'loading') })),
    jsonld,
    og, twitter: tw,
    scripts: tags(html, 'script').length,
    stylesheets: tags(head, 'link').filter((x) => (attr(x, 'rel') || '').toLowerCase() === 'stylesheet').length,
    mixedContent: [...html.matchAll(/\s(?:src|href)\s*=\s*["']http:\/\/[^"']+/gi)].length,
    bytes: Buffer.byteLength(html),
  }
}

// ── sitemaps ──
async function readSitemaps(urls, seen = new Set(), out = []) {
  for (const u of urls) {
    if (seen.has(u) || seen.size > 50) continue
    seen.add(u)
    const r = await get(u, { redirect: 'follow' })
    const locs = [...r.body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => decode(m[1]))
    const lastmods = [...r.body.matchAll(/<url>[\s\S]*?<loc>\s*([^<\s]+)\s*<\/loc>[\s\S]*?(?:<lastmod>\s*([^<\s]+)\s*<\/lastmod>)?[\s\S]*?<\/url>/gi)].map((m) => [decode(m[1]), m[2] || null])
    const isIndex = /<sitemapindex/i.test(r.body)
    out.push({ url: u, status: r.status, type: isIndex ? 'index' : 'urlset', count: locs.length, xRobotsTag: r.headers['x-robots-tag'] || null })
    if (isIndex) await readSitemaps(locs, seen, out)
    else out.urls = [...(out.urls || []), ...lastmods.map(([loc, lastmod]) => ({ loc, lastmod, sitemap: u }))]
  }
  return out
}

// ── main ──
const startRes = await fetchChain(start)
const origin = new URL(startRes.url).origin
const host = new URL(origin).hostname
console.error(`start ${start} -> ${startRes.url} (${startRes.status})`)

const robotsRes = await get(`${origin}/robots.txt`, { redirect: 'follow' })
const robots = parseRobots(robotsRes.status === 200 ? robotsRes.body : '')
const sitemapList = robots.sitemaps.length ? robots.sitemaps : [`${origin}/sitemap.xml`]
const sitemaps = await readSitemaps(sitemapList)
const sitemapUrls = sitemaps.urls || []
const llms = await get(`${origin}/llms.txt`, { redirect: 'follow' })
const notFound = await get(`${origin}/this-page-should-not-exist-${Date.now().toString(36)}`, { redirect: 'follow' })
const altHost = host.startsWith('www.') ? host.slice(4) : `www.${host}`
const altHostRes = await get(`https://${altHost}/`)
const httpRes = await get(`http://${host}/`)

const queue = [startRes.url, ...sitemapUrls.map((u) => u.loc).filter((u) => { try { return new URL(u).hostname === host } catch { return false } })]
const seen = new Set(); const queued = new Set(queue); const pages = []; const external = new Map()
let n = 0
while (queue.length && pages.length < MAX) {
  const url = queue.shift()
  const key = url.replace(/#.*$/, '')
  if (seen.has(key)) continue
  seen.add(key)
  let path; try { path = new URL(key).pathname } catch { continue }
  if (!allowed(robots, path)) { pages.push({ url: key, blockedByRobots: true }); continue }
  const r = await fetchChain(key)
  const isHtml = /text\/html|xhtml/i.test(r.headers['content-type'] || '')
  const page = { url: key, finalUrl: r.url, status: r.status, error: r.error || null, redirectChain: r.chain, contentType: r.headers['content-type'] || null, ms: r.ms, ttfb: r.ttfb, inSitemap: sitemapUrls.some((s) => s.loc === key), cache: r.headers['cache-control'] || null }
  if (isHtml && r.status === 200) {
    Object.assign(page, extract(r.body, r.url, r))
    page.file = `pages/${n}.html`
    writeFileSync(join(OUT, page.file), r.body)
    n++
    for (const l of page.internalLinks) if (!seen.has(l.url) && !queued.has(l.url) && !/\.(jpe?g|png|gif|webp|svg|pdf|zip|mp4|ico|css|js|xml|txt)(\?|$)/i.test(l.url)) { queue.push(l.url); queued.add(l.url) }
    for (const l of page.externalLinks) external.set(l.url, (external.get(l.url) || 0) + 1)
  }
  pages.push(page)
  if (pages.length % 20 === 0) console.error(`${pages.length} pages, ${queue.length} queued`)
  await sleep(DELAY)
}

const home = pages.find((p) => p.finalUrl === startRes.url) || pages[0]
const snapshot = {
  tool: 'verified-seo crawl 1.0', crawledAt: new Date().toISOString(), start, origin,
  limits: { max: MAX, delay: DELAY, capped: queue.length > 0, notCrawled: queue.length },
  site: {
    startRedirects: startRes.chain,
    homeHeaders: (await get(startRes.url)).headers,
    robots: { status: robotsRes.status, body: robotsRes.body.slice(0, 5000), sitemaps: robots.sitemaps },
    sitemaps, sitemapUrlCount: sitemapUrls.length, sitemapUrls,
    llmsTxt: { status: llms.status, bytes: llms.body.length },
    notFoundTest: { status: notFound.status },
    altHost: { host: altHost, status: altHostRes.status, location: altHostRes.headers.location || null },
    http: { status: httpRes.status, location: httpRes.headers.location || null },
  },
  pages,
  externalLinks: [...external].map(([url, count]) => ({ url, count })),
}
writeFileSync(join(OUT, 'snapshot.json'), JSON.stringify(snapshot, null, 1))
console.error(`done: ${pages.length} pages (${pages.filter((p) => p.status === 200).length} OK), ${sitemapUrls.length} sitemap URLs, home ${home?.status}. Snapshot: ${join(OUT, 'snapshot.json')}`)
