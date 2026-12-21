#!/bin/sh
# Regenerate the docs logo and platform icons after changing the app favicon.
set -eu
cd "$(dirname "$0")/.."
public=packages/web/public
cp "$public/euro-lock.svg" website/static/img/euro-lock.svg
render_icon() {
    # Give OS masks a full-bleed background and a little extra safe space.
    size=$1
    inset=$((size * 94 / 100))
    rsvg-convert --background-color '#113f32' -w "$inset" -h "$inset" \
        --page-width "$size" --page-height "$size" \
        --left "$(((size - inset) / 2))" --top "$(((size - inset) / 2))" \
        -o "$public/$2" "$public/euro-lock.svg"
}
render_icon 180 euro-lock-180.png
render_icon 192 euro-lock-192.png
render_icon 512 euro-lock-512.png
