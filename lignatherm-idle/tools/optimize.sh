#!/bin/sh
# usage: tools/optimize.sh <raw gltf> <out glb> <texsize>   (benötigt: npm i @gltf-transform/cli sharp in /tmp/gt)
GT=${GT:-/tmp/gt/node_modules/.bin/gltf-transform}
T=$(mktemp -d)
$GT copy "$1" $T/a.glb >/dev/null && $GT dedup $T/a.glb $T/b.glb >/dev/null && $GT prune $T/b.glb $T/c.glb >/dev/null && \
$GT resize $T/c.glb "$2" --width "$3" --height "$3" >/dev/null
rm -rf $T
