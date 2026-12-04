# Adzzat SEO Runbook

How the SEO infrastructure works and how to operate it.

---

## TL;DR

Adzzat uses a **hybrid SEO architecture**: client-side per-route metadata
on the FE, server-rendered HTML at the BE for non-JS crawlers, and a
build-time-generated sitemap pointing both at the canonical FE URLs.

| Surface              | Where                              | Owner               |
| -------------------- | ---------------------------------- | ------------------- |
| Per-route meta tags  | `src/components/SEO.jsx` (FE)      | React 19 hoisting   |
| `robots.txt`         | `public/robots.txt` (FE)           | Static, hand-edited |
| `sitemap.xml`        | `dist/sitemap.xml` (FE, generated) | Build-time script   |
| `JobPosting` JSON-LD | `src/lib/jobSchema.js` (FE)        | Per-page render     |
| Crawler renderer     | `/seo/jobs/:id` (BE)               | `seo_render_handlers.go` |
| OG / share preview   | `/share/jobs/:id` (BE)             | `share_handlers.go` |
| BE sitemap (backup)  | `/sitemap.xml` (BE, dynamic)       | `seo_handlers.go`   |
| BE robots (backup)   | `/robots.txt` (BE, dynamic)        | `seo_handlers.go`   |

---

## 1. Submitting to Search Console

After every deploy, the canonical sitemap lives at:

```
https://www.adzzat.com/sitemap.xml
```

### Google Search Console

1. Go to <https://search.google.com/search-console>
2. Verify the property `https://www.adzzat.com/` (DNS TXT record is the
   most stable method)
3. Sitemaps → Add new sitemap → enter `sitemap.xml`
4. Within ~24h, Google reports indexed/excluded counts — review the
   "Excluded" bucket weekly for the first month

### Bing Webmaster Tools

1. <https://www.bing.com/webmasters>
2. "Import from Google Search Console" copies all settings + sitemap
3. Submit `https://www.adzzat.com/sitemap.xml` manually if import fails

### Validating structured data

After every meaningful change to job data or `jobSchema.js`:

- **Rich Results Test**: <https://search.google.com/test/rich-results>
  Test a live `/jobs/:id` URL — must show `JobPosting` and `BreadcrumbList`
- **Schema Markup Validator**: <https://validator.schema.org>
  Validates against the spec without Google-specific gating

---

## 2. Refreshing the sitemap

The sitemap is built at deploy time by `scripts/generate-sitemap.mjs`,
which fetches active jobs from `VITE_API_BASE_URL`. Cadence options:

### Tied to deploys (default today)

Every push to `main` triggers a full rebuild + deploy via the Azure
SWA workflow. The sitemap is regenerated with whatever jobs are
active at that moment.

### Daily refresh (recommended)

If job postings change faster than your deploy cadence, schedule a
daily redeploy via a GitHub Action:

```yaml
# .github/workflows/seo-refresh.yml
on:
  schedule:
    - cron: '0 6 * * *'  # 06:00 UTC daily
jobs:
  refresh:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/github-script@v7
        with:
          script: |
            await github.rest.actions.createWorkflowDispatch({
              owner: context.repo.owner,
              repo: context.repo.repo,
              workflow_id: 'azure-static-web-apps-brave-dune-0a1e45b00.yml',
              ref: 'main',
            });
```

This fires the SWA deploy workflow at 06:00 UTC every day.

### On-demand

`npm run build` rebuilds the sitemap locally for inspection — useful
when debugging which jobs are/aren't indexed.

---

## 3. Indexability switches

### Production indexing (default: ON)

Production deploys serve `Allow: /` in robots.txt and a full sitemap.
Search engines crawl everything that isn't auth-gated.

### Staging deploys (default: OFF for the BE robots)

The BE handler honors `APP_ALLOW_INDEXING=false` — set this on
staging deployments so a preview never accidentally outranks production
in SERPs.

```bash
# Azure Container Apps env var on staging
APP_ALLOW_INDEXING=false
```

The FE static `public/robots.txt` does NOT have an automatic kill switch;
if your staging domain points at the same FE bundle, override it via:

```bash
# Add to public/robots.txt before deploying to staging
# (and remember to revert before a prod-tagged deploy)
User-agent: *
Disallow: /
```

Long-term fix: replace the static FE robots.txt with a small Azure Function
that serves env-aware content. Tracked in `Issue: SEO env-aware robots`.

---

## 4. Adding a new public route

When you add a new public route, take 5 minutes to wire SEO:

1. Add `<SEO title="..." description="..." canonical="/your-path" />`
   at the top of the page component (see `Landing.jsx`, `Explore.jsx`)
2. Add the route's URL to `STATIC_URLS` in `scripts/generate-sitemap.mjs`
3. If the page is content-rich (a category, a guide), add a JSON-LD
   schema (e.g. `WebPage`, `Article`, `Collection`) via `<SEO jsonLd={[...]} />`
