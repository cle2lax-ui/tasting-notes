# Appellation rules (branch rules-pilot, not published)
`rules.js`: RULES[row] = {d: date, u: source, r: bullets "Label: text", n: where the law is newer than the Diploma text, w: 1 for "dated" instead of "approved"}.
RULE_OF[row] = parent row, for villages, subzones and zones that follow another appellation's rules. rulesTitle() names the heading by country (AOC, DOC, DOCG, DO, DOCa, DOQ, DAC, PDO).

Done: every European PDO in Places (477 panels, 89 pages that follow a parent). IGP/IGT/VR rows, Corpinnat, and Sierra de Gredos have no panel.
Open: (1) Germany: the current rulebooks are on www.ble.de, not reachable yet; Baden, Franken, Mittelrhein, Nahe, Pfalz, Rheinhessen, Sachsen, Saale-Unstrut, and Württemberg show the last readable version, marked "amended since". Mosel and Ahr were confirmed against the state's June 2026 cellar guide; village and vineyard label rules come from the Hesse guide for the 2026 harvest. (2) Vinho de Talha (544): no official text found, no panel. (3) Tinos (325): not a PDO in the EU register, no panel. (4) Santorini: figures read from the 2022 EU single document, not machine-checked.
src/: the text files (fr_rules, fr2_rules, it_rules) are the content; build.py checks every figure against the downloaded official texts and writes rules.js. frx.py finds the latest French rulebook by name (title search on the bulletin, saved in sr.json); y.py condenses the Italian ones.
Sites: www.inao.gouv.fr asks AI tools not to crawl it, so use the ministry bulletin's title search instead.

Method
- Use the approved text only, never a PNO (proposal under opposition). Read the full document; summaries drop figures.
- France: weekly bulletin, info.agriculture.gouv.fr/boagri/historique/annee-YYYY/semaine-N lists every new rulebook. The "n'est abrogé par aucun autre" line on a record is NOT reliable (Côtes du Rhône July 2024 still shows it). Sweep the weeks from each document's date to today.
- Many French rulebooks changed October to December 2026: weeks 44 (Seyssel, Saint-Pourçain, Muscat de Rivesaltes), 45 (Touraine, Bourgueil, Saint-Nicolas-de-Bourgueil, Montlouis), 46 (Bourgogne, Pessac-Léognan, Terrasses du Larzac), 50 (Champagne, Coteaux Champenois, Rosé des Riceys, Vouvray).
- Italy: masaf.gov.it IDPagina/4625 has three archives with all 411 rulebooks; IDPagina/22762 lists 2025 changes.
- Spain: mapa.gob.es, incavi.gencat.cat, agacal.xunta.gal. Austria: bmluk.gv.at. Germany and others: eAmbrosia attachments.
- Tokaj: version 10 of the Hungarian rulebook, for harvests from August 1, 2025. The EU adopted the change in July 2026 (2026/1556).
- src/eu: eu_es, eu_pt, eu_at (text), mk_rest.py (Germany, Hungary, Greece, England and Wales); build_eu.py merges them.
- Before release: Rioja minimum alcohol changed for 2025-26 (left out).
Check: node tools/rules/check.js
