# Verified destination policies (checked 2026-11-07). Writes verified/*.json consumed by build_db.py.
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from iso import isos

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "verified")
os.makedirs(OUT, exist_ok=True)
CHECKED, DUE_FAST, DUE = "2026-11-07", "2026-12-07", "2027-02-07"
EU = isos("Austria Belgium Bulgaria Croatia Cyprus Czechia Denmark Estonia Finland France Germany Greece Hungary Ireland Italy Latvia Lithuania Luxembourg Malta Netherlands Poland Portugal Romania Slovakia Slovenia Spain Sweden".split())
EEA_CH = EU + isos(["Iceland", "Liechtenstein", "Norway", "Switzerland"])
def L(s): return isos([x.strip() for x in s.split(";") if x.strip()])
def save(name, pol):
    json.dump(pol, open(os.path.join(OUT, name + ".json"), "w"), ensure_ascii=False, indent=1)

# ---------------- Thailand
save("TH", {
 "destination": "TH", "source_name": "Tourism Authority of Thailand / Royal Thai Government Gazette (31 Aug 2026)",
 "source_url": "https://www.tatnews.org/2026/09/thailand-introduces-new-30-day-and-15-day-visa-exemption-rules-from-15-september/",
 "last_checked": CHECKED, "next_check_due": DUE_FAST,
 "summary": "From 15 Sep 2026 the 60-day exemption ended. 30-day tourist exemption for 60 countries/territories, 15 days for Mauritius and Seychelles, visa on arrival for Azerbaijan, Belarus, Serbia; bilateral agreements 90/30/14 days; everyone else applies for a Thai e-Visa.",
 "conditions": ["Thailand Digital Arrival Card (TDAC) required, submitted within 3 days before arrival"],
 "default": {"status": "evisa", "authorization": {"name": "Thai e-Visa", "url": "https://www.thaievisa.go.th/"}},
 "groups": [
  {"passports": L("Australia;Austria;Bahrain;Belgium;Bulgaria;Bhutan;Brunei Darussalam;Canada;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Fiji;Finland;France;Georgia;Germany;Greece;Hungary;Iceland;Indonesia;India;Ireland;Israel;Italy;Japan;Jordan;Kuwait;Kyrgyzstan;Latvia;Liechtenstein;Lithuania;Luxembourg;Malta;Malaysia;Maldives;Netherlands;New Zealand;Norway;Oman;Philippines;Poland;Portugal;Qatar;Romania;Saudi Arabia;Singapore;Slovakia;Slovenia;South Africa;Spain;Sweden;Switzerland;Taiwan;Türkiye;Ukraine;United Arab Emirates;United Kingdom;United States of America"),
   "rule": {"status": "visa_free", "max_stay_days": 30, "stay_rule": "30 days per entry; one 30-day extension possible at immigration (discretionary)",
            "conditions": ["Thailand Digital Arrival Card (TDAC) required, submitted within 3 days before arrival", "Tourism only", "Land-border entries limited to 2 per calendar year (not for Malaysia, Brunei, Indonesia, Singapore)"]}},
  {"passports": L("Mauritius;Seychelles"), "rule": {"status": "visa_free", "max_stay_days": 15, "conditions": ["TDAC required", "Tourism only"]}},
  {"passports": L("Azerbaijan;Belarus;Serbia"), "rule": {"status": "visa_on_arrival", "max_stay_days": 15, "notes": "Visa on arrival fee THB 2,000", "conditions": ["TDAC required", "Tourism only"]}},
  {"passports": L("Argentina;Brazil;Chile;Republic of Korea;Peru"), "rule": {"status": "visa_free", "max_stay_days": 90, "notes": "Bilateral agreement", "source_url": "https://image.mfa.go.th/mfa/0/zE6021nSnu/%E0%B8%9A%E0%B8%A3%E0%B8%B4%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%8A%E0%B8%B2%E0%B8%8A%E0%B8%99/Bilat_Ordinary.pdf"}},
  {"passports": L("China;Hong Kong;Kazakhstan;Laos;Macao;Mongolia;Russia;Timor-Leste;Vietnam"), "rule": {"status": "visa_free", "max_stay_days": 30, "notes": "Bilateral agreement", "source_url": "https://image.mfa.go.th/mfa/0/zE6021nSnu/%E0%B8%9A%E0%B8%A3%E0%B8%B4%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%8A%E0%B8%B2%E0%B8%8A%E0%B8%99/Bilat_Ordinary.pdf"}},
  {"passports": L("Cambodia;Myanmar"), "rule": {"status": "visa_free", "max_stay_days": 14, "notes": "Bilateral agreement; Myanmar at international airports only", "source_url": "https://image.mfa.go.th/mfa/0/zE6021nSnu/%E0%B8%9A%E0%B8%A3%E0%B8%B4%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%8A%E0%B8%B2%E0%B8%8A%E0%B8%99/Bilat_Ordinary.pdf"}},
 ]})

