# Russian passport (RU) -> every destination, checked 2026-11-18.
#
# Base: the Consular Department of the Russian MFA list of visa regimes for Russian citizens
# ("as of 13 November 2026"), which cites each agreement. Destination sources were added where
# the list is unclear or out of date, and for the forms a traveller fills in before arriving
# (MDAC, TDAC, eTravel...). Rows where the sources disagree, or where only the dataset says how
# to get the visa (e-visa / on arrival), stay unverified ("Confirm with the embassy").
#
# Writes verified/passport-RU.json; apply_passport.py puts it into wayfar-visa.sqlite/.json and
# build_db.py applies it on a full rebuild.
import json, os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "verified", "passport-RU.json")
CHECKED, DUE = "2026-11-18", "2027-02-18"

KD_NAME = "MFA of Russia, Consular Department — visa regimes for Russian citizens (as of 13 Nov 2026)"
KD_URL = "https://www.kdmid.ru/info-for-traveling-abroad/reference-information-for-traveling-abroad/list-of-countries-with-simplified-entry/"


def free(days=None, stay=None, **kw):
    return {"status": "visa_free", "max_stay_days": days, "stay_rule": stay, **kw}


def visa(**kw):
    return {"status": "visa_required", **kw}


def unconfirmed(status, days=None, notes=None, **kw):
    """Kept as the dataset has it, with what we found: shown as unconfirmed."""
    return {"status": status, "max_stay_days": days, "notes": notes, "verified": 0, **kw}


# forms filled in before arriving (official portals; all free unless a fee is named)
MDAC = "Malaysia Digital Arrival Card (MDAC): submit online within 3 days before arrival — free, imigresen-online.imi.gov.my/mdac"
TDAC = "Thailand Digital Arrival Card (TDAC): submit within 3 days before arrival — free, tdac.immigration.go.th"
SGAC = "SG Arrival Card: submit within 3 days before arrival — free, via the ICA website or MyICA app"
ETRAVEL = "Philippines eTravel registration: within 72 hours before arrival — free, etravel.gov.ph"
ALLID = "All Indonesia arrival card (immigration, customs and health): within 3 days before arrival or on arrival — free, allindonesia.imigrasi.go.id"
BALI = "Bali only: tourist levy IDR 150,000 per person (lovebali.baliprov.go.id)"
IMUGA = "IMUGA traveller declaration: within 96 hours before arrival — free, imuga.immigration.gov.mv"
INDIA_ARR = "India e-Arrival card: online up to 72 hours before arrival — free, indianvisaonline.gov.in"
CN_ARR = "Arrival card: fill in online in advance (s.nia.gov.cn/ArrivalCardFillingPC) or on arrival — free"
KH_ARR = "Cambodia e-Arrival card: within 7 days before arrival — free, arrival.gov.kh"
LA_ARR = "Lao digital arrival form: within 3 days before arrival (required at the main airports and the Friendship Bridge) — free, immigration.gov.la"
MU_FORM = "Mauritius All-in-One Travel Digital Form: before departure — free, the official government portal"
SC_TA = "Seychelles Travel Authorisation: apply online before departure (fee) — seychelles.govtas.com"
CV_EASE = "EASE pre-registration at least 5 days before arrival and the airport security fee (TSA) — ease.gov.cv"
DO_ETICKET = "Dominican Republic e-Ticket (arrival form): online before the flight — free, eticket.migracion.gob.do"
CU_FORM = "D'Viajeros form before the flight — free, dviajeros.mitrans.gob.cu"
CU_INS = "Travel medical insurance valid in Cuba"
CO_MIG = "Check-MIG form (Migración Colombia): online 72 h to 1 h before the flight — airlines may ask for it"
TW_ARR = "Taiwan Arrival Card: online before arrival — free, niaspeedy.immigration.gov.tw/webacard"
ZNZ = "Zanzibar only: mandatory inbound travel insurance (visitzanzibar.go.tz)"
SCHENGEN_ONLY = "Reached only through the Schengen area: you need a Schengen visa to get there"
INTERNAL_OK = "You can also enter with the Russian internal passport"

