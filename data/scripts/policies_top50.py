# Verified destination policies, part 2 (checked 2026-11-30): the most-visited destinations not
# covered by policies.py, read on each destination's official page. Writes verified/*.json, like
# policies.py; apply_destinations.py puts them into wayfar-visa.sqlite/.json.
#
# "default": None means passports the official page doesn't classify keep the dataset value
# (unverified, "Confirm with the embassy"). Only what the page states is marked verified.
#
# Not done yet (the official pages couldn't be read on 2026-11-30: blocked, moved or rendered by
# script): United Arab Emirates, Saudi Arabia, Australia, Ireland, Indonesia, Taiwan, Brazil,
# Albania, Cyprus, Tunisia, Macao, Dominican Republic, Morocco, Georgia.
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from iso import iso

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "verified")
CHECKED, DUE = "2026-11-30", "2027-02-28"
SKIPPED = set()  # names on official lists that aren't passports in the dataset (territories)


def L(s):
    out = []
    for name in (x.strip() for x in s.split(";")):
        if not name:
            continue
        try:
            out.append(iso(name))
        except KeyError:
            SKIPPED.add(name)
    return out


def save(code, pol):
    pol = {"destination": code, "last_checked": CHECKED, "next_check_due": DUE, **pol}
    json.dump(pol, open(os.path.join(OUT, code + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)


# ---------------- Türkiye
TR_URL = "https://www.mfa.gov.tr/visa-information-for-foreigners.en.mfa"
TR_EVISA = {"name": "Turkish e-Visa", "url": "https://www.evisa.gov.tr/en/"}
TR_PASS = "Passport valid at least 60 days beyond the end of your stay (6 months advised)"
TR_PERMIT = "A valid Schengen, US, UK or Irish visa or residence permit"
save("TR", {
 "source_name": "Ministry of Foreign Affairs of Türkiye — Visa information for foreigners",
 "source_url": TR_URL,
 "summary": "Visa-free for most of Europe, the Americas, the Gulf and much of Asia (90 days, mostly in any 180; Russia 60, several countries 30). e-Visa for others, for some only with a Schengen/US/UK/Irish visa or residence permit. Everyone else applies at a Turkish mission.",
 "keep_dataset": L("North Macedonia"),  # not in the list as read
 "default": {"status": "visa_required", "conditions": [TR_PASS],
             "authorization": {"name": "Turkish visa (sticker visa from a mission)", "url": TR_URL}},
 "groups": [
  {"passports": L("Andorra;Australia;Austria;Azerbaijan;Belgium;Bosnia and Herzegovina;Bulgaria;Canada;Croatia;Ecuador;Estonia;Finland;Hungary;Ireland;Kazakhstan;Kuwait;Latvia;Lithuania;Malta;Moldova;Montenegro;Netherlands;Norway;Oman;Panama;Paraguay;Peru;Poland;Portugal;Romania;Saudi Arabia;Seychelles;Slovakia;Slovenia;Spain;Sweden;United Arab Emirates;United Kingdom;United States;Uzbekistan;Albania;Kosovo;Jordan;Lebanon;Qatar;Serbia;Venezuela;Bahrain;China"),
   "rule": {"status": "visa_free", "max_stay_days": 90, "stay_rule": "90 days in any 180-day period", "conditions": [TR_PASS]}},
  {"passports": L("Argentina;Belize;Brazil;Chile;Colombia;Czech Republic;Denmark;El Salvador;France;Georgia;Germany;Greece;Guatemala;Honduras;Hong Kong;Iceland;Iran;Israel;Italy;Japan;Kyrgyzstan;Liechtenstein;Luxembourg;Malaysia;Monaco;Morocco;New Zealand;Nicaragua;South Korea;San Marino;Singapore;Switzerland;Trinidad and Tobago;Tunisia;Uruguay;Vatican;Bolivia;Ukraine"),
   "rule": {"status": "visa_free", "max_stay_days": 90, "conditions": [TR_PASS]}},
  {"passports": L("Russia"), "rule": {"status": "visa_free", "max_stay_days": 60, "conditions": [TR_PASS, "Tourism or business"]}},
  {"passports": L("Belarus;Brunei;Costa Rica;Indonesia;Macao;Mongolia;Thailand"),
   "rule": {"status": "visa_free", "max_stay_days": 30, "conditions": [TR_PASS], "notes": "Belarus: no more than 90 days a year. Indonesia: no more than 90 days in any 180."}},
  {"passports": L("Antigua and Barbuda;Armenia;Bahamas;Barbados;Dominican Republic;Timor-Leste;Fiji;Grenada;Jamaica;Maldives;Mauritius;Mexico;Namibia;Saint Lucia;Saint Vincent and the Grenadines;Suriname;Vietnam;South Africa;Taiwan"),
   "rule": {"status": "evisa", "authorization": TR_EVISA, "conditions": [TR_PASS], "stay_rule": "1 month (single entry) or 3 months (multiple entry), depending on nationality"}},
  {"passports": L("Afghanistan;Bangladesh;Bhutan;Cape Verde;Equatorial Guinea;India;Nepal;Pakistan;Palestine;Philippines;Senegal;Solomon Islands;Sri Lanka;Vanuatu;Yemen"),
   "rule": {"status": "evisa", "authorization": TR_EVISA, "max_stay_days": 30, "conditions": [TR_PERMIT + " (otherwise apply at a mission)", TR_PASS]}},
  {"passports": L("Egypt"), "rule": {"status": "evisa", "authorization": TR_EVISA, "max_stay_days": 30, "conditions": [TR_PASS],
   "notes": "Under 15 or over 45: e-Visa. Ages 15–45: e-Visa only with " + TR_PERMIT.lower() + ", flying Turkish Airlines, AJet, Pegasus, EgyptAir or Air Cairo; otherwise a visa from a mission."}},
  {"passports": L("Iraq;Algeria"), "rule": {"status": "visa_required", "conditions": [TR_PASS], "authorization": {"name": "Turkish visa or e-Visa", "url": TR_URL},
   "notes": "Under 15 or over 50: visa-free for 90 days in 180. Iraq ages 15–50 and Algeria ages 15–18 or 35–50: e-Visa with " + TR_PERMIT.lower() + ". Otherwise a visa from a mission."}},
  {"passports": L("Libya"), "rule": {"status": "visa_required", "conditions": [TR_PASS], "authorization": {"name": "Turkish visa or e-Visa", "url": TR_URL},
   "notes": "Under 16 or over 45: visa-free for 90 days in 180. Ages 16–45: e-Visa with " + TR_PERMIT.lower() + ". Otherwise a visa from a mission."}},
 ]})

# ---------------- Canada
CA_URL = "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/entry-requirements-country.html"
ETA = {"name": "Canada eTA (electronic travel authorization)", "url": "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/eta.html", "fee": "CAD 7"}
CA_STAY = "Normally up to 6 months, decided by the border officer"
save("CA", {
 "source_name": "IRCC — Find out if you need an eTA or a visa (page details 2026-11-23)",
 "source_url": CA_URL,
 "summary": "Visa-exempt nationalities need an eTA (CAD 7) to fly in, not by land or sea. 17 visa-required nationalities can use an eTA when flying if they held a Canadian visa in the last 10 years or hold a valid US non-immigrant visa. US citizens need neither. Everyone else needs a visitor visa.",
 "default": {"status": "visa_required", "authorization": {"name": "Canadian visitor visa", "url": "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/apply-visitor-visa.html"}},
 "groups": [
  {"passports": L("Andorra;Australia;Austria;Bahamas;Barbados;Belgium;United Kingdom;Brunei;Bulgaria;Chile;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Germany;Greece;Hong Kong;Hungary;Iceland;Ireland;Italy;Japan;Latvia;Liechtenstein;Lithuania;Luxembourg;Malta;Monaco;Netherlands;New Zealand;Norway;Papua New Guinea;Poland;Portugal;Qatar;South Korea;Samoa;San Marino;Singapore;Slovakia;Slovenia;Solomon Islands;Spain;Sweden;Switzerland;United Arab Emirates;Vatican"),
   "rule": {"status": "eta", "max_stay_days": 180, "stay_rule": CA_STAY, "authorization": ETA, "conditions": ["An eTA is needed only to fly to or through Canada; by car, bus, train or boat a passport is enough"]}},
  {"passports": L("Israel"), "rule": {"status": "eta", "max_stay_days": 180, "stay_rule": CA_STAY, "authorization": ETA, "conditions": ["National Israeli passport", "eTA needed only when flying"]}},
  {"passports": L("Romania"), "rule": {"status": "eta", "max_stay_days": 180, "stay_rule": CA_STAY, "authorization": ETA, "conditions": ["Electronic passport (otherwise a visitor visa)", "eTA needed only when flying"]}},
  {"passports": L("Taiwan"), "rule": {"status": "eta", "max_stay_days": 180, "stay_rule": CA_STAY, "authorization": ETA, "conditions": ["Ordinary passport that includes the personal ID number (otherwise a visitor visa)", "eTA needed only when flying"]}},
  {"passports": L("Antigua and Barbuda;Argentina;Brazil;Costa Rica;Indonesia;Malaysia;Mexico;Morocco;Panama;Philippines;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Seychelles;Thailand;Trinidad and Tobago;Uruguay"),
   "rule": {"status": "visa_required", "authorization": {"name": "Canadian visitor visa", "url": "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/apply-visitor-visa.html"},
    "exceptions": ["Flying in: an eTA instead of a visa if you held a Canadian visitor visa in the last 10 years or hold a valid US non-immigrant visa (https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/eta/eligibility/eta-x.html)"]}},
  {"passports": L("United States"), "rule": {"status": "visa_free", "max_stay_days": 180, "stay_rule": CA_STAY, "notes": "No visa or eTA needed"}},
 ]})

# ---------------- Hong Kong
HK_URL = "https://www.immd.gov.hk/eng/services/visas/visit-transit/visit-visa-entry-permit.html"
save("HK", {
 "source_name": "Hong Kong Immigration Department — Visit visa / entry permit requirements (updated Aug 2026)",
 "source_url": HK_URL,
 "summary": "British citizens 180 days; about 90 nationalities 90 days; others 30 or 14 days; Indian nationals 14 days after pre-arrival registration; nationals not listed 7 days. A named list needs a visa. Mainland China, Taiwan and Macao residents use their own permits.",
 "default": {"status": "visa_free", "max_stay_days": 7, "notes": "Nationals of countries not named on the Immigration Department's list may visit for 7 days without a visa"},
 "keep_dataset": L("China;Taiwan;Macao;Tonga;Tuvalu"),
 "groups": [
  {"passports": L("United Kingdom"), "rule": {"status": "visa_free", "max_stay_days": 180}},
  {"passports": L("Andorra;Antigua and Barbuda;Argentina;Australia;Austria;Bahamas;Barbados;Belgium;Belize;Botswana;Brazil;Brunei;Bulgaria;Canada;Chile;Colombia;Croatia;Cyprus;Czech Republic;Denmark;Dominica;Ecuador;Egypt;Estonia;Fiji;Finland;France;Germany;Greece;Grenada;Guyana;Hungary;Iceland;Ireland;Israel;Italy;Jamaica;Japan;Kenya;Kiribati;South Korea;Latvia;Liechtenstein;Lithuania;Luxembourg;Malawi;Malaysia;Maldives;Malta;Mauritius;Mexico;Monaco;Namibia;Nauru;Netherlands;New Zealand;Norway;Papua New Guinea;Poland;Portugal;Romania;San Marino;Saudi Arabia;Seychelles;Singapore;Slovakia;Slovenia;Spain;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Sweden;Switzerland;Tanzania;Trinidad and Tobago;Turkey;Uruguay;United States;Vanuatu;Venezuela;Zambia;Zimbabwe"),
   "rule": {"status": "visa_free", "max_stay_days": 90}},
  {"passports": L("Armenia;Bahrain;Belarus;Bolivia;Cape Verde;Costa Rica;Dominican Republic;El Salvador;Georgia;Guatemala;Honduras;Indonesia;Jordan;Kuwait;Morocco;Nicaragua;Oman;Panama;Paraguay;Peru;Qatar;Samoa;Solomon Islands;South Africa;Thailand;Tunisia;Uganda;United Arab Emirates"),
   "rule": {"status": "visa_free", "max_stay_days": 30}},
  {"passports": L("Algeria;Benin;Bhutan;Bosnia and Herzegovina;Burkina Faso;Chad;Comoros;Djibouti;Equatorial Guinea;Gabon;Guinea;Haiti;Kazakhstan;Lesotho;Madagascar;Mali;Marshall Islands;Mauritania;Micronesia;Mongolia;Montenegro;Mozambique;Niger;North Macedonia;Palau;Philippines;Russia;Sao Tome and Principe;Suriname;Ukraine;Vatican"),
   "rule": {"status": "visa_free", "max_stay_days": 14}},
  {"passports": L("Albania;Serbia"), "rule": {"status": "visa_free", "max_stay_days": 14, "conditions": ["Biometric passport (otherwise a visa is needed)"]}},
  {"passports": L("India"), "rule": {"status": "eta", "max_stay_days": 14, "authorization": {"name": "Pre-arrival registration for Indian nationals", "url": "https://www.immd.gov.hk/eng/services/visas/pre-arrival_registration_for_indian_nationals.html"}}},
  {"passports": L("Afghanistan;Angola;Azerbaijan;Bangladesh;Burundi;Cambodia;Cameroon;Central African Republic;DR Congo;Congo;Ivory Coast;Cuba;Eritrea;Swaziland;Ethiopia;Gambia;Ghana;Guinea-Bissau;Iran;Iraq;North Korea;Kyrgyzstan;Laos;Lebanon;Liberia;Libya;Moldova;Myanmar;Nepal;Nigeria;Pakistan;Palestine;Rwanda;Senegal;Sierra Leone;Somalia;South Sudan;Sri Lanka;Sudan;Syria;Tajikistan;Togo;Turkmenistan;Uzbekistan;Vietnam;Yemen"),
   "rule": {"status": "visa_required", "authorization": {"name": "Hong Kong visit visa", "url": HK_URL}}},
 ]})

# ---------------- South Africa
ZA_URL = "https://www.dha.gov.za/index.php/immigration-services/exempt-countries"
save("ZA", {
 "source_name": "Department of Home Affairs — Countries exempt from South African visas (issued 9 Dec 2025)",
 "source_url": ZA_URL,
 "summary": "About 70 nationalities visa-free for 90 days (some 90 days a calendar year), 23 for 30 days. Everyone else needs a visa.",
 "default": {"status": "visa_required", "authorization": {"name": "South African visitor's visa", "url": "https://www.dha.gov.za/index.php/immigration-services/types-of-visas"}},
 "groups": [
  {"passports": L("Andorra;Argentina;Australia;Austria;Belgium;Botswana;Brazil;Bulgaria;Canada;Chile;Croatia;Czech Republic;Denmark;Ecuador;Estonia;Finland;France;Germany;Greece;Hungary;Iceland;Ireland;Israel;Italy;Jamaica;Japan;Latvia;Lesotho;Liechtenstein;Lithuania;Luxembourg;Malaysia;Malta;Mauritius;Monaco;Netherlands;New Zealand;Norway;Panama;Paraguay;Portugal;Qatar;Romania;Russia;Saint Vincent and the Grenadines;San Marino;Sao Tome and Principe;Saudi Arabia;Singapore;Slovakia;Slovenia;Spain;Sweden;Switzerland;Trinidad and Tobago;Tunisia;United Arab Emirates;United Kingdom;United States;Uruguay;Venezuela;Zimbabwe"),
   "rule": {"status": "visa_free", "max_stay_days": 90}},
  {"passports": L("Angola;Ghana;Kenya;Madagascar;Namibia;Seychelles;Tanzania;Zambia"),
   "rule": {"status": "visa_free", "max_stay_days": 90, "stay_rule": "90 days per calendar year"}},
  {"passports": L("Antigua and Barbuda;Bahamas;Barbados;Belize;Benin;Bolivia;Cape Verde;Costa Rica;Cyprus;Swaziland;Gabon;Guyana;Hong Kong;Jordan;Macao;Malawi;Maldives;Mozambique;Peru;Poland;South Korea;Thailand;Turkey"),
   "rule": {"status": "visa_free", "max_stay_days": 30}},
 ]})

# ---------------- Philippines
PH_URL = "https://evisa.gov.ph/page/policy"
ETRAVEL = {"name": "Philippines eTravel", "url": "https://etravel.gov.ph/", "when": "Within 72 hours before arrival"}
PH_COND = ["Passport valid at least 6 months beyond the stay", "Return or onward ticket"]
save("PH", {
 "source_name": "Philippine eVisa portal (DFA) — visa policy: Executive Order 408 list and special entry rules",
 "source_url": PH_URL,
 "summary": "About 155 nationalities visa-free for 30 days (EO 408), Brazil and Israel 59 days, India and China 14 days with conditions, Hong Kong and Macao 14 days. Everyone else applies for a visa (eVisa for many).",
 "keep_dataset": L("Taiwan"),  # not named on the page
 "default": {"status": "visa_required", "forms": [ETRAVEL], "authorization": {"name": "Philippine visa (eVisa)", "url": "https://evisa.gov.ph/"}},
 "groups": [
  {"passports": L("Andorra;Angola;Antigua and Barbuda;Argentina;Australia;Austria;Bahamas;Bahrain;Barbados;Belgium;Belize;Benin;Bhutan;Bolivia;Botswana;Brunei;Bulgaria;Burkina Faso;Burundi;Cambodia;Cameroon;Canada;Cape Verde;Central African Republic;Chad;Chile;Colombia;Comoros;Congo;Costa Rica;Ivory Coast;Croatia;Cyprus;Czech Republic;DR Congo;Denmark;Djibouti;Dominica;Dominican Republic;Ecuador;El Salvador;Equatorial Guinea;Eritrea;Estonia;Ethiopia;Fiji;Finland;France;Gabon;Gambia;Germany;Ghana;Greece;Grenada;Guatemala;Guinea;Guinea-Bissau;Guyana;Haiti;Honduras;Hungary;Iceland;Indonesia;Ireland;Italy;Jamaica;Japan;Kazakhstan;Kenya;Kiribati;Kuwait;Kyrgyzstan;Laos;Latvia;Lesotho;Liberia;Liechtenstein;Lithuania;Luxembourg;Madagascar;Malawi;Malaysia;Maldives;Mali;Malta;Marshall Islands;Mauritania;Mauritius;Mexico;Micronesia;Monaco;Mongolia;Morocco;Mozambique;Myanmar;Namibia;Nepal;Netherlands;New Zealand;Nicaragua;Niger;Norway;Oman;Palau;Panama;Papua New Guinea;Paraguay;Peru;Poland;Portugal;Qatar;South Korea;Romania;Russia;Rwanda;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;San Marino;Sao Tome and Principe;Saudi Arabia;Senegal;Seychelles;Singapore;Slovakia;Slovenia;Solomon Islands;South Africa;Spain;Suriname;Swaziland;Sweden;Switzerland;Tajikistan;Thailand;Togo;Trinidad and Tobago;Tunisia;Turkey;Turkmenistan;Tuvalu;Uganda;United Arab Emirates;United Kingdom;Tanzania;United States;Uruguay;Uzbekistan;Vanuatu;Vatican;Venezuela;Vietnam;Zambia;Zimbabwe"),
   "rule": {"status": "visa_free", "max_stay_days": 30, "conditions": PH_COND, "forms": [ETRAVEL]}},
  {"passports": L("Brazil;Israel"), "rule": {"status": "visa_free", "max_stay_days": 59, "notes": "Bilateral agreement", "conditions": PH_COND, "forms": [ETRAVEL]}},
  {"passports": L("India"), "rule": {"status": "visa_free", "max_stay_days": 14, "stay_rule": "14 days, can't be extended or converted",
   "conditions": PH_COND + ["Confirmed hotel booking", "Proof of funds", "Tourism or business only"], "forms": [ETRAVEL],
   "exceptions": ["30 days with a valid visa or residence permit of Australia, Japan, Canada, the Schengen area, Singapore, the UK or the US"]}},
  {"passports": L("China"), "rule": {"status": "visa_free", "max_stay_days": 14, "stay_rule": "14 days, can't be extended or converted",
   "conditions": PH_COND + ["Confirmed hotel booking", "Arrive at Manila (NAIA) or Mactan-Cebu airport", "Tourism or business only"], "forms": [ETRAVEL]}},
  {"passports": L("Hong Kong;Macao"), "rule": {"status": "visa_free", "max_stay_days": 14, "conditions": PH_COND, "forms": [ETRAVEL]}},
 ]})

# ---------------- Singapore
SG_URL = "https://www.ica.gov.sg/enter-transit-depart/entering-singapore/visa_requirements"
SGAC = {"name": "SG Arrival Card (with health declaration)", "url": "https://eservices.ica.gov.sg/sgarrivalcard/", "when": "Within 3 days before arrival (website or MyICA app)"}
save("SG", {
 "source_name": "Immigration & Checkpoints Authority — Visa requirements (updated 28 Oct 2026)",
 "source_url": SG_URL,
 "summary": "34 nationalities need a visa (through a local contact, an authorised visa agent or a Singapore mission). Everyone else enters without a visa; the officer sets the stay on the e-Pass. All travellers submit the SG Arrival Card.",
 "default": {"status": "visa_free", "max_stay_days": None, "stay_rule": "The officer sets how long you may stay on the e-Pass you receive on arrival", "forms": [SGAC]},
 "groups": [
  {"passports": L("Afghanistan;Algeria;Armenia;Azerbaijan;Bangladesh;Belarus;North Korea;Egypt;Georgia;India;Iran;Iraq;Jordan;Kazakhstan;Kosovo;Kyrgyzstan;Lebanon;Libya;Mali;Moldova;Morocco;Nigeria;Pakistan;Russia;Somalia;South Sudan;Sudan;Syria;Tajikistan;Tunisia;Turkmenistan;Ukraine;Uzbekistan;Yemen;Palestine"),
   "rule": {"status": "visa_required", "forms": [SGAC], "authorization": {"name": "Singapore visa", "url": "https://www.ica.gov.sg/information-and-e-services/entry-and-departure/entering-singapore/visa-guidelines",
     "where": "Through a local contact, an authorised visa agent or a Singapore overseas mission (not at the border)"}}},
 ]})

# ---------------- South Korea (K-ETA list; the rest stays unconfirmed)
KETA = {"name": "K-ETA (Korea Electronic Travel Authorization)", "url": "https://www.k-eta.go.kr/"}
KETA_COND = ["K-ETA approved before boarding, unless your nationality is on the temporary exemption (extended to 31 Dec 2027): scanning your passport on the K-ETA site tells you"]
def kr(days, names, stay=None):
    return {"passports": L(names), "rule": {"status": "visa_free", "max_stay_days": days, "stay_rule": stay, "conditions": KETA_COND, "authorization": KETA}}
save("KR", {
 "source_name": "K-ETA (Ministry of Justice) — countries eligible for K-ETA, and the exemption notice of 23 Nov 2026",
 "source_url": "https://www.k-eta.go.kr/portal/guide/viewetaalification.do",
 "summary": "Visa-free nationalities (30 days to 6 months) apply for K-ETA before travel; a temporary K-ETA exemption for some of them runs to 31 Dec 2027. Visa-required nationalities are not confirmed here.",
 "default": None,
 "groups": [
  kr(30, "Guyana;Vatican;Nauru;South Africa;Marshall Islands;Micronesia;Monaco;Mauritius;Montenegro;Bahrain;Bosnia and Herzegovina;Brunei;Samoa;Saudi Arabia;Cyprus;San Marino;Seychelles;Solomon Islands;Andorra;Albania;Swaziland;Oman;Honduras;Kiribati;Tonga;Tuvalu;Tunisia;Paraguay;Palau;Fiji"),
  kr(60, "Lesotho"),
  kr(60, "Russia", "60 days in a row, at most 90 days in any 180"),
  kr(30, "Kazakhstan", "30 days in a row, at most 60 days in any 180"),
  kr(90, "Portugal;Guatemala;Grenada;Norway;Nicaragua;Taiwan;Denmark;Dominican Republic;Dominica;Germany;Latvia;Romania;Lithuania;Macao;Morocco;Malta;United States;Barbados;Bahamas;Venezuela;Botswana;Bulgaria;Brazil;Serbia;Saint Lucia;Saint Vincent and the Grenadines;Saint Kitts and Nevis;Sweden;Spain;Slovakia;Slovenia;Singapore;United Arab Emirates;Argentina;Iceland;Haiti;Ireland;Antigua and Barbuda;Estonia;Ecuador;El Salvador;United Kingdom;Austria;Uruguay;Israel;Italy;Japan;Jamaica;Czech Republic;Chile;Qatar;Costa Rica;Colombia;Kuwait;Croatia;Thailand;Trinidad and Tobago;Turkey;Panama;Peru;Poland;France;Finland;Hungary;Australia;Hong Kong;Greece;Netherlands;New Zealand;Luxembourg;Liechtenstein;Malaysia;Mexico;Belgium;Suriname;Switzerland"),
  kr(180, "Canada"),
 ]})

# ---------------- Mexico (no-visa list; the rest stays unconfirmed)
save("MX", {
 "source_name": "Embassy of Mexico in Canada (SRE) — Visitors who do not require a visa (updated 9 Dec 2024; same list on the Vancouver consulate page, 25 Jun 2025)",
 "source_url": "https://embamex.sre.gob.mx/canada/index.php/en/sconeng/11352-visitorsnovisarequired",
 "summary": "About 60 nationalities visit without a visa for up to 180 days. Anyone with a valid US, Canadian, Japanese, UK or Schengen visa or permanent residence can enter without a Mexican visa. Other nationalities are not confirmed here.",
 "default": None,
 "groups": [
  {"passports": L("Andorra;Argentina;Australia;Austria;Bahamas;Barbados;Belgium;Belize;Bulgaria;Canada;Chile;Colombia;Costa Rica;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Germany;Greece;Hong Kong;Hungary;Iceland;Ireland;Israel;Italy;Jamaica;Japan;Latvia;Liechtenstein;Lithuania;Luxembourg;Macao;Malaysia;Malta;Marshall Islands;Micronesia;Monaco;Netherlands;New Zealand;Norway;Palau;Panama;Paraguay;Uruguay;Poland;Portugal;Romania;San Marino;Singapore;Slovakia;Slovenia;South Korea;Spain;Sweden;Switzerland;Trinidad and Tobago;United Kingdom;United States"),
   "rule": {"status": "visa_free", "max_stay_days": 180, "stay_rule": "Up to 180 days, as the immigration officer decides", "conditions": ["Tourism, transit or business without pay in Mexico"]}},
 ]})

# ---------------- India (e-Visa list)
IN_URL = "https://indianvisaonline.gov.in/evisa/tvoa.html"
IN_ARR = {"name": "India e-Arrival card", "url": "https://indianvisaonline.gov.in/", "when": "Up to 72 hours before arrival"}
save("IN", {
 "source_name": "Government of India — e-Visa: eligible countries and e-Tourist visa terms",
 "source_url": IN_URL,
 "summary": "174 nationalities can get an e-Tourist visa (30 days, 1 year or 5 years; at most 180 days a year on the long ones). Others apply at an Indian mission; Nepal, Bhutan and the Maldives are not confirmed here.",
 "default": {"status": "visa_required", "forms": [IN_ARR], "authorization": {"name": "Indian tourist visa (from an Indian mission)", "url": "https://indianvisaonline.gov.in/"}},
 "keep_dataset": L("Nepal;Bhutan;Maldives"),
 "groups": [
  {"passports": L("Albania;Andorra;Angola;Antigua and Barbuda;Argentina;Armenia;Australia;Austria;Azerbaijan;Bahamas;Bahrain;Bangladesh;Barbados;Belarus;Belgium;Belize;Benin;Bolivia;Bosnia and Herzegovina;Botswana;Brazil;Brunei;Bulgaria;Burundi;Canada;Cambodia;Cameroon;Cape Verde;Chile;Colombia;Comoros;Costa Rica;Ivory Coast;Croatia;Cuba;Cyprus;Czech Republic;Denmark;Djibouti;Dominica;Dominican Republic;Ecuador;El Salvador;Equatorial Guinea;Eritrea;Estonia;Swaziland;Fiji;Finland;France;Gabon;Gambia;Georgia;Germany;Ghana;Greece;Grenada;Guatemala;Guinea;Guyana;Haiti;Honduras;Hungary;Iceland;Indonesia;Ireland;Israel;Italy;Jamaica;Japan;Jordan;Kazakhstan;Kenya;Kiribati;Kuwait;Kyrgyzstan;Laos;Latvia;Lesotho;Liberia;Liechtenstein;Lithuania;Luxembourg;North Macedonia;Madagascar;Malawi;Malaysia;Mali;Malta;Marshall Islands;Mauritania;Mauritius;Mexico;Micronesia;Moldova;Monaco;Mongolia;Montenegro;Morocco;Mozambique;Myanmar;Namibia;Nauru;Netherlands;New Zealand;Nicaragua;Niger;Norway;Oman;Palau;Palestine;Panama;Papua New Guinea;Paraguay;Peru;Philippines;Poland;Portugal;Qatar;South Korea;Romania;Russia;Rwanda;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;San Marino;Senegal;Serbia;Seychelles;Sierra Leone;Singapore;Slovakia;Slovenia;Solomon Islands;South Africa;Spain;Sri Lanka;Suriname;Sweden;Switzerland;Taiwan;Tajikistan;Tanzania;Thailand;Togo;Tonga;Trinidad and Tobago;Tuvalu;Uganda;United Arab Emirates;Ukraine;United Kingdom;Uruguay;United States;Uzbekistan;Vanuatu;Vatican;Venezuela;Vietnam;Zambia;Zimbabwe"),
   "rule": {"status": "evisa", "stay_rule": "e-Tourist visa: 30 days (can't be extended), or 1 or 5 years multiple entry with at most 180 days a calendar year",
    "authorization": {"name": "India e-Tourist visa", "url": "https://indianvisaonline.gov.in/evisa/"}, "forms": [IN_ARR]}},
 ]})

# ---------------- Egypt (e-Visa list)
save("EG", {
 "source_name": "Egypt e-Visa portal (Ministry of Interior) — FAQ: nationalities eligible for the e-Visa",
 "source_url": "https://www.visa2egypt.gov.eg/eVisa/FAQ",
 "summary": "About 80 nationalities can get a tourist e-Visa (USD 30 single, USD 65 multiple entry). Visa-free and visa-on-arrival rules are not confirmed here.",
 "default": None,
 # Gulf nationals the dataset lists as visa-free: the e-Visa list doesn't say they need one
 "keep_dataset": L("Bahrain;Kuwait;Oman;Qatar;Saudi Arabia;United Arab Emirates"),
 "groups": [
  {"passports": L("Albania;Argentina;Armenia;Australia;Austria;Azerbaijan;Bahrain;Belarus;Belgium;Bolivia;Bosnia and Herzegovina;Brazil;Bulgaria;Canada;Chile;China;Taiwan;Colombia;Croatia;Cyprus;Czech Republic;Denmark;Ecuador;Estonia;Finland;France;Georgia;Germany;Greece;Hungary;Iceland;India;Iraq;Ireland;Italy;Japan;South Korea;Kuwait;Latvia;Lithuania;Luxembourg;North Macedonia;Malaysia;Malta;Mexico;Moldova;Monaco;Montenegro;Netherlands;New Zealand;Norway;Oman;Paraguay;Peru;Poland;Portugal;Qatar;Kosovo;Romania;Russia;San Marino;Saudi Arabia;Serbia;Singapore;Slovakia;Slovenia;South Africa;Spain;Sweden;Switzerland;Ukraine;United Arab Emirates;United Kingdom;United States;Uruguay;Vatican;Venezuela;Vietnam"),
   "rule": {"status": "evisa", "max_stay_days": 30, "authorization": {"name": "Egypt e-Visa", "url": "https://www.visa2egypt.gov.eg/", "fee": "USD 30 single entry / USD 65 multiple entry"},
   "notes": "Get the e-Visa before you travel. Whether a visa on arrival is also possible is not confirmed: ask the embassy."}},
 ]})

# ---------------- Malaysia (visa-required list)
save("MY", {
 "source_name": "Immigration Department of Malaysia — Visa requirement by country",
 "source_url": "https://www.imi.gov.my/index.php/en/main-services/visa/visa-requirement-by-country/",
 "summary": "31 nationalities need a visa (India is visa-exempt until 31 Dec 2026). Stays for visa-free nationalities are not confirmed here.",
 "default": None,
 "groups": [
  {"passports": L("Afghanistan;Bangladesh;Bhutan;Colombia;Montenegro;Myanmar;Nepal;Pakistan;Serbia;Sri Lanka"),
   "rule": {"status": "visa_required", "authorization": {"name": "Malaysian visa", "url": "https://malaysiavisa.imi.gov.my/"}}},
  {"passports": L("Angola;Burkina Faso;Burundi;Cameroon;Central African Republic;DR Congo;Congo;Djibouti;Equatorial Guinea;Eritrea;Ethiopia;Ghana;Guinea-Bissau;Ivory Coast;Liberia;Mali;Mozambique;Nigeria;Niger;Rwanda"),
   "rule": {"status": "visa_required", "conditions": ["Entry by air only"], "authorization": {"name": "Malaysian visa", "url": "https://malaysiavisa.imi.gov.my/"}}},
 ]})

print("written; names skipped (not passports in the dataset):", sorted(SKIPPED))