# ---------------- China
unilateral = L("France;Germany;Italy;Netherlands;Spain;Switzerland;Ireland;Hungary;Austria;Belgium;Luxembourg;Australia;New Zealand;Poland;Portugal;Greece;Cyprus;Slovenia;Slovakia;Norway;Finland;Denmark;Iceland;Monaco;Liechtenstein;Andorra;Republic of Korea;Bulgaria;Romania;Croatia;Montenegro;North Macedonia;Malta;Estonia;Latvia;Japan;Brazil;Argentina;Chile;Peru;Uruguay;Saudi Arabia;Oman;Kuwait;Bahrain;Sweden;Canada;United Kingdom")
mutual = L("Albania;UAE;Antigua and Barbuda;Barbados;Bahamas;Belarus;Bosnia and Herzegovina;Dominica;Ecuador;Fiji;Grenada;Georgia;Qatar;Kazakhstan;Maldives;Mauritius;Serbia;Seychelles;San Marino;Solomon Islands;Suriname;Thailand;Tonga;Singapore;Armenia;Uzbekistan;Samoa;Azerbaijan;Malaysia")
save("CN", {
 "destination": "CN", "source_name": "Embassy of the PRC — Notice on the Extension of the Unilateral Visa Exemption Policy (3 Nov 2025); MFA statement on Russia (20 May 2026)",
 "source_url": "https://sa.china-embassy.gov.cn/eng/lsfw/202511/t20251104_11746345.htm",
 "last_checked": CHECKED, "next_check_due": "2026-12-15",
 "summary": "Unilateral 30-day visa-free entry for ordinary passports of 45 countries + Sweden, Canada and the UK until 31 Dec 2026; Russia until 31 Dec 2027. Mutual-exemption countries keep their agreement terms (not re-verified). Others need a visa; 240-hour visa-free transit exists for 55 countries via designated ports.",
 "default": {"status": "visa_required", "notes": "240-hour visa-free transit may apply for eligible nationalities with an onward ticket to a third country"},
 "keep_dataset": mutual + L("Brunei;Hong Kong;Macao;Taiwan;Mongolia"),
 "groups": [
  {"passports": unilateral, "rule": {"status": "visa_free", "max_stay_days": 30, "stay_rule": "Up to 30 days; policy valid until 31 Dec 2026",
    "conditions": ["Ordinary passport", "Purpose: business, tourism, family/friends visits, exchange or transit"]}},
  {"passports": L("Russia"), "rule": {"status": "visa_free", "max_stay_days": 30, "stay_rule": "Up to 30 days; valid until 31 Dec 2027",
    "conditions": ["Ordinary passport", "Purpose: business, tourism, visiting relatives/friends, exchange or transit"],
    "source_url": "https://meduza.io/en/news/2026/05/20/china-extends-visa-free-entry-for-russians-through-end-of-2027"}},
 ]})