4. If the route is auth-gated or has duplicate content, set `noindex`

---

## 5. Adding a new structured-data schema

`src/lib/jobSchema.js` is the reference pattern: a pure function that
returns the schema object, returning `null` when required fields are
missing. The function is unit-tested in `jobSchema.test.js`.

Mirror this for new schemas:

- `src/lib/orgSchema.js` for company pages (when /companies/:slug ships)
- `src/lib/articleSchema.js` for blog posts (when /blog ships)

The BE has matching helpers in `api/handlers/seo_render_handlers.go`
(`BuildJobPostingJSONLD` etc.) — keep both in sync. The tests catch
client/server divergence by asserting the same fields.

---

## 6. Monitoring

### Lighthouse CI

`.github/workflows/lighthouse.yml` runs on every PR and warns when
performance / SEO scores drop. Thresholds in `.lighthouserc.json`:

- Performance: ≥ 0.85 (warn)
- Accessibility: ≥ 0.90 (error — blocks merge)
- Best Practices: ≥ 0.90 (warn)
- SEO: ≥ 0.95 (error — blocks merge)

To investigate a regression: open the Lighthouse CI temporary report
URL printed in the job logs.

### Real-user metrics

PostHog captures `$pageview` and Web Vitals via `lib/analytics.js`.
Build a "SEO funnel" insight in PostHog with these events:

- `landing_viewed` (referrer, utm_source) → measure organic traffic
- `apply_started` from organic → measure SERP intent
- `$pageleave` on `/jobs/:id` from organic → measure bounce on entry pages

### Schema validation in CI

Not yet wired. Plan: a vitest test that imports `buildJobPostingSchema`
+ a real job fixture, marshals to JSON, runs it through `schema-dts` or
similar to assert structural correctness. Tracked in `Issue: SEO schema
type-check in CI`.

---

## 7. Troubleshooting

### "Adzzat doesn't show in Google Jobs box"

1. Open <https://search.google.com/test/rich-results>
2. Test `https://www.adzzat.com/jobs/{id}` — check JobPosting parses
3. Common rejections:
   - `validThrough` in the past (we default to +30 days; verify nothing's clamping)
   - Unrecognized `employmentType` (must be Schema.org enum)
   - Missing `hiringOrganization.name` (CompanyRef + Company snapshot both empty)
4. Cross-check with `/seo/jobs/{id}` directly — the BE renderer must
   emit the same JSON-LD. If FE/BE diverge, the FE source is authoritative
   and the BE helper should be updated.

### "Sitemap shows fewer jobs than expected"

The sitemap only includes:

- Active jobs (`status='active'`)
- External jobs WITH a public `sourceUrl` (else the job 404s)
- All internal jobs (`isInternal=true`)

Up to Google's per-file ceiling of 50,000.

If a job is missing: query the BE directly:
```
curl https://api.adzzat.com/api/v1/public/jobs?limit=100
```
and confirm it's there. If it isn't in the public listing, it won't
be in the sitemap.

### "OG previews show wrong content"

Social crawlers cache aggressively. After fixing meta:

- LinkedIn: <https://www.linkedin.com/post-inspector/>
- Facebook: <https://developers.facebook.com/tools/debug/>
- Twitter / X: paste URL in compose, hit edit twice to refresh card

### "Lighthouse CI is flaky"

Add `numberOfRuns: 5` to `.lighthouserc.json` and let it median —
network jitter on GitHub runners is the most common cause.

---

## 8. What's NOT in scope (yet)

- Per-job dynamic OG image generation (Phase 4 stretch — `@vercel/og` style).
  Today every share uses the brand logo; per-job custom images can ship
  later as a marginal click-through win.
- Multilingual hreflang. Adzzat is English-only; hreflang work happens
  the day a non-English market opens.
- AMP — deprecated by Google as a ranking factor in 2021; no value to add.
- News article markup — we don't publish a news feed; not applicable.

---

## Appendix: file index

```
Aggregator-FE/
├── index.html                                  # Static shell, Org + WebSite JSON-LD
├── public/robots.txt                           # Canonical robots
├── public/site.webmanifest                     # PWA manifest
├── scripts/generate-sitemap.mjs                # Build-time sitemap generator
├── src/components/SEO.jsx                      # Per-route meta + JSON-LD
├── src/lib/seo.js                              # Site constants + helpers
├── src/lib/jobSchema.js                        # JobPosting + Breadcrumb builders
├── .lighthouserc.json                          # Lighthouse CI thresholds
└── .github/workflows/lighthouse.yml            # Lighthouse PR check

Aggregator-BE/
├── api/handlers/seo_handlers.go                # /robots.txt + /sitemap.xml
├── api/handlers/seo_render_handlers.go         # /seo/jobs/:id renderer
└── api/handlers/share_handlers.go              # /share/jobs/:id (with JSON-LD)
```
