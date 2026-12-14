#!/bin/bash
set -eu
cd "$(dirname "$0")/../.."
out="$PWD/public/northworks"
tmp=$(mktemp -d)
# The generated assets are checked in. Only the artist's offline build needs Embree.
g++ -O3 -ffast-math -fopenmp tools/hall/bake.cpp ${EMBREE_FLAGS:--lembree4} -o "$tmp/bake"
node tools/hall/model.js "$tmp"
cd "$tmp"
./bake "${1:-64}"
gzip -9 -c mesh > "$out/hall.bin"
convert light.ppm -quality 94 "$out/light.webp"
convert reflections.ppm -quality 94 "$out/reflections.webp"
convert depth.ppm -colorspace gray -depth 8 "$out/sun.png"
cp layout.json "$out/"
du -h "$out/"*
echo "Intermediate files in $tmp"
