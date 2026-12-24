# Appellation rules (branch rules-pilot, not published)
`rules.js`: RULES[row] = {d: date, u: source, r: bullets "Label: text", n: where the law is newer than the Diploma text, w: 1 for "dated" instead of "approved"}.
RULE_OF[row] = parent row, for villages, subzones and zones that follow another appellation's rules. rulesTitle() names the heading by country (AOC, DOC, DOCG, DO, DOCa, DOQ, DAC, PDO).

Done: 24 Rhône AOCs, Barolo, Rioja (plus its three zones), Rías Baixas, Kamptal. Laudun (AOC since November 2024) has no page yet.

Method
- Use the approved text only, never a PNO (proposal under opposition). Read the full document; summaries drop figures.
- France: weekly bulletin, info.agriculture.gouv.fr/boagri/historique/annee-YYYY/semaine-N lists every new rulebook. The "n'est abrogé par aucun autre" line on a record is NOT reliable (Côtes du Rhône July 2024 still shows it). Sweep the weeks from each document's date to today.
- Many French rulebooks changed October to December 2026: weeks 44 (Seyssel, Saint-Pourçain, Muscat de Rivesaltes), 45 (Touraine, Bourgueil, Saint-Nicolas-de-Bourgueil, Montlouis), 46 (Bourgogne, Pessac-Léognan, Terrasses du Larzac), 50 (Champagne, Coteaux Champenois, Rosé des Riceys, Vouvray).
- Italy: masaf.gov.it IDPagina/4625 has three archives with all 411 rulebooks; IDPagina/22762 lists 2025 changes.
- Spain: mapa.gob.es, incavi.gencat.cat, agacal.xunta.gal. Austria: bmluk.gv.at. Germany and others: eAmbrosia attachments.
- Tokaj: the March 2026 EU notice is a proposal; find whether it was adopted (eur-lex reg_impl 2026/1556 to check).
- Before release: sweep dates for the Rhône set, recheck every figure, confirm Barolo's 2015 text is still current, Rioja minimum alcohol changed for 2025-26 (left out).
Check: node tools/rules/check.js
