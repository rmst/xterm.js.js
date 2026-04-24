#!/bin/sh
# Build pure-JS @xterm/xterm, @xterm/addon-fit, @xterm/addon-web-links from
# upstream xterm.js TypeScript source via per-file esbuild.
#
# Prerequisites on PATH: git, esbuild.
#
# Output is written to dist/ and mirrors the upstream directory layout so
# `src/browser/public/Terminal.js` corresponds to the upstream .ts file at the
# same path. Non-TS assets (xterm.css, typings .d.ts) are copied verbatim.

set -eu

REPO="https://github.com/xtermjs/xterm.js.git"
PIN=$(cat upstream-pin)

UPSTREAM="_upstream"
OUT="dist"

if [ ! -d "$UPSTREAM/.git" ]; then
	mkdir -p "$UPSTREAM"
	(cd "$UPSTREAM" && git init -q && git fetch -q --depth 1 "$REPO" "$PIN" && git checkout -q FETCH_HEAD)
else
	HEAD=$(cd "$UPSTREAM" && git rev-parse HEAD)
	if [ "$HEAD" != "$PIN" ]; then
		(cd "$UPSTREAM" && git fetch -q --depth 1 "$REPO" "$PIN" && git checkout -q FETCH_HEAD)
	fi
fi

rm -rf "$OUT"
mkdir -p "$OUT"

# Enumerate every .ts under src/ and addons/{addon-fit,addon-web-links}/src/,
# excluding tests. Relative paths so the outdir mirrors the tree under $UPSTREAM.
FILES=$(cd "$UPSTREAM" && find src addons/addon-fit/src addons/addon-web-links/src \
	-name '*.ts' \
	! -name '*.test.ts' \
	! -name '*.integration.ts' \
	| sort)

# esbuild with per-file emit (no --bundle), reading the upstream tsconfig for
# paths + experimentalDecorators. --outbase=. anchors the output tree at the
# upstream repo root so single-dir passes (addons) don't collapse their path.

# Main library: src/ tree against src/browser/tsconfig.json (which declares the
# "browser/*" + "common/*" path aliases used throughout src/).
MAIN_FILES=$(cd "$UPSTREAM" && find src \
	-name '*.ts' \
	! -name '*.test.ts' \
	! -name '*.integration.ts' \
	| sort)
(cd "$UPSTREAM" && esbuild $MAIN_FILES \
	--outdir="../$OUT" \
	--outbase=. \
	--format=esm \
	--target=es2021 \
	--platform=browser \
	--tsconfig=src/browser/tsconfig.json \
	--log-level=warning)

# Addons: each has its own tsconfig with a different "browser/*" mapping that
# points back into the main src tree. Compile separately so esbuild picks up
# the right tsconfig per subtree.
for ADDON in addon-fit addon-web-links; do
	ADDON_FILES=$(cd "$UPSTREAM" && find "addons/$ADDON/src" -name '*.ts' ! -name '*.test.ts' | sort)
	(cd "$UPSTREAM" && esbuild $ADDON_FILES \
		--outdir="../$OUT" \
		--outbase=. \
		--format=esm \
		--target=es2021 \
		--platform=browser \
		--tsconfig="addons/$ADDON/src/tsconfig.json" \
		--log-level=warning)
done

# Copy non-TS assets.
mkdir -p "$OUT/css" "$OUT/typings"
cp "$UPSTREAM/css/xterm.css"          "$OUT/css/"
cp "$UPSTREAM/typings/xterm.d.ts"     "$OUT/typings/"
for ADDON in addon-fit addon-web-links; do
	mkdir -p "$OUT/addons/$ADDON/typings"
	cp "$UPSTREAM/addons/$ADDON/typings/$ADDON.d.ts" "$OUT/addons/$ADDON/typings/"
done

# esbuild transpile-only mode leaves tsconfig paths as-written ("common/X",
# "browser/X"). Rewrite them to relative imports so the output runs under any
# loader that doesn't itself resolve tsconfig paths.
node rewrite-imports.js

echo "built: $(find "$OUT" -name '*.js' | wc -l) .js files under $OUT/"
