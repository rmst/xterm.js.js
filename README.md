# xterm.js.js

A pure-JavaScript prebuild of [xterm.js](https://github.com/xtermjs/xterm.js), covering the three packages `@xterm/xterm`, `@xterm/addon-fit`, and `@xterm/addon-web-links`.

Upstream xterm.js source uses TypeScript features that a minimal loader/bundler can't handle out of the box:

- `experimentalDecorators` for DI (`@IBufferService private readonly _svc: IBufferService`)
- TypeScript runtime `namespace` blocks
- `compilerOptions.paths` aliases (`browser/*`, `common/*`)

This repo commits the `esbuild`-produced per-file JavaScript output so consumers can use xterm.js without any of those transforms at install time. Only `git` is needed to pull the built files in.

## Layout

```
dist/
├── src/                 mirrors upstream/src/ as .js
│   ├── browser/
│   ├── common/
│   └── headless/
├── addons/
│   ├── addon-fit/src/
│   └── addon-web-links/src/
├── css/xterm.css
└── typings/*.d.ts
```

Each `.ts` file in upstream maps one-to-one to a `.js` file in `dist/` at the same path. Readable, diffable, breakpointable.

## Rebuilding

Prerequisites on PATH: `git`, `esbuild`.

```sh
./build.sh
```

The script clones upstream at the commit in `upstream-pin` (shallow, into gitignored `_upstream/`) and runs per-file `esbuild` with `--tsconfig` pointed at the appropriate upstream tsconfig so `paths` rewrites and `experimentalDecorators` emit are applied correctly.

To bump the upstream version, edit `upstream-pin` with the new commit hash and re-run `./build.sh`.

## Consuming

### As `@xterm/xterm`

The default export maps to `Terminal`:

```js
import { Terminal } from "@xterm/xterm"
```

Point your package.json's dependency (or a `dependencies.js` install script) at `git+https://github.com/rmst/xterm.js.js` at a pinned commit.

### As `@xterm/addon-fit` / `@xterm/addon-web-links`

Install the same repo into a sibling `node_modules/@xterm/addon-fit` (or `addon-web-links`) directory, rewrite the top-level `package.json`'s `name` and `exports` for the addon:

```json
{
	"name": "@xterm/addon-fit",
	"type": "module",
	"exports": { ".": "./dist/addons/addon-fit/src/FitAddon.js" }
}
```

(or for web-links: `"./dist/addons/addon-web-links/src/WebLinksAddon.js"`.)

## License

MIT, matching upstream xterm.js. See `LICENSE`.
