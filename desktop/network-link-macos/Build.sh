#!/bin/bash
# Build and validate a local bundle only. Installation is an explicit IT action.
set -euo pipefail
export PATH=/usr/bin:/bin:/usr/sbin:/sbin
cd "$(dirname "$0")"
if [[ $# -eq 0 || "$(uname -s)" != Darwin || "$EUID" -eq 0 ]]; then
    echo "On a Mac, run as a normal user: bash Build.sh '\\\\server\\Share' [more approved UNC roots]" >&2
    exit 2
fi
name="MOSH Network Link.app"
if [[ -e "$name" || -L "$name" ]]; then
    echo "Use a clean source folder. No existing app was replaced." >&2
    exit 1
fi
swiftc="$(xcrun --sdk macosx --find swiftc)"
export SDKROOT="$(xcrun --sdk macosx --show-sdk-path)"
build="$(mktemp -d .mosh-build.XXXXXXXX)"
trap 'rm -rf -- "$build"' EXIT
options=(-O -swift-version 5 -target "$(uname -m)-apple-macosx12.0" -module-cache-path "$PWD/$build/cache")
app="$build/$name"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
plutil -lint Info.plist
cp Info.plist "$app/Contents/Info.plist"
"$swiftc" "${options[@]}" NetworkPath.swift NetworkFiles.swift PathTests.swift FileTests.swift Check.swift -o "$build/check"
"$build/check" "$@" > "$app/Contents/Resources/AllowedRoots.txt"
echo "Network path and file tests passed."
"$swiftc" "${options[@]}" NetworkPath.swift NetworkFiles.swift MacLink.swift -o "$app/Contents/MacOS/MOSHNetworkLink"
codesign --sign - --timestamp=none --options runtime "$app"
codesign --verify --strict "$app"
mv "$app" "$name"
echo "Built $name for $(uname -m). IT must install it in Applications and open it once."
