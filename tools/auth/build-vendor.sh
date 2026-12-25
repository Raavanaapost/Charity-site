#!/bin/sh
# Rebuilds vendor/supabase-auth.js from the official packages (no changes to their code).
set -e
d=$(mktemp -d); cd "$d"
npm init -y >/dev/null
npm i --silent @supabase/ssr@0.12.7 @supabase/supabase-js@2.121.0 esbuild@0.24.0
echo 'export { createBrowserClient } from "@supabase/ssr";' > entry.js
npx esbuild entry.js --bundle --minify --format=iife --global-name=RaavSupabase --target=es2019 --outfile=out.js
cd - >/dev/null
{ echo "/* Official Supabase browser sign-in library: @supabase/ssr 0.12.7 + @supabase/supabase-js 2.121.0, bundled unchanged with esbuild (createBrowserClient only). Rebuild: tools/auth/build-vendor.sh */"; cat "$d/out.js"; } > vendor/supabase-auth.js
