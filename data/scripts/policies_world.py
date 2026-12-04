# Verified destination policies, part 3 (checked from 2026-12-01): every other destination, read on
# its own official pages (immigration service, foreign ministry or e-visa portal). Writes
# verified/*.json like policies.py and policies_top50.py; apply_destinations.py applies them.
#
# "default": None keeps the dataset value (unverified) for passports the page doesn't classify.
# "forms_all" are entry forms every foreign traveller files (arrival cards and the like): they are
# added to every passport's row for that destination, verified or not, except "forms_exempt".
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from iso import iso  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "verified")
CHECKED, DUE = "2026-12-01", "2027-03-01"
SKIPPED = set()  # names on official lists that aren't passports in the dataset (territories)
WRITTEN = []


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
    with open(os.path.join(OUT, code + ".json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(pol, f, ensure_ascii=False, indent=1)
    WRITTEN.append(code)


PASS6 = "Passport valid at least 6 months from arrival"
TICKET = "Return or onward ticket"

# ---------------- Indonesia
ID_URL = "https://www.imigrasi.go.id/wna/daftar-visa-indonesia"
ID_EVOA = {"name": "Indonesia visa on arrival (e-VoA, B1)", "url": "https://evisa.imigrasi.go.id/", "fee": "IDR 500,000 for 30 days",
           "documents": ["Passport bio page, valid at least 6 months", "Recent colour photo", "Return or onward ticket"],
           "steps": ["Apply online at evisa.imigrasi.go.id (or indonesiavoa.vfsevisa.id) and pay by card; it arrives by email within 24 hours and is valid 90 days",
                     "Or buy it on arrival: pay at the bank counter in the immigration area, then go to the VoA counter"],
           "processing": "Within 24 hours (e-VoA)"}
save("ID", {
 "source_name": "Directorate General of Immigration, Indonesia — visa types A1 and B1, and the visa-free and visa-on-arrival country lists",
 "source_url": ID_URL,
 "summary": "19 nationalities visit visa-free for 30 days (not extendable). 97 nationalities can get a visa on arrival or e-VoA (IDR 500,000, 30 days, extendable once to 60). Everyone else applies for a visa online before travel.",
 # the English and Indonesian VoA lists differ on these four; Macao is visa-free anyway
 "keep_dataset": L("Azerbaijan;Mauritius;San Marino"),
 "default": None,
 "groups": [
  {"passports": L("Brunei;Malaysia;Thailand;Vietnam;Philippines;Cambodia;Singapore;Myanmar;Laos;Timor-Leste;Suriname;Colombia;Hong Kong;Turkey;Brazil;Peru;Kazakhstan;Macao;Belarus"),
   "rule": {"status": "visa_free", "max_stay_days": 30, "stay_rule": "30 days from arrival, cannot be extended or converted",
            "conditions": [PASS6, TICKET, "No selling goods or services or earning income"],
            "notes": "Optionally fill in the electronic entry form at evisa.imigrasi.go.id before arrival to use the autogates."}},
  {"passports": L("South Africa;Albania;United States;Andorra;Saudi Arabia;Argentina;Armenia;Australia;Austria;Bahrain;Netherlands;Belgium;Bosnia and Herzegovina;Bulgaria;Czech Republic;Chile;Denmark;Ecuador;Estonia;Finland;Guatemala;Hungary;India;United Kingdom;Ireland;Italy;Iceland;Japan;Germany;Canada;Kenya;South Korea;Croatia;Kuwait;Latvia;Liechtenstein;Lithuania;Luxembourg;Maldives;Malta;Morocco;Mexico;Egypt;Monaco;Mongolia;Mozambique;Norway;Oman;Palestine;Papua New Guinea;France;Poland;Portugal;Qatar;Romania;Russia;Rwanda;New Zealand;Serbia;Seychelles;Cyprus;Slovakia;Slovenia;Spain;Sweden;Switzerland;Taiwan;Tanzania;China;Tunisia;United Arab Emirates;Uzbekistan;Ukraine;Vatican;Venezuela;Jordan;Greece"),
   "rule": {"status": "visa_on_arrival", "max_stay_days": 30, "stay_rule": "30 days, extendable once (60 days in total)",
            "conditions": [PASS6, TICKET], "authorization": ID_EVOA}},
 ]})

# ---------------- Taiwan
TW_URL = "https://www.boca.gov.tw/cp-149-4486-7785a-2.html"
TWAC = {"name": "Taiwan online arrival card", "url": "https://twac.immigration.gov.tw/", "when": "Within 7 days before arrival"}
TW_COND = [PASS6, "Confirmed return or onward ticket (with a visa for the next country if needed) and a booked departure seat"]
TW_SEA = TW_COND + ["Hotel booking, host or sponsor contact details, and enough money for the trip"]
def tw(days, names, extra=None, notes=None):
    return {"passports": L(names), "rule": {"status": "visa_free", "max_stay_days": days, "stay_rule": f"{days} days from the day after arrival, not extendable",
            "conditions": extra or TW_COND, "notes": notes}}
save("TW", {
 "source_name": "Bureau of Consular Affairs, MOFA (Taiwan) — Visa-exempt entry (updated 17 Jul 2026)",
 "source_url": TW_URL,
 "summary": "Visa-exempt for 90 days (Europe, North America, Japan, Korea, Australia, New Zealand and others), 30 days (Malaysia, Singapore, some Caribbean states) or 14 days (Oman; Thailand, Brunei and the Philippines on a trial to 31 Jul 2027). Others apply for an eVisa or a visa at a mission. Every traveller files the online arrival card.",
 "forms_all": [TWAC],
 "default": None,
 "groups": [
  tw(90, "Albania;Andorra;Australia;Austria;Belgium;Bulgaria;Chile;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Germany;Greece;Guatemala;Vatican;Hungary;Iceland;Ireland;Israel;Italy;Japan;Kosovo;South Korea;Latvia;Liechtenstein;Lithuania;Luxembourg;Malta;Marshall Islands;Monaco;Netherlands;New Zealand;Norway;Palau;Paraguay;Poland;Portugal;Romania;San Marino;Slovakia;Slovenia;Spain;Sweden;Switzerland;Tuvalu;United States;Honduras;Swaziland"),
  tw(90, "North Macedonia", notes="Trial until 31 Mar 2030"),
  {"passports": L("Canada;United Kingdom"), "rule": {"status": "visa_free", "max_stay_days": 90, "stay_rule": "90 days, can be extended up to 180", "conditions": TW_COND,
     "notes": "United Kingdom: British citizens only."}},
  tw(30, "Belize;Malaysia;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Singapore;Dominican Republic"),
  tw(14, "Oman", notes="Staying longer than 14 days: apply for a Taiwan eVisa (visawebapp.boca.gov.tw)."),
  tw(14, "Thailand;Brunei;Philippines", TW_SEA, "Trial until 31 Jul 2027"),
 ]})


# ---------------- Brazil (MRE table "Entry Visas to Brazil", updated 26 Aug 2026; VIVIS column)
BR_URL = "https://www.gov.br/mre/pt-br/embaixada-bangkok/consular-section/visa-to-brazil/types-of-visa/QGRV_simples_ing.pdf"
BR_VIVIS = {"name": "Brazilian visit visa (VIVIS)", "url": "https://www.gov.br/mre/pt-br/embaixada-bangkok/consular-section/visa-to-brazil/types-of-visa/vivis",
            "where": "Apply to a Brazilian embassy or consulate (through the online visa system) before travel"}
BR_EVISA = {"name": "Brazil e-visa (VIVIS)", "url": "https://brazil.vfsevisa.com/", "steps": ["Apply online at brazil.vfsevisa.com before travel"]}
BR_ID = "You can also enter with your national identity card"
save("BR", {
 "source_name": "Ministry of External Relations (Itamaraty) — Entry Visas to Brazil (updated 26 Aug 2026)",
 "source_url": BR_URL,
 "summary": "Most of Europe and the Americas visit visa-free for 90 days (90 in any 180 for some). China, Indonesia, Kazakhstan and Singapore 30 days; the Dominican Republic and Venezuela 60. US, Canadian and Australian citizens need an e-visa. Everyone else needs a visit visa (VIVIS).",
 "default": None,
 "groups": [
  {"passports": L("Albania;Austria;Belgium;Bulgaria;Cyprus;Czech Republic;Denmark;Dominica;Estonia;France;Georgia;Germany;Greece;Hungary;Italy;Latvia;Lithuania;Luxembourg;North Macedonia;Malta;Montenegro;Netherlands;Seychelles;Slovenia;Sweden;Switzerland;Ukraine"),
   "rule": {"status": "visa_free", "max_stay_days": 90, "stay_rule": "90 days in any 180-day period"}},
  {"passports": L("Andorra;Antigua and Barbuda;Armenia;Bahamas;Barbados;Belarus;Belize;Bosnia and Herzegovina;Botswana;Costa Rica;Croatia;El Salvador;Fiji;Finland;Grenada;Guatemala;Guyana;Honduras;Hong Kong;Iceland;Ireland;Israel;Jamaica;Japan;South Korea;Liechtenstein;Macao;Malaysia;Mexico;Micronesia;Moldova;Monaco;Mongolia;Morocco;Namibia;New Zealand;Nicaragua;Norway;Panama;Philippines;Poland;Portugal;Qatar;Romania;Russia;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;San Marino;Serbia;Slovakia;South Africa;Spain;Suriname;Thailand;Trinidad and Tobago;Tunisia;Turkey;United Arab Emirates;United Kingdom;Vatican"),
   "rule": {"status": "visa_free", "max_stay_days": 90, "stay_rule": "Up to 90 days"}},
  {"passports": L("Argentina;Bolivia;Chile;Colombia;Ecuador;Paraguay;Peru;Uruguay"),
   "rule": {"status": "visa_free", "max_stay_days": 90, "stay_rule": "Up to 90 days", "conditions": [BR_ID]}},
  {"passports": L("China;Indonesia;Kazakhstan;Singapore"), "rule": {"status": "visa_free", "max_stay_days": 30, "stay_rule": "Up to 30 days"}},
  {"passports": L("Dominican Republic"), "rule": {"status": "visa_free", "max_stay_days": 60, "stay_rule": "Up to 60 days"}},
  {"passports": L("Venezuela"), "rule": {"status": "visa_free", "max_stay_days": 60, "stay_rule": "Up to 60 days", "conditions": [BR_ID],
     "notes": "Brazil accepts Venezuelan passports for 5 years after they expire."}},
  {"passports": L("United States;Canada;Australia"), "rule": {"status": "evisa", "max_stay_days": 90, "stay_rule": "Usually up to 90 days", "authorization": BR_EVISA}},
  {"passports": L("Taiwan"), "rule": {"status": "visa_required", "stay_rule": "Visit visa valid up to 5 years, stays of 90 days", "authorization": BR_VIVIS,
     "notes": "Brazil has no diplomatic relations with Taiwan."}},
  {"passports": L("Kosovo"), "rule": {"status": "visa_required", "max_stay_days": 90, "authorization": BR_VIVIS, "notes": "Brazil has no diplomatic relations with Kosovo."}},
  {"passports": L("Afghanistan;Algeria;Angola;Azerbaijan;Bahrain;Bangladesh;Benin;Bhutan;Brunei;Burkina Faso;Burundi;Cambodia;Cameroon;Cape Verde;Central African Republic;Chad;Comoros;DR Congo;Congo;Ivory Coast;Cuba;Djibouti;Timor-Leste;Egypt;Equatorial Guinea;Eritrea;Swaziland;Ethiopia;Gabon;Gambia;Ghana;Guinea;Guinea-Bissau;Haiti;India;Iran;Iraq;Jordan;Kenya;Kiribati;North Korea;Kuwait;Kyrgyzstan;Laos;Lebanon;Lesotho;Liberia;Libya;Madagascar;Malawi;Maldives;Mali;Marshall Islands;Mauritania;Mauritius;Mozambique;Myanmar;Nauru;Nepal;Niger;Nigeria;Oman;Palau;Palestine;Papua New Guinea;Pakistan;Rwanda;Samoa;Sao Tome and Principe;Saudi Arabia;Senegal;Sierra Leone;Solomon Islands;Somalia;South Sudan;Sri Lanka;Sudan;Syria;Tajikistan;Tanzania;Togo;Tonga;Turkmenistan;Tuvalu;Uganda;Uzbekistan;Vanuatu;Vietnam;Yemen;Zambia;Zimbabwe"),
   "rule": {"status": "visa_required", "stay_rule": "Usually up to 90 days", "authorization": BR_VIVIS}},
 ]})

# ---------------- Ireland (Embassy of Ireland, Belgium — visa and non-visa required nationalities, 12 May 2025)
IE_URL = "https://assets.ireland.ie/documents/List_of_Visa_Required_Non_Visa_Required_Nationalities_-_May_2025.pdf"
IE_VISA = {"name": "Irish short stay 'C' visa", "url": "https://www.irishimmigration.ie/coming-to-visit-ireland/",
           "where": "Apply online (AVATS) and send your documents to the visa office before travel"}
IE_NOTE = ("Ireland is not in the Schengen area: a Schengen visa or residence card does not let you enter. Holders of a valid Irish residence "
           "permit, an Irish travel document or an EU-family residence card (Art. 10, Directive 2004/38/EC) need no visa.")
save("IE", {
 "source_name": "Embassy of Ireland, Belgium (DFA) — Visa and non-visa required nationalities (updated 12 May 2025)",
 "source_url": IE_URL,
 "summary": "EU/EEA, Swiss and British citizens move freely. About 50 other nationalities visit without a visa (up to 90 days, set at the border). Everyone else needs an Irish visa; a Schengen visa is not valid for Ireland.",
 "same_bloc": L("Austria;Belgium;Bulgaria;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Germany;Greece;Hungary;Italy;Latvia;Lithuania;Luxembourg;Malta;Netherlands;Poland;Portugal;Romania;Slovakia;Slovenia;Spain;Sweden;Iceland;Liechtenstein;Norway;Switzerland;United Kingdom"),
 "default": None,
 "groups": [
  {"passports": L("Andorra;Antigua and Barbuda;Argentina;Australia;Bahamas;Barbados;Belize;Brazil;Brunei;Canada;Chile;Costa Rica;El Salvador;Fiji;Grenada;Guatemala;Guyana;Hong Kong;Israel;Japan;Kiribati;South Korea;Macao;Malaysia;Maldives;Mexico;Monaco;New Zealand;Nicaragua;Panama;Paraguay;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;San Marino;Seychelles;Singapore;Solomon Islands;Taiwan;Tonga;Tuvalu;Ukraine;United Arab Emirates;United States;Uruguay;Vatican"),
   "rule": {"status": "visa_free", "max_stay_days": 90, "stay_rule": "Up to 90 days, as stamped by the immigration officer", "notes": IE_NOTE}},
  {"passports": L("Afghanistan;Albania;Algeria;Angola;Armenia;Azerbaijan;Bahrain;Bangladesh;Belarus;Benin;Bhutan;Bolivia;Bosnia and Herzegovina;Botswana;Burkina Faso;Burundi;Cambodia;Cameroon;Cape Verde;Central African Republic;Chad;Colombia;Comoros;Congo;DR Congo;Ivory Coast;Cuba;Djibouti;Dominica;Dominican Republic;Ecuador;Egypt;Equatorial Guinea;Eritrea;Swaziland;Ethiopia;Gabon;Gambia;Georgia;Ghana;Guinea;Guinea-Bissau;Haiti;Honduras;India;Indonesia;Iran;Iraq;Jamaica;Jordan;Kazakhstan;Kenya;North Korea;Kosovo;Kuwait;Kyrgyzstan;Laos;Lebanon;Lesotho;Liberia;Libya;Madagascar;Malawi;Mali;Marshall Islands;Mauritania;Mauritius;Micronesia;Moldova;Mongolia;Montenegro;Morocco;Mozambique;Myanmar;Namibia;Nauru;Nepal;Niger;Nigeria;North Macedonia;Oman;Pakistan;Palau;Palestine;Papua New Guinea;China;Peru;Philippines;Qatar;Russia;Rwanda;Sao Tome and Principe;Saudi Arabia;Senegal;Serbia;Sierra Leone;Somalia;South Africa;South Sudan;Sri Lanka;Sudan;Suriname;Syria;Tajikistan;Thailand;Timor-Leste;Togo;Trinidad and Tobago;Tunisia;Turkey;Turkmenistan;Uganda;Tanzania;Uzbekistan;Vanuatu;Venezuela;Vietnam;Yemen;Zambia;Zimbabwe"),
   "rule": {"status": "visa_required", "max_stay_days": 90, "stay_rule": "Short stay visa, up to 90 days", "authorization": IE_VISA, "notes": IE_NOTE}},
 ]})

# ---------------- Macao (gov.mo — Immigration clearance of non-residents, last modified 20 Nov 2026)
MO_URL = "https://www.gov.mo/en/services/ps-1474/ps-1474b/"
MO_COND = ["Passport valid at least 90 days beyond your stay", "Return or onward ticket (unless you live in mainland China or Hong Kong)",
           "Money for the stay: MOP 5,000 up to 7 days, 10,000 up to 14, 15,000 up to 21, 20,000 beyond"]
def mo(days, names, stay):
    return {"passports": L(names), "rule": {"status": "visa_free", "max_stay_days": days, "stay_rule": stay, "conditions": MO_COND}}
save("MO", {
 "source_name": "Macao SAR Government Portal — Immigration clearance of non-residents (last modified 20 Nov 2026)",
 "source_url": MO_URL,
 "summary": "88 nationalities are visa-exempt: 30 days by default, 90 days for EU/Schengen and 23 other countries, 14 for Brunei and Kazakhstan, 3 months for Cyprus, Israel, Lebanon and New Zealand, 6 months for British citizens. Others can usually get an entry permit at the checkpoint (MOP 200); Bangladesh, Nepal, Nigeria, Pakistan, Sri Lanka and Vietnam must get a visa in advance.",
 "default": None,
 "groups": [
  mo(30, "Indonesia;Philippines;Australia;Argentina;Belarus;Ecuador;Kiribati;Canada;Russia;Samoa;Chile;Seychelles;Singapore;Malaysia;South Africa;Thailand;Turkey;Namibia;United Arab Emirates;India;United States;Saudi Arabia;Qatar;Kuwait;Bahrain;Oman;Fiji;San Marino", "Up to 30 days"),
  mo(90, "Austria;Belgium;Bulgaria;Croatia;Czech Republic;Denmark;Estonia;Finland;France;Germany;Greece;Hungary;Iceland;Ireland;Italy;Latvia;Liechtenstein;Lithuania;Luxembourg;Malta;Netherlands;Norway;Poland;Portugal;Romania;Slovakia;Slovenia;Spain;Sweden;Switzerland;Albania;Andorra;Bosnia and Herzegovina;Brazil;Cape Verde;Dominica;Egypt;Grenada;Japan;Morocco;South Korea;North Macedonia;Mali;Mauritius;Mexico;Moldova;Mongolia;Montenegro;Armenia;Serbia;Tanzania;Uruguay;Monaco", "Up to 90 days"),
  mo(14, "Brunei;Kazakhstan", "Up to 14 days"),
  mo(90, "Cyprus;Israel;Lebanon;New Zealand", "Up to 3 months"),
  mo(180, "United Kingdom", "Up to 6 months (British citizens with a British passport)"),
  {"passports": L("Bangladesh;Nepal;Nigeria;Pakistan;Sri Lanka;Vietnam"),
   "rule": {"status": "visa_required", "authorization": {"name": "Macao visa", "url": MO_URL, "where": "Apply in advance at a Chinese embassy or consulate"}}},
 ]})


# ---------------- Cyprus: an EU member outside Schengen; Regulation (EU) 2018/1806 sets its visa list too
SCH = json.load(open(os.path.join(OUT, "SCHENGEN.json"), encoding="utf-8"))
CY_NOTE = ("Cyprus is not in the Schengen area yet: days in Cyprus count separately. Cyprus also accepts a valid Schengen visa (type C, two or "
           "more entries) for a stay of up to 90 days in any 180 (Decision 565/2014/EU); not every nationality may use this, so confirm "
           "with a Cyprus consulate.")
save("CY", {
 "source_name": "Regulation (EU) 2018/1806 (common EU visa list, binding on Cyprus) and Decision 565/2014/EU",
 "source_url": SCH["source_url"],
 "summary": "EU/EEA and Swiss citizens move freely. Annex II nationalities visit visa-free for 90 days in any 180. Everyone else needs a Cyprus visa; a valid multiple-entry Schengen visa is usually accepted instead.",
 "same_bloc": [p for p in SCH["same_bloc"] if p != "CY"],
 "keep_dataset": SCH.get("keep_dataset", []),
 "default": {"status": "visa_required", "notes": CY_NOTE,
             "authorization": {"name": "Cyprus short-stay visa (type C)", "url": "https://www.gov.cy/mfa/",
                               "where": "Apply at a Cyprus embassy or consulate (or its visa centre) before travel"}},
 "groups": [{"passports": g["passports"], "rule": {"status": "visa_free", "max_stay_days": 90, "stay_rule": "90 days in any 180-day period (counted for Cyprus alone)",
             "notes": "Biometric passport required for Albania, Bosnia and Herzegovina, Georgia, Kosovo, Moldova, Montenegro, North Macedonia, Serbia, Ukraine."}}
            for g in SCH["groups"] if g["rule"]["status"] == "visa_free"],
})


# ---------------- Sri Lanka (eta.gov.lk, alerts of 25 May 2026)
LK_URL = "https://eta.gov.lk/slvisa/"
LK_ETA = {"name": "Sri Lanka ETA (Electronic Travel Authorization)", "url": "https://eta.gov.lk/slvisa/",
          "steps": ["Apply on eta.gov.lk before travel", "Show the approval at check-in and on arrival"]}
LK_FREE = dict(LK_ETA, fee="Free (tourist ETA)")
LK_SPONSOR = {"name": "Sri Lanka visa through a local sponsor", "url": LK_URL,
              "where": "A sponsor in Sri Lanka applies at the Department of Immigration and Emigration, Battaramulla",
              "documents": ["Sponsor's request letter", "Sponsor's affidavit signed before a Justice of the Peace or lawyer",
                            "Certified copy of the sponsor's ID or passport", "Copy of your passport", "Proof of accommodation"]}
LK_DOUBLE = "Double entry within the 30 days"
save("LK", {
 "source_name": "Department of Immigration and Emigration, Sri Lanka — ETA portal notices (free visas from 25 May 2026)",
 "source_url": LK_URL,
 "summary": "Every foreign visitor needs an ETA before arrival. It is free for 40 countries (30 days, double entry) and for Maldives (90 days), Seychelles and Singapore. Nationals of Afghanistan, Cameroon, Ghana, Ivory Coast, Nigeria, Syria, Taiwan and Kosovo need a local sponsor. Everyone else pays the standard ETA fee.",
 "default": {"status": "eta", "max_stay_days": 30, "stay_rule": "Tourist ETA, 30 days", "authorization": LK_ETA},
 "groups": [
  {"passports": L("Australia;Austria;Bahrain;Belarus;Belgium;Canada;China;Czech Republic;Denmark;Finland;France;Germany;India;Indonesia;Iran;Israel;Italy;Japan;Kazakhstan;Kuwait;Malaysia;Nepal;Netherlands;New Zealand;Norway;Oman;Pakistan;Poland;Qatar;Russia;Saudi Arabia;South Korea;Spain;Sweden;Switzerland;Thailand;Turkey;United Arab Emirates;United Kingdom;United States;Seychelles;Singapore"),
   "rule": {"status": "eta", "max_stay_days": 30, "stay_rule": "30 days, double entry; extendable for the normal visa fee", "conditions": [LK_DOUBLE], "authorization": LK_FREE}},
  {"passports": L("Maldives"), "rule": {"status": "eta", "max_stay_days": 90, "stay_rule": "90 days (bilateral agreement)", "authorization": LK_FREE}},
  {"passports": L("Cameroon;Nigeria;Ivory Coast;Ghana;Afghanistan;Syria"),
   "rule": {"status": "visa_required", "authorization": dict(LK_SPONSOR, documents=LK_SPONSOR["documents"] + ["Police clearance report"])}},
  {"passports": L("Taiwan;Kosovo"), "rule": {"status": "visa_required", "authorization": LK_SPONSOR}},
 ]})

# ---------------- Maldives (Maldives Immigration — tourist visa, updated 2026; IMUGA)
MV_URL = "https://immigration.gov.mv/visa/tourist-visa/"
IMUGA = {"name": "IMUGA Traveller Declaration", "url": "https://imuga.immigration.gov.mv/traveller/declaration", "when": "Within 96 hours before arrival (one per traveller, children too)", "fee": "Free"}
save("MV", {
 "source_name": "Maldives Immigration — Tourist visa (updated 2026)",
 "source_url": MV_URL,
 "summary": "Tourists of every nationality get a visa on arrival without pre-approval, if they meet the entry requirements. Israeli passports are not admitted (from 15 Apr 2025). Every traveller submits the IMUGA Traveller Declaration within 96 hours before arrival.",
 "forms_all": [IMUGA],
 "default": {"status": "visa_on_arrival", "max_stay_days": None, "stay_rule": "Tourist visa granted on arrival; the officer sets the stay",
             "conditions": ["Machine-readable passport valid at least 1 month (no extended passports)",
                            "Confirmed return ticket, a prepaid booking at a registered facility, and enough money for the stay",
                            "Yellow fever certificate if arriving from a country with yellow fever risk"]},
 "groups": [{"passports": L("Israel"), "rule": {"status": "no_admission", "notes": "Entry is not granted on Israeli passports since 15 Apr 2025."}}],
})

# ---------------- Armenia (MFA of Armenia — visa pages; fees valid from 1 Jan 2026)
AM_URL = "https://www.mfa.am/en/visa/"
AM_STAY = "Up to 180 days a year"
AM_VISA = {"name": "Armenian visa (e-visa or from a mission)", "url": "https://evisa.mfa.am/", "fee": "AMD 3,000 (up to 21 days) or AMD 15,000 (up to 120 days)"}
save("AM", {
 "source_name": "Ministry of Foreign Affairs of Armenia — Entry visa, visa-free and invitation-only lists",
 "source_url": AM_URL,
 "summary": "About 65 nationalities enter visa-free for up to 180 days a year (EU, UK, US, Australia, Japan, Korea, the CIS, China, Iran and others). 57 nationalities may apply only at an Armenian mission with an invitation. Everyone else needs a visa (e-visa available). Holders of US, EU/Schengen or GCC residence permits are visa-exempt from 1 Jul 2026 to 1 Jul 2027.",
 "default": {"status": "visa_required", "authorization": AM_VISA,
             "notes": "Holding a valid residence permit of the US, an EU/Schengen state, the UAE, Bahrain, Qatar, Saudi Arabia, Kuwait or Oman (valid 6+ months)? You are visa-exempt for up to 180 days a year from 1 Jul 2026 to 1 Jul 2027 (111 nationalities)."},
 "groups": [
  {"passports": L("Andorra;Australia;Austria;Belgium;Bulgaria;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Germany;Greece;Hungary;Iceland;Ireland;Italy;Japan;Latvia;Liechtenstein;Lithuania;Luxembourg;Malta;Monaco;Montenegro;Netherlands;New Zealand;Norway;Poland;Portugal;Qatar;South Korea;Romania;San Marino;Singapore;Slovakia;Slovenia;Spain;Sweden;Switzerland;Vatican;United Arab Emirates;United Kingdom;United States;Albania;Argentina;Belarus;Brazil;China;Georgia;Hong Kong;Iran;Kazakhstan;Kyrgyzstan;Macao;Panama;Moldova;Russia;Serbia;Tajikistan;Ukraine;Uruguay;Uzbekistan;Ecuador"),
   "rule": {"status": "visa_free", "max_stay_days": 180, "stay_rule": AM_STAY}},
  {"passports": L("Afghanistan;Angola;Bangladesh;Benin;Botswana;Burkina Faso;Burundi;Cameroon;Cape Verde;Central African Republic;Chad;Comoros;Congo;DR Congo;Ivory Coast;Djibouti;Equatorial Guinea;Eritrea;Swaziland;Ethiopia;Gabon;Gambia;Ghana;Guinea;Guinea-Bissau;Kenya;Lesotho;Liberia;Libya;Madagascar;Malawi;Mali;Mauritania;Mauritius;Mozambique;Namibia;Nepal;Niger;Nigeria;Pakistan;Palestine;Rwanda;Sao Tome and Principe;Senegal;Seychelles;Sierra Leone;Somalia;South Sudan;Sri Lanka;Sudan;Syria;Tanzania;Togo;Uganda;Yemen;Zambia;Zimbabwe"),
   "rule": {"status": "visa_required", "authorization": {"name": "Armenian visitor visa (invitation only)", "url": "https://e-request.am/en",
            "where": "Only at an Armenian embassy or consulate, with an invitation registered on e-request.am",
            "fee": "AMD 5,000 consular fee", "documents": ["Invitation on letterhead, signed and sealed", "Copy of your passport", "Visa application form", "Receipt for the consular fee"]},
            "notes": "Does not apply to citizens of these countries who are of Armenian nationality. Residence-permit exemption (1 Jul 2026 to 1 Jul 2027) may apply: see the MFA list."}},
 ]})


# ---------------- Kenya (eTA Kenya — Kenya Citizenship and Immigration (Amendment) Rules, 2025)
KE_URL = "https://www.etakenya.go.ke/general-information"
KE_ETA = {"name": "Kenya Electronic Travel Authorisation (eTA)", "url": "https://www.etakenya.go.ke/",
          "fee": "USD 30 (single entry); USD 20 transit; USD 300 one-year multiple entry; express processing +USD 100",
          "documents": ["Passport valid at least 6 months with a blank page", "Selfie or passport photo", "Email and phone number",
                        "Arrival and departure itinerary", "Accommodation booking"],
          "steps": ["Apply on etakenya.go.ke or the 'Kenya Travel Authorisation' app (one application per person, children too)",
                    "Save or print the approval PDF and show it at departure and on arrival"],
          "processing": "Usually 3 working days; apply at least 2 weeks before travel"}
save("KE", {
 "source_name": "Kenya eTA (Directorate of Immigration Services) — general information and exemptions (Amendment Rules 2025)",
 "source_url": KE_URL,
 "summary": "Every visitor needs an approved eTA (USD 30) before travel, except East African Community citizens (up to 180 days), 44 mostly Commonwealth and African states (90 days) and 28 African states (60 days).",
 "default": {"status": "eta", "authorization": KE_ETA, "stay_rule": "Single entry; the officer sets the stay on arrival"},
 "groups": [
  {"passports": L("Burundi;DR Congo;Rwanda;South Sudan;Tanzania;Uganda"),
   "rule": {"status": "visa_free", "max_stay_days": 180, "stay_rule": "Up to 180 days (East African Community)"}},
  {"passports": L("Barbados;Belize;Botswana;Brunei;Cyprus;Dominica;Eritrea;Swaziland;Ethiopia;Fiji;Gambia;Ghana;Grenada;Guyana;Jamaica;Kiribati;Lesotho;Malaysia;Maldives;Malawi;Mauritius;Mozambique;Namibia;Nauru;Papua New Guinea;Comoros;Samoa;San Marino;Sierra Leone;Singapore;Solomon Islands;South Africa;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Bahamas;Tonga;Trinidad and Tobago;Congo;Tuvalu;Vanuatu;Zambia;Zimbabwe"),
   "rule": {"status": "visa_free", "max_stay_days": 90, "stay_rule": "Up to 90 days, no eTA needed"}},
  {"passports": L("Algeria;Angola;Benin;Burkina Faso;Cape Verde;Cameroon;Central African Republic;Chad;Ivory Coast;Djibouti;Egypt;Equatorial Guinea;Gabon;Guinea;Guinea-Bissau;Liberia;Madagascar;Mali;Mauritania;Morocco;Niger;Nigeria;Sao Tome and Principe;Senegal;Seychelles;Sudan;Togo;Tunisia"),
   "rule": {"status": "visa_free", "max_stay_days": 60, "stay_rule": "Up to 60 days, no eTA needed"}},
 ]})

# ---------------- Argentina, in part (Dirección Nacional de Migraciones — AVE): the nationalities
# that need a visa but may use the electronic travel authorisation with a US visa
AR_URL = "https://www.migraciones.gob.ar/ave/index.htm"
save("AR", {
 "source_name": "Dirección Nacional de Migraciones (Argentina) — Autorización de Viaje Electrónica (AVE)",
 "source_url": AR_URL,
 "summary": "Tourists may stay up to 3 months, extendable once. About 70 nationalities that need a visa can instead get an electronic travel authorisation (AVE) if they hold a valid US visa. The visa-free list is not confirmed here.",
 "default": None,
 "groups": [
  {"passports": L("Albania;Angola;Antigua and Barbuda;Saudi Arabia;Bahamas;Bahrain;Belize;Benin;Botswana;Brunei;Burkina Faso;Burundi;Bhutan;Cape Verde;Cambodia;Cameroon;Ivory Coast;Cuba;Eritrea;Swaziland;Ethiopia;Philippines;Gabon;Gambia;Ghana;Guinea;Equatorial Guinea;Guinea-Bissau;Indonesia;Marshall Islands;Solomon Islands;Kenya;Kiribati;Kuwait;Laos;Lesotho;Madagascar;Malawi;Maldives;Mauritius;Moldova;Mozambique;Myanmar;Namibia;Nauru;Nepal;Niger;Oman;Palau;Papua New Guinea;Central African Republic;Congo;DR Congo;Rwanda;Samoa;Sao Tome and Principe;Senegal;Seychelles;Sierra Leone;Taiwan;Tanzania;Togo;Tonga;Tuvalu;Uganda;Vanuatu;Vietnam;Djibouti;Zambia;Zimbabwe"),
   "rule": {"status": "visa_required", "max_stay_days": 90, "stay_rule": "Up to 3 months, extendable once",
            "authorization": {"name": "Argentine tourist visa, or the AVE with a US visa", "url": AR_URL,
                              "steps": ["With a valid US visa (B1/B2, J, O, P, E or H-1B): apply online for the AVE instead of a visa (allow 20 working days)",
                                        "Otherwise apply for a tourist visa at an Argentine consulate"],
                              "processing": "AVE: up to 20 working days"},
            "notes": "The AVE is valid 3 months and allows multiple entries. It is suspended for visas issued by Schengen states."}},
 ]})


# ---------------- Georgia (Government Ordinances No 255 and No 256 of 5 June 2015, as published by the MFA):
# the citizens who may stay a full year; everyone else keeps the dataset value, since bilateral agreements
# (e.g. with China) are not in the ordinance
GE_URL = "https://gc-pfiles.mfa.gov.ge/DocFiles/2026/10/29/LegalAct/36/ee578457-0c45-47e0-ba36-8b67c90e3932.pdf"
GE_EVISA = "https://www.evisa.gov.ge/GeoVisa/en/VisaApp"
GE_COND = ["Health or accident insurance covering the whole stay, shown at the border on request (or entry may be refused)"]
GE_256 = ("Holders of a visa or residence permit valid on the day of entry from Australia, Austria, the USA, the UAE, New Zealand, "
          "Bahrain, Belgium, Bulgaria, Germany, Denmark, the UK, Spain, Estonia, Japan, Ireland, Iceland, Israel, Italy, Canada, Qatar, "
          "Cyprus, South Korea, Latvia, Lithuania, Liechtenstein, Luxembourg, Malta, the Netherlands, Norway, Oman, Poland, Portugal, "
          "Romania, Greece, France, Saudi Arabia, Slovakia, Slovenia, Hungary, Finland, Kuwait, Sweden, Switzerland, Czechia or Croatia "
          "may enter without a visa for 90 days in any 180 (Ordinance No 256).")
save("GE", {
 "source_name": "Government of Georgia Ordinances No 255 and No 256 (5 June 2015, amended), published by the Ministry of Foreign Affairs",
 "source_url": GE_URL,
 "summary": "Citizens of 95 countries, including the whole EU (also with an EU ID card), may stay a full year without a visa. Holders of a visa or residence permit of 50 listed countries get 90 days in 180. Others apply for an e-Visa; insurance for the whole stay must be shown at the border.",
 "default": None,
 "groups": [
  {"passports": L("Australia;Austria;Azerbaijan;Albania;United States;Andorra;Antigua and Barbuda;United Arab Emirates;Argentina;New Zealand;Barbados;Bahrain;Bahamas;Belarus;Belgium;Belize;Bosnia and Herzegovina;Botswana;Brazil;Brunei;Bulgaria;Germany;Denmark;United Kingdom;Dominican Republic;El Salvador;Ecuador;Spain;Estonia;Turkey;Turkmenistan;Japan;Ireland;Iceland;Israel;Italy;Canada;Qatar;Cyprus;Colombia;South Korea;Costa Rica;Latvia;Lithuania;Lebanon;Liechtenstein;Luxembourg;Mauritius;Malaysia;Malta;Mexico;Monaco;Moldova;Montenegro;Netherlands;Norway;Oman;Panama;Poland;Portugal;Romania;Russia;Greece;South Africa;San Marino;Saudi Arabia;France;Seychelles;Saint Vincent and the Grenadines;Serbia;Singapore;Slovakia;Slovenia;Armenia;Thailand;Tajikistan;Uzbekistan;Ukraine;Hungary;Finland;Kuwait;Kyrgyzstan;Kazakhstan;Sweden;Switzerland;Czech Republic;Vatican;Croatia;Honduras;Jordan"),
   "rule": {"status": "visa_free", "max_stay_days": 365, "stay_rule": "Up to one full year without a visa",
            "conditions": GE_COND,
            "notes": "EU citizens may also enter with a national ID card that shows name, surname, date of birth and a photo."}},
 ]})

# ---------------- New Zealand (Immigration New Zealand): the visa waiver list and the NZeTA; everyone else
# needs a visitor visa
NZ_WAIVER = "https://www.immigration.govt.nz/visit/what-you-need-to-visit-new-zealand/visa-waiver-countries-and-territories/"
NZ_ETA = {"name": "NZeTA (New Zealand Electronic Travel Authority)", "url": "https://nzeta.immigration.govt.nz/",
          "fee": "From NZD 17 (cheaper in the NZeTA app than online), paid together with the International Visitor Conservation and Tourism Levy",
          "documents": ["The passport you will travel on, valid at least 3 months after you leave New Zealand", "A photo that meets the requirements",
                        "Email address and a card to pay"],
          "steps": ["Apply in the NZeTA app (up to 10 people at once) or on nzeta.immigration.govt.nz (one request per person)",
                    "Wait for approval; the NZeTA is linked to your passport and valid for 2 years"],
          "processing": "Allow 72 hours"}
NZ_COND = ["Passport valid at least 3 months after the date you plan to leave New Zealand",
           "A paid ticket out of New Zealand", "At least NZD 1,000 per month of stay, or NZD 400 per month if accommodation is already paid"]
NZTD = {"name": "New Zealand Traveller Declaration (NZTD)", "url": "https://www.travellerdeclaration.govt.nz/",
        "when": "From 24 hours before your journey starts (by sea: before the ship leaves its last overseas port); free. Not needed when only transiting Auckland airport", "fee": "Free"}
save("NZ", {
 "source_name": "Immigration New Zealand — visa waiver countries and territories, NZeTA, travellers who do not need an NZeTA",
 "source_url": NZ_WAIVER,
 "summary": "Citizens of 60 visa waiver countries and territories need an NZeTA (from NZD 17 plus the tourism levy) and may stay 3 months, UK citizens 6. Australians need neither. Everyone else needs a visitor visa. Every arrival completes the New Zealand Traveller Declaration.",
 "default": {"status": "visa_required", "stay_rule": "As granted on the visitor visa",
             "authorization": {"name": "New Zealand Visitor Visa", "url": "https://www.immigration.govt.nz/process-to-apply/find-a-visa-tool/",
                               "steps": ["Find the visitor visa in Immigration New Zealand's visa tool and apply online before travel"]},
             "notes": "Citizens of China and of Pacific Islands Forum countries travelling from Australia with an eligible Australian visa may be able to use an NZeTA instead."},
 "forms_all": [NZTD],
 "groups": [
  {"passports": L("Australia"),
   "rule": {"status": "visa_free", "max_stay_days": None, "stay_rule": "No visa or NZeTA needed (Australian passport)"}},
  {"passports": L("United Kingdom"),
   "rule": {"status": "eta", "max_stay_days": 180, "stay_rule": "Up to 6 months in any 12", "authorization": NZ_ETA, "conditions": NZ_COND}},
  {"passports": L("Kuwait"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visitor visa",
            "authorization": {"name": "New Zealand Visitor Visa", "url": "https://www.immigration.govt.nz/process-to-apply/find-a-visa-tool/"},
            "notes": "Visa waiver travel is temporarily suspended for Kuwait passports."}},
  {"passports": L("Andorra;Argentina;Austria;Bahrain;Belgium;Brazil;Brunei;Bulgaria;Canada;Chile;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Germany;Greece;Hong Kong;Hungary;Iceland;Ireland;Israel;Italy;Japan;South Korea;Latvia;Liechtenstein;Lithuania;Luxembourg;Macao;Malaysia;Malta;Mauritius;Mexico;Monaco;Netherlands;Norway;Oman;Poland;Portugal;Qatar;Romania;San Marino;Saudi Arabia;Seychelles;Singapore;Slovakia;Slovenia;Spain;Sweden;Switzerland;Taiwan;United Arab Emirates;United States;Uruguay;Vatican"),
   "rule": {"status": "eta", "max_stay_days": 90, "stay_rule": "Up to 3 months (at most 6 months in any 12)", "authorization": NZ_ETA,
            "conditions": NZ_COND,
            "notes": "Some entries have limits: Estonia, Latvia and Lithuania citizens only (not alien passports); Greek passports issued from 1 Jan 2006; Hong Kong on HKSAR or BN(O) passports; Macau on MSAR passports; Taiwan permanent residents on Taiwan passports; Portugal with the right to live there permanently."}},
 ]})

# ---------------- Moldova (Ministry of Foreign Affairs — visa regime for foreigners; visa types and requirements)
MD_URL = "https://mfa.gov.md/en/content/visa-regime-foreigners"
MD_VISA = {"name": "Moldovan short-stay visa (type C)", "url": "https://www.evisa.gov.md/", "fee": "EUR 40",
           "documents": ["Application form", "Passport issued in the last 10 years, valid 3 months after leaving",
                         "Colour photo 35 x 45 mm", "Travel medical insurance valid in Moldova, at least EUR 30,000",
                         "Bank statement (not older than 10 days): EUR 30 a day, at least EUR 300", "Accommodation booking or maintenance commitment",
                         "Return ticket"],
           "steps": ["Apply online on evisa.gov.md or at a Moldovan consulate", "Pay the consular fee"]}
MD_NOTE = ("A valid visa (not transit) or residence permit from an EU or Schengen state, the UK, the USA or Canada lets some "
           "nationalities enter without a Moldovan visa; check the MFA list for your nationality.")
save("MD", {
 "source_name": "Ministry of Foreign Affairs of Moldova — visa regime for foreigners; types of visas and requirements",
 "source_url": MD_URL,
 "summary": "Citizens of about 95 countries need no visa (the MFA page does not state the stay limit). Others need a type C visa (EUR 40), applied for on evisa.gov.md; about 65 nationalities also need an invitation from the General Inspectorate for Migration.",
 "default": {"status": "visa_required", "stay_rule": "As granted on the visa", "authorization": MD_VISA, "notes": MD_NOTE},
 "groups": [
  {"passports": L("Albania;United States;Andorra;Antigua and Barbuda;United Arab Emirates;Argentina;Armenia;Australia;Austria;Azerbaijan;Bahamas;Barbados;Belarus;Belgium;Bosnia and Herzegovina;Brazil;Brunei;Bulgaria;Canada;Czech Republic;Chile;Cyprus;Colombia;South Korea;Costa Rica;Croatia;Denmark;Dominican Republic;Greece;Switzerland;Estonia;Finland;France;Georgia;Germany;Grenada;Guatemala;Honduras;Ireland;Iceland;Israel;Italy;Japan;Kazakhstan;Kyrgyzstan;Kiribati;Latvia;Liechtenstein;Lithuania;Luxembourg;North Macedonia;Malaysia;Malta;United Kingdom;Marshall Islands;Mauritius;Mexico;Micronesia;Monaco;Montenegro;Nicaragua;Norway;Palau;Panama;Paraguay;Peru;Poland;Portugal;Romania;Russia;El Salvador;Samoa;San Marino;Serbia;Seychelles;Saint Lucia;Saint Kitts and Nevis;Vatican;Saint Vincent and the Grenadines;Singapore;Slovakia;Slovenia;Solomon Islands;Spain;Sweden;Tajikistan;Netherlands;Timor-Leste;Tonga;Trinidad and Tobago;Turkey;Tuvalu;Ukraine;Hungary;Uruguay;Uzbekistan;Venezuela;Vanuatu;New Zealand;Hong Kong;Macao;Qatar"),
   "rule": {"status": "visa_free", "max_stay_days": None,
            "stay_rule": "No visa needed; the MFA page does not state the stay limit, so check it before a long stay",
            "notes": "Hong Kong and Macao: only holders of SAR passports."}},
  {"passports": L("Afghanistan;Algeria;Angola;Bangladesh;Benin;Myanmar;Bhutan;Botswana;Burkina Faso;Burundi;Cameroon;Central African Republic;Chad;Congo;Ivory Coast;DR Congo;Djibouti;Egypt;Eritrea;Ethiopia;Gambia;Ghana;Guinea;Guinea-Bissau;Equatorial Guinea;Indonesia;Iran;Iraq;Jordan;Kenya;Laos;Lesotho;Lebanon;Liberia;Libya;Malawi;Mali;Mauritania;Morocco;Mozambique;Namibia;Nepal;Niger;Nigeria;North Korea;Pakistan;Philippines;Rwanda;Senegal;Sierra Leone;Somalia;Sri Lanka;Sudan;South Sudan;Suriname;Eswatini;Syria;Tanzania;Togo;Tunisia;Turkmenistan;Uganda;Vietnam;Yemen;Zambia;Zimbabwe;Palestine"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa",
            "authorization": MD_VISA | {"documents": MD_VISA["documents"] + ["Invitation issued by the General Inspectorate for Migration (your host applies in Moldova)"]},
            "notes": "An invitation is not needed with a valid visa (not transit) or residence permit of an EU or Schengen state, the UK, the USA or Canada."}},
 ]})

# ---------------- Jordan, in part (Ministry of Interior — restricted nationalities, updated 29 Nov 2026):
# restricted nationalities need prior approval; the rest keeps the dataset value
JO_URL = "https://moi.gov.jo/En/Pages/Restricted_and_Non_Restricted_Countries_Nationalities"
save("JO", {
 "source_name": "Ministry of Interior of Jordan — restricted and non-restricted nationalities (updated 29 Nov 2026)",
 "source_url": JO_URL,
 "summary": "53 restricted nationalities need prior approval before travelling. Non-restricted nationalities can get a visa on arrival (JOD 40, one month) at Queen Alia airport and the Sheikh Hussein bridge; it is waived with a Jordan Pass bought before arrival for stays of at least 2 nights.",
 "default": None,
 "groups": [
  {"passports": L("Afghanistan;Iran;Papua New Guinea;Pakistan;Sri Lanka;Philippines;Cambodia;Laos;Mongolia;Myanmar;Nepal;Iraq;Yemen;Bangladesh;Ethiopia;Eritrea;Central African Republic;Angola;Uganda;Botswana;Benin;Burkina Faso;Burundi;Chad;Tanzania;Togo;Djibouti;DR Congo;Zambia;Ivory Coast;Senegal;Sierra Leone;Somalia;Gabon;Gambia;Ghana;Guinea;Equatorial Guinea;Guinea-Bissau;Cameroon;Congo;Liberia;Mali;Madagascar;Comoros;Mauritania;Mozambique;Namibia;Niger;Nigeria;Sudan;Belize;Cuba"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa",
            "authorization": {"name": "Jordanian visa with prior approval (Ministry of Interior e-visa)",
                              "url": "https://eservices.moi.gov.jo/MOI_EVISA/faces/Pages/Runnables/login.jsf",
                              "fee": "JOD 2 service fee per invited person, plus a JOD 1,000 financial guarantee",
                              "steps": ["A host in Jordan or the traveller applies on the Ministry of Interior e-visa portal, from outside Jordan",
                                        "An interview may be held at the nearest Jordanian embassy"]},
            "notes": "Restricted nationals cannot use the visa fee waiver of the Jordan Pass."}},
 ]})


# ---------------- Mauritius (Passport and Immigration Office — visa requirement country-wise, 2025)
MU_URL = "https://passport.govmu.org/passport/wp-content/uploads/2021/03/Visa-Requirement-Country-2025.pdf"
MU_COND = ["Passport valid beyond the intended stay", "Return ticket to your country of origin or residence",
           "Confirmed hotel booking or sponsorship for accommodation", "Enough money for the stay", "No paid work without a residence permit"]
MU_FORM = {"name": "Mauritius All-in-One Travel Digital Form", "url": "https://safemauritius.govmu.org/",
           "when": "Online form linked from the Passport and Immigration Office's travel requirements", "fee": "Free"}
MU_VISA = {"name": "Mauritian entry visa", "url": "https://passport.govmu.org/passport/?page_id=587",
           "steps": ["Apply to the Passport and Immigration Office (or a Mauritian mission) before travelling"]}
save("MU", {
 "source_name": "Passport and Immigration Office, Mauritius — Visa Requirement Country-wise (2025) and Travel Requirements",
 "source_url": MU_URL,
 "summary": "Most nationalities need no visa or get a free visa on arrival for 60 days (two weeks for a few). Afghanistan, Bangladesh, Iraq, Laos, Libya, Mali, North Korea, Pakistan, Palestine, Somalia, Sudan, South Sudan, Syria and Yemen need a visa before travel. Taiwan passports are not recognised but get 60 days on arrival.",
 "default": None,
 "forms_all": [MU_FORM],
 "groups": [
  {"passports": L("Angola;Antigua and Barbuda;Argentina;Australia;Austria;Bahamas;Bahrain;Barbados;Belgium;Belize;Benin;Botswana;Brazil;Brunei;Bulgaria;Burundi;Canada;Cape Verde;Chad;Chile;China;Congo;DR Congo;Croatia;Cyprus;Czech Republic;Denmark;Dominica;Egypt;Estonia;Fiji;Finland;France;Gabon;Gambia;Georgia;Germany;Ghana;Greece;Grenada;Hong Kong;Hungary;Iceland;India;Ireland;Israel;Italy;Jamaica;Japan;Kenya;Kiribati;South Korea;Kuwait;Latvia;Lesotho;Liechtenstein;Lithuania;Luxembourg;Macao;Malawi;Malaysia;Maldives;Malta;Mexico;Monaco;Mozambique;Namibia;Nauru;Netherlands;New Zealand;Norway;Oman;Papua New Guinea;Paraguay;Poland;Portugal;Qatar;Romania;Rwanda;Russia;Samoa;San Marino;Saudi Arabia;Seychelles;Sierra Leone;Singapore;Slovenia;Slovakia;Solomon Islands;South Africa;Spain;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Suriname;Eswatini;Sweden;Switzerland;Tanzania;Tonga;Trinidad and Tobago;Tunisia;Turkey;Tuvalu;Uganda;Ukraine;United Arab Emirates;United Kingdom;United States;Vanuatu;Vatican;Zambia;Zimbabwe"),
   "rule": {"status": "visa_free", "max_stay_days": None, "stay_rule": "No visa required; the officer sets the stay", "conditions": MU_COND}},
  {"passports": L("Albania;Andorra;Armenia;Azerbaijan;Belarus;Bhutan;Bolivia;Bosnia and Herzegovina;Burkina Faso;Cambodia;Cameroon;Colombia;Central African Republic;Costa Rica;Ivory Coast;Cuba;Djibouti;Dominican Republic;Ecuador;El Salvador;Equatorial Guinea;Eritrea;Ethiopia;Guinea;Guinea-Bissau;Guatemala;Haiti;Honduras;Indonesia;Jordan;Kazakhstan;Kyrgyzstan;Lebanon;Liberia;North Macedonia;Mauritania;Marshall Islands;Micronesia;Moldova;Mongolia;Morocco;Nepal;Nicaragua;Niger;Palau;Panama;Peru;Philippines;Sao Tome and Principe;Senegal;Serbia;Montenegro;Sri Lanka;Tajikistan;Taiwan;Thailand;Timor-Leste;Togo;Turkmenistan;Uzbekistan;Uruguay;Venezuela;Vietnam"),
   "rule": {"status": "visa_on_arrival", "max_stay_days": 60, "stay_rule": "Visa on arrival for 60 days", "conditions": MU_COND,
            "notes": "Taiwan passports are not recognised by Mauritius; their holders may be granted a 60-day visa on arrival."}},
  {"passports": L("Algeria;Comoros;Iran;Madagascar;Myanmar;Nigeria"),
   "rule": {"status": "visa_on_arrival", "max_stay_days": 14, "stay_rule": "Visa on arrival for two weeks", "conditions": MU_COND}},
  {"passports": L("Afghanistan;Bangladesh;Iraq;North Korea;Laos;Libya;Mali;Pakistan;Palestine;Somalia;Sudan;South Sudan;Syria;Yemen"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa", "authorization": MU_VISA, "conditions": MU_COND}},
 ]})

# ---------------- Kazakhstan (Ministry of Foreign Affairs — visa regime for foreign citizens, ordinary passports)
KZ_URL = "https://www.gov.kz/org/mfa/activities/34747?parentId=3053&lang=en"
KZ_VISA = {"name": "Kazakh visa", "url": KZ_URL, "steps": ["Apply through a Kazakh embassy or consulate before travelling"]}
def kz(days, rule=None):
    return {"status": "visa_free", "max_stay_days": days, "stay_rule": rule or f"Visa-free up to {days} days"}
save("KZ", {
 "source_name": "Ministry of Foreign Affairs of Kazakhstan — visa regime for foreign citizens (ordinary passports)",
 "source_url": KZ_URL,
 "summary": "Most of Europe, the Americas' larger states, the Gulf and East Asia enter visa-free for 30 days; CIS neighbours, Turkey and Mongolia for 90; India, Iran, Hong Kong and Macao for 14. Others need a visa.",
 "default": None,
 "groups": [
  {"passports": L("Azerbaijan;Armenia"), "rule": kz(90, "Visa-free up to 90 days within 180")},
  {"passports": L("Albania;Andorra;Belarus;Georgia;Kyrgyzstan;Moldova;Mongolia;Russia;San Marino;Saint Kitts and Nevis;Tajikistan;Turkey;Uzbekistan;Ukraine"), "rule": kz(90)},
  {"passports": L("Dominican Republic"), "rule": kz(60)},
  {"passports": L("Barbados"), "rule": kz(28)},
  {"passports": L("Hong Kong;Macao;India;Iran"), "rule": kz(14)},
  {"passports": L("Australia;Austria;Argentina;Bahrain;Belgium;Bulgaria;Brazil;Vatican;United Kingdom;Hungary;Vietnam;Germany;Greece;Denmark;Israel;Indonesia;Ireland;Iceland;Spain;Italy;Canada;Cyprus;China;Colombia;South Korea;Kuwait;Latvia;Lithuania;Liechtenstein;Luxembourg;Malaysia;Maldives;Malta;Morocco;Mexico;Monaco;Netherlands;Nicaragua;New Zealand;Norway;United Arab Emirates;Oman;Poland;Portugal;Romania;Saudi Arabia;Seychelles;Serbia;Singapore;Slovakia;Slovenia;United States;Thailand;Philippines;Finland;France;Croatia;Czech Republic;Chile;Switzerland;Sweden;Ecuador;Estonia;Japan"), "rule": kz(30)},
  {"passports": L("Mauritius"), "rule": {"status": "visa_on_arrival", "max_stay_days": None, "stay_rule": "Visa on arrival"}},
  {"passports": L("Algeria;Angola;Antigua and Barbuda;Afghanistan;Bahamas;Bangladesh;Belize;Benin;Myanmar;Bolivia;Bosnia and Herzegovina;Botswana;Brunei;Burkina Faso;Burundi;Bhutan;Vanuatu;Venezuela;Timor-Leste;Gabon;Haiti;Guyana;Gambia;Ghana;Guatemala;Guinea-Bissau;Guinea;Honduras;Grenada;Djibouti;Dominica;Egypt;Zambia;Zimbabwe;Jordan;Iraq;Yemen;Cape Verde;Cambodia;Cameroon;Kenya;Kiribati;North Korea;Comoros;Congo;DR Congo;Costa Rica;Ivory Coast;Cuba;Laos;Lesotho;Liberia;Lebanon;Mauritania;Madagascar;Malawi;Mali;Marshall Islands;Micronesia;Mozambique;Namibia;Nauru;Nepal;Niger;Nigeria;Pakistan;Palau;Panama;Papua New Guinea;Paraguay;Peru;Rwanda;Samoa;Sao Tome and Principe;North Macedonia;Eswatini;Senegal;Saint Lucia;Saint Vincent and the Grenadines;Syria;Somalia;Solomon Islands;Sudan;Suriname;Sierra Leone;Tanzania;Togo;Tonga;Trinidad and Tobago;Tuvalu;Tunisia;Turkmenistan;Uganda;Uruguay;Fiji;Central African Republic;Chad;Montenegro;Sri Lanka;Equatorial Guinea;El Salvador;Eritrea;Ethiopia;South Africa;South Sudan;Jamaica"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa", "authorization": KZ_VISA}},
 ]})

# ---------------- Seychelles (Immigration and Civil Status — visiting Seychelles, visitor's permit): no visa for anyone,
# a visitor's permit on arrival, and an electronic travel authorisation before departure for every visitor
SC_URL = "https://www.ics.gov.sc/permits/visitors-permit"
save("SC", {
 "source_name": "Immigration and Civil Status Division, Seychelles — Visiting Seychelles and Visitor's Permit",
 "source_url": SC_URL,
 "summary": "No visa is needed. Every visitor needs a Seychelles Electronic Travel Authorisation before departure and gets a free visitor's permit for up to 3 months on arrival, extendable to 12 months.",
 "default": {"status": "eta", "max_stay_days": 90,
             "stay_rule": "Visitor's permit for up to 3 months, extendable by 3 months at a time to 12 months (SCR 5,000 per extension)",
             "conditions": ["Passport valid until you are back in your country of origin or residence",
                            "Return or onward ticket", "Confirmed accommodation",
                            "Enough money for the stay (at least USD 150 a day)"],
             "authorization": {"name": "Seychelles Electronic Travel Authorisation (ETA)", "url": "https://seychelles.govtas.com/",
                               "steps": ["Apply on seychelles.govtas.com or in the Seychelles e-Border app before departing",
                                         "Show the approval at check-in and on arrival"]}},
 "groups": []})


# ---------------- Jamaica (PICA visa unit — visa requirements for foreigners entering Jamaica, updated 13 Mar 2025)
JM_URL = "http://embwashington.mfaft.gov.jm/pdf/Country-Listing-March-3-2025.pdf"
JM_PTA = {"name": "Jamaican visa (issued before arrival)", "url": "https://www.pica.gov.jm/immigration/entry-visa-requirements",
          "steps": ["Apply to PICA or a Jamaican embassy, consulate or British High Commission acting for Jamaica before travelling"]}
JM_POE = {"name": "Jamaican visa (issued at the port of entry)", "url": "https://www.pica.gov.jm/immigration/entry-visa-requirements",
          "steps": ["Get the visa on arrival at the airport or seaport"]}
JM_VAX = "Proof of vaccination against measles, rubella and polio"
JM_VISA4 = "A valid USA, Canada, UK or Schengen visa"
def jm(days, rule=None, cond=None, notes=None):
    r = {"status": "visa_free", "max_stay_days": days, "stay_rule": rule or (f"Up to {days} days without a visa" if days else "No visa needed")}
    if cond: r["conditions"] = cond
    if notes: r["notes"] = notes
    return r
save("JM", {
 "source_name": "Passport, Immigration & Citizenship Agency (PICA), Jamaica — visa requirements country listing (updated 13 Mar 2025)",
 "source_url": JM_URL,
 "summary": "Most Commonwealth citizens, the Americas' larger states and Western Europe need no visa (30 or 90 days; the USA 6 months). Some Eastern European and Central Asian nationalities need a US, Canadian, UK or Schengen visa and vaccination proof. Others need a visa before arrival or at the port of entry.",
 "default": None,
 "groups": [
  {"passports": L("Belgium;Brazil;Chile;Denmark;Finland;Germany;Iceland;Israel;Italy;South Korea;Liechtenstein;Luxembourg;Mexico;Netherlands;Norway;Russia;San Marino;Spain;Sweden;Switzerland;Turkey;Ireland"),
   "rule": jm(90, "Up to 90 days for tourism or short business")},
  {"passports": L("United States"), "rule": jm(180, "Up to 6 months")},
  {"passports": L("Dominican Republic"), "rule": jm(180, "Up to 180 days for tourism, business or transit")},
  {"passports": L("Argentina;Austria;Colombia;Costa Rica;Czech Republic;Ecuador;France;Greece;Hungary;Japan;Monaco;Panama;Poland;Portugal;Slovakia;Ukraine;Uruguay;Venezuela;El Salvador;Guatemala"),
   "rule": jm(30)},
  {"passports": L("China;Hong Kong;Macao"), "rule": jm(30, "Up to 30 days, for tourism only")},
  {"passports": L("Albania;Belarus;Bosnia and Herzegovina;Bulgaria;Croatia;Kazakhstan;North Macedonia;Moldova;Montenegro;Romania;Serbia"),
   "rule": jm(30, "Up to 30 days as a tourist", [JM_VISA4, JM_VAX])},
  {"passports": L("Estonia;Latvia;Lithuania;Slovenia"), "rule": jm(30, "Up to 30 days as a tourist", [JM_VAX])},
  {"passports": L("Bolivia;Paraguay;Peru"), "rule": jm(30, "Up to 30 days as a tourist", ["Proof of vaccination against yellow fever"])},
  {"passports": L("Honduras"), "rule": jm(30, "Up to 30 days as a tourist", [JM_VISA4])},
  {"passports": L("Antigua and Barbuda;Australia;Bahamas;Bangladesh;Barbados;Belize;Botswana;Brunei;Canada;Cyprus;Dominica;Fiji;Gambia;Ghana;Grenada;Guyana;India;Kenya;Kiribati;Lesotho;Malawi;Malaysia;Malta;Mauritius;Mozambique;Namibia;Nauru;New Zealand;Papua New Guinea;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;Seychelles;Sierra Leone;Singapore;Solomon Islands;South Africa;Suriname;Eswatini;Tonga;Trinidad and Tobago;Tuvalu;Uganda;United Kingdom;Tanzania;Vanuatu;Zambia"),
   "rule": jm(None, "No visa needed; the officer sets the stay")},
  {"passports": L("Andorra;Armenia;Azerbaijan;Georgia;Kyrgyzstan;Tajikistan;Turkmenistan;Uzbekistan"),
   "rule": {"status": "visa_on_arrival", "stay_rule": "Visa issued at the port of entry", "authorization": JM_POE}},
  {"passports": L("United Arab Emirates"),
   "rule": {"status": "visa_on_arrival", "max_stay_days": 90, "stay_rule": "Visa at the port of entry, up to 90 days", "authorization": JM_POE}},
  {"passports": L("Kosovo;Palestine;Taiwan"),
   "rule": {"status": "visa_on_arrival", "stay_rule": "Visa issued at the port of entry", "authorization": JM_POE,
            "conditions": ["An Affidavit of Identity, completed before travelling"]}},
  {"passports": L("Afghanistan;Algeria;Angola;Bahrain;Benin;Bhutan;Burkina Faso;Burundi;Cameroon;Cambodia;Cape Verde;Central African Republic;Chad;Comoros;DR Congo;Ivory Coast;Cuba;Djibouti;Egypt;Equatorial Guinea;Eritrea;Ethiopia;Gabon;Guinea;Guinea-Bissau;Haiti;Indonesia;Iran;Iraq;Jordan;North Korea;Kuwait;Laos;Lebanon;Liberia;Libya;Madagascar;Maldives;Mali;Micronesia;Marshall Islands;Mauritania;Mongolia;Morocco;Myanmar;Nepal;Nicaragua;Niger;Nigeria;Oman;Pakistan;Palau;Philippines;Qatar;Rwanda;Sao Tome and Principe;Saudi Arabia;Senegal;Somalia;Sri Lanka;Sudan;South Sudan;Syria;Thailand;Timor-Leste;Togo;Tunisia;Vietnam;Yemen;Zimbabwe"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa", "authorization": JM_PTA}},
 ]})

# ---------------- Panama (Servicio Nacional de Migración — visa classification by ordinary passport, Oct 2026)
PA_URL = "https://www.migracion.gob.pa/wp-content/uploads/2026/10/NacionalesquerequierenVisadeAcuerdoaPasaporteordinario.pdf"
PA_VISA = {"name": "Panamanian visa", "url": "https://www.migracion.gob.pa/",
           "steps": ["Apply at a Panamanian consulate or through the Servicio Nacional de Migración before travelling"]}
save("PA", {
 "source_name": "Servicio Nacional de Migración de Panamá — Clasificación de visas, pasaporte ordinario (Oct 2026)",
 "source_url": PA_URL,
 "summary": "About 120 nationalities need no visa for Panama; about 75 (including China, India, most of Africa and Central Asia) need one before travelling.",
 "default": None,
 "groups": [
  {"passports": L("Germany;Andorra;Antigua and Barbuda;Saudi Arabia;Argentina;Armenia;Australia;Austria;Bahamas;Barbados;Belarus;Belgium;Belize;Bhutan;Bolivia;Bosnia and Herzegovina;Botswana;Brazil;Brunei;Bulgaria;Cambodia;Canada;Chile;Cyprus;Colombia;Comoros;Costa Rica;Croatia;Denmark;Dominica;Ecuador;El Salvador;United Arab Emirates;Slovakia;Slovenia;Spain;United States;Estonia;Russia;Fiji;Finland;France;Grenada;Greece;Guatemala;Guyana;Honduras;Hungary;Ireland;Iceland;Marshall Islands;Solomon Islands;Israel;Italy;Jamaica;Japan;Kiribati;Kuwait;Latvia;Liechtenstein;Lithuania;Luxembourg;North Macedonia;Madagascar;Malaysia;Maldives;Malta;Mauritius;Mexico;Micronesia;Monaco;Mongolia;Montenegro;Namibia;Nauru;Nicaragua;Norway;New Zealand;Netherlands;Palau;Papua New Guinea;Paraguay;Peru;Poland;Portugal;Qatar;United Kingdom;Czech Republic;South Korea;Moldova;Dominican Republic;Romania;Saint Kitts and Nevis;Samoa;San Marino;Saint Vincent and the Grenadines;Saint Lucia;Vatican;Serbia;Seychelles;Singapore;South Africa;Sweden;Switzerland;Thailand;Tonga;Trinidad and Tobago;Turkey;Tuvalu;Ukraine;Uruguay;Vanuatu;Vietnam"),
   "rule": {"status": "visa_free", "max_stay_days": None, "stay_rule": "No visa needed; the officer sets the stay"}},
  {"passports": L("Afghanistan;Albania;Angola;Algeria;Azerbaijan;Bahrain;Bangladesh;Benin;Burkina Faso;Burundi;Cape Verde;Cameroon;Chad;China;Congo;Ivory Coast;Cuba;Djibouti;Egypt;Eritrea;Palestine;Eswatini;Ethiopia;Philippines;Gabon;Gambia;Georgia;Ghana;Guinea;Guinea-Bissau;Equatorial Guinea;Haiti;India;Indonesia;Iran;Iraq;Jordan;Kazakhstan;Kenya;Kyrgyzstan;Kosovo;Lesotho;Lebanon;Liberia;Libya;Malawi;Mali;Morocco;Mauritania;Mozambique;Myanmar;Nepal;Niger;Nigeria;Oman;Pakistan;Syria;Central African Republic;Laos;DR Congo;North Korea;Tanzania;Rwanda;Sao Tome and Principe;Senegal;Sierra Leone;Somalia;Sri Lanka;Sudan;South Sudan;Suriname;Tajikistan;Timor-Leste;Togo;Tunisia;Turkmenistan;Uganda;Uzbekistan;Venezuela;Yemen;Zambia;Zimbabwe"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa", "authorization": PA_VISA}},
 ]})

# ---------------- Uruguay (Ministerio del Interior — régimen de visas de admisión, 19 Aug 2025)
UY_URL = "https://www.gub.uy/ministerio-interior/comunicacion/publicaciones/regimen-visas-admision"
UY_VISA = {"name": "Uruguayan consular visa (needs prior authorisation)", "url": UY_URL,
           "steps": ["Apply at a Uruguayan consulate; the visa needs prior authorisation from Uruguay"]}
UY_VR = {"status": "visa_required", "stay_rule": "As granted on the visa", "authorization": UY_VISA}
UY_GATES = "the first entry is through Carrasco airport, the port of Montevideo or Colonia, or Laguna del Sauce airport"
save("UY", {
 "source_name": "Ministerio del Interior, Uruguay — Régimen de visas de admisión (19 Aug 2025)",
 "source_url": UY_URL,
 "summary": "The Americas, Europe and many other states need no visa for up to 90 days. About 110 nationalities need a consular visa with prior authorisation; holders of some US, Canadian, UK or Schengen visas are exempt (China, India, the Dominican Republic).",
 "default": None,
 "groups": [
  {"passports": L("Germany;Andorra;Argentina;Armenia;Australia;Austria;Bahamas;Barbados;Belgium;Belize;Bolivia;Brazil;Bulgaria;Canada;Czech Republic;Chile;Cyprus;Colombia;Costa Rica;Croatia;Denmark;Ecuador;El Salvador;United Arab Emirates;Slovakia;Slovenia;Spain;United States;Estonia;Finland;France;Georgia;Greece;United Kingdom;Grenada;Guatemala;Honduras;Hungary;Ireland;Iceland;Israel;Italy;Jamaica;Japan;Liechtenstein;Lithuania;Luxembourg;Malta;Mexico;Monaco;Mongolia;Montenegro;Nicaragua;Norway;New Zealand;Netherlands;Panama;Paraguay;Peru;Poland;Portugal;Qatar;Romania;Saint Kitts and Nevis;San Marino;Vatican;Serbia;Seychelles;Singapore;South Africa;Sweden;Switzerland;Trinidad and Tobago;Turkey;Ukraine;Venezuela;Malaysia;Macao;South Korea;Dominica;Guyana;Latvia;Russia;Saint Vincent and the Grenadines"),
   "rule": {"status": "visa_free", "max_stay_days": 90, "stay_rule": "No visa needed for up to 90 days (longer stays or work need prior consultation)"}},
  {"passports": L("Hong Kong"), "rule": {"status": "visa_free", "max_stay_days": 90, "stay_rule": "No visa needed for up to 90 days",
                                          "notes": "Only on HKSAR passports (showing HKSAR or OVERSEAS); otherwise a visa is needed."}},
  {"passports": L("China"), "rule": UY_VR | {"notes": f"Not needed with a valid US, Canadian, UK or EU visa, if {UY_GATES}."}},
  {"passports": L("India"), "rule": UY_VR | {"notes": f"Not needed for chip passports with a valid US, Canadian, UK or Schengen visa, travelling for tourism, business or conferences, if {UY_GATES}."}},
  {"passports": L("Dominican Republic"), "rule": UY_VR | {"notes": "Not needed with a US or UK visa valid at least 6 more months."}},
  {"passports": L("Taiwan"), "rule": UY_VR | {"notes": "A travel certificate is required (since 5 Dec 2018)."}},
  {"passports": L("Palestine"), "rule": UY_VR | {"notes": "Granted only after prior consultation."}},
  {"passports": L("Afghanistan;Albania;Antigua and Barbuda;Saudi Arabia;Algeria;Azerbaijan;Bahrain;Bangladesh;Belarus;Benin;Bhutan;Bosnia and Herzegovina;Botswana;Brunei;Burkina Faso;Burundi;Cape Verde;Cambodia;Cameroon;Central African Republic;Chad;Comoros;Congo;DR Congo;North Korea;Ivory Coast;Cuba;Djibouti;Egypt;Eritrea;Ethiopia;Fiji;Philippines;Gabon;Gambia;Ghana;Guinea;Guinea-Bissau;Equatorial Guinea;Haiti;Indonesia;Iraq;Iran;Jordan;Kazakhstan;Kenya;Kiribati;Kuwait;Kyrgyzstan;Laos;Lesotho;Lebanon;Liberia;Libya;North Macedonia;Madagascar;Malawi;Maldives;Mali;Morocco;Marshall Islands;Mauritius;Mauritania;Micronesia;Moldova;Mozambique;Myanmar;Namibia;Nauru;Nepal;Niger;Nigeria;Oman;Palau;Papua New Guinea;Pakistan;Rwanda;Solomon Islands;Samoa;Saint Lucia;Sao Tome and Principe;Senegal;Sierra Leone;Syria;Somalia;Sri Lanka;Sudan;Suriname;Eswatini;Tajikistan;Tanzania;Thailand;Togo;Tonga;Tunisia;Turkmenistan;Tuvalu;Uganda;Uzbekistan;Vanuatu;Vietnam;Yemen;Zambia;Zimbabwe"),
   "rule": UY_VR},
 ]})

# ---------------- Belarus, in part (Ministry of Foreign Affairs — visa-free travel): agreements and the unilateral
# regime for 38 European states; others (e.g. the 30-day airport regime) keep the dataset value
BY_URL = "https://mfa.gov.by/en/visa/freemove/general/"
BY_EU_URL = "https://mfa.gov.by/en/visa/freemove/europe/"
def by(days, rule=None, notes=None):
    r = {"status": "visa_free", "max_stay_days": days, "stay_rule": rule or (f"Up to {days} days without a visa" if days else "No visa needed (bilateral agreement)")}
    if notes: r["notes"] = notes
    return r
BY_EU = ("Under the unilateral regime for European citizens: enter at any international road or rail crossing, as many times as you like "
         "until 31 Dec 2027, at most 90 days a calendar year. You may also transit through Belarusian airports to third countries, except Russia.")
save("BY", {
 "source_name": "Ministry of Foreign Affairs of Belarus — visa-free travel (agreements; visa-free entry for citizens of European countries)",
 "source_url": BY_URL,
 "summary": "CIS neighbours enter without a visa under agreements, and about 35 more states for 15 to 183 days. Citizens of 38 European states may enter visa-free by road or rail for 30 days (Poland, Lithuania, Latvia 90) until the end of 2027. Others may use the 30-day airport regime or need a visa.",
 "default": None,
 "groups": [
  {"passports": L("Armenia;Azerbaijan;Georgia;Kazakhstan;Kyrgyzstan;Moldova;Russia;Tajikistan;Ukraine;Uzbekistan"),
   "rule": by(None, "No visa needed (bilateral agreement); the MFA list gives no stay limit")},
  {"passports": L("Antigua and Barbuda;Cuba;Ecuador;Indonesia;Laos;Myanmar;Oman;Malaysia;Qatar;Micronesia;Saint Kitts and Nevis;Saint Vincent and the Grenadines;Serbia;Turkey;Vanuatu;Vietnam"), "rule": by(30)},
  {"passports": L("Albania"), "rule": by(30, "Up to 30 days per entry, at most 90 days a calendar year")},
  {"passports": L("China;Macao"), "rule": by(30, "Up to 30 days per entry, at most 90 days a calendar year")},
  {"passports": L("Hong Kong"), "rule": by(30, "Up to 30 days per stay")},
  {"passports": L("Barbados"), "rule": by(28)},
  {"passports": L("Dominica"), "rule": by(21, "Up to 21 days for tourism", "A return air ticket is required.")},
  {"passports": L("Iran"), "rule": by(15)},
  {"passports": L("Brazil;Colombia;Mongolia;Nicaragua;Venezuela;Haiti;United Arab Emirates"), "rule": by(90)},
  {"passports": L("Argentina"), "rule": by(90, "Up to 90 consecutive days from the first entry in a calendar year")},
  {"passports": L("Israel"), "rule": by(90, "Up to 90 days in any 180")},
  {"passports": L("Seychelles"), "rule": by(90, None, "A return ticket and proof of funds are required.")},
  {"passports": L("Panama"), "rule": by(180)},
  {"passports": L("Mexico"), "rule": by(180, None, "Conditions apply (e.g. a valid visa or residence of Canada, the US, Japan, the UK or a Schengen state); the border decides.")},
  {"passports": L("Peru"), "rule": by(183, "Up to 183 days for tourism")},
  {"passports": L("Poland;Lithuania;Latvia"), "rule": by(90, "Up to 90 days from entry (European visa-free regime)", BY_EU)},
  {"passports": L("Andorra;Austria;Belgium;Bosnia and Herzegovina;Bulgaria;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Germany;Greece;Hungary;Iceland;Ireland;Italy;Liechtenstein;Luxembourg;Malta;Monaco;North Macedonia;Netherlands;Norway;Portugal;Romania;San Marino;Slovakia;Slovenia;Spain;Switzerland;Sweden;United Kingdom;Vatican"),
   "rule": by(30, "Up to 30 days from entry (European visa-free regime)", BY_EU)},
 ]})

# ---------------- Monaco and San Marino: no visa of their own; the Schengen rules decide (own government pages)
def schengen_for(code, source_name, source_url, summary, max_days, stay_rule, note, bloc=True):
    groups = [{"passports": g["passports"], "rule": {"status": "visa_free", "max_stay_days": max_days, "stay_rule": stay_rule, "notes": note}}
              for g in SCH["groups"] if g["rule"]["status"] == "visa_free"]
    if not bloc:  # EU/EEA citizens are visa-free too, but the country's own stay limit applies to them
        groups.append({"passports": [p for p in SCH["same_bloc"] if p != code],
                       "rule": {"status": "visa_free", "max_stay_days": max_days, "stay_rule": stay_rule, "notes": note}})
    save(code, {"source_name": source_name, "source_url": source_url, "summary": summary,
                "same_bloc": SCH["same_bloc"] if bloc else [], "keep_dataset": SCH.get("keep_dataset", []),
                "default": {"status": "visa_required", "notes": note,
                            "authorization": {"name": "Schengen short-stay visa (type C)", "url": SCH["default"]["authorization"]["url"],
                                              "where": "Apply at the embassy of the Schengen country where you will first enter"}},
                "groups": groups})
schengen_for("MC", "Government of Monaco — Staying in Monaco (Service Public) and Embassy of Monaco in France — Visiting Monaco",
             "https://monservicepublic.gouv.mc/en/themes/transport-and-mobility/travelling-abroad/visit-monaco/staying-in-monaco",
             "Monaco has no visa of its own: EEA and Swiss citizens need only an ID card or passport, and everyone else follows the Schengen rules (visa-free nationalities up to 90 days in 180, others a Schengen visa).",
             90, "90 days in any 180 (Schengen rules)", "Monaco applies the Schengen rules; once in the Schengen area no extra formality is needed to visit Monaco.")
schengen_for("SM", "Department of Foreign Affairs of San Marino — information for visitors",
             "https://www.esteri.sm/pub1/EsteriSM/Servizi-per-utenza/Informazioni-per-chi-visita-SMR.html",
             "San Marino can only be reached through the Schengen area, so the Schengen rules decide who needs a visa. Stays longer than 30 days need a San Marino stay permit from the Gendarmeria (Ufficio Stranieri).",
             30, "Up to 30 days in San Marino without a permit (Schengen rules to get there)",
             "To reach San Marino you cross the Schengen area: you need whatever Schengen entry your passport requires. For more than 30 days, ask the Gendarmeria (Ufficio Stranieri) for a stay permit within the first 30 days.", bloc=False)


# ---------------- Zambia (Department of Immigration — no visa / visa on arrival / visa prior to travel; waiver in force
# from 1 Jan 2025 under SI No 78 of 2024)
ZM_URL = "https://www.zambiaimmigration.gov.zm/nationals-who-dont-require-visa/"
ZM_PORTAL = "https://eservices.zambiaimmigration.gov.zm/#/app/services/Visa"
save("ZM", {
 "source_name": "Department of Immigration, Zambia — nationals who do not require a visa, visa on arrival, visa prior to travel",
 "source_url": ZM_URL,
 "summary": "167 nationalities need no visa (a return air ticket, or enough funds by land). About 30 more get a visa on arrival or online; 51, including India, Nigeria, Pakistan and Vietnam, need approval from the Director General of Immigration before travelling.",
 "default": None,
 "groups": [
  {"passports": L("Albania;Andorra;Angola;Antigua and Barbuda;Argentina;Australia;Austria;Bahamas;Bahrain;Barbados;Belgium;Belize;Bhutan;Bosnia and Herzegovina;Botswana;Brunei;Bulgaria;Canada;Cape Verde;China;Comoros;Costa Rica;Croatia;Cyprus;Czech Republic;Denmark;Dominica;Dominican Republic;Estonia;Fiji;Finland;France;Germany;Greece;Grenada;Guatemala;Guyana;Honduras;Hong Kong;Hungary;Iceland;Iraq;Ireland;Israel;Italy;Jamaica;Japan;Kenya;Kiribati;Kuwait;Laos;Latvia;Lesotho;Liberia;Liechtenstein;Lithuania;Luxembourg;North Macedonia;Madagascar;Malawi;Malaysia;Maldives;Malta;Marshall Islands;Mauritius;Micronesia;Moldova;Monaco;Morocco;Mozambique;Namibia;Nauru;Netherlands;New Zealand;Norway;Oman;Palau;Panama;Papua New Guinea;Poland;Portugal;Qatar;Romania;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;San Marino;Sao Tome and Principe;Saudi Arabia;Serbia;Montenegro;Seychelles;Singapore;Slovakia;Slovenia;Solomon Islands;South Africa;South Korea;Spain;Suriname;Eswatini;Sweden;Switzerland;Tanzania;Tonga;Trinidad and Tobago;Turkey;Tuvalu;Uganda;Ukraine;United Arab Emirates;United Kingdom;United States;Vanuatu;Vatican;Zimbabwe"),
   "rule": {"status": "visa_free", "max_stay_days": None, "stay_rule": "No visa needed; the officer sets the stay",
            "conditions": ["By air: a valid return ticket", "By land or water: enough money for the stay and the departure"]}},
  {"passports": L("Belarus;Bolivia;Brazil;Burundi;Chile;Colombia;DR Congo;Congo;Cuba;Djibouti;Ecuador;El Salvador;Eritrea;Georgia;Ghana;Haiti;Kazakhstan;Mexico;Mongolia;Myanmar;Nicaragua;Paraguay;Peru;Russia;Rwanda;Thailand;Uruguay;Venezuela"),
   "rule": {"status": "visa_on_arrival", "stay_rule": "Visa on arrival at any port of entry",
            "authorization": {"name": "Zambian visa (on arrival or online)", "url": ZM_PORTAL,
                              "steps": ["Get the visa on arrival at any port of entry, or apply online on the eServices portal before travelling"]}}},
  {"passports": L("Afghanistan;Algeria;Armenia;Azerbaijan;Bangladesh;Benin;Burkina Faso;Cambodia;Cameroon;Central African Republic;Chad;Egypt;Equatorial Guinea;Ethiopia;Gabon;Gambia;Guinea-Bissau;Guinea;India;Indonesia;Iran;Ivory Coast;Jordan;North Korea;Kyrgyzstan;Lebanon;Libya;Macao;Mali;Mauritania;Nepal;Niger;Nigeria;Pakistan;Palestine;Philippines;Senegal;Sierra Leone;Somalia;South Sudan;Sri Lanka;Sudan;Syria;Tajikistan;Timor-Leste;Togo;Tunisia;Turkmenistan;Uzbekistan;Vietnam;Yemen"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa",
            "authorization": {"name": "Zambian visa with prior approval", "url": ZM_PORTAL,
                              "steps": ["Apply online on the eServices portal to the Director General of Immigration before travelling",
                                        "Travel only once you have the letter of approval"]}}},
 ]})

# ---------------- Dominican Republic, forms only (MIREX — embassy in the USA, FAQ): the e-Ticket every traveller files;
# the visa lists published by MIREX date from 2015, so the rows keep the dataset value
save("DO", {
 "source_name": "Ministry of Foreign Affairs (MIREX), Dominican Republic — frequently asked questions (Embassy in the USA)",
 "source_url": "https://usa.mirex.gob.do/preguntas-frecuentes/",
 "summary": "Every traveller entering or leaving must fill in the free e-Ticket (migration and customs form). The tourist card is included in the air ticket; a return ticket is required. Holders of a valid US, Canadian, UK or Schengen visa or residence need no extra visa. Who else needs a visa is not confirmed here.",
 "default": None,
 "forms_all": [{"name": "Dominican Republic e-Ticket (migration and customs form)", "url": "https://eticket.migracion.gob.do/",
                "when": "Before passing migration on arrival and on departure; one person may file for up to 7 relatives", "fee": "Free"}],
 "groups": []})


# ---------------- Tanzania, in part (Immigration Services Department — Tanzania Visa Guidelines, Sept 2026): the
# explicit visa-on-arrival and referral lists. The visa-free group is defined by EAC/SADC/Commonwealth membership,
# which overlaps the explicit list for some states, so Commonwealth members on it keep the dataset value.
TZ_URL = "https://www.immigration.go.tz/websiteportal/uploads/information_links/info_link_20260905_214436_f85f520794.pdf"
TZ_COND = ["Passport valid at least 6 months with an unused visa page", "Return ticket, shown on arrival"]
TZ_VISA = {"name": "Tanzania Ordinary Visa (online or on arrival)", "url": "https://visa.immigration.go.tz/", "fee": "USD 50",
           "documents": ["Copy of the passport data page", "Return ticket", "Application and declaration form", "Photo (JPG, max 500 KB)"],
           "steps": ["Apply online (immigration.go.tz → e-Services → e-Visa Application Form) and pay by card, or get the visa on arrival",
                     "Wait for the Visa Grant Notice by email before travelling"],
           "processing": "Up to 10 days online"}
save("TZ", {
 "source_name": "Tanzania Immigration Services Department — Tanzania Visa Guidelines (Sept 2026)",
 "source_url": TZ_URL,
 "summary": "EAC, SADC (except Comoros) and most Commonwealth citizens need no visa. Most others get an Ordinary Visa online or on arrival (USD 50, up to 90 days; US citizens a USD 100 multiple-entry visa). 23 referral nationalities need approval from the Commissioner General before travelling.",
 "default": None,
 "groups": [
  {"passports": L("United States"),
   "rule": {"status": "visa_on_arrival", "max_stay_days": 90, "stay_rule": "Multiple-entry visa valid 1 year, up to 90 days per visit",
            "conditions": TZ_COND, "authorization": TZ_VISA | {"name": "Tanzania Multiple Entry Visa (online or on arrival)", "fee": "USD 100"}}},
  {"passports": L("Albania;Algeria;Andorra;Argentina;Armenia;Australia;Austria;Bahrain;Belarus;Belgium;Benin;Bhutan;Bolivia;Bosnia and Herzegovina;Brazil;Bulgaria;Cape Verde;Cambodia;Canada;Central African Republic;Chile;China;Colombia;Comoros;Congo;Costa Rica;Ivory Coast;Croatia;Cuba;Czech Republic;Denmark;Djibouti;Ecuador;Egypt;Estonia;Ethiopia;Finland;France;Georgia;Germany;Greece;Hungary;Iceland;India;Indonesia;Ireland;Israel;Italy;Japan;Jordan;Kosovo;Kuwait;Liberia;Libya;Lithuania;Luxembourg;Mexico;Monaco;Mongolia;Montenegro;Morocco;Myanmar;Nepal;Netherlands;New Zealand;North Korea;North Macedonia;Norway;Oman;Paraguay;Peru;Philippines;Poland;Portugal;Qatar;Russia;Saudi Arabia;Senegal;Serbia;Slovakia;Slovenia;South Korea;Spain;Sudan;Sweden;Switzerland;Thailand;Tunisia;Turkey;Ukraine;United Arab Emirates;United Kingdom;Uruguay;Venezuela;Vietnam;Dominican Republic;Angola;Azerbaijan;Timor-Leste;El Salvador;Equatorial Guinea;Guatemala;Haiti;Vatican;Honduras;Kazakhstan;Latvia;Liechtenstein;Marshall Islands;Micronesia;Moldova;Palau;Panama;Laos;San Marino;Sao Tome and Principe;Suriname"),
   "rule": {"status": "visa_on_arrival", "max_stay_days": 90, "stay_rule": "Ordinary Visa (single entry), up to 90 days",
            "conditions": TZ_COND, "authorization": TZ_VISA}},
  {"passports": L("Afghanistan;Bangladesh;Burkina Faso;Chad;Eritrea;Guinea;Guinea-Bissau;Iran;Iraq;Kyrgyzstan;Lebanon;Mali;Mauritania;Niger;Pakistan;Palestine;Somalia;Syria;Sierra Leone;Tajikistan;Turkmenistan;Uzbekistan;Yemen"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa", "conditions": TZ_COND,
            "authorization": TZ_VISA | {"name": "Tanzania visa (referral category, prior approval)",
                                         "steps": ["Apply online at least two months before travel and wait for approval before booking flights or hotels",
                                                   "Address the invitation or application letter to the Commissioner General of Immigration and upload it",
                                                   "Give your local host's address and contacts if you have them"],
                                         "processing": "Longer than 10 days; apply two months ahead"}}},
 ]})

# ---------------- Uganda (Directorate of Citizenship and Immigration Control — visa-exempt countries; tourist visa)
UG_URL = "https://www.immigration.go.ug/services/visa-exempt-countries"
save("UG", {
 "source_name": "Directorate of Citizenship and Immigration Control, Uganda — visa-exempt countries; Uganda tourist visa",
 "source_url": UG_URL,
 "summary": "40 nationalities, mostly East African and Commonwealth, need no visa. Everyone else applies online before travel: tourist visa USD 50 (up to 3 months) or the East Africa Tourist Visa USD 100 (Uganda, Kenya, Rwanda).",
 "default": {"status": "evisa", "max_stay_days": 90, "stay_rule": "Single-entry tourist visa, up to 3 months (extendable by 60 days)",
             "authorization": {"name": "Uganda tourist visa (online)", "url": "https://www.visas.immigration.go.ug/#/apply", "fee": "USD 50",
                               "documents": ["Passport data page, valid at least 6 months", "Recent passport-size photo",
                                             "Tour plan and travel itinerary or booking", "Hotel booking or accommodation address"],
                               "steps": ["Apply online before travelling", "After approval, give your biometrics at the border",
                                         "The approval is cancelled if not used within 90 days"]},
             "notes": "The East Africa Tourist Visa (USD 100, multiple entry, 3 months) covers Uganda, Kenya and Rwanda; enter first through the issuing country."},
 "groups": [
  {"passports": L("Antigua and Barbuda;Bahamas;Barbados;Belize;Botswana;Burundi;Comoros;Cyprus;DR Congo;Eritrea;Fiji;Gambia;Ghana;Grenada;Ireland;Jamaica;Kenya;Lesotho;Madagascar;Malawi;Malaysia;Malta;Mauritius;Mozambique;Rwanda;Seychelles;Sierra Leone;Singapore;Solomon Islands;South Sudan;Saint Vincent and the Grenadines;Eswatini;Tonga;Trinidad and Tobago;Tanzania;United Arab Emirates;Vanuatu;Zambia;Zimbabwe;Hong Kong"),
   "rule": {"status": "visa_free", "max_stay_days": None, "stay_rule": "No visa needed; the officer sets the stay"}},
 ]})

# ---------------- Fiji, in part (Ministry of Immigration — visa exempted countries, Americas and Caribbean tab)
save("FJ", {
 "source_name": "Ministry of Immigration, Fiji — visa exempted countries and visitor permit",
 "source_url": "https://www.immigration.gov.fj/visa-exempted-countries",
 "summary": "Citizens of visa-exempt countries get a visitor permit on arrival for up to 4 months (extendable by 2). Others apply online through IMMI HUB before travel (single-entry visa FJD 95, about 14 working days). Only the Americas list is confirmed here.",
 "default": None,
 "groups": [
  {"passports": L("Antigua and Barbuda;Argentina;Bahamas;Barbados;Belize;Brazil;Canada;Chile;Colombia;Cuba;Dominica;Grenada;Guyana;Jamaica;Mexico;Paraguay;Peru;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Trinidad and Tobago;United States;Uruguay;Venezuela;Macao"),
   "rule": {"status": "visa_free", "max_stay_days": 120, "stay_rule": "Visitor permit on arrival for up to 4 months, extendable by 2 months",
            "notes": "The permit does not allow looking for work."}},
 ]})

# ---------------- Lebanon, in part (General Security — countries entitled to a Lebanese visa): Gulf and Jordanian citizens
LB_URL = "https://www.general-security.gov.lb/en/posts/38"
save("LB", {
 "source_name": "General Directorate of General Security, Lebanon — countries entitled to a Lebanese visa",
 "source_url": LB_URL,
 "summary": "Citizens of the Gulf states get a free visa at the border for 6 months and Jordanians for 3 months, extendable to a year. Other nationalities are not confirmed here.",
 "default": None,
 "groups": [
  {"passports": L("Saudi Arabia;Kuwait;United Arab Emirates;Bahrain;Qatar;Oman"),
   "rule": {"status": "visa_on_arrival", "max_stay_days": 180, "stay_rule": "Free visa at the border for 6 months, extendable free to one year"}},
  {"passports": L("Jordan"),
   "rule": {"status": "visa_on_arrival", "max_stay_days": 90, "stay_rule": "Free visa at the border for 3 months, extendable free to one year"}},
 ]})

# ---------------- Ukraine (MFA — entry regime for foreign citizens, as of 8 Jun 2023; e-Visa eligibility from the
# e-Visa portal's own country list, read 4 Dec 2026). The UK row's footnote ran only to 30 Jan 2025, so the UK keeps
# the dataset value.
UA_URL = "https://mfa.gov.ua/en/consular-affairs/entry-and-stay-foreigners-ukraine/entry-regime-ukraine-foreign-citizens"
UA_VISA = {"name": "Ukrainian visa", "url": "https://visa.mfa.gov.ua/",
           "steps": ["Apply on visa.mfa.gov.ua and choose the embassy or visa centre", "Attend the appointment with your passport"]}
UA_EVISA = {"name": "Ukrainian e-Visa", "url": "https://evisa.mfa.gov.ua/",
            "steps": ["Register on evisa.mfa.gov.ua and fill in the application",
                      "Submit at least 3 working days before the trip (1 working day for urgent processing)",
                      "Print the e-Visa and carry it with your passport"],
            "processing": "3 working days (1 urgent)"}
def ua(days, stay):
    return {"status": "visa_free", "max_stay_days": days, "stay_rule": stay,
            "notes": "Valid only with a passport of your country of citizenship; private and tourist trips."}
UA_9018 = "Up to 90 days in any 180"
save("UA", {
 "source_name": "Ministry of Foreign Affairs of Ukraine — entry regime for foreign citizens (as of 8 Jun 2023) and the e-Visa portal",
 "source_url": UA_URL,
 "summary": "Europeans, the Americas' main partners, Japan, Korea, Australia, the Gulf states and most CIS neighbours visit visa-free, usually 90 days in 180. About 45 nationalities may apply for an e-Visa online; the rest apply on visa.mfa.gov.ua. Refugees and stateless persons always need a visa.",
 "default": None,
 "keep_dataset": L("United Kingdom"),
 "groups": [
  {"passports": L("Albania;Andorra;Antigua and Barbuda;Argentina;Armenia;Australia;Austria;Azerbaijan;Bahrain;Belarus;Belgium;Bulgaria;Canada;Chile;Colombia;Croatia;Cyprus;Czech Republic;Denmark;Dominica;Ecuador;Estonia;Finland;France;Georgia;Germany;Greece;Grenada;Hungary;Iceland;Ireland;Italy;Japan;Kazakhstan;Kuwait;Latvia;Liechtenstein;Lithuania;Luxembourg;Malta;Marshall Islands;Moldova;Monaco;Montenegro;Netherlands;New Zealand;Norway;Oman;Panama;Peru;Poland;Portugal;Qatar;Romania;Saint Vincent and the Grenadines;San Marino;Saudi Arabia;Serbia;Slovakia;Slovenia;South Korea;Spain;Saint Kitts and Nevis;Sweden;Switzerland;Tajikistan;Turkey;United Arab Emirates;United States;Uruguay;Uzbekistan;Vatican"),
   "rule": ua(90, UA_9018)},
  {"passports": L("Mongolia"), "rule": ua(90, UA_9018 + "; business, tourist or private trips with supporting documents")},
  {"passports": L("North Macedonia"), "rule": ua(90, UA_9018 + "; biometric passports only")},
  {"passports": L("Paraguay"), "rule": ua(90, "Up to 90 days within 6 months from entry")},
  {"passports": L("Brazil;Israel"), "rule": ua(90, "Up to 90 days")},
  {"passports": L("Kyrgyzstan"), "rule": ua(90, "Up to 90 days from crossing the border")},
  {"passports": L("Bosnia and Herzegovina"), "rule": ua(30, "Up to 30 days in any 60")},
  {"passports": L("Brunei"), "rule": ua(30, "Up to 30 days")},
  {"passports": L("Hong Kong"), "rule": ua(14, "Up to 14 days (longer stays: e-Visa)")},
  {"passports": L("Bahamas;Barbados;Belize;Bhutan;Bolivia;Cambodia;China;Costa Rica;Dominican Republic;Timor-Leste;El Salvador;Fiji;Guatemala;Haiti;Honduras;India;Indonesia;Jamaica;Kiribati;Laos;Malaysia;Maldives;Mauritius;Mexico;Micronesia;Myanmar;Nauru;Nepal;Nicaragua;Palau;Philippines;Saint Lucia;Samoa;Seychelles;Singapore;Solomon Islands;South Africa;Suriname;Thailand;Trinidad and Tobago;Tuvalu;Vanuatu;Macao;Taiwan"),
   "rule": {"status": "evisa", "stay_rule": "As granted on the e-Visa", "authorization": UA_EVISA,
            "notes": "A visa from an embassy or visa centre (visa.mfa.gov.ua) is the alternative."}},
  {"passports": L("Afghanistan;Algeria;Angola;Bangladesh;Benin;Botswana;Burkina Faso;Burundi;Cameroon;Cape Verde;Central African Republic;Chad;Congo;DR Congo;Cuba;Djibouti;Egypt;Equatorial Guinea;Eritrea;Ethiopia;Gabon;Gambia;Ghana;Guinea;Guinea-Bissau;Guyana;Iran;Ivory Coast;Jordan;Kenya;Lebanon;Lesotho;Liberia;Libya;Madagascar;Malawi;Mali;Mauritania;Morocco;Mozambique;Namibia;Niger;Nigeria;North Korea;Pakistan;Palestine;Papua New Guinea;Russia;Rwanda;Sao Tome and Principe;Senegal;Sierra Leone;Somalia;South Sudan;Sri Lanka;Sudan;Eswatini;Syria;Tanzania;Tunisia;Turkmenistan;Uganda;Venezuela;Vietnam;Yemen;Zambia;Zimbabwe"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa", "authorization": UA_VISA}},
 ]})

# ---------------- Albania (Ministry for Europe and Foreign Affairs — visa regime for foreign citizens, and its per-country
# table "check whether you require a visa", read 4 Dec 2026)
AL_URL = "https://punetejashtme.gov.al/en/informacione-mbi-regjimin-e-vizave-te-shtetasve-te-huaj/"
AL_RULES = "https://punetejashtme.gov.al/en/regjimi-i-vizave-per-te-huajt/"
AL_COND = ["Passport valid at least 3 months beyond departure and issued within the last 10 years",
           "Border police may ask for: return ticket, accommodation, invitation from a host, and funds (about ALL 5,000 a day per adult)"]
AL_EXEMPT = ("No visa is needed if you hold a valid multiple-entry Schengen, EU, US or UK visa already used in the issuing country, "
             "or a residence permit from one of them, or a UAE 10-year residence permit with a year left; leave Albania at least "
             "3 days before it expires.")
def al_visa(fee):
    return {"status": "evisa", "max_stay_days": 90, "stay_rule": "Type C visa: up to 90 days in any 180 from first entry",
            "conditions": ["Passport valid at least 3 months beyond the visa's expiry, with 2 blank pages"],
            "authorization": {"name": "Albanian visa (type C)", "url": "https://e-visa.al/", "fee": fee,
                              "steps": ["Apply online at e-visa.al and upload the documents it lists",
                                        "Submit at the Albanian embassy or consulate it names, if asked"],
                              "documents": ["Passport", "Return ticket", "Accommodation booking or host invitation", "Proof of funds"]},
            "notes": AL_EXEMPT}
AL_FEES = {
 "EUR 25": "South Africa;Bangladesh;Belize;Benin;Botswana;Ivory Coast;Burkina Faso;Eritrea;Cameroon;Congo;Lebanon;Liberia;Libya;Madagascar;Malawi;Mali;Mauritania;Mozambique;Namibia;Nepal;Nigeria;Senegal;Somalia;Thailand;Tanzania;Togo;Uganda;Zambia;Zimbabwe",
 "EUR 30": "Bolivia;Ethiopia;Philippines;Gabon;Ghana;Guinea;Haiti;Cuba;Maldives;Mongolia;Oman;Russia;Turkmenistan;Uzbekistan",
 "EUR 35": "Egypt;Fiji;Kenya;North Korea;Rwanda;Sierra Leone",
 "EUR 40": "Cambodia;Kyrgyzstan;Dominican Republic;Syria;Tajikistan;Vietnam;Jamaica",
 "EUR 20": "Yemen;Lesotho;Pakistan;Sao Tome and Principe;Suriname",
 "EUR 11": "Morocco;Tunisia", "EUR 45": "Afghanistan", "EUR 50": "Angola", "EUR 60": "Bahrain", "EUR 100": "Belarus",
 "EUR 10": "Ecuador", "EUR 15": "India", "EUR 33": "Indonesia", "EUR 71": "Iraq", "EUR 23": "Jordan", "EUR 6": "Sri Lanka",
 "EUR 62": "Sudan", "Free": "Algeria;Guyana;Palestine",
}
AL_FREE = {"status": "visa_free", "max_stay_days": 90, "stay_rule": "Short stay, up to 90 days in any 180", "conditions": AL_COND}
save("AL", {
 "source_name": "Ministry for Europe and Foreign Affairs of Albania — visa regime for foreign citizens (Law 79/2021, DCM 858/2021) and its per-country table",
 "source_url": AL_URL,
 "summary": "About 90 nationalities, including everyone visa-free in Schengen, enter without a visa. Others apply online at e-visa.al for a type C visa (90 days in 180), unless they hold a used multiple-entry Schengen, EU, US or UK visa or residence permit. Saudi and Qatari citizens are visa-free for tourism until 31 Dec 2026.",
 "default": {"status": "visa_required", "stay_rule": "As granted on the visa",
             "authorization": {"name": "Albanian visa (type C)", "url": "https://e-visa.al/",
                               "where": "Apply online, or at the Albanian mission nearest to you"},
             "notes": "Not in the ministry's table, which means a visa is needed. " + AL_EXEMPT},
 "groups": [
  {"passports": L("Andorra;Antigua and Barbuda;Argentina;Armenia;Australia;Austria;Azerbaijan;Bahamas;Barbados;Belgium;Bosnia and Herzegovina;Brazil;Brunei;Bulgaria;Denmark;United Arab Emirates;Estonia;Finland;France;Greece;Guatemala;Georgia;Germany;Netherlands;Honduras;Hungary;Ireland;Iceland;Italy;Israel;Japan;Canada;Kazakhstan;Chile;China;Colombia;South Korea;Kosovo;Costa Rica;Croatia;Kuwait;Latvia;Liechtenstein;Lithuania;Luxembourg;Malaysia;Montenegro;Malta;North Macedonia;Mauritius;United Kingdom;Mexico;Moldova;Monaco;Nicaragua;Norway;Panama;Paraguay;Peru;Poland;Portugal;Cyprus;Czech Republic;Romania;Saint Kitts and Nevis;El Salvador;San Marino;Seychelles;Serbia;Singapore;Slovakia;Slovenia;Spain;Sweden;United States;Trinidad and Tobago;Turkey;Ukraine;Uruguay;Vatican;Venezuela;New Zealand;Switzerland;Hong Kong;Macao;Taiwan"),
   "rule": AL_FREE},
  {"passports": L("Saudi Arabia;Qatar"),
   "rule": AL_FREE | {"stay_rule": "Visa-free for tourism only, 15 Apr to 31 Dec 2026", "notes": "After 31 Dec 2026 a visa is needed again unless the regime is renewed."}},
  {"passports": L("Iran"),
   "rule": al_visa("EUR 35") | {"notes": "Iranian citizens always need a visa, even with a US, UK or Schengen visa or residence permit."}},
  *[{"passports": L(names), "rule": al_visa(fee)} for fee, names in AL_FEES.items()],
 ]})

# ---------------- North Macedonia (Ministry of Foreign Affairs and Foreign Trade — "Do you need a visa?" per country, and
# visa requirements for entering, read 4 Dec 2026). Hong Kong and Macao are not in the tool, so they keep the dataset value.
MK_URL = "https://mfa.gov.mk/en-GB/konzularni-uslugi/dali-ti-e-potrebna-viza"
MK_EXEMPT = ("Without a visa for up to 15 days per entry (at most 90 in 180): holders of a temporary or permanent residence "
             "permit of an EU or Schengen state, or a multiple-entry Schengen visa valid 5 days beyond the stay; and, from "
             "1 Jan to 31 Dec 2026, holders of a multiple-entry UK, US or Canadian visa in the passport, valid 5 days beyond the stay.")
save("MK", {
 "source_name": "Ministry of Foreign Affairs and Foreign Trade of North Macedonia — Do you need a visa? and visa requirements for entering",
 "source_url": MK_URL,
 "summary": "EU and Schengen citizens (with an ID card too), most of the Americas, Japan, Korea, Singapore, Malaysia, Israel, the UAE, Australia and New Zealand need no visa. Others need a type C visa, unless they hold an EU/Schengen residence permit or multiple-entry Schengen visa, or (in 2026) a multiple-entry UK, US or Canadian visa: then up to 15 days per entry.",
 "default": None,
 "groups": [
  {"passports": L("Brunei;Israel;Japan;Malaysia;South Korea;Singapore;United Arab Emirates;Australia;New Zealand;Canada;Mexico;Nicaragua;United States;Antigua and Barbuda;Argentina;Bahamas;Barbados;Brazil;Chile;Colombia;Costa Rica;El Salvador;Guatemala;Honduras;Panama;Paraguay;Peru;Saint Kitts and Nevis;Uruguay;Venezuela;Albania;Andorra;Austria;Belgium;Bosnia and Herzegovina;Bulgaria;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Georgia;Germany;Greece;Hungary;Iceland;Ireland;Italy;Netherlands;Kosovo;Latvia;Liechtenstein;Lithuania;Luxembourg;Malta;Moldova;Monaco;Montenegro;Norway;Poland;Portugal;Romania;San Marino;Serbia;Slovakia;Slovenia;Spain;Sweden;Switzerland;Turkey;Ukraine;United Kingdom;Vatican;Mauritius;Seychelles"),
   "rule": {"status": "visa_free", "max_stay_days": None,
            "stay_rule": "No visa needed; the ministry's tool does not state the stay limit, so check it before a long stay",
            "notes": "EU and Schengen citizens may also enter with a national ID card."}},
  {"passports": L("Taiwan"),
   "rule": {"status": "visa_free", "max_stay_days": 90, "stay_rule": "Up to 90 days in any 180; passports with the ID card number only; decision in force until 31 Mar 2030"}},
  {"passports": L("Afghanistan;Azerbaijan;Bahrain;Bangladesh;Bhutan;Cambodia;China;India;Indonesia;Iran;Iraq;Jordan;Kazakhstan;Kuwait;Kyrgyzstan;Laos;Lebanon;Maldives;Mongolia;Myanmar;Nepal;North Korea;Oman;Pakistan;Philippines;Qatar;Saudi Arabia;Sri Lanka;Syria;Tajikistan;Thailand;Timor-Leste;Turkmenistan;Uzbekistan;Vietnam;Yemen;Fiji;Kiribati;Marshall Islands;Micronesia;Nauru;Palau;Papua New Guinea;Samoa;Solomon Islands;Tonga;Tuvalu;Vanuatu;Belize;Bolivia;Cuba;Dominica;Dominican Republic;Ecuador;Grenada;Haiti;Jamaica;Saint Lucia;Saint Vincent and the Grenadines;Suriname;Trinidad and Tobago;Armenia;Belarus;Russia;Algeria;Angola;Benin;Botswana;Burkina Faso;Burundi;Cape Verde;Cameroon;Central African Republic;Chad;Comoros;Congo;Ivory Coast;Djibouti;DR Congo;Egypt;Equatorial Guinea;Eritrea;Eswatini;Ethiopia;Gabon;Gambia;Ghana;Guinea;Guinea-Bissau;Guyana;Kenya;Lesotho;Liberia;Libya;Madagascar;Malawi;Mali;Mauritania;Morocco;Mozambique;Namibia;Niger;Nigeria;Rwanda;Sao Tome and Principe;Senegal;Sierra Leone;Somalia;South Africa;South Sudan;Sudan;Togo;Tunisia;Uganda;Tanzania;Zambia;Zimbabwe"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa",
            "authorization": {"name": "North Macedonian short-stay visa (type C)", "url": "https://mfa.gov.mk/en-GB/konzularni-uslugi/postapka-za-izdavanje-na-viza",
                              "where": "Apply at the North Macedonian embassy or consulate responsible for your country"},
            "notes": MK_EXEMPT}},
 ]})

# ---------------- Qatar (Qatar Tourism — "What visa do I need?" wizard, per nationality, read 4 Dec 2026). Qatar now calls
# the old "visa on arrival" visa-free entry. GCC citizens get no answer from the wizard and keep the dataset value.
QA_URL = "https://visitqatar.com/intl-en/plan-your-trip/visas"
QA_A1 = {"name": "Hayya Tourist Visa (A1)", "url": "https://www.hayya.qa", "fee": "Free of charge",
         "documents": ["Passport valid at least 3 months", "Return ticket", "Hotel booking, or details of family or friends hosting you"],
         "steps": ["Apply on the Hayya platform (hayya.qa or the Hayya to Qatar app)", "Travel with the approved visa"]}
QA_COND = ["Passport valid at least 3 months", "Return ticket"]
def qa(days, stay, cond=QA_COND, notes=None):
    r = {"status": "visa_free", "max_stay_days": days, "stay_rule": stay, "conditions": cond}
    if notes: r["notes"] = notes
    return r
QA_ALT = "Or apply in advance for the free Hayya Tourist Visa (A1) on hayya.qa."
save("QA", {
 "source_name": "Qatar Tourism — visa information and the 'What visa do I need?' wizard (Hayya platform)",
 "source_url": QA_URL,
 "summary": "About 100 nationalities enter visa-free (the former visa on arrival): 90 days for Europe and a few others, 30 days (extendable) for many more. India, Pakistan, Thailand and Iran need a hotel booked through Discover Qatar. Everyone else applies for the free Hayya Tourist Visa (A1) online with a return ticket and accommodation.",
 "default": None,
 "groups": [
  {"passports": L("Denmark;Croatia;Antigua and Barbuda;Austria;Argentina;Armenia;Finland;Cyprus;Greece;France;Estonia;Hungary;Bulgaria;Germany;Iceland;Norway;Luxembourg;Italy;Romania;Malta;Liechtenstein;Portugal;Russia;Latvia;Spain;South Korea;Slovakia;Malaysia;Seychelles;Netherlands;Slovenia;Switzerland;Lithuania;Czech Republic;Dominican Republic;Belgium;Bahamas;Poland;Sweden;Turkey"),
   "rule": qa(90, "Up to 90 days, free of charge", notes=QA_ALT)},
  {"passports": L("Ukraine"), "rule": qa(90, "Up to 90 days, free of charge", notes=QA_ALT)},
  {"passports": L("United States"),
   "rule": qa(90, "Up to 90 days", notes="The wizard lists a fee of QAR 76 for this entry; any passport type is accepted.")},
  {"passports": L("Ireland;Andorra;Canada;China;Belarus;Bosnia and Herzegovina;Brunei;Cuba;Costa Rica;Chile;Guyana;Hong Kong;Georgia;Lebanon;Peru;Japan;Venezuela;Kazakhstan;Rwanda;Maldives;New Zealand;Paraguay;North Macedonia;Singapore;Macao;San Marino;Azerbaijan;Panama;Mexico;South Africa;Australia;Bolivia;Colombia;Ecuador;Indonesia;Vatican;Monaco;United Kingdom;Uzbekistan;Tajikistan;Turkmenistan"),
   "rule": qa(30, "Up to 30 days, free, extendable once by a month", notes=QA_ALT)},
  {"passports": L("Nicaragua"), "rule": qa(30, "Up to 30 days, free, extendable by up to 2 months", notes=QA_ALT)},
  {"passports": L("Brazil;Moldova"), "rule": qa(30, "Up to 30 days, free", ["Passport valid at least 3 months"], QA_ALT)},
  {"passports": L("Uruguay;Suriname"), "rule": qa(30, "Up to 30 days, free", notes=QA_ALT)},
  {"passports": L("Mauritius;Taiwan"), "rule": qa(30, "Up to 30 days, QAR 100, extendable by a month", notes=QA_ALT)},
  {"passports": L("India;Pakistan;Thailand;Iran"),
   "rule": qa(30, "Up to 30 days, free, extendable by a month",
              QA_COND + ["Hotel booked through Discover Qatar"], QA_ALT)},
  {"passports": L("Saint Kitts and Nevis;Montenegro;Serbia"),
   "rule": {"status": "evisa", "max_stay_days": 30, "stay_rule": "30 days on the Hayya Tourist Visa (A1)",
            "authorization": QA_A1 | {"documents": ["Passport valid at least 3 months", "Return ticket"]}}},
  {"passports": L("Grenada;Guatemala;Algeria;Angola;Bhutan;Belize;Burkina Faso;Central African Republic;Ivory Coast;Cameroon;Albania;Ethiopia;Burundi;Cape Verde;Cambodia;Chad;Comoros;DR Congo;Congo;Djibouti;Botswana;Eritrea;Equatorial Guinea;El Salvador;Egypt;Guinea;Bangladesh;Fiji;Gambia;Iraq;Ghana;Guinea-Bissau;Honduras;Israel;Libya;Nigeria;South Sudan;Sri Lanka;Saint Vincent and the Grenadines;Vietnam;Tonga;Madagascar;Kosovo;Niger;Kenya;Kiribati;Kyrgyzstan;North Korea;Mali;Mauritania;Barbados;Lesotho;Liberia;Papua New Guinea;Marshall Islands;Saint Lucia;Samoa;Palestine;Uganda;Timor-Leste;Philippines;Zambia;Sao Tome and Principe;Trinidad and Tobago;Togo;Zimbabwe;Namibia;Syria;Tunisia;Tuvalu;Somalia;Vanuatu;Mozambique;Myanmar;Palau;Morocco;Mongolia;Sierra Leone;Senegal;Solomon Islands;Eswatini;Sudan;Tanzania;Jamaica;Benin;Dominica;Afghanistan;Gabon;Haiti;Jordan;Micronesia;Nauru;Laos;Nepal;Yemen;Malawi"),
   "rule": {"status": "evisa", "max_stay_days": 30, "stay_rule": "30 days on the Hayya Tourist Visa (A1)", "authorization": QA_A1}},
 ]})

# ---------------- Saudi Arabia, in part (Saudi eVisa portal — eligible countries, read 4 Dec 2026): the eVisa nationalities;
# the rest (GCC citizens, holders of US/UK/Schengen visas, embassy visas) keep the dataset value
save("SA", {
 "source_name": "Saudi eVisa portal (Saudi Tourism Authority) — eligible countries for the tourist eVisa",
 "source_url": "https://visa.visitsaudi.com/",
 "summary": "Citizens of the listed eligible countries apply online for a one-year multiple-entry tourist eVisa allowing up to 90 days in the country (tourism, family visits, events and Umrah, not Hajj or study). Other nationalities should contact the nearest Saudi embassy.",
 "default": None,
 "groups": [
  {"passports": L("Bahamas;Barbados;Canada;Grenada;Panama;Saint Kitts and Nevis;United States;Mexico;Guyana;Albania;Andorra;Austria;Belgium;Bulgaria;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Georgia;Germany;Greece;Netherlands;Hungary;Iceland;Ireland;Italy;Kosovo;Latvia;Liechtenstein;Lithuania;Luxembourg;Malta;Monaco;Montenegro;Norway;Poland;Portugal;Romania;Russia;San Marino;Slovakia;Slovenia;Spain;Sweden;Switzerland;Ukraine;United Kingdom;Bosnia and Herzegovina;Serbia;North Macedonia;Azerbaijan;Brunei;China;Hong Kong;Macao;Japan;Kazakhstan;Kyrgyzstan;Malaysia;Maldives;Singapore;South Korea;Tajikistan;Thailand;Turkey;Uzbekistan;Mauritius;Seychelles;South Africa;Australia;New Zealand"),
   "rule": {"status": "evisa", "max_stay_days": 90, "stay_rule": "One-year multiple-entry eVisa, up to 90 days in the country",
            "authorization": {"name": "Saudi tourist eVisa", "url": "https://visa.visitsaudi.com/",
                              "steps": ["Fill in the application on visa.visitsaudi.com", "Pay the visa fee online", "Receive the eVisa by email"]},
            "notes": "Covers tourism, events, family visits and Umrah (not Hajj, study or work)."}},
 ]})

# ---------------- Costa Rica (Dirección General de Migración y Extranjería — Directrices Generales de Visas AJ-484-11-2025,
# Alcance 148 a La Gaceta 216, 17 Nov 2025): four entry groups; countries not listed are in the restricted-visa group
CR_URL = "https://migracion.go.cr/visas/"
CR_COND = ["Proof of funds: at least USD 100 per month (or part of a month) of stay", "Return or onward ticket",
           "Machine-readable or biometric passport"]
CR_EXEMPT = ("No visa is needed with a multiple-entry visa or residence of the USA or Canada (any category, valid at least 1 day; "
             "not C1/C2/C3 transit visas), a residence of the UK, Iceland, Norway, Switzerland or an EU state valid at least "
             "90 days, or a multiple-entry Schengen C or D visa. The stay then can't exceed that document's validity.")
def cr_visa(kind, cond_extra=None, notes=None):
    restricted = kind == "restricted"
    return {"status": "visa_required", "max_stay_days": 30, "stay_rule": "Up to 30 days, extendable to 90 in total",
            "conditions": ["Passport valid at least 180 days"] + CR_COND + (cond_extra or []),
            "authorization": {"name": "Costa Rican restricted visa" if restricted else "Costa Rican consular visa",
                              "url": CR_URL,
                              "where": ("Apply at a Costa Rican consulate; the Restricted Visa Commission in San José decides"
                                        if restricted else "Apply at a Costa Rican consulate"),
                              "steps": ["Apply at the consulate with the documents in the visa regulation (Decree 36626-G)",
                                        "Once approved, have it stamped in the passport within 3 months",
                                        "Enter within 60 days of the stamp; single entry"]},
            "notes": (notes + " " if notes else "") + CR_EXEMPT}
save("CR", {
 "source_name": "Dirección General de Migración y Extranjería, Costa Rica — Directrices Generales de Visas (AJ-484-11-2025, La Gaceta 17 Nov 2025)",
 "source_url": CR_URL,
 "summary": "Group 1 (Europe, North America, much of South America, Japan, Korea and others) enters without a visa for up to 180 days. Group 2 enters without a visa for up to 30 days, extendable to 90. Group 3 needs a consular visa and group 4 (and every country not listed) a restricted visa, both for up to 30 days, unless the traveller holds a US or Canadian visa or residence, a UK/EU/EEA residence, or a multiple-entry Schengen visa. Everyone shows funds of USD 100 a month and a return ticket.",
 "default": cr_visa("restricted", notes="Not listed in the guidelines, so in the restricted-visa group."),
 "groups": [
  {"passports": L("Germany;Andorra;Argentina;Australia;Austria;Bahamas;Barbados;Belgium;Brazil;Bulgaria;Canada;Croatia;Chile;Cyprus;Denmark;United Arab Emirates;Slovakia;Slovenia;Spain;Qatar;United States;Estonia;Finland;France;Hungary;Ireland;Iceland;Israel;Italy;Japan;Latvia;Liechtenstein;Lithuania;Luxembourg;Malta;Mexico;Montenegro;Norway;New Zealand;Netherlands;Panama;Paraguay;Poland;Portugal;Monaco;San Marino;Peru;Serbia;South Africa;United Kingdom;Czech Republic;South Korea;Greece;Romania;Vatican;Singapore;Sweden;Switzerland;Trinidad and Tobago;Ukraine;Uruguay"),
   "rule": {"status": "visa_free", "max_stay_days": 180, "stay_rule": "Up to 180 days as set by the border officer, not extendable (under 90 days granted: extendable to 90)",
            "conditions": ["Passport valid for the whole stay"] + CR_COND}},
  {"passports": L("El Salvador"),
   "rule": {"status": "visa_free", "max_stay_days": 30, "stay_rule": "Up to 30 days, extendable to 90 in total",
            "conditions": ["Passport valid on the day of entry (the stay can't exceed its validity)"] + CR_COND}},
  {"passports": L("Russia"),
   "rule": {"status": "visa_free", "max_stay_days": 90, "stay_rule": "Up to 90 days (Costa Rica–Russia visa waiver agreement, 2019)",
            "conditions": ["Passport valid at least 90 days"] + CR_COND}},
  {"passports": L("Honduras"),
   "rule": {"status": "visa_free", "max_stay_days": 30, "stay_rule": "Up to 30 days, extendable to 90 in total",
            "conditions": ["Passport valid at least 90 days", "Police clearance certificate from Honduras (age 18 and over), no apostille needed"] + CR_COND}},
  {"passports": L("Antigua and Barbuda;Belize;Bolivia;Dominica;Brunei;Philippines;Fiji;Grenada;Guatemala;Guyana;Marshall Islands;Solomon Islands;Kiribati;Malaysia;Maldives;Mauritius;Micronesia;Nauru;Palau;Tonga;Samoa;Saint Kitts and Nevis;Saint Vincent and the Grenadines;Saint Lucia;Sao Tome and Principe;Seychelles;Suriname;Taiwan;Tuvalu;Turkey;Vanuatu"),
   "rule": {"status": "visa_free", "max_stay_days": 30, "stay_rule": "Up to 30 days, extendable to 90 in total",
            "conditions": ["Passport valid at least 90 days"] + CR_COND}},
  {"passports": L("Colombia"),
   "rule": cr_visa("consular") | {"max_stay_days": 90, "stay_rule": "Up to 90 days",
                                  "conditions": ["Passport valid at least 90 days"] + CR_COND}},
  {"passports": L("Nicaragua"),
   "rule": cr_visa("consular") | {"max_stay_days": 90, "stay_rule": "Up to 90 days",
                                  "conditions": ["Passport valid at least 90 days"] + CR_COND}},
  {"passports": L("China;Hong Kong;Macao"),
   "rule": cr_visa("consular", notes="Hong Kong and Macao residents holding a valid British or Portuguese passport enter as group 1; minors' visas go to the Restricted Visa Commission.")},
  {"passports": L("Venezuela"),
   "rule": cr_visa("consular", notes="Venezuelans apply for the tourist visa at a Costa Rican consulate in a third country.")},
  {"passports": L("Albania;Angola;Saudi Arabia;Algeria;Armenia;Bahrain;Benin;Belarus;Bosnia and Herzegovina;Botswana;Burkina Faso;Burundi;Bhutan;Cape Verde;Cambodia;Cameroon;Ivory Coast;Comoros;Chad;Ecuador;Egypt;Eswatini;Gabon;Gambia;Georgia;Ghana;Guinea;Guinea-Bissau;Equatorial Guinea;India;Indonesia;Jordan;Kenya;Kosovo;Kuwait;Lesotho;Liberia;Libya;Lebanon;Madagascar;Malawi;Mali;Morocco;Moldova;Mongolia;Mozambique;Namibia;Nepal;Niger;Nigeria;Oman;Papua New Guinea;Central African Republic;North Macedonia;Congo;DR Congo;Laos;Dominican Republic;Rwanda;Senegal;Sierra Leone;Sudan;South Sudan;Thailand;Tanzania;Timor-Leste;Togo;Tunisia;Uganda;Vietnam;Yemen;Djibouti;Zambia;Zimbabwe"),
   "rule": cr_visa("consular")},
  {"passports": L("Afghanistan;Azerbaijan;Bangladesh;Cuba;Eritrea;Ethiopia;Haiti;Kazakhstan;Kyrgyzstan;Iran;Iraq;Jamaica;Mauritania;Myanmar;Pakistan;Palestine;Syria;North Korea;Somalia;Sri Lanka;Tajikistan;Turkmenistan;Uzbekistan"),
   "rule": cr_visa("restricted")},
 ]})

# ---------------- Australia (Department of Home Affairs — eVisitor 651 and ETA 601 eligible passports, Visitor 600, read 4 Dec 2026).
# New Zealand citizens (Special Category visa on arrival) keep the dataset value.
AU_NOTE = "From 28 Nov 2026 new visitor visas carry condition 8503 (No Further Stay): you can't apply for most other visas while in Australia."
AU_EVISITOR = {"name": "eVisitor (subclass 651)", "url": "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/evisitor-651",
               "fee": "Free", "steps": ["Apply online through ImmiAccount from outside Australia", "Wait for the grant before travelling"]}
AU_ETA = {"name": "Electronic Travel Authority (subclass 601)", "url": "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/electronic-travel-authority-601",
          "fee": "AUD 20 service charge in the Australian ETA app", "processing": "Usually immediate",
          "steps": ["Apply in the Australian ETA app with your passport (not a travel document)", "Declare any other passports you hold"]}
AU_600 = {"name": "Visitor visa (subclass 600), Tourist stream", "url": "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/visitor-600",
          "fee": "From AUD 250 (lower for eligible Pacific Island and Timor-Leste citizens from 1 Jul 2026)",
          "steps": ["Apply online through ImmiAccount from outside Australia", "Stay outside Australia until the visa is decided"]}
AU_MULTI = "Multiple visits in 12 months, up to 3 months each time"
save("AU", {
 "source_name": "Department of Home Affairs, Australia — eVisitor (651), Electronic Travel Authority (601) and Visitor (600) visa pages",
 "source_url": "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing",
 "summary": "Everyone except New Zealanders needs a visa before travelling. EU and other European citizens get a free eVisitor; Canada, the US, Japan, Korea, Singapore, Malaysia, Brunei, Hong Kong and Taiwan use the ETA app (AUD 20). Both allow 3 months per visit over 12 months. Everyone else applies online for a Visitor visa (subclass 600), from AUD 250.",
 "default": {"status": "evisa", "stay_rule": "3, 6 or 12 months as granted", "authorization": AU_600, "notes": AU_NOTE},
 "keep_dataset": L("New Zealand"),
 "groups": [
  {"passports": L("Andorra;Austria;Belgium;Bulgaria;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Germany;Greece;Hungary;Iceland;Ireland;Italy;Latvia;Liechtenstein;Lithuania;Luxembourg;Malta;Monaco;Netherlands;Norway;Poland;Portugal;Romania;San Marino;Slovakia;Slovenia;Spain;Sweden;Switzerland;United Kingdom;Vatican"),
   "rule": {"status": "eta", "max_stay_days": 90, "stay_rule": AU_MULTI, "authorization": AU_EVISITOR,
            "notes": "UK: British citizens only. " + AU_NOTE}},
  {"passports": L("Brunei;Canada;Hong Kong;Japan;Malaysia;Singapore;South Korea;Taiwan;United States"),
   "rule": {"status": "eta", "max_stay_days": 90, "stay_rule": AU_MULTI, "authorization": AU_ETA,
            "notes": "Taiwan: not official or diplomatic passports. " + AU_NOTE}},
 ]})

# ---------------- Israel (Population and Immigration Authority — ETA-IL site and its eligibility data, read 4 Dec 2026):
# visa-exempt nationalities need an ETA-IL; every other nationality in the authority's country table needs a visa
IL_ETA = {"name": "ETA-IL (electronic travel authorization)", "url": "https://israel-entry.piba.gov.il/", "fee": "NIS 25 (not refundable)",
          "processing": "Up to 72 hours",
          "steps": ["Apply on israel-entry.piba.gov.il before the flight", "Valid 2 years or until the passport expires; a new passport needs a new ETA-IL"]}
save("IL", {
 "source_name": "Population and Immigration Authority, Israel — ETA-IL (electronic travel authorization) and its nationality eligibility table",
 "source_url": "https://israel-entry.piba.gov.il/learn-about",
 "summary": "Citizens of about 110 visa-exempt countries apply online for an ETA-IL (NIS 25, valid 2 years, up to 90 days a visit) before travelling. Moldovans qualify with a biometric passport. Everyone else needs a visitor (B2) visa from an Israeli mission.",
 "default": {"status": "visa_required", "stay_rule": "As granted on the visa",
             "authorization": {"name": "Israeli visitor visa (B2)", "url": "https://israel-entry.piba.gov.il/",
                               "where": "Apply at the Israeli embassy or consulate for your country"}},
 "groups": [
  {"passports": L("Albania;Andorra;Argentina;Australia;Austria;Bahamas;Barbados;Belarus;Belgium;Belize;Botswana;Brazil;Bulgaria;Canada;Chile;Colombia;Costa Rica;Croatia;Cyprus;Czech Republic;Denmark;Dominica;Dominican Republic;Ecuador;El Salvador;Estonia;Eswatini;Fiji;Finland;France;Georgia;Germany;Greece;Grenada;Guatemala;Haiti;Honduras;Hong Kong;Hungary;Iceland;Ireland;Italy;Jamaica;Japan;Kosovo;Latvia;Lesotho;Liechtenstein;Lithuania;Luxembourg;Macao;Malawi;Malta;Marshall Islands;Mauritius;Mexico;Micronesia;Monaco;Mongolia;Montenegro;Nauru;Netherlands;New Zealand;North Macedonia;Norway;Palau;Panama;Papua New Guinea;Paraguay;Peru;Philippines;Poland;Portugal;Romania;Russia;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;San Marino;Serbia;Singapore;Slovakia;Slovenia;Solomon Islands;South Africa;South Korea;Spain;Suriname;Sweden;Switzerland;Taiwan;Tonga;Trinidad and Tobago;Tuvalu;Ukraine;United Arab Emirates;United Kingdom;United States;Uruguay;Vanuatu"),
   "rule": {"status": "eta", "max_stay_days": 90, "stay_rule": "Up to 90 days per visit, ETA-IL valid 2 years",
            "authorization": IL_ETA, "notes": "Tourism, business and other non-work, non-medical visits."}},
  {"passports": L("Moldova"),
   "rule": {"status": "eta", "max_stay_days": 90, "stay_rule": "Up to 90 days per visit, ETA-IL valid 2 years",
            "authorization": IL_ETA, "notes": "Biometric passports only; other Moldovan passports need a visa."}},
 ]})

# ---------------- Colombia (Ministry of Foreign Affairs — Resolución 5488 de 2022 as amended by 3717 de 2023, consolidated in the
# ministry's Normograma, last updated 30 Sep 2024)
CO_URL = "https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/resolucion_minrelaciones_5488_2022.htm"
CO_VISA = {"name": "Colombian visitor visa (type V)", "url": "https://www.cancilleria.gov.co/tramites_servicios/visa",
           "steps": ["Apply online on the Cancillería visa site and upload the documents", "Pay the study fee and, once approved, the visa fee"]}
CO_FREE = {"status": "visa_free", "max_stay_days": 90, "stay_rule": "Short stay under 90 days, extendable up to 180 days in some cases (Migración Colombia decides)",
           "conditions": ["No paid activity in Colombia"]}
CO_RESID = "Permanent residents of a Pacific Alliance or Andean Community state may also enter without a visa."
save("CO", {
 "source_name": "Ministry of Foreign Affairs of Colombia — Resolución 5488 de 2022 (amended by 3717 de 2023), visa exemptions for short stays",
 "source_url": CO_URL,
 "summary": "100 nationalities and Hong Kong passport holders visit without a visa for short stays (under 90 days, extendable to 180). Cambodia, India, Nicaragua, Myanmar, China, Thailand, Taiwan and Vietnam are exempt only with a Schengen or US residence permit, or a Schengen or US visa valid at least 180 more days. Everyone else applies online for a visitor visa.",
 "default": {"status": "visa_required", "stay_rule": "As granted on the visa", "authorization": CO_VISA, "notes": CO_RESID},
 "groups": [
  {"passports": L("Albania;Germany;Andorra;Antigua and Barbuda;Argentina;Australia;Austria;Azerbaijan;Bahamas;Barbados;Belgium;Belize;Bolivia;Bosnia and Herzegovina;Brazil;Brunei;Bulgaria;Bhutan;Canada;Czech Republic;Chile;Cyprus;South Korea;Costa Rica;Croatia;Denmark;Dominica;Ecuador;El Salvador;United Arab Emirates;Slovakia;Slovenia;Spain;United States;Estonia;Fiji;Philippines;Finland;France;Georgia;Grenada;Greece;Guatemala;Guyana;Honduras;Hungary;Indonesia;Ireland;Iceland;Marshall Islands;Solomon Islands;Israel;Italy;Jamaica;Japan;Kazakhstan;Latvia;Liechtenstein;Lithuania;Luxembourg;North Macedonia;Malta;Morocco;Mexico;Micronesia;Moldova;Monaco;Montenegro;Norway;New Zealand;Netherlands;Oman;Palau;Panama;Papua New Guinea;Paraguay;Peru;Poland;Portugal;Qatar;United Kingdom;Dominican Republic;Romania;Russia;Saint Kitts and Nevis;Samoa;San Marino;Saint Lucia;Vatican;Saint Vincent and the Grenadines;Serbia;Singapore;Sweden;Switzerland;Suriname;Trinidad and Tobago;Turkey;Ukraine;Uruguay;Venezuela;Hong Kong"),
   "rule": CO_FREE},
  {"passports": L("Cambodia;India;Nicaragua;Myanmar;China;Thailand;Taiwan;Vietnam"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa", "authorization": CO_VISA,
            "notes": ("No visa needed with a valid residence permit of a Schengen state or the USA, or a Schengen or US visa valid at least "
                      "180 days on arrival. Nicaraguans from the Caribbean Coast autonomous regions are exempt. " + CO_RESID)}},
 ]})

# ---------------- Serbia (Ministry of Foreign Affairs — "Visa regime for entering Serbia", one page per country, all 194 read
# 4 Dec 2026; Visa requirements page for the Schengen/UK/EU/US visa exemption)
RS_URL = "https://www.mfa.gov.rs/en/citizens/travel-serbia/visa-regime"
RS_EXEMPT = ("No visa is needed with a valid Schengen, UK, EU member state or US visa, or a residence permit of one of them: up to "
             "90 days in 6 months, within that visa's or permit's validity.")
def rs(days, stay):
    return {"status": "visa_free", "max_stay_days": days, "stay_rule": stay}
save("RS", {
 "source_name": "Ministry of Foreign Affairs of Serbia — Visa regime for entering Serbia (per country) and Visa requirements",
 "source_url": RS_URL,
 "summary": "Europeans, the Americas' main partners, Japan, Korea, Singapore, Australia, New Zealand, the UAE and others visit visa-free for 90 days in 6 months; China, Russia, Belarus, Kazakhstan, Indonesia and several Caribbean and South American states for 30 days. Others need a visa, unless they hold a valid Schengen, UK, EU or US visa or residence permit.",
 "default": None,
 "groups": [
  {"passports": L("Albania;Andorra;Antigua and Barbuda;Argentina;Armenia;Australia;Austria;Azerbaijan;Bahrain;Belgium;Bosnia and Herzegovina;Brazil;Bulgaria;Canada;Chile;Costa Rica;Croatia;Cyprus;Czech Republic;Denmark;Dominica;Estonia;Finland;France;Georgia;Germany;Greece;Grenada;Vatican;Hungary;Iceland;Ireland;Israel;Italy;Japan;South Korea;Kyrgyzstan;Latvia;Liechtenstein;Lithuania;Luxembourg;Malta;Mexico;Moldova;Monaco;Montenegro;Netherlands;New Zealand;North Macedonia;Norway;Palau;Panama;Peru;Poland;Portugal;Romania;Saint Kitts and Nevis;Saint Lucia;San Marino;Seychelles;Singapore;Slovakia;Slovenia;Spain;Sweden;Switzerland;Trinidad and Tobago;Turkey;Tuvalu;Ukraine;United Arab Emirates;United Kingdom;United States;Uruguay;Venezuela;Macao"),
   "rule": rs(90, "Up to 90 days in 6 months from the first entry")},
  {"passports": L("Bahamas;Barbados;Colombia;Indonesia;Jamaica;Paraguay;Saint Vincent and the Grenadines"),
   "rule": rs(30, "Up to 30 days within a year")},
  {"passports": L("Belarus;China;Kazakhstan;Russia;Suriname"), "rule": rs(30, "Up to 30 days")},
  {"passports": L("Hong Kong"), "rule": rs(14, "Up to 14 days")},
  {"passports": L("Afghanistan;Algeria;Angola;Bangladesh;Belize;Benin;Bhutan;Bolivia;Botswana;Brunei;Burkina Faso;Burundi;Cambodia;Cameroon;Cape Verde;Central African Republic;Chad;DR Congo;Congo;Ivory Coast;Cuba;Djibouti;Dominican Republic;Ecuador;Egypt;El Salvador;Equatorial Guinea;Eritrea;Eswatini;Ethiopia;Fiji;Gabon;Gambia;Ghana;Guinea;Guatemala;Guinea-Bissau;Guyana;Haiti;Honduras;India;Iran;Iraq;Jordan;Kenya;Kiribati;North Korea;Kuwait;Laos;Lebanon;Lesotho;Liberia;Libya;Madagascar;Malawi;Malaysia;Maldives;Mali;Marshall Islands;Mauritania;Mauritius;Micronesia;Mongolia;Morocco;Mozambique;Myanmar;Namibia;Nauru;Nepal;Nicaragua;Niger;Nigeria;Oman;Pakistan;Palestine;Papua New Guinea;Philippines;Qatar;Rwanda;Samoa;Sao Tome and Principe;Saudi Arabia;Senegal;Sierra Leone;Solomon Islands;Somalia;South Africa;South Sudan;Sri Lanka;Sudan;Syria;Tajikistan;Tanzania;Thailand;Timor-Leste;Togo;Tonga;Tunisia;Turkmenistan;Uganda;Comoros;Uzbekistan;Vanuatu;Vietnam;Yemen;Zambia;Zimbabwe"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa",
            "authorization": {"name": "Serbian visa (type C)", "url": "https://www.mfa.gov.rs/en/citizens/travel-serbia/visa-requirements",
                              "where": "Apply at the Serbian embassy or consulate (or the e-visa portal where it is enabled for your nationality)"},
            "notes": RS_EXEMPT}},
 ]})

# ---------------- Russia (Consular Department of the MFA — conditions of entry for foreign citizens by passport type, as of
# November 2026; e-visa portal: eligible states and FAQ)
RU_URL = "https://www.kdmid.ru/cons/visas/conditions-of-entry-foreign-citizens-in-russian-federation/"
RU_EVISA = {"name": "Russian unified e-visa", "url": "https://electronic-visa.kdmid.ru/",
            "processing": "4 calendar days (not counting the day you apply)",
            "steps": ["Fill in the application on electronic-visa.kdmid.ru (no invitation needed)",
                      "Pay the consular fee with a card issued outside Russia",
                      "Print or download the grant notice and show it to the airline and the border officer"]}
RU_EV_RULE = {"status": "evisa", "max_stay_days": 30,
              "stay_rule": "Single entry, valid 120 days from issue, up to 30 days in Russia (since 23 Aug 2025)",
              "authorization": RU_EVISA}
def ru(days, stay=None, notes=None):
    r = {"status": "visa_free", "max_stay_days": days,
         "stay_rule": stay or (f"Up to {days} days without a visa" if days else "No visa needed; the consular table gives no stay limit")}
    if notes: r["notes"] = notes
    return r
RU_EV_ALT = "Can also enter on the e-visa for up to 30 days."
save("RU", {
 "source_name": "Consular Department of the Ministry of Foreign Affairs of Russia — conditions of entry for foreign citizens (Nov 2026) and the e-visa portal",
 "source_url": RU_URL,
 "summary": "CIS neighbours, Georgia and Abkhazia enter without a visa; most of Latin America, Israel, the Gulf states and South Africa for up to 90 days; China, Vietnam, Thailand and others for 30 days. Citizens of 64 states, including the EU, Japan, India and Turkey, can get a 30-day e-visa online. The US, UK, Canada, Australia and many others need a visa from a Russian consulate.",
 "default": None,
 "groups": [
  {"passports": L("Azerbaijan;Armenia;Belarus;Georgia;Kazakhstan;Kyrgyzstan;Moldova;Tajikistan;Uzbekistan;Ukraine"), "rule": ru(None)},
  {"passports": L("Andorra;Antigua and Barbuda;Argentina;Belize;Bolivia;Brazil;Vanuatu;Venezuela;Guyana;Guatemala;Honduras;Grenada;Dominica;Israel;Qatar;Colombia;Costa Rica;Cuba;Nicaragua;United Arab Emirates;Panama;Paraguay;Peru;El Salvador;Saudi Arabia;Saint Vincent and the Grenadines;Saint Kitts and Nevis;Suriname;Uruguay;Fiji;Chile;Ecuador;South Africa;Jamaica"),
   "rule": ru(90)},
  {"passports": L("Mauritius;Samoa;South Korea;Djibouti;Cape Verde"), "rule": ru(60)},
  {"passports": L("Laos;Mongolia;Palau;Seychelles;Botswana;Thailand;Montenegro;Jordan"), "rule": ru(30)},
  {"passports": L("Bosnia and Herzegovina"), "rule": ru(30, "Up to 30 days in any 60")},
  {"passports": L("Serbia"), "rule": ru(30, "Up to 30 days; biometric passports only")},
  {"passports": L("Oman"), "rule": ru(30, "Up to 30 days per visit, at most 90 days a calendar year", RU_EV_ALT)},
  {"passports": L("Myanmar"), "rule": ru(30, None, RU_EV_ALT)},
  {"passports": L("China"), "rule": ru(30, "Up to 30 days, until 31 Dec 2027", RU_EV_ALT)},
  {"passports": L("Vietnam"), "rule": ru(30, "Up to 30 days, until 15 Oct 2027", RU_EV_ALT)},
  {"passports": L("Brunei"), "rule": ru(14)},
  {"passports": L("Hong Kong"), "rule": ru(14, "Up to 14 days for permanent residents with an HKSAR passport")},
  {"passports": L("Macao"), "rule": ru(30, "Up to 30 days for permanent residents with a Macao SAR passport")},
  {"passports": L("Austria;Barbados;Bahrain;Belgium;Bulgaria;Bhutan;Vatican;Hungary;Germany;Greece;Denmark;Zimbabwe;India;Indonesia;Iran;Ireland;Iceland;Spain;Italy;Cambodia;Kenya;Cyprus;Taiwan;North Korea;Kuwait;Latvia;Lithuania;Liechtenstein;Luxembourg;North Macedonia;Malaysia;Malta;Mexico;Monaco;Netherlands;Norway;Papua New Guinea;Poland;Portugal;Romania;San Marino;Saint Lucia;Singapore;Slovakia;Slovenia;Tonga;Trinidad and Tobago;Turkey;Turkmenistan;Philippines;Finland;France;Croatia;Czech Republic;Switzerland;Sweden;Eswatini;Estonia;Japan"),
   "rule": RU_EV_RULE},
  {"passports": L("Australia;Albania;Algeria;Angola;Afghanistan;Bahamas;Bangladesh;Benin;Burkina Faso;Burundi;United Kingdom;Timor-Leste;Gabon;Haiti;Gambia;Ghana;Guinea;Guinea-Bissau;Equatorial Guinea;Egypt;Zambia;Iraq;Yemen;Cameroon;Canada;Kiribati;Comoros;Congo;DR Congo;Ivory Coast;Lesotho;Liberia;Lebanon;Libya;Mauritania;Madagascar;Malawi;Mali;Maldives;Morocco;Marshall Islands;Micronesia;Mozambique;Nepal;Niger;Nigeria;New Zealand;Pakistan;Palestine;Rwanda;Sao Tome and Principe;Senegal;Syria;United States;Solomon Islands;Somalia;Sudan;South Sudan;Sierra Leone;Tanzania;Togo;Tuvalu;Tunisia;Uganda;Central African Republic;Chad;Sri Lanka;Eritrea;Ethiopia"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa",
            "authorization": {"name": "Russian visa", "url": "https://visa.kdmid.ru/",
                              "where": "Fill in the form on visa.kdmid.ru and apply at a Russian consulate or visa centre"}}},
 ]})

# ---------------- Azerbaijan, in part (ASAN Visa portal — countries eligible for e-visa, temporary visa-free footnotes and
# conditions, read 4 Dec 2026): visa-free agreement countries (CIS, Turkey and others) keep the dataset value
AZ_EVISA = {"name": "Azerbaijan e-visa (ASAN Visa)", "url": "https://evisa.gov.az/",
            "processing": "3 working days (standard) or 3 hours (urgent)",
            "steps": ["Apply on evisa.gov.az at least 3 working days (urgent: 3 hours) before arrival, with the passport you will travel on",
                      "Pay online and download the e-visa"],
            "documents": ["Passport valid 3 months beyond the e-visa's expiry"]}
AZ_EV = {"status": "evisa", "max_stay_days": 30, "stay_rule": "Single entry, valid 90 days, up to 30 days in the country", "authorization": AZ_EVISA}
def az_tmp(window):
    return {"status": "visa_free", "max_stay_days": 30,
            "stay_rule": f"Visa-free {window}: up to 3 entries a year, 30 days each",
            "notes": "A 4th entry, or travel after this window, needs a visa (the e-visa is available)."}
save("AZ", {
 "source_name": "ASAN Visa — Republic of Azerbaijan Official Electronic Visa Portal (eligible countries and conditions)",
 "source_url": "https://evisa.gov.az/en/countries",
 "summary": "Citizens of about 90 listed countries can get a single-entry e-visa online (30 days' stay, valid 90 days; 3 working days, or 3 hours urgent). Saudi Arabia, Oman, Kuwait, Bahrain, Japan, Korea, Bosnia and Singapore have temporary visa-free entry (3 entries a year, 30 days each). Visa-free stays may not exceed 90 days unless an agreement says otherwise.",
 "default": None,
 "groups": [
  {"passports": L("Saudi Arabia;Oman;Kuwait;Bahrain"), "rule": az_tmp("15 Feb 2026 to 15 Feb 2027")},
  {"passports": L("Japan;South Korea"), "rule": az_tmp("1 Jul 2026 to 1 Jul 2027")},
  {"passports": L("Bosnia and Herzegovina;Singapore"), "rule": az_tmp("1 Aug 2026 to 1 Aug 2027")},
  {"passports": L("Algeria;Andorra;Argentina;Australia;Austria;Bahamas;Barbados;Belgium;Bolivia;Brazil;Brunei;Bulgaria;Canada;Chile;Colombia;Costa Rica;Croatia;Cuba;Cyprus;Czech Republic;Denmark;Djibouti;Ecuador;Estonia;Finland;France;Germany;Greece;Guatemala;Vatican;Honduras;Hungary;Iceland;India;Indonesia;Iran;Ireland;Israel;Italy;Jamaica;Latvia;Liechtenstein;Lithuania;Luxembourg;Malaysia;Malta;Mauritius;Mexico;Monaco;Mongolia;Montenegro;Nepal;Netherlands;New Zealand;North Macedonia;Norway;Pakistan;Panama;Paraguay;Peru;Poland;Portugal;Romania;San Marino;Seychelles;Slovakia;Slovenia;South Africa;Spain;Sri Lanka;Sweden;Switzerland;Thailand;Trinidad and Tobago;Turkmenistan;United Kingdom;United States;Vietnam"),
   "rule": AZ_EV},
 ]})

# ---------------- Nepal (Department of Immigration — Visa information: tourist visa, and the visa-on-arrival restrictions, read
# 4 Dec 2026)
NP_VOA = {"name": "Nepal tourist visa on arrival", "url": "https://immigration.gov.np/visa-information",
          "fee": "USD 30 (15 days), USD 50 (30 days), USD 125 (90 days)",
          "steps": ["Fill in the arrival card and the online tourist visa form before arrival (or at the airport kiosks); print the barcode receipt, valid 15 days",
                    "Pay the visa fee at the bank counter on arrival (carry some cash)",
                    "Show the form, receipt and passport at the immigration desk"]}
NP_ARR = {"status": "visa_on_arrival", "max_stay_days": 90, "stay_rule": "15, 30 or 90 days as paid", "authorization": NP_VOA,
          "notes": "You can also get the visa in advance from a Nepalese mission; then enter within 6 months of issue."}
save("NP", {
 "source_name": "Department of Immigration, Nepal — Visa information (tourist visa, gratis visas, visa-on-arrival restrictions)",
 "source_url": "https://immigration.gov.np/visa-information",
 "summary": "Indian citizens need no visa. Most nationalities get a tourist visa on arrival at Tribhuvan airport and other entry points (USD 30 for 15 days, 50 for 30, 125 for 90) after filling in the online form. SAARC citizens (first 30 days in a visa year) and Chinese citizens get it free. Citizens of 12 countries must get a visa in advance.",
 "default": NP_ARR,
 "groups": [
  {"passports": L("India"), "rule": {"status": "visa_free", "max_stay_days": None, "stay_rule": "No visa needed"}},
  {"passports": L("Bangladesh;Bhutan;Maldives;Pakistan;Sri Lanka"),
   "rule": NP_ARR | {"notes": "Free (gratis) for up to 30 days on the first visit in a visa year; longer stays pay the normal fee."}},
  {"passports": L("China"), "rule": NP_ARR | {"notes": "Free (gratis) for Chinese citizens; the online form is still required."}},
  {"passports": L("Nigeria;Ghana;Zimbabwe;Eswatini;Cameroon;Somalia;Liberia;Ethiopia;Iraq;Palestine;Afghanistan;Syria"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa",
            "authorization": {"name": "Nepal tourist visa (in advance)", "url": "https://immigration.gov.np/visa-information",
                              "where": "Apply at a Nepalese embassy or through the online mission portal before travelling"},
            "notes": "Not eligible for a visa on arrival."}},
 ]})

# ---------------- Mongolia, in part (Immigration Agency — countries exempted from tourist visas for up to 30 days in 2026):
# visa-free agreements (consul.mn, unreachable on 4 Dec 2026) and e-visa nationalities keep the dataset value
save("MN", {
 "source_name": "Immigration Agency of Mongolia — countries exempted from tourist visa requirements (up to 30 days) in 2026",
 "source_url": "https://immigration.gov.mn/en/articles/537/",
 "summary": "In 2026 citizens of 34 countries (most of Europe, the UK, Australia and New Zealand) may visit for tourism for up to 30 days without a visa. Other nationalities are not confirmed here: many have bilateral visa-free agreements or can use the e-visa.",
 "default": None,
 "groups": [
  {"passports": L("Austria;Belgium;Hungary;Greece;Denmark;Spain;Italy;Latvia;Lithuania;Liechtenstein;Luxembourg;Malta;Netherlands;Poland;Portugal;Slovakia;Slovenia;Finland;France;Croatia;Czech Republic;Sweden;Estonia;Norway;Iceland;Switzerland;Bulgaria;Ireland;Cyprus;Romania;Monaco;United Kingdom;Australia;New Zealand"),
   "rule": {"status": "visa_free", "max_stay_days": 30, "stay_rule": "Up to 30 days for tourism, under the 2026 exemption (to 31 Dec 2026)",
            "conditions": ["Tourism only, no work"], "notes": "The exemption was decided for 2026; check whether it is renewed for 2027."}},
 ]})

# ---------------- Chile (Ministry of Foreign Affairs — Cuadro de aranceles de visas de permanencia transitoria simple y múltiple,
# corrected 6 Mar 2026, 202 rows read in full). Columns: visa? | single-entry fee USD | single stay | multiple fee | multiple stay
CL_URL = "https://www.consulado.gob.cl/cuadro-de-visas-y-aranceles-de-chile"
CL_TABLE = """Afghanistan|SI|30|30|68|60
Albania|NO|0|90|0|90
Germany|NO|0|90|0|90
Andorra|NO|0|90|0|90
Angola|SI|80|30|108|90
Antigua and Barbuda|NO|0|90|0|90
Saudi Arabia|SI|28|30|93|90
Algeria|SI|40|90|48|90
Argentina|NO|0|90|0|90
Armenia|SI|37|21|58|90
Australia|NO|0|90|0|90
Austria|NO|0|90|0|90
Azerbaijan|SI|40|30|88|90
Bahamas|NO|0|90|0|90
Bahrain|SI|15|30|75|30
Bangladesh|SI|10|90|18|90
Barbados|NO|0|90|0|90
Belarus|SI|60|30|128|90
Belgium|NO|0|90|0|90
Belize|NO|0|30|0|90
Benin|SI|54|30|68|60
Bhutan|SI|50|30|108|90
Bolivia|NO|0|90|0|90
Bosnia and Herzegovina|NO|0|90|0|90
Botswana|SI|92|90|146|90
Brazil|NO|0|90|0|90
Brunei|SI|16|90|33|90
Bulgaria|NO|0|90|0|90
Burkina Faso|SI|50|30|108|90
Burundi|SI|90|30|128|90
Cape Verde|SI|50|30|108|90
Cambodia|SI|30|30|44|30
Cameroon|SI|25|30|58|60
Canada|NO|0|90|0|90
Qatar|SI|27|30|35|30
Chad|SI|50|30|108|90
China|SI|0|90|0|90
Cyprus|NO|0|90|0|90
Colombia|NO|0|90|0|90
DR Congo|SI|70|90|78|90
Republic of the Congo|SI|25|30|50|60
North Korea|SI|40|90|48|90
South Korea|NO|0|90|0|90
Costa Rica|NO|0|90|0|90
Ivory Coast|SI|66|90|-|-
Croatia|NO|0|90|0|90
Cuba|SI|15|30|108|30
Denmark|NO|0|90|0|90
Djibouti|SI|50|30|-|-
Dominica|SI|74|90|82|90
Ecuador|NO|0|90|0|90
Egypt|SI|30|30|58|30
El Salvador|NO|0|90|0|90
United Arab Emirates|NO|0|90|0|90
Eritrea|SI|30|30|68|90
Slovakia|NO|0|90|0|90
Slovenia|NO|0|90|0|90
Spain|NO|0|90|0|90
United States|NO|0|90|0|90
Estonia|NO|0|90|0|90
Eswatini|SI|6|90|27|90
Ethiopia|SI|20|30|58|60
Russia|NO|0|90|0|90
Fiji|NO|0|90|0|90
Philippines|SI|40|60|88|90
Finland|NO|0|90|0|90
France|NO|0|90|0|90
Gabon|SI|60|90|68|90
Gambia|SI|50|30|-|-
Georgia|NO|0|90|0|90
Ghana|SI|22|90|51|90
Grenada|NO|0|90|0|90
Greece|NO|0|90|0|90
Guatemala|NO|0|90|0|90
Guinea|SI|4|60|12|60
Guinea-Bissau|SI|50|30|-|-
Equatorial Guinea|SI|25|30|58|60
Guyana|NO|0|90|0|90
Haiti|SI|0|30|-|-
Honduras|NO|0|90|0|90
Hong Kong|NO|0|90|0|90
Hungary|NO|0|90|0|90
India|SI|42|90|76|90
Indonesia|NO|0|60|123|90
Iraq|SI|40|30|-|-
Iran|SI|100|30|154|90
Ireland|NO|0|90|0|90
Iceland|NO|0|90|0|90
Comoros|SI|50|30|-|-
Marshall Islands|SI|35|90|43|90
Solomon Islands|SI|40|30|-|-
Israel|NO|0|90|0|90
Italy|NO|0|90|0|90
Jamaica|NO|0|90|0|90
Japan|NO|0|90|0|90
Jordan|SI|56|90|178|90
Kazakhstan|SI|0|30|0|90
Kenya|SI|51|90|108|90
Kyrgyzstan|SI|36|90|68|90
Kiribati|SI|23|30|48|90
Kosovo|SI|0|90|0|90
Kuwait|SI|55|30|63|30
Laos|SI|30|30|-|-
Lesotho|SI|150|90|258|90
Latvia|NO|0|90|0|90
Lebanon|SI|84|30|125|90
Liberia|SI|25|30|58|60
Libya|SI|63|90|-|-
Liechtenstein|NO|0|90|0|90
Lithuania|NO|0|90|0|90
Luxembourg|NO|0|90|0|90
Macao|NO|0|30|0|30
North Macedonia|NO|0|90|0|90
Madagascar|SI|25|30|58|60
Malaysia|NO|0|30|0|30
Malawi|SI|75|90|83|90
Maldives|SI|15|30|38|90
Mali|SI|25|30|58|60
Malta|NO|0|90|0|90
Morocco|SI|0|90|0|90
Mauritius|NO|0|90|0|90
Mauritania|SI|25|90|33|90
Mexico|NO|0|90|0|90
Micronesia|SI|25|30|58|60
Moldova|NO|0|90|0|90
Monaco|NO|0|90|0|90
Mongolia|NO|0|90|0|90
Montenegro|NO|0|90|0|90
Mozambique|SI|128|30|246|90
Myanmar|SI|29|30|61|90
Namibia|SI|71|90|-|-
Nauru|SI|0|30|-|-
Nepal|SI|40|90|108|90
Nicaragua|NO|0|90|0|90
Niger|SI|50|30|-|-
Nigeria|SI|200|30|208|60
Norway|NO|0|90|0|90
New Zealand|NO|0|90|0|90
Oman|SI|14|30|138|60
Netherlands|NO|0|90|0|90
Pakistan|SI|122|30|202|90
Palau|SI|0|90|0|90
Palestine|SI|0|90|0|90
Panama|NO|0|90|0|90
Papua New Guinea|SI|0|60|0|60
Paraguay|NO|0|90|0|90
Peru|NO|0|90|0|90
Poland|NO|0|90|0|90
Portugal|NO|0|90|0|90
United Kingdom|NO|0|90|0|90
Central African Republic|SI|50|30|-|-
Czech Republic|NO|0|90|0|90
Dominican Republic|SI|10|30|18|30
Romania|NO|0|90|0|90
Rwanda|SI|50|30|68|90
Samoa|SI|0|30|0|30
Saint Kitts and Nevis|NO|0|90|0|90
San Marino|NO|0|90|0|90
Saint Vincent and the Grenadines|NO|0|90|0|90
Saint Lucia|NO|0|90|0|90
Vatican|NO|0|90|0|90
Sao Tome and Principe|SI|25|30|58|60
Senegal|SI|25|30|58|60
Serbia|NO|0|90|0|90
Seychelles|SI|0|90|0|90
Sierra Leone|SI|50|30|-|-
Singapore|NO|0|30|0|30
Syria|SI|80|90|153|90
Somalia|SI|50|30|-|-
Sri Lanka|SI|30|90|30|90
South Africa|NO|0|90|-|-
Sudan|SI|35|90|78|90
South Sudan|SI|35|90|78|90
Sweden|NO|0|90|0|90
Switzerland|NO|0|90|0|90
Suriname|NO|0|90|0|90
Thailand|NO|0|90|0|90
Taiwan|NO|0|90|0|90
Tanzania|SI|50|90|108|90
Tajikistan|SI|50|30|68|30
Timor-Leste|SI|35|30|43|60
Togo|SI|50|30|-|-
Tonga|NO|0|90|0|90
Trinidad and Tobago|NO|0|90|0|90
Tunisia|SI|0|90|0|90
Turkmenistan|SI|5|30|159|90
Turkey|NO|0|90|0|90
Tuvalu|SI|0|90|0|90
Ukraine|NO|0|90|0|90
Uganda|SI|50|90|108|90
Uruguay|NO|0|90|0|90
Uzbekistan|SI|60|90|88|90
Vanuatu|SI|23|30|31|30
Venezuela|SI|50|90|-|-
Vietnam|NO|0|90|0|90
Yemen|SI|80|60|-|-
Zambia|SI|50|90|88|90
Zimbabwe|SI|16|90|32|90"""
CL_PA = ("Exempt from the visa if you hold permanent residence in a Pacific Alliance country (Colombia, Mexico or Peru).")
CL_FOOT = {
 **{n: CL_PA for n in ("Belarus;Botswana;Brunei;Burkina Faso;Cambodia;Ivory Coast;Cuba;Dominica;Gabon;Ghana;Marshall Islands;Solomon Islands;"
                        "Kiribati;Laos;Madagascar;Malawi;Maldives;Micronesia;Nauru;Palau;Papua New Guinea;Samoa;Seychelles;Timor-Leste;"
                        "Tuvalu;Vanuatu;Zambia;Zimbabwe").split(";")},
 "China": "Exempt from the visa if you hold a US or Canadian visa (any type except C/transit) or a US Green Card, valid at least 6 more months.",
 "India": "Exempt from the visa if you hold a US visa (except C) or a US Green Card, valid at least 6 more months.",
 "Dominican Republic": "Exempt from the visa if you hold a US visa (except C) or a US Green Card, valid at least 6 more months.",
}
CL_FREE_C = ["Passport valid for the whole stay", "Tourism, business or visits only (permanencia transitoria); no paid work"]


def cl_rule(name, visa, fs, ss, fm, sm):
    if visa == "NO":
        stay = int(ss)
        r = {"status": "visa_free", "max_stay_days": stay, "stay_rule": f"Up to {stay} days as a visitor (permanencia transitoria)",
             "conditions": CL_FREE_C}
        if name == "Indonesia":
            r["notes"] = "The exemption covers one entry of up to 60 days; a multiple-entry visa costs USD 123."
        if name == "Australia":
            r["notes"] = "No visa needed since 17 September 2025."
        return r
    fee = "Free" if fs == "0" else f"USD {fs}"
    fee += f" single entry (up to {ss} days)"
    if fm != "-":
        fee += "; " + ("free" if fm == "0" else f"USD {fm}") + f" multiple entry (up to {sm} days)"
    r = {"status": "visa_required", "max_stay_days": int(ss), "stay_rule": f"Up to {ss} days on a single-entry visa",
         "authorization": {"name": "Chile visitor visa (autorización previa o visa de permanencia transitoria)",
                           "url": "https://www.chileatiende.gob.cl/fichas/115648-autorizacion-previa-o-visa", "fee": fee,
                           "where": "Apply online on the Ministry of Foreign Affairs consular services platform; a Chilean consulate issues it",
                           "steps": ["Apply on the Minrel consular services platform with your passport and the documents it asks for",
                                     "Pay the fee for your nationality and wait for the consulate's decision",
                                     "Enter Chile while the visa is valid; border officials may still refuse entry"]}}
    if name in CL_FOOT:
        r["notes"] = CL_FOOT[name]
    return r


CL_GROUPS = []
for line in CL_TABLE.splitlines():
    n, *cols = line.split("|")
    p = L(n)
    if p:
        CL_GROUPS.append({"passports": p, "rule": cl_rule(n, *cols)})
save("CL", {
 "source_name": "Ministry of Foreign Affairs of Chile — table of visitor visa (permanencia transitoria) requirements and fees, corrected 6 Mar 2026",
 "source_url": CL_URL,
 "summary": "About 95 nationalities visit Chile without a visa, mostly for up to 90 days (30 for Malaysia, Singapore, Macao and Belize, 60 for Indonesia). Everyone else needs a visitor visa from a Chilean consulate, applied for online; fees run from free to USD 200 depending on nationality. Some nationalities are exempt with a US visa or Pacific Alliance residence.",
 "default": None,
 "groups": CL_GROUPS})

# ---------------- Ecuador (Ministry of Foreign Affairs and Human Mobility — list of countries whose citizens need a visa to enter
# Ecuador, read 4 Dec 2026): everyone else enters as a tourist without a visa. The stay length isn't stated on that page, and
# the procedure pages at gob.ec were unreachable, so it's left out.
EC_URL = "https://www.cancilleria.gob.ec/2020/06/30/lista-de-paises-que-deben-presentar-visa-al-ingresar-al-ecuador/"
EC_VISA = L("Afghanistan;Angola;Bangladesh;Cameroon;Cuba;Egypt;Eritrea;Ethiopia;Philippines;Gambia;Ghana;Guinea;Kenya;India;Iraq;Iran;Libya;"
            "Nigeria;Pakistan;Nepal;DR Congo;North Korea;Senegal;Syria;Sri Lanka;Somalia;Venezuela;Vietnam;Yemen;Haiti;Republic of the Congo;"
            "Mali;Ivory Coast;Myanmar;Uzbekistan;Tajikistan;Albania;Chad;Guinea-Bissau;Kyrgyzstan;Mauritania;Sierra Leone;Sudan;South Sudan;China")
EC_V = {"status": "visa_required", "stay_rule": "As granted on the visa",
        "authorization": {"name": "Ecuador tourist visa", "url": EC_URL,
                          "where": "Apply to an Ecuadorian consulate (Ministry of Foreign Affairs and Human Mobility) before travelling"}}
save("EC", {
 "source_name": "Ministry of Foreign Affairs and Human Mobility, Ecuador — list of countries whose citizens must present a visa to enter Ecuador",
 "source_url": EC_URL,
 "summary": "Citizens of 45 countries (including China, India, Cuba, Venezuela and much of Africa and South Asia) need a visa before travelling to Ecuador. Everyone else enters as a tourist without a visa.",
 "default": {"status": "visa_free", "max_stay_days": None, "stay_rule": "Tourist stay as granted at entry",
             "notes": "The ministry's list doesn't state the stay; ask the border officer or an Ecuadorian consulate how long you may stay."},
 "groups": [
  {"passports": [p for p in EC_VISA if p != "HT"], "rule": EC_V},
  {"passports": L("Haiti"), "rule": EC_V | {"notes": "Haitian citizens must also complete a tourist registration before travelling."}},
 ]})

# ---------------- Morocco, in part (Ministry of Foreign Affairs — consular portal, list of countries whose citizens are exempt from
# the entry visa, read 4 Dec 2026). Only the listed nationalities are set; the e-visa checker at acces-maroc.ma couldn't be read
# in bulk, so everyone else keeps the dataset value.
MA_URL = "https://www.consulat.ma/fr/liste-des-pays-dont-les-ressortissants-sont-dispenses-du-visa-dentree-au-maroc"
MA_FREE = {"status": "visa_free", "max_stay_days": None, "stay_rule": "Visa-exempt; stay as granted at entry",
           "conditions": ["Passport valid longer than the stay"]}
MA_AEVM = {"status": "eta", "max_stay_days": None, "stay_rule": "As granted with the AEVM",
           "authorization": {"name": "Electronic Travel Authorisation for Morocco (AEVM)", "url": "https://www.acces-maroc.ma/",
                             "steps": ["Apply online at acces-maroc.ma before travelling", "Travel with the authorisation and your passport"]},
           "notes": "Visa-exempt, but an AEVM is required before travel."}
save("MA", {
 "source_name": "Ministry of Foreign Affairs of Morocco (consular portal) — countries whose citizens are exempt from the entry visa",
 "source_url": MA_URL,
 "summary": "Citizens of about 70 countries, including the EU, UK, US, Canada, Australia, Japan, China, Russia, Brazil and the Gulf states, enter Morocco without a visa. Malian, Congolese (Brazzaville) and Guinean citizens need an AEVM online first. Other nationalities are not confirmed here: many can apply for Morocco's e-visa at acces-maroc.ma.",
 "default": None,
 "groups": [
  {"passports": L("Algeria;Liechtenstein;Germany;Lithuania;Austria;Luxembourg;Australia;Macao;Saudi Arabia;Argentina;Belgium;Bahrain;Malta;Brazil;Mexico;"
                  "Bulgaria;Niger;Burkina Faso;Norway;Ivory Coast;New Zealand;Canada;Oman;Chile;Portugal;China;Netherlands;Cyprus;Philippines;Colombia;Peru;"
                  "Poland;South Korea;Croatia;Qatar;Denmark;Romania;Russia;United Arab Emirates;San Marino;Spain;Andorra;Senegal;Estonia;Singapore;United States;"
                  "Switzerland;Finland;Slovenia;France;Monaco;Slovakia;Gabon;Sweden;United Kingdom;Czech Republic;Greece;Tunisia;Turkey;Iceland;Togo;Italy;"
                  "Ireland;Indonesia;Japan;Kuwait;Latvia"), "rule": MA_FREE},
  {"passports": L("Malaysia;Hungary"), "rule": MA_FREE | {"max_stay_days": 90, "stay_rule": "Up to 90 days"}},
  {"passports": L("Maldives;Hong Kong"), "rule": MA_FREE | {"max_stay_days": 30, "stay_rule": "Up to 30 days"}},
  {"passports": L("Dominican Republic"), "rule": MA_FREE | {"max_stay_days": 60, "stay_rule": "60 days, renewable once for the same period within a year"}},
  {"passports": L("Mali;Republic of the Congo;Guinea"), "rule": MA_AEVM},
 ]})

# ---------------- Bosnia and Herzegovina (Ministry of Foreign Affairs — "Vize", one page per country, all 193 read 4 Dec 2026).
# Pages that state no rule for ordinary passports (Russia, Georgia, Ukraine, Vanuatu; Turkey has no page) keep the dataset value.
BA_URL = "https://www.mvp.gov.ba/bs/vize"
BA_FREE = {"status": "visa_free", "max_stay_days": 90, "stay_rule": "Up to 90 days within 6 months (180 days) from the first entry",
           "conditions": ["Valid passport"]}
save("BA", {
 "source_name": "Ministry of Foreign Affairs of Bosnia and Herzegovina — visa regime for foreign citizens, per country",
 "source_url": BA_URL,
 "summary": "Citizens of the EU, Schengen states, the UK, US, Canada, Australia, Japan, China, Israel, Qatar, Kuwait, the UAE and most of Latin America visit visa-free for up to 90 days in 6 months. About 100 nationalities, including India, Indonesia, Thailand, Saudi Arabia and most of Africa, need a visa from a Bosnian embassy.",
 "default": None,
 "groups": [
  {"passports": L("Albania;Andorra;Antigua and Barbuda;Argentina;Australia;Austria;Azerbaijan;Barbados;Belgium;Brunei;Bulgaria;Montenegro;Czech Republic;Chile;"
                  "Denmark;Dominica;Estonia;Finland;France;Greece;Grenada;Guatemala;Honduras;Croatia;Ireland;Iceland;Italy;Israel;Japan;Canada;Qatar;China;Cyprus;"
                  "Kiribati;Colombia;South Korea;Costa Rica;Kuwait;Latvia;Liechtenstein;Lithuania;Luxembourg;Hungary;Malaysia;Malta;Marshall Islands;Mauritius;Mexico;"
                  "Micronesia;Moldova;Monaco;Nicaragua;Netherlands;Norway;New Zealand;Germany;Palau;Panama;Paraguay;Peru;Poland;Portugal;Romania;El Salvador;Samoa;"
                  "San Marino;Seychelles;Singapore;United States;North Macedonia;Slovakia;Slovenia;Solomon Islands;Serbia;Saint Lucia;Vatican;Saint Kitts and Nevis;"
                  "Saint Vincent and the Grenadines;Spain;Switzerland;Sweden;Timor-Leste;Tonga;Trinidad and Tobago;Tuvalu;United Arab Emirates;United Kingdom;Uruguay;Venezuela"),
   "rule": BA_FREE},
  {"passports": L("Brazil"), "rule": BA_FREE | {"stay_rule": "Up to 90 days per stay, at most 180 days a year"}},
  {"passports": L("Afghanistan;Algeria;Angola;Armenia;Bahamas;Bahrain;Bangladesh;Belize;Benin;Belarus;Botswana;Bolivia;Burkina Faso;Burundi;Bhutan;"
                  "Central African Republic;Chad;Dominican Republic;Djibouti;Egypt;Ecuador;Equatorial Guinea;Eritrea;Ethiopia;Fiji;Philippines;Gabon;Gambia;Ghana;"
                  "Guyana;Guinea;Guinea-Bissau;Haiti;India;Indonesia;Iraq;Iran;Jamaica;Yemen;Jordan;South Africa;Cambodia;Cameroon;Cape Verde;Kazakhstan;Kenya;"
                  "Kyrgyzstan;Comoros;Republic of the Congo;DR Congo;North Korea;Cuba;Laos;Lesotho;Lebanon;Liberia;Libya;Madagascar;Malawi;Maldives;Mali;Morocco;"
                  "Mauritania;Myanmar;Mongolia;Mozambique;Namibia;Nauru;Nepal;Niger;Nigeria;Ivory Coast;Oman;Pakistan;Palestine;Papua New Guinea;Rwanda;"
                  "Sao Tome and Principe;Saudi Arabia;Senegal;Sierra Leone;Syria;Somalia;Sudan;Suriname;Eswatini;Sri Lanka;Tajikistan;Thailand;Tanzania;Togo;"
                  "Tunisia;Turkmenistan;Uganda;Uzbekistan;Vietnam;Zambia;Zimbabwe"),
   "rule": {"status": "visa_required", "stay_rule": "As granted on the visa",
            "authorization": {"name": "Bosnia and Herzegovina visa", "url": BA_URL,
                              "where": "Apply at an embassy or consulate of Bosnia and Herzegovina before travelling"}}},
 ]})

# ---------------- Pakistan, in part (Pakistan Online Visa System, NADRA / Ministry of Interior — tourist visa page and the list of
# countries eligible for the online visa, read 4 Dec 2026). GCC citizens need no visa; the listed nationalities apply online;
# passports not on the list (India among them) keep the dataset value.
PK_URL = "https://visa.nadra.gov.pk/tourist-visa/"
PK_GCC = L("Saudi Arabia;United Arab Emirates;Qatar;Kuwait;Bahrain;Oman")
PK_LIST = L("Albania;Andorra;Angola;Antigua and Barbuda;Argentina;Australia;Austria;Azerbaijan;Bahamas;Bangladesh;Barbados;Belarus;Belgium;Belize;Benin;"
            "Bolivia;Bosnia and Herzegovina;Botswana;Brazil;Brunei;Bulgaria;Burkina Faso;Burundi;Cambodia;Cameroon;Canada;Cape Verde;Central African Republic;"
            "Chile;China;Colombia;Comoros;Republic of the Congo;Costa Rica;Ivory Coast;Croatia;Cuba;Cyprus;Czech Republic;Denmark;Djibouti;Dominica;"
            "Dominican Republic;Ecuador;Egypt;El Salvador;Equatorial Guinea;Eritrea;Estonia;Ethiopia;Fiji;Finland;France;Gabon;Gambia;Georgia;Germany;Ghana;"
            "Greece;Grenada;Guatemala;Guinea;Guinea-Bissau;Guyana;Haiti;Vatican;Honduras;Hungary;Iceland;Indonesia;Iran;Ireland;Italy;Jamaica;Japan;Jordan;"
            "Kazakhstan;Kenya;Kiribati;South Korea;Kyrgyzstan;Laos;Latvia;Lebanon;Lesotho;Liberia;Liechtenstein;Lithuania;Luxembourg;North Macedonia;"
            "Madagascar;Malawi;Malaysia;Maldives;Mali;Malta;Marshall Islands;Mauritius;Mexico;Micronesia;Moldova;Monaco;Mongolia;Montenegro;Morocco;"
            "Mozambique;Myanmar;Namibia;Nauru;Nepal;Netherlands;New Zealand;Nicaragua;Niger;Kosovo;Norway;Palau;Panama;Papua New Guinea;Paraguay;Peru;"
            "Philippines;Poland;Portugal;Romania;Russia;Rwanda;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;San Marino;"
            "Sao Tome and Principe;Senegal;Serbia;Seychelles;Sierra Leone;Singapore;Slovakia;Slovenia;Solomon Islands;South Africa;Spain;Sri Lanka;"
            "Suriname;Sweden;Switzerland;Tajikistan;Tanzania;Thailand;Timor-Leste;Togo;Tonga;Trinidad and Tobago;Tunisia;Turkey;Turkmenistan;Tuvalu;"
            "United Kingdom;United States;Uganda;Ukraine;Uruguay;Uzbekistan;Vanuatu;Venezuela;Vietnam;Samoa;Zambia;Zimbabwe;Algeria;South Sudan;Nigeria;"
            "Sudan;Libya;Eswatini;DR Congo;Iraq;Syria;Yemen;Palestine;North Korea;Afghanistan;Bhutan;Mauritania;Chad;Somalia")
PK_EV = {"status": "evisa", "max_stay_days": 90, "stay_rule": "Single entry, up to 3 months",
         "authorization": {"name": "Pakistan tourist visa (online)", "url": PK_URL,
                           "documents": ["Passport", "Photograph", "Hotel booking details"],
                           "steps": ["Apply online on the Pakistan Online Visa System (visa.nadra.gov.pk): category Tourist/Visit, individual, less than 3 months",
                                     "Upload the documents and submit; if the application is sent back for review, resubmit within 7 days",
                                     "Travel with the visa grant once approved"],
                           "processing": "7–10 working days (4 weeks for Afghan and Somali passports)"}}
save("PK", {
 "source_name": "Pakistan Online Visa System (NADRA, Ministry of Interior) — tourist visa and countries eligible for the online visa",
 "source_url": PK_URL,
 "summary": "Citizens of GCC countries need no visa. Citizens of about 190 other countries apply online for a tourist visa (single entry, up to 3 months, 7–10 working days) with a passport, photo and hotel booking. Indian citizens are not on the online list.",
 "default": None,
 "groups": [
  {"passports": PK_GCC, "rule": {"status": "visa_free", "max_stay_days": None, "stay_rule": "No visa needed for GCC citizens"}},
  {"passports": [p for p in PK_LIST if p not in PK_GCC], "rule": PK_EV},
 ]})

# ---------------- Barbados (Ministry of Foreign Affairs and Foreign Trade — visa requirements table, Consular Section, revised
# 5 Aug 2022; the ministry's visa page links it as the list of visitors who need a visa, read 4 Dec 2026).
# Value per country: V = visa required; a number = the stated maximum stay in days; 0 = no visa, stay not stated.
BB_URL = "https://www.foreign.gov.bb/visa-information/"
BB_EU = "EU"  # EU short-stay waiver of 28 May 2009: up to 3 months in any 6-month period
BB_TABLE = {
 "Afghanistan": "V", "Albania": 28, "Algeria": 90, "Andorra": 0, "Angola": 90, "Antigua and Barbuda": 0, "Argentina": 0, "Armenia": 28,
 "Australia": 180, "Austria": BB_EU, "Azerbaijan": 28, "Bahamas": 0, "Bahrain": 0, "Bangladesh": 180, "Belarus": 28, "Belgium": BB_EU,
 "Belize": 180, "Benin": 90, "Bhutan": 90, "Bolivia": 90, "Bosnia and Herzegovina": "V", "Botswana": 60, "Brazil": 180, "Brunei": 180,
 "Bulgaria": BB_EU, "Burkina Faso": 0, "Burundi": 0, "Cambodia": 90, "Cameroon": 0, "Canada": 180, "Cape Verde": 90,
 "Central African Republic": 90, "Chad": 90, "Chile": 90, "China": 0, "Hong Kong": 0, "Macao": 0, "Colombia": 90, "Comoros": 90,
 "Republic of the Congo": 90, "DR Congo": 90, "Costa Rica": 30, "Ivory Coast": 90, "Croatia": 28, "Cuba": 28, "Cyprus": BB_EU,
 "Czech Republic": BB_EU, "Denmark": BB_EU, "Djibouti": 90, "Dominica": 0, "Dominican Republic": "V", "Ecuador": 90, "Egypt": 90,
 "El Salvador": 0, "Equatorial Guinea": 90, "Eritrea": "V", "Estonia": BB_EU, "Ethiopia": 0, "Fiji": 180, "Finland": BB_EU,
 "France": 180, "Gabon": 90, "Gambia": 180, "Georgia": 28, "Germany": BB_EU, "Ghana": 180, "Greece": BB_EU, "Grenada": 180,
 "Guatemala": 0, "Guinea": 90, "Guinea-Bissau": 90, "Guyana": 0, "Haiti": "VH", "Honduras": 90, "Hungary": BB_EU, "Iceland": 180,
 "India": 0, "Indonesia": 0, "Iran": "V", "Iraq": "V", "Ireland": 180, "Israel": 180, "Italy": BB_EU, "Vatican": BB_EU, "Jamaica": 180,
 "Japan": 90, "Jordan": 0, "Kazakhstan": 28, "Kenya": 0, "Kiribati": 180, "North Korea": "V", "South Korea": 0, "Kuwait": 90,
 "Kyrgyzstan": 28, "Laos": "V", "Latvia": BB_EU, "Lebanon": 90, "Lesotho": 180, "Liberia": 0, "Libya": "V", "Liechtenstein": 180,
 "Lithuania": BB_EU, "Luxembourg": BB_EU, "North Macedonia": 90, "Madagascar": 90, "Malawi": 180, "Malaysia": 180, "Mali": 180,
 "Malta": BB_EU, "Marshall Islands": 90, "Mauritania": 180, "Mauritius": 180, "Mexico": 28, "Micronesia": 90, "Moldova": 28,
 "Monaco": 0, "Mongolia": 90, "Montenegro": 90, "Morocco": 0, "Mozambique": 0, "Myanmar": "V", "Namibia": 0, "Nauru": 90, "Nepal": 90,
 "Netherlands": BB_EU, "New Zealand": 180, "Nicaragua": 28, "Niger": 90, "Nigeria": 180, "Norway": 180, "Oman": 0, "Pakistan": 90,
 "Palau": 90, "Panama": 90, "Papua New Guinea": "V", "Paraguay": 90, "Peru": 28, "Philippines": 0, "Poland": BB_EU, "Portugal": BB_EU,
 "Qatar": 0, "Romania": BB_EU, "Russia": 28, "Rwanda": 0, "Samoa": 180, "San Marino": 0, "Sao Tome and Principe": 90, "Saudi Arabia": 0,
 "Senegal": 0, "Serbia": 0, "Seychelles": 180, "Sierra Leone": 180, "Singapore": 180, "Slovakia": BB_EU, "Slovenia": BB_EU,
 "Solomon Islands": 180, "Somalia": "V", "South Africa": 180, "Spain": BB_EU, "Sri Lanka": 180, "Saint Kitts and Nevis": 180,
 "Saint Lucia": 180, "Saint Vincent and the Grenadines": 180, "South Sudan": 90, "Sudan": 90, "Suriname": 180, "Eswatini": 180,
 "Sweden": BB_EU, "Switzerland": 180, "Syria": "V", "Taiwan": "V", "Tajikistan": 0, "Tanzania": 180, "Thailand": 0, "Togo": 90,
 "Tonga": 180, "Trinidad and Tobago": 180, "Tunisia": 180, "Turkey": 180, "Turkmenistan": 28, "Tuvalu": 180, "Uganda": 180,
 "Ukraine": 28, "United Arab Emirates": 0, "United Kingdom": 0, "United States": 180, "Uruguay": 180, "Uzbekistan": 28, "Vanuatu": 180,
 "Venezuela": 28, "Vietnam": 0, "Yemen": "V", "Zambia": 180, "Zimbabwe": 180,
}
BB_VISA = {"status": "visa_required", "stay_rule": "As granted on the visa",
           "authorization": {"name": "Barbados entry visa", "url": "https://immigration.gov.bb/pages/Visa_Requirements.aspx",
                             "fee": "US$107 single entry (one entry within 3 months); US$211 multiple entry (within 6 months)",
                             "documents": ["Application form, completed in full and signed", "One passport-size photograph",
                                           "Copies of the passport's outer cover and bio page", "Birth certificate (and marriage certificate if applicable)",
                                           "Cover letter to the Chief Immigration Officer: purpose, entry date and length of visit",
                                           "Employment letter or letter from your school", "Proof of status if you live outside your country of birth",
                                           "Banker's draft or money order for the fee"],
                             "steps": ["Apply online on the Barbados Immigration Department portal (apps.immigration.gov.bb), or at a Barbados mission abroad",
                                       "Apply before booking travel; the visa is issued as a letter accepted at check-in and at the border"],
                             "processing": "3 weeks"}}
BB_GROUPS = {}
for name, v in BB_TABLE.items():
    if v == "V":
        rule = BB_VISA
    elif v == "VH":
        rule = BB_VISA | {"notes": "Exempt if you are a permanent resident of the UK, US (green card), Canada or a Schengen country."}
    elif v == 0:
        rule = {"status": "visa_free", "max_stay_days": None, "stay_rule": "No visa needed; stay as granted on arrival"}
    elif v == BB_EU:
        rule = {"status": "visa_free", "max_stay_days": 90, "stay_rule": "Up to 3 months in any 6-month period (EU–Barbados visa waiver)"}
    else:
        rule = {"status": "visa_free", "max_stay_days": v, "stay_rule": f"Up to {v} days" if v < 180 else "Up to 6 months"}
    BB_GROUPS.setdefault(json.dumps(rule, sort_keys=True), (rule, []))[1].extend(L(name))
save("BB", {
 "source_name": "Ministry of Foreign Affairs and Foreign Trade, Barbados — visa requirements table (Consular Section, revised 5 Aug 2022)",
 "source_url": BB_URL,
 "summary": "Most nationalities visit Barbados without a visa, for 28 days to 6 months depending on nationality (EU citizens 3 months in 6). Citizens of 16 countries, including Afghanistan, Iran, Iraq, Syria, Taiwan, the Dominican Republic and Bosnia and Herzegovina, need an entry visa first (US$107 single entry, about 3 weeks). Haitian citizens need one unless they live in the UK, US, Canada or Schengen area.",
 "default": None,
 "groups": [{"passports": ps, "rule": r} for r, ps in BB_GROUPS.values()]})

# ---------------- Bahamas (Department of Immigration — Before Your Arrival: visa-exempt countries, visa required, special notes,
# read 4 Dec 2026; visas are issued by the Ministry of Foreign Affairs)
BS_URL = "https://www.immigration.gov.bs/entry-requirements/before-your-arrival/"
BS_COND = ["Passport valid at least 6 months", "Return or onward ticket", "Proof of funds for the stay, or a local sponsor",
           "Completed Bahamas Immigration Disembarkation/Embarkation Card", "No work"]
BS_FREE = {"status": "visa_free", "conditions": BS_COND, "notes": "The period granted is set by the immigration officer and stamped in your passport; extensions are possible at the Department of Immigration."}
BS_VISA_AUTH = {"name": "Bahamas visa (eVisa)", "url": "https://mofa.gov.bs/evisa-online-services/",
                "where": "Apply online through the Ministry of Foreign Affairs eVisa service, or at a designated Bahamian consulate or embassy, before travelling",
                "notes": "Travellers who need a visa and arrive without one are refused entry."}
BS_VISA = {"status": "visa_required", "stay_rule": "As granted on the visa", "authorization": BS_VISA_AUTH, "conditions": BS_COND}
BS_COND_VISA = "Exempt for up to 3 months if you hold a valid visa (with 6+ months left) for Canada, the UK, the US or a Schengen state"
save("BS", {
 "source_name": "Department of Immigration, The Bahamas — Before Your Arrival: visa requirements by nationality",
 "source_url": BS_URL,
 "summary": "Citizens of the US, UK, Canada, Türkiye and 11 European countries may stay up to 8 months without a visa; about 110 other nationalities up to 3 months. About 65 nationalities, including Ukraine, Thailand, the Philippines and much of Africa and Central Asia, must get a visa from the Ministry of Foreign Affairs before travel. Indian and Saudi citizens are exempt only with a US, UK, Canadian or Schengen visa.",
 "default": None,
 "groups": [
  {"passports": L("Antigua and Barbuda;Belgium;Canada;Denmark;Greece;Iceland;Italy;Liechtenstein;Luxembourg;Norway;San Marino;Switzerland;Turkey;United Kingdom;United States"),
   "rule": BS_FREE | {"max_stay_days": 240, "stay_rule": "Up to 8 months"}},
  {"passports": L("Argentina;Armenia;Australia;Austria;Azerbaijan;Bahrain;Bangladesh;Barbados;Belize;Benin;Bolivia;Botswana;Brazil;Brunei;Bulgaria;Cape Verde;Chile;"
                  "China;Colombia;Costa Rica;Croatia;Cyprus;Czech Republic;Dominica;Ecuador;El Salvador;Estonia;Eswatini;Fiji;Finland;France;Gambia;Georgia;Germany;"
                  "Ghana;Grenada;Guatemala;Guyana;Vatican;Honduras;Hungary;Ireland;Israel;Jamaica;Japan;Kenya;Kiribati;South Korea;Kosovo;Kuwait;Latvia;Lesotho;"
                  "Lithuania;Malawi;Malaysia;Maldives;Mali;Malta;Marshall Islands;Mauritius;Mexico;Micronesia;Moldova;Monaco;Namibia;Nauru;Netherlands;New Zealand;"
                  "Nicaragua;North Macedonia;Oman;Panama;Papua New Guinea;Paraguay;Peru;Poland;Portugal;Qatar;Romania;Russia;Rwanda;Saint Kitts and Nevis;Saint Lucia;"
                  "Saint Vincent and the Grenadines;Samoa;Sao Tome and Principe;Seychelles;Sierra Leone;Singapore;Slovakia;Slovenia;Solomon Islands;South Africa;"
                  "Spain;Sri Lanka;Suriname;Sweden;Tanzania;Tonga;Trinidad and Tobago;Tuvalu;Uganda;United Arab Emirates;Uruguay;Vanuatu;Venezuela;Zambia;Zimbabwe;Hong Kong"),
   "rule": BS_FREE | {"max_stay_days": 90, "stay_rule": "Up to 3 months"}},
  {"passports": L("Afghanistan;Albania;Algeria;Angola;Belarus;Bhutan;Bosnia and Herzegovina;Burkina Faso;Burundi;Cambodia;Cameroon;Central African Republic;Chad;"
                  "DR Congo;Republic of the Congo;Ivory Coast;Djibouti;Egypt;Eritrea;Ethiopia;Gabon;Guinea;Guinea-Bissau;Indonesia;Iran;Iraq;Jordan;Kazakhstan;"
                  "North Korea;Kyrgyzstan;Laos;Lebanon;Liberia;Libya;Madagascar;Mauritania;Mongolia;Montenegro;Morocco;Mozambique;Myanmar;Nepal;Niger;Nigeria;"
                  "Pakistan;Palau;Palestine;Philippines;Senegal;Serbia;Somalia;South Sudan;Sudan;Syria;Tajikistan;Thailand;Timor-Leste;Togo;Turkmenistan;Ukraine;"
                  "Uzbekistan;Vietnam;Yemen;Cuba;Equatorial Guinea;Macao;Taiwan"),
   "rule": BS_VISA},
  {"passports": L("India;Saudi Arabia"), "rule": BS_VISA | {"notes": BS_COND_VISA + "."}},
  {"passports": L("Dominican Republic;Haiti"),
   "rule": BS_VISA | {"notes": "Exempt for up to 3 months if you hold a valid permanent residence card or visa (with 6+ months left) for Canada, the UK, the US or a Schengen state."}},
 ]})

# ---------------- Trinidad and Tobago, in part (Ministry of Homeland Security, Immigration Division — list of countries whose
# citizens do not require entry visas, Sept 2024, linked from the e-Visa page; read 4 Dec 2026). The list leaves out the EU and the
# US, which the foreign ministry describes elsewhere as visa-free, so it isn't treated as complete: unlisted passports keep the
# dataset value.
save("TT", {
 "source_name": "Immigration Division, Ministry of Homeland Security, Trinidad and Tobago — countries whose citizens do not require entry visas (Sept 2024)",
 "source_url": "https://homelandsecurity.gov.tt/divisions/immigrationdivision/evisa-online/",
 "summary": "Citizens of 42 listed countries (CARICOM, the UK, Canada and many Commonwealth states) need no visa. Other nationalities are not confirmed here: those who need a visa apply online for a multiple-entry eVisa (TTD 800).",
 "default": None,
 "groups": [
  {"passports": L("Antigua and Barbuda;Bahamas;Bangladesh;Barbados;Belize;Botswana;Brunei;Canada;Dominica;Eswatini;Gambia;Ghana;Grenada;Guyana;Hong Kong;Jamaica;"
                  "Kenya;Kiribati;Lesotho;Malawi;Malaysia;Maldives;Mauritius;Namibia;Nauru;Pakistan;Saint Kitts and Nevis;Saint Lucia;"
                  "Saint Vincent and the Grenadines;Samoa;Seychelles;Sierra Leone;Singapore;Solomon Islands;Suriname;Tonga;Tuvalu;United Kingdom;Vanuatu;Zambia;Zimbabwe"),
   "rule": {"status": "visa_free", "max_stay_days": None, "stay_rule": "No visa needed; stay as granted on arrival",
            "conditions": ["Passport valid at least 6 months"]}},
 ]})

# ---------------- Belize (Immigration and Nationality Department — "Visa: who qualify" table, 236 rows read 4 Dec 2026). Third
# column: a visa is needed only for stays longer than the days shown; where it's empty the stay isn't stated.
BZ_URL = "https://immigration.gov.bz/visa/visa-who-qualify/"
BZ_STAYS = {"Argentina": 90, "Bolivia": 30, "Brazil": 90, "Chile": 90, "Colombia": 30, "Costa Rica": 30, "El Salvador": 30, "Guatemala": 30,
            "Honduras": 30, "Israel": 90, "Japan": 90, "Mexico": 30, "Morocco": 30, "Nicaragua": 30, "Panama": 30, "Paraguay": 30, "Peru": 30,
            "San Marino": 90, "Switzerland": 30, "Taiwan": 30, "Turkey": 90, "United States": 180}
BZ_NO = ("Andorra;Antigua and Barbuda;Australia;Austria;Bahamas;Barbados;Belgium;Botswana;Brunei;Bulgaria;Canada;Croatia;Cyprus;Czech Republic;Denmark;"
         "Dominica;Estonia;Fiji;Finland;France;Gambia;Germany;Ghana;Greece;Grenada;Guyana;Vatican;Hong Kong;Hungary;Iceland;Ireland;Italy;Jamaica;Kiribati;"
         "Latvia;Lesotho;Liechtenstein;Lithuania;Luxembourg;Malawi;Malaysia;Maldives;Malta;Marshall Islands;Mauritius;Micronesia;Monaco;Namibia;Nauru;"
         "Netherlands;New Zealand;Norway;Palau;Papua New Guinea;Poland;Portugal;Romania;Russia;Saint Lucia;Saint Vincent and the Grenadines;Samoa;Seychelles;"
         "Sierra Leone;Singapore;Solomon Islands;South Africa;South Korea;Spain;Saint Kitts and Nevis;Suriname;Eswatini;Sweden;Tanzania;Tonga;"
         "Trinidad and Tobago;Tunisia;Tuvalu;Uganda;United Kingdom;Uruguay;Vanuatu;Zambia")
BZ_YES = ("Afghanistan;Albania;Algeria;Angola;Armenia;Azerbaijan;Bahrain;Bangladesh;Belarus;Benin;Bhutan;Bosnia and Herzegovina;Burkina Faso;Burundi;Cambodia;"
          "Cameroon;Cape Verde;Central African Republic;Chad;China;Comoros;Republic of the Congo;DR Congo;Ivory Coast;Cuba;Djibouti;Dominican Republic;Ecuador;"
          "Egypt;Equatorial Guinea;Eritrea;Ethiopia;Gabon;Georgia;Guinea;Guinea-Bissau;Haiti;India;Indonesia;Iran;Iraq;Jordan;Kazakhstan;Kenya;North Korea;"
          "Kosovo;Kuwait;Kyrgyzstan;Laos;Lebanon;Liberia;Libya;Macao;North Macedonia;Madagascar;Mali;Mauritania;Moldova;Mongolia;Montenegro;Mozambique;"
          "Myanmar;Nepal;Niger;Nigeria;Oman;Pakistan;Palestine;Philippines;Qatar;Rwanda;Sao Tome and Principe;Saudi Arabia;Senegal;Serbia;Somalia;Sri Lanka;"
          "Sudan;Syria;Tajikistan;Thailand;Togo;Turkmenistan;Ukraine;United Arab Emirates;Uzbekistan;Venezuela;Vietnam;Yemen;Zimbabwe")
BZ_FREE = {"status": "visa_free", "max_stay_days": None, "stay_rule": "No visa needed; stay as granted on arrival",
           "notes": "To stay longer than the period granted, apply for an extension at an Immigration Office."}
BZ_GROUPS = [{"passports": L(BZ_NO), "rule": BZ_FREE}]
for days in sorted(set(BZ_STAYS.values())):
    BZ_GROUPS.append({"passports": L(";".join(n for n, d in BZ_STAYS.items() if d == days)),
                      "rule": BZ_FREE | {"max_stay_days": days, "stay_rule": f"No visa for up to {days} days; longer stays need a visa"}})
BZ_GROUPS.append({"passports": L(BZ_YES), "rule": {"status": "visa_required", "stay_rule": "As granted on the visa",
    "authorization": {"name": "Belize visitor visa", "url": BZ_URL,
                      "where": "Apply to the Belize Immigration and Nationality Department or a Belizean embassy or consulate before travelling"}}})
save("BZ", {
 "source_name": "Immigration and Nationality Department, Belize — visa requirements by nationality",
 "source_url": BZ_URL,
 "summary": "Citizens of the US (up to 180 days), the EU, UK, Commonwealth, CARICOM and most of Latin America (30 or 90 days for some) need no visa. About 90 nationalities, including China, India, the Gulf states, Ukraine, Ecuador and Venezuela, need a visa before travelling.",
 "default": None,
 "groups": BZ_GROUPS})

# ---------------- Guyana (Ministry of Foreign Affairs — countries whose nationals do not require visas to enter Guyana, updated
# 17 Jul 2025, read 4 Dec 2026). Entries that exempt only diplomatic/official/service passports leave ordinary passports needing
# a visa, like every unlisted country.
GY_URL = "https://minfor.gov.gy/node/173"
GY_FREE = {"status": "visa_free", "max_stay_days": None, "stay_rule": "No visa needed; stay as granted on arrival"}
GY_VISA = {"status": "visa_required", "stay_rule": "As granted on the visa",
           "authorization": {"name": "Guyana visitor's visa", "url": GY_URL,
                             "where": "Apply with the visitor's visa application form to a Guyanese mission or the Ministry of Home Affairs before travelling"}}
save("GY", {
 "source_name": "Ministry of Foreign Affairs, Guyana — countries whose nationals do not require visas to enter Guyana (updated 17 Jul 2025)",
 "source_url": GY_URL,
 "summary": "CARICOM citizens, the US, Canada, the UK, Japan, Australia, New Zealand and 15 European countries need no visa; Argentina, Brazil, Chile, Colombia, Costa Rica, Ecuador, Peru, Panama, the Dominican Republic, Hong Kong, the UAE, Russia, Albania and Ghana up to 90 days; Maldives, Qatar, South Korea, Singapore and South Africa up to 30 days. Everyone else needs a visa.",
 "default": GY_VISA,
 "groups": [
  {"passports": L("Antigua and Barbuda;Bahamas;Barbados;Belize;Dominica;Grenada;Jamaica;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;"
                  "Suriname;Trinidad and Tobago"), "rule": GY_FREE | {"stay_rule": "CARICOM free movement; no visa needed"}},
  {"passports": L("Canada;United States;Japan;North Korea;Botswana;Austria;Australia;Belgium;Denmark;Finland;France;Greece;Ireland;Italy;Luxembourg;New Zealand;"
                  "Norway;Portugal;Sweden;Switzerland;Netherlands;United Kingdom"), "rule": GY_FREE},
  {"passports": L("Dominican Republic;Argentina;Brazil;Chile;Colombia;Costa Rica;Ecuador;Peru;Panama;Hong Kong;United Arab Emirates;Ghana;Albania;Russia"),
   "rule": GY_FREE | {"max_stay_days": 90, "stay_rule": "Up to 90 days"}},
  {"passports": L("Maldives;Qatar;South Korea;Singapore;South Africa"), "rule": GY_FREE | {"max_stay_days": 30, "stay_rule": "Up to 30 days"}},
  {"passports": L("Guatemala"), "rule": GY_VISA | {"notes": "Exempt for up to 90 days if you hold a US permanent resident card or a valid US, Canadian or Schengen visa."}},
 ]})

# ---------------- Antigua and Barbuda (Department of Immigration — Countries Exempt from Visa, and Visa on Arrival, read
# 4 Dec 2026): "Citizens of countries which do not appear on any of the above list, require a visa."
AG_URL = "https://immigration.gov.ag/visa-services/countries-exempt-from-visa/"
AG_FREE = {"status": "visa_free", "max_stay_days": None, "stay_rule": "No visa needed; stay as granted on arrival"}
save("AG", {
 "source_name": "Department of Immigration, Antigua and Barbuda — countries exempt from visa; visa on arrival",
 "source_url": AG_URL,
 "summary": "Citizens of the EU, the UK, the US, Commonwealth countries and about 30 others (including Russia, Ukraine, Turkey, Japan, South Korea and the UAE) need no visa; Chinese and Cuban citizens are exempt for up to 30 days. Everyone else needs a visa; with a valid US, Canadian, UK or Schengen visa or residence card it can be granted on arrival for tourism.",
 "default": {"status": "visa_required", "stay_rule": "As granted on the visa",
             "authorization": {"name": "Antigua and Barbuda visa", "url": "https://immigration.gov.ag/visa-services/visa-application-process/",
                               "where": "Apply through the Department of Immigration's electronic visa process before travelling"},
             "notes": "A tourist visa can be granted on arrival if you hold a valid US, Canadian, UK or Schengen visa or residence card, a passport valid 6+ months, a return ticket and enough funds."},
 "groups": [
  {"passports": L("Austria;Belgium;Bulgaria;Czech Republic;Cyprus;Denmark;Estonia;Finland;France;Hungary;Germany;Greece;Ireland;Italy;Latvia;Lithuania;Luxembourg;"
                  "Malta;Netherlands;Poland;Portugal;Romania;Serbia;Slovakia;Slovenia;Spain;Sweden;United Kingdom;Australia;Bahamas;Barbados;Belize;Botswana;Brunei;"
                  "Canada;Dominica;Fiji;Grenada;Guyana;Jamaica;Kenya;Kiribati;Lesotho;Malaysia;Malawi;Maldives;Mauritius;Namibia;Nauru;New Zealand;Papua New Guinea;"
                  "Samoa;Seychelles;Singapore;Solomon Islands;South Africa;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Eswatini;Tanzania;Tonga;"
                  "Trinidad and Tobago;Tuvalu;Uganda;Vanuatu;Zambia;Albania;Andorra;Argentina;Armenia;Azerbaijan;Belarus;Bolivia;Brazil;Chile;Colombia;Georgia;Japan;"
                  "Kazakhstan;Kyrgyzstan;Liechtenstein;South Korea;Mexico;Moldova;Monaco;Norway;Peru;Russia;San Marino;Suriname;Switzerland;Tajikistan;Turkey;"
                  "Turkmenistan;Ukraine;United States;Uzbekistan;Venezuela;United Arab Emirates"), "rule": AG_FREE},
  {"passports": L("China;Cuba"), "rule": AG_FREE | {"max_stay_days": 30, "stay_rule": "No visa for trips of up to 30 days"}},
 ]})

# ---------------- Namibia, in part (Ministry of Home Affairs, Immigration, Safety and Security — fact sheet on the visa-on-arrival
# requirements from 1 Apr 2025, dated 18 Mar 2025, as published by the Embassy of Namibia in the USA; read 4 Dec 2026). Countries
# added to visa on arrival later aren't in this sheet, so unlisted passports keep the dataset value; Singapore is on both lists.
NA_URL = "https://namibiaembassyusa.org/wp-content/uploads/2025/03/Fact-Sheet-Visa-Requirements-to-Namibia_18.03.25.pdf"
NA_COND = ["Passport valid at least 6 months with 3 blank pages", "Return or onward ticket (if required)", "Health or travel insurance",
           "Hotel booking, invitation or itinerary", "Proof of funds", "Arrival form"]
def na_voa(fee):
    return {"status": "visa_on_arrival", "max_stay_days": None, "stay_rule": "As granted on the visa", "conditions": NA_COND,
            "authorization": {"name": "Namibia visa on arrival / e-Visa", "url": "https://eservices.mhaiss.gov.na", "fee": fee,
                              "steps": ["Apply online on the MHAISS e-services portal: register, choose Visa on Arrival Application, attach a scan of your passport, pay by card, then print the e-Visa",
                                        "Or apply on arrival: fill in the form (given on the flight or at the counter), hand in the documents and pay by card"],
                              "where": "Online before travel, or at Hosea Kutako and Walvis Bay airports and the main land borders"}}
save("NA", {
 "source_name": "Ministry of Home Affairs, Immigration, Safety and Security, Namibia — fact sheet on visa on arrival requirements (18 Mar 2025)",
 "source_url": NA_URL,
 "summary": "Since 1 April 2025 citizens of countries that don't exempt Namibians need a visa, available online or on arrival: N$1,200 (about USD 70) for African and N$1,600 (about USD 90) for other countries. Citizens of 21 countries, including Botswana, South Africa, Kenya, Brazil, Russia, Malaysia and Indonesia, need no visa.",
 "default": None,
 "keep_dataset": L("Singapore"),
 "groups": [
  {"passports": L("Benin;Burkina Faso;Burundi;Cape Verde;Cameroon;Central African Republic;Chad;Comoros;Ivory Coast;Djibouti;Equatorial Guinea;Eritrea;Gabon;"
                  "Gambia;Ghana;Guinea;Guinea-Bissau;Liberia;Madagascar;Mauritania;Niger;Rwanda;Sao Tome and Principe;Sierra Leone;Togo;Tunisia;Uganda"),
   "rule": na_voa("N$1,200 (about USD 70)")},
  {"passports": L("Argentina;Armenia;Australia;Austria;Azerbaijan;Belarus;Belgium;Bulgaria;Canada;Cambodia;Chile;Croatia;Czech Republic;Denmark;Ecuador;Estonia;"
                  "Finland;France;Germany;Greece;Hungary;Iceland;India;Ireland;Israel;Italy;Japan;Kazakhstan;Kyrgyzstan;Latvia;Liechtenstein;Lithuania;Luxembourg;"
                  "Mexico;Moldova;Netherlands;New Zealand;Nicaragua;Norway;Paraguay;Peru;Poland;Portugal;Romania;Slovakia;South Korea;Spain;Sweden;Switzerland;"
                  "Tajikistan;Turkey;Turkmenistan;Ukraine;United Arab Emirates;United Kingdom;United States;Uruguay;Uzbekistan;Vatican;Venezuela;Vietnam"),
   "rule": na_voa("N$1,600 (about USD 90)")},
  {"passports": L("Angola;Botswana;Brazil;Cuba;Eswatini;Hong Kong;Indonesia;Jamaica;Kenya;Lesotho;Macao;Malawi;Malaysia;Mauritius;Mozambique;Russia;Seychelles;"
                  "South Africa;Tanzania;Zambia;Zimbabwe"),
   "rule": {"status": "visa_free", "max_stay_days": None, "stay_rule": "No visa needed; stay as granted on arrival", "conditions": NA_COND}},
 ]})


# =============== Secondary sources (from 4 Dec 2026) ===============
# Where the destination's official pages couldn't be read (site down, blocked, a bot check, or no list published), the
# rules come from Wikipedia's "Visa policy of <country>" article, which cites the official lists. These policies are
# marked "secondary": apply_destinations.py writes their content and source but leaves the rows unverified, so the app
# still shows them as unconfirmed ("Confirm with the embassy").
EU27 = ("Austria;Belgium;Bulgaria;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Germany;Greece;Hungary;Ireland;Italy;Latvia;"
        "Lithuania;Luxembourg;Malta;Netherlands;Poland;Portugal;Romania;Slovakia;Slovenia;Spain;Sweden")


# Facts read on official pages (fees, procedures, notices) that don't classify nationalities themselves: added to the default rule of
# the matching secondary destination, which stays unverified.
SEC_FACTS = {
 "MW": {"url": "https://evisa.gov.mw/", "fee": "USD 75 single entry; USD 150 multiple entry (6 months); USD 250 multiple entry (12 months); transit USD 50",
        "notes": "Official notice of 24 Feb 2026: nationals of 'Category Two' countries can get a visa on arrival at all designated ports; 'Category One' nationals need a visa or prior authorisation before departure. Tourist visas are single entry, valid 3 months."},
 "BJ": {"url": "https://evisa.bj/", "fee": "EUR 50 (30 days, single entry), EUR 75 (30 days, multiple), EUR 100 (90 days, multiple); EUR 10 more when applying at an embassy"},
 "CI": {"url": "https://snedai.com/e-visa/", "fee": "EUR 73 (3 months, multiple entry)",
        "notes": "Pre-enrol and pay online (answer within 48 working hours), then complete biometric enrolment at Abidjan airport, where the visa is printed."},
 "CM": {"url": "https://www.diplocam.cm/e-visa/", "fee": "FCFA 100,000 (short stay, up to 6 months); FCFA 150,000 express", "processing": "72 hours (24 hours express)"},
 "TM": {"fee": "Consular fee USD 20 (10 days) to USD 40 (1 month) single entry; USD 50 extra if issued at Ashgabat airport (Ministry of Foreign Affairs tariff)"},
 "YE": {"notes": "The Embassy of Yemen in Washington says it is not issuing tourist visas at this time; visas need an invitation letter from Yemen's Department of Immigration."},
 "IQ": {"url": "https://evisa.iq/", "notes": "The Ministry of Interior's e-visa is valid 30 days, single or multiple entry; apply at eservice.evisa.iq."},
 "BI": {"url": "https://migration.gov.bi/Services", "fee": "USD 90 (1 month, multiple entry), USD 180 (2 months), USD 270 (3 months); free for EAC and CEPGL citizens"},
}


# Second, independent sources the Wikipedia rules were compared with (4 Dec 2026).
CROSS = {
 "SZ": "; matches all 92 visa-free countries on the Eswatini Tourism Authority's visa guide",
 "BW": "; Botswana Tourism's visa-required list (2021) predates later waivers for the EU, Gulf states, Russia and Turkey",
}


def _add_facts(code, default):
    f = SEC_FACTS.get(code)
    if not f or not default or not default.get("authorization"):
        return default
    auth = dict(default["authorization"])
    for k in ("url", "fee", "processing"):
        if k in f:
            auth[k] = f[k]
    if "notes" in f:
        auth["notes"] = (auth.get("notes", "") + " " + f["notes"]).strip()
    return default | {"authorization": auth}


def wiki(code, article, summary, groups, default=None, **extra):
    groups = [g | {"passports": list(dict.fromkeys(g["passports"]))} for g in groups]  # a passport named twice in one list
    default = _add_facts(code, default)
    save(code, {
     "secondary": True,
     "source_name": f"Wikipedia — {article.replace('_', ' ')} (secondary source; the official pages couldn't be read)" + CROSS.get(code, ""),
     "source_url": "https://en.wikipedia.org/wiki/" + article,
     "summary": summary, "default": default, "groups": groups, **extra})


def free(days=None, stay=None, **kw):
    return {"status": "visa_free", "max_stay_days": days, "stay_rule": stay or (f"Up to {days} days" if days else "No visa needed"), **kw}


def visa(name, where=None, **kw):
    return {"status": "visa_required", "stay_rule": "As granted on the visa",
            "authorization": {"name": name, **({"where": where} if where else {})}, **kw}


# ---------------- Oman (official: Ministry of Foreign Affairs — Entry visas, the 14-day visa exemption lists and the regulations'
# full text, last updated 22 Sep 2026, read 4 Dec 2026). "French Guinea" in the first group isn't a passport and is left out.
OM_URL = "https://www.fm.gov.om/en/visitors/entry-visas/"
OM_COND = ["Passport valid at least 6 months", "Return ticket", "Confirmed hotel reservation", "Health insurance", "Enough money for the stay"]
OM_STAY = "Up to 14 days; cannot be extended or changed into a residence visa"
OM_1 = L("Albania;Andorra;Argentina;Armenia;Australia;Austria;Belarus;Belgium;Bolivia;Bosnia and Herzegovina;Brazil;Brunei;Bulgaria;Canada;Chile;China;"
         "Hong Kong;Macao;Colombia;Croatia;Cyprus;Czech Republic;Denmark;Ecuador;Estonia;Finland;France;Georgia;Germany;Greece;Hungary;Iceland;Indonesia;"
         "Iran;Ireland;Italy;Japan;Kazakhstan;Latvia;Lebanon;Liechtenstein;Lithuania;Luxembourg;North Macedonia;Malaysia;Malta;Mauritius;Moldova;Monaco;"
         "Netherlands;New Zealand;Norway;Paraguay;Philippines;Poland;Portugal;Romania;Russia;San Marino;Serbia;Seychelles;Singapore;Slovakia;Slovenia;"
         "South Africa;South Korea;Spain;Suriname;Sweden;Switzerland;Thailand;Turkey;Ukraine;United Kingdom;United States;Uruguay;Uzbekistan;Vatican;Venezuela")
OM_2 = L("Algeria;Azerbaijan;Bhutan;Costa Rica;Cuba;Egypt;El Salvador;Guatemala;Honduras;India;Jordan;Kyrgyzstan;Laos;Maldives;Mauritania;Mexico;Morocco;"
         "Nicaragua;Panama;Peru;Tajikistan;Tunisia;Turkmenistan;Vietnam")
OM_EVISA = {"name": "Oman visa (Royal Oman Police e-Visa)", "url": "https://evisa.rop.gov.om/",
            "where": "Check your options and apply on the Royal Oman Police e-Visa site (Tourist Visit Visa, unsponsored, for tourists)"}
save("OM", {
 "source_name": "Ministry of Foreign Affairs, Oman — entry visas and the 14-day visa exemption",
 "source_url": OM_URL,
 "summary": "GCC citizens need no visa. Citizens of about 80 countries (EU, UK, US, Canada, Australia, China, Japan, Russia, Turkey and others) can stay up to 14 days without a visa, with a return ticket, hotel booking, health insurance and enough money. Citizens of 24 more countries, including India, Egypt and Mexico, get the same only with a residence or valid visa of the US, Canada, Australia, the UK, Schengen or Japan, or GCC residence. Everyone else applies for a visa on the Royal Oman Police e-Visa site.",
 "default": {"status": "visa_required", "stay_rule": "As granted on the visa", "authorization": OM_EVISA},
 "groups": [
  {"passports": L("Bahrain;Kuwait;Qatar;Saudi Arabia;United Arab Emirates"), "rule": {"status": "free_movement", "max_stay_days": None, "stay_rule": "GCC citizens: no visa needed"}},
  {"passports": OM_1, "rule": free(14, OM_STAY, conditions=OM_COND)},
  {"passports": OM_2, "rule": {"status": "visa_required", "stay_rule": "As granted on the visa", "authorization": OM_EVISA,
     "exceptions": ["No visa needed for up to 14 days if you are a resident of, or hold a valid visa for, the US, Canada, Australia, the UK, a Schengen country or Japan, or are a resident of a GCC country in an eligible profession (with a return ticket, hotel booking, health insurance and enough money)"]}},
 ]})

GCC = "Bahrain;Kuwait;Oman;Qatar;Saudi Arabia;United Arab Emirates"
GCC_FM = {"status": "free_movement", "max_stay_days": None, "stay_rule": "GCC freedom of movement (national ID card accepted)"}
EFTA = "Iceland;Liechtenstein;Norway;Switzerland"
ECOWAS = "Benin;Burkina Faso;Cape Verde;Ivory Coast;Gambia;Ghana;Guinea;Guinea-Bissau;Liberia;Mali;Niger;Nigeria;Senegal;Sierra Leone;Togo"
AU = ("Algeria;Angola;Benin;Botswana;Burkina Faso;Burundi;Cameroon;Cape Verde;Central African Republic;Chad;Comoros;DR Congo;Republic of the Congo;"
      "Ivory Coast;Djibouti;Egypt;Equatorial Guinea;Eritrea;Eswatini;Ethiopia;Gabon;Gambia;Ghana;Guinea;Guinea-Bissau;Kenya;Lesotho;Liberia;Libya;"
      "Madagascar;Malawi;Mali;Mauritania;Mauritius;Morocco;Mozambique;Namibia;Niger;Nigeria;Rwanda;Sao Tome and Principe;Senegal;Seychelles;Sierra Leone;"
      "Somalia;South Africa;South Sudan;Sudan;Tanzania;Togo;Tunisia;Uganda;Zambia;Zimbabwe")


def minus(a, b):
    bs = set(L(b))
    return [p for p in L(a) if p not in bs]


# ---------------- Kuwait (official, in part: Embassy of the State of Kuwait in Ottawa — visit visa, "upon instructions of the Ministry
# of Interior", undated, read 4 Dec 2026; the MOI e-Visa site returned 502 and e.gov.kw 403). Only the visa-on-arrival list is
# covered; every other nationality keeps its unverified row.
KW_URL = "https://kuwaitembassy.ca/index.php/consulate/visa-applications/visit-visa"
save("KW", {
 "source_name": "Embassy of the State of Kuwait (Ottawa) — visit visa, on instructions of the Ministry of Interior",
 "source_url": KW_URL,
 "summary": "Citizens of 34 countries, including the US, UK, Canada, Australia, most of Western Europe, China, Japan, South Korea, Malaysia and Singapore, get a one-month single-entry visa on arrival at Kuwait International Airport, with a return ticket and a passport valid more than 6 months. Rules may change without notice.",
 "default": None,
 "groups": [{"passports": L("United States;United Kingdom;France;Italy;Germany;Canada;Australia;New Zealand;Japan;Netherlands;Belgium;Luxembourg;Switzerland;"
                            "Austria;Sweden;Norway;Denmark;Portugal;Ireland;Greece;Finland;Spain;Monaco;Vatican;Iceland;Andorra;San Marino;Liechtenstein;"
                            "Brunei;Singapore;Malaysia;Hong Kong;South Korea;China;Poland"),
   "rule": {"status": "visa_on_arrival", "max_stay_days": 30, "stay_rule": "1 month from entry, single entry",
            "authorization": {"name": "Kuwait visa on arrival", "where": "Visa counter, Kuwait International Airport"},
            "conditions": ["Return ticket", "Passport valid more than 6 months from the date of travel", "Register your residence address in Kuwait at the visa counter", "Not blacklisted in Kuwait"]}}]})

# ---------------- United Arab Emirates (official: Ministry of Foreign Affairs — "Visa information to enter the country", read
# 4 Dec 2026). The page lists every nationality as "Visa Free" or "Visa Required", without stay lengths or conditions.
AE_URL = "https://www.mofa.gov.ae/en/Visa-Exemptions-For-Non-Citizen"
AE_FREE = L("Albania;Andorra;Argentina;Armenia;Australia;Austria;Azerbaijan;Bahamas;Bahrain;Barbados;Belarus;Belgium;Bosnia and Herzegovina;Brazil;Brunei;"
            "Bulgaria;Canada;Chile;China;Colombia;Costa Rica;Croatia;Cyprus;Czech Republic;Denmark;Ecuador;El Salvador;Estonia;Fiji;Finland;France;Georgia;"
            "Germany;Greece;Guyana;Honduras;Hong Kong;Hungary;Iceland;Ireland;Israel;Italy;Japan;Kazakhstan;Kiribati;South Korea;Kosovo;Kuwait;Latvia;"
            "Liechtenstein;Lithuania;Luxembourg;Malaysia;Maldives;Malta;Mauritius;Mexico;Monaco;Mongolia;Montenegro;Nauru;Netherlands;New Zealand;Norway;"
            "Oman;Paraguay;Peru;Poland;Portugal;Qatar;Romania;Russia;San Marino;Saudi Arabia;Serbia;Seychelles;Singapore;Slovakia;Slovenia;Solomon Islands;"
            "Spain;Saint Vincent and the Grenadines;Sweden;Switzerland;Ukraine;United Kingdom;United States;Uruguay;Uzbekistan;Vatican")
assert len(AE_FREE) == 90, len(AE_FREE)
save("AE", {
 "source_name": "Ministry of Foreign Affairs, UAE — visa information to enter the country",
 "source_url": AE_URL,
 "summary": "Citizens of 90 countries, including the GCC states, the EU, UK, US, Canada, Australia, China, Japan and Russia, need no visa; the length of stay is set on arrival. Everyone else, including India, Pakistan, Egypt, Turkey and Thailand, needs a visa before travelling, issued through ICP or a UAE sponsor, airline or hotel.",
 "default": {"status": "visa_required", "stay_rule": "As granted on the visa",
             "authorization": {"name": "UAE entry permit / visit visa", "url": "https://icp.gov.ae/en/",
                               "where": "Federal Authority for Identity, Citizenship, Customs and Port Security (ICP), or through a UAE sponsor, airline or hotel"}},
 "groups": [{"passports": AE_FREE, "rule": free(None, "No visa needed; the length of stay is set on arrival")}]})

# ---------------- Brunei (official: Ministry of Foreign Affairs — Visa Information, the country index and the Category A–D pages,
# read 4 Dec 2026). The index gives the category for ordinary passports; Israel isn't listed and keeps its unverified row.
BN_URL = "https://www.mfa.gov.bn/Pages/Visa-Information.aspx"
BN_SOCIAL = {"fee": "BND 20", "documents": ["Passport valid at least 6 months", "2 photos", "Confirmed return ticket", "Proof of accommodation", "Completed visa form"]}
BN_A = L("Afghanistan;Algeria;Brazil;Cuba;Egypt;Iraq;Iran;Jordan;North Korea;Lebanon;Libya;Mexico;Nigeria;Pakistan;Sudan;Syria;Vatican")
BN_B = L("Albania;Andorra;Angola;Antigua and Barbuda;Argentina;Armenia;Azerbaijan;Bahamas;Bangladesh;Barbados;Belarus;Belize;Benin;Bhutan;Bosnia and Herzegovina;"
         "Botswana;Burkina Faso;Burundi;Cape Verde;Cameroon;Central African Republic;Chad;Chile;Colombia;Comoros;Republic of the Congo;DR Congo;Ivory Coast;Djibouti;"
         "Dominica;Dominican Republic;Ecuador;El Salvador;Equatorial Guinea;Eritrea;Ethiopia;Fiji;Gabon;Gambia;Georgia;Ghana;Grenada;Guatemala;Guinea;Guinea-Bissau;"
         "Guyana;Haiti;Honduras;India;Jamaica;Kazakhstan;Kenya;Kiribati;Kyrgyzstan;Lesotho;Liberia;North Macedonia;Madagascar;Malawi;Mali;Marshall Islands;Mauritania;"
         "Mauritius;Micronesia;Moldova;Monaco;Mongolia;Montenegro;Morocco;Mozambique;Namibia;Nauru;Nepal;Nicaragua;Niger;Palau;Palestine;Panama;Papua New Guinea;"
         "Paraguay;Rwanda;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;Sao Tome and Principe;San Marino;Senegal;Serbia;Seychelles;"
         "Sierra Leone;Solomon Islands;Somalia;South Africa;South Sudan;Sri Lanka;Suriname;Eswatini;Tajikistan;Tanzania;Timor-Leste;Togo;Tonga;Trinidad and Tobago;"
         "Tunisia;Turkmenistan;Tuvalu;Uganda;Uruguay;Uzbekistan;Vanuatu;Venezuela;Yemen;Zambia;Zimbabwe")
BN_VOA = lambda days, fee: {"status": "visa_on_arrival", "max_stay_days": days, "stay_rule": f"Up to {days} days",
                            "authorization": {"name": "Brunei visa on arrival", "fee": fee, "where": "On arrival; fill in the visa form and arrival card given on incoming flights"}}
save("BN", {
 "source_name": "Ministry of Foreign Affairs, Brunei Darussalam — visa information by category",
 "source_url": BN_URL,
 "summary": "The EU, UK, US, Canada, Switzerland and Norway need no visa for up to 90 days; Japan, South Korea, Malaysia, Singapore, New Zealand, Turkey, Ukraine, Oman, the UAE and Laos for 30 days; China, Russia, Indonesia, Thailand, the Philippines, Vietnam and a few others for 14 days. Australia and Kuwait get a 30-day visa on arrival, Saudi Arabia, Qatar and Bahrain 14 days. Everyone else applies for a visa (BND 20) at a Brunei mission: 3 working days, or 14 for 17 nationalities including Pakistan, Iran, Egypt, Brazil and Mexico.",
 "default": None,
 "groups": [
  {"passports": BN_A, "rule": visa("Brunei social visit visa", "Apply at a Brunei mission abroad", authorization={"name": "Brunei social visit visa", "where": "Apply at a Brunei mission abroad", "processing": "14 working days", **BN_SOCIAL})},
  {"passports": BN_B, "rule": visa("Brunei social visit visa", "Apply at a Brunei mission abroad", authorization={"name": "Brunei social visit visa", "where": "Apply at a Brunei mission abroad", "processing": "3 working days", **BN_SOCIAL})},
  {"passports": L("Australia;Kuwait"), "rule": BN_VOA(30, "BND 20 (single) / BND 30 (multiple)")},
  {"passports": L("Saudi Arabia"), "rule": BN_VOA(14, "BND 20, single entry")},
  {"passports": L("Qatar"), "rule": BN_VOA(14, "BND 20")},
  {"passports": L("Bahrain"), "rule": BN_VOA(14, "BND 20 (single) / BND 30 (multiple)")},
  {"passports": L("Austria;Belgium;Bulgaria;Canada;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Germany;Greece;Hungary;Iceland;Ireland;Italy;"
                  "Latvia;Liechtenstein;Lithuania;Luxembourg;Malta;Netherlands;Norway;Poland;Portugal;Romania;Slovakia;Slovenia;Spain;Sweden;Switzerland;"
                  "United Kingdom;United States"), "rule": free(90, notes="A visa is needed for longer stays and for business visits.")},
  {"passports": L("Japan;South Korea;Laos;Malaysia;New Zealand;Oman;Singapore;Turkey;Ukraine;United Arab Emirates"), "rule": free(30, notes="A visa is needed for longer stays and for business visits.")},
  {"passports": L("Cambodia;China;Costa Rica;Hong Kong;Indonesia;Kosovo;Macao;Maldives;Myanmar;Peru;Philippines;Russia;Taiwan;Thailand;Vietnam"),
   "rule": free(14, notes="A visa is needed for longer stays and for business visits.")},
 ]})

# ---------------- Botswana (secondary: Wikipedia, Visa policy of Botswana; evisa.gov.bw didn't load)
wiki("BW", "Visa_policy_of_Botswana",
 "Citizens of the EU, UK, US, Canada, Australia, most of the Commonwealth and southern Africa, and much of Latin America visit visa-free for up to 90 days a year (30 days for some). Everyone else applies for an e-Visa.",
 [
  {"passports": L(EU27 + ";Angola;Antigua and Barbuda;Argentina;Australia;Bahamas;Bahrain;Barbados;Belize;Brazil;Brunei;Canada;Chile;Costa Rica;Cuba;Dominica;"
                  "Dominican Republic;Eswatini;Gambia;Grenada;Guyana;Hong Kong;Iceland;Israel;Jamaica;Japan;Kenya;Kiribati;Kuwait;Lesotho;Liechtenstein;Malawi;"
                  "Malaysia;Maldives;Mauritius;Mexico;Monaco;Mozambique;Namibia;Nauru;New Zealand;Norway;Oman;Papua New Guinea;Paraguay;Peru;Qatar;Russia;Samoa;"
                  "Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;San Marino;Saudi Arabia;Seychelles;Sierra Leone;Singapore;Solomon Islands;"
                  "South Africa;South Korea;South Sudan;Switzerland;Tanzania;Tonga;Trinidad and Tobago;Turkey;Tuvalu;Uganda;United Arab Emirates;United Kingdom;"
                  "United States;Uruguay;Vanuatu;Vatican;Venezuela;Zambia;Zimbabwe"),
   "rule": free(None, "Up to 90 days within any 365 days (30 days for some nationalities)", conditions=[PASS6])},
 ],
 default={"status": "evisa", "max_stay_days": None, "stay_rule": "As granted on the e-Visa",
          "authorization": {"name": "Botswana e-Visa", "url": "https://www.evisa.gov.bw/"}, "conditions": [PASS6]})

# ---------------- Ghana (official: Ghana Immigration Service — Visas, "Ghana visa regime", read 4 Dec 2026). Rows that exempt only
# diplomatic, service or official passports leave ordinary passports needing a visa. African Union citizens are "visa required,
# granted on arrival/mission, 60 days".
GH_URL = "https://gis.gov.gh/visas/"
GH_VISA = {"status": "visa_required", "stay_rule": "As granted on the visa",
           "authorization": {"name": "Ghana visa", "url": "https://evisa.immigration.gov.gh/", "where": "Apply online (Ghana e-Visa portal) or at a Ghana mission"}}
save("GH", {
 "source_name": "Ghana Immigration Service — visas and the Ghana visa regime",
 "source_url": GH_URL,
 "summary": "ECOWAS citizens need no visa. Singapore, Trinidad and Tobago, Mauritius, Botswana, Eswatini, Kenya, Lesotho, Malawi, Namibia, Tanzania, Uganda and Zimbabwe need no visa for 60 days. Other African Union citizens get a visa on arrival for 60 days (free for Egypt and Rwanda). Everyone else needs a visa before travelling.",
 "default": GH_VISA,
 "groups": [
  {"passports": L(ECOWAS), "rule": free(None, "No visa needed (ECOWAS)")},
  {"passports": L("Singapore;Trinidad and Tobago;Mauritius;Lesotho;Botswana;Namibia;Malawi;Eswatini;Tanzania;Uganda;Zimbabwe;Kenya"), "rule": free(60)},
  {"passports": L("Egypt;Rwanda"), "rule": {"status": "visa_on_arrival", "max_stay_days": 60, "stay_rule": "Up to 60 days",
     "authorization": {"name": "Ghana visa (gratis)", "fee": "Free", "where": "On arrival or at a Ghana mission"}}},
  {"passports": [p for p in L(AU) if p not in L(ECOWAS + ";Mauritius;Lesotho;Botswana;Namibia;Malawi;Eswatini;Tanzania;Uganda;Zimbabwe;Kenya;Egypt;Rwanda")],
   "rule": {"status": "visa_on_arrival", "max_stay_days": 60, "stay_rule": "Up to 60 days",
            "authorization": {"name": "Ghana visa", "where": "On arrival or at a Ghana mission"}}},
 ]})

# ---------------- Montenegro (secondary: Wikipedia, Visa policy of Montenegro; gov.me didn't load). Visa-free for Belarus, Russia,
# Saudi Arabia and Turkey ended on 1 Nov 2026.
wiki("ME", "Visa_policy_of_Montenegro",
 "The EU, UK, US, Canada, Australia, most of Latin America and the Balkans visit visa-free for 90 days within 180 (Peru 30 days). Visa-free entry for Russia, Belarus, Turkey and Saudi Arabia ended on 1 November 2026. Others need a visa, unless they hold a valid Schengen, UK, US, Irish, Canadian, Australian, Japanese or New Zealand visa or residence permit (then 30 days visa-free).",
 [
  {"passports": L(EU27 + ";Albania;Andorra;Antigua and Barbuda;Argentina;Australia;Bahamas;Barbados;Bosnia and Herzegovina;Brazil;Brunei;Canada;Chile;"
                  "Colombia;Costa Rica;Dominica;El Salvador;Georgia;Grenada;Guatemala;Hong Kong;Honduras;Iceland;Israel;Japan;Kiribati;Kosovo;Liechtenstein;"
                  "Macao;Malaysia;Marshall Islands;Mauritius;Mexico;Micronesia;Moldova;Monaco;New Zealand;Nicaragua;North Macedonia;Norway;Palau;Panama;"
                  "Paraguay;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;San Marino;Serbia;Seychelles;Singapore;Solomon Islands;"
                  "South Korea;Switzerland;Taiwan;Timor-Leste;Tonga;Trinidad and Tobago;Tuvalu;Ukraine;United Arab Emirates;United Kingdom;United States;"
                  "Uruguay;Vatican;Venezuela"), "rule": free(90, "Up to 90 days within any 180 days")},
  {"passports": L("Peru"), "rule": free(30)},
 ],
 default=visa("Montenegro visa", "Apply at a Montenegrin embassy or consulate",
              notes="Visa-free for up to 30 days if you hold a valid visa or residence permit from a Schengen state, Australia, Canada, Ireland, Japan, New Zealand, the UK or the US."))

# ---------------- Kyrgyzstan (secondary: Wikipedia, Visa policy of Kyrgyzstan; the official site returned 502)
KG_EV = {"status": "evisa", "max_stay_days": 60, "stay_rule": "30 or 60 days",
         "authorization": {"name": "Kyrgyzstan e-Visa",
                           "notes": "Arrive via Manas or Osh airport or the designated land crossings."}}
wiki("KG", "Visa_policy_of_Kyrgyzstan",
 "Gulf citizens visit visa-free for 180 days in 360; Russia, Kazakhstan, Belarus, Armenia, Ukraine, Turkey, Serbia and Mongolia 90 in 180; other CIS states 60 in 120; the EU, UK, US, Canada, Australia, Japan, South Korea and others 30 in 60. Everyone else can get an e-Visa; Kosovar citizens are refused entry.",
 [
  {"passports": L(GCC), "rule": free(180, "Up to 180 days within any 360 days")},
  {"passports": L("Armenia;Belarus;Kazakhstan;Mongolia;Russia;Serbia;Turkey;Ukraine"), "rule": free(90, "Up to 90 days within any 180 days")},
  {"passports": L("Azerbaijan;Georgia;Moldova;Tajikistan;Uzbekistan"), "rule": free(60, "Up to 60 days within any 120 days")},
  {"passports": L(EU27 + ";Albania;Andorra;Argentina;Australia;Bosnia and Herzegovina;Brazil;Brunei;Canada;Chile;Iceland;Israel;Japan;Liechtenstein;"
                  "North Macedonia;Mexico;Monaco;Montenegro;New Zealand;Norway;San Marino;Singapore;South Korea;Switzerland;Thailand;United Kingdom;"
                  "United States;Vatican;Vietnam"), "rule": free(30, "Up to 30 days within any 60 days")},
  {"passports": L("Hong Kong;Macao;Malaysia;Maldives"), "rule": free(30)},
  {"passports": L("Indonesia;Philippines;South Africa;Venezuela"),
   "rule": {"status": "visa_on_arrival", "max_stay_days": 30, "stay_rule": "1 month", "authorization": {"name": "Visa on arrival at Manas airport"},
            "notes": "An e-Visa is also available."}},
  {"passports": L("Kosovo"), "rule": {"status": "no_admission", "max_stay_days": None, "stay_rule": "Entry and transit refused"}},
 ],
 default=KG_EV)

# ---------------- Bolivia (secondary: Wikipedia, Visa policy of Bolivia; cancilleria.gob.bo blocked the connection)
wiki("BO", "Visa_policy_of_Bolivia",
 "Group 1 countries need no visa: Mexico 180 days; the EU (except Cyprus), US, Canada, Australia, Japan, South Korea, most of South America and others 90 days a year (the US, Israel, South Korea, the UAE, South Africa, Bulgaria, Malta and Romania since 1 Dec 2025). Group 3 (Afghanistan, Nigeria, Pakistan, Indonesia and others) need a visa with special authorization. Everyone else (Group 2) needs a visa from a Bolivian consulate.",
 [
  {"passports": L("Mexico"), "rule": free(180)},
  {"passports": L("Dominican Republic;Honduras;Palestine;United Kingdom"), "rule": free(90)},
  {"passports": L("Russia"), "rule": free(90, "Up to 90 days within any 180 days")},
  {"passports": minus(EU27, "Cyprus") + L("Andorra;Argentina;Australia;Brazil;Canada;Chile;Colombia;Costa Rica;Ecuador;El Salvador;Iceland;Israel;Japan;"
        "Liechtenstein;Monaco;New Zealand;Norway;Panama;Paraguay;Peru;Philippines;South Africa;South Korea;Suriname;Switzerland;Turkey;United Arab Emirates;"
        "United States;Uruguay;Vatican;Venezuela"), "rule": free(90, "Up to 90 days within a year")},
  {"passports": L("Afghanistan;Angola;Bhutan;Cambodia;Chad;Republic of the Congo;DR Congo;Indonesia;Iraq;Laos;Libya;Nigeria;North Korea;Pakistan;Rwanda;"
                  "Somalia;Sudan;Syria;Timor-Leste;Yemen"),
   "rule": visa("Bolivia visa with special authorization (Group 3)", "Apply at a Bolivian embassy or consulate; further authorization is needed")},
 ],
 default=visa("Bolivia visa (Group 2)", "Apply online, then complete at a Bolivian embassy or consulate before travel"))

# ---------------- Peru (secondary: Wikipedia, Visa policy of Peru; the MRE table is a PDF the fetch tools couldn't download)
wiki("PE", "Visa_policy_of_Peru",
 "El Salvador, Mexico and Qatar visit visa-free for 183 days a year; the EU, UK, US, Canada, Australia, Japan, South Korea, Russia, most of Latin America and the Pacific up to 90 days (extendable to 180 for some); the Dominican Republic 60 days. Chinese and Indian citizens are exempt with a Schengen, Australian, Canadian, UK or US visa or residence. Others need a visa.",
 [
  {"passports": L("El Salvador;Mexico;Qatar"), "rule": free(183, "Up to 183 days within any 365 days")},
  {"passports": L(EU27 + ";Andorra;Antigua and Barbuda;Argentina;Australia;Bahamas;Barbados;Belarus;Belize;Bolivia;Brazil;Brunei;Canada;Chile;Colombia;Costa Rica;"
                  "Dominica;Ecuador;Fiji;Georgia;Grenada;Guatemala;Guyana;Honduras;Hong Kong;Iceland;Indonesia;Israel;Jamaica;Japan;Kiribati;Liechtenstein;Malaysia;"
                  "Marshall Islands;Micronesia;Moldova;Monaco;Mongolia;Montenegro;Nauru;New Zealand;North Macedonia;Norway;Palau;Panama;Papua New Guinea;Paraguay;"
                  "Philippines;Russia;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;San Marino;Serbia;Singapore;Solomon Islands;"
                  "South Africa;South Korea;Suriname;Switzerland;Taiwan;Thailand;Tonga;Trinidad and Tobago;Turkey;Tuvalu;Ukraine;United Arab Emirates;"
                  "United Kingdom;United States;Uruguay;Vanuatu;Vatican"),
   "rule": free(90, "Up to 90 days (for some nationalities extendable to 180 days within a year)")},
  {"passports": L("Dominican Republic"), "rule": free(60, "Up to 60 days within any 365 days")},
  {"passports": L("China;India"), "rule": visa("Peru visa", "Apply at a Peruvian consulate",
        notes="Visa-free for up to 180 days in a year if you hold a visa or residence permit from a Schengen state, Australia, Canada, the UK or the US, valid 6+ months.")},
  {"passports": L("Morocco"), "rule": visa("Peru visa", "Apply at a Peruvian consulate",
        notes="Visa-free for up to 183 days in a year if you hold a valid Schengen or US visa (6+ months left).")},
 ],
 default=visa("Peru visa", "Apply at a Peruvian consulate before travel"))

# ---------------- Paraguay (official: Ministry of Foreign Affairs — "Requisitos de Visa por Países", read 4 Dec 2026). Countries
# exempted only for diplomatic, official or service passports (Cuba, Serbia, Montenegro, Saudi Arabia, Azerbaijan, India, Indonesia,
# Jordan, Kazakhstan, Lebanon, Qatar, Vietnam, Egypt, Morocco) need a visa with an ordinary passport, like every unlisted country.
PY_URL = "https://www.mre.gov.py/requisitos-de-visa-por-paises/"
save("PY", {
 "source_name": "Ministry of Foreign Affairs, Paraguay — visa requirements by country",
 "source_url": PY_URL,
 "summary": "Citizens of South America, the US, Canada, Mexico, most of Central America, the EU, UK, Russia, Turkey, Ukraine, Georgia, Japan, South Korea, Taiwan, Singapore, Malaysia, the Philippines, Israel, the UAE, South Africa, Australia and New Zealand need no visa. Everyone else needs a visa, applied for online and collected at a Paraguayan consulate after an interview.",
 "default": {"status": "visa_required", "stay_rule": "As granted on the visa",
             "authorization": {"name": "Paraguay tourist visa", "url": "https://www.mre.gov.py/visasenlinea/tipo-visa",
                               "where": "Apply online, then attend an interview at a Paraguayan embassy or consulate (apply at least 30 days ahead)",
                               "documents": ["Photo 3x4 cm, white background", "Colour copy of the passport", "Copies of visas from other countries", "Invitation letter from a person or company in Paraguay",
                                             "Proof of funds", "Police record from the country of residence (legalised or apostilled)", "Hotel or accommodation booking", "Travel itinerary"]}},
 "groups": [{"passports": L("Argentina;Bolivia;Brazil;Chile;Colombia;Ecuador;Peru;Uruguay;Bahamas;Canada;Costa Rica;El Salvador;United States;Guatemala;Honduras;"
                            "Mexico;Nicaragua;Panama;Dominican Republic;Saint Kitts and Nevis;Trinidad and Tobago;Germany;Andorra;Austria;Belgium;Bulgaria;Cyprus;"
                            "Croatia;Denmark;Slovakia;Slovenia;Spain;Estonia;Finland;France;Georgia;Greece;Hungary;Ireland;Iceland;Italy;Latvia;Liechtenstein;"
                            "Lithuania;Luxembourg;Malta;Monaco;Norway;Netherlands;Poland;Portugal;United Kingdom;Czech Republic;Romania;Russia;Sweden;Switzerland;"
                            "Turkey;Ukraine;South Korea;United Arab Emirates;Israel;Japan;Singapore;Taiwan;Philippines;Malaysia;South Africa;Australia;New Zealand"),
             "rule": free(None, "No visa needed; stay as granted on arrival")}]})

# ---------------- Guatemala (secondary: Wikipedia, Visa policy of Guatemala; igm.gob.gt shows a Cloudflare bot check)
CA4 = "Under the CA-4 agreement a visa from Guatemala, El Salvador, Honduras or Nicaragua is valid for all four; the allowed stay counts across the whole area."
wiki("GT", "Visa_policy_of_Guatemala",
 "The EU, UK, US, Canada, Australia, Japan, South Korea, Russia, the Gulf states and most of the Americas visit visa-free for 90 days (extendable by 90). Others need a visa, unless they hold a valid Canadian, Mexican, Schengen or US visa or a US green card.",
 [
  {"passports": L(EU27 + ";Andorra;Antigua and Barbuda;Argentina;Australia;Bahamas;Bahrain;Barbados;Belize;Brazil;Brunei;Canada;Chile;Colombia;Costa Rica;El Salvador;"
                  "Fiji;Honduras;Iceland;Israel;Japan;Kuwait;Liechtenstein;Madagascar;Malaysia;Marshall Islands;Mexico;Monaco;New Zealand;Nicaragua;North Macedonia;"
                  "Norway;Panama;Paraguay;Peru;Qatar;Russia;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;San Marino;Sao Tome and Principe;"
                  "Saudi Arabia;Singapore;Solomon Islands;South Africa;South Korea;Switzerland;Taiwan;Trinidad and Tobago;Turkey;Tuvalu;Ukraine;United Arab Emirates;"
                  "United Kingdom;United States;Uruguay;Vanuatu;Vatican"),
   "rule": free(90, "Up to 90 days, extendable by 90", notes=CA4)},
 ],
 default=visa("Guatemala visa", "Apply at a Guatemalan consulate (some nationalities need a visa authorized by the migration institute)",
              notes="Visa-free for up to 90 days if you hold a valid Canadian, Mexican, Schengen or US visa, or a US permanent residence card. " + CA4))

# ---------------- Honduras (secondary: Wikipedia, Visa policy of Honduras)
wiki("HN", "Visa_policy_of_Honduras",
 "The EU, UK (again since 31 Oct 2026), US, Canada, Australia, Japan, South Korea, Russia, the Gulf states and most of the Americas visit visa-free for 90 days (extendable by 30); Taiwan 3 months; the Dominican Republic 60 days. Others need a visa unless they hold a valid Canadian, Schengen or US visa.",
 [
  {"passports": L(EU27 + ";Andorra;Antigua and Barbuda;Argentina;Australia;Bahamas;Bahrain;Barbados;Belize;Bolivia;Brazil;Brunei;Canada;Chile;Colombia;Costa Rica;"
                  "El Salvador;Guatemala;Iceland;Israel;Japan;Kuwait;Liechtenstein;Madagascar;Malaysia;Marshall Islands;Mexico;Monaco;New Zealand;Nicaragua;"
                  "North Macedonia;Norway;Panama;Paraguay;Peru;Qatar;Russia;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;San Marino;"
                  "Sao Tome and Principe;Saudi Arabia;Singapore;Solomon Islands;South Africa;South Korea;Switzerland;Trinidad and Tobago;Turkey;Tuvalu;Ukraine;"
                  "United Arab Emirates;United Kingdom;United States;Uruguay;Vanuatu;Vatican"),
   "rule": free(90, "Up to 90 days, extendable by 30", notes=CA4)},
  {"passports": L("Taiwan"), "rule": free(90, "Up to 3 months", notes=CA4)},
  {"passports": L("Dominican Republic"), "rule": free(60, notes=CA4)},
 ],
 default=visa("Honduras visa", "Apply at a Honduran consulate", notes="Visa-free for up to 90 days if you hold a valid Canadian, Schengen or US visa. " + CA4))

# ---------------- El Salvador (secondary: Wikipedia, Visa policy of El Salvador)
SV_NO_SUB = L("Afghanistan;Algeria;Angola;Armenia;Bangladesh;Bosnia and Herzegovina;Botswana;Cameroon;Republic of the Congo;DR Congo;Eritrea;Ethiopia;Ghana;Haiti;"
              "Indonesia;Iran;Iraq;Jordan;Kenya;Laos;Lebanon;Liberia;Libya;Mali;Mongolia;Mozambique;Nepal;Nigeria;North Korea;Oman;Pakistan;Palestine;Sierra Leone;"
              "Somalia;Sri Lanka;Sudan;Syria;Taiwan;Timor-Leste;Vietnam;Yemen")
SV_FREE_C = ["Proof of sufficient funds", "Documents for the next destination"]
SV_PERMIT = visa("El Salvador visa (Special Entry Permit)", "Apply at a Salvadoran consulate")
wiki("SV", "Visa_policy_of_El_Salvador",
 "The EU, UK, US, Canada, Australia, Japan, South Korea, Russia, the Gulf states and most of the Americas visit visa-free for up to 180 days (Bolivia 90). Others need a visa, but most can enter visa-free for 180 days with a valid Canadian, Schengen or US visa; that doesn't apply to about 40 nationalities including Taiwan, Vietnam, Pakistan and Nigeria.",
 [
  {"passports": L(EU27 + ";Albania;Andorra;Antigua and Barbuda;Argentina;Australia;Bahamas;Bahrain;Barbados;Belize;Brazil;Brunei;Canada;Chile;Colombia;Costa Rica;"
                  "Dominican Republic;Ecuador;Fiji;Guatemala;Honduras;Iceland;Israel;Japan;Kuwait;Liechtenstein;Madagascar;Malaysia;Marshall Islands;Mexico;Monaco;"
                  "New Zealand;Nicaragua;North Macedonia;Norway;Panama;Paraguay;Peru;Qatar;Russia;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;"
                  "San Marino;Sao Tome and Principe;Saudi Arabia;Singapore;Solomon Islands;South Africa;South Korea;Switzerland;Trinidad and Tobago;Turkey;Tuvalu;"
                  "Ukraine;United Arab Emirates;United Kingdom;United States;Uruguay;Vanuatu;Vatican"),
   "rule": free(180, conditions=SV_FREE_C, notes=CA4)},
  {"passports": L("Bolivia"), "rule": free(90, conditions=SV_FREE_C, notes=CA4)},
  {"passports": SV_NO_SUB, "rule": SV_PERMIT | {"notes": "A Canadian, Schengen or US visa does not exempt this nationality. " + CA4}},
 ],
 default=SV_PERMIT | {"notes": "Visa-free for up to 180 days if you hold a valid Canadian, Schengen or US visa. " + CA4})

# ---------------- Nicaragua (secondary: Wikipedia, Visa policy of Nicaragua; changes of 16 Feb 2026 and Oct 2026 included)
NI_CARD = "Buy a tourist card (US$10) on arrival (not needed for Salvadoran, Guatemalan or Honduran citizens)."
wiki("NI", "Visa_policy_of_Nicaragua",
 "The EU, UK, US, Canada, Australia, Japan, South Korea, the Gulf states and much of Latin America visit visa-free for 90 days with a US$10 tourist card (Russia 90 in 180; Belarus 90 a year; Hong Kong 30; Kazakhstan 30 in 180). Since February 2026 many others, including Mexico, Taiwan, Ukraine, Iceland and much of the Caribbean, need an e-Visa, like every other nationality.",
 [
  {"passports": L(EU27 + ";Albania;Algeria;Angola;Argentina;Australia;Bahrain;Belize;Bolivia;Brazil;Brunei;Canada;Chile;Costa Rica;Dominica;Dominican Republic;"
                  "Ecuador;El Salvador;Guatemala;Honduras;Israel;Japan;Kuwait;Malaysia;Moldova;Norway;Palestine;Panama;Paraguay;Philippines;Qatar;Saudi Arabia;"
                  "Singapore;Solomon Islands;South Africa;South Korea;Switzerland;Turkey;United Kingdom;United States;Uruguay;Vatican"),
   "rule": free(90, "Up to 90 days, extendable (US$2 a day)", conditions=["Proof of funds", "Documents for the next destination"], notes=NI_CARD)},
  {"passports": L("Russia"), "rule": free(90, "Up to 90 days within any 180 days", notes=NI_CARD)},
  {"passports": L("Belarus"), "rule": free(90, "Up to 90 days within a calendar year", notes=NI_CARD)},
  {"passports": L("Hong Kong"), "rule": free(30, notes=NI_CARD)},
  {"passports": L("Kazakhstan"), "rule": free(30, "Up to 30 days within any 180 days", notes=NI_CARD)},
 ],
 default={"status": "evisa", "max_stay_days": None, "stay_rule": "As granted on the e-Visa",
          "authorization": {"name": "Nicaragua e-Visa", "notes": "Online portal launched in March 2026."}})

# ---------------- Venezuela (secondary: Wikipedia, Visa policy of Venezuela). Ecuador is listed visa-free but also as having
# resumed visas in 2019, so it keeps the dataset value.
VE_N = "Visa-free entry applies only when arriving by air; extendable by 90 days."
wiki("VE", "Visa_policy_of_Venezuela",
 "The EU, UK, Australia, Japan, South Korea, Russia, Brazil, Colombia, Mexico and about 40 others visit visa-free for 90 days when arriving by air; Panama again since 27 November 2026. US, Canadian, Chilean, Peruvian and other citizens need an e-Visa, like everyone else (Taiwanese citizens can't use it).",
 [
  {"passports": L(EU27 + ";Andorra;Antigua and Barbuda;Argentina;Australia;Barbados;Belarus;Belize;Bolivia;Brazil;Colombia;Costa Rica;Dominica;Grenada;Hong Kong;"
                  "Iceland;Indonesia;Iran;Jamaica;Japan;Liechtenstein;Malaysia;Maldives;Mexico;Monaco;Nicaragua;New Zealand;Norway;Oman;Palestine;Qatar;"
                  "Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;San Marino;Serbia;South Africa;South Korea;Sri Lanka;Switzerland;"
                  "Trinidad and Tobago;Turkey;United Kingdom;Uruguay"), "rule": free(90, notes=VE_N)},
  {"passports": L("Russia"), "rule": free(90, "Up to 90 days within any 180 days", notes=VE_N)},
  {"passports": L("Panama"), "rule": free(None, "No visa needed since 27 Nov 2026; stay not yet published")},
  {"passports": L("Taiwan"), "rule": visa("Venezuela visa", "Apply at a Venezuelan consulate (the e-Visa isn't available to Taiwanese passports)")},
 ],
 default={"status": "evisa", "max_stay_days": None, "stay_rule": "As granted on the e-Visa", "authorization": {"name": "Venezuela e-Visa"}},
 keep_dataset=L("Ecuador"))

OECS_FM = {"status": "free_movement", "max_stay_days": None, "stay_rule": "OECS/CARICOM freedom of movement"}

# ---------------- Dominica (official: Government of Dominica web portal — "Do I need a visa to enter into Dominica?", undated, read
# 4 Dec 2026). Category A (6 months) is the Commonwealth, CARICOM and ten named countries; Category B (3 months) names 24 more. The UK,
# Malta and Suriname are both Commonwealth/CARICOM and named in B: they get the shorter, explicitly listed 3 months. Category C lets any
# bona fide tourist with a return ticket stay up to 21 days without a visa.
DM_URL = "https://www.dominica.gov.dm/services/passports-and-travel-documents-non-nationals/do-i-need-a-visa-to-enter-into-dominica"
DM_CW = ("Antigua and Barbuda;Australia;Bahamas;Bangladesh;Barbados;Belize;Botswana;Brunei;Cameroon;Canada;Cyprus;Eswatini;Fiji;Gabon;Gambia;Ghana;Grenada;"
         "Guyana;India;Jamaica;Kenya;Kiribati;Lesotho;Malawi;Malaysia;Maldives;Mauritius;Mozambique;Namibia;Nauru;New Zealand;Nigeria;Pakistan;"
         "Papua New Guinea;Rwanda;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;Seychelles;Sierra Leone;Singapore;Solomon Islands;"
         "South Africa;Sri Lanka;Tanzania;Togo;Tonga;Trinidad and Tobago;Tuvalu;Uganda;Vanuatu;Zambia;Haiti")
DM_B = L("Argentina;Belgium;Costa Rica;Denmark;France;Germany;Greece;Ireland;Israel;Italy;Japan;Luxembourg;Malta;Mexico;Netherlands;Norway;China;Portugal;"
         "South Korea;Spain;Suriname;Sweden;United Kingdom;Venezuela")
save("DM", {
 "source_name": "Government of Dominica — do I need a visa to enter into Dominica?",
 "source_url": DM_URL,
 "summary": "Citizens of the Commonwealth, CARICOM, the US and ten EU states can stay up to 6 months without a visa; citizens of 24 more countries, including the UK, France, Germany, China, Japan and Mexico, up to 3 months. Any other bona fide tourist with a return ticket can stay up to 21 days without a visa.",
 "default": free(21, "Up to 21 days as a bona fide tourist or in transit", conditions=["Return ticket", "Satisfy the immigration officer you won't stay longer than 21 days"]),
 "groups": [
  {"passports": [x for x in dict.fromkeys(L(DM_CW + ";Austria;Bulgaria;Cyprus;Czech Republic;Estonia;Finland;Hungary;Latvia;Lithuania;Poland;Romania;Slovakia;Slovenia;United States")) if x not in DM_B],
   "rule": free(180, "Up to 6 months")},
  {"passports": DM_B, "rule": free(90, "Up to 3 months")},
 ]})

# ---------------- Grenada (official, dated: Embassy of Grenada in Washington — "Visa requirements for traveling to Grenada", updated
# February 2021, read 4 Dec 2026; gov.gd has no visa page and mofa.gov.gd failed its TLS handshake). The list is over five years old.
GD_URL = "https://grenadaembassyusa.org/wp-content/uploads/2021/03/Visa-Requirements-for-Grenada-final-UPDATED-February-2021-Approved1.pdf"
GD_PRIOR = {"status": "visa_required", "stay_rule": "As granted on the visa",
            "authorization": {"name": "Grenada visa", "where": "Obtain at a Grenada mission or consulate before travelling"}}
GD_POE = {"status": "visa_on_arrival", "max_stay_days": None, "stay_rule": "As granted on arrival",
          "authorization": {"name": "Grenada visa (port of entry)", "where": "Granted on arrival in Grenada"}}
GD_FREE = free(None, "No visa needed; stay as granted (a visa is needed to stay longer or to work, study or settle)")
save("GD", {
 "source_name": "Embassy of Grenada (Washington) — visa requirements for traveling to Grenada (updated February 2021)",
 "source_url": GD_URL,
 "summary": "Citizens of the EU, UK, US, Canada, the Commonwealth, CARICOM, most of Latin America, Russia, Ukraine, Japan, South Korea and others need no visa (China 30 days, Cuba 60, Argentina 30, Brazil 90). Several Eastern European and Central Asian states get a visa on arrival. Everyone else, including Turkey, Thailand, the Philippines and most of Africa and the Middle East, needs a visa from a Grenada mission before travelling. This official list dates from February 2021.",
 "default": None,
 "groups": [
  {"passports": L("Argentina"), "rule": free(30, "Up to 30 days as a visitor")},
  {"passports": L("Brazil"), "rule": free(90, "Up to 90 days as a visitor")},
  {"passports": L("China"), "rule": free(30)},
  {"passports": L("Cuba"), "rule": free(60)},
  {"passports": L("Antigua and Barbuda;Australia;Austria;Bahamas;Bangladesh;Barbados;Belgium;Belize;Botswana;Brunei;Bulgaria;Cameroon;Canada;Chile;Costa Rica;"
                  "Croatia;Cyprus;Czech Republic;Denmark;Dominica;Dominican Republic;Ecuador;El Salvador;Estonia;Finland;France;Gambia;Georgia;Germany;Ghana;"
                  "Greece;Guyana;Haiti;Vatican;Hong Kong;Hungary;Iceland;India;Ireland;Israel;Italy;Jamaica;Japan;Kenya;Kiribati;South Korea;Latvia;Lesotho;"
                  "Liechtenstein;Lithuania;Luxembourg;Macao;Malawi;Malaysia;Maldives;Malta;Mauritius;Mexico;Micronesia;Monaco;Morocco;Mozambique;Namibia;Nauru;"
                  "Netherlands;New Zealand;Nicaragua;Norway;Palau;Papua New Guinea;Peru;Poland;Portugal;Romania;Russia;Rwanda;Saint Kitts and Nevis;Saint Lucia;"
                  "Saint Vincent and the Grenadines;San Marino;Samoa;Serbia;Seychelles;Sierra Leone;Singapore;Slovakia;Slovenia;Solomon Islands;South Africa;"
                  "Spain;Sri Lanka;Suriname;Eswatini;Sweden;Switzerland;Tanzania;Tonga;Trinidad and Tobago;Tuvalu;Uganda;Ukraine;United Arab Emirates;"
                  "United Kingdom;United States;Uruguay;Vanuatu;Venezuela;Zambia"), "rule": GD_FREE},
  {"passports": L("Azerbaijan;Belarus;Bosnia and Herzegovina;Kazakhstan;Kyrgyzstan;North Macedonia;Moldova;Montenegro;Tajikistan;Turkmenistan;Uzbekistan"), "rule": GD_POE},
  {"passports": L("Afghanistan;Albania;Algeria;Andorra;Angola;Armenia;Bahrain;Benin;Bhutan;Bolivia;Burkina Faso;Burundi;Cambodia;Cape Verde;Central African Republic;"
                  "Chad;Colombia;Comoros;Republic of the Congo;Ivory Coast;DR Congo;Djibouti;Egypt;Equatorial Guinea;Eritrea;Ethiopia;Fiji;Gabon;Guatemala;Guinea;"
                  "Guinea-Bissau;Honduras;Indonesia;Iran;Iraq;Jordan;North Korea;Kosovo;Kuwait;Laos;Lebanon;Liberia;Libya;Madagascar;Mali;Marshall Islands;"
                  "Mauritania;Mongolia;Myanmar;Nepal;Niger;Nigeria;Oman;Pakistan;Panama;Paraguay;Philippines;Qatar;Sao Tome and Principe;Saudi Arabia;Senegal;"
                  "Somalia;South Sudan;Sudan;Syria;Taiwan;Thailand;Timor-Leste;Togo;Tunisia;Turkey;Vietnam;Yemen;Zimbabwe"), "rule": GD_PRIOR},
 ]})

# ---------------- Saint Lucia (secondary: Wikipedia, Visa policy of Saint Lucia; govt.lc returned a server error)
wiki("LC", "Visa_policy_of_Saint_Lucia",
 "OECS neighbours move freely. The EU (except Ireland), EFTA and Serbia visit visa-free for 90 days in 180; the UAE 60 days; the UK, US, Canada, Ireland, Australia, China, Japan, Russia and about 60 others 6 weeks; Singapore 15 days. About 45 nationalities, including India, Malaysia, Thailand and many African states, get a 6-week visa on arrival. Others need a visa in advance.",
 [
  {"passports": L("Antigua and Barbuda;Dominica;Grenada;Saint Kitts and Nevis;Saint Vincent and the Grenadines"), "rule": OECS_FM},
  {"passports": minus(EU27, "Ireland") + L(EFTA + ";Serbia"), "rule": free(90, "Up to 90 days within any 180 days")},
  {"passports": L("United Arab Emirates"), "rule": free(60)},
  {"passports": L("Andorra;Argentina;Australia;Bahamas;Barbados;Belize;Bosnia and Herzegovina;Botswana;Brazil;Brunei;Canada;Chile;China;Costa Rica;Cuba;Eswatini;"
                  "Fiji;Georgia;Guyana;Hong Kong;Ireland;Israel;Jamaica;Japan;Kiribati;Maldives;Kuwait;Lesotho;Malawi;Marshall Islands;Mauritius;Mexico;Micronesia;"
                  "Monaco;Montenegro;Namibia;Nauru;New Zealand;Panama;Russia;Samoa;San Marino;Seychelles;Solomon Islands;South Africa;South Korea;Suriname;Taiwan;"
                  "Tanzania;Tonga;Trinidad and Tobago;Turkey;Tuvalu;United Kingdom;United States;Uruguay;Vanuatu;Zambia"), "rule": free(42, "Up to 6 weeks")},
  {"passports": L("Singapore"), "rule": free(15)},
  {"passports": L("Benin;Bhutan;Bolivia;Burkina Faso;Burundi;Cambodia;Cameroon;Cape Verde;Comoros;Ivory Coast;Djibouti;Ecuador;El Salvador;Equatorial Guinea;"
                  "Ethiopia;Gabon;Gambia;Ghana;Guatemala;Guinea;Guinea-Bissau;Honduras;India;Kenya;Kyrgyzstan;Macao;Madagascar;Malaysia;Mali;Mauritania;Mongolia;"
                  "Mozambique;Nicaragua;Palau;Papua New Guinea;Paraguay;Peru;Philippines;Sao Tome and Principe;Senegal;Sierra Leone;Sudan;Thailand;Timor-Leste;"
                  "Togo;Uganda;Vietnam;Zimbabwe"),
   "rule": {"status": "visa_on_arrival", "max_stay_days": 42, "stay_rule": "Visa on arrival valid 6 weeks", "authorization": {"name": "Saint Lucia visa on arrival"}}},
 ],
 default=visa("Saint Lucia visa", "Apply before travel"))

# ---------------- Saint Kitts and Nevis (official: Ministry of Foreign Affairs — "Visa-Required Countries for Entry", 67 countries and
# territories, read 4 Dec 2026). Nationalities not on the list need no visa; the stay isn't stated there. Everyone files the online
# travel form (eTA or ED form) on the Electronic Border Management System before travelling.
KN_URL = "https://www.mofa.gov.kn/visa-required-countries-for-entry-2/"
KN_FORM = "Complete the online travel form (eTA or immigration and customs ED form) at knatravelform.kn before travelling"
save("KN", {
 "source_name": "Ministry of Foreign Affairs, Saint Kitts and Nevis — visa-required countries for entry",
 "source_url": KN_URL,
 "summary": "Citizens of 67 countries and territories need a visa, applied for online (eVisa) before travelling: most of Africa, Central and South-East Asia, the Middle East, the Dominican Republic, Haiti, Andorra, Bosnia and Herzegovina, Micronesia, Palau and Samoa. Everyone else needs no visa. All visitors complete the online travel form (eTA or ED form) before travelling.",
 "default": free(None, "No visa needed; stay as granted on arrival", conditions=[KN_FORM]),
 "groups": [{"passports": L("Algeria;Angola;Benin;Burkina Faso;Burundi;Cameroon;Cape Verde;Central African Republic;Chad;Comoros;DR Congo;Republic of the Congo;"
                            "Ivory Coast;Djibouti;Equatorial Guinea;Eritrea;Ethiopia;Gabon;Guinea;Guinea-Bissau;Liberia;Libya;Madagascar;Mali;Mauritania;"
                            "Mozambique;Namibia;Niger;Sao Tome and Principe;Senegal;Somalia;Tunisia;Afghanistan;Armenia;Azerbaijan;Bhutan;Cambodia;Iran;Iraq;"
                            "Kazakhstan;North Korea;Kyrgyzstan;Laos;Lebanon;Mongolia;Myanmar;Nepal;Pakistan;Palestine;Philippines;Syria;Tajikistan;Thailand;"
                            "Timor-Leste;Turkmenistan;Uzbekistan;Vietnam;Yemen;Dominican Republic;Haiti;Andorra;Bosnia and Herzegovina;Micronesia;Palau;Samoa"),
             "rule": {"status": "evisa", "max_stay_days": None, "stay_rule": "As granted on the visa",
                      "authorization": {"name": "Saint Kitts and Nevis eVisa", "url": "https://evisa.stkittsnevisonline.com/kn-evics-entitlement-online-ui/"},
                      "conditions": [KN_FORM]}}]})

# ---------------- Saint Vincent and the Grenadines (secondary: Wikipedia, Visa policy of Saint Vincent and the Grenadines)
wiki("VC", "Visa_policy_of_Saint_Vincent_and_the_Grenadines",
 "OECS and nearby CARICOM neighbours move freely. The EU (except Ireland), EFTA, UK, US and several CARICOM states visit visa-free for 6 months; every other nationality for 3 months, except citizens of Afghanistan, Cameroon, China, the Dominican Republic, Haiti, Iran, Iraq, Lebanon, Nigeria, Palestine and Syria, who need a visa in advance (EC$200).",
 [
  {"passports": L("Antigua and Barbuda;Barbados;Belize;Dominica;Grenada;Saint Kitts and Nevis;Saint Lucia"), "rule": OECS_FM},
  {"passports": minus(EU27, "Ireland") + L("Bahamas;Guyana;Iceland;Jamaica;Liechtenstein;Norway;Suriname;Switzerland;Trinidad and Tobago;United Kingdom;United States"),
   "rule": free(180, "Up to 6 months")},
  {"passports": L("Afghanistan;Cameroon;China;Dominican Republic;Haiti;Iran;Iraq;Lebanon;Nigeria;Palestine;Syria"),
   "rule": visa("Saint Vincent and the Grenadines visa", "Apply before travel", **{"authorization": {"name": "Saint Vincent and the Grenadines visa", "fee": "EC$200"}})},
 ],
 default=free(90, "Up to 3 months (extendable for a fee)"))

# ---------------- Suriname (secondary: Wikipedia, Visa policy of Suriname)
wiki("SR", "Visa_policy_of_Suriname",
 "CARICOM citizens and the Vatican visit free for 6 months. Everyone else may visit for up to 90 days without a visa but must pay an entry fee (USD 50 or EUR 50) online before arrival, except citizens of 21 countries (including India, Cuba, Venezuela, South Africa and Nigeria), who need an e-Visa, and Haitian citizens, who are refused entry.",
 [
  {"passports": L("Antigua and Barbuda;Bahamas;Barbados;Belize;Dominica;Grenada;Guyana;Jamaica;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;"
                  "Trinidad and Tobago;Vatican"), "rule": free(180, "Up to 6 months, no entry fee")},
  {"passports": L("Afghanistan;Angola;Bangladesh;Cameroon;Cuba;Egypt;Eritrea;Ghana;India;Kenya;Nepal;Nigeria;Pakistan;Somalia;South Africa;Sri Lanka;Syria;"
                  "Tunisia;Venezuela;Zambia"), "rule": {"status": "evisa", "max_stay_days": None, "stay_rule": "As granted", "authorization": {"name": "Suriname e-Visa"}}},
  {"passports": L("Dominican Republic"), "rule": {"status": "evisa", "max_stay_days": None, "stay_rule": "As granted", "authorization": {"name": "Suriname e-Visa"},
        "notes": "With a valid Schengen or US visa: visa-free for 90 days with the entry fee."}},
  {"passports": L("Haiti"), "rule": {"status": "no_admission", "max_stay_days": None, "stay_rule": "Entry and transit refused"}},
 ],
 default={"status": "eta", "max_stay_days": 90, "stay_rule": "Up to 90 days without a visa, after paying the entry fee",
          "authorization": {"name": "Suriname entry fee (paid online)", "fee": "USD 50 or EUR 50", "notes": "Pay online before arrival."}})

# ---------------- Haiti (secondary: Wikipedia, Visa policy of Haiti, citing the Embassy of Haiti in Washington). Kosovo is on
# IATA's list only, so it keeps the dataset value.
wiki("HT", "Visa_policy_of_Haiti",
 "Most visitors need no visa for up to 3 months. Citizens of Colombia, Cuba, the Dominican Republic, Iran, Libya, Panama, Syria, Vietnam and Yemen need a visa arranged in advance.",
 [{"passports": L("Colombia;Cuba;Dominican Republic;Iran;Libya;Panama;Syria;Vietnam;Yemen"), "rule": visa("Haiti visa", "Arrange before travel at a Haitian embassy or consulate")}],
 default=free(90, "Up to 3 months"), keep_dataset=L("Kosovo"))

# ---------------- Cuba (secondary: Wikipedia, Visa policy of Cuba)
wiki("CU", "Visa_policy_of_Cuba",
 "China, Malaysia and the UAE visit visa-free for 90 days; Russia 90 in 180; Grenada and Saint Vincent 60; Antigua, Belarus, Saint Kitts, Saint Lucia and Singapore 30; Barbados and Dominica 28. Most other nationalities get an e-Visa (tourist card) for 90 days, extendable by 90. About 20, including Pakistan, Nigeria, the Philippines and Uzbekistan, need a visa in advance; Kosovar citizens are refused entry.",
 [
  {"passports": L("China;Malaysia;United Arab Emirates"), "rule": free(90)},
  {"passports": L("Russia"), "rule": free(90, "Up to 90 days within any 180 days")},
  {"passports": L("Grenada;Saint Vincent and the Grenadines"), "rule": free(60)},
  {"passports": L("Antigua and Barbuda;Belarus;Saint Kitts and Nevis;Saint Lucia;Singapore"), "rule": free(30)},
  {"passports": L("Barbados;Dominica"), "rule": free(28)},
  {"passports": L("Afghanistan;Bangladesh;Cameroon;Eritrea;Ethiopia;Ghana;Guinea;Haiti;Iraq;Kenya;Nepal;Nigeria;Pakistan;Philippines;Sierra Leone;Somalia;"
                  "Sri Lanka;Syria;Uzbekistan;Yemen"), "rule": visa("Cuba visa", "Apply in advance at a Cuban consulate")},
  {"passports": L("Kosovo"), "rule": {"status": "no_admission", "max_stay_days": None, "stay_rule": "Entry and transit refused"}},
 ],
 default={"status": "evisa", "max_stay_days": 90, "stay_rule": "90 days, extendable by 90", "authorization": {"name": "Cuba e-Visa (tourist card)"}},
 keep_dataset=L("Benin;Bosnia and Herzegovina;Kenya;Mongolia;Montenegro;Namibia;North Macedonia;Serbia"))

ASEAN = "Brunei;Cambodia;Indonesia;Laos;Malaysia;Myanmar;Philippines;Singapore;Thailand;Vietnam"


def nodup(*lists):
    """Later lists lose the passports already in earlier ones (groups must not overlap)."""
    seen, out = set(), []
    for lst in lists:
        cur = [p for p in lst if p not in seen]
        seen |= set(cur)
        out.append(cur)
    return out


# ---------------- Bangladesh (secondary: Wikipedia, Visa policy of Bangladesh)
BD_VOA = {"status": "visa_on_arrival", "max_stay_days": 30, "stay_rule": "Up to 30 days, extendable by 30",
          "authorization": {"name": "Bangladesh visa on arrival", "fee": "USD 51 or EUR 51, cash",
                            "documents": ["Passport valid 6+ months", "Return or onward ticket", "Hotel or tour booking, business invitation, or a vouching relative in Bangladesh"],
                            "where": "On arrival by air, sea or road (not by train), for tourism, business or investment"}}
wiki("BD", "Visa_policy_of_Bangladesh",
 "Citizens of 23 countries (mostly small Commonwealth and African states, plus Bhutan and the Maldives) visit visa-free for 90 days. The EU, UK, US, Canada, Australia, China, Japan, the Gulf states and a few others can get a 30-day visa on arrival (USD 51). Citizens of India, Pakistan's neighbours and about 30 others need a visa in advance; Israeli citizens are refused entry.",
 [
  {"passports": L("Barbados;Bhutan;Botswana;Burkina Faso;Fiji;Gabon;Gambia;Ghana;Grenada;Guinea;Guinea-Bissau;Jamaica;Lesotho;Malawi;Maldives;Papua New Guinea;"
                  "Saint Kitts and Nevis;Samoa;Seychelles;Sierra Leone;Tanzania;Tonga;Zambia"), "rule": free(90)},
  {"passports": L(EU27 + ";Australia;Bahrain;Brunei;Canada;China;Iceland;Indonesia;Japan;Kuwait;Liechtenstein;Malaysia;New Zealand;Norway;Oman;Qatar;Russia;"
                  "Saudi Arabia;Singapore;South Korea;Switzerland;Turkey;United Arab Emirates;United Kingdom;United States"), "rule": BD_VOA},
  {"passports": L("Afghanistan;Algeria;Belize;Brazil;Egypt;Hong Kong;India;Iran;Iraq;Jordan;Kenya;Lebanon;Libya;Macao;Mauritius;Mexico;Morocco;Myanmar;Nigeria;"
                  "Paraguay;Philippines;South Africa;Sri Lanka;Syria;Thailand;Tunisia;Uzbekistan;Vietnam;Yemen"), "rule": visa("Bangladesh visa", "Apply in advance at a Bangladeshi mission or online")},
  {"passports": L("Israel"), "rule": {"status": "no_admission", "max_stay_days": None, "stay_rule": "Entry and transit refused"}},
 ])

# ---------------- Bhutan (secondary: Wikipedia, Visa policy of Bhutan)
wiki("BT", "Visa_policy_of_Bhutan",
 "Indian citizens move freely (beyond the border towns with a permit issued on arrival). Bangladeshi and Maldivian citizens visit visa-free for 14 days. Everyone else needs an e-Visa (USD 40, 90 days) arranged through a licensed Bhutanese tour operator, and pays the Sustainable Development Fee of USD 100 per night.",
 [
  {"passports": L("India"), "rule": {"status": "free_movement", "max_stay_days": None,
       "stay_rule": "Free movement; a permit (issued on arrival) is needed beyond Phuentsholing, Gelephu and Samdrup Jongkhar"}},
  {"passports": L("Bangladesh;Maldives"), "rule": free(14)},
 ],
 default={"status": "evisa", "max_stay_days": 90, "stay_rule": "Up to 90 days",
          "authorization": {"name": "Bhutan e-Visa", "fee": "USD 40, plus the Sustainable Development Fee of USD 100 per night",
                            "where": "Booked through a licensed Bhutanese tour operator (or online); processed within 5 business days"}},
 forms_all=[])

# ---------------- Cambodia (secondary: Wikipedia, Visa policy of Cambodia; the e-visa site shows a CAPTCHA)
KH_VOA = {"status": "visa_on_arrival", "max_stay_days": 30, "stay_rule": "Up to 30 days, extendable",
          "authorization": {"name": "Cambodia visa on arrival / e-Visa", "url": "https://www.evisa.gov.kh/", "fee": "USD 30 (tourist), USD 35 (business)",
                            "notes": "The e-Visa (USD 30, single entry, 30 days) is accepted at the main airports and selected land crossings."}}
wiki("KH", "Visa_policy_of_Cambodia",
 "Citizens of most ASEAN countries visit visa-free (Indonesia, Laos, Malaysia, Philippines, Singapore and Vietnam 30 days; Brunei, Myanmar and Thailand 14; the Maldives 30; Seychelles 15). Everyone else can get a 30-day visa on arrival or an e-Visa (USD 30).",
 [
  {"passports": L("Indonesia;Laos;Malaysia;Maldives;Philippines;Singapore;Vietnam"), "rule": free(30)},
  {"passports": L("Seychelles"), "rule": free(15)},
  {"passports": L("Brunei;Myanmar;Thailand"), "rule": free(14)},
 ],
 default=KH_VOA)

# ---------------- Laos (secondary: Wikipedia, Visa policy of Laos; the e-visa list mixes in visa-exempt countries)
LA_VOA = {"status": "visa_on_arrival", "max_stay_days": 30, "stay_rule": "30 days, extendable up to 180 days at a provincial immigration office",
          "authorization": {"name": "Laos visa on arrival / e-Visa",
                            "notes": "The e-Visa is valid 180 days from issue for a 30-day stay; only some airports and land crossings accept it."}}
wiki("LA", "Visa_policy_of_Laos",
 "ASEAN citizens (except Myanmar), Belarus, Japan, Mongolia, Russia and South Korea visit visa-free for 30 days; Luxembourg and Switzerland 15; Myanmar 14. Most others get a 30-day visa on arrival or e-Visa. About 30 nationalities, including Pakistan, Bangladesh, Nigeria and Iran, need a visa in advance.",
 [
  {"passports": L(ASEAN.replace("Myanmar;", "") + ";Belarus;Japan;Mongolia;Russia;South Korea"), "rule": free(30)},
  {"passports": L("Luxembourg;Switzerland"), "rule": free(15)},
  {"passports": L("Myanmar"), "rule": free(14)},
  {"passports": L("Afghanistan;Algeria;Bangladesh;Burundi;Cameroon;Republic of the Congo;DR Congo;Eswatini;Ghana;Guinea-Bissau;Ivory Coast;Iran;Iraq;Jordan;Lebanon;"
                  "Lesotho;Liberia;Libya;Mozambique;Nauru;Niger;Nigeria;Pakistan;Senegal;Sierra Leone;South Sudan;Sudan;Suriname;Syria;Tonga;Zambia;Zimbabwe"),
   "rule": visa("Laos visa", "Apply at a Laotian embassy or consulate before travel")},
 ],
 default=LA_VOA)

# ---------------- Myanmar (official, in part: Ministry of Foreign Affairs — bilateral visa exemption agreements, as of 8 Jul 2026, and
# visa on arrival information, read 4 Dec 2026). Only the ordinary-passport exemptions and the tourist visa-on-arrival list are covered;
# the e-Visa site didn't render, so every other nationality keeps its unverified row.
MM_URL = "https://www.mofa.gov.mm/consular-information/visa-free-travel/"
MM_VOA_URL = "https://www.mofa.gov.mm/consular-information/on-arrival-visa-information/"
MM_COND = ["Passport valid at least 6 months from entry"]
save("MM", {
 "source_name": "Ministry of Foreign Affairs, Myanmar — visa exemption agreements (as of 8 Jul 2026) and visa on arrival",
 "source_url": MM_URL,
 "summary": "Ordinary passports of Belarus, Russia, Singapore and Vietnam need no visa for 30 days; Brunei, Cambodia, Indonesia, Laos, Malaysia, the Philippines and Thailand for 14 days. Citizens of China, India, Australia, New Zealand, Germany, Italy, Spain, Switzerland, Austria, Hungary, the Czech Republic and Luxembourg can get a 30-day tourist visa on arrival (USD 50) at Yangon, Mandalay or Nay Pyi Taw airports. Other nationalities are not covered here.",
 "default": None,
 "groups": [
  {"passports": L("Belarus;Russia;Singapore;Vietnam"), "rule": free(30, conditions=MM_COND)},
  {"passports": L("Brunei;Cambodia;Indonesia;Laos;Malaysia;Philippines;Thailand"), "rule": free(14, conditions=MM_COND)},
  {"passports": L("China;Italy;Australia;Germany;India;Spain;Switzerland;Austria;Hungary;New Zealand;Czech Republic;Luxembourg"),
   "rule": {"status": "visa_on_arrival", "max_stay_days": 30, "stay_rule": "Up to 30 days (tourist visa on arrival)", "source_url": MM_VOA_URL,
            "authorization": {"name": "Myanmar tourist visa on arrival", "fee": "USD 50", "url": MM_VOA_URL,
                              "where": "Yangon, Mandalay or Nay Pyi Taw international airports", "documents": ["Two 4x6 cm photos taken in the last 6 months"]},
            "conditions": MM_COND + ["Stay at licensed accommodation"]}},
 ]})

# ---------------- Timor-Leste (official: Serviço de Migração — visa exemptions and tourist visa, read 4 Dec 2026). The exemption page
# lists 29 Schengen states (not the UK or Ireland) for 90 days in 180 and four ASEAN states for 30 days; everyone else gets the 30-day
# tourist visa on arrival.
TL_URL = "https://migracao.gov.tl/wp/visa-exemptions/"
save("TL", {
 "source_name": "Migration Service (Serviço de Migração), Timor-Leste — visa exemptions and tourist visa",
 "source_url": TL_URL,
 "summary": "Citizens of the Schengen states need no visa for 90 days in any 180 (the UK and Ireland are not included); Indonesia, Malaysia, Singapore and Thailand for 30 days. Everyone else gets a 30-day single-entry tourist visa on arrival (USD 30 cash), extendable once for 30 days (USD 40).",
 "default": {"status": "visa_on_arrival", "max_stay_days": 30, "stay_rule": "30 days, single entry; extendable once by 30 days (USD 40, in Dili)",
             "source_url": "https://migracao.gov.tl/wp/tourist-visa/",
             "authorization": {"name": "Timor-Leste tourist visa", "fee": "USD 30, cash", "where": "On arrival at official border posts"},
             "conditions": ["USD 100 per entry plus USD 50 per day of stay (or a sponsorship letter)"]},
 "groups": [
  {"passports": L("Austria;Belgium;Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Germany;Greece;Hungary;Italy;Latvia;Lithuania;Luxembourg;Malta;"
                  "Netherlands;Poland;Portugal;Romania;Slovakia;Slovenia;Spain;Sweden;Iceland;Liechtenstein;Norway;Switzerland"),
   "rule": free(90, "Up to 90 days in any 180 (not for paid work)")},
  {"passports": L("Indonesia;Malaysia;Singapore;Thailand"), "rule": free(30, "Up to 30 days for tourism", conditions=["Passport valid 6 months beyond entry"])},
 ]})

# ---------------- Uzbekistan (official: Ministry of Foreign Affairs — "Visa to the Republic of Uzbekistan", the visa-free list,
# notes and Annex 1 (e-visa countries), latest update 6 Nov 2026, read 4 Dec 2026). Everyone else needs a visa from an Uzbek mission
# on an invitation. Where a country is both visa-free and in Annex 1 (China, the Gulf states), visa-free applies.
UZ_URL = "https://gov.uz/en/mfa/pages/o-zbekiston-respublikasi-vizasi"
UZ_EVISA = {"status": "evisa", "max_stay_days": 30, "stay_rule": "Up to 30 days on the e-visa",
            "authorization": {"name": "Uzbekistan e-visa", "url": "https://e-visa.gov.uz/", "fee": "USD 20 single entry; USD 35 double; USD 50 multiple (up to 30 days)"}}
UZ_30 = L("Australia;Austria;Argentina;Bosnia and Herzegovina;Vatican;Luxembourg;Hungary;Brunei;Israel;Greece;Ireland;Iceland;Italy;Canada;Andorra;Liechtenstein;"
          "Monaco;Belgium;Denmark;Spain;Netherlands;Norway;Sweden;Latvia;Lithuania;Malaysia;Mongolia;New Zealand;United Arab Emirates;Portugal;Bulgaria;"
          "Indonesia;Cyprus;South Korea;Malta;Poland;San Marino;Serbia;Slovenia;Croatia;Chile;Romania;Singapore;Slovakia;United Kingdom;Turkey;Brazil;"
          "Germany;Finland;France;Montenegro;Czech Republic;Switzerland;Estonia;Japan;Antigua and Barbuda;Barbados;Belize;Grenada;Dominican Republic;Mexico;"
          "Guatemala;Honduras;Costa Rica;Cuba;Nicaragua;Panama;Trinidad and Tobago;El Salvador;Saint Vincent and the Grenadines;Saint Lucia;Bahamas;"
          "Dominica;Saint Kitts and Nevis;Jamaica;Qatar;United States;China")
UZ_EV = L("Algeria;Egypt;Venezuela;Uruguay;Gabon;Sri Lanka;Jordan;Iran;Guyana;North Korea;Bhutan;Cambodia;Morocco;Saudi Arabia;Thailand;Tonga;Laos;Lebanon;"
          "Maldives;Bolivia;Bangladesh;Samoa;Albania;Angola;Vanuatu;Ghana;India;Cape Verde;Cameroon;Kiribati;Colombia;Ivory Coast;Mauritius;North Macedonia;"
          "Marshall Islands;Nauru;Palau;Paraguay;Peru;Seychelles;Senegal;Suriname;Fiji;Philippines;Ecuador;Solomon Islands;Vietnam;Tunisia;Nepal;Micronesia")
UZ_INDIA = ("Visa-free for up to 30 days (from 1 Sep 2026) with a valid multiple-entry business or tourist visa of Australia, the US, the UK, Canada, "
            "South Korea, a Schengen state, New Zealand or Japan, and an air ticket to India or a third country")
save("UZ", {
 "source_name": "Ministry of Foreign Affairs, Uzbekistan — visa to the Republic of Uzbekistan (updated 6 Nov 2026)",
 "source_url": UZ_URL,
 "summary": "Citizens of Azerbaijan, Armenia, Belarus, Georgia, Kazakhstan, Moldova, Russia and Ukraine need no visa without a time limit; Kyrgyzstan 60 days; Tajikistan and about 80 countries including the EU, UK, US, Canada, Japan, South Korea, Turkey, China and much of Latin America and the Caribbean 30 days; Hong Kong and Macao 10 days; Bahrain, Kuwait and Oman 30 days with an onward ticket. About 50 more, including India, Vietnam, Thailand and Egypt, can get an e-visa. Everyone else needs a visa from an Uzbek mission on an invitation.",
 "default": {"status": "visa_required", "stay_rule": "As granted on the visa",
             "authorization": {"name": "Uzbekistan visa", "where": "Apply at an Uzbek embassy or consulate, on an invitation approved by the Ministry of Foreign Affairs",
                               "fee": "From USD 40 (tourist, 30 days)"}},
 "groups": [
  {"passports": L("Azerbaijan;Georgia;Armenia;Belarus;Kazakhstan;Moldova;Russia;Ukraine"), "rule": free(None, "No visa needed, no time limit")},
  {"passports": L("Kyrgyzstan"), "rule": free(60)},
  {"passports": L("Tajikistan"), "rule": free(30)},
  {"passports": UZ_30, "rule": free(30, "Up to 30 days from entry; a visa is needed to stay longer")},
  {"passports": L("Hong Kong;Macao"), "rule": free(10)},
  {"passports": L("Bahrain;Kuwait;Oman"), "rule": free(30, conditions=["Air ticket to your own or a third country"])},
  {"passports": L("India"), "rule": UZ_EVISA | {"exceptions": [UZ_INDIA]}},
  {"passports": L("Vietnam"), "rule": UZ_EVISA | {"exceptions": ["Citizens aged 55 or over: visa-free for up to 30 days for tourism"]}},
  {"passports": [x for x in UZ_EV if x not in L("India;Vietnam;Bahrain;Kuwait;Oman;Qatar;China")], "rule": UZ_EVISA},
 ]})

# ---------------- Tajikistan (official, in part: MFA Main Consular Department — visa on arrival (140 countries) and e-visa, read
# 4 Dec 2026). The visa-free and e-visa country lists load only by script and weren't read, so countries not on the visa-on-arrival
# list keep their unverified rows. Left out: entries limited to diplomatic, service or work visas (Republic of the Congo, Ethiopia,
# Iraq, Nigeria, Rwanda, Syria), an ambiguous second "Congo", and Uzbekistan (listed, but visa-free under the mutual regime Uzbekistan's
# MFA describes).
TJ_URL = "https://consular.tj/en/pages/visa-on-arrival/"
save("TJ", {
 "source_name": "Ministry of Foreign Affairs, Tajikistan (Main Consular Department) — visa on arrival and e-visa",
 "source_url": TJ_URL,
 "summary": "Citizens of about 130 countries, including the EU, UK, US, Canada, Australia, China, India, Japan, Turkey and the Gulf states, can get a visa on arrival at the Consular Bureau of Dushanbe International Airport, or apply online for an e-visa (USD 30 single entry, up to 60 days; GBAO permit USD 20). Other nationalities are not covered here.",
 "default": None,
 "groups": [{"passports": L("Albania;Algeria;Andorra;Antigua and Barbuda;Argentina;Australia;Austria;Bahamas;Bahrain;Bangladesh;Barbados;Belgium;Belize;Benin;Bhutan;"
                            "Bolivia;Bosnia and Herzegovina;Brunei;Bulgaria;Burkina Faso;Cambodia;Cameroon;Canada;Cape Verde;Chile;China;Colombia;Costa Rica;Croatia;"
                            "Cuba;Cyprus;Czech Republic;Denmark;Dominica;Dominican Republic;Ecuador;Egypt;El Salvador;Estonia;Brazil;Fiji;Finland;France;Germany;"
                            "Ghana;Grenada;Guatemala;Guyana;Haiti;Greece;Vatican;Honduras;Hungary;Iceland;India;Indonesia;Iran;Ireland;Israel;Italy;Jamaica;Japan;"
                            "Jordan;Kenya;South Korea;Kuwait;Laos;Latvia;Lebanon;Liechtenstein;Lithuania;Luxembourg;Madagascar;Malaysia;Maldives;Malta;"
                            "Marshall Islands;Mauritius;Mexico;Monaco;Mongolia;Montenegro;Morocco;Netherlands;New Zealand;Nicaragua;North Macedonia;Norway;Pakistan;"
                            "Palestine;Panama;Papua New Guinea;Paraguay;Peru;Philippines;Poland;Portugal;Qatar;Romania;Saint Vincent and the Grenadines;"
                            "Saint Kitts and Nevis;Saint Lucia;San Marino;Saudi Arabia;Senegal;Serbia;Seychelles;Singapore;Slovakia;Slovenia;Solomon Islands;"
                            "South Africa;Spain;Sri Lanka;Sudan;Suriname;Sweden;Switzerland;Tanzania;Thailand;Trinidad and Tobago;Tunisia;Turkey;Turkmenistan;"
                            "Uganda;United Arab Emirates;United Kingdom;United States;Uruguay;Vanuatu;Venezuela;Vietnam"),
             "rule": {"status": "visa_on_arrival", "max_stay_days": None, "stay_rule": "As granted on arrival",
                      "authorization": {"name": "Tajikistan visa on arrival", "where": "Consular Bureau, Dushanbe International Airport",
                                        "notes": "Some visa types need an invitation confirmed in advance."},
                      "notes": "An e-visa can also be obtained online at evisa.tj (USD 30 single entry or USD 50 multiple entry, up to 60 days; GBAO permit USD 20)."}}]})

# ---------------- Ethiopia (secondary: Wikipedia, Visa policy of Ethiopia)
et_free, et_voa = nodup(L("Djibouti;Kenya"),
    minus(AU, "Egypt;Eritrea;Libya;Nigeria;Sudan") + L(EU27 + ";Argentina;Australia;Bahrain;Belarus;Bosnia and Herzegovina;Brazil;Canada;China;Georgia;Hong Kong;"
    "Iceland;India;Indonesia;Israel;Japan;Jordan;Kosovo;Kuwait;Lebanon;Liechtenstein;Malaysia;Mexico;Monaco;Montenegro;New Zealand;North Korea;North Macedonia;"
    "Norway;Oman;Philippines;Qatar;Russia;Saudi Arabia;Serbia;Singapore;South Korea;Switzerland;Taiwan;Thailand;Turkey;Ukraine;United Arab Emirates;United Kingdom;United States"))
ET_EV = {"name": "Ethiopia e-Visa", "url": "https://www.evisa.gov.et/", "notes": "Enter via Addis Ababa Bole International Airport."}
wiki("ET", "Visa_policy_of_Ethiopia",
 "Djiboutian (3 months) and Kenyan (1 year) citizens need no visa. Citizens of most African Union countries and about 70 others (EU, UK, US, Canada, China, India, Japan, Russia, the Gulf states) can get a tourist visa on arrival at Addis Ababa airport. Everyone can apply for a tourist e-Visa.",
 [
  {"passports": L("Djibouti"), "rule": free(90, "Up to 3 months")},
  {"passports": L("Kenya"), "rule": free(365, "Up to 1 year")},
  {"passports": et_voa, "rule": {"status": "visa_on_arrival", "max_stay_days": 90, "stay_rule": "Tourist visa valid up to 3 months",
       "authorization": {"name": "Ethiopia visa on arrival (Addis Ababa Bole airport)"}, "notes": "The e-Visa is also available online."}},
 ],
 default={"status": "evisa", "max_stay_days": 90, "stay_rule": "As granted on the e-Visa (up to 90 days)", "authorization": ET_EV})

# ---------------- Rwanda (secondary: Wikipedia, Visa policy of Rwanda; migration.gov.rw didn't load)
wiki("RW", "Visa_policy_of_Rwanda",
 "East African neighbours visit free for 6 months; about 20 countries (including Ghana, Indonesia, Qatar, Singapore and the Philippines) for 90 days; citizens of most other African, Commonwealth and many European countries, plus Australia, Canada, India and the UK, for 30 days. Everyone else can get a visa on arrival or e-Visa.",
 [
  {"passports": L("Burundi;Kenya;South Sudan;Tanzania;Uganda"), "rule": free(180, "Up to 6 months")},
  {"passports": L("Angola;Benin;Central African Republic;Chad;DR Congo;Ivory Coast;Ghana;Guinea;Haiti;Indonesia;Jordan;Mauritius;Philippines;Qatar;Saint Kitts and Nevis;"
                  "Sao Tome and Principe;Senegal;Seychelles;Sierra Leone;Singapore"), "rule": free(90)},
  {"passports": L("Albania;Algeria;Andorra;Antigua and Barbuda;Armenia;Australia;Bahamas;Bangladesh;Barbados;Belgium;Belize;Botswana;Brunei;Bulgaria;Burkina Faso;"
                  "Cambodia;Cameroon;Canada;Cape Verde;Comoros;Republic of the Congo;Cyprus;Djibouti;Dominica;Egypt;Equatorial Guinea;Eritrea;Eswatini;Ethiopia;Fiji;"
                  "France;Gabon;Gambia;Greece;Grenada;Guinea-Bissau;Guyana;India;Jamaica;Kiribati;Laos;Lebanon;Lesotho;Liberia;Libya;Luxembourg;Madagascar;Malawi;"
                  "Malaysia;Maldives;Mali;Malta;Mauritania;Moldova;Monaco;Morocco;Mozambique;Namibia;Nauru;New Zealand;Niger;Nigeria;North Macedonia;Pakistan;"
                  "Papua New Guinea;Romania;Saint Lucia;Saint Vincent and the Grenadines;Samoa;Solomon Islands;Somalia;South Africa;Sri Lanka;Sudan;Switzerland;Togo;"
                  "Tonga;Trinidad and Tobago;Tunisia;Tuvalu;United Kingdom;Vanuatu;Vietnam;Zambia;Zimbabwe"), "rule": free(30)},
 ],
 default={"status": "visa_on_arrival", "max_stay_days": None, "stay_rule": "As granted", "authorization": {"name": "Rwanda visa on arrival / e-Visa"}})

# ---------------- Malawi (secondary: Wikipedia, Visa policy of Malawi; visa exemptions for the EU, UK, US and others were withdrawn
# on 3 Jan 2026)
wiki("MW", "Visa_policy_of_Malawi",
 "Citizens of about 40 countries (mostly African and Caribbean Commonwealth states, plus Hong Kong, Israel, Malaysia, the Philippines and Singapore) visit visa-free for 30 days, extendable to 90. Since 3 January 2026 the UK, US, Canada, Australia, most of the EU and others need a visa again; many can get one on arrival or as an e-Visa.",
 [
  {"passports": L("Angola;Antigua and Barbuda;Bahamas;Barbados;Belize;Benin;Botswana;Dominica;Dominican Republic;Ecuador;Eswatini;Fiji;Gambia;Ghana;Grenada;Haiti;"
                  "Hong Kong;Israel;Jamaica;Kenya;Kiribati;Lesotho;Malaysia;Mauritius;Mozambique;Namibia;Nauru;Philippines;Rwanda;Saint Kitts and Nevis;Saint Lucia;"
                  "Saint Vincent and the Grenadines;Seychelles;Singapore;South Africa;Tanzania;Trinidad and Tobago;Tuvalu;Uganda;Vanuatu;Zambia;Zimbabwe"),
   "rule": free(30, "Up to 30 days, extendable to 90")},
 ],
 default={"status": "evisa", "max_stay_days": None, "stay_rule": "As granted on the visa", "authorization": {"name": "Malawi e-Visa", "url": "https://evisa.gov.mw/"},
          "notes": "Many nationalities can also get a visa on arrival; check the e-Visa portal for your category."})

# ---------------- Mozambique (official, in part: National Migration Service e-Visa & eTA portal — "Countries Eligibility for eTA or
# eVisa", undated, read 4 Dec 2026). Waiver entries limited to diplomatic/service passports leave ordinary passports out; the eVisa
# roster wasn't read in full, so countries in no group keep their unverified rows.
MZ_URL = "https://evisa.gov.mz/"
save("MZ", {
 "source_name": "National Migration Service (SENAMI), Mozambique — e-Visa & eTA eligibility",
 "source_url": MZ_URL,
 "summary": "Botswana, Kenya, Rwanda and Tanzania need no visa for 90 days; Angola, Cabo Verde, Eswatini, Lesotho, Malawi, Mauritius, Namibia, São Tomé and Príncipe, Seychelles, South Africa, Uganda, Zambia and Zimbabwe for 30 days. Citizens of 29 countries including the US, UK, Canada, China, Japan, Russia and much of Western Europe can stay up to 30 days on an eTA. Pakistan, Bangladesh, Ethiopia, Nigeria, Nepal and Somalia must apply at an embassy.",
 "default": None,
 "groups": [
  {"passports": L("Botswana;Kenya;Rwanda;Tanzania"), "rule": free(90)},
  {"passports": L("Angola;Cape Verde;Lesotho;Malawi;Mauritius;Namibia;Sao Tome and Principe;Seychelles;South Africa;Eswatini;Uganda;Zambia;Zimbabwe"), "rule": free(30)},
  {"passports": L("Belgium;Canada;China;Ivory Coast;Denmark;Finland;France;Germany;Ghana;Indonesia;Ireland;Israel;Italy;Japan;Netherlands;Norway;Portugal;Russia;"
                  "Saudi Arabia;Senegal;Singapore;Spain;South Korea;Sweden;Switzerland;Ukraine;United Arab Emirates;United Kingdom;United States"),
   "rule": {"status": "eta", "max_stay_days": 30, "stay_rule": "Up to 30 days (tourism or business)",
            "authorization": {"name": "Mozambique eTA", "url": "https://mnzonline.vfsevisa.com/moz/en/login"}}},
  {"passports": L("Pakistan;Bangladesh;Ethiopia;Nigeria;Nepal;Somalia"),
   "rule": visa("Mozambique visa", "Apply at the nearest Mozambican embassy (not available on the e-Visa portal)")},
 ]})

# ---------------- Zimbabwe (official: Zimbabwe eVisa — FAQs, "Category A / B / C" lists, read 4 Dec 2026). Zambia is on none of the
# three lists and keeps its unverified row.
ZW_URL = "https://www.evisa.gov.zw/faq.html"
save("ZW", {
 "source_name": "Department of Immigration Control, Zimbabwe — eVisa FAQs (visa categories A, B and C)",
 "source_url": ZW_URL,
 "summary": "Category A (about 40 mostly SADC and Commonwealth countries, including South Africa, Botswana, Kenya, Malaysia and Singapore) need no visa. Category B, including the EU, UK, US, Canada, Australia, China, India, Japan and Russia, get a visa on arrival (single entry for 3 months; multiple entry only for the UK, US and Canada). Category C, including Nigeria, Pakistan, the Philippines and Thailand, must get a visa before travelling (apply at least 3 weeks ahead).",
 "default": None,
 "groups": [
  {"passports": L("Angola;Antigua and Barbuda;Bahamas;Barbados;Belize;Botswana;Cyprus;Fiji;DR Congo;Ghana;Grenada;Hong Kong;Kenya;Kiribati;Jamaica;Lesotho;"
                  "Madagascar;Malawi;Malaysia;Maldives;Malta;Mauritius;Mozambique;Namibia;Nauru;Saint Lucia;Saint Vincent and the Grenadines;Samoa;Seychelles;"
                  "Singapore;Solomon Islands;South Africa;Saint Kitts and Nevis;Eswatini;Tonga;Trinidad and Tobago;Tuvalu;Uganda;Tanzania;Vanuatu"),
   "rule": free(None, "No visa needed", notes="The entry declaration can be submitted online before travelling.")},
  {"passports": L("Albania;Algeria;Andorra;Argentina;Armenia;Australia;Austria;Azerbaijan;Bahrain;Belarus;Belgium;Bhutan;Bosnia and Herzegovina;Brazil;Brunei;"
                  "Bulgaria;Burundi;Canada;Cape Verde;Chile;China;Dominica;Comoros;Costa Rica;Croatia;Cuba;Czech Republic;Denmark;Dominican Republic;Ecuador;"
                  "Egypt;El Salvador;Equatorial Guinea;Estonia;Ethiopia;Finland;France;Georgia;Germany;Greece;Guatemala;Guyana;Haiti;Honduras;Hungary;Iceland;"
                  "India;Indonesia;Iran;Ireland;Israel;Italy;Japan;Kazakhstan;South Korea;Kuwait;Kyrgyzstan;Latvia;Liechtenstein;Lithuania;Luxembourg;Macao;"
                  "Marshall Islands;Mexico;Micronesia;Moldova;Monaco;Netherlands;New Zealand;Nicaragua;Norway;Palau;Palestine;Panama;Papua New Guinea;Paraguay;"
                  "Peru;Poland;Portugal;Romania;Russia;Rwanda;San Marino;Sao Tome and Principe;Senegal;Serbia;Slovakia;Slovenia;Spain;Suriname;Sweden;"
                  "Switzerland;Tajikistan;North Macedonia;Turkey;Turkmenistan;Ukraine;United Arab Emirates;United Kingdom;United States;Uruguay;Uzbekistan;"
                  "Vatican;Venezuela"),
   "rule": {"status": "visa_on_arrival", "max_stay_days": 90, "stay_rule": "Single entry, valid 3 months (double or multiple entry valid 6 months)",
            "authorization": {"name": "Zimbabwe visa on arrival (or eVisa)", "url": "https://www.evisa.gov.zw/", "where": "On arrival, or apply online before travelling"},
            "notes": "Multiple-entry visas on arrival are only for UK, US and Canadian citizens."}},
  {"passports": L("Afghanistan;Bangladesh;Benin;Bolivia;Burkina Faso;Cambodia;Cameroon;Ivory Coast;Central African Republic;Chad;Colombia;Republic of the Congo;"
                  "North Korea;Djibouti;Eritrea;Gabon;Gambia;Guinea-Bissau;Guinea;Iraq;Jordan;Kosovo;Laos;Lebanon;Liberia;Libya;Mali;Mauritania;Mongolia;"
                  "Montenegro;Morocco;Myanmar;Nepal;Niger;Nigeria;Oman;Pakistan;Philippines;Qatar;Saudi Arabia;Sierra Leone;Somalia;South Sudan;Sri Lanka;"
                  "Sudan;Syria;Taiwan;Thailand;Togo;Tunisia;Vietnam;Yemen;Timor-Leste"),
   "rule": {"status": "evisa", "max_stay_days": None, "stay_rule": "As granted on the visa (single entry used within 3 months)",
            "authorization": {"name": "Zimbabwe eVisa", "url": "https://www.evisa.gov.zw/", "processing": "Apply at least 3 weeks before travelling; the fee is stated in the approval"}}},
 ]})

# ---------------- Lesotho (secondary: Wikipedia, Visa policy of Lesotho)
wiki("LS", "Visa_policy_of_Lesotho",
 "Citizens of the UK, US, Canada, Australia, Japan, South Korea and most Commonwealth countries visit visa-free for 90 days; the EU, EFTA and New Zealand for 14 days. Others need a visa from a Lesotho mission (the e-Visa is suspended).",
 [
  {"passports": L("Antigua and Barbuda;Australia;Bahamas;Barbados;Belize;Brunei;Botswana;Canada;Dominica;Eswatini;Gambia;Grenada;Guyana;Hong Kong;Israel;Jamaica;Japan;"
                  "Kenya;Kiribati;Malawi;Malaysia;Maldives;Mauritius;Namibia;Nauru;Papua New Guinea;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;"
                  "Samoa;San Marino;Sierra Leone;Singapore;Solomon Islands;South Africa;South Korea;Sri Lanka;Tanzania;Tonga;Trinidad and Tobago;Tuvalu;Uganda;"
                  "United Kingdom;United States;Vanuatu;Zambia;Zimbabwe"), "rule": free(90)},
  {"passports": L(EU27 + ";Iceland;New Zealand;Norway;Switzerland"), "rule": free(14)},
 ],
 default=visa("Lesotho visa", "Apply at a Lesotho diplomatic mission (the e-Visa system is suspended)"))

# ---------------- Eswatini (secondary: Wikipedia, Visa policy of Eswatini)
wiki("SZ", "Visa_policy_of_Eswatini",
 "Taiwan visits visa-free for 90 days; the EU, UK, US, Canada, Australia, Japan, Russia, South Africa and about 70 others for 30 days. Everyone else needs a visa from a diplomatic mission.",
 [
  {"passports": L("Taiwan"), "rule": free(90)},
  {"passports": L(EU27 + ";Andorra;Antigua and Barbuda;Argentina;Australia;Azerbaijan;Bahamas;Barbados;Belize;Bosnia and Herzegovina;Botswana;Brazil;Brunei;Canada;Chile;"
                  "Dominica;Timor-Leste;Gambia;Ghana;Grenada;Guyana;Israel;Jamaica;Japan;Kenya;Kuwait;Lesotho;Liechtenstein;Madagascar;Malawi;Malaysia;Maldives;"
                  "Mauritius;Monaco;Montenegro;Mozambique;Namibia;Nauru;New Zealand;Norway;Palestine;Papua New Guinea;Qatar;Russia;Saint Lucia;Samoa;San Marino;"
                  "Serbia;Seychelles;Sierra Leone;Singapore;Solomon Islands;South Africa;South Korea;Switzerland;Tanzania;Tonga;Trinidad and Tobago;Turkey;Tuvalu;"
                  "Uganda;Ukraine;United Arab Emirates;United Kingdom;United States;Uruguay;Vanuatu;Vatican;Zambia;Zimbabwe"), "rule": free(30)},
 ],
 default=visa("Eswatini visa", "Apply at an Eswatini diplomatic mission"))

# ---------------- Madagascar (secondary: Wikipedia, Visa policy of Madagascar)
wiki("MG", "Visa_policy_of_Madagascar",
 "All visitors can get a visa on arrival at international airports for stays up to 90 days, or an e-Visa beforehand; fees rose in 2026 (15 days now about EUR 30). Palestinian citizens are refused entry.",
 [{"passports": L("Palestine"), "rule": {"status": "no_admission", "max_stay_days": None, "stay_rule": "Entry and transit refused"}}],
 default={"status": "visa_on_arrival", "max_stay_days": 90, "stay_rule": "15, 30, 60 or 90 days as paid",
          "authorization": {"name": "Madagascar visa on arrival / e-Visa",
                            "fee": "About EUR 30 for 15 days (2026); higher for 30–90 days"}})

# ---------------- Nigeria (secondary: Wikipedia, Visa policy of Nigeria)
wiki("NG", "Visa_policy_of_Nigeria",
 "ECOWAS citizens, Cameroon, Chad, Saint Kitts and Nevis and Seychelles visit visa-free for 90 days. Everyone else applies for an e-Visa (since May 2025; about USD 50 for African and up to USD 300 for Western passports, 48 hours). All visitors need a landing card before departure.",
 [{"passports": L(ECOWAS + ";Cameroon;Chad;Saint Kitts and Nevis;Seychelles"), "rule": free(90)}],
 default={"status": "evisa", "max_stay_days": None, "stay_rule": "Short-term, non-renewable", "authorization": {"name": "Nigeria e-Visa",
          "fee": "From about USD 50 (African passports) to USD 300 (Western passports)", "processing": "About 48 hours"}},
 forms_all=[{"name": "Nigeria landing card", "notes": "Every visitor must obtain it before departure."}])

# ---------------- Senegal (official: Ministry of Foreign Affairs — "Visiter le Sénégal", read 4 Dec 2026). Listed nationals need no
# visa for stays under 3 months; everyone else needs a visa.
SN_URL = "https://www.diplomatie.gouv.sn/visiter-le-senegal"
save("SN", {
 "source_name": "Ministry of Foreign Affairs, Senegal — visiting Senegal",
 "source_url": SN_URL,
 "summary": "Citizens of most of West Africa, Kenya, Morocco, Tunisia, the EU states listed, the UK, the US, Canada, Brazil, China, India, Japan, South Korea, Malaysia, Singapore, Mauritius, Djibouti and the UAE need no visa for stays under 3 months. Everyone else needs a visa.",
 "default": {"status": "visa_required", "stay_rule": "As granted on the visa", "authorization": {"name": "Senegal visa", "where": "Apply at a Senegalese embassy or consulate"}},
 "groups": [{"passports": L("Benin;Burkina Faso;Cape Verde;Republic of the Congo;Ivory Coast;Gambia;Ghana;Guinea-Bissau;Guinea;Kenya;Liberia;Mali;Morocco;"
                            "Mauritania;Niger;Nigeria;Central African Republic;Sierra Leone;Togo;Tunisia;France;Germany;Austria;Belgium;Bulgaria;Cyprus;Croatia;"
                            "Denmark;Spain;Estonia;Finland;Greece;Hungary;Italy;Latvia;Lithuania;Luxembourg;Malta;Netherlands;Poland;Portugal;Czech Republic;"
                            "Romania;United Kingdom;Slovakia;Slovenia;Sweden;Brazil;Canada;China;South Korea;Djibouti;United Arab Emirates;United States;"
                            "Mauritius;India;Japan;Malaysia;Singapore"),
             "rule": free(90, "Under 3 months", conditions=["Passport valid at least 6 months"])}]})

COMMONWEALTH = ("Antigua and Barbuda;Australia;Bahamas;Bangladesh;Barbados;Belize;Botswana;Brunei;Cameroon;Canada;Cyprus;Dominica;Eswatini;Fiji;Gabon;Gambia;"
                "Ghana;Grenada;Guyana;India;Jamaica;Kenya;Kiribati;Lesotho;Malawi;Malaysia;Maldives;Malta;Mauritius;Mozambique;Namibia;Nauru;New Zealand;Nigeria;"
                "Pakistan;Papua New Guinea;Rwanda;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;Seychelles;Sierra Leone;Singapore;"
                "Solomon Islands;South Africa;Sri Lanka;Tanzania;Togo;Tonga;Trinidad and Tobago;Tuvalu;Uganda;United Kingdom;Vanuatu;Zambia")
EVISA = lambda name, **kw: {"status": "evisa", "max_stay_days": None, "stay_rule": "As granted on the e-Visa", "authorization": {"name": name, **kw}}

# ---------------- Benin (secondary: Wikipedia, Visa policy of Benin)
wiki("BJ", "Visa_policy_of_Benin",
 "Citizens of all African Union countries, several Caribbean states and the UAE visit visa-free for 90 days (Grenada 90 in 180); China, Malaysia and the Philippines 30 days; Hong Kong and Singapore 14 days. Everyone else applies for an e-Visa.",
 [
  {"passports": L(AU + ";Antigua and Barbuda;Bahamas;Belize;Dominica;Haiti;United Arab Emirates"), "rule": free(90)},
  {"passports": L("Grenada"), "rule": free(90, "Up to 90 days within any 180 days")},
  {"passports": L("China;Malaysia;Philippines"), "rule": free(30)},
  {"passports": L("Hong Kong;Singapore"), "rule": free(14)},
 ],
 default=EVISA("Benin e-Visa"))

# ---------------- Burkina Faso (secondary: Wikipedia, Visa policy of Burkina Faso)
wiki("BF", "Visa_policy_of_Burkina_Faso",
 "ECOWAS citizens, Mali, Niger and a few others (Central African Republic, Mauritania and Morocco 90 days; Singapore 30; Hong Kong 14; the UAE) need no visa. Everyone else applies for an e-Visa; visas on arrival are now issued only exceptionally.",
 [
  {"passports": L(ECOWAS + ";United Arab Emirates"), "rule": free(None, "No visa needed")},
  {"passports": L("Central African Republic;Mauritania;Morocco"), "rule": free(90)},
  {"passports": L("Singapore"), "rule": free(30)},
  {"passports": L("Hong Kong"), "rule": free(14)},
 ],
 default=EVISA("Burkina Faso e-Visa"))

# ---------------- Ivory Coast (secondary: Wikipedia, Visa policy of Ivory Coast)
wiki("CI", "Visa_policy_of_Ivory_Coast",
 "ECOWAS citizens and those of Burkina Faso, the Central African Republic, Chad, Congo, Mali, Mauritania, Morocco, Niger, the Philippines, Rwanda, Seychelles, Singapore and Tunisia need no visa (90 days for some). Everyone else needs a visa, usually the e-Visa. Passports must be valid at least 6 months.",
 [{"passports": L(ECOWAS + ";Central African Republic;Chad;Republic of the Congo;Mauritania;Morocco;Philippines;Rwanda;Seychelles;Singapore;Tunisia"),
   "rule": free(None, "No visa needed (some nationalities limited to 90 days)", conditions=[PASS6])}],
 default=EVISA("Côte d'Ivoire e-Visa (VISAS CI)") | {"conditions": [PASS6]})

# ---------------- Cameroon (secondary: Wikipedia, Visa policy of Cameroon)
wiki("CM", "Visa_policy_of_Cameroon",
 "Citizens of the Central African Republic, Chad, the Republic of the Congo, Equatorial Guinea, Gabon, Mali and Nigeria visit visa-free for 90 days. Everyone else needs an e-Visa.",
 [{"passports": L("Central African Republic;Chad;Republic of the Congo;Equatorial Guinea;Gabon;Mali;Nigeria"), "rule": free(90)}],
 default=EVISA("Cameroon e-Visa"))

# ---------------- Cape Verde (official, in part: EASE portal — list of countries whose nationals need an entry visa before arrival,
# from 1 Jan 2026, read 4 Dec 2026). Only the visa-required list is covered; everyone else keeps their unverified row.
CV_URL = "https://www.ease.gov.cv/assets/lista_de_paises.pdf"
save("CV", {
 "source_name": "EASE, Cabo Verde — countries whose nationals need an entry visa (from 1 Jan 2026)",
 "source_url": CV_URL,
 "summary": "From 1 January 2026, citizens of 91 countries, including Bangladesh, Egypt, Indonesia, Mexico, Pakistan, the Philippines, Peru and Vietnam, must get a visa from a Cabo Verdean embassy before travelling, or face refusal of entry or transit. Holders of a valid residence permit of the EU, Iceland, Liechtenstein, the UK, San Marino, Switzerland, the Vatican, Brazil, Canada or the US are exempt. Other nationalities are not covered here.",
 "default": None,
 "groups": [{"passports": L("Afghanistan;Algeria;Armenia;Azerbaijan;Bahrain;Bangladesh;Belarus;Bolivia;Botswana;Brunei;Burundi;Bhutan;Cambodia;Kazakhstan;Chad;Chile;"
                            "Colombia;Comoros;Republic of the Congo;North Korea;Costa Rica;Djibouti;Dominica;Egypt;El Salvador;Ecuador;Eritrea;Eswatini;Ethiopia;"
                            "Philippines;Gabon;Guatemala;Guyana;Haiti;Honduras;Yemen;Indonesia;Iran;Iraq;Jamaica;Jordan;Kiribati;Laos;Lesotho;Lebanon;Libya;"
                            "Madagascar;Malawi;Mauritania;Mexico;Mongolia;Myanmar;Namibia;Nauru;Nepal;Nicaragua;Oman;Palestine;Palau;Panama;Papua New Guinea;"
                            "Pakistan;Paraguay;Peru;Kyrgyzstan;Central African Republic;DR Congo;Dominican Republic;Samoa;Syria;Somalia;Sri Lanka;Sudan;"
                            "South Sudan;Suriname;Tajikistan;Tanzania;Tonga;Trinidad and Tobago;Tunisia;Turkmenistan;Tuvalu;Uganda;Uzbekistan;Vanuatu;Venezuela;"
                            "Vietnam;Zambia;Zimbabwe"),
             "rule": {"status": "visa_required", "stay_rule": "As granted on the visa",
                      "authorization": {"name": "Cabo Verde entry visa", "where": "Apply at the nearest Cabo Verdean embassy before travelling"},
                      "exceptions": ["Not needed with a valid residence permit of an EU state, Iceland, Liechtenstein, the UK, San Marino, Switzerland, the Vatican, Brazil, Canada or the US"]}}]})

# ---------------- Gabon (secondary: Wikipedia, Visa policy of Gabon)
wiki("GA", "Visa_policy_of_Gabon",
 "Citizens of Cameroon, the Central African Republic, the Republic of the Congo, Chad, Equatorial Guinea and Morocco visit visa-free for 90 days; Mauritius and South Africa for 30 days. Everyone else applies for an e-Visa (issued within 72 hours, valid only for arrival at Libreville airport).",
 [
  {"passports": L("Cameroon;Central African Republic;Republic of the Congo;Chad;Equatorial Guinea;Morocco"), "rule": free(90)},
  {"passports": L("Mauritius;South Africa"), "rule": free(30, "Up to 30 days, extendable to 90")},
 ],
 default=EVISA("Gabon e-Visa", notes="Issued 72 hours after applying; valid only for arrival at Léon Mba International Airport, Libreville."))

# ---------------- The Gambia (secondary: Wikipedia, Visa policy of the Gambia)
wiki("GM", "Visa_policy_of_the_Gambia",
 "Citizens of all African Union, Commonwealth, EU and EFTA countries, plus several Balkan states, Indonesia, Turkey, the UAE and the Vatican, visit visa-free for 90 days. Others need a visa from a Gambian mission, or on arrival at Banjul airport if there is no Gambian embassy in their country.",
 [{"passports": L(AU + ";" + COMMONWEALTH + ";" + EU27 + ";" + EFTA + ";Albania;Andorra;Bosnia and Herzegovina;Indonesia;Monaco;Montenegro;North Macedonia;San Marino;"
                  "Serbia;Turkey;United Arab Emirates;Vatican"), "rule": free(90)}],
 default=visa("Gambia visa", "Apply at a Gambian mission; if your country has none, at Banjul International Airport"))

# ---------------- Guinea (secondary: Wikipedia, Visa policy of Guinea)
wiki("GN", "Visa_policy_of_Guinea",
 "ECOWAS citizens and those of Algeria, Egypt, Morocco, Namibia, Rwanda and Tunisia need no visa (Singapore 30 days). Everyone else applies for an e-Visa, or a visa at a Guinean mission.",
 [
  {"passports": L(ECOWAS + ";Algeria;Egypt;Morocco;Namibia;Rwanda;Tunisia"), "rule": free(None, "No visa needed")},
  {"passports": L("Singapore"), "rule": free(30)},
 ],
 default=EVISA("Guinea e-Visa"))

# ---------------- Togo (secondary: Wikipedia, Visa policy of Togo; all other African Union states visa-free since 18 May 2026)
wiki("TG", "Visa_policy_of_Togo",
 "Citizens of all African Union countries visit visa-free (ECOWAS and Morocco longer; others 30 days since 18 May 2026). Everyone else needs an e-Visa or a visa from a Togolese mission. All visitors complete an immigration form.",
 [
  {"passports": L(ECOWAS), "rule": free(None, "ECOWAS citizens: no visa needed")},
  {"passports": L("Morocco"), "rule": free(90)},
  {"passports": minus(AU, ECOWAS + ";Morocco"), "rule": free(30)},
 ],
 default=EVISA("Togo e-Visa"))

# ---------------- Mali (secondary: Wikipedia, Visa policy of Mali)
wiki("ML", "Visa_policy_of_Mali",
 "ECOWAS citizens, Burkina Faso and Niger need no visa; Algeria, Chad, Mauritania, Morocco and Tunisia 3 months; the UAE 90 days; Indonesia and Macao 30 days; Hong Kong 14 days. Everyone else needs a visa from a Malian mission.",
 [
  {"passports": L(ECOWAS), "rule": free(None, "No visa needed")},
  {"passports": L("Algeria;Chad;Mauritania;Morocco;Tunisia;United Arab Emirates"), "rule": free(90, "Up to 3 months")},
  {"passports": L("Indonesia;Macao"), "rule": free(30)},
  {"passports": L("Hong Kong"), "rule": free(14)},
 ],
 default=visa("Mali visa", "Apply at a Malian diplomatic mission"))

CEMAC = "Cameroon;Central African Republic;Chad;Republic of the Congo;Equatorial Guinea;Gabon"

wiki("BI", "Visa_policy_of_Burundi",
 "Citizens of DR Congo, Kenya, Rwanda, South Sudan, Tanzania and Uganda visit visa-free for 3 months, Hong Kong for 14 days. Everyone else can get a visa on arrival or an online visa.",
 [{"passports": L("DR Congo;Kenya;Rwanda;South Sudan;Tanzania;Uganda"), "rule": free(90, "Up to 3 months")},
  {"passports": L("Hong Kong"), "rule": free(14)}],
 default={"status": "visa_on_arrival", "max_stay_days": None, "stay_rule": "As granted", "authorization": {"name": "Burundi visa on arrival / online visa"}})

wiki("CD", "Visa_policy_of_the_Democratic_Republic_of_the_Congo",
 "Citizens of Burundi, the Republic of the Congo, Kenya, Rwanda, Tanzania, Uganda and Zimbabwe visit visa-free for 90 days; Mauritians get a 7-day visa on arrival. Everyone else needs a visa from a DR Congo embassy in their country of residence (an e-Visa needs an invitation letter and a local contact).",
 [{"passports": L("Burundi;Republic of the Congo;Kenya;Rwanda;Tanzania;Uganda;Zimbabwe"), "rule": free(90)},
  {"passports": L("Mauritius"), "rule": {"status": "visa_on_arrival", "max_stay_days": 7, "stay_rule": "Up to 7 days", "authorization": {"name": "DR Congo visa on arrival"}}}],
 default=visa("DR Congo visa", "Apply at the DR Congo embassy in your country of residence; e-Visa only with an invitation letter and local contact",
              notes="Visas issued outside your country of residence may be refused unless there is no DR Congo embassy there."))

wiki("CF", "Visa_policy_of_the_Central_African_Republic",
 "Citizens of 14 countries (CEMAC neighbours, Benin, Burkina Faso, Burundi, Côte d'Ivoire, Israel, Liberia, Niger, Rwanda and Senegal) visit visa-free for 90 days; UAE citizens can get a visa on arrival. Everyone else needs a visa from a Central African or French diplomatic mission.",
 [{"passports": L("Benin;Burkina Faso;Burundi;Cameroon;Chad;Republic of the Congo;Ivory Coast;Equatorial Guinea;Gabon;Israel;Liberia;Niger;Rwanda;Senegal"), "rule": free(90)},
  {"passports": L("United Arab Emirates"), "rule": {"status": "visa_on_arrival", "max_stay_days": 90, "stay_rule": "Up to 90 days", "authorization": {"name": "CAR visa on arrival"}}}],
 default=visa("Central African Republic visa", "Apply at a Central African or French diplomatic mission"))

wiki("CG", "Visa_policy_of_the_Republic_of_the_Congo",
 "CEMAC neighbours and São Tomé and Príncipe visit visa-free for 90 days (with a biometric passport); all African Union citizens are due to be visa-free from 1 January 2027. Benin, Burkina Faso, Côte d'Ivoire, Mauritania, Morocco, Niger, Rwanda, Senegal, Togo and the UAE can get a visa on arrival. Everyone else needs a visa from a Congolese mission.",
 [{"passports": minus(CEMAC, "Republic of the Congo") + L("Sao Tome and Principe"), "rule": free(90, conditions=["Biometric passport"])},
  {"passports": L("Benin;Burkina Faso;Ivory Coast;Mauritania;Morocco;Niger;Rwanda;Senegal;Togo;United Arab Emirates"),
   "rule": {"status": "visa_on_arrival", "max_stay_days": None, "stay_rule": "As granted", "authorization": {"name": "Republic of the Congo visa on arrival"}}}],
 default=visa("Republic of the Congo visa", "Apply at a Congolese diplomatic mission (applications can be started online)"))

wiki("DJ", "Visa_policy_of_Djibouti",
 "Singaporean citizens and a few others need no visa; Hong Kong 14 days. Citizens of any other country can get a visa on arrival or an e-Visa.",
 [{"passports": L("Hong Kong"), "rule": free(14)}],
 default={"status": "visa_on_arrival", "max_stay_days": None, "stay_rule": "As granted", "authorization": {"name": "Djibouti visa on arrival / e-Visa"}},
 keep_dataset=L("Singapore;Benin;China;Egypt;Kenya;India;Libya;Morocco;Russia;Turkey"))

wiki("DZ", "Visa_policy_of_Algeria",
 "Citizens of Libya, Malaysia, Mali, Mauritania, Seychelles and Tunisia visit visa-free for 3 months; Hong Kong 14 days. Everyone else needs a visa from an Algerian consulate; travellers on an approved agency tour to the southern provinces can get a 30-day visa on arrival.",
 [{"passports": L("Libya;Malaysia;Mali;Mauritania;Seychelles;Tunisia"), "rule": free(90, "Up to 3 months")},
  {"passports": L("Hong Kong"), "rule": free(14)}],
 default=visa("Algeria visa", "Apply at an Algerian consulate",
              notes="On a tour organised by an approved travel agency that includes the southern provinces, a 30-day visa can be issued on arrival."))

wiki("ER", "Visa_policy_of_Eritrea",
 "Kenyan and Ugandan citizens need no visa. Citizens of other African Union countries can get a visa on arrival. Everyone else needs a visa from an Eritrean mission (or a pre-arranged visa confirmation from a sponsor in Eritrea).",
 [{"passports": L("Kenya;Uganda"), "rule": free(None, "No visa needed")},
  {"passports": minus(AU, "Kenya;Uganda;Eritrea"), "rule": {"status": "visa_on_arrival", "max_stay_days": None, "stay_rule": "As granted", "authorization": {"name": "Eritrea visa on arrival"}}}],
 default=visa("Eritrea visa", "Apply at an Eritrean mission, or get a pre-arranged visa confirmation through a sponsor in Eritrea"))

wiki("GQ", "Visa_policy_of_Equatorial_Guinea",
 "CEMAC neighbours enter with an ID card or biometric passport; Barbados needs no visa; Turkey and the UAE 90 days; Tunisia 30 days. Everyone else needs a visa (e-Visa), even for transit.",
 [{"passports": minus(CEMAC, "Equatorial Guinea") + L("Barbados"), "rule": free(None, "No visa needed")},
  {"passports": L("Turkey;United Arab Emirates"), "rule": free(90)},
  {"passports": L("Tunisia"), "rule": free(30)}],
 default=EVISA("Equatorial Guinea e-Visa", notes="A visa is needed for all purposes, including transit."))

wiki("GW", "Visa_policy_of_Guinea-Bissau",
 "ECOWAS citizens need no visa. Everyone else needs a visa, available on arrival at Bissau airport and four land borders, or in advance from a Guinea-Bissau mission.",
 [{"passports": L(ECOWAS), "rule": free(None, "No visa needed")}],
 default={"status": "visa_on_arrival", "max_stay_days": None, "stay_rule": "As granted",
          "authorization": {"name": "Guinea-Bissau visa on arrival", "where": "Osvaldo Vieira airport (Bissau) or the land borders at São Domingos, Bafatá, Pirada and Bruntuma"}})

wiki("LR", "Visa_policy_of_Liberia",
 "ECOWAS citizens visit visa-free for 90 days. Others apply for an electronic visa on arrival (e-VOA, a QR code by email, for arrival at Monrovia airport), unless there is a Liberian embassy in their country, in which case they apply there. Yellow fever vaccination is required.",
 [{"passports": L(ECOWAS), "rule": free(90)}],
 default={"status": "visa_on_arrival", "max_stay_days": None, "stay_rule": "As granted",
          "authorization": {"name": "Liberia e-VOA (electronic visa on arrival)", "processing": "About 3 days",
                            "notes": "If Liberia has an embassy in your country, apply there instead. Issued only at Monrovia international airport."}},
 conditions=["Yellow fever vaccination certificate"])

VOA = lambda name, days=None, stay=None, **kw: {"status": "visa_on_arrival", "max_stay_days": days, "stay_rule": stay or (f"Up to {days} days" if days else "As granted"),
                                                 "authorization": {"name": name, **kw}}

wiki("KM", "Visa_policy_of_the_Comoros", "Visitors of every nationality can get a visa on arrival.", [], default=VOA("Comoros visa on arrival"))

wiki("LY", "Visa_policy_of_Libya",
 "Algerian, Mauritanian and Tunisian citizens visit visa-free for 3 months and Malaysians for 30 days (landing at Mitiga or Misurata); some Egyptian and Turkish citizens by age and sex. Everyone else needs a tourist e-Visa (USD 63, 30 days) arranged through a sponsor, and tourists must travel with a tourist police escort. Several nationalities face admission restrictions.",
 [{"passports": L("Algeria;Mauritania;Tunisia"), "rule": free(90, "Up to 3 months")},
  {"passports": L("Malaysia"), "rule": free(30, notes="Land only at Tripoli Mitiga or Misurata; a security letter may be needed.")},
  {"passports": L("Egypt"), "rule": EVISA("Libya e-Visa (through a sponsor)", fee="USD 63") | {"notes": "Visa-free for 3 months for males under 18 or over 45 and all females."}},
  {"passports": L("Turkey"), "rule": EVISA("Libya e-Visa (through a sponsor)", fee="USD 63") | {"notes": "Visa-free for 3 months if under 16 or over 55."}}],
 default=EVISA("Libya e-Visa (through a sponsor)", fee="USD 63") | {"max_stay_days": 30, "stay_rule": "Up to 30 days (e-Visa valid 90 days)"})

wiki("MR", "Visa_policy_of_Mauritania",
 "Citizens of Algeria, Burkina Faso, Chad, Côte d'Ivoire, the Gambia, Libya, Mali, Niger, Senegal and Tunisia visit visa-free for 90 days. Everyone else must get an e-Visa before boarding (embassies no longer issue visas).",
 [{"passports": L("Algeria;Burkina Faso;Chad;Ivory Coast;Gambia;Libya;Mali;Niger;Senegal;Tunisia"), "rule": free(90)}],
 default=EVISA("Mauritania e-Visa", notes="Apply before boarding; Mauritanian embassies no longer issue visas."))

wiki("NE", "Visa_policy_of_Niger",
 "ECOWAS citizens, Burkina Faso and Mali need no visa; Chad, Mauritania, Morocco and Tunisia 3 months; Hong Kong 14 days. Everyone else needs a visa from a Nigerien mission.",
 [{"passports": L(ECOWAS), "rule": free(None, "No visa needed")},
  {"passports": L("Chad;Mauritania;Morocco;Tunisia"), "rule": free(90, "Up to 3 months")},
  {"passports": L("Hong Kong"), "rule": free(14)}],
 default=visa("Niger visa", "Apply at a Nigerien diplomatic mission"), keep_dataset=L("United Arab Emirates"))

wiki("SD", "Visa_policy_of_Sudan",
 "Citizens of Egypt, Kuwait and the UAE need no visa, Yemen 30 days. Kenyans and Chinese, Eritrean, Malaysian, Qatari and Turkish citizens can get a visa on arrival (60 days). Everyone else needs a visa from a Sudanese mission. Passports must be valid 6 months.",
 [{"passports": L("Egypt;Kuwait;United Arab Emirates"), "rule": free(None, "No visa needed", conditions=[PASS6])},
  {"passports": L("Yemen"), "rule": free(30, conditions=[PASS6])},
  {"passports": L("Kenya"), "rule": VOA("Sudan visa on arrival")},
  {"passports": L("China;Eritrea;Malaysia;Qatar;Turkey"), "rule": VOA("Sudan visa on arrival", 60)}],
 default=visa("Sudan visa", "Apply at a Sudanese diplomatic mission", conditions=[PASS6]))

wiki("SL", "Visa_policy_of_Sierra_Leone",
 "ECOWAS citizens need no visa. Botswana, Eswatini, Kenya, Lesotho, Malawi, Mauritius and several Caribbean and Asian Commonwealth states get a free visa on arrival. Most other African Union citizens (USD 25) and the EU, UK, US, Canada, Australia, China, India and others (USD 80) get a one-month visa on arrival or online. Everyone else needs an e-Visa.",
 [{"passports": L(ECOWAS), "rule": free(None, "No visa needed")},
  {"passports": L("Barbados;Botswana;Eswatini;Fiji;Jamaica;Kenya;Lesotho;Malawi;Malaysia;Mauritius;Saint Kitts and Nevis;Singapore;Sri Lanka;Trinidad and Tobago"),
   "rule": VOA("Sierra Leone visa on arrival", 30, "1 month", fee="Free")},
  {"passports": minus(AU, ECOWAS + ";Djibouti;Equatorial Guinea;Ethiopia;Botswana;Eswatini;Kenya;Lesotho;Malawi;Mauritius"),
   "rule": VOA("Sierra Leone visa on arrival / e-Visa", 30, "1 month", fee="USD 25")},
  {"passports": L(EU27 + ";Antigua and Barbuda;Australia;Bahrain;Bangladesh;Belize;Bolivia;Brazil;Brunei;Cambodia;Canada;China;Dominica;Grenada;Guyana;Hong Kong;India;"
                  "Indonesia;Iran;Israel;Japan;Kiribati;Kuwait;Lebanon;Liechtenstein;Macao;Nauru;New Zealand;Norway;Oman;Pakistan;Papua New Guinea;Qatar;Russia;Samoa;"
                  "Saint Lucia;Saint Vincent and the Grenadines;Saudi Arabia;Solomon Islands;South Korea;Switzerland;Thailand;Timor-Leste;Tonga;Turkey;Tuvalu;"
                  "United Arab Emirates;United Kingdom;United States;Vanuatu;Vietnam"),
   "rule": VOA("Sierra Leone visa on arrival / e-Visa", 30, "1 month", fee="USD 80", where="Freetown airport, Jendema or Gbalamuya")}],
 default=EVISA("Sierra Leone e-Visa"))

wiki("SO", "Visa_policy_of_Somalia",
 "Malaysian and Rwandan citizens visit visa-free for 30 days; Algeria, Burundi, Comoros, Djibouti, Egypt, Ethiopia, Libya, Mauritania, Tanzania, Tunisia and Uganda can get a 30-day visa on arrival. Everyone else needs an approved eTAS before travel. (Somaliland has its own visa policy.)",
 [{"passports": L("Malaysia;Rwanda"), "rule": free(30, conditions=[PASS6])},
  {"passports": L("Algeria;Burundi;Comoros;Djibouti;Egypt;Ethiopia;Libya;Mauritania;Tanzania;Tunisia;Uganda"), "rule": VOA("Somalia visa on arrival", 30)}],
 default={"status": "evisa", "max_stay_days": None, "stay_rule": "As approved", "authorization": {"name": "Somalia eTAS (electronic visa and travel authorization)"},
          "conditions": [PASS6]})

wiki("SS", "Visa_policy_of_South_Sudan",
 "Citizens of Kenya, Tanzania and Uganda need no visa; Burundians and Rwandans can get a visa on arrival. Everyone else needs an e-Visa.",
 [{"passports": L("Kenya;Tanzania;Uganda"), "rule": free(None, "No visa needed")},
  {"passports": L("Burundi;Rwanda"), "rule": VOA("South Sudan visa on arrival")}],
 default=EVISA("South Sudan e-Visa"))

wiki("ST", "Visa_policy_of_São_Tomé_and_Príncipe",
 "Togolese citizens visit visa-free for 90 days; the EU, UK, US, Canada, Brazil, Japan, Russia, Turkey, the UAE and about 20 others for 15 days. Chinese citizens get a 15-day visa on arrival. Everyone else needs an e-Visa (about 7 working days), unless they hold a Schengen or US visa or residence permit (then 15 days visa-free).",
 [{"passports": L("Togo"), "rule": free(90)},
  {"passports": L(EU27 + ";Andorra;Angola;Brazil;Canada;Cape Verde;Equatorial Guinea;Gabon;Guinea-Bissau;Iceland;Japan;Kuwait;Liechtenstein;Monaco;Morocco;Mozambique;"
                  "Norway;Qatar;Russia;Rwanda;San Marino;South Korea;Switzerland;Timor-Leste;Turkey;United Arab Emirates;United Kingdom;United States;Vatican"), "rule": free(15)},
  {"passports": L("China"), "rule": VOA("São Tomé visa on arrival", 15)}],
 default=EVISA("São Tomé and Príncipe e-Visa", processing="About 7 working days") | {"notes": "Visa-free for 15 days if you hold a Schengen or US visa or residence permit."})

wiki("TD", "Visa_policy_of_Chad",
 "Citizens of about 20 countries (CEMAC and West African neighbours, Rwanda, the UAE and a few Caribbean and Pacific states) visit visa-free for 90 days. Everyone else needs an e-Visa or a visa from a Chadian mission.",
 [{"passports": L("Barbados;Benin;Burkina Faso;Cameroon;Central African Republic;Republic of the Congo;Ivory Coast;Dominica;Equatorial Guinea;Gabon;Mali;Micronesia;"
                  "Mauritania;Niger;Nigeria;Rwanda;Saint Vincent and the Grenadines;Senegal;Suriname;Togo;United Arab Emirates"), "rule": free(90)}],
 default=EVISA("Chad e-Visa"))

wiki("TN", "Visa_policy_of_Tunisia",
 "Canadian and German citizens visit visa-free for 4 months; most of the EU, the UK, US, Australia, China, Japan, Russia, Turkey, the Gulf states and about 70 others for 90 days; Bulgaria 2 months; Iran and Iraq 15 days in 180 (tourism). Citizens of India, Ukraine, Georgia and several Central Asian states are visa-free only on an organised tour with a hotel voucher. Everyone else needs a visa.",
 [{"passports": L("Canada;Germany"), "rule": free(120, "Up to 4 months")},
  {"passports": minus(EU27, "Bulgaria;Cyprus;Germany") + L("Algeria;Andorra;Angola;Antigua and Barbuda;Argentina;Australia;Bahrain;Barbados;Belarus;Bosnia and Herzegovina;"
        "Brazil;Brunei;Burkina Faso;Cape Verde;Chile;China;Costa Rica;Dominica;Equatorial Guinea;Fiji;Gabon;Gambia;Guinea;Guinea-Bissau;Hong Kong;Honduras;Iceland;"
        "Indonesia;Ivory Coast;Japan;Jordan;Kazakhstan;Kiribati;Kuwait;Libya;Liechtenstein;Malaysia;Maldives;Mali;Mauritania;Mauritius;Mexico;Moldova;Monaco;Montenegro;"
        "Morocco;Namibia;New Zealand;Niger;North Macedonia;Norway;Oman;Qatar;Russia;Saint Kitts and Nevis;Saint Lucia;San Marino;Saudi Arabia;Senegal;Seychelles;"
        "Singapore;Solomon Islands;South Africa;South Korea;Switzerland;Turkey;United Arab Emirates;United Kingdom;United States;Vatican"), "rule": free(90)},
  {"passports": L("Bulgaria"), "rule": free(60, "Up to 2 months")},
  {"passports": L("Iran;Iraq"), "rule": free(15, "Up to 15 days within any 180 days (tourism only)")},
  {"passports": L("Azerbaijan;Benin;Georgia;India;Kyrgyzstan;Tajikistan;Turkmenistan;Ukraine;Uzbekistan"),
   "rule": visa("Tunisia visa", "Apply at a Tunisian embassy or consulate", notes="Visa-free on an organised tour with a hotel voucher.")}],
 default=visa("Tunisia visa", "Apply at a Tunisian embassy or consulate"), keep_dataset=L("Cyprus"))

EUX = minus(EU27, "Ireland") + L(EFTA)  # Schengen-style 90/180 waivers with the Pacific states exclude Ireland
COFA = "Marshall Islands;Micronesia;Palau;United States"

wiki("FM", "Visa_policy_of_the_Federated_States_of_Micronesia",
 "Citizens of the US, Marshall Islands and Palau may stay a year; the EU (except Ireland) and EFTA 90 days within 180. Every other nationality may enter without a visa for 30 days, extendable to 60.",
 [{"passports": minus(COFA, "Micronesia"), "rule": free(365, "Up to 1 year")},
  {"passports": EUX, "rule": free(90, "Up to 90 days within any 180 days")}],
 default=free(30, "Up to 30 days, extendable to 60"))

wiki("KI", "Visa_policy_of_Kiribati",
 "Citizens of about 110 countries, including the EU, UK, US, Canada, Australia, New Zealand, China, India and Japan, visit visa-free for up to 1 month (at most 90 days a year). Others need a visa; Taiwanese passports are not accepted. Passports must be valid 6 months.",
 [{"passports": L(EU27 + ";Antigua and Barbuda;Argentina;Australia;Bahamas;Bangladesh;Barbados;Belize;Bolivia;Botswana;Brazil;Brunei;Cameroon;Canada;Chile;China;Colombia;"
                  "Costa Rica;Cuba;Dominica;Dominican Republic;Egypt;El Salvador;Eswatini;Fiji;Gabon;Gambia;Ghana;Grenada;Guatemala;Guyana;Haiti;Honduras;Hong Kong;Iceland;"
                  "India;Indonesia;Israel;Jamaica;Japan;Kenya;Lesotho;Liechtenstein;Macao;Malawi;Malaysia;Maldives;Marshall Islands;Mauritius;Mexico;Micronesia;Morocco;"
                  "Mozambique;Namibia;Nauru;New Zealand;Nigeria;Norway;Palau;Panama;Papua New Guinea;Paraguay;Peru;Philippines;Qatar;Russia;Rwanda;Saint Kitts and Nevis;"
                  "Saint Lucia;Saint Vincent and the Grenadines;Samoa;Saudi Arabia;Seychelles;Sierra Leone;Singapore;Solomon Islands;South Africa;South Korea;Sri Lanka;"
                  "Suriname;Switzerland;Tanzania;Thailand;Timor-Leste;Togo;Tonga;Trinidad and Tobago;Tuvalu;Uganda;Ukraine;United Arab Emirates;United Kingdom;"
                  "United States;Uruguay;Vanuatu;Venezuela;Zambia"), "rule": free(30, "Up to 1 month (no more than 90 days in 12 months)", conditions=[PASS6])},
  {"passports": L("Taiwan"), "rule": {"status": "no_admission", "max_stay_days": None, "stay_rule": "Taiwanese passports are not accepted"}}],
 default=visa("Kiribati visa", "Apply before travel", conditions=[PASS6]))

wiki("MH", "Visa_policy_of_the_Marshall_Islands",
 "Citizens of the US, Micronesia and Palau need no visa; Taiwan 90 days; the EU and UK 90 days within 180. About 80 other nationalities, including Australia, Canada, Japan, India and New Zealand, get a free 90-day visa on arrival. Others need a visa in advance. Passports must be valid 6 months.",
 [{"passports": minus(COFA, "Marshall Islands"), "rule": free(None, "No visa needed; no time limit")},
  {"passports": L("Taiwan"), "rule": free(90)},
  {"passports": L(EU27 + ";United Kingdom"), "rule": free(90, "Up to 90 days within any 180 days")},
  {"passports": L("Andorra;Algeria;Argentina;Australia;Azerbaijan;Barbados;Belize;Bosnia and Herzegovina;Brazil;Brunei;Cambodia;Canada;Cape Verde;Chile;Colombia;Costa Rica;"
                  "Cuba;Dominican Republic;Ecuador;Egypt;El Salvador;Eswatini;Fiji;Georgia;Guatemala;Honduras;Iceland;India;Indonesia;Israel;Japan;Kazakhstan;Kiribati;"
                  "Kosovo;Kuwait;Kyrgyzstan;Lebanon;Liechtenstein;Malaysia;Maldives;Mauritius;Mexico;Monaco;Mongolia;Morocco;Myanmar;Nauru;New Zealand;Nicaragua;"
                  "North Macedonia;Papua New Guinea;Paraguay;Peru;Philippines;Russia;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;Seychelles;"
                  "Singapore;Solomon Islands;South Africa;South Korea;Switzerland;Tajikistan;Thailand;Timor-Leste;Tonga;Turkey;Turkmenistan;Tuvalu;Ukraine;"
                  "United Arab Emirates;Uruguay;Vanuatu;Vatican;Vietnam"), "rule": VOA("Marshall Islands visa on arrival", 90, fee="Free")}],
 default=visa("Marshall Islands visa", "Apply before travel"))

wiki("NR", "Visa_policy_of_Nauru",
 "UAE citizens visit visa-free for 90 days, Israelis 90 days within 6 months and Russians 14 days (bilateral agreements). Everyone else needs a visitor's visa applied for by email to Nauru Immigration before travel (no visa on arrival); several Pacific states and China are exempt from the fee.",
 [{"passports": L("United Arab Emirates"), "rule": free(90)},
  {"passports": L("Israel"), "rule": free(90, "Up to 90 days within any 6 months")},
  {"passports": L("Russia"), "rule": free(14)}],
 default=visa("Nauru visitor's visa", "Apply by email to Nauru Immigration before travel; no visa on arrival"),
 conditions=["Passport valid at least 3 months"])

wiki("PG", "Visa_policy_of_Papua_New_Guinea",
 "Citizens of the EU, UK, US, Canada, Japan, New Zealand, Singapore and about 40 others can get a 60-day Easy Visitor Permit online (USD 50); Australia, India, Russia, South Africa and others a 30-day one. Many Pacific states, the UK, Canada, Japan and others can also get a visa on arrival at Port Moresby. Everyone else applies for an e-Visa.",
 [{"passports": L(EU27 + ";Andorra;Argentina;Brazil;Brunei;Canada;Chile;Ecuador;Fiji;Hong Kong;Iceland;Indonesia;Israel;Japan;Kiribati;Liechtenstein;Macao;Malaysia;Maldives;"
                  "Marshall Islands;Mexico;Micronesia;Monaco;Nauru;New Zealand;Norway;Palau;Peru;Philippines;Samoa;San Marino;Singapore;Solomon Islands;South Korea;"
                  "Switzerland;Taiwan;Thailand;Tonga;Tuvalu;United Kingdom;United States;Uruguay;Vanuatu;Vatican"),
   "rule": {"status": "evisa", "max_stay_days": 60, "stay_rule": "Up to 60 days (Easy Visitor Permit, not extendable)",
            "authorization": {"name": "PNG Easy Visitor Permit", "fee": "USD 50"}}},
  {"passports": L("Antigua and Barbuda;Australia;Bahamas;Barbados;Belize;Botswana;Dominica;Grenada;Guyana;India;Jamaica;Kenya;Lesotho;Mauritius;Namibia;Russia;Rwanda;"
                  "Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Seychelles;South Africa;Trinidad and Tobago;Vietnam;Zambia"),
   "rule": {"status": "evisa", "max_stay_days": 30, "stay_rule": "Up to 30 days (Easy Visitor Permit, not extendable)",
            "authorization": {"name": "PNG Easy Visitor Permit", "fee": "USD 50"}}}],
 default=EVISA("Papua New Guinea e-Visa"), conditions=[PASS6])

wiki("PW", "Visa_policy_of_Palau",
 "Citizens of the US, Marshall Islands and Micronesia may stay a year; Taiwan 90 days; the EU (except Ireland), EFTA and Israel 90 days within 180; Russia and Seychelles 30 days. Everyone else (except Bangladesh and Myanmar) can get a 30-day visa on arrival with proof of funds. All visitors sign the Palau Pledge on arrival.",
 [{"passports": minus(COFA, "Palau"), "rule": free(365, "Up to 1 year")},
  {"passports": L("Taiwan"), "rule": free(90)},
  {"passports": EUX + L("Israel"), "rule": free(90, "Up to 90 days within any 180 days")},
  {"passports": L("Russia;Seychelles"), "rule": free(30)},
  {"passports": L("Bangladesh;Myanmar"), "rule": visa("Palau visa", "Apply in advance")}],
 default=VOA("Palau visa on arrival", 30, "30 days, extendable twice for a fee") | {"conditions": ["Proof of funds (about USD 200 per week)"]},
 forms_all=[{"name": "Palau Pledge", "notes": "Signed in front of the immigration officer on arrival."}])

wiki("SB", "Visa_policy_of_the_Solomon_Islands",
 "UAE citizens visit visa-free for 90 days; the EU (except Ireland), EFTA and Israel 90 days within 180; China and Hong Kong 30 days. Citizens of Australia, Canada, Ireland, Japan, New Zealand, the UK, most Pacific and Caribbean states and others get a free 30-day visitor permit on arrival (90 days a year). Everyone else needs an e-Visa.",
 [{"passports": L("United Arab Emirates"), "rule": free(90)},
  {"passports": EUX + L("Israel"), "rule": free(90, "Up to 90 days within any 180 days")},
  {"passports": L("China;Hong Kong"), "rule": free(30)},
  {"passports": L("Andorra;Antigua and Barbuda;Argentina;Australia;Bahamas;Barbados;Belize;Brazil;Brunei;Canada;Dominica;Dominican Republic;Fiji;Grenada;Ireland;Japan;"
                  "Kiribati;Kuwait;Malaysia;Maldives;Marshall Islands;Micronesia;Monaco;Nauru;New Zealand;Palau;Papua New Guinea;Saint Kitts and Nevis;Saint Lucia;"
                  "Saint Vincent and the Grenadines;Samoa;San Marino;Singapore;South Korea;Thailand;Tonga;Trinidad and Tobago;Tuvalu;United Kingdom"),
   "rule": VOA("Solomon Islands visitor permit on arrival", 30, "30 days (no more than 90 days in 12 months)", fee="Free")}],
 default=EVISA("Solomon Islands e-Visa"), keep_dataset=L("United States"), conditions=[PASS6])

wiki("TO", "Visa_policy_of_Tonga",
 "The EU (except Ireland), EFTA and Israel visit visa-free for 90 days within 180; the UAE 60 days; China 30 days. Many others can get a free visa on arrival; the rest apply to the Principal Immigration Officer in Nuku'alofa.",
 [{"passports": EUX + L("Israel"), "rule": free(90, "Up to 90 days within any 180 days", conditions=[PASS6])},
  {"passports": L("United Arab Emirates"), "rule": free(60, conditions=[PASS6])},
  {"passports": L("China"), "rule": free(30, conditions=[PASS6])}])

wiki("TV", "Visa_policy_of_Tuvalu",
 "Taiwan visits visa-free for 90 days, and the EU (except Ireland), EFTA and Serbia for 90 days within 180. Everyone else gets a visa on arrival (free for many nationalities).",
 [{"passports": L("Taiwan"), "rule": free(90)},
  {"passports": EUX + L("Serbia"), "rule": free(90, "Up to 90 days within any 180 days")}],
 default=VOA("Tuvalu visa on arrival"), conditions=[PASS6])

wiki("WS", "Visa_policy_of_Samoa",
 "Israel visits visa-free for 90 days; the EU (except Ireland) and EFTA 90 days within 180; Russia and Hong Kong 60 days; China and Macao 30 days. Every other nationality gets a free visitor's permit on arrival. Visitors need a passport valid 6 months, a return or onward ticket and a bank statement.",
 [{"passports": L("Israel"), "rule": free(90)},
  {"passports": EUX, "rule": free(90, "Up to 90 days within any 180 days")},
  {"passports": L("Russia;Hong Kong"), "rule": free(60)},
  {"passports": L("China;Macao"), "rule": free(30)}],
 default=VOA("Samoa visitor's permit on arrival", fee="Free"),
 conditions=[PASS6, "Return or onward ticket", "Copy of a bank statement"])

wiki("AF", "Visa_policy_of_Afghanistan",
 "Most nationalities can get a single-entry tourist e-Visa (since March 2026; up to 30 days, arrival via Kabul airport only). Citizens of Iran, Israel, Pakistan, Kazakhstan, Tajikistan, Turkmenistan and Uzbekistan are ineligible and need a visa from an Afghan mission; residents of several other countries are also ineligible.",
 [{"passports": L("Iran;Pakistan;Kazakhstan;Tajikistan;Turkmenistan;Uzbekistan"), "rule": visa("Afghanistan visa", "Apply at an Afghan diplomatic mission (not eligible for the e-Visa)")},
  {"passports": L("Israel"), "rule": {"status": "no_admission", "max_stay_days": None, "stay_rule": "Admission refused"}}],
 default={"status": "evisa", "max_stay_days": 30, "stay_rule": "Up to 30 days (single entry; e-Visa valid 90 days from issue)",
          "authorization": {"name": "Afghanistan tourist e-Visa", "where": "Online; arrival through Kabul International Airport only"},
          "notes": "Residents of some countries (including China, India, Russia, Turkey and Saudi Arabia) can't use the e-Visa regardless of citizenship."})

wiki("IQ", "Visa_policy_of_Iraq",
 "Citizens of Iran, Lebanon and Malaysia visit visa-free for 30 days (Turkey only under 15 or over 50). Everyone else applies for an Iraqi e-Visa, which is also valid for the Kurdistan Region (which has its own e-Visa and visa on arrival for many Western nationalities).",
 [{"passports": L("Iran;Lebanon;Malaysia"), "rule": free(30)},
  {"passports": L("Turkey"), "rule": EVISA("Iraq e-Visa") | {"notes": "Visa-free for 30 days if under 15 or over 50."}}],
 default=EVISA("Iraq e-Visa", notes="Also valid for the Kurdistan Region."))

wiki("IR", "Visa_policy_of_Iran",
 "Turkey visits visa-free for 90 days; Armenia, Oman and Syria 90 in 6 months; Georgia 45; Iraq 30; China, Hong Kong and Macao 21; Egypt 20; the Gulf states (except Oman), Japan, Brazil, Indonesia, Mexico, Singapore and about 20 others 15 days in 6 months; Azerbaijan, Kazakhstan, Malaysia and Russia 14 days. Most others need an e-Visa; US, UK, Canadian, Colombian, Afghan, Bangladeshi, Jordanian, Pakistani and Somali citizens must apply at an embassy (Americans, Britons and Canadians only on a guided tour).",
 [{"passports": L("Turkey"), "rule": free(90)},
  {"passports": L("Armenia;Oman;Syria"), "rule": free(90, "Up to 90 days within any 6 months")},
  {"passports": L("Georgia"), "rule": free(45)},
  {"passports": L("Iraq"), "rule": free(30)},
  {"passports": L("Tajikistan"), "rule": free(30, "Up to 30 days within any 90 days")},
  {"passports": L("China;Hong Kong;Macao"), "rule": free(21)},
  {"passports": L("Egypt"), "rule": free(20)},
  {"passports": L("Venezuela"), "rule": free(15)},
  {"passports": L("Bahrain;Kuwait;Qatar;Saudi Arabia;United Arab Emirates;Belarus;Bosnia and Herzegovina;Brazil;Brunei;Cambodia;Croatia;Cuba;Indonesia;Japan;Kyrgyzstan;"
                  "Mauritania;Mauritius;Mexico;Peru;Serbia;Seychelles;Singapore;Tanzania;Tunisia;Uzbekistan;Vietnam;Zimbabwe"), "rule": free(15, "Up to 15 days within any 6 months")},
  {"passports": L("Azerbaijan;Kazakhstan;Malaysia;Russia"), "rule": free(14)},
  {"passports": L("Afghanistan;Bangladesh;Colombia;Jordan;Pakistan;Somalia"), "rule": visa("Iran visa", "Apply in advance at an Iranian embassy or consulate (not eligible for the e-Visa)")},
  {"passports": L("Canada;United Kingdom;United States"), "rule": visa("Iran visa", "Apply in advance at an Iranian mission; tourists must travel on a guided tour (about 8 weeks)")}],
 default=EVISA("Iran e-Visa", notes="Passport must be valid 6 months beyond the stay."), keep_dataset=L("Lebanon;India"))

wiki("KP", "Visa_policy_of_North_Korea",
 "Every visitor needs a visa from a North Korean mission arranged in advance; tourism requires prior authorization through a registered travel agency. Chinese tour groups may visit Tongrim County or Sinuiju briefly without a visa.",
 [], default=visa("North Korea visa", "Arranged in advance through a registered travel agency and a North Korean mission"))

wiki("TM", "Visa_policy_of_Turkmenistan",
 "Every visitor needs a visa. Since 1 October 2026 tourist, business and humanitarian e-Visas are available only through an event organiser or licensed tour agency acting as sponsor; independent travel isn't allowed, and some areas need a special permit.",
 [], default=EVISA("Turkmenistan e-Visa (through a tour agency or event organiser)", processing="24 hours to 7 business days",
                   notes="Independent travel is not allowed; some regions need a special permit from the Ministry of Foreign Affairs."))

wiki("XK", "Visa_policy_of_Kosovo",
 "Citizens of the EU, UK, US, Canada, Australia, Japan, Turkey, the Gulf states and about 70 others visit visa-free for 90 days within 6 months. Others need a visa from a Kosovar mission, unless they hold a multiple-entry Schengen visa or residence permit (then 15 days visa-free).",
 [{"passports": L(EU27 + ";Albania;Andorra;Antigua and Barbuda;Argentina;Australia;Bahamas;Bahrain;Barbados;Bosnia and Herzegovina;Brazil;Brunei;Canada;Chile;Colombia;"
                  "Costa Rica;Dominica;El Salvador;Eswatini;Grenada;Guatemala;Guyana;Honduras;Hong Kong;Iceland;Israel;Japan;Jordan;Kiribati;Kuwait;Lesotho;Liechtenstein;"
                  "Macao;Malawi;Malaysia;Maldives;Marshall Islands;Mauritius;Mexico;Micronesia;Monaco;Montenegro;Nauru;New Zealand;Nicaragua;North Macedonia;Norway;Oman;"
                  "Palau;Panama;Papua New Guinea;Paraguay;Qatar;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Samoa;San Marino;Sao Tome and Principe;"
                  "Saudi Arabia;Serbia;Seychelles;Singapore;Solomon Islands;South Korea;Switzerland;Taiwan;Timor-Leste;Tonga;Trinidad and Tobago;Turkey;Tuvalu;Ukraine;"
                  "United Arab Emirates;United Kingdom;United States;Uruguay;Vanuatu;Vatican;Venezuela"), "rule": free(90, "Up to 90 days within any 6 months")}],
 default=visa("Kosovo visa", "Apply at a Kosovar diplomatic mission",
              notes="Visa-free for up to 15 days if you hold a multiple-entry Schengen visa or a Schengen residence permit."))

wiki("YE", "Visa_policy_of_Yemen",
 "Hong Kong passport holders visit visa-free for 30 days. Citizens of Algeria (1 month), Bahrain, Egypt, Jordan, Kuwait, Malaysia, Oman, Qatar, Saudi Arabia, Syria and the UAE can get a visa on arrival (3 months). Everyone else needs a visa from a Yemeni mission; several nationalities face admission restrictions.",
 [{"passports": L("Hong Kong"), "rule": free(30)},
  {"passports": L("Algeria"), "rule": VOA("Yemen visa on arrival", 30, "1 month")},
  {"passports": L("Bahrain;Egypt;Jordan;Kuwait;Malaysia;Oman;Qatar;Saudi Arabia;Syria;United Arab Emirates"), "rule": VOA("Yemen visa on arrival", 90, "Up to 3 months")}],
 default=visa("Yemen visa", "Apply at a Yemeni diplomatic mission"))


# ---------------- Bahrain (official: NPRA e-Visa site — "Countries Eligible to Get Visa on-Arrival" and "Countries Eligible to Get
# Visa Online", read 4 Dec 2026). Every country on both lists is marked "Conditions apply"; the conditions, stay and fee are shown only
# by the site's eligibility check (behind a captcha), so the rules say so. GCC citizens and nationalities on neither list (Iran,
# North Korea, Kosovo, ...) aren't covered by these pages and keep their unverified rows.
def FIXN(s):
    fix = {"Hong Kong, China": "Hong Kong", "Macao, China": "Macao", "Taiwan, China": "Taiwan", "Lichtenstein": "Liechtenstein",
           "Luxemburg": "Luxembourg", "UK": "United Kingdom", "US": "United States", "Myanmar (formerly Burma)": "Myanmar",
           "R.o. Macedonia": "North Macedonia", "Swaziland": "Eswatini", "Congo (Congo-Brazzaville)": "Republic of the Congo",
           "Palestine State": "Palestine", "Cabo Verde": "Cape Verde", "Timor Leste": "Timor-Leste", "Guinea Bissau": "Guinea-Bissau",
           "Cote d'Ivoire": "Ivory Coast", "Vatican City": "Vatican", "Democratic Republic of the Congo": "DR Congo"}
    return ";".join(fix.get(x.strip(), x.strip()) for x in s.split(";"))
BH_URL = "https://www.evisa.gov.bh/list-of-onarrival-visa-country.html"
BH_ONLINE_URL = "https://www.evisa.gov.bh/list-of-online-visa-country.html"
BH_ARR = L(FIXN("Denmark;Australia;Austria;Belgium;Brunei;Andorra;Canada;Finland;France;Germany;Greece;Hong Kong, China;Iceland;Ireland;Italy;Japan;Lichtenstein;Luxemburg;Malaysia;Monaco;Netherlands;New Zealand;Norway;Portugal;San Marino;Singapore;Spain;Sweden;Switzerland;UK;US;Vatican City;Russia;South Korea;Kazakhstan;China;Thailand;Macao, China;Cyprus;Poland;Croatia;Czech Republic;Latvia;Lithuania;Hungary;Bulgaria;Malta;Romania;Slovakia;Slovenia;Estonia;Venezuela;Uruguay;Suriname;Peru;Paraguay;Guyana;Ecuador;Colombia;Chile;Brazil;Bolivia;Argentina;Mexico;Georgia;Ukraine;India;Antigua and Barbuda;Azerbaijan;Bahamas;Barbados;Cameroon;Costa Rica;Ivory Coast;Cuba;Dominica;Dominican Republic;Egypt;Gabon;Ghana;Grenada;Haiti;Honduras;Indonesia;Israel;Jamaica;Jordan;Kenya;Mauritius;Montenegro;Morocco;Mozambique;Pakistan;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;Senegal;Serbia;Seychelles;South Africa;Taiwan, China;Trinidad and Tobago;Turkey;Afghanistan;Albania;Algeria;Angola;Armenia;Belize;Benin;Bhutan;Bosnia and Herzegovina;Botswana;Burkina Faso;Burundi;Cabo Verde;Cambodia;Central African Republic;Chad;Comoros;Congo (Congo-Brazzaville);Democratic Republic of the Congo;Djibouti;El Salvador;Equatorial Guinea;Eritrea;Ethiopia;Fiji;Gambia;Guatemala;Guinea;Guinea-Bissau;Kiribati;Kyrgyzstan;Laos;Lesotho;Liberia;Libya;Madagascar;Malawi;Maldives;Mali;Marshall Islands;Mauritania;Micronesia;Moldova;Mongolia;Myanmar (formerly Burma);Namibia;Nauru;Nepal;Nicaragua;Niger;Palau;Palestine State;Panama;Papua New Guinea;Philippines;R.o. Macedonia;Rwanda;Samoa;Sao Tome and Principe;Sierra Leone;Solomon Islands;Somalia;South Sudan;Sri Lanka;Sudan;Swaziland;Tajikistan;Tanzania;Timor-Leste;Togo;Tonga;Tunisia;Turkmenistan;Tuvalu;Uganda;Uzbekistan;Vanuatu;Vietnam;Zambia;Zimbabwe"))
BH_ONL = L(FIXN("Denmark;Australia;Austria;Belgium;Brunei;Andorra;Canada;Finland;France;Germany;Greece;Hong Kong, China;Iceland;Ireland;Italy;Japan;Lichtenstein;Luxemburg;Malaysia;Monaco;Netherlands;New Zealand;Norway;Portugal;San Marino;Singapore;Spain;Sweden;Switzerland;UK;US;Vatican City;Russia;South Korea;Turkey;Kazakhstan;China;Thailand;Macao, China;Cyprus;Poland;Croatia;Czech Republic;Latvia;Lithuania;Hungary;Bulgaria;Malta;Romania;Slovakia;Slovenia;Estonia;Venezuela;Uruguay;Suriname;Peru;Paraguay;Guyana;Ecuador;Colombia;Chile;Brazil;Bolivia;Argentina;Mexico;Cuba;Haiti;Dominican Republic;Jamaica;Trinidad and Tobago;Bahamas;Barbados;Saint Lucia;Grenada;Saint Vincent and the Grenadines;Antigua and Barbuda;Dominica;Saint Kitts and Nevis;Egypt;Morocco;Kenya;Ghana;Cote d'Ivoire;Cameroon;Gabon;Mozambique;Senegal;Mauritius;Seychelles;Taiwan, China;Jordan;Indonesia;South Africa;India;Pakistan;Azerbaijan;Georgia;Afghanistan;Albania;Algeria;Angola;Armenia;Bangladesh;Belarus;Belize;Benin;Bhutan;Bosnia and Herzegovina;Botswana;Burkina Faso;Burundi;Cabo Verde;Cambodia;Central African Republic;Chad;Comoros;Congo (Congo-Brazzaville);Costa Rica;Democratic Republic of the Congo;Djibouti;El Salvador;Equatorial Guinea;Eritrea;Ethiopia;Fiji;Gambia;Guatemala;Guinea;Guinea Bissau;Honduras;Iraq;Kiribati;Kyrgyzstan;Laos;Lebanon;Lesotho;Liberia;Libya;Madagascar;Malawi;Maldives;Mali;Marshall Islands;Mauritania;Micronesia;Moldova;Mongolia;Montenegro;Myanmar (formerly Burma);Namibia;Nauru;Nepal;Nicaragua;Niger;Nigeria;Palau;Palestine State;Panama;Papua New Guinea;Philippines;R.o. Macedonia;Rwanda;Samoa;Sao Tome and Principe;Serbia;Sierra Leone;Solomon Islands;Somalia;South Sudan;Sri Lanka;Sudan;Swaziland;Syria;Tajikistan;Tanzania;Timor Leste;Togo;Tonga;Tunisia;Turkmenistan;Tuvalu;Uganda;Ukraine;Uzbekistan;Vanuatu;Vietnam;Yemen;Zambia;Zimbabwe;Israel"))
BH_EVISA = {"name": "Bahrain e-Visa", "url": "https://www.evisa.gov.bh/", "processing": "About 3–5 working days"}
BH_CHECK = "Conditions apply: check your eligibility, the stay and the fee on the Bahrain e-Visa site before travelling"
save("BH", {
 "source_name": "Nationality, Passports & Residence Affairs (NPRA), Bahrain — e-Visa and visa-on-arrival eligibility lists",
 "source_url": BH_URL,
 "summary": "Most nationalities can get a visa on arrival or apply for an e-Visa online, but every nationality is subject to conditions that the e-Visa site's eligibility check shows. Some, including Bangladesh, Iraq, Lebanon, Nigeria, Syria and Yemen, can apply only online. GCC citizens and nationalities on neither list are not covered here.",
 "default": None,
 "groups": [
  {"passports": BH_ARR, "rule": {"status": "visa_on_arrival", "max_stay_days": None, "stay_rule": "As granted (depends on the visa type)",
     "authorization": {"name": "Bahrain visa on arrival (or e-Visa online)", "url": BH_URL}, "conditions": [BH_CHECK]}},
  {"passports": [p for p in BH_ONL if p not in BH_ARR], "rule": {"status": "evisa", "max_stay_days": None, "stay_rule": "As granted on the e-Visa",
     "authorization": BH_EVISA | {"url": BH_ONLINE_URL}, "conditions": [BH_CHECK],
     "notes": "Not on the visa-on-arrival list: apply online before travelling."}},
 ]})

# ---------------- Angola (official, in part: Migration and Foreigners Service (SME) e-Visa site — "Isenção de Visto", read
# 4 Dec 2026). The home page names 18 visa-exempt countries; its "full list" page was an empty placeholder, so only those 18 are
# covered and every other nationality keeps its dataset row.
save("AO", {
 "source_name": "Migration and Foreigners Service (SME), Angola — eVISA, visa waiver",
 "source_url": "https://evisa.ao/",
 "summary": "Citizens of South Africa, Botswana, Mauritius, Namibia, Mozambique, Portugal, France, Germany, the UK, Italy, Brazil, the US, Canada, Argentina, China, Japan, India and Australia, among others, need no visa for tourism: up to 30 days per entry and 90 days a year. Other nationalities are not covered here; the e-Visa is processed in 72 hours.",
 "default": None,
 "groups": [{"passports": L("South Africa;Botswana;Mauritius;Namibia;Mozambique;Portugal;France;Germany;United Kingdom;Italy;Brazil;United States;Canada;Argentina;China;Japan;India;Australia"),
             "rule": free(30, "Up to 30 days per entry, 90 days a year (tourism)",
                          conditions=["Passport valid at least 6 months with blank pages", "Yellow fever vaccination certificate", "Return ticket and accommodation booking", "Proof of funds"])}]})

# ---------------- Chad (official: e-Visa portal of the Direction de l'immigration — "Les pays exemptés de visa" and the notice of
# 11 May 2026 that every new visa goes through evisa.td, read 4 Dec 2026). Replaces the secondary rules above.
TD_URL = "https://www.evisa.td/articles/8/nouvelles-tarifications-des-visas-en-republique-du-tchad"
save("TD", {
 "source_name": "Directorate of Immigration and Emigration, Chad — e-Visa portal (exempt countries; new visa rules of 11 May 2026)",
 "source_url": TD_URL,
 "summary": "Citizens of 20 countries, mostly neighbours and West and Central African states (Benin, Burkina Faso, Cameroon, Congo, Côte d'Ivoire, Gabon, Equatorial Guinea, Mali, Mauritania, Niger, Nigeria, the Central African Republic, Rwanda, Senegal, Togo) plus Barbados, Dominica, Micronesia, Saint Vincent and the Grenadines and Suriname, need no visa. Everyone else applies for an e-Visa at evisa.td; since 21 May 2026 visas issued outside the platform are not valid for entry.",
 "default": {"status": "evisa", "max_stay_days": None, "stay_rule": "As granted on the e-Visa",
             "authorization": {"name": "Chad e-Visa", "url": "https://www.evisa.td/"}},
 "groups": [{"passports": L("Barbados;Benin;Burkina Faso;Cameroon;Republic of the Congo;Ivory Coast;Dominica;Gabon;Equatorial Guinea;Mali;Mauritania;Micronesia;"
                            "Niger;Nigeria;Central African Republic;Rwanda;Saint Vincent and the Grenadines;Senegal;Suriname;Togo"),
             "rule": free(None, "No visa needed")}]})

# ---------------- Somalia (official: Immigration and Citizenship Agency — "Somalia launches electronic visa (E-Visa / ETAS)
# system", 1 Sep 2025, read 4 Dec 2026). The ETAS portal (etas.gov.so) refused automated reads, so fees and stays aren't given.
save("SO", {
 "source_name": "Immigration and Citizenship Agency, Somalia — e-Visa / ETAS (from 1 Sep 2025)",
 "source_url": "https://www.immigration.gov.so/news/somalia-launches-e-visa-etas-system",
 "summary": "Since 1 September 2025 all foreign nationals must apply online for their entry authorisation (e-Visa / ETAS) at etas.gov.so before travelling, and show the approval on arrival. Passports must be valid at least 6 months.",
 "default": {"status": "evisa", "max_stay_days": None, "stay_rule": "As granted on the authorisation",
             "authorization": {"name": "Somalia e-Visa / ETAS", "url": "https://etas.gov.so/", "notes": "Apply only on the official portal; keep a copy of the approval for arrival."},
             "conditions": ["Passport valid at least 6 months"]},
 "groups": []})

# ---------------- Liberia (official: Liberia Immigration Service — Visa on Arrival portal, read 4 Dec 2026; the ECOWAS exemption is
# from the Embassy of Liberia in Washington's visa page). The visa on arrival is for travellers from countries without a Liberian
# embassy; where there is one, the visa is applied for at the embassy.
LR_VOA = "https://visaonarrival.lis.gov.lr/"
save("LR", {
 "source_name": "Liberia Immigration Service — Visa on Arrival",
 "source_url": LR_VOA,
 "summary": "ECOWAS citizens need no visa. Everyone else needs a visa: from a Liberian embassy if there is one in their country, otherwise a visa on arrival pre-approved online (USD 102.50, 30 or 90 days, Roberts International Airport only).",
 "default": {"status": "visa_required", "stay_rule": "As granted (on arrival: 30 or 90 days, set by the officer)",
             "authorization": {"name": "Liberia visa", "where": "Apply at a Liberian embassy; if there is none in your country, apply online for a visa on arrival",
                               "url": LR_VOA, "fee": "Visa on arrival USD 102.50 (non-refundable)",
                               "documents": ["Passport valid at least 6 months", "Passport scan", "Portrait photo"],
                               "notes": "Apply 7 days to 3 months before the flight; the approval is valid for entry within 3 months, at Roberts International Airport only."}},
 "groups": [{"passports": L(ECOWAS), "rule": free(None, "No visa needed (ECOWAS passport)", source_url="https://www.liberianembassyus.org/page/visa")}]})

# ---------------- Vanuatu (official: Department of Immigration & Passport Services — countries that do / don't need a visitor visa,
# read 4 Dec 2026). Bahrain, Monaco, Rwanda and Turkey are on both lists and keep their dataset rows.
VU_BOTH = L("Bahrain;Monaco;Rwanda;Turkey")
save("VU", {
 "source_name": "Department of Immigration & Passport Services, Vanuatu — visa-exempt countries and visitor visa",
 "source_url": "https://immigration.gov.vu/visa-exempted-countries/",
 "summary": "Citizens of about 120 countries, including the EU states listed, the UK, US, Canada, Australia, New Zealand, China, India, Japan, Russia and most Pacific, Gulf and Commonwealth states, need no visitor visa and are granted entry at the border. About 80 others, including most of Central and South America, Indonesia, Vietnam, Egypt and much of Africa and Central Asia, must get a visitor visa (VUV 7,420, up to 30 days) before travelling.",
 "default": None,
 "groups": [
  {"passports": [x for x in L("Argentina;Antigua and Barbuda;Bahamas;Barbados;Belize;Brazil;Canada;Chile;Cuba;Dominica;Grenada;Guyana;Jamaica;Mauritius;Mexico;Peru;"
                  "Saint Kitts and Nevis;Saint Lucia;Trinidad and Tobago;Uruguay;Saint Vincent and the Grenadines;United States;Cyprus;Malta;United Kingdom;Andorra;"
                  "Austria;Belgium;Denmark;Finland;France;Germany;Greece;Ireland;Italy;Liechtenstein;Luxembourg;Netherlands;Norway;Portugal;Romania;Spain;Sweden;"
                  "Switzerland;Vatican;Bangladesh;Brunei;China;India;Israel;Japan;Kuwait;Malaysia;Maldives;Oman;Pakistan;Philippines;Qatar;Saudi Arabia;Seychelles;"
                  "Singapore;South Korea;Sri Lanka;Taiwan;Thailand;Tunisia;United Arab Emirates;Hong Kong;Australia;Fiji;Micronesia;Kiribati;Marshall Islands;Nauru;"
                  "New Zealand;Palau;Papua New Guinea;Samoa;Solomon Islands;Tonga;Tuvalu;Azerbaijan;Belarus;Botswana;Bulgaria;Croatia;Czech Republic;Estonia;Ghana;"
                  "Hungary;Kenya;Latvia;Lesotho;Lithuania;Malawi;Namibia;Morocco;Nigeria;Poland;Russia;San Marino;Serbia;Sierra Leone;Slovakia;Slovenia;"
                  "South Africa;Eswatini;Tanzania;Gambia;Uganda;Ukraine;Zambia;Zimbabwe") if x not in VU_BOTH],
   "rule": free(None, "No visitor visa needed; entry granted at the border", conditions=["Passport valid at least 6 months beyond the stay", "Onward or return ticket"])},
  {"passports": [x for x in L("Bolivia;Colombia;Comoros;Costa Rica;Dominican Republic;Ecuador;El Salvador;Guinea-Bissau;Guatemala;Haiti;Honduras;Mauritania;Nicaragua;"
                  "Panama;Paraguay;Sao Tome and Principe;Suriname;Venezuela;Timor-Leste;Afghanistan;Algeria;Bhutan;Cambodia;Egypt;Indonesia;Iraq;Iran;Jordan;Laos;"
                  "Lebanon;Libya;Madagascar;Myanmar;Nepal;North Korea;Syria;Vietnam;Yemen;Albania;Angola;Armenia;Benin;Bosnia and Herzegovina;Burkina Faso;"
                  "Burundi;Cameroon;Cape Verde;Central African Republic;Chad;Republic of the Congo;DR Congo;Ivory Coast;Djibouti;Equatorial Guinea;Eritrea;Ethiopia;"
                  "Gabon;Georgia;Guinea;Iceland;Kazakhstan;Kosovo;Liberia;Mali;Montenegro;Mozambique;Niger;Senegal;Somalia;South Sudan;Sudan;Tajikistan;Togo;"
                  "Turkmenistan;Uzbekistan") if x not in VU_BOTH],
   "rule": {"status": "visa_required", "max_stay_days": 30, "stay_rule": "Up to 30 days on a visitor visa",
            "authorization": {"name": "Vanuatu visitor visa", "url": "https://immigration.gov.vu/visitor-visa/", "fee": "VUV 7,420",
                              "where": "Apply and be approved before travelling, from outside Vanuatu",
                              "documents": ["Return or onward ticket within 30 days", "Funds of at least VUV 40,000 a month (or support evidence)"]}}},
 ]})

# ---------------- Samoa (official: Ministry of Foreign Affairs and Trade — "Entry requirements into Samoa" and visa waiver agreements,
# read 4 Dec 2026).
WS_COND = ["Passport valid at least 6 months on entry", "Return or onward ticket", "Copy of a bank statement"]
save("WS", {
 "source_name": "Ministry of Foreign Affairs and Trade, Samoa — entry requirements and visa waiver agreements",
 "source_url": "https://www.mfat.gov.ws/visas/",
 "summary": "Visitors of every nationality need no entry permit or visa for stays under 60 days, with a passport valid 6 months, a return or onward ticket and a bank statement. EU citizens may stay up to 90 days in any 180 under the EU–Samoa agreement. Longer stays need a permit from a Samoan mission before travelling.",
 "default": free(60, "Under 60 days", conditions=WS_COND, source_url="https://www.mfat.gov.ws/wp-content/uploads/2013/10/Entry-requirements-into-Samoa.pdf"),
 "groups": [{"passports": L(EU27), "rule": free(90, "Up to 90 days in any 180 (EU–Samoa visa waiver)", conditions=WS_COND,
                                                source_url="https://www.mfat.gov.ws/wp-content/uploads/2013/10/List-of-Visa-waiver-Agreements.pdf")}]})

# ---------------- Kiribati (official: Immigration Entry and Visa Exemption Order 2023, in force 1 Sep 2023, published by the
# Ministry of Foreign Affairs & Immigration, read 4 Dec 2026). Visa fees from the Tourism Authority of Kiribati (kiribatitourism.gov.ki).
save("KI", {
 "source_name": "Ministry of Foreign Affairs & Immigration, Kiribati — Immigration Entry and Visa Exemption Order 2023",
 "source_url": "https://www.mfa.gov.ki/wp-content/uploads/2023/09/VISA-EXEMPTION-ORDER-2023-1.pdf",
 "summary": "Citizens of about 120 countries and regions, including the EU states listed, the UK, US, Canada, Australia, New Zealand, China, Japan, India, Russia and all Pacific neighbours, need no visa for up to 90 days in any 12 months. Everyone else needs a visitor visa (AUD 40 single entry, AUD 80 multiple).",
 "default": {"status": "visa_required", "stay_rule": "As granted on the visa",
             "authorization": {"name": "Kiribati visitor visa", "url": "https://www.mfa.gov.ki/visa/", "fee": "AUD 40 single entry; AUD 80 multiple entry"}},
 "groups": [{"passports": L("Bangladesh;Brunei;China;Timor-Leste;Hong Kong;India;Indonesia;Israel;Japan;Macao;Malaysia;Maldives;Philippines;Qatar;Saudi Arabia;Singapore;"
                            "South Korea;Sri Lanka;Thailand;United Arab Emirates;Botswana;Cameroon;Egypt;Gabon;Gambia;Ghana;Kenya;Eswatini;Lesotho;Malawi;Mauritius;"
                            "Morocco;Mozambique;Namibia;Nigeria;Rwanda;Seychelles;Sierra Leone;South Africa;Togo;Uganda;Tanzania;Zambia;Austria;Belgium;Bulgaria;"
                            "Croatia;Cyprus;Czech Republic;Denmark;Estonia;Finland;France;Germany;Greece;Hungary;Iceland;Ireland;Italy;Liechtenstein;Luxembourg;"
                            "Netherlands;Norway;Poland;Portugal;Romania;Russia;Slovakia;Slovenia;Spain;Sweden;Switzerland;Ukraine;United Kingdom;Antigua and Barbuda;"
                            "Argentina;Bahamas;Barbados;Belize;Bolivia;Brazil;Canada;Chile;Colombia;Costa Rica;Cuba;Dominican Republic;Dominica;El Salvador;Grenada;"
                            "Guatemala;Guyana;Haiti;Honduras;Jamaica;Mexico;Panama;Paraguay;Peru;Saint Kitts and Nevis;Saint Lucia;Saint Vincent and the Grenadines;"
                            "Suriname;Trinidad and Tobago;United States;Uruguay;Venezuela;Australia;Fiji;Marshall Islands;Micronesia;Nauru;New Zealand;Palau;"
                            "Papua New Guinea;Solomon Islands;Samoa;Tonga;Tuvalu;Vanuatu"),
             "rule": free(90, "Up to 90 days in any 12 months", conditions=["Passport valid at least 6 months on the day of departure from Kiribati"])}]})

# ---------------- Afghanistan (official: Ministry of Foreign Affairs — consular affairs, tourist visa, read 4 Dec 2026).
save("AF", {
 "source_name": "Ministry of Foreign Affairs, Afghanistan — consular affairs: tourist visa",
 "source_url": "https://mfa.gov.af/en/tourist-visa",
 "summary": "Visitors need a tourist visa, issued on the purpose of travel with a valid passport and a hotel booking: USD 80, valid 3 months for a stay of one month.",
 "default": {"status": "visa_required", "max_stay_days": 30, "stay_rule": "One month (visa valid 3 months)",
             "authorization": {"name": "Afghanistan tourist visa", "fee": "USD 80", "where": "Apply at an Afghan mission", "documents": ["Valid passport", "Hotel booking confirmation"]}},
 "groups": []})

# ---------------- Solomon Islands (official, in part: Immigration Division — visa categories, read 4 Dec 2026). Only China and the EU,
# listed as "exempted visa, single entry, 90 days", are covered; everyone else keeps their unverified row.
save("SB", {
 "source_name": "Immigration Division, Solomon Islands — visa categories",
 "source_url": "https://immigration.gov.sb/visas/",
 "summary": "Citizens of China and the EU states get an exempted visa: single entry, 90 days, not extendable, no work rights. Other nationalities are not covered here.",
 "default": None,
 "groups": [{"passports": L("China;" + EU27), "rule": free(90, "Single entry, up to 90 days (not extendable, no work)")}]})

# ---------------- Andorra (official: Andorra Turisme, the national tourism agency — "Passports, visas and customs", read 4 Dec 2026).
# Andorra issues no visas and isn't in Schengen, but can only be reached through Spain or France, so the Schengen visa rules apply;
# a visa, where needed, must allow at least two entries (leaving Andorra re-enters Schengen). Passports are sorted by the verified
# Schengen rules (Regulation (EU) 2018/1806) as built for France.
def _schengen_groups():
    import sqlite3
    con = sqlite3.connect(os.path.join(os.path.dirname(os.path.dirname(OUT)), "wayfar-visa.sqlite"))
    rows = con.execute("SELECT passport, status FROM visa_rules WHERE destination='FR' AND verified=1").fetchall()
    con.close()
    by = {}
    for p, st in rows:
        by.setdefault(st, []).append(p)
    return by
_SG = _schengen_groups()
AD_URL = "https://visitandorra.com/en/visitor-information/passports-visas-and-customs/"
save("AD", {
 "source_name": "Andorra Turisme — passports, visas and customs (Schengen rules apply via Spain or France)",
 "source_url": AD_URL,
 "summary": "Andorra issues no visas of its own, but it can only be reached through Spain or France, so the Schengen rules apply. EU citizens need only an ID card or passport; nationals who need a Schengen visa must hold one valid for at least two entries, because entering Andorra means leaving the Schengen area.",
 "default": None,
 "groups": [
  {"passports": sorted(_SG.get("free_movement", [])), "rule": free(None, "No visa needed (passport or national ID card)")},
  {"passports": sorted(_SG.get("visa_free", [])), "rule": free(None, "No visa needed (valid passport); Schengen short-stay limits apply on the way through Spain or France")},
  {"passports": sorted(_SG.get("visa_required", [])), "rule": {"status": "visa_required", "stay_rule": "As granted on the Schengen visa",
     "authorization": {"name": "Schengen visa (at least two entries)", "where": "Apply to the consulate of Spain or France, the countries you enter Andorra through"},
     "notes": "The visa must allow at least two entries: leaving Andorra means entering the Schengen area again."}},
 ]})

# ---------------- Ethiopia (official: Immigration and Citizenship Service e-Visa — "Tourist visa on arrival" country list and visa
# exemptions, read 4 Dec 2026). Kenya and Djibouti are on the arrival list too but are exempt.
ET_URL = "https://www.evisa.gov.et/information/touristOnArrivalVisa"
ET_EVISA = {"name": "Ethiopia e-Visa (tourist, single entry)", "url": "https://www.evisa.gov.et/", "notes": "Fees are non-refundable; the visa is valid from the intended arrival date."}
save("ET", {
 "source_name": "Immigration and Citizenship Service, Ethiopia — e-Visa: tourist visa on arrival and exemptions",
 "source_url": ET_URL,
 "summary": "Citizens of Kenya and Djibouti need no visa. Citizens of about 115 countries, including the EU, UK, US, Canada, Australia, China, India, Japan, Russia, Turkey, the Gulf states and most of Africa, can get a tourist visa on arrival at Addis Ababa Bole International Airport, or apply for the e-Visa online. Everyone else applies for the e-Visa before travelling. Passports must be valid at least 6 months.",
 "default": {"status": "evisa", "max_stay_days": None, "stay_rule": "As granted on the e-Visa", "authorization": ET_EVISA,
             "conditions": ["Passport valid at least 6 months after arrival"]},
 "groups": [
  {"passports": L("Kenya;Djibouti"), "rule": free(None, "No visa needed (valid passport)")},
  {"passports": [x for x in L("Algeria;Angola;Argentina;Austria;Australia;Bahrain;Belarus;Belgium;Benin;Bosnia and Herzegovina;Botswana;Brazil;Bulgaria;Burkina Faso;"
                  "Burundi;Cameroon;Canada;Cape Verde;Central African Republic;Chad;China;Comoros;Ivory Coast;Croatia;Cyprus;Czech Republic;DR Congo;Denmark;"
                  "Equatorial Guinea;Estonia;Finland;France;Gabon;Georgia;Germany;Ghana;Greece;Guinea;Guinea-Bissau;Hong Kong;Hungary;Iceland;India;Indonesia;"
                  "Ireland;Israel;Italy;Japan;Jordan;Kosovo;Kuwait;Latvia;Lebanon;Lesotho;Liberia;Liechtenstein;Lithuania;Luxembourg;Madagascar;Malawi;"
                  "Malaysia;Mali;Malta;Mauritania;Mauritius;Mexico;Monaco;Montenegro;Morocco;Mozambique;Namibia;New Zealand;Niger;North Korea;North Macedonia;"
                  "Norway;Oman;Philippines;Poland;Portugal;Qatar;Republic of the Congo;Romania;Russia;Rwanda;Sao Tome and Principe;Saudi Arabia;Senegal;Serbia;"
                  "Seychelles;Sierra Leone;Singapore;Slovakia;Slovenia;Somalia;South Africa;South Korea;South Sudan;Spain;Eswatini;Sweden;Switzerland;Taiwan;"
                  "Tanzania;Thailand;Gambia;Netherlands;Togo;Tunisia;Turkey;United Arab Emirates;Uganda;Ukraine;United Kingdom;United States;Zambia;Zimbabwe")],
   "rule": {"status": "visa_on_arrival", "max_stay_days": None, "stay_rule": "As granted on arrival",
            "authorization": {"name": "Ethiopia tourist visa on arrival", "where": "Addis Ababa Bole International Airport"},
            "conditions": ["Passport valid at least 6 months after arrival"], "notes": "The e-Visa can also be obtained online before travelling."}},
 ]})

# ---------------- Secondary sources for destinations with no official page at all
def _by_status(dest):
    import sqlite3
    con = sqlite3.connect(os.path.join(os.path.dirname(os.path.dirname(OUT)), "wayfar-visa.sqlite"))
    rows = con.execute("SELECT passport, status, authorization FROM visa_rules WHERE destination=? AND verified=1", (dest,)).fetchall()
    con.close()
    by = {}
    for p, st, auth in rows:
        by.setdefault(st, []).append(p)
    return by, next((json.loads(a) for p, st, a in rows if st == "eta" and a), None)

# Syria (secondary: Wikipedia, Visa policy of Syria — itself flagged as needing an update; the land-border situation is unclear and the
# e-visa platform isn't operating). Nationalities the article doesn't place keep their dataset rows.
SY_VOA = lambda days: {"status": "visa_on_arrival", "max_stay_days": days, "stay_rule": f"Up to {days} days" if days else "As granted on arrival",
                       "authorization": {"name": "Syria visa on arrival", "where": "Damascus or Aleppo International Airport"}}
wiki("SY", "Visa_policy_of_Syria",
 "Citizens of Algeria, Jordan, Mauritania, Morocco, Sudan, Tunisia, Turkey and Yemen need no visa when arriving at Damascus or Aleppo airport. Citizens of the EU, EFTA, UK, US and Canada get a 30-day visa on arrival; several former Soviet states and Malaysia 15 days; GCC citizens a visa on arrival; Russians 15 days with an OK-to-board approval. Iranians need a prior visa, and Israelis are refused entry. Rules at land borders change often.",
 [
  {"passports": L("Algeria;Jordan;Mauritania;Morocco;Sudan;Tunisia;Turkey;Yemen"), "rule": free(None, "No visa needed (arriving at Damascus or Aleppo airport)")},
  {"passports": L(EU27 + ";" + EFTA + ";Canada;United Kingdom;United States"), "rule": SY_VOA(30)},
  {"passports": L("Azerbaijan;Belarus;Georgia;Kazakhstan;Kyrgyzstan;Malaysia;Moldova;Tajikistan;Turkmenistan;Uzbekistan"), "rule": SY_VOA(15)},
  {"passports": L(GCC), "rule": SY_VOA(None)},
  {"passports": L("Iran"), "rule": visa("Syria visa (prior authorisation)", "Obtain before travelling")},
  {"passports": L("Israel"), "rule": {"status": "no_admission", "max_stay_days": None, "stay_rule": "Entry and transit refused"}},
 ],
 notes="Travellers with evidence of a visit to Israel may be refused entry.")

# Palestine (secondary: Wikipedia, Visa policy of Palestine — "no visa conditions other than those imposed by the visa policy of
# Israel"; the West Bank is reached through Israel or the Allenby Bridge, Gaza only with Israeli or Egyptian permission). Each
# passport gets the requirement of Israel's verified rules.
_IL, _IL_ETA = _by_status("IL")
PS_NOTE = "Entry to the West Bank is controlled by Israel (or via the Allenby Bridge from Jordan); Gaza can only be entered with Israeli or Egyptian permission, and the Rafah crossing is often closed."
wiki("PS", "Visa_policy_of_Palestine",
 "Palestine imposes no visa conditions of its own: visitors to the West Bank need what Israel requires for their passport (an ETA-IL for visa-exempt nationalities, otherwise an Israeli visa), entering through Israel or the Allenby Bridge from Jordan. Gaza can only be entered with Israeli or Egyptian permission.",
 [
  {"passports": _IL.get("eta", []), "rule": {"status": "eta", "max_stay_days": None, "stay_rule": "As granted by Israel", "authorization": _IL_ETA, "notes": PS_NOTE}},
  {"passports": _IL.get("visa_required", []), "rule": {"status": "visa_required", "stay_rule": "As granted on the Israeli visa",
     "authorization": {"name": "Israeli visa", "where": "Apply at an Israeli embassy or consulate"}, "notes": PS_NOTE}},
 ])

# Vatican City (secondary: Wikipedia, Vatican City — "a de facto member of the Schengen Area", with "no passport controls for visitors
# entering Vatican City from the surrounding Italian territory"). Each passport gets the Schengen requirement of Italy's verified rules.
_IT, _ = _by_status("IT")
wiki("VA", "Vatican_City",
 "Vatican City has no border controls of its own: it can only be entered from Italy, with no passport checks, so the Schengen rules for Italy apply. EU and EEA citizens need only an ID card; nationals who need a Schengen visa need one to reach it.",
 [
  {"passports": _IT.get("free_movement", []), "rule": free(None, "No visa needed (reached through Italy, Schengen area)")},
  {"passports": _IT.get("visa_free", []), "rule": free(90, "Up to 90 days in any 180 within the Schengen area (reached through Italy)")},
  {"passports": _IT.get("visa_required", []), "rule": {"status": "visa_required", "stay_rule": "As granted on the Schengen visa",
     "authorization": {"name": "Schengen visa", "where": "Apply to the Italian consulate (Vatican City is reached through Italy)"}}},
 ])

if __name__ == "__main__":
    print("written:", " ".join(WRITTEN), "| names skipped (not passports in the dataset):", sorted(SKIPPED))