# ---------------- United Kingdom
eta = L("Andorra;Antigua and Barbuda;Argentina;Australia;Austria;Bahamas;Bahrain;Barbados;Belgium;Belize;Brazil;Brunei;Bulgaria;Canada;Chile;Costa Rica;Croatia;Cyprus;Czechia;Denmark;Estonia;Finland;France;Germany;Greece;Grenada;Guatemala;Guyana;Hong Kong;Hungary;Iceland;Italy;Israel;Japan;Kiribati;Kuwait;Latvia;Liechtenstein;Lithuania;Luxembourg;Macao;Malaysia;Maldives;Malta;Marshall Islands;Mauritius;Mexico;Micronesia;Monaco;Netherlands;New Zealand;Norway;Oman;Palau;Panama;Papua New Guinea;Paraguay;Peru;Poland;Portugal;Qatar;Romania;Samoa;San Marino;Saudi Arabia;Seychelles;Singapore;Solomon Islands;South Korea;Slovakia;Slovenia;Spain;St Kitts and Nevis;St Vincent and the Grenadines;Sweden;Switzerland;Tonga;Tuvalu;United Arab Emirates;United States;Uruguay;Vatican City")
save("GB", {
 "destination": "GB", "source_name": "GOV.UK — Check when you can get an electronic travel authorisation (updated 9 Apr 2026)",
 "source_url": "https://www.gov.uk/guidance/check-when-you-can-get-an-electronic-travel-authorisation-eta",
 "last_checked": CHECKED, "next_check_due": DUE,
 "summary": "82 nationalities (plus Taiwan passports with ID number) need an ETA for visits of up to 6 months. Irish citizens travel freely (Common Travel Area). All other nationalities need a visa. Removed from ETA: Colombia, Trinidad and Tobago, Botswana, Nauru, Nicaragua, St Lucia.",
 "default": {"status": "visa_required", "authorization": {"name": "UK Standard Visitor visa", "url": "https://www.gov.uk/standard-visitor"}},
 "groups": [
  {"passports": eta, "rule": {"status": "eta", "max_stay_days": 180, "stay_rule": "Up to 6 months per visit",
    "authorization": {"name": "UK Electronic Travel Authorisation (ETA)", "url": "https://www.gov.uk/guidance/apply-for-an-electronic-travel-authorisation-eta"}}},
  {"passports": L("Taiwan"), "rule": {"status": "eta", "max_stay_days": 180, "stay_rule": "Up to 6 months per visit", "conditions": ["Passport must include the Taiwanese ID card number"],
    "authorization": {"name": "UK Electronic Travel Authorisation (ETA)", "url": "https://www.gov.uk/guidance/apply-for-an-electronic-travel-authorisation-eta"}}},
  {"passports": L("Ireland"), "rule": {"status": "free_movement", "max_stay_days": None, "stay_rule": "Common Travel Area"}},
 ]})

