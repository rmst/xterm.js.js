// Post-process emitted JS to rewrite tsconfig `paths` bare specifiers to
// relative imports.  esbuild transpile-only mode (no --bundle) preserves
// import text as-written, same as tsc — consumers of plain JS expect resolved
// paths.
//
// We encode the upstream xterm.js path aliases directly (stable across recent
// versions): "common/X" → src/common/X, "browser/X" → src/browser/X,
// "headless/X" → src/headless/X.

import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs"
import { join, relative, dirname } from "node:path"

const ALIAS_ROOTS = {
	"common/": "src/common/",
	"browser/": "src/browser/",
	"headless/": "src/headless/",
}

// Static import/export specifiers: `from "X"` and bare `import "X"`.
// esbuild emits double-quoted specifiers.
const SPEC_RE = /(from\s+|import\s+)"([^"]+)"/g

const ROOTS = ["src", "addons"]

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
const files = ROOTS.flatMap(r => walk(r))
for (const file of files) {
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
