# Commands

The CLI has six commands and these options.

## Commands

| Command | What it does |
|---|---|
| `init` | Writes a starter config to the current folder. |
| `build` | Bundles the site into dist/. |
| `serve` | Runs a local server with live reload. |
| `deploy` | Uploads dist/ to the configured host. |
| `lint` | Checks Markdown and front matter. |
| `clean` | Deletes dist/ and the cache. |

## Options

| Option | What it does |
|---|---|
| `--config` | Path to the config file. Default: site.toml. |
| `--out` | Output folder. Default: dist/. |
| `--port` | Port for serve. Default: 4000. |
| `--host` | Host for serve. Default: localhost. |
| `--drafts` | Include pages marked draft. |
| `--future` | Include pages dated in the future. |
| `--base-url` | URL the site is served from. |
| `--minify` | Minify HTML, CSS and JS. |
| `--no-cache` | Skip the build cache. |
| `--verbose` | Print each file as it is written. |
| `--quiet` | Print errors only. |
| `--watch` | Rebuild when files change. |
| `--open` | Open the browser after serve starts. |
| `--profile` | Print build timings per stage. |
| `--env` | Name of the environment block to use. |
| `--limit` | Build only the first N pages. |
| `--strict` | Fail on broken links. |
| `--theme` | Theme folder to use. |
| `--lang` | Default language code. |
