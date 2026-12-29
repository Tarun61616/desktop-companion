#!/usr/bin/env bash
set -euo pipefail

base='https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated'
for entry in 'totodile 158' 'gastly 92' 'mew 151'; do
  read -r name dex <<< "$entry"
  target="assets/pokemon/$name/idle/animation.gif"
  mkdir -p "assets/pokemon/$name/idle"
  echo "Downloading $name animated sprite..."
  curl --location --fail --silent --show-error "$base/$dex.gif" --output "$target"
  test -s "$target"
done
echo 'Sprites saved in assets/pokemon/*/idle/animation.gif'