# ---------------- Schengen (29 states, one policy)
annex2 = L("North Macedonia;Andorra;United Arab Emirates;Antigua and Barbuda;Albania;Argentina;Australia;Bosnia and Herzegovina;Barbados;Brunei;Brazil;Bahamas;Canada;Chile;Colombia;Costa Rica;Dominica;Micronesia;Grenada;Georgia;Guatemala;Honduras;Israel;Japan;Kiribati;St Kitts and Nevis;South Korea;St Lucia;Monaco;Moldova;Montenegro;Marshall Islands;Mauritius;Mexico;Malaysia;Nicaragua;Nauru;New Zealand;Panama;Peru;Palau;Paraguay;Serbia;Solomon Islands;Seychelles;Singapore;San Marino;El Salvador;Timor-Leste;Tonga;Trinidad and Tobago;Tuvalu;Ukraine;United Kingdom;United States;Uruguay;Holy See;St Vincent and the Grenadines;Venezuela;Samoa;Hong Kong;Macao;Taiwan;Kosovo")
schengen = L("Austria;Belgium;Bulgaria;Croatia;Czechia;Denmark;Estonia;Finland;France;Germany;Greece;Hungary;Iceland;Italy;Latvia;Liechtenstein;Lithuania;Luxembourg;Malta;Netherlands;Norway;Poland;Portugal;Romania;Slovakia;Slovenia;Spain;Sweden;Switzerland")
save("SCHENGEN", {
 "destinations": schengen, "source_name": "Regulation (EU) 2018/1806, Annex II (consolidated); EES live since 10 Apr 2026",
 "source_url": "https://eur-lex.europa.eu/eli/reg/2018/1806/2025-02-03",
 "last_checked": CHECKED, "next_check_due": DUE_FAST,
 "summary": "Annex II nationals may stay 90 days in any 180-day period across the whole Schengen area. Biometric passports required for Western Balkans, Georgia, Moldova, Ukraine, Kosovo; Taiwan passports must include ID number. EES biometric registration at the border since April 2026. ETIAS not yet required (expected to start in the last quarter of 2026). Georgian diplomatic/service passports suspended from 6 Mar 2026; ordinary passports still visa-free.",
 "default": {"status": "visa_required", "authorization": {"name": "Schengen short-stay visa (type C)", "url": "https://home-affairs.ec.europa.eu/policies/schengen-borders-and-visa/visa-policy_en"}},
 "same_bloc": EEA_CH,
 "keep_dataset": L("Nauru"),
 "groups": [
  {"passports": EU, "rule": {"status": "free_movement"}},
  {"passports": annex2, "rule": {"status": "visa_free", "max_stay_days": 90, "stay_rule": "90 days in any 180-day period (whole Schengen area combined)",
    "conditions": ["Passport valid at least 3 months after planned departure and issued within the last 10 years", "EES registration (fingerprints and photo) at first entry", "Biometric passport required for Albania, Bosnia and Herzegovina, Georgia, Kosovo, Moldova, Montenegro, North Macedonia, Serbia, Ukraine"],
    "notes": "ETIAS travel authorisation expected from the last quarter of 2026 — not required yet"}},
 ]})

# ---------------- United States
vwp = L("Andorra;Austria;Belgium;Croatia;Czech Republic;Denmark;Estonia;Finland;France;Germany;Greece;Hungary;Iceland;Ireland;Italy;Latvia;Liechtenstein;Lithuania;Luxembourg;Malta;Monaco;Netherlands;Norway;Poland;Portugal;San Marino;Slovakia;Slovenia;Spain;Sweden;Switzerland;United Kingdom;Australia;Brunei;Japan;New Zealand;Singapore;South Korea;Taiwan;Chile;Israel;Qatar")
full_ban = L("Afghanistan;Burkina Faso;Burma;Chad;Republic of the Congo;Equatorial Guinea;Eritrea;Haiti;Iran;Laos;Libya;Mali;Niger;Sierra Leone;Somalia;South Sudan;Sudan;Syria;Yemen;Palestine")
partial_ban = L("Angola;Antigua and Barbuda;Benin;Burundi;Ivory Coast;Cuba;Dominica;Gabon;Gambia;Malawi;Mauritania;Nigeria;Senegal;Tanzania;Togo;Tonga;Venezuela;Zambia;Zimbabwe")
ban_exc = ["Lawful permanent residents", "Dual nationals travelling on a non-designated country's passport", "Visas issued before 1 Jan 2026 remain valid", "Athletes and teams for major sporting events (e.g. FIFA World Cup, Olympics)"]
save("US", {
 "destination": "US", "source_name": "Presidential Proclamation (effective 1 Jan 2026); DHS Visa Waiver Program",
 "source_url": "https://www.hsfkramer.com/insights/2025-12/travel-ban-expanding-to-cover-39-countries",
 "last_checked": CHECKED, "next_check_due": DUE_FAST,
 "summary": "42 Visa Waiver Program countries use ESTA for up to 90 days (Romania's designation was rescinded in 2025). Since 1 Jan 2026, entry is fully suspended for 19 countries plus Palestinian Authority documents, and tourist/business (B), student (F/M) and exchange (J) visas are suspended for 19 more. Canada, Bermuda and Compact of Free Association states are visa-exempt. Everyone else needs a B-1/B-2 visa.",
 "default": {"status": "visa_required", "authorization": {"name": "US visitor visa (B-1/B-2)", "url": "https://travel.state.gov/content/travel/en/us-visas/tourism-visit/visitor.html"}},
 "keep_dataset": L("Canada;Marshall Islands;Micronesia;Palau"),
 "groups": [
  {"passports": vwp, "rule": {"status": "eta", "max_stay_days": 90, "stay_rule": "Up to 90 days per visit, no extension",
    "authorization": {"name": "ESTA", "url": "https://esta.cbp.dhs.gov/", "fee": "USD 40.62"},
    "conditions": ["Electronic passport (e-passport)", "Approved ESTA before boarding"],
    "source_url": "https://usestavisa.com/visa-waiver-program-countries-2026-esta-eligible/"}},
  {"passports": full_ban, "rule": {"status": "no_admission", "notes": "Entry fully suspended since 1 Jan 2026 (immigrant and non-immigrant)", "exceptions": ban_exc}},
  {"passports": partial_ban, "rule": {"status": "no_admission", "notes": "Since 1 Jan 2026 new B-1/B-2 (tourist/business), F, M and J visas are suspended — a tourist trip is not possible unless an exception applies", "exceptions": ban_exc}},
 ]})

