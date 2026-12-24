A='https://ec.europa.eu/geographical-indications-register/eambrosia-public-api/api/v1/attachments/'
R=[]
def r(i,t,d,u,s): R.append((i,t,d,u if u.startswith('http') else A+u,[x.strip() for x in s.strip().split('\n')]))
VN='''Village name on the label: at least Kabinett must weight; sold from December 15 of the harvest year
Vineyard name on the label: at least Kabinett must weight; sold from March 1 of the next year'''
BL='https://www.ble.de/SharedDocs/Downloads/DE/Ernaehrung-Lebensmittel/EU-Qualitaetskennzeichen/Wein/Antraege/Bestimmte_Anbaugebiete/01_Produktspezifiaktion_Anbaugebiete/Produktspezifikation_'
def g(i,n,v,d,s): r(i,'ble/'+n+'.txt',d,BL+n+'.pdf?__blob=publicationFile&v='+str(v),s)
EN='Enrichment: Qualitätswein only, never Prädikatswein\n'
g(233,'Mosel',3,'September 2025','''Yield: 125 hL/ha
Riesling must weight: Qualitätswein 55° Oechsle; Kabinett 73°; Spätlese 80°; Auslese 88°
Sweet: Beerenauslese and Eiswein 110° Oechsle; Trockenbeerenauslese 150°
Enrichment: Qualitätswein only, never Prädikatswein
Vineyard wines: at least 85% Riesling and Spätburgunder; on the Obermosel and Moseltor, Chardonnay, Grauburgunder, Weissburgunder, and Spätburgunder; no rosé
'''+VN)
HE='''Yield: 100 hL/ha
White must weight: Qualitätswein 57° Oechsle; Kabinett 75°; Spätlese 85°; Riesling Auslese 95°
Red must weight: Spätburgunder Qualitätswein 66° Oechsle; Kabinett 80°; Spätlese 90°; Auslese 105°
Sweet: Beerenauslese and Eiswein 125° Oechsle; Trockenbeerenauslese 150°
'''+EN+VN
g(245,'Rheingau',1,'December 2011',HE)
g(287,'Hessisch',1,'December 2011',HE)
g(255,'Rheinhessen',8,'August 2026','''Yield: 105 hL/ha
Riesling must weight: Qualitätswein 60° Oechsle; Kabinett 73°; Spätlese 85°; Auslese 92°
Sweet: Beerenauslese and Eiswein 120° Oechsle; Trockenbeerenauslese 150°
'''+EN+'''Vineyard wines: at least 85% Riesling, Grauburgunder, Weissburgunder, Chardonnay, and Spätburgunder; any grape for the sweetest styles
'''+VN+'''
NEW:Silvaner is no longer on the list of grapes for single-vineyard wines.''')
g(264,'Pfalz',2,'November 2025','''Yield: 105 hL/ha
Riesling must weight: Qualitätswein 60° Oechsle; Kabinett 73°; Spätlese 85°; Auslese 92°
Other grapes: Spätlese 90° Oechsle; Auslese 100°
Sweet: Beerenauslese and Eiswein 120° Oechsle; Trockenbeerenauslese 150°
'''+EN+'''Vineyard wines: at least 85% Riesling, Weissburgunder, Grauburgunder, Chardonnay, Traminer, Spätburgunder, and Dornfelder
'''+VN)
g(272,'Nahe',2,'November 2025','''Yield: 105 hL/ha
Riesling must weight: Qualitätswein 57° Oechsle; Kabinett 73°; Spätlese 78°; Auslese 85°
Silvaner and Müller-Thurgau: Spätlese 82° Oechsle; Auslese 92°
Sweet: Beerenauslese and Eiswein 120° Oechsle; Trockenbeerenauslese 150°
'''+EN+'''Vineyard wines: at least 85% Riesling, Silvaner, Weissburgunder, Grauburgunder, Chardonnay, Sauvignon Blanc, and Spätburgunder
'''+VN)
g(275,'Baden',8,'December 2026','''Yield: 90 hL/ha
Riesling must weight: Qualitätswein 63° Oechsle; Kabinett 76°; Spätlese 86°; Auslese 102°
Spätburgunder must weight: Qualitätswein 69° Oechsle; Kabinett 85°; Spätlese 95°; Auslese 105°
Sweet: Beerenauslese and Eiswein 128° Oechsle; Trockenbeerenauslese 154°
Bodensee and Tauberfranken: slightly lower, with Riesling Spätlese 85° Oechsle and Auslese 98°
Bocksbeutel: allowed in the Taubertal and in four villages near Baden-Baden
'''+VN)
g(281,'Franken',2,'July 2025','''Yield: 90 hL/ha; single vineyards 70; Erstes Gewächs 60, or 70 on slopes of 30% or more
Ripeness: Qualitätswein 8.3% potential; Bocksbeutel 9.8%; Kabinett and Erstes Gewächs 11%; Spätlese 12%; Auslese 13.8%
Kabinett: only Riesling, Rieslaner, Scheurebe, and Traminer; at most 11.5% alcohol, at least 12 g/L of sugar
Spätlese and above: only with a vineyard name, and medium sweet or sweet
Vineyard Qualitätswein: dry, from 13 grapes led by Silvaner, Riesling, and Spätburgunder
Fränkischer Satz: dry field blend of at least five grapes of one color
'''+VN+'''
NEW:Franken Kabinett can no longer be Silvaner, and Spätlese can no longer be dry.''')
g(282,'Ahr',1,'December 2011','''Yield: 100 hL/ha
Spätburgunder must weight: Qualitätswein 65° Oechsle; Kabinett 80°; Spätlese 85°; Auslese 90°
Riesling must weight: Qualitätswein 55° Oechsle; Kabinett 76°; Spätlese 80°; Auslese 88°
Sweet: Beerenauslese and Eiswein 110° Oechsle; Trockenbeerenauslese 150°
'''+EN+VN)
g(283,'Mittelrhein',3,'August 2025','''Yield: 105 hL/ha
Must weight: Riesling Qualitätswein 55° Oechsle; white Kabinett 76° and Spätlese 85°; Auslese 93°
Sweet: Beerenauslese and Eiswein 110° Oechsle; Trockenbeerenauslese 150°
Kabinett: Riesling only, with a village or vineyard name; at most 96 g/L of total alcohol, about 12.2%
Spätlese: only with a village or vineyard name; sold from March 1 of the next year
Vineyard wines: Riesling, Weissburgunder, Grauburgunder, and Spätburgunder only
'''+VN+'''
NEW:From the 2026 harvest, Kabinett must be Riesling and has an alcohol ceiling.''')
g(284,'Wuerttemberg',2,'July 2025','''Yield: 110 hL/ha; registered steep sites 150 hL/ha
Qualitätswein must weight: Riesling, Trollinger, and Lemberger 57° Oechsle; Spätburgunder and Schwarzriesling 60°
Auslese: 95° Oechsle for every grape
Sweet: Beerenauslese and Eiswein 124° Oechsle; Trockenbeerenauslese 150°
Bottling: village and vineyard names only on estate-bottled or producer-bottled wine, from the 2026 harvest
'''+VN)
g(285,'Saale_Unstrut',1,'May 2024','''Yield: 90 hL/ha
Qualitätswein: at least 7.5% potential for Riesling, Weissburgunder, Grauburgunder, Traminer, and Spätburgunder; 6.7% for others
Prädikat: Kabinett 9.8% potential; Spätlese 11.4%; Auslese 13%
Sweet: Beerenauslese and Eiswein 16.9% potential; Trockenbeerenauslese 21.5%
'''+EN+VN)
g(286,'Sachsen',5,'November 2026','''Yield: 80 hL/ha
Riesling and most whites: Qualitätswein 60° Oechsle; Kabinett 73°; Spätlese 80°; Auslese 88°
Grauburgunder, Weissburgunder, and Traminer: Qualitätswein 65° Oechsle; Kabinett 78°; Spätlese 85°; Auslese 90°
Sweet: Beerenauslese and Eiswein 110° Oechsle; Trockenbeerenauslese 150°
'''+EN+VN)
HU='https://boraszat.kormany.hu/download/b/85/53000/TOKAJ%20term%C3%A9kle%C3%ADr%C3%A1s%20%2810%20v%C3%A1ltozat%29%20kn.pdf'
H='August 1, 2025'
r(309,'hu/tokaj.txt',H,HU,'''Styles: dry and off-dry white, Late Harvest, Szamorodni, Aszú, Eszencia, Fordítás, Máslás, and sparkling
Grapes: Furmint, Hárslevelű, Sárga Muskotály, Kövérszőlő, Zéta, and Kabar only
Yield: white and sparkling 14 t/ha, or 100 hL/ha; sweet styles and Szamorodni 10 t/ha, or 70 hL/ha
Vineyard-named (dűlő) wines: 6 t/ha, or 42 hL/ha
Fordítás and Máslás: sweet, at least 60 g/L; six months in cask
Sparkling: bottle-fermented, at least 15 months in bottle; 24 with a vintage
Bottling: specialty wines only in the region''')
r(310,'hu/tokaj.txt',H,HU,'''Method: hand-picked botrytized berries steeped in must, fermenting must, or wine of the same vintage
Sugar: at least 120 g/L
Alcohol: at least 9%, and 19% in total counting the unfermented sugar
Yield: 10 t/ha, or 70 hL/ha; 6 t/ha with a vineyard name
Aging: at least 18 months in cask
Release: from January 1 of the third year after harvest''')
r(311,'hu/tokaj.txt',H,HU,'''Method: free-run juice from hand-picked Aszú berries, with no pressing
Sugar: at least 450 g/L
Alcohol: 1.2–8%
Yield: no more than 6 L from 100 kg of Aszú berries, and 2 t/ha of berries
Release: from January 1 of the third year after harvest''')
r(312,'hu/tokaj.txt',H,HU,'''Method: whole bunches with both botrytized and healthy berries
Sweet (édes): at least 60 g/L of sugar and 9% alcohol; six months in cask; sold from January 1 of the second year after harvest
Dry (száraz): at most 9 g/L of sugar and at least 12% alcohol; 24 months in cask; sold from January 1 of the third year after harvest
Yield: 10 t/ha, or 70 hL/ha
NEW:Sweet Szamorodni now needs 60 g/L of sugar, up from 45.''')
r(313,'hu/tokaj.txt',H,HU,'''Grapes: Furmint, Hárslevelű, Sárga Muskotály, Kövérszőlő, Zéta, and Kabar only
Yield: 14 t/ha, or 100 hL/ha; 6 t/ha, or 42 hL/ha, with a vineyard name
Alcohol: at least 9%
Sugar: no sweetening allowed''')
r(314,'hu/tokaj.txt',H,HU,'''Sugar: at least 45 g/L
Alcohol: at least 9%, and 13.6% in total counting the unfermented sugar
Yield: 10 t/ha, or 70 hL/ha
Enrichment and sweetening: not allowed
Release: from January 1 of the year after harvest''')
G='December 2011'
AG='Red aging: Réserve two years, with 12 months in oak and six in bottle; Grande Réserve four years, with 18 months in oak and 18 in bottle'
AW='White aging: Réserve one year, with six months in oak; Grande Réserve two years, with 12 months in oak'
r(315,'gr/Naoussa.txt',G,'11098','''Styles: red; dry, off-dry, or medium sweet
Grapes: 100% Xinomavro
Yield: 10,000 kg/ha, or 80 hL/ha
Alcohol: at least 11%
'''+AG)
r(316,'gr/Amynteo.txt',G,'11299','''Styles: red, rosé, and sparkling rosé
Grapes: 100% Xinomavro
Yield: 10,000 kg/ha, or 80 hL/ha
Alcohol: at least 10.5%
'''+AG)
r(319,'gr/Nemea.txt',G,'10693','''Styles: dry and medium-sweet red; fortified and sun-dried sweet
Grapes: 100% Agiorgitiko
Yield: 12,000 kg/ha, or 96 hL/ha
Alcohol: at least 11%; fortified 15–22%
'''+AG)
r(320,'gr/Mantinia.txt',G,'11314','''Styles: dry white and sparkling
Grapes: Moschofilero at least 85%, with Asproudes
Yield: 11,000 kg/ha, or 66 hL/ha
Alcohol: at least 11%
Sparkling: second fermentation in bottle or tank''')
r(321,'gr/Patra.txt gr/MavroPat.txt gr/MoschPat.txt',G,'11783','''PDO Patra: white from Roditis; 12,000 kg/ha, at least 11%
Mavrodaphne of Patras: fortified red; Mavrodaphne more than 51%, with Black Corinth; 12,000 kg/ha
Mavrodaphne aging: at least 12 months in oak; Réserve three years, Vieille Réserve five
Muscat of Patras: fortified or sun-dried sweet Muscat; 12,000 kg/ha
Fortified alcohol: 15–22%''')
r(323,'','March 31, 2022','https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=uriserv%3AOJ.C_.2022.143.01.0012.01.ENG&toc=OJ%3AC%3A2022%3A143%3ATOC','''Dry white: Assyrtiko at least 85%, with Athiri and Aidani
Vinsanto: Assyrtiko at least 51%
Yield: 6,500 kg/ha, or 50 hL/ha
Alcohol: dry at least 12%; Nykteri at least 13.5% potential
Vinsanto method: grapes sun-dried 7–12 days; at least 24 months in oak
NEW:Dry wines now need 85% Assyrtiko, not 75%, and the yield limit is 50 hL/ha, not 60.''')
r(324,'gr/Paros.txt gr/MalvParos.txt',G,'11101','''Styles: PDO Paros, dry white and red; PDO Malvasia Paros, sweet from sun-dried grapes
White: Monemvasia
Red: Mandilaria, with Monemvasia
Yield: white 10,000 kg/ha, red 11,000 kg/ha
Alcohol: white at least 11%, red 11.5%
Malvasia Paros: Monemvasia at least 85%, with Assyrtiko
Vineyard: no irrigation''')
r(326,'gr/Samos.txt',G,'16146','''Style: sweet white
Grapes: 100% Muscat Blanc à Petits Grains
Yield: 10,000 kg/ha; Grand Cru 5,300 kg/ha
Vin doux: fortified before fermentation starts
Vin doux naturel: fortified during fermentation
Vin naturellement doux: sun-dried grapes, unfortified, at least 12%''')
r(327,'gr/Limnos.txt gr/MoschLimnou.txt',G,'11563','''PDO Limnos: dry, off-dry, and medium-sweet white from Muscat of Alexandria; dry red from Limnio; sweet from sun-dried grapes
PDO Muscat of Limnos: sweet Muscat, fortified or sun-dried
Yield: white 12,000 kg/ha, red 10,000 kg/ha
Alcohol: white at least 11%, red 12%
Fortified alcohol: 15–22%
Vineyard: no irrigation''')
r(328,'gr/Peza.txt gr/Arhanes.txt gr/Sitia.txt gr/Candia.txt',G,'11095','''Peza: white from Vilana; red from Kotsifali and Mandilaria; 10,000 kg/ha
Archanes: red from Kotsifali and Mandilaria; 10,000 kg/ha, at least 11%
Sitia: white from Vilana and Thrapsathiri; red from Liatiko and Mandilaria, dry or sweet; 12,000 kg/ha
Chandakas-Candia: dry white at least 11.5%, dry red at least 12.5%; 10,000 kg/ha
'''+AG)
UK='https://assets.publishing.service.gov.uk/media/5fd361f48fa8f54d6545da82/pfn-english-wine-pdo.pdf'
r(940,'uk/en.txt uk/ensp.txt','December 2011','11845','''Still: more than 80 grape varieties, all grown in England
Sparkling: Chardonnay, Pinot Noir, Pinot Noir Précoce, Meunier, Pinot Blanc, and Pinot Gris only; second fermentation in bottle
Yield: 80 hL/ha
Ripeness: still at least 6% potential
Alcohol: still at least 8.5%, or 9% if enriched; sparkling 10%
Enrichment: up to 3%, or 3.5% in exceptional years
Approval: every wine is analyzed and tasted''')
r(941,'uk/sussex.txt','June 2022','https://assets.publishing.service.gov.uk/media/64198e2ce90e0769f47f4755/Product_specification_for_Sussex_final_1.pdf','''Styles: sparkling (white, rosé, and red) and still
Sparkling grapes: Chardonnay, Pinot Noir, Meunier, Pinot Noir Précoce, Pinot Blanc, Pinot Gris, Arbanne, and Petit Meslier
Yield: 12 t/ha, or 14 t/ha in exceptional years; 80 hL/ha for sparkling
Ripeness: at least 8% potential
Alcohol: sparkling at least 11%, still 10%
Aging: sparkling at least 15 months in bottle, 12 of them on lees
Harvest: by hand for sparkling, which is pressed as whole bunches''')
r(944,'uk/welsh.txt','December 2011','10598','''Still: a long list of varieties, all grown in Wales
Sparkling: Chardonnay, Pinot Noir, Pinot Noir Précoce, Meunier, Pinot Blanc, and Pinot Gris only
Yield: 80 hL/ha
Alcohol: still at least 8.5%, or 9% if enriched; sparkling 10%
Approval: every wine is analyzed and tasted''')
