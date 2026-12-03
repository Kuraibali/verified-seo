# The rule checks

Run each check over `snapshot.json` and the saved HTML. A check that finds nothing is left out of `issues.json`.
"Indexable" means status 200, no noindex in robots meta or X-Robots-Tag, and a canonical that is missing or points to the page itself.

Notes on the checks that need care:
- **Untranslated titles and descriptions**: group indexable pages by identical text, and report only groups whose pages have different `lang` values. Same-language duplicates go under the plain duplicate checks.
- **AI bots**: parse robots.txt into groups. For each bot, use the group that names it, else the `*` group, and apply the longest matching rule for `/`. Training bots: GPTBot, ClaudeBot, anthropic-ai, Google-Extended, Applebot-Extended, CCBot, meta-externalagent, Bytespider, cohere-training-data-crawler. Search and answer bots: OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User, Bingbot, Googlebot, DuckAssistBot. Blocking training bots only is a choice (info), not a defect.
- **Schema price not shown on the page**: for each indexable page, collect every `price` and `lowPrice` in its JSON-LD. Parse every money-like figure in the visible text in any locale format (1,960,000; 1.960.000; 1 960 000; 1,96 M; 1.96M; 999K; local words for million and thousand; Arabic digits). Flag a price when no figure on the page is within 0.6% of it.
- **Articles with no named person as author**: Article, BlogPosting, NewsArticle and similar types that are the page's own top-level entity (not teasers nested in a list or hub), whose author is missing or is not a Person. Resolve `@id` references to the full node on the same page first.
- **Organization schema has no sameAs**: report only when no organization-type node anywhere has a sameAs link to another domain (a link to the site itself does not count).
- **FAQPage markup**: a note, not a fault. Google stopped showing FAQ rich results for all sites on 7 May 2026. Check Google's current documentation before you describe the policy.

## links

| Check | Severity | Why it matters | Fix |
|---|---|---|---|
| Internal links to broken pages | high | Visitors and crawlers hit an error page. | Fix or remove the links, or redirect the target to the right page. |
| Internal links to redirecting URLs | medium | Each redirect costs a hop and dilutes link signals. | Point the links straight at the final URL. |
| Indexable pages with 2 or fewer internal links in | low | Pages that few others link to get crawled less often and pass on little relevance. Related pages that do not link to each other also lose topical strength. | Link to these pages from related articles, hubs and listings, with descriptive anchor text. |
| Sitemap pages with no internal links in (orphans among crawled pages) | medium | Pages no other page links to get little crawl priority or authority. (Only links on crawled pages are counted.) | Link each one from a related page or a hub. |
| Generic link text | low | Anchor text tells search engines what the target is about. | Use descriptive link text. |

## indexing

| Check | Severity | Why it matters | Fix |
|---|---|---|---|
| Redirect chains (2+ hops) | medium | Chains slow crawling and can drop signals. | Redirect each old URL to its final destination in one hop. |
| Temporary redirects (302/307) | low | Search engines may keep the old URL indexed. | Use 301 or 308 for permanent moves. |
| Sitemap URLs that do not return 200 | high | Sitemaps should list only live pages. | Remove them from the sitemap or fix the pages. |
| Sitemap URLs that redirect | medium | Sitemaps should list final URLs. | List the destination URL instead. |
| Sitemap URLs that are noindex | high | Mixed signals: listed for indexing but told not to index. | Drop noindex pages from the sitemap, or remove the noindex. |
| Sitemap URLs canonicalised elsewhere | medium | The sitemap should list canonical URLs only. | List the canonical URL, or make the page self-canonical. |
| Sitemap URLs blocked by robots.txt | high | Google cannot crawl what the sitemap asks it to index. | Unblock the path or drop the URL from the sitemap. |
| Indexable pages missing from the sitemap | low | Sitemaps help discovery and freshness signals. | Add them to the sitemap. |
| Pages without a canonical tag | medium | Without a canonical, duplicates (parameters, trailing slashes) compete. | Add a self-referencing canonical. |
| Canonical points to another URL | info | Fine when intended; a mistake when the page should rank itself. | Confirm each one is intended. |
| Canonical target is not a live page | high | A canonical to an error or redirect is ignored or harmful. | Point the canonical at a live 200 page. |
| Noindex pages | info | Listed for review: each should be intentionally kept out of search. | Remove noindex where the page should rank. |
| Missing pages return 200 (soft 404) | high | Error pages answering 200 get crawled as real pages. | Return 404 or 410 for unknown URLs. |
| www and non-www both serve the site | high | Two copies of every page. | Redirect one host to the other permanently. |
| No robots.txt | low | Crawlers get no sitemap pointer and no rules. | Add robots.txt with a Sitemap line. |
| robots.txt has no Sitemap line | low | Crawlers find the sitemap faster when robots.txt names it. | Add "Sitemap: `<url>`" to robots.txt. |
| Sitemap files marked noindex or failing | info | A sitemap that fails cannot be read. | Fix the sitemap URL. |

## security