RULES = {
    # ---------------- CIS, Caucasus and neighbours
    "AM": free(180, "Up to 180 days a year", conditions=[INTERNAL_OK]),
    "AZ": free(90, "Up to 90 days", conditions=["Register with the migration service if staying over 15 days"],
               notes="Land border crossings have been closed since 2020; arrive by air"),
    "BY": free(None, "No fixed limit for Russian citizens", conditions=[INTERNAL_OK]),
    "KZ": free(90, "Up to 90 days in any 180-day period", conditions=[INTERNAL_OK]),
    "KG": free(conditions=[INTERNAL_OK]),
    "TJ": free(),
    "UZ": free(conditions=["Register within 3 days (hotels do it for you)"]),
    "MD": free(90, "Up to 90 days in any 180-day period"),
    "GE": free(365, "Up to 1 year (unilateral for Russian citizens)"),
    "UA": visa(notes="Visa required unilaterally for Russian citizens"),
    "TM": visa(),
    "MN": free(30, "30 days per visit, no more than 90 days in any 180-day period"),
    # ---------------- Asia
    "CN": free(30, "Up to 30 days per visit; visa-free policy for Russians valid until 31 Dec 2027",
               conditions=["Purpose: business, tourism, visiting relatives/friends, exchange or transit", CN_ARR],
               source_name="Chinese MFA spokesperson, 20 May 2026 (gov.cn); arrival card — National Immigration Administration",
               source_url="https://english.www.gov.cn/news/202605/20/content_WS6a0d70aac6d00ca5f9a0b1fe.html"),
    "HK": free(14, "Up to 14 days"),
    "MO": free(30, "Up to 30 days"),
    "TW": visa(conditions=[TW_ARR]),
    "KR": {"status": "eta", "max_stay_days": 60, "stay_rule": "Visa-free up to 60 days; a K-ETA is needed before the trip",
           "conditions": ["The e-Arrival card is not needed once you hold a K-ETA"],
           "authorization": {"name": "K-ETA (Korea Electronic Travel Authorization)", "url": "https://www.k-eta.go.kr/", "fee": "KRW 10,000"}},
    "KP": visa(),
    "JP": None,  # keep the verified Japan policy (visa required)
    "VN": None,  # keep the verified Vietnam policy (45 days)
    "TH": None,  # keep the verified Thailand policy (30 days + TDAC)
    "MY": free(30, "Up to 30 days (unilateral for Russian citizens)", conditions=[MDAC]),
    "SG": visa(conditions=[SGAC],
               authorization={"name": "Singapore visa (through an authorised visa agent or a local contact)",
                              "url": "https://www.ica.gov.sg/enter-transit-depart/entering-singapore/visa_requirements"},
               source_name="ICA Singapore — visa requirements; SG Arrival Card",
               source_url="https://www.ica.gov.sg/enter-transit-depart/entering-singapore/visa_requirements"),
    "BN": free(14, "Up to 14 days"),
    "PH": free(30, "Up to 30 days (unilateral for Russian citizens)", conditions=[ETRAVEL]),
    "ID": unconfirmed("visa_on_arrival", 30,
                      "The Russian MFA lists 30 days visa-free (unilateral), but Indonesian sources still list Russians for the e-VOA (30 days, extendable once). Check with the embassy before you travel.",
                      conditions=[ALLID, BALI],
                      authorization={"name": "Indonesia e-VOA", "url": "https://evisa.imigrasi.go.id/"}),
    "TL": unconfirmed("visa_on_arrival", notes="The Russian MFA lists a visa as required"),
    "LA": free(30, "Up to 30 days", conditions=[LA_ARR]),
    "KH": unconfirmed("visa_on_arrival", 30, "The Russian MFA lists a visa as required; Cambodia issues e-visas and visas on arrival",
                      conditions=[KH_ARR], authorization={"name": "Cambodia e-Visa", "url": "https://www.evisa.gov.kh/"}),
    "MM": free(30, "30 days per visit, no more than 90 days per calendar year (agreement in force since 27 Jan 2026)"),
    "IN": {"status": "evisa", "conditions": [INDIA_ARR],
           "authorization": {"name": "Indian e-Visa", "url": "https://indianvisaonline.gov.in/evisa/"},
           "source_name": "Government of India — e-Visa eligible countries; e-Arrival card",
           "source_url": "https://indianvisaonline.gov.in/evisa/tvoa.html"},
    "LK": {"status": "eta", "max_stay_days": 30, "stay_rule": "30 days, double entry; the tourist ETA is free for Russian citizens since 25 May 2026",
           "authorization": {"name": "Sri Lanka ETA", "url": "https://eta.gov.lk/", "fee": "Free (tourist ETA)"},
           "source_name": "Department of Immigration and Emigration, Sri Lanka — free tourist visas for 40 countries (25 May 2026)",
           "source_url": "https://www.immigration.gov.lk/content/files/visa/Free%20Tourist%20Visas%20for%20Nationals%20of%2040%20Selected%20Countries.pdf"},
    "MV": free(90, "Up to 90 days", conditions=[IMUGA]),
    "NP": unconfirmed("visa_on_arrival", notes="The Russian MFA lists a visa as required; Nepal issues tourist visas on arrival"),
    "BD": unconfirmed("visa_on_arrival", notes="The Russian MFA lists a visa as required"),
    "BT": visa(notes="Visa arranged in advance, with the Sustainable Development Fee"),
    "PK": unconfirmed("evisa", notes="The Russian MFA lists a visa as required; Pakistan issues e-visas"),
    "AF": visa(),
    # ---------------- Middle East
    "AE": free(90, "Up to 90 days in any 180-day period"),
    "QA": free(90, "Up to 90 days in any 180-day period"),
    "OM": free(30, "30 days per visit, no more than 90 days per calendar year"),
    "SA": free(90, "Up to 90 days per calendar year (agreement in force since 11 May 2026)",
               notes="Does not cover Hajj, or Umrah during the Hajj season"),
    "BH": unconfirmed("visa_on_arrival", notes="The Russian MFA lists a visa as required; Bahrain issues e-visas"),
    "KW": visa(),
    "JO": free(30, "30 days per visit, no more than 90 days per calendar year"),
    "IL": {"status": "eta", "max_stay_days": 90, "stay_rule": "Visa-free up to 90 days in any 180-day period; ETA-IL needed before the flight",
           "authorization": {"name": "ETA-IL", "url": "https://israel-entry.piba.gov.il/", "fee": "ILS 25"},
           "source_name": "Embassy of Israel in Russia — ETA-IL; Russian MFA list (13 Nov 2026)",
           "source_url": "https://new.embassies.gov.il/russia/en/node/7409"},
    "PS": unconfirmed("visa_free", 90, "Entry only through Israel or Jordan via Israeli checkpoints, so Israel's rules (and ETA-IL) apply"),
    "LB": unconfirmed("visa_on_arrival", notes="The Russian MFA lists a visa as required"),
    "IR": unconfirmed("visa_on_arrival",
                      notes="The Russian MFA lists a visa as required, except organised tour groups (visa-free up to 15 days, no more than 90 days in 180)"),
    "IQ": unconfirmed("evisa", notes="The Russian MFA lists a visa as required"),
    "SY": unconfirmed("evisa", notes="The Russian MFA lists a visa as required"),
    "YE": visa(),
    "TR": free(60, "Up to 60 days per visit, no more than 90 days in any 180-day period"),
    # ---------------- Europe outside Schengen
    "GB": None, "IE": visa(),
    "RS": free(30, "Up to 30 days"),
    "BA": free(30, "Up to 30 days in any 60-day period"),
    "ME": visa(notes="Visa required from 1 Nov 2026 (Montenegro aligned its visa policy with the EU)",
               exceptions=["Holders of a valid EU/Schengen, US, UK, Canadian, Japanese, Australian or New Zealand visa or residence permit may be exempt — confirm with the embassy"]),
    "AL": {"status": "evisa", "notes": "Albania requires a visa from Russian citizens (unilateral)",
           "authorization": {"name": "Albania e-Visa", "url": "https://e-albania.al/"}},
    "MK": visa(), "XK": None,
    "AD": free(90, "Up to 90 days in any 365-day period", conditions=[SCHENGEN_ONLY]),
    "MC": visa(notes="Entry with a Schengen visa"), "SM": visa(notes="Entry with a Schengen visa"),
    "VA": visa(notes="Entry with a Schengen visa"), "CY": visa(),
    # ---------------- Africa
    "EG": unconfirmed("visa_on_arrival", 30, "The Russian MFA lists a visa as required; Egypt issues visas on arrival and e-visas",
                      authorization={"name": "Egypt e-Visa", "url": "https://www.visa2egypt.gov.eg/"}),
    "MA": free(90, "Up to 90 days (unilateral)"),
    "TN": free(90, "Up to 90 days (unilateral)"),
    "DZ": visa(), "LY": unconfirmed("evisa", notes="The Russian MFA lists a visa as required"),
    "ZA": free(90, "Up to 90 days"),
    "NA": free(90, "Up to 90 days in any 180-day period"),
    "BW": free(30, "Up to 30 days per visit, no more than 90 days in any 180-day period"),
    "MU": free(60, "Up to 60 days per visit, no more than 90 days in any 180-day period", conditions=[MU_FORM]),
    "SC": free(30, "Up to 30 days", conditions=[SC_TA]),
    "CV": free(60, "Up to 60 days", conditions=[CV_EASE]),
    "ST": free(15, "Up to 15 days (unilateral)"),
    "AO": free(30, "Tourism only: up to 30 days per visit, no more than 90 days a year"),
    "KE": unconfirmed("eta", notes="The Russian MFA lists a visa as required; Kenya uses an online eTA",
                      authorization={"name": "Kenya eTA", "url": "https://www.etakenya.go.ke/"}),
    "TZ": unconfirmed("visa_on_arrival", notes="The Russian MFA lists a visa as required; Tanzania issues e-visas", conditions=[ZNZ]),
    "MZ": unconfirmed("visa_free", 30, "Sources disagree: the Russian MFA lists a visa as required"),
    "SZ": unconfirmed("visa_free", 30, "Sources disagree: the Russian MFA lists a visa as required"),
    "MW": unconfirmed("visa_free", 90, "Sources disagree: the Russian MFA lists a visa as required"),
    "TD": unconfirmed("evisa", notes="The Russian MFA lists a visa as required for ordinary passports"),
    "GH": visa(), "GM": visa(), "ER": visa(), "LS": visa(), "ML": visa(), "NE": visa(), "CF": visa(),
    "CG": visa(), "SD": visa(), "KI": visa(),
    # ---------------- Americas
    "MX": {"status": "eta", "max_stay_days": 180, "stay_rule": "Up to 180 days with the SAE electronic authorisation",
           "conditions": ["Air travel only, on an airline that takes part in the SAE programme"],
           "authorization": {"name": "Mexico SAE (electronic authorisation)", "url": "https://embamex.sre.gob.mx/irlanda/index.php/destacados/2-uncategorised/261-sae", "fee": "Free"},
           "source_name": "Embassy of Mexico (SRE) — Electronic Travel Authorisation (SAE); Russian MFA list (13 Nov 2026)",
           "source_url": "https://embamex.sre.gob.mx/irlanda/index.php/destacados/2-uncategorised/261-sae"},
    "CU": free(90, "Up to 90 days in any 180-day period", conditions=[CU_FORM, CU_INS]),
    "DO": free(60, "Up to 60 days in any 180-day period", conditions=[DO_ETICKET]),
    "CO": free(90, "Up to 90 days in any 180-day period", conditions=[CO_MIG]),
    "CR": free(30, "In practice up to 30 days (extendable to 90 by immigration)"),
    "AR": free(90, "Up to 90 days in any 180-day period"),
    "BR": free(90, "Up to 90 days in any 180-day period"),
    "CL": free(90, "Up to 90 days in any 180-day period"),
    "PE": free(90, "Up to 90 days in any 180-day period"),
    "EC": free(90, "Up to 90 days in any 180-day period"),
    "BO": free(90, "Up to 90 days in any 180-day period"),
    "UY": free(90, "Up to 90 days in any 180-day period"),
    "PY": free(90, "Up to 90 days in any 180-day period"),
    "VE": free(90, "Up to 90 days in any 180-day period"),
    "GY": free(90, "Up to 90 days in any 180-day period"),
    "SR": free(90, "Up to 90 days"),
    "GT": free(90, "Up to 90 days in any 180-day period"),
    "HN": free(90, "Up to 90 days in any 180-day period"),
    "SV": free(90, "Up to 90 days in any 180-day period"),
    "NI": free(90, "Up to 90 days in any 180-day period"),
    "PA": free(90, "Up to 90 days in any 180-day period"),
    "BZ": free(90, "Up to 90 days in any 180-day period"),
    "JM": free(90, "Up to 90 days a year"),
    "BS": free(90, "Up to 90 days (unilateral)"),
    "BB": free(None, "Stay set by immigration on arrival (unilateral)"),
    "TT": free(90, "Up to 90 days (unilateral)"),
    "AG": free(90, "Up to 90 days in any 180-day period"),
    "DM": free(90, "Up to 90 days in any 180-day period"),
    "GD": free(90, "Up to 90 days in any 180-day period"),
    "VC": free(90, "Up to 90 days in any 180-day period"),
    "KN": free(90, "Up to 90 days in any 180-day period"),
    "LC": free(None, "Stay set by immigration on arrival (unilateral)"),
    "HT": None,
    "CA": visa(), "US": None,
    # ---------------- Oceania
    "AU": {"status": "evisa", "authorization": {"name": "Australian Visitor visa (subclass 600), apply online", "url": "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/visitor-600"}},
    "NZ": visa(),
    "FJ": free(90, "Up to 90 days"),
    "VU": free(90, "Up to 90 days"),
    "WS": free(60, "Up to 60 days"),
    "PW": free(30, "Up to 30 days"),
    "NR": free(14, "Up to 14 days"),
    "TO": free(30, "Up to 30 days (unilateral)"),
    "FM": free(30, "Up to 30 days (unilateral)"),
    "MH": free(30, "Up to 30 days (unilateral)"),
    "SB": visa(), "PG": unconfirmed("evisa", notes="The Russian MFA lists a visa as required"),
    "TV": unconfirmed("visa_on_arrival", notes="The Russian MFA lists a visa as required"),
}

# The Russian MFA lists a visa as required for these; the dataset says how it is issued
# (e-visa / on arrival / eTA) but no official source for that was checked
for code in "BJ BF CM CD GQ GA GN LR MR NG SO SS TG UG BI KM DJ ET GW MG RW SN SL ZM ZW CI".split():
    RULES.setdefault(code, unconfirmed(None, notes="The Russian MFA lists a visa as required"))

out = {}
for dest, rule in RULES.items():
    if rule is None:
        continue
    r = {"verified": 1, "source_name": KD_NAME, "source_url": KD_URL, **rule}
    out[dest] = r
json.dump({"passport": "RU", "last_checked": CHECKED, "next_check_due": DUE, "rules": out},
          open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"{len(out)} rules, {sum(r['verified'] for r in out.values())} verified -> {OUT}")
