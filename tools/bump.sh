#!/bin/bash
# usage: bump.sh OLD NEW   (e.g. 3.16 3.17)
O=$1; N=$2; cd "$(dirname "$0")/.."
sed -i "s/?v=$O\"/?v=$N\"/g; s/var BUILD = 'v$O'/var BUILD = 'v$N'/; s/Tasting Notes v$O\./Tasting Notes v$N./" index.html
sed -i "s/btn-v$O'/btn-v$N'/; s/?v=$O\"/?v=$N\"/g" sw.js
sed -i "s/VERSION_LABEL = 'v$O'/VERSION_LABEL = 'v$N'/" app.js
for f in app.js app2.js dash.js lexicon.js logic.js store.js google.js; do sed -i "s/\['\([a-z0-9]*\)'\] = 'v$O';/['\1'] = 'v$N';/" $f; done
grep -c "v$O\b\|?v=$O\"" index.html sw.js app.js app2.js dash.js | grep -v ":0"
