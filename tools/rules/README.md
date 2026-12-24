# Appellation rules (branch rules-pilot, not published)
`rules.js`: RULES[row] = {d: date, u: source, r: bullets "Label: text", n: where the law is newer than the Diploma text, w: 1 for "dated" instead of "approved"}.
RULE_OF[row] = parent row, for villages, subzones and zones that follow another appellation's rules. rulesTitle() names the heading by country (AOC, DOC, DOCG, DO, DOCa, DOQ, DAC, PDO).

Done: all French AOCs (including Laudun, row 951) and all Italian DOC/DOCGs in Places, plus Rioja, Rías Baixas, and Kamptal. IGP/IGT rows have no panel.
To do: Spain, Portugal, Germany, Austria, Greece, Hungary, England and Wales.
src/: the text files (fr_rules, fr2_rules, it_rules) are the content; build.py checks every figure against the downloaded official texts and writes rules.js. frx.py finds the latest French rulebook by name (title search on the bulletin, saved in sr.json); y.py condenses the Italian ones.
Sites: www.inao.gouv.fr asks AI tools not to crawl it, so use the ministry bulletin's title search instead.

Method
- Use the approved text only, never a PNO (proposal under opposition). Read the full document; summaries drop figures.
- France: weekly bulletin, info.agriculture.gouv.fr/boagri/historique/annee-YYYY/semaine-N lists every new rulebook. The "n'est abrogé par aucun autre" line on a record is NOT reliable (Côtes du Rhône July 2024 still shows it). Sweep the weeks from each document's date to today.
- Many French rulebooks changed October to December 2026: weeks 44 (Seyssel, Saint-Pourçain, Muscat de Rivesaltes), 45 (Touraine, Bourgueil, Saint-Nicolas-de-Bourgueil, Montlouis), 46 (Bourgogne, Pessac-Léognan, Terrasses du Larzac), 50 (Champagne, Coteaux Champenois, Rosé des Riceys, Vouvray).
- Italy: masaf.gov.it IDPagina/4625 has three archives with all 411 rulebooks; IDPagina/22762 lists 2025 changes.
- Spain: mapa.gob.es, incavi.gencat.cat, agacal.xunta.gal. Austria: bmluk.gv.at. Germany and others: eAmbrosia attachments.
- Tokaj: the March 2026 EU notice is a proposal; find whether it was adopted (eur-lex reg_impl 2026/1556 to check).
- Before release: Rioja minimum alcohol changed for 2025-26 (left out).
Check: node tools/rules/check.js
