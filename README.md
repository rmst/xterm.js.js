# xterm.js.js

A pure-JavaScript prebuild of [xterm.js](https://github.com/xtermjs/xterm.js), covering `@xterm/xterm`, `@xterm/addon-fit`, and `@xterm/addon-web-links`.

Upstream xterm.js source uses TypeScript features that a minimal loader or bundler can't handle out of the box:

- `experimentalDecorators` for DI (`@IBufferService private readonly _svc: IBufferService`)
- TypeScript runtime `namespace` blocks
- `compilerOptions.paths` aliases (`browser/*`, `common/*`, `headless/*`)

This repo commits the `esbuild`-produced per-file JavaScript output so consumers can use xterm.js without any of those transforms at install time. Only `git` is needed to pull the built files in.

## Layout

```
src/                       mirrors upstream/src/ as .js
├── browser/
├── common/
└── headless/
addons/
├── addon-fit/             FitAddon.js
└── addon-web-links/       WebLinksAddon.js, WebLinkProvider.js
css/xterm.css
typings/
├── xterm.d.ts
└── addons/
    ├── addon-fit/addon-fit.d.ts
    └── addon-web-links/addon-web-links.d.ts
```

Each `.ts` file upstream maps one-to-one to a `.js` file here at a stable, predictable path. Addons drop their inner `/src/` so the addon entry points read as `addons/<name>/<File>.js`. Readable, diffable, breakpointable.

## Rebuilding

Prerequisites on PATH: `git`, `esbuild`, `node`.

```sh
./build.sh
```

The script shallow-clones upstream at the commit in `upstream-pin` (into gitignored `_upstream/`), runs per-file `esbuild` with `--tsconfig` pointed at the appropriate upstream tsconfig (so `experimentalDecorators` emit and tsconfig `paths` are read correctly), then post-processes the output with `rewrite-imports.js` to turn `paths`-based bare specifiers into relative imports.

To bump the upstream version, edit `upstream-pin` with the new commit hash and re-run `./build.sh`.

## Consuming

### As `@xterm/xterm`

The default export maps to `Terminal`:

```js
import { Terminal } from "@xterm/xterm"
```

Point your `package.json` dependency (or a `dependencies.js` install script) at `git+https://github.com/rmst/xterm.js.js` at a pinned commit.

### As `@xterm/addon-fit` / `@xterm/addon-web-links`

Install the same repo into a sibling `node_modules/@xterm/addon-fit` (or `addon-web-links`) directory, then rewrite the top-level `package.json`'s `name` and `exports`:

```json
{
	"name": "@xterm/addon-fit",
	"type": "module",
	"exports": { ".": "./addons/addon-fit/FitAddon.js" }
}
```

For web-links: `"./addons/addon-web-links/WebLinksAddon.js"`.

## License

MIT, matching upstream xterm.js. See `LICENSE`.