# ---------------- Japan
jp90 = L("Republic of Korea;Singapore;Hong Kong;Macao;Taiwan;Canada;United States;Argentina;Bahamas;Chile;Costa Rica;Dominican Republic;El Salvador;Guatemala;Honduras;Suriname;Barbados;Brazil;Panama;Paraguay;Peru;Mexico;Uruguay;Australia;New Zealand;Israel;Türkiye;United Arab Emirates;Lesotho;Mauritius;Tunisia;Belgium;Bulgaria;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Greece;Hungary;Iceland;Italy;Latvia;Lithuania;Luxembourg;Malta;Monaco;Netherlands;North Macedonia;Norway;Poland;Portugal;Romania;San Marino;Slovakia;Slovenia;Spain;Sweden;Andorra;Montenegro;Serbia;Austria;Germany;Ireland;Liechtenstein;Switzerland;United Kingdom")
epass = set(L("Brazil;Montenegro;Panama;Paraguay;Peru;Serbia;Thailand;United Arab Emirates;Malaysia"))
mrp = set(L("Barbados;Lesotho;Türkiye"))
six = set(L("Austria;Germany;Ireland;Liechtenstein;Mexico;Switzerland;United Kingdom"))
groups = []
for p in jp90 + L("Malaysia"):
    c = []
    if p in epass: c.append("ICAO-compliant e-passport required")
    if p in mrp: c.append("ICAO-compliant machine-readable passport required")
    if p == "TW": c.append("Passport must include personal ID number")
    if p == "UY": c.append("Passports issued after 16 Apr 2025 without place of birth are not accepted")
    groups.append({"passports": [p], "rule": {"status": "visa_free", "max_stay_days": 90,
                   "stay_rule": "90 days; extendable up to 6 months via Immigration Bureau" if p in six else "90 days", "conditions": c}})
