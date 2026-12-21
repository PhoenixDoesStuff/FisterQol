#!/bin/sh
# Publishes the current FisterQoL as a GitHub Release with both versions attached:
#   browser: FisterQoL.user.js and its runtime bundle from dist/
#   Steam:   the launcher (Windows + Linux) from the newest full release of PhoenixDoesStuff/fister-plugin-manager
#
#   sh tools/release.sh             uses the @version in FisterQoL.user.js, tag v<version>
#
# Order for a new version: build and push it (node tools/build-bundle.js <ver>, commit, push), publish a Steam
# launcher release that carries it (sh steam/release.sh <ver> in fister-plugin-manager), then run this.
# It stops if the Steam launcher carries a different FisterQoL version, so the two never disagree.
# Needs the GitHub CLI (gh) signed in with push access to PhoenixDoesStuff/FisterQol.
set -e
cd "$(dirname "$0")/.."
REPO=PhoenixDoesStuff/FisterQol
STEAM=PhoenixDoesStuff/fister-plugin-manager
VERSION=$(sed -n 's#^// @version[[:space:]]*\([0-9.]*\).*#\1#p' FisterQoL.user.js | head -1)
[ -n "$VERSION" ] || { echo "No @version in FisterQoL.user.js"; exit 1; }
TAG="v$VERSION"
if gh release view "$TAG" -R "$REPO" >/dev/null 2>&1; then echo "$TAG already exists"; exit 1; fi
BUNDLE=$(sed -n 's#.*/dist/\(fisterqol-bundle-[^"]*\.json\)".*#\1#p' FisterQoL.user.js | head -1)
[ -f "dist/$BUNDLE" ] || { echo "dist/$BUNDLE is missing: run node tools/build-bundle.js $VERSION"; exit 1; }
if [ -n "$(git status --porcelain -- FisterQoL.user.js dist)" ] || [ "$(git rev-parse HEAD)" != "$(git rev-parse '@{u}' 2>/dev/null)" ]; then
  echo "Commit and push FisterQoL.user.js and dist/ first, so players and this release get the same files."; exit 1; fi

TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
STEAM_TAG=$(gh release view -R "$STEAM" --json tagName --jq .tagName)
gh release download "$STEAM_TAG" -R "$STEAM" -D "$TMP" -p FisterPluginManager-Steam.exe -p fister-plugin-manager-steam-linux -p FisterQoL.user.js
STEAM_QOL=$(sed -n 's#^// @version[[:space:]]*\([0-9.]*\).*#\1#p' "$TMP/FisterQoL.user.js" | head -1)
if [ "$STEAM_QOL" != "$VERSION" ]; then
  echo "The newest Steam launcher ($STEAM_TAG) carries FisterQoL $STEAM_QOL, not $VERSION."
  echo "Publish a launcher with it first: sh steam/release.sh <launcher version> in fister-plugin-manager."; exit 1; fi

gh release create "$TAG" -R "$REPO" --target "$(git rev-parse HEAD)" --title "FisterQoL $VERSION" --notes "FisterQoL $VERSION for both versions of Fister.

**Browser (fister.fun):** install [Tampermonkey](https://www.tampermonkey.net/), then open **FisterQoL.user.js** below and click Install. Tampermonkey keeps it updated by itself.

**Steam:** download **FisterPluginManager-Steam.exe** below (Linux: **fister-plugin-manager-steam-linux**) and run it. It installs FisterQoL $VERSION with the Plugin Manager and keeps both updated on every start. Launchers already set up in Steam update by themselves; no download needed. (Steam launcher $STEAM_TAG.)

The \`fisterqol-bundle-…json\` file is the runtime the browser script downloads by itself; you don't need to download it." \
  FisterQoL.user.js "dist/$BUNDLE" "$TMP/FisterPluginManager-Steam.exe" "$TMP/fister-plugin-manager-steam-linux"
echo "Published $TAG"
