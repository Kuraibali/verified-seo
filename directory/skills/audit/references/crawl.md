# The crawl

The crawl is the evidence every later step reads. Write a small read-only crawler for it in the output folder, in whatever
the machine already has (Node 18 or later has everything needed in its standard library: fetch, URL, fs), and run it.
Install nothing.

## How to crawl

- Start at the URL the user gave. Follow internal links (same host) breadth-first, and add every URL from the sitemaps.
- Respect robots.txt: skip disallowed paths and record them as blocked. Wait about 300 ms between requests. Stop at the page cap and record how many URLs were left.
- Use a plain browser-like User-Agent that names the tool. Time out a request after 20 seconds.
- Follow redirects yourself, one hop at a time, so the full chain (each URL and status) is recorded.
- Save each page's raw HTML as `pages/<n>.html` and point to it from the page record.

## What to record for the site

- The redirect chain from the start URL, and the home page's response headers.
- robots.txt (status, body, Sitemap lines). Every sitemap (status, URLs, nested sitemaps) and the full list of sitemap URLs.
- `/llms.txt` status and size.
- A made-up URL such as `/this-page-should-not-exist-<random>`: its status (a 200 is a soft 404).
- The other host (www or bare domain) and plain http: status and Location header.

## What to record for each page

status, redirect chain, final URL, time to first byte, HTML size in bytes, title, meta description, canonical, robots meta,
X-Robots-Tag header, html lang, viewport, hreflang links, every heading (level and text), the H1s, word count of the visible
text, internal and external links with anchor text, nofollow count, images (src, alt, width, height, loading), every JSON-LD
block parsed (or the parse error), Open Graph and twitter tags, number of scripts and stylesheets, and http:// assets on https pages.

Write it all to `snapshot.json`: `{ start, limits: { max, delay, capped, notCrawled }, site: {...}, pages: [...] }`.
