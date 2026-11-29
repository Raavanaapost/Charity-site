#!/bin/sh
# Runs on Netlify at publish time. On the PractySync site it puts the PractySync page in place,
# so link previews, the tab title and the phone icon are PractySync from the first byte.
# On every other site it does nothing.
if [ "$SITE_NAME" = "practysync" ]; then
  cp index-ps.html index.html
  echo "PractySync page in place"
fi
exit 0
