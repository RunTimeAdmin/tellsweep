// What a folder says about a site as a whole, for the launch checks in site.mjs: is the folder a website at all,
// and does it have the pages and files a launch needs (robots.txt, a sitemap, a favicon, a 404 page, privacy and
// terms pages)? It works from file names, so it also sees what frameworks build from code: Next's app/robots.ts and
// app/not-found.tsx, a sitemap plugin in package.json, a router's catch-all route.
//
// "A website" means an index.html where sites keep one (the folder itself, public/, static/ or src/, or the same
// under client/, frontend/, web/, website/, site/ or www/), or a Next, Astro, Nuxt, Gatsby, Remix or SvelteKit
// config there. A library with HTML examples or test pages is not one, so the "missing page" checks stay quiet on it.
// Static site generators (Jekyll, Hugo, MkDocs, Eleventy, Sphinx) build their own URLs from templates, so links in
// their source are not checked against the files.

const PROJECT = ['', 'client/', 'frontend/', 'web/', 'website/', 'site/', 'www/'];
const SERVED = ['', 'public/', 'static/', 'src/'];
const FRAMEWORK = /^(?:next|astro|nuxt|remix|svelte)\.config\.[cm]?[jt]s$|^gatsby-config\.[cm]?[jt]s$/i;
const GENERATOR = /^(?:_config\.ya?ml|hugo\.(?:toml|ya?ml|json)|mkdocs\.ya?ml|\.eleventy\.[cm]?js|eleventy\.config\.[cm]?js|conf\.py|docusaurus\.config\.[cm]?[jt]s|book\.toml)$/i;
const IMAGE = /\.(?:png|jpe?g|gif|webp|avif|bmp|tiff?)$/i;
// where a site keeps images it serves, and where a repository keeps images it does not (README shots, test files)
const SERVED_IMAGE = /(?:^|\/)(?:public|static|assets?|images?|img|media|uploads|src)\//i;
const NOT_SERVED = /(?:^|\/)(?:docs?|\.github|tests?|__tests__|spec|fixtures?|__fixtures__|e2e|cypress|stories|examples?|screenshots?)\//i;
export const HEAVY_IMAGE_BYTES = 500 * 1024;