groups += [
 {"passports": L("Brunei"), "rule": {"status": "visa_free", "max_stay_days": 30}},
 {"passports": L("Thailand"), "rule": {"status": "visa_free", "max_stay_days": 15, "conditions": ["ICAO-compliant e-passport required"]}},
 {"passports": L("Indonesia"), "rule": {"status": "eta", "max_stay_days": 15, "conditions": ["ICAO e-passport registered in advance with a Japanese mission in Indonesia (valid 3 years)"],
   "authorization": {"name": "e-passport pre-registration", "url": "https://www.id.emb-japan.go.jp/"}}},
 {"passports": L("Qatar"), "rule": {"status": "eta", "max_stay_days": 30, "conditions": ["ICAO e-passport registered in advance with a Japanese mission (valid 3 years)"],
   "authorization": {"name": "e-passport pre-registration", "url": "https://www.qa.emb-japan.go.jp/"}}},
]
save("JP", {
 "destination": "JP", "source_name": "Ministry of Foreign Affairs of Japan — Exemption of Visa (Short-Term Stay), updated 1 Sep 2025",
 "source_url": "https://www.mofa.go.jp/j_info/visit/visa/short/novisa.html",
 "last_checked": CHECKED, "next_check_due": DUE,
 "summary": "74 countries/regions visa-exempt for short stays (mostly 90 days; Brunei 30, Thailand and Indonesia 15, Qatar 30 with pre-registration). Everyone else needs a visa; many nationalities can use Japan eVISA.",
 "default": {"status": "visa_required", "authorization": {"name": "Japan visa / JAPAN eVISA", "url": "https://www.mofa.go.jp/j_info/visit/visa/index.html"}},
 "keep_dataset": L("North Korea"),
 "keep_dataset_values": ["e-visa"],
 "groups": groups})

# ---------------- Vietnam
vn45 = L("Belgium;Bulgaria;Croatia;Czech Republic;Hungary;Luxembourg;Netherlands;Poland;Romania;Slovakia;Slovenia;Switzerland;Germany;France;Italy;Spain;United Kingdom;Russia;Japan;Republic of Korea;Denmark;Sweden;Norway;Finland")
save("VN", {
 "destination": "VN", "source_name": "Government of Viet Nam news portal (baochinhphu.vn) — Resolutions 44/NQ-CP and 229/NQ-CP",
 "source_url": "https://en.baochinhphu.vn/viet-nam-waives-visas-for-citizens-of-24-countries-from-mid-august-111250815144715035.htm",
 "last_checked": CHECKED, "next_check_due": DUE,
 "summary": "24 countries visa-exempt for 45 days (valid to Aug/Mar 2028). ASEAN bilateral exemptions 14–30 days. All other nationalities can get an e-visa for up to 90 days (single or multiple entry). Phu Quoc island: 30 days visa-free for all.",
 "default": {"status": "evisa", "max_stay_days": 90, "authorization": {"name": "Vietnam e-Visa", "url": "https://evisa.xuatnhapcanh.gov.vn/", "fee": "USD 25 single / USD 50 multiple entry"},
             "exceptions": ["Phu Quoc island: 30 days visa-free for all nationalities arriving directly or via international transit"]},
 "keep_dataset": L("Belarus;Chile;Panama;Kazakhstan;Kyrgyzstan;Mongolia"),
 "groups": [
  {"passports": vn45, "rule": {"status": "visa_free", "max_stay_days": 45, "stay_rule": "Up to 45 days from date of entry"}},
  {"passports": L("Brunei;Myanmar"), "rule": {"status": "visa_free", "max_stay_days": 14, "notes": "ASEAN bilateral agreement", "source_url": "https://vietcetera.com/en/vietnam-visa-immigration-master-guide-2026-comprehensive-legal-practical-framework"}},
  {"passports": L("Philippines"), "rule": {"status": "visa_free", "max_stay_days": 21, "notes": "ASEAN bilateral agreement", "source_url": "https://vietcetera.com/en/vietnam-visa-immigration-master-guide-2026-comprehensive-legal-practical-framework"}},
  {"passports": L("Cambodia;Indonesia;Laos;Malaysia;Singapore;Thailand"), "rule": {"status": "visa_free", "max_stay_days": 30, "notes": "ASEAN bilateral agreement", "source_url": "https://vietcetera.com/en/vietnam-visa-immigration-master-guide-2026-comprehensive-legal-practical-framework"}},
 ]})
print("written:", sorted(os.listdir(OUT)))
