#!/bin/sh
# Render header.html and social.html to PNG. Needs Google Chrome and the "6809 Chargen" font.
cd "$(dirname "$0")" || exit 1
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
shot() { "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --window-size="$2" --virtual-time-budget=2000 --screenshot="$PWD/$3" "file://$PWD/$1" >/dev/null 2>&1; }
shot header.html 1600,440 header.png
shot social.html 1280,640 social-preview.png
