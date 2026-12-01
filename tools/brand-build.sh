#!/bin/sh
# Runs on Netlify at publish time. On the PractySync site it puts the PractySync page in place,
# so link previews, the tab title and the phone icon are PractySync from the first byte.
# On every other site it does nothing.
if [ "$SITE_NAME" = "practysync" ]; then
  cp index-ps.html index.html
  echo "PractySync page in place"
fi
# The app compares this file with the copy it started with and offers "Tap to refresh" when they differ.
echo "{\"v\":\"${COMMIT_REF:-$(date +%s)}\"}" > version.json
exit 0
