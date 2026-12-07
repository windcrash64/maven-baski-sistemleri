#!/bin/bash
# usage: lh.sh <port> <tag>
CH="${CHROME_PATH:?set CHROME_PATH to a Chromium binary, e.g. Playwright's}"
for pair in "home:/" "product:/makineler/uv-flatbed/aj-2513-uv/"; do
  name=${pair%%:*}; path=${pair#*:}
  npx -y lighthouse "http://localhost:$1$path" --chrome-path="$CH" --chrome-flags="--headless=new" --form-factor=mobile --output=json --output-path="lh-$2-$name.json" --quiet >/dev/null 2>&1
  node -e "const r=require('./lh-$2-$name.json');const c=r.categories;console.log('$2 $name',Object.entries(c).map(([k,v])=>k+'='+Math.round(v.score*100)).join(' '),'LCP='+r.audits['largest-contentful-paint'].displayValue,'CLS='+r.audits['cumulative-layout-shift'].displayValue,'TBT='+r.audits['total-blocking-time'].displayValue); for(const [k,a] of Object.entries(r.audits)) if(a.score!==null&&a.score<0.9&&a.scoreDisplayMode!=='informative'&&a.scoreDisplayMode!=='notApplicable'&&a.scoreDisplayMode!=='manual') console.log('   low:',k,a.score,a.displayValue||'')"
done
