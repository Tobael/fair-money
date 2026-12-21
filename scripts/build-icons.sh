#!/bin/sh
# Regenerate the docs logo and platform icons after changing the app favicon.
set -eu
cd "$(dirname "$0")/.."
public=packages/web/public
cp "$public/favicon.svg" website/static/img/logo.svg
render_icon() {
    # Give OS masks a full-bleed background and a little extra safe space.
    size=$1
    inset=$((size * 94 / 100))
    rsvg-convert --background-color '#113f32' -w "$inset" -h "$inset" \
        --page-width "$size" --page-height "$size" \
        --left "$(((size - inset) / 2))" --top "$(((size - inset) / 2))" \
        -o "$public/$2" "$public/favicon.svg"
}
render_icon 180 apple-touch-icon.png
render_icon 192 icon-192.png
render_icon 512 icon-512.png
