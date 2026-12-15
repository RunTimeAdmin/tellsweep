// tellsweep-ok-file static-serves-root: the rule names the calls it looks for
// Exposed .env or .git: a web server that serves the project folder itself as static files, so /.env, /.git/config
// and the server's own source download for anyone who asks. express.static(__dirname) or ('.'), FastAPI's
// StaticFiles(directory="."), Flask with static_folder='.', or a Dockerfile that copies the whole repository into
// nginx's or Apache's web root with no .dockerignore keeping .git and .env out. A committed .env is its own rule
// (committed-env-file); this one is about a server handing the files out.
import { NOT_APP, codeOf } from '../security.mjs';

const ROOT = String.raw`(?:__dirname|process\.cwd\(\)|['"]\.\/?['"]|path\.(?:join|resolve)\(\s*__dirname\s*\)|path\.(?:join|resolve)\(\s*__dirname\s*,\s*['"]\.{1,2}\/?['"]\s*\)|path\.(?:join|resolve)\(\s*['"]\.\/?['"]\s*\)|import\.meta\.dirname)`;
const JS_STATIC = new RegExp(String.raw`(?:express\.static|serveStatic|koaStatic|koa_static|sirv)\(\s*${ROOT}\s*[,)]`, 'g');
const PY_STATIC = /StaticFiles\(\s*directory\s*=\s*(?:["']\.\/?["']|os\.getcwd\(\)|BASE_DIR|Path\(__file__\)\.parent)\s*[,)]|static_folder\s*=\s*(?:["']\.\/?["']|os\.getcwd\(\))/g;
const WEB_ROOT = /^\s*(?:COPY|ADD)\s+(?:--(?!from=)\S+\s+)*(?!--from=)\.\/?\s+(\/usr\/share\/nginx\/html|\/var\/www(?:\/html)?|\/usr\/local\/apache2\/htdocs|\/srv\/www|\/usr\/share\/caddy)\/?\s*$/gim;

export default {
  id: 'static-serves-root',
  severity: 'P1',
  category: 'security',
  since: '0.18.0',
  what: 'A web server that serves the project folder itself (express.static(__dirname), StaticFiles(directory="."), a Dockerfile copying the whole repo into the web root without a .dockerignore), so /.env and /.git can be downloaded.',
  fix: 'Serve a dedicated folder (public/, dist/) that holds only what the browser needs. In a Dockerfile copy the build output (COPY dist/ /usr/share/nginx/html), or add .git and .env to .dockerignore. Then request /.env and /.git/config on the live site and make sure both return 404.',
  files: /\.(?:[cm]?[jt]s|py)$|(?:^|\/)(?:Dockerfile|Containerfile)[^/]*$|(?:^|\/)\.dockerignore$/i,
  dotfiles: true, // to read .dockerignore
  check(file, ctx = { files: [file] }) {
    if (NOT_APP.test(file.path) || /\.dockerignore$/i.test(file.path) || /(?:^|\/)\./.test(file.path.replace(/(?:^|\/)\.dockerignore$/, ''))) return [];
    const out = [];
    if (/(?:Dockerfile|Containerfile)[^/]*$/i.test(file.path)) {
      const dir = file.path.replace(/[^/]*$/, '');
      const ignore = (ctx.files || []).find((f) => f.path === `${dir}.dockerignore`) || (ctx.files || []).find((f) => f.path === '.dockerignore');
      const keepsOut = ignore && /^\s*\.git\b/m.test(ignore.text) && /^\s*\.env\b|^\s*\*\*?\/?\.env/m.test(ignore.text);
      // a multi-stage build copying from a builder (COPY --from=build) does not match: only the build context does
      if (!keepsOut) for (const m of file.text.matchAll(WEB_ROOT)) out.push({ at: m.index, snippet: `${m[0].trim()} with no .dockerignore for .git and .env` });
      return out;
    }
    const text = codeOf(file.path, file.text);
    for (const m of text.matchAll(/\.py$/i.test(file.path) ? PY_STATIC : JS_STATIC)) out.push({ at: m.index, snippet: m[0].trim().slice(0, 80) });
    return out;
  },
};
