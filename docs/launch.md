# Launch readiness

A "before you launch" list goes around for sites built with AI tools: privacy policy, favicon, sitemap, no keys in
the frontend, and so on. About half of it can be checked from the files in the repository. That half is what
`--preset launch` runs:

```
npx tellsweep --preset launch
```

To hand what it finds to a coding agent, `npx tellsweep --preset launch --format fix-prompt` prints the findings as a
prompt to paste into Claude Code or Cursor ([usage.md](usage.md#handing-the-findings-to-a-coding-agent)).

The other half needs the live site or a person's judgment, and this page says which tool or check covers it
instead. tellsweep does not guess at those.

The whole-site checks (favicon, 404 page, sitemap, privacy and terms pages, heavy images) run only on a folder that is
a website: an `index.html` in the folder, `public/`, `static/` or `src/` (or the same under `client/`, `frontend/`,
`web/`, `website/`, `site/` or `www/`), or a Next, Astro, Nuxt, Gatsby, Remix or SvelteKit config. A library with
HTML examples or test pages gets none of them.

## The checklist, item by item

| Item | tellsweep | Rules |
|---|---|---|
| Privacy policy | Checked: a site that collects personal data (an email, phone, name or password field, a tracker, a sign-in or payments package) with no privacy page or link | `no-privacy-page` |
| Terms and conditions | Checked: a site with accounts or payments and no terms page or link | `no-terms-page` |
| Remove frontend secrets | Checked: live-looking keys anywhere, server-only keys with a public prefix (`VITE_`, `NEXT_PUBLIC_`), a Vite `define` or `next.config` `env` that inlines a key, Supabase's service_role key read in browser code, `.env` files in git | `secret-in-code`, `public-env-secret`, `supabase-service-role-client`, `committed-env-file` |
| Enforce HTTPS | Partly: files loaded over `http://` on a page. The redirect and HSTS live on the server: check the live site | `mixed-content` |
| Cookie consent banner | Not checked: whether you need one depends on where your visitors are and what you set. A judgment call | |
| Meta titles and descriptions | Checked | `no-title`, `title-length`, `duplicate-title`, `no-description`, `duplicate-description` |
| Social preview image | Checked: missing, or a relative path that link previews cannot fetch | `no-og-image`, `relative-og-image` |
| Favicon | Checked | `no-favicon` |
| Sitemap and robots.txt | Checked, including a robots.txt or meta tag that blocks every crawler | `robots-sitemap`, `noindex-left-on` |
| Image alt text | Checked | `img-no-alt`, `generic-alt` |
| Image compression | Checked: committed images over 500 KB that the site serves | `heavy-image` |
| Page load speed | Not checked: needs the live site. Run [Lighthouse](https://developer.chrome.com/docs/lighthouse) or PageSpeed Insights. The causes tellsweep can see: | `heavy-image`, `img-no-size`, `lazy-first-image`, `font-not-woff2`, `font-display` |
| Color contrast | Partly: text and background set in the same CSS rule. Real contrast depends on what renders behind the text: run Lighthouse or axe | `low-contrast` |
| Mobile responsiveness | Partly: the viewport tag, zoom, widths that overflow, tiny text and small targets. The layout itself needs a phone or Lighthouse | `no-viewport`, `zoom-disabled`, `vw-width`, `vh-height`, `tiny-text`, `small-target` |
| Custom 404 page | Checked: on a site with more than one address | `no-404-page` |
| Broken link fixes | Checked: links and images that point at files the folder does not have. Links to other sites need a crawler (lychee, linkinator) | `broken-link` |
| Form validation | Checked: plain HTML forms with nothing that stops an empty submission, unlabeled fields, email and phone fields typed as text | `form-no-validation`, `input-no-label`, `input-type` |
| Spam protection | Not checked: a honeypot, a captcha or server-side rate limits all work, and which one fits is a judgment call | |
| Analytics setup | Not checked: whether you want analytics is yours to decide. tellsweep does use a tracker it finds as a reason to want a privacy page | |
| Single clear CTA | Not checked: a design judgment | |

The launch preset also keeps `placeholder-image` (stock Unsplash or picsum images) and `filler-copy` (lorem ipsum),
since a launch is the last chance to catch them.

## How often AI-built sites miss these

Of the 199 repositories still online in [the AI sample](ai-sample.md), 92 are websites by the test above. With tellsweep
0.40.0 (December 2026):

| Rule | Websites with a finding |
|---|---|
| `robots-sitemap` | 84 of 92 |
| `no-404-page` | 31 |
| `no-privacy-page` | 26 |
| `no-favicon` | 20 |
| `no-terms-page` | 15 |
| `heavy-image` | 11 |
| `relative-og-image` | 4 |

`public-env-secret` fired in 3 of the 199 repositories (an Anthropic, a Groq and a Gemini key, each named
`VITE_..._API_KEY` and called from a React component). `secret-in-code`, which looks for live-looking keys
anywhere in the code, fired in 6 of the 199.

On the 21 pre-2022 human releases in [precision.md](precision.md), none of the new checks fires: none of those
repositories is a website by the test above, and `public-env-secret` has nothing to match. The website test also
took away 16 `robots-sitemap` findings there, from libraries whose HTML is examples and test pages.

`broken-link` and `form-no-validation` fired in none of the 92 AI-built websites. Most of those are React apps, whose
links and forms live in JSX that a router and a script handle, so both checks stay quiet there on purpose. They are
for plain multi-page HTML sites.
