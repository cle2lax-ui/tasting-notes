# Tests

    node tests/run-tests.js                                  # built-in sample wines
    node tests/run-tests.js ~/Downloads/Tasting_Notes_backup.json   # your real notes

Checks every tab on three screen sizes in light and dark mode (no script errors, no sideways scroll, all scripts on the
same version), the scoring rules, D3 appellation matching, the written-note grammar, the structure check, and both PDFs.
Run it before every release. Never commit a backup file: it holds personal notes.

`tools/bump.sh OLD NEW` (e.g. `tools/bump.sh 3.31 3.32`) moves every version stamp at once; `tools/d3gen.py` rebuilds
`d3data.js` from the D3 grids workbook.
