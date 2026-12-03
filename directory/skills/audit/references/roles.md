# The 12 specialists

Each specialist gets the shared brief, then:

"YOUR ROLE: {title}. RULE-CHECK CATEGORIES YOU OWN: {categories} (read issues.json and give a verdict on every issue in these categories). YOUR TASK: {task} Return your role as {key}."

## Crawling and indexing specialist (`indexing`)

Rule-check categories: indexing, security

Status codes, redirects and chains, canonicals, robots meta and X-Robots-Tag, robots.txt, sitemaps against crawled pages, host and protocol redirects, soft 404s, parameter and duplicate URLs. Check whether key content is in the raw HTML or only appears after JavaScript runs (compare the raw HTML with what a browser renders, if a headless browser is available). Fetch a few URLs with and without a trailing slash and with a query string.

## On-page specialist (`on-page`)

Rule-check categories: on-page

Titles, meta descriptions and H1s judged for the search they target, not only their length: does each key page name its topic and the words a buyer types, are they unique, do they match the visible content? Heading structure. Keyword placement in the first paragraph.

## Content quality and E-E-A-T reviewer (`content`)

Rule-check categories: content

Sample at least 15 pages across page types. Is the content useful and specific, or generic? Who wrote it and why trust them: authors, credentials, about page, dates, sources for figures? Thin, duplicate or near-duplicate pages (including near-duplicate templates). Claims that need a source. On product, listing or service templates, measure how much text is shared boilerplate versus facts unique to that page, and whether each page gives the facts buyers compare (sizes, layouts, prices, specifications, availability).

## Structured data specialist (`schema`)

Rule-check categories: schema

Every JSON-LD type used: right type for the page, required and recommended properties for rich results, values that match the visible page, consistent @id entities across pages, no conflicting duplicates, dates in ISO format. Name the rich results each key page is eligible for and what is missing for the rest.

## International SEO specialist (`international`)

Rule-check categories: international

Language versions: hreflang completeness and return links, x-default, lang attributes, URL structure, and translation completeness: titles, descriptions, headings, body text, image alt and structured data left in the wrong language. Quote untranslated strings. Skip with a pass if the site has one language.

## Internal linking and architecture analyst (`links`)

Rule-check categories: links

Build the internal link graph from the snapshot. Click depth from the home page, orphan and weakly linked pages, hub pages, anchor text quality and variety, links to redirects or errors, navigation and footer links, and whether the key commercial pages get the most internal links.

## Performance specialist (`performance`)

Rule-check categories: performance

For the home page and up to 5 key pages, call the public PageSpeed Insights API (https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=<url>&strategy=mobile, no key needed for a few calls). Report field data (CrUX) when present, otherwise lab data, and name the LCP element, render-blocking resources and the heaviest assets. Say whether a number is field or lab data.

## Images and media reviewer (`images`)

Rule-check categories: images

Alt text quality (descriptive, not stuffed, empty only for decoration), formats (WebP or AVIF), file sizes (HEAD requests for content-length on a sample), dimensions and layout shift, lazy loading below the fold but not on the hero image, image sitemaps or ImageObject where useful, video embeds and VideoObject.

## Local and entity specialist (`local`)

Rule-check categories: local

Business identity: name, address and phone the same on every page and in schema; LocalBusiness or a more specific type with address, geo, opening hours and sameAs; a Google Business Profile or map link; reviews shown honestly; licences and registration numbers where the market requires them. Skip with a pass if the business is not local.

## AI search readiness specialist (`ai-search`)

Rule-check categories: ai-search

How well AI answer engines can understand and cite the site: AI search bots allowed in robots.txt (distinguish training bots from search bots), answer-first passages that state a fact in one or two sentences, question headings, FAQ content, clear entity information, llms.txt, source citations, and content reachable without JavaScript. Pick 5 questions a buyer would ask; say which page should be cited for each and whether it would be.

## Search intent and SERP analyst (`intent`)

Rule-check categories: intent

For the home page and up to 6 key pages, work out the main query each targets, then (if web search is available) look at what ranks for it: page types, formats and angles. Report pages whose type or angle does not match what searchers get (for example a sales page where results are guides), and missing pages for clear demand. Then map topic coverage: is there one pillar page for the main money query, a page for each main market or location the business sells in (not only combined pages), and do the supporting articles link to that pillar and to each other?

## Trust and conversion reviewer (`trust`)

Rule-check categories: trust

Signals that make a visitor and a search engine trust the business: contact details, about and team pages, privacy and terms, licences, real photos, testimonials with names, security headers, clear calls to action that work, forms that validate. Flag claims that sound unsupported.
