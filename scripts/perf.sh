#!/usr/bin/env bash
# Performans ölçüsü (emülatörle): giriş ekranı için Lighthouse (mobil), önbellekli kitaplık için LCP.
# Kullanım: npx firebase emulators:exec --only auth,firestore,storage --project demo-kitapligim "bash scripts/perf.sh"
set -e
export PUBLIC_USE_EMULATORS=true
npm run build > /dev/null
npm run preview -- --port 4173 --strictPort > /dev/null 2>&1 &
PREVIEW=$!
trap 'kill $PREVIEW 2>/dev/null' EXIT
until curl -s -o /dev/null http://localhost:4173/giris; do sleep 1; done
mkdir -p docs/perf
for r in 1 2 3; do
	npx -y lighthouse@13.7.0 http://localhost:4173/giris --quiet ${LH_FLAGS:-} --chrome-flags="--headless=new" \
		--only-categories=performance,accessibility,best-practices --output=json --output-path=docs/perf/lh-giris-$r.json > /dev/null 2>docs/perf/lh-error.log || cat docs/perf/lh-error.log
	node -e "const r=require('./docs/perf/lh-giris-$r.json');console.log('giris', Object.values(r.categories).map(c=>c.id+':'+Math.round(c.score*100)).join(' '), 'LCP', Math.round(r.audits['largest-contentful-paint'].numericValue), 'TBT', Math.round(r.audits['total-blocking-time'].numericValue), 'CLS', r.audits['cumulative-layout-shift'].numericValue)"
done
PERF=1 npx playwright test perf-library --project=mobile --reporter=line
cat docs/perf/library-cached.json
