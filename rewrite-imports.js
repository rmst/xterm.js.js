// Post-process dist/ to rewrite tsconfig `paths` bare specifiers to relative
// imports. esbuild transpile-only mode (no --bundle) preserves import text
// as-written, same as tsc. Consumers of plain JS expect resolved paths.
//
// We encode the upstream path aliases directly (they're stable across recent
// xterm.js versions): anything starting "common/" maps under dist/src/common/;
// "browser/" under dist/src/browser/; "headless/" under dist/src/headless/.

import { readFileSync, writeFileSync } from "node:fs"
import { readdirSync, statSync } from "node:fs"
import { join, relative, dirname } from "node:path"

const DIST = "dist"

// Absolute disk roots each alias prefix expands to.
const ALIAS_ROOTS = {
	"common/":   `${DIST}/src/common/`,
	"browser/":  `${DIST}/src/browser/`,
	"headless/": `${DIST}/src/headless/`,
}

// Match static import/export specifiers: `from "X"` and bare `import "X"`.
// esbuild emits double-quoted specifiers.
const SPEC_RE = /(from\s+|import\s+)"([^"]+)"/g

function walk(dir, out = []) {
	for (const name of readdirSync(dir)) {
		const p = join(dir, name)
		const s = statSync(p)
		if (s.isDirectory()) walk(p, out)
		else if (p.endsWith(".js")) out.push(p)
	}
	return out
}

function rewriteSpec(spec, fromFile) {
	for (const prefix in ALIAS_ROOTS) {
		if (!spec.startsWith(prefix)) continue
		const absTarget = ALIAS_ROOTS[prefix] + spec.slice(prefix.length) + ".js"
		const rel = relative(dirname(fromFile), absTarget)
		return rel.startsWith(".") ? rel : "./" + rel
	}
	return null
}

let rewroteFiles = 0
let rewroteSpecs = 0
for (const file of walk(DIST)) {
	const src = readFileSync(file, "utf8")
	let changed = false
	const out = src.replace(SPEC_RE, (match, kw, spec) => {
		const rel = rewriteSpec(spec, file)
		if (rel === null) return match
		changed = true
		rewroteSpecs++
		return `${kw}"${rel}"`
	})
	if (changed) {
		writeFileSync(file, out)
		rewroteFiles++
	}
}
console.log(`rewrote ${rewroteSpecs} specifiers across ${rewroteFiles} files`)