const NOT_FOUND_FILE = /(?:^|\/)(?:404|not-?found|_error|\+error|error)(?:\/index)?\.(?:html?|[cm]?[jt]sx?|vue|svelte|astro|mdx?)$|(?:^|\/)404\//i;
const FAVICON_FILE = /(?:^|\/)(?:favicon|apple-touch-icon)[\w.-]*\.(?:ico|png|svg|jpe?g|gif|webp)$|(?:^|\/)(?:src\/)?app\/(?:apple-)?icon\d*\.(?:ico|png|svg|jpe?g|[cm]?[jt]sx?)$/i;
const PRIVACY_FILE = /(?:^|[/_.-])(?:privacy|legal|datenschutz)(?:[/_.-]|$)/i;
const TERMS_FILE = /(?:^|[/_.-])(?:terms|tos|legal|conditions|agb|eula)(?:[/_.-]|$)/i;
// a router that answers every unknown path: <Route path="*">, { path: '/:pathMatch(.*)*' }, a NotFound component
const CATCH_ALL = /\bpath\s*[:=]\s*\{?\s*["'`](?:\/?\*|\/?\*\*|\/:pathMatch\(\.\*\)\*?|\/:catchAll\(\.\*\))["'`]|\b(?:NotFound|PageNotFound|NotFoundPage|Error404|FourOhFour)\b/;
// markup that collects personal data, and tracking that does: either one wants a privacy policy
const PERSONAL_FIELD = /<input\b[^>]*\stype\s*=\s*["'{]?\s*["'`]?(?:email|password|tel)\b|<(?:input|textarea)\b[^>]*\sname\s*=\s*["'{]?\s*["'`]?(?:e-?mail|phone|tel|mobile|full_?name|first_?name|last_?name|address)\b/i;
const PASSWORD_FIELD = /<input\b[^>]*\stype\s*=\s*["'{]?\s*["'`]?password\b[^>]*>?/gi;
// a password-type field for an API key or token is a settings box, not an account; an admin login is the owner's
const NOT_ACCOUNT = /api|key|token|secret|webhook/i, ADMIN_FILE = /admin/i;
const TRACKER = /googletagmanager\.com|google-analytics\.com|\bgtag\(|plausible\.io|cdn\.segment\.com|static\.hotjar\.com|clarity\.ms|connect\.facebook\.net|usefathom\.com|cloud\.umami\.is|posthog/i;
const TRACKER_DEP = /^(?:posthog-js|mixpanel-browser|@vercel\/analytics|react-ga4?|@segment\/analytics-next|@amplitude\/analytics-browser|@next\/third-parties|react-gtm-module|@hotjar\/browser|@microsoft\/clarity)$/;
const ACCOUNT_DEP = /^(?:stripe|@stripe\/[\w-]+|@paddle\/[\w-]+|@lemonsqueezy\/[\w-]+|next-auth|@auth\/[\w-]+|@clerk\/[\w-]+|@kinde-oss\/[\w-]+|lucia|better-auth|@supabase\/auth-helpers-[\w-]+)$/;
// sign-in and sign-up in code, for the services that also do other things (Firebase and Supabase store data too)
const ACCOUNT_CODE = /\.auth\.sign(?:Up|InWith\w*)\(|\bcreateUserWithEmailAndPassword\(|\bsignInWithEmailAndPassword\(|\bsignInWithPopup\(|from\s+["']firebase\/auth["']|<(?:SignIn|SignUp)\b|\bClerkProvider\b|redirectToCheckout\(|checkout\.sessions\.create\(/;
// a tracking snippet still holding the template's placeholder ID (UA-XXXXX-Y) is not tracking anyone yet
const TRACKER_PLACEHOLDER = /\b(?:UA-X{3,}|G-X{4,}|GTM-X{4,})/i;
// a router, so the site has more than one address and a mistyped one needs a 404 page
const ROUTER_DEP = /^(?:react-router(?:-dom)?|vue-router|@tanstack\/react-router|wouter|@reach\/router|svelte-routing|svelte-spa-router|preact-router|@angular\/router|@solidjs\/router)$/;
const SITEMAP_DEP = /sitemap/i, ROBOTS_DEP = /robots/i;
// a server answers addresses the files do not hold: a Node server package, or server code in another language
const SERVER_DEP = /^(?:express|fastify|koa|hono|@hapi\/hapi|@nestjs\/core|restify|polka|@adonisjs\/core)$/;
const SERVER_FILE = /\.(?:py|go|rb|php|java|kt|cs|rs|ex)$/i;
const MARKUP = /\.(?:html?|[cm]?[jt]sx|vue|svelte|astro)$/i;

const deps = (text) => {
  try { const p = JSON.parse(text); return Object.keys({ ...p.dependencies, ...p.devDependencies }); } catch { return []; }
};

/* tree: every file in the folder as { path, size, tracked }; read(path) gives a file's text, or null.
   Returns null when the folder is not a website. */
export function siteRoot(tree, read) {
  const paths = new Set(tree.map((t) => t.path)), lower = new Map(tree.map((t) => [t.path.toLowerCase(), t.path]));
  const find = (p) => lower.get(p.toLowerCase());
  const projects = PROJECT.filter((p) => !p || tree.some((t) => t.path.startsWith(p)));
  const webRoots = [];
  let framework = false;
  for (const p of projects) {
    for (const s of SERVED) if (find(`${p}${s}index.html`) || find(`${p}${s}index.htm`)) webRoots.push(`${p}${s}`);
    if (tree.some((t) => t.path.startsWith(p) && !t.path.slice(p.length).includes('/') && FRAMEWORK.test(t.path.slice(p.length)))) {
      if (!find(`${p}svelte.config.js`) || tree.some((t) => t.path.startsWith(`${p}src/routes/`))) framework = true;
    }
  }
  if (!webRoots.length && !framework) return null;
  const homes = [...new Set([...projects.filter((p) => webRoots.some((w) => w.startsWith(p)) || framework), ...webRoots])];
  // a project's public/ and static/ folders are served from its root, so "/logo.png" can live there
  for (const p of projects) for (const s of ['public/', 'static/']) if (tree.some((t) => t.path.startsWith(p + s)) && !webRoots.includes(p + s)) webRoots.push(p + s);

  const packages = projects.map((p) => find(`${p}package.json`)).filter(Boolean).flatMap((p) => deps(read(p) || ''));
  const at = (names) => { for (const p of projects) for (const s of SERVED) for (const n of names) { const hit = find(`${p}${s}${n}`); if (hit) return hit; } return null; };
  const robotsPath = at(['robots.txt']);
  // a site generator's config says whether it writes the sitemap and robots.txt: jekyll-sitemap writes both, Hugo
  // writes a sitemap by default and robots.txt when enableRobotsTXT is on
  const generatorText = tree.filter((t) => !t.path.includes('/') && (GENERATOR.test(t.path) || /^(?:Gemfile|config\.(?:toml|ya?ml))$/i.test(t.path))).map((t) => read(t.path) || '').join('\n');
  const hugo = tree.some((t) => /^(?:hugo\.(?:toml|ya?ml|json))$/i.test(t.path)) || (tree.some((t) => t.path === 'config.toml') && tree.some((t) => t.path.startsWith('content/')) && tree.some((t) => t.path.startsWith('layouts/') || t.path.startsWith('themes/')));
  const jekyllMap = /jekyll-sitemap/.test(generatorText);
  const pages = tree.filter((t) => /\.html?$/i.test(t.path) && homes.some((h) => t.path.startsWith(h)) && !/(?:^|\/)(?:404|error|[45]\d\d)\.html?$/i.test(t.path)
    && !NOT_SERVED.test(t.path) && !/(?:^|\/)(?:dist|build|out|node_modules|vendor)\//i.test(t.path)).length;
  const generated = (stem) => tree.some((t) => new RegExp(`(?:^|/)(?:src/)?app/${stem}\\.[cm]?[jt]sx?$|(?:^|/)src/pages/${stem}[\\w.-]*\\.xml\\.[cm]?[jt]s$|(?:^|/)src/pages/${stem}\\.txt\\.[cm]?[jt]s$|(?:^|/)server/routes/${stem}[\\w.-]*\\.[cm]?[jt]s$`, 'i').test(t.path));
  return {
    website: true,
    webRoots: [...webRoots, ...projects.filter((p) => !webRoots.includes(p))],
    server: packages.some((d) => SERVER_DEP.test(d)) || tree.some((t) => SERVER_FILE.test(t.path) && !NOT_SERVED.test(t.path)),
    notServed: NOT_SERVED,
    paths,
    dirs: new Set(tree.flatMap((t) => t.path.split('/').slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join('/')))),
    generator: tree.some((t) => !t.path.includes('/') && GENERATOR.test(t.path)) || homes.some((h) => tree.some((t) => t.path.startsWith(h) && GENERATOR.test(t.path.slice(h.length)) && !t.path.slice(h.length).includes('/'))),
    robots: robotsPath ? read(robotsPath) : null,
    robotsPath,
    robotsMade: !robotsPath && (generated('robots') || packages.some((d) => ROBOTS_DEP.test(d)) || packages.includes('next-sitemap') || jekyllMap || (hugo && /enableRobotsTXT\s*[=:]\s*true/i.test(generatorText))),
    sitemap: tree.some((t) => SERVED.some((s) => projects.some((p) => t.path.toLowerCase().startsWith(`${p}${s}sitemap`) && /\.xml$/i.test(t.path) && !t.path.slice(`${p}${s}`.length).includes('/'))))
      || generated('sitemap') || packages.some((d) => SITEMAP_DEP.test(d)) || jekyllMap || hugo,
    // more than one address: a framework with routes, a router, or two pages or more
    routes: framework || hugo || packages.some((d) => ROUTER_DEP.test(d)) || pages >= 2,
    favicon: tree.some((t) => FAVICON_FILE.test(t.path)),
    notFound: tree.some((t) => NOT_FOUND_FILE.test(t.path)),
    privacy: tree.some((t) => PRIVACY_FILE.test(t.path)),
    terms: tree.some((t) => TERMS_FILE.test(t.path)),
    trackerDep: packages.find((d) => TRACKER_DEP.test(d)) || null,
    accountDep: packages.find((d) => ACCOUNT_DEP.test(d)) || null,
    heavyImages: tree.filter((t) => t.tracked !== false && IMAGE.test(t.path) && t.size > HEAVY_IMAGE_BYTES && SERVED_IMAGE.test(t.path) && !NOT_SERVED.test(t.path)
      && homes.some((h) => t.path.startsWith(h))),
  };
}

/* what the site's markup and code say, from the files tellsweep read: links to privacy and terms pages, a catch-all
   route, and the forms and trackers that collect personal data. Fills in the root that siteRoot made. */
export function readSiteCode(root, files) {
  for (const f of files) {
    if (!MARKUP.test(f.path) && !/\.[cm]?[jt]s$/i.test(f.path)) continue;
    if (/(?:^|\/)(?:tests?|__tests__|spec|fixtures?|stories|examples?|docs?)\//i.test(f.path) || /\.(?:test|spec|stories)\.[\w]+$/i.test(f.path)) continue;
    const t = f.text;
    if (!root.privacy && /privacy/i.test(t) && MARKUP.test(f.path)) root.privacy = true;
    if (!root.terms && /\bterms\b|\btos\b|conditions of (?:use|service)/i.test(t) && MARKUP.test(f.path)) root.terms = true;
    if (!root.notFound && CATCH_ALL.test(t)) root.notFound = true;
    if (MARKUP.test(f.path)) {
      if (!root.personal && !ADMIN_FILE.test(f.path)) { const m = PERSONAL_FIELD.exec(t); if (m && !NOT_ACCOUNT.test(m[0])) root.personal = { file: f.path, what: m[0] }; }
      if (!root.password && !ADMIN_FILE.test(f.path)) {
        const m = [...t.matchAll(PASSWORD_FIELD)].find((x) => !NOT_ACCOUNT.test(x[0]));
        if (m) root.password = { file: f.path, what: m[0] };
      }
    }
    if (!root.tracker && !TRACKER_PLACEHOLDER.test(t)) { const m = TRACKER.exec(t); if (m) root.tracker = { file: f.path, what: m[0] }; }
    if (!root.account) { const m = ACCOUNT_CODE.exec(t); if (m) root.account = { file: f.path, what: m[0] }; }
  }
  return root;
}