| Check | Severity | Why it matters | Fix |
|---|---|---|---|
| HTTP does not redirect permanently to HTTPS | high | Duplicate HTTP and HTTPS versions. | Redirect http:// to https:// with 301/308. |
| Mixed content (http:// assets on https pages) | medium | Browsers block or warn on insecure assets. | Load every asset over https. |
| Home page is missing security headers | low | Security headers protect visitors and are a trust signal. | Add the missing headers at the server or CDN. |

## performance

| Check | Severity | Why it matters | Fix |
|---|---|---|---|
| Slow server response (over 800 ms to first byte) | medium | Slow first bytes delay everything else (one sample per page, from the crawler). | Cache pages at the edge or speed up the server; re-measure in field data. |
| Heavy HTML (over 500 KB) | medium | Every visitor and crawler downloads and parses this HTML before the page works. Large inline data, such as framework state or JSON for other pages, is the usual cause. | Move inline data out of the HTML, load it per page, or drop what the page does not show. |
| More than 4 font preloads | low | Each preloaded font competes with the main image and CSS for early bandwidth, and fonts for another script (for example Arabic on English pages) are wasted. | Preload only the one or two fonts used above the fold on that page. |
| Images without width and height | low | Missing dimensions cause layout shift (unless CSS sets an aspect ratio). | Set width and height on images. |

## on-page

| Check | Severity | Why it matters | Fix |
|---|---|---|---|
| Missing title | high | The title is the main ranking and click signal. | Write a unique title with the page topic. |
| Title over 60 characters | low | Long titles get cut in results. | Keep the key words in the first 60 characters. |
| Title under 20 characters | low | Very short titles waste the most visible line in results. | Describe the page and its topic. |
| Duplicate titles | medium | Pages compete with each other and look alike in results. | Give every indexable page a unique title. |
| Missing meta description | medium | Search engines write their own snippet, often a poor one. | Write a unique description that answers the search. |
| Meta description over 160 characters | low | Long descriptions get cut. | Keep it under about 155 characters. |
| Duplicate meta descriptions | medium | Duplicates make pages look alike. | Write one per page. |
| No H1 | medium | The H1 tells readers and crawlers what the page is about. | Add one H1 that names the topic. |
| More than one H1 | low | Several H1s blur the page topic. | Keep one H1; make the rest H2. |
| Skipped heading levels | low | Screen readers and parsers use heading order for structure. | Do not jump from H2 to H4. |
| No lang attribute | medium | Search engines and screen readers need the page language. | Set `<html lang="...">`. |
| No viewport meta tag | high | Mobile browsers render the desktop layout zoomed out. | Add `<meta name="viewport" content="width=device-width, initial-scale=1">`. |

## international

| Check | Severity | Why it matters | Fix |
|---|---|---|---|
| Untranslated titles on language versions | medium | A French or Chinese page with an English title ranks poorly in that language and looks unfinished in results. | Translate the title on each language version. |
| Untranslated meta descriptions on language versions | medium | The snippet shows in the wrong language. | Translate the description on each language version. |
| Hreflang without a return link | high | Google ignores hreflang pairs that do not point back. | Each language version must list every other version, itself included. |
| Hreflang pointing to non-200 pages | high | Alternates must be live, indexable pages. | Point hreflang at the final live URL. |
| Hreflang set has no x-default | low | x-default tells Google which version to show other languages. | Add an x-default alternate. |
| Hreflang set does not include the page itself | medium | Each page must list itself in its hreflang set. | Add the self-referencing alternate. |
| lang attribute disagrees with the page's own hreflang | medium | Conflicting language signals. | Make `<html lang>` match the page's hreflang code. |

## content

| Check | Severity | Why it matters | Fix |
|---|---|---|---|
| Thin content (under 250 words) | medium | Thin pages rarely rank or get cited. | Add useful content or merge the page. |
| Articles with no named person as author | medium | Readers, search systems and AI answers weigh who wrote advice, most of all on money, health, legal and residency topics. An organisation or no author gives them nothing to check. | Name the real writer or reviewer on the page and as a Person author, with a profile page that shows their credentials. |

## schema

| Check | Severity | Why it matters | Fix |
|---|---|---|---|
| JSON-LD that does not parse | high | Broken JSON-LD is ignored completely. | Fix the JSON syntax. |
| Indexable pages with no structured data | low | Structured data helps search and AI systems understand the page. | Add the schema type that fits the page. |
| Schema missing key properties | medium | Rich results and AI parsers need these fields. | Add the missing properties. |
| Schema price not shown on the page | medium | Structured data must match what visitors see. A price in the markup that the page never shows can cost the page its rich result and puts a wrong figure into AI answers. | Make the Offer price equal to the price the page shows, and update both together. |
| Organization schema has no sameAs | low | sameAs ties the brand to its own profiles (Google Business Profile, LinkedIn, directories), which helps search and AI systems treat them as one business. | Add sameAs with the real profile URLs, and link those profiles from the site. |
| FAQPage markup (no Google rich result) | info | Google stopped showing FAQ rich results for all sites on 7 May 2026, so this markup earns no rich result. It is harmless and other parsers may still read it, so this is a note, not a fault. | Keep it only where the questions and answers are visible on the page. |

## images

| Check | Severity | Why it matters | Fix |
|---|---|---|---|
| Images with no alt attribute | medium | No alt means no description for screen readers or image search (alt="" is right for decorative images). | Add alt text, or alt="" for decoration. |

## social

| Check | Severity | Why it matters | Fix |
|---|---|---|---|
| Missing Open Graph tags | low | Shares on social and messaging apps show no card. | Add og:title, og:description, og:image, og:url. |
| No twitter:card | info | X falls back to a small card. | Add twitter:card summary_large_image. |

## ai-search

| Check | Severity | Why it matters | Fix |
|---|---|---|---|
| AI search bots blocked in robots.txt | high | These bots fetch pages to cite them in ChatGPT, Claude, Perplexity, Bing and Google answers. Blocking them removes the site from those answers. | Allow the search and answer bots in robots.txt. |
| AI training bots blocked in robots.txt | info | A choice, not a defect: training bots are blocked while most search and answer bots are allowed. | Keep it if you do not want the content used for model training. |
| No llms.txt | info | Optional: a plain-text map some AI tools read. Google ignores it. | Add /llms.txt listing the key pages. |
