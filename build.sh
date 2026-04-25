#!/bin/sh
# Build pure-JS @xterm/xterm, @xterm/addon-fit, @xterm/addon-web-links from
# upstream xterm.js TypeScript source via per-file esbuild.
#
# Prerequisites on PATH: git, esbuild, node.
#
# Output mirrors upstream's src/ tree at the repo root.  Addons drop their
# inner /src/ so consumer-facing paths read as addons/<name>/<File>.js.
# Non-TS assets (css, typings) are copied verbatim.

set -eu

REPO="https://github.com/xtermjs/xterm.js.git"
PIN=$(cat upstream-pin)

UPSTREAM="_upstream"
REPO_ROOT=$(pwd)

if [ ! -d "$UPSTREAM/.git" ]; then
	mkdir -p "$UPSTREAM"
	(cd "$UPSTREAM" && git init -q && git fetch -q --depth 1 "$REPO" "$PIN" && git checkout -q FETCH_HEAD)
else
	HEAD=$(cd "$UPSTREAM" && git rev-parse HEAD)
	if [ "$HEAD" != "$PIN" ]; then
		(cd "$UPSTREAM" && git fetch -q --depth 1 "$REPO" "$PIN" && git checkout -q FETCH_HEAD)
	fi
fi

# Clean only build outputs, not the repo's own files.
rm -rf src addons css typings

# Main library: upstream src/ tree mirrored as ./src/ at the repo root.
# tsconfig is browser/ since that's the entry point we publish; its paths
# (browser/*, common/*) cover all internal imports under src/.
MAIN_FILES=$(cd "$UPSTREAM" && find src \
	-name '*.ts' \
	! -name '*.test.ts' \
	! -name '*.integration.ts' \
	| sort)
(cd "$UPSTREAM" && esbuild $MAIN_FILES \
	--outdir="$REPO_ROOT" \
	--outbase=. \
	--format=esm \
	--target=es2021 \
	--platform=browser \
	--tsconfig=src/browser/tsconfig.json \
	--log-level=warning)

# Addons: each has its own tsconfig.  Strip the inner /src/ so the consumer
# path is addons/<name>/<File>.js, not addons/<name>/src/<File>.js.
for ADDON in addon-fit addon-web-links; do
	ADDON_DIR="$UPSTREAM/addons/$ADDON/src"
	ADDON_FILES=$(cd "$ADDON_DIR" && find . -maxdepth 1 -name '*.ts' ! -name '*.test.ts' | sort)
	(cd "$ADDON_DIR" && esbuild $ADDON_FILES \
		--outdir="$REPO_ROOT/addons/$ADDON" \
		--outbase=. \
		--format=esm \
		--target=es2021 \
		--platform=browser \
		--tsconfig="$REPO_ROOT/$UPSTREAM/addons/$ADDON/src/tsconfig.json" \
		--log-level=warning)
done

# esbuild transpile-only mode leaves tsconfig paths as-written ("common/X",
# "browser/X").  Rewrite them to relative imports so the output runs under any
# loader that doesn't itself resolve tsconfig paths.
node rewrite-imports.js

# Non-TS assets.
mkdir -p css typings/addons/addon-fit typings/addons/addon-web-links
cp "$UPSTREAM/css/xterm.css" css/
cp "$UPSTREAM/typings/xterm.d.ts" typings/
cp "$UPSTREAM/addons/addon-fit/typings/addon-fit.d.ts" typings/addons/addon-fit/
cp "$UPSTREAM/addons/addon-web-links/typings/addon-web-links.d.ts" typings/addons/addon-web-links/

echo "built: $(find src addons -name '*.js' | wc -l) .js files"
